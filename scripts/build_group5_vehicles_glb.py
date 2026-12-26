"""
Build all 11 Group 5 realistic 3D GLB vehicles for SISHNA-WORLD:

Batch 17 — Underwater World (3):
  1. assets/models/vehicles/uw_glass_sub_3p.glb           (Three-Person Glass Submarine: huge panoramic acrylic dome, 3 seats, console, top hatch, 3 shrouded thrusters)
  2. assets/models/vehicles/uw_large_exploration_sub.glb  (Large Exploration Submarine: long deep-sea research hull, bow observation dome, 4 portholes/side, conning tower, robotic arm, 4 rear thrusters, boarding hatch)
  3. assets/models/vehicles/uw_giant_sea_turtle.glb       (Giant Sea Turtle Ride: living organic sea turtle, patterned hexagonal carapace, articulated front/rear flippers, head, gentle leather & brass riding saddle)

Batch 18 — Galaxy Zone (4):
  4. assets/models/vehicles/gz_space_pod_1p.glb           (Single-Person Space Pod: compact teardrop white/navy pod, curved canopy hatch, 1 captain seat, tripod landing legs, twin cyan rear thrusters)
  5. assets/models/vehicles/gz_spacecraft_2p.glb          (Two-Seat Spacecraft: sleek twin-fin white/cobalt personal craft, wide canopy, 2 side-by-side seats, side plasma thrusters, landing gear)
  6. assets/models/vehicles/gz_spacecraft_3p.glb          (Three-Seat Personal Spacecraft: wide pearl-white/violet 3-seat cruiser, panoramic bubble canopy, 3 seats, twin side + dual rear ion thrusters, 4 landing legs)
  7. assets/models/vehicles/gz_space_rover.glb            (Space Rover: rugged 6-wheel planetary rover, independent suspension struts, enclosed cab, 4 seats, roof camera mast, front robotic arm, headlights)

Batch 19 — Galaxy Zone (4):
  8. assets/models/vehicles/gz_alien_hover.glb            (Alien Hover Vehicle: metallic-silver/iridescent-purple hover car, twin gullwing doors, 3 seats, 4 underside glowing anti-grav levitation modules)
  9. assets/models/vehicles/gz_flying_space_taxi.glb      (Flying Space Taxi: autonomous white/slate 4-seat eVTOL taxi, 4 outrigger ducted VTOL rotors, sliding cabin doors, tricycle landing gear)
 10. assets/models/vehicles/gz_interplanetary_shuttle.glb (Interplanetary Passenger Shuttle: long sleek white/navy space liner, cockpit bridge, passenger cabin windows, boarding ramp, 4 rear ion engines)
 11. assets/models/vehicles/gz_large_exploration_craft.glb(Large Exploration Spacecraft: iconic deep-space vessel with rotating central centrifuge ring, command bridge, solar arrays, docking port, 5 fusion engines)

Conventions (matching Groups 1-4, normalized in Three.js via model.rotation.y = Math.PI):
  - Forward = +Y in Blender
  - Up = +Z in Blender
  - Grounded cleanly at min_z = 0 (minY = 0 on export)
  - Articulated named parts:
      Wheel_*, Rotor_*, Prop_*, Door_*, Tailgate,
      Turtle_Flipper_FL, Turtle_Flipper_FR, Turtle_Flipper_BL, Turtle_Flipper_BR, Turtle_Head,
      Ring_Centrifuge, Arm_Scanner

Run with:
  blender --background --python scripts/build_group5_vehicles_glb.py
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


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), rot=(0, 0, 0), parent=None, segs=20, rings=14):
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


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), parent=None, maj_segs=28, min_segs=10):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=maj_segs,
        minor_segments=min_segs,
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


def add_seat(name_prefix, loc, mat_seat, mat_trim, parent=None, scale=1.0):
    x, y, z = loc
    add_box(f"{name_prefix}_Base", (x, y, z + 0.08 * scale), (0.48 * scale, 0.46 * scale, 0.12 * scale), mat_seat, parent=parent, bevel=0.03)
    add_box(f"{name_prefix}_Back", (x, y - 0.20 * scale, z + 0.36 * scale), (0.46 * scale, 0.11 * scale, 0.54 * scale), mat_seat, rot=(0.14, 0, 0), parent=parent, bevel=0.03)
    add_box(f"{name_prefix}_Head", (x, y - 0.24 * scale, z + 0.68 * scale), (0.24 * scale, 0.09 * scale, 0.18 * scale), mat_trim, parent=parent, bevel=0.025)


def add_thruster_pod(prefix, loc, radius, length, mat_hull, mat_dark, mat_glow, parent=None, prop_name=None):
    x, y, z = loc
    # Outer shroud
    add_cyl(f"{prefix}_Shroud", (x, y, z), radius, length, mat_hull, rot=(math.pi / 2, 0, 0), verts=20, parent=parent)
    add_torus(f"{prefix}_LipF", (x, y + length * 0.46, z), radius * 0.96, radius * 0.12, mat_dark, rot=(math.pi / 2, 0, 0), parent=parent)
    add_torus(f"{prefix}_LipR", (x, y - length * 0.46, z), radius * 0.96, radius * 0.12, mat_glow, rot=(math.pi / 2, 0, 0), parent=parent)
    # Glowing core / nozzle
    add_cyl(f"{prefix}_Core", (x, y - length * 0.32, z), radius * 0.62, length * 0.4, mat_glow, rot=(math.pi / 2, 0, 0), verts=16, parent=parent)
    if prop_name:
        piv = make_pivot(prop_name, (x, y - length * 0.12, z), parent=parent)
        add_cyl(f"{prefix}_Hub", (0, 0, 0), radius * 0.24, length * 0.28, mat_dark, rot=(math.pi / 2, 0, 0), verts=12, parent=piv)
        for i in range(4):
            ang = i * (math.pi / 2)
            add_box(f"{prefix}_Blade{i}", (math.cos(ang) * radius * 0.48, 0, math.sin(ang) * radius * 0.48),
                    (radius * 0.68, 0.05, radius * 0.18), mat_dark, rot=(0, ang, 0), parent=piv)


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


# ==============================================================================
# 1. UNDERWATER WORLD — THREE-PERSON GLASS SUBMARINE
# ==============================================================================
def build_uw_glass_sub_3p():
    clear_scene()
    m_white = make_mat("SubWhite", (0.91, 0.94, 0.98), roughness=0.22, metallic=0.35, clearcoat=0.75)
    m_navy = make_mat("SubNavy", (0.08, 0.25, 0.50), roughness=0.28, metallic=0.45, clearcoat=0.5)
    m_dark = make_mat("SubDark", (0.12, 0.16, 0.22), roughness=0.45, metallic=0.78)
    m_glass = make_mat("SubGlass", (0.72, 0.92, 1.0), roughness=0.05, metallic=0.1, alpha=0.28, clearcoat=0.95)
    m_seat = make_mat("SubSeat", (0.78, 0.82, 0.88), roughness=0.58, metallic=0.05)
    m_cyan = make_mat("SubCyan", (0.14, 0.88, 1.0), roughness=0.15, emission=(0.14, 0.88, 1.0), emission_strength=3.0)
    m_lamp = make_mat("SubLamp", (0.95, 0.98, 1.0), roughness=0.1, emission=(0.95, 0.98, 1.0), emission_strength=3.6)

    # Lower ballast keel & skids (grounded cleanly)
    add_box("KeelBase", (0, -0.15, 0.36), (2.25, 3.65, 0.42), m_white, bevel=0.14)
    add_box("KeelTrim", (0, -0.15, 0.24), (2.0, 3.35, 0.24), m_navy, bevel=0.08)
    for sx in (-1.05, 1.05):
        add_box(f"Skid_{sx}", (sx, -0.1, 0.10), (0.20, 3.1, 0.14), m_dark, bevel=0.03)

    # Spacious cabin floor & rear pressure bulkhead
    add_box("CabinFloor", (0, 0.22, 0.60), (2.20, 2.35, 0.10), m_dark, bevel=0.02)
    add_sphere("RearBulkhead", (0, -1.45, 1.38), 1.18, m_white, scale=(1.05, 1.25, 0.92))
    add_torus("DomeFrameRing", (0, 0.22, 1.38), 1.28, 0.12, m_white, rot=(math.pi / 2, 0, 0))
    add_torus("DomeSealRing", (0, 0.26, 1.38), 1.24, 0.06, m_navy, rot=(math.pi / 2, 0, 0))

    # Huge panoramic transparent pressure dome (forward + sides clearly visible!)
    add_sphere("PanoramicGlassDome", (0, 0.42, 1.40), 1.34, m_glass, scale=(1.04, 1.32, 0.92), segs=28, rings=18)

    # 3 distinct side-by-side passenger seats (matching computeSeatTransform: x = -0.62, 0, +0.62)
    add_seat("SeatL", (-0.62, 0.12, 0.64), m_seat, m_navy, scale=0.95)
    add_seat("SeatC", (0.0, 0.18, 0.64), m_seat, m_navy, scale=0.95)
    add_seat("SeatR", (0.62, 0.12, 0.64), m_seat, m_navy, scale=0.95)

    # Curved glowing blue instrument dashboard & dual joysticks
    add_box("DashConsole", (0, 1.18, 1.02), (1.45, 0.34, 0.26), m_dark, rot=(0.18, 0, 0), bevel=0.04)
    add_box("DashScreen", (0, 1.12, 1.10), (1.18, 0.05, 0.18), m_cyan, rot=(-0.35, 0, 0))
    add_cyl("Joystick", (0, 0.96, 1.08), 0.03, 0.22, m_dark, rot=(0.25, 0, 0))

    # Functional top panoramic hatch (hinged at rear, opens upward on boarding)
    hatch_piv = make_pivot("Tailgate", (0, -0.58, 2.46))
    add_box("TopHatchFrame", (0, 0.45, 0.06), (1.28, 0.95, 0.14), m_white, parent=hatch_piv, bevel=0.04)
    add_box("TopHatchGlass", (0, 0.45, 0.10), (0.98, 0.68, 0.06), m_glass, parent=hatch_piv)
    add_cyl("TopBeacon", (0, -0.25, 2.58), 0.10, 0.16, m_cyan)

    # 3 Shrouded Underwater Thrusters (left side pod, right side pod, rear center booster)
    add_thruster_pod("ThrusterL", (-1.52, -0.78, 1.10), 0.40, 0.92, m_white, m_dark, m_cyan, prop_name="Prop_L")
    add_thruster_pod("ThrusterR", (1.52, -0.78, 1.10), 0.40, 0.92, m_white, m_dark, m_cyan, prop_name="Prop_R")
    add_thruster_pod("ThrusterC", (0.0, -2.55, 1.38), 0.44, 0.85, m_navy, m_dark, m_cyan, prop_name="Prop_C")
    for sx in (-1, 1):
        add_box(f"PodPylon_{sx}", (sx * 1.18, -0.78, 1.10), (0.48, 0.42, 0.22), m_navy, bevel=0.03)

    # Twin forward LED underwater floodlights + side nav beacons
    for sx in (-0.65, 0.65):
        add_cyl(f"FloodHousing_{sx}", (sx, 1.55, 0.48), 0.13, 0.20, m_dark, rot=(math.pi / 2, 0, 0))
        add_sphere(f"FloodLens_{sx}", (sx, 1.65, 0.48), 0.11, m_lamp)
    add_box("InteriorLightStrip", (0, 0.25, 2.34), (0.92, 0.08, 0.04), m_cyan)

    ground_and_export("uw_glass_sub_3p.glb")


# ==============================================================================
# 2. UNDERWATER WORLD — LARGE EXPLORATION SUBMARINE
# ==============================================================================
def build_uw_large_exploration_sub():
    clear_scene()
    m_white = make_mat("ExpSubWhite", (0.90, 0.93, 0.97), roughness=0.25, metallic=0.40, clearcoat=0.65)
    m_navy = make_mat("ExpSubNavy", (0.07, 0.20, 0.42), roughness=0.30, metallic=0.52)
    m_gold = make_mat("ExpSubGold", (0.86, 0.64, 0.18), roughness=0.35, metallic=0.65)
    m_dark = make_mat("ExpSubDark", (0.14, 0.18, 0.24), roughness=0.48, metallic=0.80)
    m_glass = make_mat("ExpSubGlass", (0.70, 0.90, 1.0), roughness=0.05, metallic=0.12, alpha=0.30, clearcoat=0.95)
    m_seat = make_mat("ExpSubSeat", (0.28, 0.34, 0.42), roughness=0.60, metallic=0.1)
    m_cyan = make_mat("ExpSubCyan", (0.12, 0.88, 1.0), roughness=0.15, emission=(0.12, 0.88, 1.0), emission_strength=3.0)
    m_lamp = make_mat("ExpSubLamp", (1.0, 0.96, 0.85), roughness=0.1, emission=(1.0, 0.96, 0.85), emission_strength=3.8)

    # Massive cylindrical pressure hull (length ~11.2m, width ~3.2m, height ~3.9m)
    add_cyl("MainHull", (0, -0.4, 1.85), 1.56, 7.6, m_white, rot=(math.pi / 2, 0, 0), verts=28)
    add_box("MidNavyBand", (0, -0.4, 1.85), (3.18, 7.3, 0.95), m_navy, bevel=0.12)
    add_box("LowerBallastKeel", (0, -0.4, 0.48), (2.45, 7.8, 0.65), m_dark, bevel=0.12)
    add_box("GoldTrimL", (-1.62, -0.4, 1.38), (0.08, 7.1, 0.14), m_gold)
    add_box("GoldTrimR", (1.62, -0.4, 1.38), (0.08, 7.1, 0.14), m_gold)

    # Bow panoramic observation dome (pilot & navigation room)
    add_sphere("BowGlassDome", (0, 3.65, 1.85), 1.54, m_glass, scale=(1.0, 1.25, 0.96), segs=26, rings=16)
    add_torus("BowDomeFrame", (0, 3.40, 1.85), 1.56, 0.12, m_navy, rot=(math.pi / 2, 0, 0))
    add_torus("BowRibV", (0, 3.65, 1.85), 1.54, 0.06, m_dark, rot=(0, math.pi / 2, 0))

    # Cockpit dual pilot chairs + spacious passenger cabin seats inside
    add_box("InteriorFloor", (0, 0.6, 0.96), (2.2, 6.8, 0.10), m_dark)
    add_seat("PilotL", (-0.56, 3.45, 1.02), m_seat, m_gold)
    add_seat("PilotR", (0.56, 3.45, 1.02), m_seat, m_gold)
    add_box("BridgeConsole", (0, 4.35, 1.48), (1.75, 0.42, 0.32), m_dark, bevel=0.04)
    add_box("BridgeScreen", (0, 4.25, 1.62), (1.45, 0.06, 0.22), m_cyan, rot=(-0.28, 0, 0))
    for r_idx, ry in enumerate([1.85, 0.55, -0.75]):
        add_seat(f"CabinL_{r_idx}", (-0.75, ry, 1.02), m_seat, m_navy)
        add_seat(f"CabinR_{r_idx}", (0.75, ry, 1.02), m_seat, m_navy)

    # 4 Circular observation portholes along each side
    for sx in (-1, 1):
        for py in (2.0, 0.65, -0.70, -2.05):
            add_torus(f"PortholeRim_{sx}_{py}", (sx * 1.58, py, 1.88), 0.36, 0.07, m_dark, rot=(0, math.pi / 2, 0))
            add_cyl(f"PortholeGlass_{sx}_{py}", (sx * 1.55, py, 1.88), 0.32, 0.08, m_glass, rot=(0, math.pi / 2, 0))

    # Dorsal conning tower (sail) + periscopes & sonar antennas
    add_box("ConningTower", (0, 1.05, 3.65), (1.25, 2.55, 1.05), m_navy, bevel=0.18)
    add_box("TowerCap", (0, 1.05, 4.18), (1.18, 2.35, 0.16), m_white, bevel=0.05)
    add_cyl("Periscope1", (-0.18, 1.35, 4.65), 0.07, 0.95, m_dark)
    add_cyl("Antenna1", (0.22, 0.65, 4.85), 0.04, 1.35, m_dark)
    add_sphere("TowerBeacon", (0.22, 0.65, 5.52), 0.09, m_cyan)

    # Rear tail fin & 4 massive shrouded deep-sea thrusters
    add_box("TailFin", (0, -3.55, 3.25), (0.20, 1.45, 1.15), m_navy, rot=(-0.22, 0, 0), bevel=0.04)
    add_cone("TailCone", (0, -4.75, 1.85), 1.48, 0.72, 1.35, m_white, rot=(-math.pi / 2, 0, 0))
    add_thruster_pod("RearPropT", (0, -5.15, 2.48), 0.44, 0.95, m_navy, m_dark, m_cyan, prop_name="Prop_T")
    add_thruster_pod("RearPropB", (0, -5.15, 1.22), 0.44, 0.95, m_navy, m_dark, m_cyan, prop_name="Prop_B")
    add_thruster_pod("RearPropL", (-1.15, -4.95, 1.85), 0.44, 0.95, m_navy, m_dark, m_cyan, prop_name="Prop_L")
    add_thruster_pod("RearPropR", (1.15, -4.95, 1.85), 0.44, 0.95, m_navy, m_dark, m_cyan, prop_name="Prop_R")

    # Articulated front robotic research arm & deep-sea floodlights
    arm_piv = make_pivot("Arm_Scanner", (-0.75, 3.85, 0.72))
    add_box("ArmBase", (0, 0.35, 0), (0.18, 0.78, 0.18), m_dark, parent=arm_piv, bevel=0.02)
    add_box("ArmFore", (0.12, 0.95, -0.18), (0.14, 0.72, 0.14), m_gold, rot=(-0.38, 0, 0), parent=arm_piv, bevel=0.02)
    add_sphere("ArmClawLight", (0.16, 1.32, -0.34), 0.10, m_cyan, parent=arm_piv)
    for sx in (-0.95, 0.95):
        add_sphere(f"BowFlood_{sx}", (sx, 4.35, 0.95), 0.16, m_lamp)

    # Functional side boarding hatch (left side)
    door_piv = make_pivot("Door_Slide_L", (-1.58, -2.85, 1.72))
    add_box("HatchDoor", (0, 0, 0), (0.14, 1.05, 1.38), m_white, parent=door_piv, bevel=0.04)
    add_box("HatchWindow", (-0.06, 0, 0.25), (0.06, 0.48, 0.44), m_glass, parent=door_piv)

    ground_and_export("uw_large_exploration_sub.glb")


# ==============================================================================
# 3. UNDERWATER WORLD — GIANT SEA TURTLE RIDE (LIVING ORGANIC CREATURE)
# ==============================================================================
def build_uw_giant_sea_turtle():
    clear_scene()
    m_shell_dark = make_mat("TurtleShellDark", (0.13, 0.24, 0.16), roughness=0.42, metallic=0.05, clearcoat=0.35)
    m_shell_gold = make_mat("TurtleShellGold", (0.48, 0.42, 0.20), roughness=0.46, metallic=0.04, clearcoat=0.25)
    m_skin = make_mat("TurtleSkin", (0.34, 0.42, 0.28), roughness=0.55, metallic=0.02)
    m_belly = make_mat("TurtleBelly", (0.76, 0.72, 0.54), roughness=0.62, metallic=0.0)
    m_scale_dark = make_mat("TurtleScaleDark", (0.12, 0.18, 0.14), roughness=0.50, metallic=0.02)
    m_eye = make_mat("TurtleEye", (0.03, 0.04, 0.05), roughness=0.06, metallic=0.1, clearcoat=0.95)
    m_leather = make_mat("SaddleLeather", (0.34, 0.20, 0.11), roughness=0.55, metallic=0.08)
    m_pad = make_mat("SaddlePad", (0.48, 0.34, 0.20), roughness=0.68, metallic=0.02)
    m_brass = make_mat("SaddleBrass", (0.82, 0.64, 0.26), roughness=0.28, metallic=0.82)

    # Sculpted domed carapace (shell length ~2.65m, width ~2.05m)
    add_sphere("CarapaceDome", (0, -0.05, 0.72), 1.05, m_shell_dark, scale=(1.02, 1.32, 0.48), segs=24, rings=14)
    add_sphere("PlastronBelly", (0, -0.05, 0.50), 0.96, m_belly, scale=(0.94, 1.24, 0.22), segs=20, rings=10)
    # Ornate raised carapace scutes (central vertebral + lateral costal hexagons)
    for i, sy in enumerate([0.75, 0.25, -0.25, -0.75]):
        add_cyl(f"CenterScute_{i}", (0, sy, 1.12 - abs(sy) * 0.16), 0.34, 0.10, m_shell_gold, verts=6)
    for sx in (-0.56, 0.56):
        for i, sy in enumerate([0.55, 0.0, -0.55]):
            add_cyl(f"SideScute_{sx}_{i}", (sx, sy, 0.98 - abs(sy) * 0.14), 0.30, 0.08, m_shell_gold,
                    rot=(0, sx * 0.42, 0), verts=6)
    # Rim marginal plates
    add_torus("ShellRim", (0, -0.05, 0.62), 1.08, 0.12, m_shell_dark, rot=(0, 0, 0))

    # Articulated Head & Neck (gently bobs & turns while swimming)
    head_piv = make_pivot("Turtle_Head", (0, 1.25, 0.72))
    add_cyl("Neck", (0, 0.22, 0.02), 0.26, 0.54, m_skin, rot=(math.pi / 2 - 0.12, 0, 0), parent=head_piv)
    add_sphere("HeadCranium", (0, 0.60, 0.10), 0.34, m_skin, scale=(0.86, 1.18, 0.84), parent=head_piv)
    add_sphere("BeakSnout", (0, 0.88, 0.06), 0.20, m_belly, scale=(0.88, 1.05, 0.72), parent=head_piv)
    # Expressive dark glossy eyes & patterned head scales
    for sx in (-1, 1):
        add_sphere(f"Eye_{sx}", (sx * 0.24, 0.72, 0.18), 0.075, m_eye, parent=head_piv)
        add_sphere(f"BrowScale_{sx}", (sx * 0.18, 0.64, 0.28), 0.10, m_scale_dark, scale=(1.0, 1.4, 0.5), parent=head_piv)

    # Articulated Large Sweeping Front Flippers (pivoted right at shoulder joints!)
    fl_piv = make_pivot("Turtle_Flipper_FL", (-0.88, 0.78, 0.58))
    add_sphere("FlipperFL_Upper", (-0.52, 0.16, -0.02), 0.36, m_skin, scale=(1.65, 0.62, 0.22), rot=(0, 0.08, -0.35), parent=fl_piv)
    add_sphere("FlipperFL_Tip", (-1.18, -0.18, -0.06), 0.32, m_scale_dark, scale=(1.75, 0.48, 0.16), rot=(0, 0.10, -0.58), parent=fl_piv)

    fr_piv = make_pivot("Turtle_Flipper_FR", (0.88, 0.78, 0.58))
    add_sphere("FlipperFR_Upper", (0.52, 0.16, -0.02), 0.36, m_skin, scale=(1.65, 0.62, 0.22), rot=(0, -0.08, 0.35), parent=fr_piv)
    add_sphere("FlipperFR_Tip", (1.18, -0.18, -0.06), 0.32, m_scale_dark, scale=(1.75, 0.48, 0.16), rot=(0, -0.10, 0.58), parent=fr_piv)

    # Articulated Rear Steering Flippers + Small Tail
    bl_piv = make_pivot("Turtle_Flipper_BL", (-0.62, -1.12, 0.54))
    add_sphere("FlipperBL_Blade", (-0.34, -0.32, -0.04), 0.26, m_scale_dark, scale=(1.25, 0.72, 0.18), rot=(0, 0.06, 0.55), parent=bl_piv)

    br_piv = make_pivot("Turtle_Flipper_BR", (0.62, -1.12, 0.54))
    add_sphere("FlipperBR_Blade", (0.34, -0.32, -0.04), 0.26, m_scale_dark, scale=(1.25, 0.72, 0.18), rot=(0, -0.06, -0.55), parent=br_piv)

    add_cone("TurtleTail", (0, -1.48, 0.52), 0.14, 0.03, 0.42, m_skin, rot=(-math.pi / 2, 0, 0))

    # Gentle, comfortable leather & brass fantasy riding saddle (fits Sishna + optional companion)
    add_box("SaddleBlanket", (0, -0.05, 1.18), (0.98, 1.38, 0.08), m_pad, bevel=0.03)
    add_box("SaddleCushionFront", (0, 0.18, 1.24), (0.72, 0.58, 0.10), m_leather, bevel=0.04)
    add_box("SaddleCushionRear", (0, -0.44, 1.22), (0.68, 0.52, 0.10), m_leather, bevel=0.04)
    # Front & rear ergonomic brass-trimmed pommel handles
    add_torus("FrontPommel", (0, 0.50, 1.36), 0.22, 0.04, m_leather, rot=(0.25, 0, 0))
    add_torus("RearCantle", (0, -0.72, 1.34), 0.22, 0.04, m_leather, rot=(-0.25, 0, 0))
    # Soft harness straps hugging shell safely with brass buckles
    for sy in (0.35, -0.40):
        add_box(f"StrapL_{sy}", (-0.72, sy, 0.94), (0.06, 0.14, 0.62), m_leather, rot=(0, 0.55, 0))
        add_box(f"StrapR_{sy}", (0.72, sy, 0.94), (0.06, 0.14, 0.62), m_leather, rot=(0, -0.55, 0))
        add_box(f"BuckleL_{sy}", (-0.54, sy, 1.14), (0.09, 0.16, 0.06), m_brass)
        add_box(f"BuckleR_{sy}", (0.54, sy, 1.14), (0.09, 0.16, 0.06), m_brass)

    ground_and_export("uw_giant_sea_turtle.glb")


# ==============================================================================
# 4. GALAXY ZONE — SINGLE-PERSON SPACE POD
# ==============================================================================
def build_gz_space_pod_1p():
    clear_scene()
    m_white = make_mat("PodWhite", (0.93, 0.95, 0.98), roughness=0.20, metallic=0.38, clearcoat=0.80)
    m_navy = make_mat("PodNavy", (0.10, 0.16, 0.28), roughness=0.35, metallic=0.65)
    m_dark = make_mat("PodDark", (0.14, 0.16, 0.20), roughness=0.45, metallic=0.80)
    m_glass = make_mat("PodGlass", (0.68, 0.88, 1.0), roughness=0.05, metallic=0.14, alpha=0.28, clearcoat=0.95)
    m_seat = make_mat("PodSeat", (0.20, 0.24, 0.30), roughness=0.58, metallic=0.08)
    m_cyan = make_mat("PodCyan", (0.16, 0.80, 1.0), roughness=0.15, emission=(0.16, 0.80, 1.0), emission_strength=3.2)

    # Compact aerodynamic egg/teardrop pod body
    add_sphere("PodBodyRear", (0, -0.25, 1.48), 0.96, m_white, scale=(0.94, 1.42, 1.06), segs=24, rings=16)
    add_box("PodBelly", (0, 0.05, 0.72), (1.35, 2.15, 0.42), m_navy, bevel=0.14)
    add_box("PodSpine", (0, -0.35, 2.38), (0.48, 1.35, 0.24), m_white, bevel=0.06)

    # Hinged curved transparent canopy (Tailgate pivot at top-rear)
    canopy_piv = make_pivot("Tailgate", (0, -0.38, 2.32))
    add_sphere("CanopyDome", (0, 0.68, -0.78), 0.92, m_glass, scale=(0.88, 1.24, 0.98), parent=canopy_piv, segs=22, rings=14)
    add_torus("CanopyFrame", (0, 0.68, -0.78), 0.90, 0.05, m_navy, rot=(0.45, 0, 0), parent=canopy_piv)

    # Single captain seat + glowing blue holographic cockpit console
    add_seat("PilotSeat", (0, -0.05, 0.86), m_seat, m_cyan, scale=0.96)
    add_box("CockpitDash", (0, 0.88, 1.24), (0.86, 0.32, 0.26), m_dark, bevel=0.04)
    add_box("CockpitScreen", (0, 0.78, 1.35), (0.72, 0.05, 0.18), m_cyan, rot=(-0.35, 0, 0))

    # 3 Articulated tripod landing struts with hydraulic footpads
    for name, sx, sy, rot_z in [("LegFL", -0.78, 0.68, 0.28), ("LegFR", 0.78, 0.68, -0.28), ("LegR", 0.0, -1.05, 0.0)]:
        add_box(f"{name}_Strut", (sx * 0.82, sy * 0.82, 0.42), (0.14, 0.18, 0.82), m_dark, rot=(0.24 if sy > 0 else -0.28, rot_z, 0), bevel=0.02)
        add_box(f"{name}_Pad", (sx, sy, 0.06), (0.34, 0.42, 0.10), m_dark, bevel=0.02)

    # Twin glowing cyan rear plasma thrusters + side RCS pods
    add_thruster_pod("RearThrusterT", (0, -1.55, 1.66), 0.30, 0.65, m_white, m_dark, m_cyan, prop_name="Prop_T")
    add_thruster_pod("RearThrusterB", (0, -1.55, 1.06), 0.26, 0.58, m_navy, m_dark, m_cyan, prop_name="Prop_B")
    for sx in (-0.98, 0.98):
        add_cyl(f"SideRCS_{sx}", (sx, -0.25, 1.28), 0.24, 0.68, m_white, rot=(math.pi / 2, 0, 0))
        add_torus(f"SideGlow_{sx}", (sx, -0.25, 1.28), 0.24, 0.04, m_cyan, rot=(math.pi / 2, 0, 0))
    add_box("NoseLight", (0, 1.56, 0.88), (0.48, 0.08, 0.10), m_cyan)

    ground_and_export("gz_space_pod_1p.glb")


# ==============================================================================
# 5. GALAXY ZONE — TWO-SEAT SPACECRAFT
# ==============================================================================
def build_gz_spacecraft_2p():
    clear_scene()
    m_white = make_mat("Craft2White", (0.93, 0.95, 0.99), roughness=0.20, metallic=0.40, clearcoat=0.80)
    m_cobalt = make_mat("Craft2Cobalt", (0.10, 0.30, 0.72), roughness=0.25, metallic=0.55, clearcoat=0.60)
    m_dark = make_mat("Craft2Dark", (0.14, 0.17, 0.24), roughness=0.42, metallic=0.82)
    m_glass = make_mat("Craft2Glass", (0.70, 0.90, 1.0), roughness=0.05, metallic=0.14, alpha=0.28, clearcoat=0.95)
    m_seat = make_mat("Craft2Seat", (0.18, 0.24, 0.36), roughness=0.55, metallic=0.08)
    m_cyan = make_mat("Craft2Cyan", (0.16, 0.84, 1.0), roughness=0.15, emission=(0.16, 0.84, 1.0), emission_strength=3.2)

    # Sleek delta-curved fuselage (length ~4.4m, width ~3.2m)
    add_box("MainChassis", (0, 0.05, 0.86), (1.92, 3.65, 0.52), m_white, bevel=0.18)
    add_cone("NoseFairing", (0, 2.28, 0.84), 0.92, 0.32, 0.95, m_white, rot=(math.pi / 2, 0, 0))
    add_box("CobaltStripeL", (-0.98, 0.25, 0.90), (0.14, 2.95, 0.26), m_cobalt, bevel=0.04)
    add_box("CobaltStripeR", (0.98, 0.25, 0.90), (0.14, 2.95, 0.26), m_cobalt, bevel=0.04)

    # Swept stub wings & twin angled vertical tail fins
    for sx in (-1, 1):
        add_box(f"Wing_{sx}", (sx * 1.28, -0.45, 0.94), (0.95, 1.65, 0.16), m_white, rot=(0, sx * -0.10, sx * 0.18), bevel=0.04)
        add_box(f"TailFin_{sx}", (sx * 0.96, -1.35, 1.72), (0.14, 1.22, 1.15), m_white, rot=(-0.34, sx * 0.22, 0), bevel=0.03)
        add_box(f"FinTrim_{sx}", (sx * 0.96, -1.25, 1.85), (0.16, 0.88, 0.24), m_cobalt, rot=(-0.34, sx * 0.22, 0))

    # Wide curved transparent canopy (hinged at rear)
    canopy_piv = make_pivot("Tailgate", (0, -0.78, 1.85))
    add_sphere("Canopy2P", (0, 1.22, -0.48), 1.02, m_glass, scale=(0.94, 1.48, 0.72), parent=canopy_piv, segs=24, rings=14)

    # 2 side-by-side pilot/passenger seats + cockpit console
    add_seat("Pilot2L", (-0.44, 0.12, 0.82), m_seat, m_cobalt, scale=0.95)
    add_seat("Pilot2R", (0.44, 0.12, 0.82), m_seat, m_cobalt, scale=0.95)
    add_box("Dash2P", (0, 1.18, 1.18), (1.38, 0.34, 0.26), m_dark, bevel=0.04)
    add_box("DashScreen2P", (0, 1.08, 1.28), (1.16, 0.05, 0.18), m_cyan, rot=(-0.32, 0, 0))

    # Twin side plasma thruster nacelles + rear center thruster
    add_thruster_pod("NacelleL", (-1.58, -0.82, 1.04), 0.38, 1.18, m_white, m_dark, m_cyan, prop_name="Prop_L")
    add_thruster_pod("NacelleR", (1.58, -0.82, 1.04), 0.38, 1.18, m_white, m_dark, m_cyan, prop_name="Prop_R")
    add_thruster_pod("CenterBoost", (0, -1.92, 1.02), 0.34, 0.72, m_cobalt, m_dark, m_cyan, prop_name="Prop_C")

    # 3 Retractable landing gear struts
    for name, sx, sy in [("GearF", 0.0, 1.65), ("GearRL", -0.88, -1.15), ("GearRR", 0.88, -1.15)]:
        add_box(f"{name}_Leg", (sx, sy, 0.36), (0.14, 0.16, 0.70), m_dark, bevel=0.02)
        add_box(f"{name}_Pad", (sx, sy, 0.05), (0.32, 0.40, 0.09), m_dark, bevel=0.02)
    add_box("NoseBeacon", (0, 2.68, 0.84), (0.46, 0.08, 0.10), m_cyan)

    ground_and_export("gz_spacecraft_2p.glb")


# ==============================================================================
# 6. GALAXY ZONE — THREE-SEAT PERSONAL SPACECRAFT
# ==============================================================================
def build_gz_spacecraft_3p():
    clear_scene()
    m_white = make_mat("Craft3White", (0.94, 0.95, 0.99), roughness=0.20, metallic=0.38, clearcoat=0.82)
    m_silver = make_mat("Craft3Silver", (0.72, 0.76, 0.84), roughness=0.26, metallic=0.72)
    m_dark = make_mat("Craft3Dark", (0.14, 0.15, 0.22), roughness=0.42, metallic=0.80)
    m_glass = make_mat("Craft3Glass", (0.74, 0.86, 1.0), roughness=0.05, metallic=0.14, alpha=0.28, clearcoat=0.95)
    m_seat = make_mat("Craft3Seat", (0.20, 0.22, 0.30), roughness=0.55, metallic=0.08)
    m_violet = make_mat("Craft3Violet", (0.64, 0.30, 1.0), roughness=0.15, emission=(0.64, 0.30, 1.0), emission_strength=3.0)
    m_cyan = make_mat("Craft3Cyan", (0.22, 0.88, 1.0), roughness=0.15, emission=(0.22, 0.88, 1.0), emission_strength=2.8)

    # Wide luxury cruiser hull (length ~4.8m, width ~3.6m)
    add_box("HullCore", (0, 0.0, 0.96), (2.48, 3.85, 0.62), m_white, bevel=0.22)
    add_box("FrontBumper", (0, 2.02, 0.88), (2.05, 0.56, 0.38), m_white, bevel=0.12)
    add_box("FrontLedBar", (0, 2.30, 0.92), (1.78, 0.06, 0.09), m_cyan)
    add_box("LowerAccent", (0, 0.0, 0.68), (2.25, 3.55, 0.22), m_dark, bevel=0.08)

    # Wide panoramic bubble canopy + twin gullwing/top hatch doors
    add_sphere("PanoramicCanopy3P", (0, 0.42, 1.48), 1.24, m_glass, scale=(1.02, 1.42, 0.72), segs=26, rings=16)
    for sx, side_name in [(-1, "L"), (1, "R")]:
        piv = make_pivot(f"Door_Gull_{side_name}", (sx * 0.28, -0.35, 2.28))
        add_box(f"HatchPanel_{side_name}", (sx * 0.48, 0.35, -0.06), (0.86, 1.15, 0.08), m_white, parent=piv, bevel=0.03)
        add_box(f"HatchAccent_{side_name}", (sx * 0.48, 0.35, -0.02), (0.76, 0.14, 0.05), m_violet, parent=piv)

    # 3 ergonomically arranged seats (Sishna + 2 companions: x = -0.62, 0, +0.62)
    add_seat("Seat3L", (-0.62, 0.18, 0.88), m_seat, m_violet, scale=0.94)
    add_seat("Seat3C", (0.0, 0.26, 0.88), m_seat, m_cyan, scale=0.94)
    add_seat("Seat3R", (0.62, 0.18, 0.88), m_seat, m_violet, scale=0.94)
    add_box("Dash3P", (0, 1.32, 1.24), (1.76, 0.34, 0.26), m_dark, bevel=0.04)
    add_box("Screen3P", (0, 1.22, 1.34), (1.48, 0.05, 0.18), m_cyan, rot=(-0.30, 0, 0))

    # Twin side ion nacelles + dual rear fusion boosters
    add_thruster_pod("IonPodL", (-1.68, -0.58, 1.18), 0.42, 1.25, m_silver, m_dark, m_violet, prop_name="Prop_L")
    add_thruster_pod("IonPodR", (1.68, -0.58, 1.18), 0.42, 1.25, m_silver, m_dark, m_violet, prop_name="Prop_R")
    add_thruster_pod("RearBoostL", (-0.52, -2.02, 1.12), 0.34, 0.72, m_white, m_dark, m_violet, prop_name="Prop_RL")
    add_thruster_pod("RearBoostR", (0.52, -2.02, 1.12), 0.34, 0.72, m_white, m_dark, m_violet, prop_name="Prop_RR")

    # 4 sturdy splayed landing legs
    for sx in (-1, 1):
        for sy in (1.35, -1.25):
            add_box(f"Leg_{sx}_{sy}", (sx * 1.15, sy, 0.42), (0.16, 0.18, 0.78), m_dark, rot=(0.22 if sy > 0 else -0.22, -sx * 0.24, 0), bevel=0.02)
            add_box(f"Pad_{sx}_{sy}", (sx * 1.32, sy * 1.08, 0.06), (0.36, 0.44, 0.10), m_dark, bevel=0.02)

    ground_and_export("gz_spacecraft_3p.glb")


# ==============================================================================
# 7. GALAXY ZONE — SPACE ROVER (6-WHEEL PLANETARY EXPLORER)
# ==============================================================================
def build_gz_space_rover():
    clear_scene()
    m_white = make_mat("RoverWhite", (0.90, 0.92, 0.95), roughness=0.32, metallic=0.35, clearcoat=0.45)
    m_dark = make_mat("RoverDark", (0.15, 0.17, 0.21), roughness=0.48, metallic=0.78)
    m_orange = make_mat("RoverOrange", (0.94, 0.44, 0.10), roughness=0.35, metallic=0.30)
    m_tire = make_mat("RoverTire", (0.10, 0.11, 0.13), roughness=0.88, metallic=0.05)
    m_glass = make_mat("RoverGlass", (0.68, 0.86, 0.98), roughness=0.06, metallic=0.14, alpha=0.34, clearcoat=0.90)
    m_seat = make_mat("RoverSeat", (0.22, 0.24, 0.28), roughness=0.62, metallic=0.05)
    m_cyan = make_mat("RoverCyan", (0.18, 0.86, 1.0), roughness=0.15, emission=(0.18, 0.86, 1.0), emission_strength=2.8)
    m_head = make_mat("RoverHead", (1.0, 0.94, 0.78), roughness=0.1, emission=(1.0, 0.94, 0.78), emission_strength=3.6)
    m_tail = make_mat("RoverTail", (1.0, 0.16, 0.12), roughness=0.1, emission=(1.0, 0.16, 0.12), emission_strength=3.0)

    # Heavy chassis frame & enclosed multi-window planetary cab (length ~4.7m, width ~2.55m)
    add_box("ChassisFrame", (0, -0.05, 0.88), (1.72, 4.15, 0.42), m_dark, bevel=0.06)
    add_box("CabBodyLower", (0, -0.05, 1.42), (1.88, 3.85, 0.72), m_white, bevel=0.08)
    add_box("CabRoof", (0, -0.25, 2.38), (1.76, 3.15, 0.22), m_white, bevel=0.06)
    add_box("OrangeBand", (0, -0.15, 1.56), (1.92, 3.55, 0.16), m_orange)
    # Windshield & side windows
    add_box("Windshield", (0, 1.68, 1.98), (1.58, 0.08, 0.74), m_glass, rot=(-0.38, 0, 0))
    for sx in (-1, 1):
        add_box(f"SideWin_{sx}", (sx * 0.92, -0.35, 1.98), (0.06, 2.15, 0.62), m_glass)
        # Functional gullwing/side doors
        piv = make_pivot(f"Door_Gull_{'L' if sx < 0 else 'R'}", (sx * 0.86, 0.62, 2.30))
        add_box(f"DoorFrame_{sx}", (sx * 0.06, 0.0, -0.45), (0.08, 0.98, 0.92), m_white, parent=piv, bevel=0.02)
        add_box(f"DoorGlass_{sx}", (sx * 0.08, 0.0, -0.28), (0.05, 0.76, 0.48), m_glass, parent=piv)

    # 4 Interior Seats + Glowing Navigation Dashboard
    for ry in (0.68, -0.48):
        add_seat(f"RovSeatL_{ry}", (-0.46, ry, 1.08), m_seat, m_orange, scale=0.92)
        add_seat(f"RovSeatR_{ry}", (0.46, ry, 1.08), m_seat, m_orange, scale=0.92)
    add_box("RovDash", (0, 1.42, 1.48), (1.52, 0.36, 0.26), m_dark, bevel=0.03)
    add_box("RovScreen", (0, 1.32, 1.56), (1.28, 0.05, 0.18), m_cyan, rot=(-0.28, 0, 0))

    # 6 Oversized knobby off-road wheels with independent suspension struts & orange hub rings
    for w_idx, wy in enumerate([1.48, 0.0, -1.48]):
        for sx, sname in [(-1, "L"), (1, "R")]:
            # Independent suspension wishbone + spring shock
            add_box(f"SuspArm_{w_idx}_{sname}", (sx * 0.92, wy, 0.72), (0.58, 0.14, 0.12), m_dark, rot=(0, sx * 0.26, 0))
            add_cyl(f"Shock_{w_idx}_{sname}", (sx * 0.96, wy, 0.88), 0.07, 0.48, m_orange, rot=(0, sx * -0.18, 0))
            # Wheel pivot centered at hub (rotates around X in Three.js)
            wpiv = make_pivot(f"Wheel_{w_idx}_{sname}", (sx * 1.18, wy, 0.56))
            add_cyl(f"Tire_{w_idx}_{sname}", (0, 0, 0), 0.54, 0.42, m_tire, rot=(0, math.pi / 2, 0), verts=22, parent=wpiv)
            add_cyl(f"Hub_{w_idx}_{sname}", (0, 0, 0), 0.28, 0.44, m_dark, rot=(0, math.pi / 2, 0), verts=14, parent=wpiv)
            add_torus(f"HubRing_{w_idx}_{sname}", (sx * 0.21, 0, 0), 0.27, 0.04, m_orange, rot=(0, math.pi / 2, 0), parent=wpiv)

    # Roof panoramic camera mast & cargo rack
    add_cyl("MastPole", (0, 0.45, 2.78), 0.09, 0.68, m_dark)
    add_box("CameraHead", (0, 0.45, 3.18), (0.54, 0.32, 0.26), m_white, bevel=0.04)
    add_cyl("CamLensL", (-0.14, 0.62, 3.18), 0.08, 0.08, m_cyan, rot=(math.pi / 2, 0, 0))
    add_cyl("CamLensR", (0.14, 0.62, 3.18), 0.08, 0.08, m_cyan, rot=(math.pi / 2, 0, 0))
    add_box("CargoBox", (0, -1.35, 2.60), (1.38, 0.95, 0.34), m_dark, bevel=0.04)

    # Front articulated robotic sampling arm
    arm_piv = make_pivot("Arm_Scanner", (0.76, 1.92, 1.16))
    add_box("RovArm1", (0, 0.38, 0.14), (0.14, 0.78, 0.14), m_white, rot=(0.35, 0, 0), parent=arm_piv, bevel=0.02)
    add_box("RovArm2", (0.06, 0.96, 0.08), (0.12, 0.68, 0.12), m_dark, rot=(-0.45, 0, 0), parent=arm_piv, bevel=0.02)
    add_sphere("RovScannerTip", (0.08, 1.28, -0.10), 0.09, m_cyan, parent=arm_piv)

    # Headlights & Taillights
    for sx in (-0.64, 0.64):
        add_box(f"Headlight_{sx}", (sx, 2.02, 1.26), (0.28, 0.08, 0.16), m_head)
        add_box(f"Taillight_{sx}", (sx, -2.02, 1.38), (0.28, 0.08, 0.16), m_tail)

    ground_and_export("gz_space_rover.glb")


# ==============================================================================
# 8. GALAXY ZONE — ALIEN HOVER VEHICLE
# ==============================================================================
def build_gz_alien_hover():
    clear_scene()
    m_silver = make_mat("AlienSilver", (0.76, 0.78, 0.86), roughness=0.16, metallic=0.84, clearcoat=0.85)
    m_purple = make_mat("AlienPurple", (0.26, 0.14, 0.48), roughness=0.22, metallic=0.72, clearcoat=0.75)
    m_dark = make_mat("AlienDark", (0.10, 0.11, 0.16), roughness=0.38, metallic=0.82)
    m_glass = make_mat("AlienGlass", (0.58, 0.72, 0.96), roughness=0.05, metallic=0.18, alpha=0.32, clearcoat=0.95)
    m_seat = make_mat("AlienSeat", (0.18, 0.18, 0.24), roughness=0.52, metallic=0.10)
    m_glow_purple = make_mat("AlienGlowP", (0.74, 0.24, 1.0), roughness=0.12, emission=(0.74, 0.24, 1.0), emission_strength=3.4)
    m_glow_cyan = make_mat("AlienGlowC", (0.12, 0.90, 1.0), roughness=0.12, emission=(0.12, 0.90, 1.0), emission_strength=3.4)

    # Sculpted aerodynamic hover body (length ~4.4m, width ~2.25m)
    add_box("HoverHullMain", (0, 0.0, 0.62), (2.05, 3.85, 0.44), m_silver, bevel=0.18)
    add_sphere("HoverNose", (0, 1.75, 0.56), 0.92, m_purple, scale=(1.02, 1.15, 0.34), segs=22, rings=12)
    add_sphere("HoverRear", (0, -1.68, 0.72), 0.96, m_purple, scale=(1.05, 1.10, 0.42), segs=22, rings=12)
    for sx in (-1, 1):
        add_box(f"SideAccent_{sx}", (sx * 1.04, 0.0, 0.64), (0.08, 3.25, 0.10), m_glow_purple)

    # Panoramic smoked glass canopy + Twin Gullwing Doors
    add_sphere("HoverCanopy", (0, 0.12, 1.08), 1.02, m_glass, scale=(0.94, 1.56, 0.62), segs=24, rings=14)
    for sx, side_name in [(-1, "L"), (1, "R")]:
        piv = make_pivot(f"Door_Gull_{side_name}", (sx * 0.32, 0.08, 1.62))
        add_box(f"GullFrame_{side_name}", (sx * 0.58, 0.0, -0.32), (0.10, 1.48, 0.78), m_silver, rot=(0, sx * -0.42, 0), parent=piv, bevel=0.03)
        add_box(f"GullGlass_{side_name}", (sx * 0.56, 0.0, -0.28), (0.06, 1.24, 0.56), m_glass, rot=(0, sx * -0.42, 0), parent=piv)

    # 3 Futuristic Seats (2 front + 1 rear lounge) + holographic console
    add_seat("HoverSeatFL", (-0.44, 0.38, 0.60), m_seat, m_glow_purple, scale=0.90)
    add_seat("HoverSeatFR", (0.44, 0.38, 0.60), m_seat, m_glow_purple, scale=0.90)
    add_seat("HoverSeatR", (0.0, -0.62, 0.62), m_seat, m_glow_cyan, scale=0.92)
    add_box("HoverConsole", (0, 1.22, 0.92), (1.35, 0.30, 0.24), m_dark, bevel=0.03)
    add_box("HoverHolo", (0, 1.12, 1.04), (1.05, 0.04, 0.18), m_glow_cyan, rot=(-0.32, 0, 0))

    # 4 Circular Underside Anti-Gravity Levitation Modules (spinning glowing rings)
    for idx, (lx, ly) in enumerate([(-0.88, 1.32), (0.88, 1.32), (-0.94, -1.24), (0.94, -1.24)]):
        rpiv = make_pivot(f"Rotor_Lev{idx}", (lx, ly, 0.22))
        add_cyl(f"LevPod_{idx}", (0, 0, 0.06), 0.44, 0.16, m_dark, verts=20, parent=rpiv)
        add_torus(f"LevRing_{idx}", (0, 0, -0.02), 0.38, 0.06, m_glow_cyan, parent=rpiv)
        add_cyl(f"LevCore_{idx}", (0, 0, -0.04), 0.22, 0.06, m_glow_cyan, verts=16, parent=rpiv)

    # Front & rear plasma light strips
    add_box("FrontLed", (0, 2.28, 0.60), (1.24, 0.06, 0.08), m_glow_cyan)
    add_box("RearLed", (0, -2.25, 0.78), (1.42, 0.08, 0.10), m_glow_purple)

    ground_and_export("gz_alien_hover.glb")


# ==============================================================================
# 9. GALAXY ZONE — FLYING SPACE TAXI (AUTONOMOUS 4-SEAT eVTOL)
# ==============================================================================
def build_gz_flying_space_taxi():
    clear_scene()
    m_white = make_mat("SpaceTaxiWhite", (0.94, 0.96, 0.99), roughness=0.20, metallic=0.38, clearcoat=0.82)
    m_slate = make_mat("SpaceTaxiSlate", (0.14, 0.18, 0.26), roughness=0.36, metallic=0.68)
    m_dark = make_mat("SpaceTaxiDark", (0.10, 0.12, 0.16), roughness=0.45, metallic=0.80)
    m_glass = make_mat("SpaceTaxiGlass", (0.70, 0.90, 1.0), roughness=0.05, metallic=0.14, alpha=0.30, clearcoat=0.95)
    m_seat = make_mat("SpaceTaxiSeat", (0.78, 0.82, 0.88), roughness=0.56, metallic=0.05)
    m_cyan = make_mat("SpaceTaxiCyan", (0.14, 0.88, 1.0), roughness=0.12, emission=(0.14, 0.88, 1.0), emission_strength=3.2)

    # Aerodynamic passenger shuttle fuselage (length ~5.4m, width ~4.2m across rotors)
    add_box("TaxiFloor", (0, 0.05, 0.62), (1.92, 4.25, 0.34), m_slate, bevel=0.10)
    add_box("TaxiRoof", (0, -0.15, 2.08), (1.76, 3.65, 0.24), m_white, bevel=0.08)
    add_cone("TaxiNose", (0, 2.55, 1.02), 0.96, 0.30, 1.15, m_white, rot=(math.pi / 2, 0, 0))
    add_box("TaxiWindshield", (0, 1.95, 1.52), (1.58, 0.10, 0.92), m_glass, rot=(-0.48, 0, 0))
    add_box("TailBoom", (0, -2.55, 1.38), (0.82, 1.45, 0.68), m_white, bevel=0.12)
    add_box("TailFinV", (0, -3.05, 2.15), (0.14, 0.88, 1.05), m_white, rot=(-0.22, 0, 0), bevel=0.03)

    # Sliding side passenger doors (wide panoramic cabin access)
    for sx, side_name in [(-1, "L"), (1, "R")]:
        piv = make_pivot(f"Door_Slide_{side_name}", (sx * 0.94, 0.05, 1.32))
        add_box(f"SlideFrame_{side_name}", (0, 0, -0.35), (0.08, 1.75, 0.65), m_white, parent=piv, bevel=0.02)
        add_box(f"SlideGlass_{side_name}", (0, 0, 0.24), (0.06, 1.62, 0.68), m_glass, parent=piv)

    # 4 Spacious Passenger Seats (2 rows of 2) + Autonomous Flight Console
    for ry in (0.72, -0.52):
        add_seat(f"TaxiSeatL_{ry}", (-0.48, ry, 0.78), m_seat, m_slate, scale=0.92)
        add_seat(f"TaxiSeatR_{ry}", (0.48, ry, 0.78), m_seat, m_slate, scale=0.92)
    add_box("AutoConsole", (0, 1.62, 1.12), (1.38, 0.34, 0.28), m_dark, bevel=0.03)
    add_box("AutoScreen", (0, 1.52, 1.24), (1.16, 0.05, 0.20), m_cyan, rot=(-0.32, 0, 0))

    # 4 Outrigger Ducted VTOL Rotors (2 front wing, 2 rear tail)
    rotor_locs = [(-1.78, 0.85, 1.32), (1.78, 0.85, 1.32), (-1.45, -2.35, 1.65), (1.45, -2.35, 1.65)]
    for idx, (rx, ry, rz) in enumerate(rotor_locs):
        sx = -1 if rx < 0 else 1
        add_box(f"RotorArm_{idx}", (sx * (abs(rx) * 0.55), ry, rz), (abs(rx) * 0.85, 0.34, 0.14), m_white, bevel=0.03)
        add_torus(f"RotorDuct_{idx}", (rx, ry, rz), 0.62, 0.10, m_white)
        add_torus(f"RotorGlow_{idx}", (rx, ry, rz - 0.06), 0.60, 0.04, m_cyan)
        rpiv = make_pivot(f"Rotor_VTOL_{idx}", (rx, ry, rz))
        add_cyl(f"RotorHub_{idx}", (0, 0, 0), 0.12, 0.14, m_dark, parent=rpiv)
        for b in range(4):
            ang = b * (math.pi / 2)
            add_box(f"RotorBlade_{idx}_{b}", (math.cos(ang) * 0.28, math.sin(ang) * 0.28, 0), (0.48, 0.10, 0.03), m_dark, rot=(0, 0, ang), parent=rpiv)

    # Rear jet thruster & tricycle landing gear
    add_thruster_pod("RearJet", (0, -3.32, 1.35), 0.34, 0.65, m_slate, m_dark, m_cyan, prop_name="Prop_Rear")
    for name, gx, gy in [("GearF", 0, 1.85), ("GearL", -0.82, -1.15), ("GearR", 0.82, -1.15)]:
        add_cyl(f"{name}_Strut", (gx, gy, 0.30), 0.06, 0.52, m_dark)
        add_cyl(f"{name}_Wheel", (gx, gy, 0.12), 0.14, 0.12, m_dark, rot=(0, math.pi / 2, 0))
    add_box("TaxiNoseLed", (0, 2.98, 0.96), (0.62, 0.08, 0.09), m_cyan)

    ground_and_export("gz_flying_space_taxi.glb")


# ==============================================================================
# 10. GALAXY ZONE — INTERPLANETARY PASSENGER SHUTTLE
# ==============================================================================
def build_gz_interplanetary_shuttle():
    clear_scene()
    m_white = make_mat("ShuttleWhite", (0.93, 0.95, 0.99), roughness=0.22, metallic=0.38, clearcoat=0.75)
    m_navy = make_mat("ShuttleNavy", (0.10, 0.22, 0.46), roughness=0.28, metallic=0.52)
    m_dark = make_mat("ShuttleDark", (0.14, 0.17, 0.24), roughness=0.44, metallic=0.80)
    m_glass = make_mat("ShuttleGlass", (0.68, 0.88, 1.0), roughness=0.05, metallic=0.16, alpha=0.34, clearcoat=0.95)
    m_seat = make_mat("ShuttleSeat", (0.24, 0.28, 0.38), roughness=0.56, metallic=0.08)
    m_cyan = make_mat("ShuttleCyan", (0.16, 0.86, 1.0), roughness=0.14, emission=(0.16, 0.86, 1.0), emission_strength=3.2)

    # Long sleek commercial space liner fuselage (length ~12.4m, width ~4.2m)
    add_box("ShuttleFuselage", (0, -0.35, 1.72), (2.78, 8.8, 1.88), m_white, bevel=0.38)
    add_cone("ShuttleNose", (0, 5.25, 1.56), 1.38, 0.38, 2.65, m_white, rot=(math.pi / 2, 0, 0))
    add_box("LowerHeatShield", (0, -0.25, 0.72), (2.42, 9.6, 0.34), m_dark, bevel=0.12)
    add_box("NavyBellyBand", (0, -0.35, 1.25), (2.84, 8.4, 0.42), m_navy, bevel=0.08)

    # Cockpit bridge panoramic windows
    add_box("CockpitVisor", (0, 4.45, 2.18), (1.92, 0.14, 0.72), m_glass, rot=(-0.52, 0, 0))

    # Row of illuminated passenger cabin windows along both sides
    for sx in (-1, 1):
        for wy in (2.6, 1.5, 0.4, -0.7, -1.8, -2.9):
            add_box(f"CabinWin_{sx}_{wy}", (sx * 1.40, wy, 1.98), (0.06, 0.72, 0.48), m_glass)
            add_box(f"CabinGlow_{sx}_{wy}", (sx * 1.36, wy, 1.98), (0.04, 0.62, 0.38), m_cyan)

    # Multi-row interior passenger cabin (8 seats: 2 cockpit + 6 cabin)
    add_seat("ShPilotL", (-0.54, 3.65, 1.08), m_seat, m_cyan, scale=0.92)
    add_seat("ShPilotR", (0.54, 3.65, 1.08), m_seat, m_cyan, scale=0.92)
    for ry in (1.85, 0.35, -1.15):
        add_seat(f"ShPassL_{ry}", (-0.72, ry, 1.08), m_seat, m_navy, scale=0.90)
        add_seat(f"ShPassR_{ry}", (0.72, ry, 1.08), m_seat, m_navy, scale=0.90)

    # Side engine nacelles + 4 massive rear ion thrusters
    for sx in (-1, 1):
        add_box(f"WingRoot_{sx}", (sx * 1.88, -2.15, 1.48), (1.18, 3.65, 0.38), m_white, bevel=0.10)
        add_thruster_pod(f"SideIon_{sx}", (sx * 2.28, -3.55, 1.52), 0.48, 2.15, m_white, m_dark, m_cyan, prop_name=f"Prop_Side_{sx}")
    add_thruster_pod("RearMainL", (-0.68, -4.95, 1.68), 0.52, 1.35, m_navy, m_dark, m_cyan, prop_name="Prop_ML")
    add_thruster_pod("RearMainR", (0.68, -4.95, 1.68), 0.52, 1.35, m_navy, m_dark, m_cyan, prop_name="Prop_MR")

    # Dorsal comms spine & tail fin
    add_box("DorsalSpine", (0, -1.65, 2.86), (0.78, 4.85, 0.36), m_navy, bevel=0.08)
    add_box("DorsalFin", (0, -3.65, 3.55), (0.18, 1.65, 1.25), m_white, rot=(-0.32, 0, 0), bevel=0.04)

    # Deployable side boarding hatch & ramp (Tailgate pivot)
    ramp_piv = make_pivot("Tailgate", (-1.40, -3.35, 0.96))
    add_box("BoardingRamp", (-0.52, 0, -0.18), (1.15, 1.25, 0.12), m_dark, rot=(0, 0.32, 0), parent=ramp_piv, bevel=0.02)

    # Landing pads
    for sx in (-1.1, 1.1):
        for sy in (3.2, -3.2):
            add_box(f"ShuttlePad_{sx}_{sy}", (sx, sy, 0.24), (0.36, 0.56, 0.48), m_dark, bevel=0.04)

    ground_and_export("gz_interplanetary_shuttle.glb")


# ==============================================================================
# 11. GALAXY ZONE — LARGE EXPLORATION SPACECRAFT (CENTRIFUGE RING VESSEL)
# ==============================================================================
def build_gz_large_exploration_craft():
    clear_scene()
    m_white = make_mat("ExpCraftWhite", (0.91, 0.94, 0.98), roughness=0.24, metallic=0.48, clearcoat=0.65)
    m_navy = make_mat("ExpCraftNavy", (0.10, 0.22, 0.44), roughness=0.30, metallic=0.60)
    m_dark = make_mat("ExpCraftDark", (0.16, 0.19, 0.26), roughness=0.45, metallic=0.84)
    m_solar = make_mat("ExpCraftSolar", (0.08, 0.16, 0.38), roughness=0.16, metallic=0.78, clearcoat=0.80)
    m_glass = make_mat("ExpCraftGlass", (0.68, 0.90, 1.0), roughness=0.05, metallic=0.16, alpha=0.34, clearcoat=0.95)
    m_cyan = make_mat("ExpCraftCyan", (0.16, 0.88, 1.0), roughness=0.12, emission=(0.16, 0.88, 1.0), emission_strength=3.4)

    # Central deep-space spine (length ~16.5m, centrifuge diameter ~8.6m)
    cy = 4.65  # Vertical center of the vessel (clears ground nicely on landing/docking struts)
    add_cyl("CentralSpine", (0, -0.5, cy), 1.12, 13.4, m_white, rot=(math.pi / 2, 0, 0), verts=22)
    for my in (3.2, -1.2, -4.0):
        add_cyl(f"HullModule_{my}", (0, my, cy), 1.48, 2.2, m_navy, rot=(math.pi / 2, 0, 0), verts=18)
        add_torus(f"ModuleGlow_{my}", (0, my, cy), 1.50, 0.08, m_cyan, rot=(math.pi / 2, 0, 0))

    # Forward Command Bridge Module with wide observation windows
    add_box("CommandBridge", (0, 6.45, cy + 0.18), (2.45, 2.55, 1.65), m_white, bevel=0.22)
    add_box("BridgeGlassFront", (0, 7.72, cy + 0.35), (2.05, 0.14, 0.78), m_glass, rot=(-0.22, 0, 0))
    add_box("BridgeGlow", (0, 7.62, cy + 0.35), (1.82, 0.06, 0.42), m_cyan)

    # Iconic Rotating Central Gravity Ring (Centrifuge Habitat Ring + 4 Truss Spokes)
    ring_piv = make_pivot("Ring_Centrifuge", (0, 1.15, cy))
    add_torus("GravityRingOuter", (0, 0, 0), 4.15, 0.46, m_white, rot=(math.pi / 2, 0, 0), parent=ring_piv, maj_segs=36, min_segs=12)
    add_torus("GravityRingBand", (0, 0, 0), 4.18, 0.16, m_navy, rot=(math.pi / 2, 0, 0), parent=ring_piv, maj_segs=36, min_segs=10)
    add_torus("GravityRingGlowF", (0, 0.34, 0), 4.15, 0.08, m_cyan, rot=(math.pi / 2, 0, 0), parent=ring_piv, maj_segs=36, min_segs=8)
    add_torus("GravityRingGlowR", (0, -0.34, 0), 4.15, 0.08, m_cyan, rot=(math.pi / 2, 0, 0), parent=ring_piv, maj_segs=36, min_segs=8)
    for i in range(4):
        ang = i * (math.pi / 2)
        add_box(f"RingSpoke_{i}", (math.cos(ang) * 2.1, 0, math.sin(ang) * 2.1), (3.8, 0.42, 0.36), m_dark, rot=(0, -ang, 0), parent=ring_piv)

    # Deployable Solar Panel Wings (Left, Right, Dorsal)
    for sx in (-1, 1):
        add_box(f"SolarStrut_{sx}", (sx * 2.45, -3.45, cy), (2.2, 0.22, 0.22), m_dark)
        add_box(f"SolarWing_{sx}", (sx * 4.35, -3.45, cy), (2.85, 1.95, 0.08), m_solar, rot=(0.25, 0, 0), bevel=0.02)
        add_box(f"SolarFrame_{sx}", (sx * 4.35, -3.45, cy), (2.92, 0.12, 0.12), m_white)

    # Docking Port & Research Arm
    add_cyl("DockingCollar", (-1.55, 4.25, cy), 0.56, 0.85, m_dark, rot=(0, math.pi / 2, 0))
    add_torus("DockingSeal", (-1.98, 4.25, cy), 0.52, 0.07, m_cyan, rot=(0, math.pi / 2, 0))

    # 5 Huge Rear Fusion Engines (1 central + 4 quad cluster)
    add_thruster_pod("FusionCenter", (0, -7.45, cy), 0.86, 1.85, m_navy, m_dark, m_cyan, prop_name="Prop_C")
    for idx, (ex, ez) in enumerate([(-1.75, cy), (1.75, cy), (0, cy + 1.65), (0, cy - 1.65)]):
        add_thruster_pod(f"FusionQuad_{idx}", (ex, -7.15, ez), 0.58, 1.55, m_white, m_dark, m_cyan, prop_name=f"Prop_Q{idx}")

    # Lower docking cradle legs so vessel rests cleanly on ground/pad at z = 0
    for sx in (-1.35, 1.35):
        for sy in (5.2, -5.2):
            add_box(f"DockLeg_{sx}_{sy}", (sx, sy, 1.85), (0.28, 0.34, 3.65), m_dark, rot=(0, sx * -0.12, 0))
            add_box(f"DockPad_{sx}_{sy}", (sx * 1.15, sy, 0.12), (0.78, 0.92, 0.22), m_dark, bevel=0.04)

    ground_and_export("gz_large_exploration_craft.glb")


if __name__ == "__main__":
    build_uw_glass_sub_3p()
    build_uw_large_exploration_sub()
    build_uw_giant_sea_turtle()
    build_gz_space_pod_1p()
    build_gz_spacecraft_2p()
    build_gz_spacecraft_3p()
    build_gz_space_rover()
    build_gz_alien_hover()
    build_gz_flying_space_taxi()
    build_gz_interplanetary_shuttle()
    build_gz_large_exploration_craft()
    print("[GLB] All 11 Group 5 vehicle GLBs exported successfully!")
