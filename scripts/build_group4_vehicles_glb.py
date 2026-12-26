"""
Build all 15 Group 4 realistic 3D GLB vehicles for SISHNA-WORLD:

Batch 13 — Neon City (4):
  1. assets/models/vehicles/nc_single_hoverboard.glb     (Dark metallic single hoverboard, cyan/purple LEDs, twin footpads, underside thrusters)
  2. assets/models/vehicles/nc_double_hoverboard.glb     (Extended 2-rider hoverboard, dual spaced footpads, front/rear rider controls, LED strips)
  3. assets/models/vehicles/nc_flying_taxi.glb           (Pearl-white/obsidian 3-seat eVTOL flying taxi, 4 ducted quad-rotors, gullwing doors, cockpit)
  4. assets/models/vehicles/nc_maglev_train.glb          (Sleek 3-car aerodynamic Maglev Sky Train, panoramic windows, sliding doors, glowing headlights)

Batch 14 — Ice Land Snowmobiles & Tracked Explorer (4):
  5. assets/models/vehicles/il_single_snowmobile.glb     (White/blue/black single sport snowmobile, twin skis, rear track, windshield, handlebars)
  6. assets/models/vehicles/il_two_seater_snowmobile.glb (Extended 2-seat touring snowmobile, driver + rear passenger backrest & grab handles, skis, track)
  7. assets/models/vehicles/il_enclosed_snowmobile.glb   (3-person enclosed cabin snow vehicle, panoramic glass, opening doors, 3 seats, skis + track)
  8. assets/models/vehicles/il_tracked_explorer.glb      (Heavy white/blue/orange tracked Arctic exploration SUV, 4 track pods, roof rack, winch, 6 seats)

Batch 15 — Ice Land Dog Sled, Rescue & Ski Lift (3):
  9. assets/models/vehicles/il_dog_sled.glb              (Wood/steel Arctic dog sled with fur seats, runners, harness & 2 articulated husky dogs)
 10. assets/models/vehicles/il_snow_rescue.glb           (White/orange/black tracked Snow Rescue Vehicle, red/blue emergency lightbar, stretcher & med gear)
 11. assets/models/vehicles/il_ski_lift_cabin.glb        (Panoramic 4-seat mountain gondola/chairlift cabin, overhead hanger & cable grip, sliding doors)

Batch 16 — Underwater World Scooters & Mini-Submarines (4):
 12. assets/models/vehicles/uw_single_scooter.glb        (White/blue hydrodynamic 1-rider underwater scooter, handlebars, display, shrouded rear prop)
 13. assets/models/vehicles/uw_double_scooter.glb        (Extended 2-rider tandem underwater scooter, dual seats & controls, twin shrouded thrusters)
 14. assets/models/vehicles/uw_mini_sub_1p.glb           (1-person spherical acrylic-dome mini-submarine, captain seat, dual side thrusters, top hatch)
 15. assets/models/vehicles/uw_mini_sub_2p.glb           (2-person wide-dome mini-submarine, twin leather seats, dashboard, dual thrusters, top hatch)

Conventions (matching Groups 1-3, normalized in Three.js via model.rotation.y = Math.PI):
  - Forward = +Y in Blender
  - Up = +Z in Blender
  - Grounded cleanly at min_z = 0 (minY = 0 on export)
  - Articulated named parts: Wheel_*, Rotor_*, Prop_*, Door_*, Tailgate, Dog1_Leg_*, Dog2_Leg_*, Dog1_Head, Dog2_Head, Dog1_Tail, Dog2_Tail, Light_Red, Light_Blue

Run with:
  blender --background --python scripts/build_group4_vehicles_glb.py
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


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=16, parent=None):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot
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


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, segs=18, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segs, ring_count=rings, radius=radius, location=loc, rotation=rot
    )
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


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=22,
        minor_segments=10,
        major_radius=major_r,
        minor_radius=minor_r,
        location=loc,
        rotation=rot,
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


def make_pivot(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    if parent is not None:
        e.parent = parent
    return e


def ground_and_export(filename):
    bpy.context.view_layer.update()
    min_z = float("inf")
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            for corner in obj.bound_box:
                w = obj.matrix_world @ Vector(corner)
                if w.z < min_z:
                    min_z = w.z
    if min_z != float("inf") and abs(min_z) > 1e-5:
        for obj in bpy.data.objects:
            if obj.parent is None:
                obj.location.z -= min_z
    bpy.context.view_layer.update()
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_lights=False,
        export_image_format="WEBP",
        export_image_quality=85,
    )
    sz = os.path.getsize(out_path)
    print(f"[GLB] Exported {filename} ({sz // 1024} KB)")


def add_seat(name_prefix, loc, mat_seat, mat_trim, parent=None, scale=1.0):
    x, y, z = loc
    add_box(f"{name_prefix}_Base", (x, y, z + 0.08 * scale), (0.48 * scale, 0.46 * scale, 0.12 * scale), mat_seat, parent=parent, bevel=0.03)
    add_box(f"{name_prefix}_Back", (x, y - 0.20 * scale, z + 0.36 * scale), (0.46 * scale, 0.11 * scale, 0.54 * scale), mat_seat, rot=(0.14, 0, 0), parent=parent, bevel=0.03)
    add_box(f"{name_prefix}_Head", (x, y - 0.24 * scale, z + 0.68 * scale), (0.24 * scale, 0.09 * scale, 0.18 * scale), mat_trim, parent=parent, bevel=0.025)


# ==============================================================================
# 1. NEON CITY — SINGLE HOVERBOARD
# ==============================================================================
def build_nc_single_hoverboard():
    clear_scene()
    m_body = make_mat("HoverBody", (0.09, 0.10, 0.16), roughness=0.22, metallic=0.82, clearcoat=0.7)
    m_grip = make_mat("GripPad", (0.04, 0.05, 0.07), roughness=0.85, metallic=0.1)
    m_cyan = make_mat("NeonCyan", (0.12, 0.92, 1.0), roughness=0.15, emission=(0.12, 0.92, 1.0), emission_strength=3.2)
    m_purple = make_mat("NeonPurple", (0.65, 0.22, 1.0), roughness=0.15, emission=(0.65, 0.22, 1.0), emission_strength=2.6)
    m_metal = make_mat("DarkMetal", (0.22, 0.25, 0.32), roughness=0.3, metallic=0.9)

    # Main sleek deck (forward +Y, length 1.38m, width 0.46m)
    add_box("DeckCore", (0, 0, 0.14), (0.44, 1.24, 0.10), m_body, bevel=0.035)
    add_box("NoseCap", (0, 0.66, 0.16), (0.36, 0.16, 0.09), m_body, rot=(-0.18, 0, 0), bevel=0.025)
    add_box("TailCap", (0, -0.66, 0.16), (0.36, 0.16, 0.09), m_body, rot=(0.18, 0, 0), bevel=0.025)

    # Foot placement grip pads (left/right stance along forward axis)
    add_box("FootPadFront", (0, 0.30, 0.20), (0.34, 0.42, 0.025), m_grip, bevel=0.008)
    add_box("FootPadRear", (0, -0.30, 0.20), (0.34, 0.42, 0.025), m_grip, bevel=0.008)

    # Center battery & telemetry display
    add_box("CenterConsole", (0, 0, 0.205), (0.22, 0.14, 0.025), m_metal, bevel=0.005)
    add_box("StatusScreen", (0, 0, 0.22), (0.14, 0.08, 0.008), m_cyan)

    # Perimeter neon LED accents (cyan + violet)
    for sx in (-0.225, 0.225):
        add_box(f"SideLED_C_{sx}", (sx, 0.22, 0.145), (0.022, 0.56, 0.032), m_cyan)
        add_box(f"SideLED_P_{sx}", (sx, -0.26, 0.145), (0.022, 0.44, 0.032), m_purple)
    add_box("NoseLED", (0, 0.74, 0.17), (0.26, 0.025, 0.03), m_cyan)
    add_box("TailLED", (0, -0.74, 0.17), (0.26, 0.025, 0.03), m_purple)

    # Underside dual magnetic hover thrusters
    for sy in (0.34, -0.34):
        add_cyl(f"ThrusterRing_{sy}", (0, sy, 0.065), 0.16, 0.06, m_metal, verts=20)
        add_cyl(f"ThrusterGlow_{sy}", (0, sy, 0.035), 0.125, 0.025, m_cyan, verts=20)

    ground_and_export("nc_single_hoverboard.glb")


# ==============================================================================
# 2. NEON CITY — DOUBLE HOVERBOARD (2-RIDER)
# ==============================================================================
def build_nc_double_hoverboard():
    clear_scene()
    m_body = make_mat("HoverBody2", (0.10, 0.12, 0.18), roughness=0.22, metallic=0.84, clearcoat=0.7)
    m_silver = make_mat("SilverTrim", (0.72, 0.78, 0.86), roughness=0.25, metallic=0.88)
    m_grip = make_mat("GripPad2", (0.04, 0.05, 0.07), roughness=0.86, metallic=0.1)
    m_cyan = make_mat("NeonCyan2", (0.12, 0.94, 1.0), roughness=0.15, emission=(0.12, 0.94, 1.0), emission_strength=3.2)
    m_purple = make_mat("NeonPurple2", (0.68, 0.24, 1.0), roughness=0.15, emission=(0.68, 0.24, 1.0), emission_strength=2.6)

    # Extended deck for 2 clearly spaced riders (length 2.15m, width 0.62m)
    add_box("DeckMain", (0, 0, 0.15), (0.60, 1.96, 0.12), m_body, bevel=0.04)
    add_box("NoseBump", (0, 1.04, 0.18), (0.48, 0.18, 0.10), m_silver, rot=(-0.16, 0, 0), bevel=0.03)
    add_box("TailBump", (0, -1.04, 0.18), (0.48, 0.18, 0.10), m_silver, rot=(0.16, 0, 0), bevel=0.03)

    # Rider 1 (Front) and Rider 2 (Rear) clearly separated standing platforms
    add_box("Rider1Pad", (0, 0.48, 0.22), (0.48, 0.62, 0.025), m_grip, bevel=0.01)
    add_box("Rider2Pad", (0, -0.48, 0.22), (0.48, 0.62, 0.025), m_grip, bevel=0.01)

    # Center control display bridge between riders
    add_box("MidConsole", (0, 0, 0.225), (0.44, 0.20, 0.04), m_body, bevel=0.01)
    add_box("MidScreen", (0, 0, 0.25), (0.24, 0.11, 0.01), m_cyan)

    # Front & rear bumper rails / gesture sensor bars
    add_torus("FrontGuardRail", (0, 0.96, 0.27), 0.20, 0.022, m_silver, rot=(0.35, 0, 0))
    add_torus("RearGuardRail", (0, -0.96, 0.27), 0.20, 0.022, m_silver, rot=(-0.35, 0, 0))

    # Side neon strips
    for sx in (-0.305, 0.305):
        add_box(f"SideC_{sx}", (sx, 0.36, 0.155), (0.024, 0.85, 0.035), m_cyan)
        add_box(f"SideP_{sx}", (sx, -0.42, 0.155), (0.024, 0.78, 0.035), m_purple)

    # 3 Underside hover propulsion turbines
    for sy in (0.64, 0.0, -0.64):
        add_cyl(f"Turbine_{sy}", (0, sy, 0.065), 0.21, 0.065, m_silver, verts=22)
        add_cyl(f"TurbineGlow_{sy}", (0, sy, 0.032), 0.165, 0.025, m_cyan, verts=22)

    ground_and_export("nc_double_hoverboard.glb")


# ==============================================================================
# 3. NEON CITY — FUTURISTIC FLYING TAXI (eVTOL)
# ==============================================================================
def build_nc_flying_taxi():
    clear_scene()
    m_white = make_mat("TaxiPearl", (0.90, 0.93, 0.97), roughness=0.20, metallic=0.25, clearcoat=0.85)
    m_dark = make_mat("TaxiCarbon", (0.09, 0.11, 0.16), roughness=0.35, metallic=0.72)
    m_glass = make_mat("TaxiGlass", (0.58, 0.84, 0.98), roughness=0.06, metallic=0.1, alpha=0.34)
    m_seat = make_mat("TaxiLeather", (0.20, 0.24, 0.32), roughness=0.55, metallic=0.05)
    m_cyan = make_mat("TaxiCyan", (0.14, 0.92, 1.0), roughness=0.15, emission=(0.14, 0.92, 1.0), emission_strength=3.0)
    m_amber = make_mat("TaxiTail", (1.0, 0.24, 0.18), roughness=0.15, emission=(1.0, 0.24, 0.18), emission_strength=2.4)

    # Landing skids (grounded at z=0)
    for sx in (-0.82, 0.82):
        add_cyl(f"Skid_{sx}", (sx, 0.05, 0.06), 0.055, 2.55, m_dark, rot=(math.pi / 2, 0, 0), verts=14)
        add_cyl(f"SkidStrutF_{sx}", (sx * 0.88, 0.65, 0.28), 0.045, 0.48, m_dark, rot=(0, -0.25 * (1 if sx > 0 else -1), 0))
        add_cyl(f"SkidStrutR_{sx}", (sx * 0.88, -0.65, 0.28), 0.045, 0.48, m_dark, rot=(0, -0.25 * (1 if sx > 0 else -1), 0))

    # Fuselage floor & aerodynamic belly
    add_box("CabinFloor", (0, 0.05, 0.56), (1.72, 2.85, 0.26), m_dark, bevel=0.08)
    add_box("LowerHull", (0, 0.10, 0.72), (1.84, 3.10, 0.42), m_white, bevel=0.12)
    add_sphere("NoseCone", (0, 1.52, 0.82), 0.76, m_white, scale=(1.12, 0.85, 0.55))
    add_sphere("TailCone", (0, -1.55, 1.05), 0.68, m_white, scale=(1.02, 1.15, 0.65))

    # Roof & structural A/B/C pillars
    add_box("CabinRoof", (0, -0.10, 1.98), (1.56, 2.15, 0.14), m_white, bevel=0.05)
    add_box("Windshield", (0, 1.24, 1.42), (1.58, 0.08, 1.08), m_glass, rot=(0.56, 0, 0))
    add_box("RearGlass", (0, -1.32, 1.46), (1.42, 0.08, 0.86), m_glass, rot=(-0.42, 0, 0))

    # Detailed Interior: 1 front pilot/autonomous seat + 2 rear passenger seats + cockpit dashboard
    add_box("Dashboard", (0, 1.12, 1.02), (1.44, 0.36, 0.26), m_dark, bevel=0.03)
    add_box("NavDisplay", (0, 1.02, 1.10), (0.96, 0.05, 0.18), m_cyan)
    add_seat("Seat_Driver", (-0.40, 0.45, 0.68), m_seat, m_white, scale=0.92)
    add_seat("Seat_PassR", (0.40, 0.45, 0.68), m_seat, m_white, scale=0.92)
    add_seat("Seat_Rear", (0.0, -0.52, 0.68), m_seat, m_white, scale=0.95)

    # Openable Gullwing Doors (Door_Gull_L, Door_Gull_R)
    for side_name, sx in (("L", -0.82), ("R", 0.82)):
        piv = make_pivot(f"Door_Gull_{side_name}", (sx, 0.05, 1.92))
        add_box(f"DoorFrame_{side_name}", (0.04 * (1 if sx > 0 else -1), 0, -0.56), (0.08, 1.48, 1.12), m_glass, parent=piv)
        add_box(f"DoorSill_{side_name}", (0.05 * (1 if sx > 0 else -1), 0, -0.96), (0.10, 1.50, 0.34), m_white, parent=piv, bevel=0.02)

    # 4 Outrigger Booms & Ducted Quad-Rotors (Rotor_FL, Rotor_FR, Rotor_BL, Rotor_BR)
    rotor_specs = [
        ("Rotor_FL", -1.68, 1.15, 1.55),
        ("Rotor_FR", 1.68, 1.15, 1.55),
        ("Rotor_BL", -1.68, -1.18, 1.72),
        ("Rotor_BR", 1.68, -1.18, 1.72),
    ]
    for rname, rx, ry, rz in rotor_specs:
        # Arm boom from cabin to shroud
        arm_x = rx * 0.56
        arm_y = ry * 0.72
        add_box(f"Boom_{rname}", (arm_x, arm_y, rz - 0.06), (abs(rx) * 0.92, 0.22, 0.14), m_dark, bevel=0.02)
        add_torus(f"Shroud_{rname}", (rx, ry, rz), 0.52, 0.075, m_white)
        add_torus(f"ShroudLED_{rname}", (rx, ry, rz - 0.05), 0.50, 0.022, m_cyan)
        rpiv = make_pivot(rname, (rx, ry, rz))
        add_cyl(f"Hub_{rname}", (0, 0, 0), 0.11, 0.12, m_dark, parent=rpiv)
        for bi in range(4):
            ang = bi * math.pi * 0.5
            add_box(
                f"Blade_{rname}_{bi}",
                (math.cos(ang) * 0.22, math.sin(ang) * 0.22, 0),
                (0.42, 0.08, 0.02),
                m_dark,
                rot=(0.12, 0, ang),
                parent=rpiv,
            )

    # Headlights & taillights
    add_box("HeadlightStrip", (0, 2.08, 0.78), (1.12, 0.06, 0.10), m_cyan)
    add_box("TaillightStrip", (0, -2.22, 1.05), (0.92, 0.06, 0.10), m_amber)

    ground_and_export("nc_flying_taxi.glb")


# ==============================================================================
# 4. NEON CITY — MAGLEV PASSENGER TRAIN (3-CAR ELEVATED SKY TRAIN)
# ==============================================================================
def build_nc_maglev_train():
    clear_scene()
    m_white = make_mat("TrainWhite", (0.91, 0.94, 0.98), roughness=0.18, metallic=0.35, clearcoat=0.9)
    m_navy = make_mat("TrainNavy", (0.07, 0.10, 0.18), roughness=0.25, metallic=0.65)
    m_glass = make_mat("TrainGlass", (0.55, 0.85, 1.0), roughness=0.06, metallic=0.15, alpha=0.36)
    m_cyan = make_mat("TrainCyan", (0.10, 0.92, 1.0), roughness=0.12, emission=(0.10, 0.92, 1.0), emission_strength=3.4)
    m_warm = make_mat("TrainInteriorLED", (1.0, 0.92, 0.78), roughness=0.2, emission=(1.0, 0.92, 0.78), emission_strength=1.8)
    m_seat = make_mat("TrainSeat", (0.14, 0.28, 0.52), roughness=0.55, metallic=0.05)

    # 3 Connected Carriages along Y axis (total ~16.5m long, 2.65m wide, 2.85m tall)
    car_offsets = [5.4, 0.0, -5.4]
    for idx, cy in enumerate(car_offsets):
        # Undercarriage maglev levitation skirt
        add_box(f"Bogie_{idx}", (0, cy, 0.26), (2.20, 4.70, 0.52), m_navy, bevel=0.05)
        add_box(f"MagGlowL_{idx}", (-1.12, cy, 0.16), (0.04, 4.40, 0.08), m_cyan)
        add_box(f"MagGlowR_{idx}", (1.12, cy, 0.16), (0.04, 4.40, 0.08), m_cyan)

        # Carriage floor & roof
        add_box(f"Floor_{idx}", (0, cy, 0.62), (2.52, 4.95, 0.22), m_white, bevel=0.04)
        add_box(f"Roof_{idx}", (0, cy, 2.74), (2.38, 4.88, 0.24), m_white, bevel=0.08)
        add_box(f"InteriorLight_{idx}", (0, cy, 2.58), (0.45, 4.20, 0.05), m_warm)

        # Side windows & accent stripes
        for sx in (-1.24, 1.24):
            add_box(f"LowerWall_{idx}_{sx}", (sx, cy, 1.04), (0.08, 4.92, 0.64), m_white)
            add_box(f"WindowBand_{idx}_{sx}", (sx, cy, 1.92), (0.06, 4.65, 1.12), m_glass)
            add_box(f"NeonStripe_{idx}_{sx}", (sx * 1.02, cy, 1.26), (0.04, 4.85, 0.07), m_cyan)

        # Interior passenger seats (left & right rows)
        for sy_off in (-1.45, -0.35, 0.75, 1.65):
            add_box(f"SeatL_{idx}_{sy_off}", (-0.82, cy + sy_off, 1.02), (0.52, 0.55, 0.42), m_seat, bevel=0.03)
            add_box(f"SeatR_{idx}_{sy_off}", (0.82, cy + sy_off, 1.02), (0.52, 0.55, 0.42), m_seat, bevel=0.03)

    # Articulated gangway connectors between cars
    for gy in (2.7, -2.7):
        add_box(f"Gangway_{gy}", (0, gy, 1.62), (2.10, 0.62, 1.98), m_navy, bevel=0.04)

    # Aerodynamic bullet nose (front +Y) and tail (-Y)
    add_sphere("BulletNose", (0, 8.10, 1.48), 1.24, m_white, scale=(1.02, 1.45, 0.96))
    add_sphere("NoseVisor", (0, 8.45, 1.82), 1.02, m_navy, scale=(0.98, 1.15, 0.68))
    add_box("HeadlightRing", (0, 9.48, 1.05), (1.36, 0.14, 0.16), m_cyan)

    add_sphere("BulletTail", (0, -8.10, 1.48), 1.24, m_white, scale=(1.02, 1.45, 0.96))
    add_sphere("TailVisor", (0, -8.45, 1.82), 1.02, m_navy, scale=(0.98, 1.15, 0.68))

    # Openable Sliding Passenger Doors on center car (Door_Slide_L, Door_Slide_R)
    for side_name, sx in (("L", -1.28), ("R", 1.28)):
        piv = make_pivot(f"Door_Slide_{side_name}", (sx, 0.0, 1.68))
        add_box(f"SlideDoorPanel_{side_name}", (0, 0, 0), (0.07, 1.25, 1.88), m_glass, parent=piv)
        add_box(f"SlideDoorTrim_{side_name}", (0, 0, -0.78), (0.09, 1.28, 0.34), m_cyan, parent=piv)

    ground_and_export("nc_maglev_train.glb")


# ==============================================================================
# 5 & 6. ICE LAND — SINGLE & TWO-SEATER SNOWMOBILE
# ==============================================================================
def build_snowmobile(two_seater=False, filename="il_single_snowmobile.glb"):
    clear_scene()
    m_white = make_mat("SnowWhite", (0.93, 0.95, 0.98), roughness=0.22, metallic=0.18, clearcoat=0.75)
    m_blue = make_mat("ArcticBlue", (0.10, 0.38, 0.72), roughness=0.26, metallic=0.45, clearcoat=0.6)
    m_dark = make_mat("ChassisDark", (0.09, 0.11, 0.14), roughness=0.55, metallic=0.5)
    m_rubber = make_mat("TrackRubber", (0.06, 0.06, 0.07), roughness=0.88, metallic=0.05)
    m_glass = make_mat("Windshield", (0.68, 0.86, 0.98), roughness=0.06, alpha=0.38)
    m_led = make_mat("HeadlightLED", (0.88, 0.96, 1.0), roughness=0.1, emission=(0.88, 0.96, 1.0), emission_strength=3.2)
    m_tail = make_mat("TailLED", (1.0, 0.18, 0.14), roughness=0.15, emission=(1.0, 0.18, 0.14), emission_strength=2.2)

    ext = 0.42 if two_seater else 0.0

    # Rear rubber caterpillar track + suspension rails
    add_box("RearTrack", (0, -0.45 - ext * 0.45, 0.24), (0.44, 1.38 + ext, 0.36), m_rubber, bevel=0.06)
    for wy in (-1.05 - ext * 0.85, -0.45 - ext * 0.45, 0.12):
        add_cyl(f"Wheel_Bogie_{wy:.2f}", (0, wy, 0.22), 0.14, 0.46, m_dark, rot=(0, math.pi / 2, 0), verts=14)

    # Front twin curved skis & A-arm suspension
    for sx in (-0.52, 0.52):
        add_box(f"Ski_{sx}", (sx, 0.88, 0.05), (0.18, 1.08, 0.05), m_dark, bevel=0.015)
        add_box(f"SkiTip_{sx}", (sx, 1.48, 0.15), (0.17, 0.26, 0.045), m_dark, rot=(0.55, 0, 0))
        add_cyl(f"Strut_{sx}", (sx * 0.72, 0.72, 0.34), 0.038, 0.58, m_blue, rot=(0, 0.42 * (1 if sx > 0 else -1), 0))
        add_cyl(f"AArm_{sx}", (sx * 0.56, 0.68, 0.22), 0.028, 0.52, m_dark, rot=(0, math.pi / 2, 0))

    # Main sculpted hood & chassis tunnel
    add_box("Tunnel", (0, -0.35 - ext * 0.4, 0.48), (0.58, 1.55 + ext, 0.22), m_dark, bevel=0.04)
    add_box("FootrestL", (-0.36, -0.15, 0.34), (0.18, 1.05 + ext * 0.6, 0.05), m_dark)
    add_box("FootrestR", (0.36, -0.15, 0.34), (0.18, 1.05 + ext * 0.6, 0.05), m_dark)
    add_box("FrontHood", (0, 0.68, 0.68), (0.76, 0.96, 0.44), m_white, rot=(-0.22, 0, 0), bevel=0.08)
    add_box("BlueAccentL", (-0.39, 0.55, 0.64), (0.04, 0.72, 0.22), m_blue, rot=(-0.18, 0, 0))
    add_box("BlueAccentR", (0.39, 0.55, 0.64), (0.04, 0.72, 0.22), m_blue, rot=(-0.18, 0, 0))

    # Windshield, dashboard & handlebars
    add_box("WindshieldMesh", (0, 0.74, 1.12), (0.56, 0.06, 0.52), m_glass, rot=(0.48, 0, 0))
    add_box("DashDisplay", (0, 0.56, 0.94), (0.28, 0.12, 0.14), m_dark, bevel=0.02)
    add_cyl("Handlebar", (0, 0.42, 0.98), 0.022, 0.74, m_dark, rot=(0, math.pi / 2, 0))

    # Driver seat (and rear passenger seat + backrest + grab handles if two-seater)
    add_box("DriverSeat", (0, -0.16, 0.72), (0.44, 0.68, 0.24), m_dark, bevel=0.06)
    if two_seater:
        add_box("PassengerSeat", (0, -0.78, 0.80), (0.48, 0.54, 0.24), m_dark, bevel=0.06)
        add_box("PassengerBackrest", (0, -1.06, 1.08), (0.46, 0.14, 0.42), m_dark, rot=(0.15, 0, 0), bevel=0.04)
        for sx in (-0.28, 0.28):
            add_cyl(f"GrabHandle_{sx}", (sx, -0.82, 0.92), 0.018, 0.34, m_blue, rot=(math.pi / 2, 0, 0))

    # Rear cargo box + lights
    add_box("RearCargo", (0, -1.16 - ext * 0.55, 0.78), (0.42, 0.36, 0.28), m_dark, bevel=0.03)
    add_box("Headlight", (0, 1.16, 0.72), (0.44, 0.06, 0.11), m_led)
    add_box("Taillight", (0, -1.35 - ext * 0.55, 0.76), (0.30, 0.05, 0.08), m_tail)

    ground_and_export(filename)


# ==============================================================================
# 7. ICE LAND — THREE-PERSON ENCLOSED SNOWMOBILE
# ==============================================================================
def build_il_enclosed_snowmobile():
    clear_scene()
    m_white = make_mat("EncWhite", (0.94, 0.96, 0.99), roughness=0.20, metallic=0.2, clearcoat=0.8)
    m_blue = make_mat("EncBlue", (0.10, 0.42, 0.78), roughness=0.25, metallic=0.45)
    m_dark = make_mat("EncDark", (0.09, 0.11, 0.15), roughness=0.5, metallic=0.5)
    m_rubber = make_mat("EncTrack", (0.06, 0.06, 0.07), roughness=0.88)
    m_glass = make_mat("EncGlass", (0.65, 0.85, 0.98), roughness=0.05, alpha=0.34)
    m_seat = make_mat("EncSeat", (0.18, 0.24, 0.34), roughness=0.55)
    m_led = make_mat("EncLED", (0.9, 0.96, 1.0), roughness=0.1, emission=(0.9, 0.96, 1.0), emission_strength=3.0)
    m_tail = make_mat("EncTail", (1.0, 0.2, 0.16), roughness=0.15, emission=(1.0, 0.2, 0.16), emission_strength=2.2)

    # Front skis + rear twin snow tracks
    for sx in (-0.68, 0.68):
        add_box(f"Ski_{sx}", (sx, 1.38, 0.06), (0.24, 1.24, 0.06), m_dark, bevel=0.02)
        add_box(f"SkiTip_{sx}", (sx, 2.04, 0.16), (0.22, 0.28, 0.05), m_dark, rot=(0.5, 0, 0))
        add_cyl(f"Strut_{sx}", (sx * 0.85, 1.25, 0.36), 0.05, 0.56, m_blue)
        add_box(f"Track_{sx}", (sx * 0.82, -0.62, 0.28), (0.36, 1.72, 0.42), m_rubber, bevel=0.06)

    # Enclosed cabin floor, front nose, and roof
    add_box("CabinFloor", (0, 0.05, 0.58), (1.72, 2.95, 0.22), m_dark, bevel=0.04)
    add_box("FrontNose", (0, 1.56, 0.86), (1.64, 0.72, 0.52), m_white, rot=(-0.22, 0, 0), bevel=0.08)
    add_box("CabinRoof", (0, -0.15, 2.04), (1.58, 2.38, 0.14), m_white, bevel=0.05)
    add_box("BlueStripeL", (-0.87, 0.10, 0.82), (0.04, 2.65, 0.12), m_blue)
    add_box("BlueStripeR", (0.87, 0.10, 0.82), (0.04, 2.65, 0.12), m_blue)

    # Panoramic windshield & rear window
    add_box("Windshield", (0, 1.18, 1.48), (1.54, 0.07, 1.08), m_glass, rot=(0.45, 0, 0))
    add_box("RearWindow", (0, -1.36, 1.48), (1.46, 0.07, 0.96), m_glass, rot=(-0.18, 0, 0))

    # Dashboard + 3 Interior Seats (1 front driver + 2 rear passengers)
    add_box("Dashboard", (0, 1.06, 1.04), (1.42, 0.34, 0.26), m_dark, bevel=0.03)
    add_seat("Seat_Driver", (0.0, 0.38, 0.70), m_seat, m_blue, scale=0.92)
    add_seat("Seat_RearL", (-0.42, -0.56, 0.70), m_seat, m_blue, scale=0.90)
    add_seat("Seat_RearR", (0.42, -0.56, 0.70), m_seat, m_blue, scale=0.90)

    # Functional hinged doors (Door_L, Door_R)
    for side_name, sx in (("L", -0.84), ("R", 0.84)):
        piv = make_pivot(f"Door_{side_name}", (sx, 0.65, 1.25))
        add_box(f"DoorLow_{side_name}", (0, -0.68, -0.34), (0.08, 1.34, 0.62), m_white, parent=piv, bevel=0.02)
        add_box(f"DoorGlass_{side_name}", (0, -0.68, 0.30), (0.06, 1.28, 0.68), m_glass, parent=piv)

    add_box("Headlights", (0, 1.94, 0.84), (1.28, 0.06, 0.14), m_led)
    add_box("Taillights", (0, -1.42, 0.88), (1.22, 0.06, 0.12), m_tail)

    ground_and_export("il_enclosed_snowmobile.glb")


# ==============================================================================
# 8 & 10. ICE LAND — TRACKED EXPLORATION VEHICLE & SNOW RESCUE VEHICLE
# ==============================================================================
def build_tracked_arctic_truck(is_rescue=False, filename="il_tracked_explorer.glb"):
    clear_scene()
    m_white = make_mat("ArcticWhite", (0.93, 0.95, 0.98), roughness=0.22, metallic=0.22, clearcoat=0.7)
    m_accent = make_mat(
        "ArcticAccent",
        (0.95, 0.36, 0.06) if is_rescue else (0.10, 0.44, 0.78),
        roughness=0.28,
        metallic=0.35,
    )
    m_dark = make_mat("ArcticDark", (0.10, 0.12, 0.15), roughness=0.52, metallic=0.55)
    m_rubber = make_mat("TrackBelt", (0.05, 0.05, 0.06), roughness=0.90)
    m_glass = make_mat("CabinGlass", (0.62, 0.82, 0.96), roughness=0.06, alpha=0.35)
    m_seat = make_mat("CabinSeat", (0.18, 0.22, 0.28), roughness=0.58)
    m_led = make_mat("RoofLED", (0.95, 0.98, 1.0), roughness=0.1, emission=(0.95, 0.98, 1.0), emission_strength=3.0)
    m_red = make_mat("EmergRed", (1.0, 0.12, 0.10), roughness=0.12, emission=(1.0, 0.12, 0.10), emission_strength=3.6)
    m_blue = make_mat("EmergBlue", (0.10, 0.45, 1.0), roughness=0.12, emission=(0.10, 0.45, 1.0), emission_strength=3.6)

    # 4 Articulated Triangular Snow Track Pods (2 front, 2 rear)
    track_positions = [(-1.04, 1.48), (1.04, 1.48), (-1.04, -1.35), (1.04, -1.35)]
    for ti, (tx, ty) in enumerate(track_positions):
        add_box(f"TrackPod_{ti}", (tx, ty, 0.38), (0.44, 1.38, 0.62), m_rubber, bevel=0.12)
        add_cyl(f"Wheel_Drive_{ti}", (tx, ty, 0.56), 0.24, 0.46, m_dark, rot=(0, math.pi / 2, 0), verts=14)
        for ry in (-0.38, 0.0, 0.38):
            add_cyl(f"Wheel_Roll_{ti}_{ry}", (tx, ty + ry, 0.18), 0.14, 0.46, m_dark, rot=(0, math.pi / 2, 0), verts=12)

    # Heavy chassis, bullbar & winch
    add_box("Chassis", (0, 0.05, 0.78), (2.05, 4.45, 0.36), m_dark, bevel=0.04)
    add_box("Bullbar", (0, 2.38, 0.94), (1.88, 0.24, 0.44), m_dark, bevel=0.04)
    add_cyl("WinchDrum", (0, 2.46, 0.88), 0.12, 0.42, m_accent, rot=(0, math.pi / 2, 0))

    # Hood & main cabin shell
    add_box("Hood", (0, 1.68, 1.24), (1.92, 1.28, 0.62), m_white, bevel=0.07)
    add_box("Grille", (0, 2.33, 1.22), (1.24, 0.06, 0.42), m_dark)
    add_box("CabinLower", (0, -0.45, 1.26), (2.06, 3.12, 0.68), m_white, bevel=0.05)
    add_box("CabinRoof", (0, -0.48, 2.38), (1.98, 3.06, 0.16), m_white, bevel=0.05)
    add_box("AccentStripeL", (-1.04, -0.25, 1.22), (0.04, 3.80, 0.22), m_accent)
    add_box("AccentStripeR", (1.04, -0.25, 1.22), (0.04, 3.80, 0.22), m_accent)

    # Glass windows & pillars
    add_box("Windshield", (0, 1.06, 1.92), (1.84, 0.07, 0.84), m_glass, rot=(0.24, 0, 0))
    for sx in (-1.01, 1.01):
        add_box(f"SideGlass_{sx}", (sx, -0.95, 1.92), (0.06, 1.96, 0.76), m_glass)

    # Interior seats & rescue stretcher or expedition storage
    add_box("Dashboard", (0, 0.94, 1.48), (1.76, 0.36, 0.32), m_dark, bevel=0.03)
    add_seat("Seat_FL", (-0.50, 0.42, 0.98), m_seat, m_accent, scale=0.95)
    add_seat("Seat_FR", (0.50, 0.42, 0.98), m_seat, m_accent, scale=0.95)
    add_seat("Seat_ML", (-0.50, -0.48, 0.98), m_seat, m_accent, scale=0.95)
    add_seat("Seat_MR", (0.50, -0.48, 0.98), m_seat, m_accent, scale=0.95)
    if is_rescue:
        # Rescue stretcher & medical locker in rear
        add_box("RescueStretcher", (-0.42, -1.42, 1.24), (0.68, 1.35, 0.18), m_accent, bevel=0.03)
        add_box("MedKit", (0.52, -1.42, 1.28), (0.48, 0.56, 0.42), m_red, bevel=0.03)
    else:
        add_seat("Seat_RL", (-0.50, -1.35, 0.98), m_seat, m_accent, scale=0.92)
        add_seat("Seat_RR", (0.50, -1.35, 0.98), m_seat, m_accent, scale=0.92)

    # Hinged front doors + rear tailgate
    for side_name, sx in (("L", -1.03), ("R", 1.03)):
        piv = make_pivot(f"Door_{side_name}", (sx, 0.96, 1.56))
        add_box(f"DoorBody_{side_name}", (0, -0.52, -0.26), (0.08, 1.02, 0.72), m_white, parent=piv, bevel=0.02)
        add_box(f"DoorWin_{side_name}", (0, -0.52, 0.36), (0.06, 0.94, 0.62), m_glass, parent=piv)

    tg = make_pivot("Tailgate", (0, -2.02, 2.28))
    add_box("TailgatePanel", (0, 0, -0.68), (1.84, 0.10, 1.32), m_white, parent=tg, bevel=0.03)

    # Roof rack + expedition gear or emergency lightbar
    add_box("RoofRack", (0, -0.58, 2.52), (1.76, 2.55, 0.08), m_dark)
    if is_rescue:
        add_box("Light_Red", (-0.42, 0.74, 2.58), (0.72, 0.22, 0.14), m_red, bevel=0.03)
        add_box("Light_Blue", (0.42, 0.74, 2.58), (0.72, 0.22, 0.14), m_blue, bevel=0.03)
        add_box("RescueBox", (0, -0.82, 2.72), (1.32, 1.45, 0.32), m_dark, bevel=0.03)
    else:
        add_box("RoofLightBar", (0, 0.82, 2.56), (1.42, 0.14, 0.12), m_led)
        for ci, cy in enumerate((-0.15, -0.85, -1.48)):
            add_box(f"CargoCrate_{ci}", (0, cy, 2.72), (1.44, 0.56, 0.34), m_dark if ci % 2 == 0 else m_accent, bevel=0.03)

    add_box("Headlights", (0, 2.34, 1.24), (1.78, 0.06, 0.18), m_led)

    ground_and_export(filename)


# ==============================================================================
# 9. ICE LAND — ARCTIC DOG SLED WITH 2 ARTICULATED HUSKY SLED DOGS
# ==============================================================================
def build_husky_dog(prefix, cx, cy, m_fur_grey, m_fur_white, m_dark, m_harness):
    root = make_pivot(f"{prefix}_Root", (cx, cy, 0.0))
    # Torso
    add_box(f"{prefix}_Body", (0, 0, 0.54), (0.28, 0.76, 0.32), m_fur_grey, parent=root, bevel=0.09)
    add_box(f"{prefix}_Belly", (0, 0, 0.44), (0.24, 0.66, 0.16), m_fur_white, parent=root, bevel=0.06)
    add_box(f"{prefix}_Harness", (0, 0.06, 0.54), (0.31, 0.24, 0.35), m_harness, parent=root, bevel=0.02)

    # Head pivot (animated bob)
    head = make_pivot(f"{prefix}_Head", (0, 0.38, 0.68), parent=root)
    add_box(f"{prefix}_Neck", (0, 0.06, 0.04), (0.18, 0.22, 0.20), m_fur_grey, rot=(-0.45, 0, 0), parent=head, bevel=0.05)
    add_box(f"{prefix}_Skull", (0, 0.18, 0.14), (0.20, 0.24, 0.20), m_fur_grey, parent=head, bevel=0.06)
    add_box(f"{prefix}_Snout", (0, 0.32, 0.10), (0.12, 0.18, 0.11), m_fur_white, parent=head, bevel=0.03)
    add_sphere(f"{prefix}_Nose", (0, 0.41, 0.12), 0.032, m_dark, parent=head)
    for ex in (-0.07, 0.07):
        add_cone(f"{prefix}_Ear_{ex}", (ex, 0.15, 0.28), 0.045, 0.01, 0.11, m_fur_grey, parent=head)

    # Tail pivot (animated wag)
    tail = make_pivot(f"{prefix}_Tail", (0, -0.38, 0.62), parent=root)
    add_cyl(f"{prefix}_TailMesh", (0, -0.14, 0.12), 0.055, 0.36, m_fur_grey, rot=(0.95, 0, 0), parent=tail)

    # 4 Articulated Legs (Leg_FL, Leg_FR, Leg_BL, Leg_BR)
    legs = [
        ("Leg_FL", -0.11, 0.26),
        ("Leg_FR", 0.11, 0.26),
        ("Leg_BL", -0.11, -0.26),
        ("Leg_BR", 0.11, -0.26),
    ]
    for lname, lx, ly in legs:
        lp = make_pivot(f"{prefix}_{lname}", (lx, ly, 0.42), parent=root)
        add_cyl(f"{prefix}_{lname}_Upper", (0, 0, -0.18), 0.048, 0.36, m_fur_white, parent=lp, verts=10)
        add_box(f"{prefix}_{lname}_Paw", (0, 0.04, -0.38), (0.08, 0.12, 0.06), m_fur_white, parent=lp, bevel=0.02)


def build_il_dog_sled():
    clear_scene()
    m_wood = make_mat("SledAshWood", (0.56, 0.38, 0.20), roughness=0.48, metallic=0.05)
    m_steel = make_mat("RunnerSteel", (0.28, 0.32, 0.38), roughness=0.28, metallic=0.86)
    m_fur = make_mat("SledFur", (0.32, 0.26, 0.22), roughness=0.92)
    m_harness = make_mat("HarnessBlue", (0.12, 0.46, 0.82), roughness=0.45)
    m_husky_grey = make_mat("HuskyGrey", (0.42, 0.45, 0.50), roughness=0.82)
    m_husky_white = make_mat("HuskyWhite", (0.92, 0.94, 0.96), roughness=0.80)
    m_dark = make_mat("DogNose", (0.06, 0.06, 0.07), roughness=0.3)

    # Curved steel & wood runners (z=0.03)
    for sx in (-0.42, 0.42):
        add_box(f"Runner_{sx}", (sx, -0.25, 0.04), (0.06, 2.35, 0.06), m_steel, bevel=0.01)
        add_box(f"RunnerBow_{sx}", (sx, 1.05, 0.20), (0.06, 0.48, 0.06), m_wood, rot=(0.68, 0, 0))
        add_box(f"SideRail_{sx}", (sx, -0.15, 0.46), (0.05, 1.72, 0.05), m_wood)
        for py in (-0.92, -0.28, 0.38):
            add_cyl(f"Stanchion_{sx}_{py}", (sx, py, 0.25), 0.024, 0.42, m_wood, verts=10)

    # Front brushbow & musher rear handlebar
    add_torus("BrushBow", (0, 1.24, 0.34), 0.42, 0.028, m_wood, rot=(math.pi / 2, 0, 0))
    add_cyl("MusherPostL", (-0.40, -1.16, 0.58), 0.024, 1.04, m_wood, rot=(-0.18, 0, 0))
    add_cyl("MusherPostR", (0.40, -1.16, 0.58), 0.024, 1.04, m_wood, rot=(-0.18, 0, 0))
    add_cyl("MusherHandlebar", (0, -1.26, 1.06), 0.026, 0.86, m_steel, rot=(0, math.pi / 2, 0))

    # Slatted deck + fur-lined passenger seat + rear standing deck
    add_box("SledDeck", (0, -0.18, 0.28), (0.82, 1.88, 0.06), m_wood)
    add_box("FurSeatBase", (0, -0.05, 0.38), (0.74, 0.96, 0.16), m_fur, bevel=0.04)
    add_box("FurSeatBack", (0, -0.58, 0.66), (0.72, 0.16, 0.54), m_fur, rot=(0.20, 0, 0), bevel=0.04)
    add_box("GearPack", (0, -0.84, 0.56), (0.58, 0.34, 0.44), m_harness, bevel=0.04)

    # Towline & harness ropes to 2 Husky Sled Dogs ahead of sled
    add_cyl("MainTowLine", (0, 1.95, 0.42), 0.014, 1.55, m_harness, rot=(math.pi / 2, 0, 0))
    for sx in (-0.42, 0.42):
        add_cyl(f"LeadLine_{sx}", (sx * 0.55, 2.38, 0.48), 0.012, 0.95, m_harness, rot=(math.pi / 2, 0, -0.35 * (1 if sx > 0 else -1)))

    build_husky_dog("Dog1", -0.44, 2.82, m_husky_grey, m_husky_white, m_dark, m_harness)
    build_husky_dog("Dog2", 0.44, 2.82, m_husky_grey, m_husky_white, m_dark, m_harness)

    ground_and_export("il_dog_sled.glb")


# ==============================================================================
# 11. ICE LAND — MOUNTAIN SKI LIFT GONDOLA CABIN
# ==============================================================================
def build_il_ski_lift_cabin():
    clear_scene()
    m_dark = make_mat("LiftCharcoal", (0.14, 0.17, 0.22), roughness=0.32, metallic=0.72)
    m_silver = make_mat("LiftSteel", (0.76, 0.80, 0.86), roughness=0.24, metallic=0.88)
    m_blue = make_mat("LiftBlue", (0.14, 0.46, 0.82), roughness=0.26, metallic=0.45)
    m_glass = make_mat("LiftGlass", (0.68, 0.88, 1.0), roughness=0.05, alpha=0.32)
    m_seat = make_mat("LiftBench", (0.22, 0.26, 0.34), roughness=0.58)

    # Rounded octagonal panoramic gondola cabin (floor at z=0.08, height ~2.2m, hanger arm up to z=3.35)
    add_box("CabinFloor", (0, 0, 0.12), (1.92, 2.15, 0.20), m_dark, bevel=0.06)
    add_box("CabinRoof", (0, 0, 2.24), (1.84, 2.04, 0.18), m_silver, bevel=0.07)
    add_box("LowerBand", (0, 0, 0.48), (1.96, 2.18, 0.56), m_dark, bevel=0.05)
    add_box("BlueStripe", (0, 0, 0.62), (1.99, 2.20, 0.12), m_blue)

    # Panoramic glass walls
    add_box("FrontGlass", (0, 1.04, 1.44), (1.76, 0.06, 1.38), m_glass)
    add_box("RearGlass", (0, -1.04, 1.44), (1.76, 0.06, 1.38), m_glass)
    for sx in (-0.94, 0.94):
        for sy in (-0.96, 0.96):
            add_cyl(f"CornerPillar_{sx}_{sy}", (sx, sy, 1.24), 0.055, 1.98, m_dark, verts=10)

    # Interior facing benches (4-person capacity)
    add_box("BenchF", (0, 0.64, 0.52), (1.58, 0.42, 0.14), m_seat, bevel=0.03)
    add_box("BenchR", (0, -0.64, 0.52), (1.58, 0.42, 0.14), m_seat, bevel=0.03)

    # Sliding doors (Door_Slide_L, Door_Slide_R)
    for side_name, sx in (("L", -0.96), ("R", 0.96)):
        piv = make_pivot(f"Door_Slide_{side_name}", (sx, 0, 1.28))
        add_box(f"LiftDoor_{side_name}", (0, 0, 0), (0.06, 1.15, 1.62), m_glass, parent=piv)

    # Overhead steel hanger arm & cable grip clamp
    add_cyl("HangerStem", (0, 0, 2.82), 0.07, 1.12, m_silver)
    add_box("CableGrip", (0, 0, 3.40), (0.36, 0.72, 0.24), m_dark, bevel=0.04)

    ground_and_export("il_ski_lift_cabin.glb")


# ==============================================================================
# 12 & 13. UNDERWATER WORLD — SINGLE & DOUBLE UNDERWATER SCOOTER
# ==============================================================================
def build_uw_scooter(two_seater=False, filename="uw_single_scooter.glb"):
    clear_scene()
    m_white = make_mat("UWWhite", (0.93, 0.96, 0.99), roughness=0.20, metallic=0.22, clearcoat=0.8)
    m_blue = make_mat("UWCobalt", (0.08, 0.36, 0.78), roughness=0.24, metallic=0.52, clearcoat=0.7)
    m_dark = make_mat("UWDark", (0.08, 0.10, 0.14), roughness=0.45, metallic=0.6)
    m_cyan = make_mat("UWCyanLED", (0.14, 0.94, 1.0), roughness=0.12, emission=(0.14, 0.94, 1.0), emission_strength=3.2)

    ext = 0.78 if two_seater else 0.0

    # Hydrodynamic hull & side dive planes
    add_box("HullCore", (0, 0, 0.42), (0.76, 1.92 + ext, 0.46), m_white, bevel=0.14)
    add_sphere("HullBow", (0, 0.96 + ext * 0.5, 0.40), 0.42, m_blue, scale=(0.92, 1.15, 0.62))
    add_box("BlueDeck", (0, 0.15, 0.64), (0.58, 1.56 + ext, 0.12), m_blue, bevel=0.04)

    # Twin bow headlights
    for sx in (-0.22, 0.22):
        add_cyl(f"BowLight_{sx}", (sx, 1.32 + ext * 0.5, 0.34), 0.085, 0.08, m_cyan, rot=(math.pi / 2, 0, 0))

    # Front handlebars & control screen
    add_cyl("HandlebarF", (0, 0.58 + ext * 0.35, 0.86), 0.025, 0.68, m_dark, rot=(0, math.pi / 2, 0))
    add_box("ControlPanelF", (0, 0.62 + ext * 0.35, 0.88), (0.24, 0.10, 0.14), m_cyan, rot=(-0.4, 0, 0))

    # Rider seat(s)
    add_seat("Seat_Front", (0, -0.02 + ext * 0.28, 0.66), m_dark, m_blue, scale=0.84)
    if two_seater:
        add_seat("Seat_Rear", (0, -0.68, 0.70), m_dark, m_blue, scale=0.84)
        add_cyl("HandlebarR", (0, -0.26, 0.88), 0.022, 0.62, m_dark, rot=(0, math.pi / 2, 0))

    # Rear shrouded propeller unit(s) (Prop_1, Prop_2)
    prop_xs = (-0.28, 0.28) if two_seater else (0.0,)
    for pi, px in enumerate(prop_xs, start=1):
        py = -1.04 - ext * 0.5
        add_torus(f"Shroud_{pi}", (px, py, 0.54), 0.28, 0.055, m_blue, rot=(math.pi / 2, 0, 0))
        add_torus(f"ShroudLED_{pi}", (px, py - 0.04, 0.54), 0.27, 0.018, m_cyan, rot=(math.pi / 2, 0, 0))
        ppiv = make_pivot(f"Prop_{pi}", (px, py, 0.54))
        add_cyl(f"PropHub_{pi}", (0, 0, 0), 0.075, 0.14, m_dark, rot=(math.pi / 2, 0, 0), parent=ppiv)
        for bi in range(4):
            ang = bi * math.pi * 0.5
            add_box(
                f"PropBlade_{pi}_{bi}",
                (math.cos(ang) * 0.14, 0, math.sin(ang) * 0.14),
                (0.24, 0.025, 0.07),
                m_white,
                rot=(0.35, ang, 0),
                parent=ppiv,
            )

    ground_and_export(filename)


# ==============================================================================
# 14 & 15. UNDERWATER WORLD — 1P & 2P MINI-SUBMARINES
# ==============================================================================
def build_uw_minisub(two_seater=False, filename="uw_mini_sub_1p.glb"):
    clear_scene()
    m_white = make_mat("SubWhite", (0.93, 0.96, 0.99), roughness=0.22, metallic=0.30, clearcoat=0.8)
    m_blue = make_mat("SubBlue", (0.09, 0.36, 0.72), roughness=0.28, metallic=0.55)
    m_dark = make_mat("SubSteel", (0.12, 0.15, 0.20), roughness=0.42, metallic=0.75)
    m_dome = make_mat("SubAcrylicDome", (0.72, 0.92, 1.0), roughness=0.04, metallic=0.05, alpha=0.28)
    m_seat = make_mat("SubLeather", (0.58, 0.44, 0.30) if two_seater else (0.16, 0.20, 0.26), roughness=0.55)
    m_cyan = make_mat("SubLED", (0.20, 0.95, 1.0), roughness=0.12, emission=(0.20, 0.95, 1.0), emission_strength=3.2)

    w_scale = 1.32 if two_seater else 1.0

    # Bottom landing skids & ballast tanks (grounded at z=0)
    for sx in (-0.84 * w_scale, 0.84 * w_scale):
        add_cyl(f"Skid_{sx}", (sx, 0, 0.08), 0.075, 2.25, m_dark, rot=(math.pi / 2, 0, 0), verts=14)
        add_cyl(f"Ballast_{sx}", (sx * 0.92, -0.10, 0.36), 0.22, 1.75, m_blue, rot=(math.pi / 2, 0, 0), verts=16)

    # Pressure-resistant rear hull & docking collar
    add_sphere("RearHull", (0, -0.35, 1.28), 1.06, m_white, scale=(1.04 * w_scale, 1.08, 1.0))
    add_torus("DomeFrameRing", (0, 0.22, 1.28), 1.02 * (1.14 if two_seater else 1.0), 0.09, m_dark, rot=(math.pi / 2, 0, 0))

    # Huge crystal-clear acrylic viewing dome (+Y front)
    add_sphere("ViewingDome", (0, 0.32, 1.28), 1.02, m_dome, scale=(1.06 * w_scale, 1.04, 0.98), segs=24, rings=16)

    # Interior floor, control console & seats
    add_box("InteriorFloor", (0, 0.12, 0.54), (1.36 * w_scale, 1.32, 0.12), m_dark)
    add_box("ControlDesk", (0, 0.86, 0.92), (1.12 * w_scale, 0.28, 0.24), m_dark, bevel=0.03)
    add_box("SonarScreen", (0, 0.78, 1.02), (0.76 * w_scale, 0.05, 0.16), m_cyan)
    if two_seater:
        add_seat("Seat_Pilot", (-0.42, 0.12, 0.62), m_seat, m_dark, scale=0.88)
        add_seat("Seat_CoPilot", (0.42, 0.12, 0.62), m_seat, m_dark, scale=0.88)
    else:
        add_seat("Seat_Pilot", (0.0, 0.12, 0.62), m_seat, m_dark, scale=0.92)

    # Top openable circular pressure hatch (Door_Hatch -> pivots upward on Tailgate-style X axis)
    hpiv = make_pivot("Tailgate", (0, -0.32, 2.32))
    add_cyl("HatchRing", (0, 0.22, 0.04), 0.44 * (1.12 if two_seater else 1.0), 0.12, m_blue, parent=hpiv, verts=20)
    add_cyl("HatchGlass", (0, 0.22, 0.10), 0.30, 0.06, m_dome, parent=hpiv, verts=18)

    # Twin side vectored ducted thrusters (Prop_1, Prop_2)
    for pi, sx in enumerate((-1.26 * w_scale, 1.26 * w_scale), start=1):
        add_torus(f"ThrusterDuct_{pi}", (sx, -0.25, 0.98), 0.30, 0.06, m_blue, rot=(math.pi / 2, 0, 0))
        add_cyl(f"ThrusterArm_{pi}", (sx * 0.78, -0.25, 0.98), 0.07, 0.56, m_dark, rot=(0, math.pi / 2, 0))
        ppiv = make_pivot(f"Prop_{pi}", (sx, -0.25, 0.98))
        add_cyl(f"PropHub_{pi}", (0, 0, 0), 0.08, 0.16, m_dark, rot=(math.pi / 2, 0, 0), parent=ppiv)
        for bi in range(4):
            ang = bi * math.pi * 0.5
            add_box(
                f"PropBlade_{pi}_{bi}",
                (math.cos(ang) * 0.15, 0, math.sin(ang) * 0.15),
                (0.24, 0.025, 0.07),
                m_white,
                rot=(0.35, ang, 0),
                parent=ppiv,
            )

    # Bow floodlights & top beacon
    for sx in (-0.42 * w_scale, 0.42 * w_scale):
        add_cyl(f"FloodLight_{sx}", (sx, 1.04, 0.48), 0.11, 0.10, m_cyan, rot=(math.pi / 2, 0, 0))
    add_cyl("TopBeacon", (0, -0.58, 2.42), 0.08, 0.18, m_cyan)

    ground_and_export(filename)


def main():
    # Batch 13 — Neon City (4)
    build_nc_single_hoverboard()
    build_nc_double_hoverboard()
    build_nc_flying_taxi()
    build_nc_maglev_train()

    # Batch 14 — Ice Land Snowmobiles & Tracked Explorer (4)
    build_snowmobile(two_seater=False, filename="il_single_snowmobile.glb")
    build_snowmobile(two_seater=True, filename="il_two_seater_snowmobile.glb")
    build_il_enclosed_snowmobile()
    build_tracked_arctic_truck(is_rescue=False, filename="il_tracked_explorer.glb")

    # Batch 15 — Ice Land Dog Sled, Snow Rescue & Ski Lift (3)
    build_il_dog_sled()
    build_tracked_arctic_truck(is_rescue=True, filename="il_snow_rescue.glb")
    build_il_ski_lift_cabin()

    # Batch 16 — Underwater World Scooters & Mini-Submarines (4)
    build_uw_scooter(two_seater=False, filename="uw_single_scooter.glb")
    build_uw_scooter(two_seater=True, filename="uw_double_scooter.glb")
    build_uw_minisub(two_seater=False, filename="uw_mini_sub_1p.glb")
    build_uw_minisub(two_seater=True, filename="uw_mini_sub_2p.glb")

    print("[GLB] All 15 Group 4 vehicles generated successfully!")


if __name__ == "__main__":
    main()
