"""
Build all 13 Group 3 realistic 3D GLB vehicles for SISHNA-WORLD:

Batch 09 — Hugga Mug Cafe (1):
  1. assets/models/vehicles/hm_compact_hatchback.glb (Bronze-brown 5-door hatchback, 5 seats, opening doors/tailgate)

Batch 10 — Paradise Island Land & Animal (4):
  2. assets/models/vehicles/pi_beach_bicycle.glb     (Teal cruiser bicycle with wicker basket & cream fat tyres, 1 seat)
  3. assets/models/vehicles/pi_tandem_bicycle.glb    (Cream/teal double beach tandem with 2 seats & 2 cranks, 2 seats)
  4. assets/models/vehicles/pi_beach_buggy.glb       (White/teal open-frame 4-seat off-road beach buggy with roof lights)
  5. assets/models/vehicles/pi_horse.glb             (Chestnut horse with articulated legs/head/tail & teal-brown saddle)

Batch 11 — Paradise Island Carriage & Water (4):
  6. assets/models/vehicles/pi_horse_carriage.glb    (Dark bay animated horse + ornate teak/gold/teal canopy carriage, 5 seats)
  7. assets/models/vehicles/pi_jetski.glb            (Teal/white/coral 2-seat personal watercraft with handlebars & lanyard)
  8. assets/models/vehicles/pi_speedboat.glb         (Teal/white bowrider speedboat, bimini canopy, twin 300HP outboards, 5 seats)
  9. assets/models/vehicles/pi_luxury_yacht.glb      (White/teak multi-deck motor yacht, flybridge, cabin, sliding doors, 8 seats)

Batch 12 — Neon City Road Vehicles (4):
 10. assets/models/vehicles/nc_sports_car.glb        (Obsidian/violet futuristic electric sports car, cyan/purple LEDs, gullwing doors, 2 seats)
 11. assets/models/vehicles/nc_family_car.glb        (Pearl-white futuristic 6-seat MPV, panoramic roof, sliding doors, tailgate)
 12. assets/models/vehicles/nc_neon_moto.glb         (Dark metallic Neon City motorcycle, cyan/violet LEDs, gold forks, 2 seats)
 13. assets/models/vehicles/nc_electric_scooter.glb  (Silver-white futuristic electric scooter, cyan LED contour strip, 2 seats)

Conventions (matching Groups 1 & 2, normalized in Three.js via model.rotation.y = Math.PI):
  - Forward = +Y in Blender
  - Up = +Z in Blender
  - Grounded cleanly at min_z = 0 (minY = 0 on export)
  - Articulated named parts: Wheel_*, Door_*, Tailgate, Crank_*, Leg_*, HorseHead, HorseTail, Steering

Run with:
  blender --background --python scripts/build_group3_vehicles_glb.py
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


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=radius, location=loc, rotation=rot)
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


def add_tube(name, p0, p1, radius, mat, verts=10, parent=None):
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

    rim_r = outer_r - tube_r * 1.4
    add_cyl(f"{name}_Rim", (0, 0, 0), rim_r, tube_r * 1.3, mat_rim, rot=(0, math.pi / 2, 0), verts=18, parent=pivot)

    for i in range(spokes):
        ang = (i / spokes) * math.pi * 2
        y1 = math.cos(ang) * rim_r * 0.92
        z1 = math.sin(ang) * rim_r * 0.92
        add_tube(f"{name}_Spoke_{i}", (0, 0, 0), (0, y1, z1), max(0.008, rim_r * 0.08), mat_rim, verts=6, parent=pivot)

    add_cyl(f"{name}_Hub", (0, 0, 0), rim_r * 0.24, tube_r * 1.45, mat_rim, rot=(0, math.pi / 2, 0), verts=12, parent=pivot)

    if mat_disc is not None:
        add_cyl(f"{name}_Disc", (0, 0, 0), rim_r * 0.62, 0.025, mat_disc, rot=(0, math.pi / 2, 0), verts=14, parent=pivot)

    return pivot


def add_car_seat(name, loc, mat_seat, mat_trim, parent=None, scale=1.0):
    g = bpy.data.objects.new(name, None)
    g.location = loc
    bpy.context.collection.objects.link(g)
    if parent is not None:
        g.parent = parent
    add_box(f"{name}_Base", (0, 0, 0.08 * scale), (0.48 * scale, 0.48 * scale, 0.14 * scale), mat_seat, parent=g, bevel=0.025)
    add_box(f"{name}_Back", (0, -0.20 * scale, 0.44 * scale), (0.46 * scale, 0.14 * scale, 0.62 * scale), mat_seat, rot=(0.14, 0, 0), parent=g, bevel=0.025)
    add_box(f"{name}_Head", (0, -0.25 * scale, 0.84 * scale), (0.24 * scale, 0.10 * scale, 0.18 * scale), mat_trim, parent=g, bevel=0.02)
    return g


def ground_and_export(filename):
    bpy.context.view_layer.update()
    min_z = 1e9
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            for v in obj.bound_box:
                wv = obj.matrix_world @ Vector(v)
                if wv.z < min_z:
                    min_z = wv.z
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
        export_apply=False,
    )
    print(f"Exported {out_path}")


# =============================================================================
# 1. HUGGA MUG CAFE — COMPACT HATCHBACK (BATCH 09, BRONZE-BROWN, 5 SEATS)
# =============================================================================
def build_hm_compact_hatchback():
    clear_scene()
    m_body = make_mat("BronzeBody", (0.31, 0.23, 0.17), roughness=0.22, metallic=0.62, clearcoat=0.9)
    m_trim = make_mat("CharcoalTrim", (0.09, 0.09, 0.10), roughness=0.72, metallic=0.15)
    m_chrome = make_mat("Chrome", (0.82, 0.85, 0.88), roughness=0.14, metallic=0.92)
    m_glass = make_mat("Glass", (0.14, 0.22, 0.28), roughness=0.06, metallic=0.18, alpha=0.40)
    m_tire = make_mat("Tire", (0.07, 0.07, 0.08), roughness=0.88, metallic=0.04)
    m_rim = make_mat("Alloy", (0.72, 0.75, 0.78), roughness=0.24, metallic=0.84)
    m_seat = make_mat("SeatDark", (0.15, 0.14, 0.14), roughness=0.78, metallic=0.05)
    m_seat_bronze = make_mat("SeatBronze", (0.28, 0.21, 0.16), roughness=0.72, metallic=0.08)
    m_head = make_mat("Headlight", (1.0, 0.98, 0.92), roughness=0.1, emission=(1.0, 0.96, 0.86), emission_strength=2.6)
    m_tail = make_mat("Taillight", (0.95, 0.12, 0.08), roughness=0.15, emission=(0.95, 0.12, 0.08), emission_strength=2.0)
    m_luggage = make_mat("Luggage", (0.34, 0.20, 0.12), roughness=0.55, metallic=0.1)

    # Underbody & floor
    add_box("FloorPan", (0, 0.0, 0.28), (1.58, 3.62, 0.12), m_trim, bevel=0.02)
    add_box("FrontBumper", (0, 1.76, 0.44), (1.66, 0.34, 0.36), m_body, bevel=0.04)
    add_box("FrontGrille", (0, 1.92, 0.48), (0.86, 0.06, 0.24), m_trim, bevel=0.01)
    add_box("GrilleChrome", (0, 1.93, 0.59), (0.88, 0.04, 0.03), m_chrome)
    add_box("RearBumper", (0, -1.78, 0.44), (1.66, 0.30, 0.34), m_trim, bevel=0.04)
    add_box("Hood", (0, 1.24, 0.80), (1.58, 1.06, 0.18), m_body, rot=(-0.10, 0, 0), bevel=0.04)

    # Lower side sills & wheel arches
    for sx in (-0.82, 0.82):
        add_box(f"Sill_{sx}", (sx, 0.0, 0.34), (0.10, 2.35, 0.14), m_trim, bevel=0.02)
        add_box(f"FenderF_{sx}", (sx, 1.26, 0.68), (0.14, 0.72, 0.40), m_body, bevel=0.03)
        add_box(f"FenderR_{sx}", (sx, -1.26, 0.72), (0.14, 0.78, 0.46), m_body, bevel=0.03)

    # Roof & Pillars
    add_box("Roof", (0, -0.26, 1.46), (1.42, 1.76, 0.08), m_body, bevel=0.03)
    add_box("Windshield", (0, 0.70, 1.16), (1.40, 0.78, 0.04), m_glass, rot=(0.82, 0, 0))
    for sx in (-0.69, 0.69):
        add_tube(f"APillar_{sx}", (sx, 0.94, 0.84), (sx * 0.95, 0.56, 1.44), 0.04, m_body)
        add_tube(f"BPillar_{sx}", (sx, -0.05, 0.82), (sx * 0.95, -0.08, 1.44), 0.04, m_trim)
        add_tube(f"CPillar_{sx}", (sx, -1.16, 0.86), (sx * 0.95, -1.04, 1.44), 0.06, m_body)

    # Headlights & Taillights
    for sx in (-0.62, 0.62):
        add_box(f"Headlamp_{sx}", (sx, 1.84, 0.66), (0.32, 0.16, 0.12), m_head, bevel=0.02)
        add_box(f"Taillamp_{sx}", (sx, -1.84, 0.76), (0.34, 0.12, 0.14), m_tail, bevel=0.02)

    # 4 Articulated Doors
    for name, hx, hy, sx in [
        ("Door_FL", -0.82, 0.80, -1),
        ("Door_FR", 0.82, 0.80, 1),
        ("Door_RL", -0.82, -0.05, -1),
        ("Door_RR", 0.82, -0.05, 1),
    ]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, hy, 0.66)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Panel", (0, -0.40, 0), (0.08, 0.82, 0.54), m_body, parent=piv, bevel=0.02)
        add_box(f"{name}_Glass", (-sx * 0.02, -0.40, 0.44), (0.03, 0.74, 0.42), m_glass, parent=piv)
        add_box(f"{name}_Handle", (sx * 0.05, -0.68, 0.12), (0.03, 0.14, 0.04), m_body, parent=piv)
        if "F" in name:
            add_box(f"{name}_Mirror", (sx * 0.14, -0.10, 0.24), (0.16, 0.12, 0.09), m_body, parent=piv, bevel=0.02)

    # Articulated Rear Tailgate
    tg = bpy.data.objects.new("Tailgate", None)
    tg.location = (0, -1.14, 1.44)
    bpy.context.collection.objects.link(tg)
    add_box("Tailgate_Glass", (0, -0.34, -0.26), (1.30, 0.05, 0.46), m_glass, rot=(-0.48, 0, 0), parent=tg)
    add_box("Tailgate_Body", (0, -0.58, -0.64), (1.48, 0.10, 0.44), m_body, parent=tg, bevel=0.03)
    add_box("Boot_Suitcase", (-0.24, -1.42, 0.56), (0.42, 0.30, 0.34), m_rim, bevel=0.02)
    add_box("Boot_Bag", (0.24, -1.42, 0.52), (0.36, 0.26, 0.28), m_luggage, bevel=0.02)

    # Interior: Dashboard, Steering, 5 Seats
    add_box("Dashboard", (0, 0.64, 0.82), (1.42, 0.36, 0.26), m_trim, bevel=0.03)
    add_box("DashScreen", (0, 0.54, 0.96), (0.28, 0.04, 0.16), m_chrome)
    add_box("CenterConsole", (0, 0.12, 0.48), (0.22, 0.86, 0.24), m_trim, bevel=0.02)
    st = bpy.data.objects.new("Steering", None)
    st.location = (0.38, 0.48, 0.88)
    bpy.context.collection.objects.link(st)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.02, location=(0, 0, 0), rotation=(1.2, 0, 0))
    sw = bpy.context.active_object
    sw.name = "Steering_Wheel"
    sw.data.materials.append(m_trim)
    add_uv_box(sw)
    sw.parent = st

    add_car_seat("Seat_Driver", (0.38, 0.02, 0.34), m_seat_bronze, m_seat, scale=0.92)
    add_car_seat("Seat_Pass", (-0.38, 0.02, 0.34), m_seat_bronze, m_seat, scale=0.92)
    add_box("RearBenchBase", (0, -0.82, 0.42), (1.32, 0.48, 0.16), m_seat_bronze, bevel=0.03)
    add_box("RearBenchBack", (0, -1.04, 0.78), (1.32, 0.14, 0.58), m_seat_bronze, rot=(0.14, 0, 0), bevel=0.03)

    # 4 Alloy Wheels
    for wn, wx, wy in [
        ("Wheel_FL", -0.82, 1.24),
        ("Wheel_FR", 0.82, 1.24),
        ("Wheel_RL", -0.82, -1.24),
        ("Wheel_RR", 0.82, -1.24),
    ]:
        add_torus_wheel(wn, (wx, wy, 0.32), 0.32, 0.10, m_tire, m_rim, m_chrome, spokes=5)

    ground_and_export("hm_compact_hatchback.glb")


# =============================================================================
# 2. PARADISE ISLAND — BEACH BICYCLE (BATCH 10, TEAL CRUISER + WICKER BASKET)
# =============================================================================
def build_pi_beach_bicycle():
    clear_scene()
    m_frame = make_mat("TealFrame", (0.18, 0.72, 0.74), roughness=0.25, metallic=0.45, clearcoat=0.6)
    m_tire = make_mat("CreamTire", (0.88, 0.82, 0.68), roughness=0.82, metallic=0.02)
    m_rim = make_mat("RimSilver", (0.78, 0.82, 0.86), roughness=0.22, metallic=0.85)
    m_leather = make_mat("BrownLeather", (0.46, 0.27, 0.14), roughness=0.58, metallic=0.06)
    m_wicker = make_mat("WickerBasket", (0.64, 0.48, 0.28), roughness=0.84, metallic=0.02)
    m_dark = make_mat("MetalDark", (0.12, 0.14, 0.16), roughness=0.45, metallic=0.7)

    # Fat beach cruiser tyres
    add_torus_wheel("Wheel_Front", (0, 0.60, 0.35), 0.35, 0.058, m_tire, m_rim, m_dark, spokes=10)
    add_torus_wheel("Wheel_Rear", (0, -0.60, 0.35), 0.35, 0.058, m_tire, m_rim, m_dark, spokes=10)

    # Step-through cruiser frame
    add_tube("HeadTube", (0, 0.48, 0.66), (0, 0.42, 0.88), 0.024, m_frame)
    add_tube("DownTube", (0, 0.46, 0.70), (0, -0.06, 0.33), 0.022, m_frame)
    add_tube("TopTube", (0, 0.43, 0.84), (0, -0.18, 0.60), 0.019, m_frame)
    add_tube("SeatTube", (0, -0.06, 0.33), (0, -0.22, 0.82), 0.021, m_frame)
    for sx in (-0.06, 0.06):
        add_tube(f"Fork_{sx}", (sx * 0.7, 0.48, 0.66), (sx, 0.60, 0.35), 0.014, m_frame)
        add_tube(f"ChainStay_{sx}", (sx * 0.5, -0.06, 0.33), (sx, -0.60, 0.35), 0.012, m_frame)
        add_tube(f"SeatStay_{sx}", (sx * 0.5, -0.20, 0.72), (sx, -0.60, 0.35), 0.011, m_frame)

    # Rear carrier rack & kickstand
    add_box("RearRack", (0, -0.58, 0.76), (0.16, 0.38, 0.02), m_frame)
    add_tube("Kickstand", (-0.06, -0.12, 0.33), (-0.18, -0.20, 0.02), 0.010, m_dark)

    # Cruiser swept handlebars + brown grips + wicker basket
    add_tube("Stem", (0, 0.42, 0.88), (0, 0.38, 1.02), 0.016, m_rim)
    add_tube("BarL", (0, 0.38, 1.02), (-0.28, 0.28, 1.04), 0.013, m_rim)
    add_tube("BarR", (0, 0.38, 1.02), (0.28, 0.28, 1.04), 0.013, m_rim)
    add_tube("GripL", (-0.22, 0.30, 1.04), (-0.31, 0.26, 1.04), 0.019, m_leather)
    add_tube("GripR", (0.22, 0.30, 1.04), (0.31, 0.26, 1.04), 0.019, m_leather)
    add_box("WickerBasket", (0, 0.56, 0.90), (0.28, 0.22, 0.24), m_wicker, bevel=0.02)

    # Leather Saddle
    add_sphere("Saddle", (0, -0.23, 0.86), 0.12, m_leather, scale=(0.95, 1.35, 0.42))

    # Functional Crank & Pedals
    crank = bpy.data.objects.new("Crank_Front", None)
    crank.location = (0, -0.06, 0.33)
    bpy.context.collection.objects.link(crank)
    add_cyl("Chainring", (-0.05, 0, 0), 0.095, 0.014, m_dark, rot=(0, math.pi / 2, 0), parent=crank)
    add_tube("CrankArmL", (-0.07, 0, 0), (-0.09, 0.14, 0.02), 0.012, m_dark, parent=crank)
    add_tube("CrankArmR", (0.07, 0, 0), (0.09, -0.14, -0.02), 0.012, m_dark, parent=crank)
    add_box("PedalL", (-0.14, 0.14, 0.02), (0.10, 0.08, 0.025), m_dark, parent=crank)
    add_box("PedalR", (0.14, -0.14, -0.02), (0.10, 0.08, 0.025), m_dark, parent=crank)

    ground_and_export("pi_beach_bicycle.glb")


# =============================================================================
# 3. PARADISE ISLAND — DOUBLE BEACH TANDEM BICYCLE (BATCH 10, CREAM/TEAL, 2 SEATS)
# =============================================================================
def build_pi_tandem_bicycle():
    clear_scene()
    m_cream = make_mat("CreamFrame", (0.92, 0.88, 0.78), roughness=0.28, metallic=0.35, clearcoat=0.5)
    m_teal = make_mat("TealAccent", (0.16, 0.68, 0.70), roughness=0.25, metallic=0.45)
    m_tire = make_mat("CreamTire", (0.88, 0.82, 0.68), roughness=0.82, metallic=0.02)
    m_rim = make_mat("RimSilver", (0.80, 0.83, 0.86), roughness=0.22, metallic=0.85)
    m_leather = make_mat("BrownLeather", (0.46, 0.27, 0.14), roughness=0.58, metallic=0.06)
    m_dark = make_mat("MetalDark", (0.12, 0.14, 0.16), roughness=0.45, metallic=0.7)

    add_torus_wheel("Wheel_Front", (0, 0.96, 0.35), 0.35, 0.056, m_tire, m_rim, m_dark, spokes=10)
    add_torus_wheel("Wheel_Rear", (0, -0.96, 0.35), 0.35, 0.056, m_tire, m_rim, m_dark, spokes=10)

    # Double tandem frame (front & rear bays)
    add_tube("HeadTube", (0, 0.84, 0.66), (0, 0.78, 0.88), 0.024, m_teal)
    add_tube("FrontDown", (0, 0.82, 0.70), (0, 0.28, 0.33), 0.022, m_cream)
    add_tube("FrontTop", (0, 0.79, 0.84), (0, 0.14, 0.78), 0.020, m_cream)
    add_tube("FrontSeatTube", (0, 0.28, 0.33), (0, 0.12, 0.82), 0.021, m_cream)
    add_tube("BoomTube", (0, 0.28, 0.33), (0, -0.44, 0.33), 0.024, m_teal)
    add_tube("MidDiag", (0, 0.16, 0.72), (0, -0.44, 0.33), 0.020, m_cream)
    add_tube("MidTop", (0, 0.14, 0.76), (0, -0.58, 0.76), 0.019, m_cream)
    add_tube("RearSeatTube", (0, -0.44, 0.33), (0, -0.60, 0.82), 0.021, m_cream)

    for sx in (-0.06, 0.06):
        add_tube(f"Fork_{sx}", (sx * 0.7, 0.84, 0.66), (sx, 0.96, 0.35), 0.014, m_teal)
        add_tube(f"ChainStay_{sx}", (sx * 0.5, -0.44, 0.33), (sx, -0.96, 0.35), 0.012, m_cream)
        add_tube(f"SeatStay_{sx}", (sx * 0.5, -0.58, 0.72), (sx, -0.96, 0.35), 0.011, m_cream)

    # Front & Rear Handlebars
    for tag, hy in [("Front", 0.76), ("Rear", 0.08)]:
        add_tube(f"Stem_{tag}", (0, hy, 0.82), (0, hy - 0.04, 1.00), 0.015, m_rim)
        add_tube(f"BarL_{tag}", (0, hy - 0.04, 1.00), (-0.26, hy - 0.14, 1.02), 0.012, m_rim)
        add_tube(f"BarR_{tag}", (0, hy - 0.04, 1.00), (0.26, hy - 0.14, 1.02), 0.012, m_rim)
        add_tube(f"GripL_{tag}", (-0.20, hy - 0.12, 1.02), (-0.28, hy - 0.15, 1.02), 0.018, m_leather)
        add_tube(f"GripR_{tag}", (0.20, hy - 0.12, 1.02), (0.28, hy - 0.15, 1.02), 0.018, m_leather)

    # Two Saddles
    add_sphere("Saddle_Front", (0, 0.12, 0.86), 0.12, m_leather, scale=(0.95, 1.35, 0.42))
    add_sphere("Saddle_Rear", (0, -0.60, 0.86), 0.12, m_leather, scale=(0.95, 1.35, 0.42))

    # Two Synchronized Crank Sets
    for cname, cy in [("Crank_Front", 0.28), ("Crank_Rear", -0.44)]:
        cr = bpy.data.objects.new(cname, None)
        cr.location = (0, cy, 0.33)
        bpy.context.collection.objects.link(cr)
        add_cyl(f"{cname}_Ring", (-0.05, 0, 0), 0.095, 0.014, m_dark, rot=(0, math.pi / 2, 0), parent=cr)
        add_tube(f"{cname}_ArmL", (-0.07, 0, 0), (-0.09, 0.14, 0.02), 0.012, m_dark, parent=cr)
        add_tube(f"{cname}_ArmR", (0.07, 0, 0), (0.09, -0.14, -0.02), 0.012, m_dark, parent=cr)
        add_box(f"{cname}_PedalL", (-0.14, 0.14, 0.02), (0.10, 0.08, 0.025), m_dark, parent=cr)
        add_box(f"{cname}_PedalR", (0.14, -0.14, -0.02), (0.10, 0.08, 0.025), m_dark, parent=cr)

    ground_and_export("pi_tandem_bicycle.glb")


# =============================================================================
# 4. PARADISE ISLAND — BEACH BUGGY (BATCH 10, WHITE/TEAL OPEN-FRAME, 4 SEATS)
# =============================================================================
def build_pi_beach_buggy():
    clear_scene()
    m_white = make_mat("BuggyWhite", (0.93, 0.92, 0.88), roughness=0.26, metallic=0.22, clearcoat=0.55)
    m_teal = make_mat("BuggyTeal", (0.10, 0.56, 0.62), roughness=0.30, metallic=0.32, clearcoat=0.4)
    m_cage = make_mat("RollCage", (0.11, 0.13, 0.15), roughness=0.45, metallic=0.65)
    m_tire = make_mat("OffroadTire", (0.07, 0.07, 0.08), roughness=0.90, metallic=0.04)
    m_rim = make_mat("BuggyRim", (0.28, 0.30, 0.34), roughness=0.35, metallic=0.75)
    m_seat_cream = make_mat("SeatCream", (0.90, 0.85, 0.74), roughness=0.68, metallic=0.04)
    m_light = make_mat("SpotLED", (1.0, 0.98, 0.90), roughness=0.1, emission=(1.0, 0.96, 0.85), emission_strength=3.0)
    m_glass = make_mat("HalfWindshield", (0.65, 0.88, 0.96), roughness=0.06, alpha=0.34)

    # Chassis & Nose
    add_box("ChassisFloor", (0, -0.05, 0.44), (1.52, 2.75, 0.14), m_cage, bevel=0.02)
    add_box("FrontHood", (0, 1.24, 0.82), (1.38, 0.92, 0.36), m_white, rot=(-0.12, 0, 0), bevel=0.04)
    add_box("FrontNoseTeal", (0, 1.68, 0.66), (1.28, 0.24, 0.34), m_teal, bevel=0.03)
    add_box("FrontBullbar", (0, 1.84, 0.56), (1.16, 0.12, 0.24), m_cage, bevel=0.02)
    add_box("RearDeck", (0, -1.32, 0.84), (1.46, 0.66, 0.46), m_white, bevel=0.04)

    # Side teal body panels
    for sx in (-0.78, 0.78):
        add_box(f"SidePanel_{sx}", (sx, -0.10, 0.62), (0.10, 2.20, 0.28), m_white, bevel=0.02)
        add_box(f"FenderF_{sx}", (sx * 1.06, 1.18, 0.86), (0.24, 0.66, 0.10), m_teal, bevel=0.02)
        add_box(f"FenderR_{sx}", (sx * 1.06, -1.16, 0.88), (0.24, 0.68, 0.10), m_teal, bevel=0.02)

    # Tubular Roll Cage + 4 Roof Spotlights
    for sx in (-0.66, 0.66):
        add_tube(f"CageFront_{sx}", (sx, 0.84, 0.96), (sx * 0.92, 0.38, 1.72), 0.032, m_cage)
        add_tube(f"CageTop_{sx}", (sx * 0.92, 0.38, 1.72), (sx * 0.92, -1.12, 1.72), 0.032, m_cage)
        add_tube(f"CageRear_{sx}", (sx * 0.92, -1.12, 1.72), (sx, -1.48, 0.96), 0.032, m_cage)
        add_tube(f"CageMid_{sx}", (sx * 0.92, -0.35, 1.72), (sx, -0.35, 0.72), 0.028, m_cage)
    add_tube("CageCrossF", (-0.61, 0.38, 1.72), (0.61, 0.38, 1.72), 0.032, m_cage)
    add_tube("CageCrossR", (-0.61, -1.12, 1.72), (0.61, -1.12, 1.72), 0.032, m_cage)
    for lx in (-0.39, -0.13, 0.13, 0.39):
        add_cyl(f"RoofSpot_{lx}", (lx, 0.42, 1.82), 0.08, 0.08, m_cage, rot=(math.pi / 2, 0, 0))
        add_cyl(f"RoofLens_{lx}", (lx, 0.46, 1.82), 0.065, 0.02, m_light, rot=(math.pi / 2, 0, 0))

    # Half windshield & Headlamps
    add_box("Windshield", (0, 0.74, 1.18), (1.22, 0.44, 0.03), m_glass, rot=(0.95, 0, 0))
    for sx in (-0.50, 0.50):
        add_cyl(f"Headlight_{sx}", (sx, 1.78, 0.76), 0.10, 0.08, m_light, rot=(math.pi / 2, 0, 0))

    # Openable side safety bars
    for name, hx, sx in [("Door_FL", -0.74, -1), ("Door_FR", 0.74, 1)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, 0.68, 0.82)
        bpy.context.collection.objects.link(piv)
        add_tube(f"{name}_Bar", (0, 0, 0), (0, -0.78, -0.06), 0.024, m_cage, parent=piv)

    # Dashboard, Steering & 4 Bucket Seats
    add_box("Dashboard", (0, 0.72, 0.90), (1.30, 0.30, 0.26), m_teal, bevel=0.03)
    st = bpy.data.objects.new("Steering", None)
    st.location = (0.36, 0.54, 0.96)
    bpy.context.collection.objects.link(st)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.022, location=(0, 0, 0), rotation=(1.15, 0, 0))
    sw = bpy.context.active_object
    sw.name = "Steering_Wheel"
    sw.data.materials.append(m_cage)
    add_uv_box(sw)
    sw.parent = st

    add_car_seat("Seat_FL", (0.36, 0.06, 0.52), m_teal, m_seat_cream, scale=0.88)
    add_car_seat("Seat_FR", (-0.36, 0.06, 0.52), m_teal, m_seat_cream, scale=0.88)
    add_car_seat("Seat_RL", (0.36, -0.82, 0.54), m_teal, m_seat_cream, scale=0.86)
    add_car_seat("Seat_RR", (-0.36, -0.82, 0.54), m_teal, m_seat_cream, scale=0.86)

    # 4 Knobby Off-Road Wheels + Spare Wheel on Back
    for wn, wx, wy in [
        ("Wheel_FL", -0.88, 1.18),
        ("Wheel_FR", 0.88, 1.18),
        ("Wheel_RL", -0.88, -1.16),
        ("Wheel_RR", 0.88, -1.16),
    ]:
        add_torus_wheel(wn, (wx, wy, 0.42), 0.42, 0.14, m_tire, m_rim, m_teal, spokes=6)
        # Suspension strut
        add_tube(f"Shock_{wn}", (wx * 0.72, wy, 0.48), (wx * 0.62, wy, 0.88), 0.035, m_teal)

    spare = add_torus_wheel("SpareWheel", (0, -1.72, 1.06), 0.38, 0.12, m_tire, m_rim, None, spokes=6)
    spare.rotation_euler = (0, 0, math.pi / 2)

    ground_and_export("pi_beach_buggy.glb")


# =============================================================================
# HELPER: SCULPTED ARTICULATED HORSE (USED BY HORSE & HORSE-DRAWN CARRIAGE)
# =============================================================================
def build_horse_rig(
    parent,
    y_offset,
    coat_rgb,
    mane_rgb,
    with_saddle=True,
    with_harness=False,
):
    m_coat = make_mat("HorseCoat", coat_rgb, roughness=0.58, metallic=0.04)
    m_mane = make_mat("HorseMane", mane_rgb, roughness=0.78, metallic=0.02)
    m_sock = make_mat("HorseSock", (0.90, 0.88, 0.84), roughness=0.68, metallic=0.02)
    m_hoof = make_mat("HorseHoof", (0.14, 0.12, 0.10), roughness=0.52, metallic=0.08)
    m_leather = make_mat("SaddleLeather", (0.32, 0.18, 0.09), roughness=0.48, metallic=0.10)
    m_teal_pad = make_mat("TealSaddlePad", (0.14, 0.58, 0.62), roughness=0.72, metallic=0.05)
    m_brass = make_mat("BrassMetal", (0.82, 0.66, 0.26), roughness=0.24, metallic=0.88)
    m_eye = make_mat("HorseEye", (0.04, 0.03, 0.03), roughness=0.10, metallic=0.1)

    # Torso / Barrel / Chest / Hindquarters
    add_sphere("Horse_Barrel", (0, y_offset, 1.18), 0.42, m_coat, scale=(0.76, 1.72, 0.84), parent=parent)
    add_sphere("Horse_Chest", (0, y_offset + 0.56, 1.20), 0.34, m_coat, scale=(0.82, 0.92, 0.92), parent=parent)
    add_sphere("Horse_Croup", (0, y_offset - 0.58, 1.24), 0.35, m_coat, scale=(0.84, 0.98, 0.88), parent=parent)

    # Articulated Neck & Head pivot
    head_piv = bpy.data.objects.new("HorseHead", None)
    head_piv.location = (0, y_offset + 0.62, 1.32)
    bpy.context.collection.objects.link(head_piv)
    if parent is not None:
        head_piv.parent = parent

    add_tube("Horse_Neck", (0, 0, 0), (0, 0.34, 0.54), 0.16, m_coat, verts=14, parent=head_piv)
    add_sphere("Horse_Skull", (0, 0.42, 0.58), 0.16, m_coat, scale=(0.76, 1.25, 0.85), rot=(-0.45, 0, 0), parent=head_piv)
    add_cone("Horse_Muzzle", (0, 0.58, 0.44), 0.11, 0.075, 0.30, m_coat, rot=(-1.10, 0, 0), parent=head_piv)
    add_box("Horse_Blaze", (0, 0.53, 0.56), (0.045, 0.14, 0.18), m_sock, rot=(-0.62, 0, 0), parent=head_piv)
    for sx in (-0.08, 0.08):
        add_cone(f"Horse_Ear_{sx}", (sx, 0.35, 0.74), 0.04, 0.01, 0.14, m_coat, rot=(0.15, sx * 1.2, 0), parent=head_piv)
        add_sphere(f"Horse_Eye_{sx}", (sx * 1.15, 0.46, 0.61), 0.024, m_eye, parent=head_piv)
    # Mane crest
    for i in range(6):
        t = i / 5.0
        add_sphere(f"Horse_Mane_{i}", (0.04, 0.04 + t * 0.32, 0.16 + t * 0.52), 0.075, m_mane, scale=(0.45, 1.15, 1.4), parent=head_piv)
    # Bridle straps & reins
    add_tube("Bridle_Nose", (-0.09, 0.60, 0.45), (0.09, 0.60, 0.45), 0.012, m_leather, parent=head_piv)
    for sx in (-0.09, 0.09):
        add_tube(f"Bridle_Cheek_{sx}", (sx, 0.60, 0.45), (sx, 0.38, 0.66), 0.011, m_leather, parent=head_piv)
        add_tube(f"Rein_{sx}", (sx, 0.58, 0.42), (sx * 1.4, -0.38, 0.18), 0.009, m_leather, parent=head_piv)

    # Articulated Tail pivot
    tail_piv = bpy.data.objects.new("HorseTail", None)
    tail_piv.location = (0, y_offset - 0.86, 1.32)
    bpy.context.collection.objects.link(tail_piv)
    if parent is not None:
        tail_piv.parent = parent
    add_tube("Tail_Top", (0, 0, 0), (0, -0.14, -0.32), 0.065, m_mane, verts=10, parent=tail_piv)
    add_cone("Tail_Flow", (0, -0.18, -0.58), 0.03, 0.085, 0.58, m_mane, rot=(0.14, 0, 0), parent=tail_piv)

    # 4 Articulated Legs (pivoted at shoulder/hip for realistic walk/trot/gallop gait!)
    for lname, lx, ly in [
        ("Leg_FL", -0.20, y_offset + 0.52),
        ("Leg_FR", 0.20, y_offset + 0.52),
        ("Leg_BL", -0.21, y_offset - 0.56),
        ("Leg_BR", 0.21, y_offset - 0.56),
    ]:
        lpiv = bpy.data.objects.new(lname, None)
        lpiv.location = (lx, ly, 1.06)
        bpy.context.collection.objects.link(lpiv)
        if parent is not None:
            lpiv.parent = parent
        is_back = "B" in lname
        add_tube(f"{lname}_Upper", (0, 0, 0), (0, -0.06 if is_back else 0.02, -0.48), 0.082 if is_back else 0.072, m_coat, parent=lpiv)
        add_sphere(f"{lname}_Knee", (0, -0.06 if is_back else 0.02, -0.48), 0.056, m_coat, parent=lpiv)
        add_tube(f"{lname}_Lower", (0, -0.06 if is_back else 0.02, -0.48), (0, 0, -0.96), 0.044, m_sock, parent=lpiv)
        add_cyl(f"{lname}_Hoof", (0, 0.01, -1.01), 0.058, 0.10, m_hoof, verts=12, parent=lpiv)

    if with_saddle:
        add_box("SaddlePad", (0, y_offset - 0.02, 1.44), (0.62, 0.64, 0.14), m_teal_pad, parent=parent, bevel=0.04)
        add_sphere("SaddleSeat", (0, y_offset - 0.02, 1.50), 0.26, m_leather, scale=(1.05, 1.30, 0.45), parent=parent)
        add_box("GirthStrap", (0, y_offset + 0.06, 1.16), (0.68, 0.08, 0.62), m_leather, parent=parent)
        for sx in (-0.34, 0.34):
            add_tube(f"StirrupStrap_{sx}", (sx * 0.92, y_offset + 0.02, 1.46), (sx, y_offset + 0.02, 0.96), 0.012, m_leather, parent=parent)
            add_box(f"Stirrup_{sx}", (sx, y_offset + 0.02, 0.92), (0.04, 0.11, 0.11), m_brass, parent=parent)

    if with_harness:
        add_box("HarnessCollar", (0, y_offset + 0.56, 1.24), (0.58, 0.16, 0.54), m_leather, rot=(0.25, 0, 0), parent=parent, bevel=0.03)
        add_box("HarnessSaddle", (0, y_offset, 1.22), (0.68, 0.14, 0.66), m_leather, parent=parent, bevel=0.02)
        for sx in (-0.34, 0.34):
            add_tube(f"HarnessTrace_{sx}", (sx, y_offset + 0.52, 1.18), (sx, y_offset - 1.15, 0.98), 0.022, m_leather, parent=parent)
            add_sphere(f"HarnessBuckle_{sx}", (sx, y_offset + 0.54, 1.24), 0.04, m_brass, parent=parent)


# =============================================================================
# 5. PARADISE ISLAND — PARADISE ISLAND HORSE (BATCH 10)
# =============================================================================
def build_pi_horse():
    clear_scene()
    build_horse_rig(
        parent=None,
        y_offset=0.0,
        coat_rgb=(0.50, 0.27, 0.14),
        mane_rgb=(0.70, 0.54, 0.34),
        with_saddle=True,
        with_harness=False,
    )
    ground_and_export("pi_horse.glb")


# =============================================================================
# 6. PARADISE ISLAND — HORSE-DRAWN CARRIAGE (BATCH 11, 5 SEATS)
# =============================================================================
def build_pi_horse_carriage():
    clear_scene()
    m_wood = make_mat("TeakWood", (0.28, 0.16, 0.08), roughness=0.40, metallic=0.08, clearcoat=0.45)
    m_gold = make_mat("OrnateGold", (0.84, 0.66, 0.24), roughness=0.24, metallic=0.88)
    m_canopy = make_mat("TealCanopy", (0.12, 0.46, 0.48), roughness=0.72, metallic=0.05)
    m_cream = make_mat("CreamTuft", (0.92, 0.88, 0.78), roughness=0.66, metallic=0.04)
    m_tire = make_mat("WheelRim", (0.14, 0.12, 0.10), roughness=0.78, metallic=0.25)
    m_lantern = make_mat("BrassLantern", (1.0, 0.88, 0.56), roughness=0.15, emission=(1.0, 0.82, 0.42), emission_strength=2.4)

    # Dark Bay Horse harnessed in front (y_offset = +2.15)
    build_horse_rig(
        parent=None,
        y_offset=2.15,
        coat_rgb=(0.24, 0.12, 0.07),
        mane_rgb=(0.08, 0.06, 0.05),
        with_saddle=False,
        with_harness=True,
    )

    # Twin wooden shafts connecting horse to carriage front
    for sx in (-0.38, 0.38):
        add_tube(f"Shaft_{sx}", (sx, 2.55, 1.12), (sx * 1.2, 0.65, 0.92), 0.028, m_wood)

    # Carriage Chassis & Floor
    add_box("CarriageFloor", (0, -0.75, 0.82), (1.56, 2.38, 0.12), m_wood, bevel=0.02)
    add_box("DriverBox", (0, 0.36, 1.06), (1.32, 0.54, 0.44), m_wood, bevel=0.03)
    add_box("DriverCushion", (0, 0.32, 1.34), (1.18, 0.42, 0.12), m_cream, bevel=0.03)
    add_box("DashBoard", (0, 0.68, 1.24), (1.30, 0.08, 0.46), m_wood, rot=(-0.18, 0, 0), bevel=0.02)

    # Passenger Cabin Walls & Ornate Gold Trim
    add_box("RearWall", (0, -1.92, 1.32), (1.54, 0.10, 0.96), m_wood, bevel=0.03)
    for sx in (-0.76, 0.76):
        add_box(f"SideRear_{sx}", (sx, -1.48, 1.24), (0.08, 0.86, 0.78), m_wood, bevel=0.02)
        add_box(f"SideGold_{sx}", (sx * 1.02, -1.48, 1.48), (0.04, 0.88, 0.06), m_gold)
        add_box(f"EntryStep_{sx}", (sx * 1.12, -0.68, 0.46), (0.28, 0.36, 0.05), m_gold)
        add_box(f"Lantern_{sx}", (sx * 0.96, 0.62, 1.56), (0.14, 0.14, 0.22), m_lantern, bevel=0.02)

    # Articulated side entry gates
    for name, hx, sx in [("Door_RL", -0.76, -1), ("Door_RR", 0.76, 1)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, -1.04, 1.14)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Gate", (0, 0.32, 0), (0.06, 0.64, 0.56), m_wood, parent=piv, bevel=0.02)

    # Passenger Tufted Benches (rear facing forward + front facing rear)
    add_box("RearBenchSeat", (0, -1.58, 1.06), (1.38, 0.50, 0.16), m_cream, bevel=0.03)
    add_box("RearBenchBack", (0, -1.82, 1.44), (1.38, 0.14, 0.56), m_cream, bevel=0.03)
    add_box("FrontBenchSeat", (0, -0.22, 1.04), (1.32, 0.42, 0.14), m_cream, bevel=0.03)

    # Canopy Posts & Scalloped Resort Roof
    for sx in (-0.72, 0.72):
        for sy in (0.48, -0.58, -1.84):
            add_tube(f"Post_{sx}_{sy}", (sx, sy, 1.16), (sx, sy, 2.34), 0.026, m_gold)
    add_box("CanopyTop", (0, -0.68, 2.38), (1.64, 2.52, 0.14), m_canopy, bevel=0.05)
    add_box("CanopyFringe", (0, -0.68, 2.26), (1.68, 2.56, 0.08), m_gold, bevel=0.01)

    # 4 Large Spoked Carriage Wheels
    add_torus_wheel("Wheel_FL", (-0.88, 0.26, 0.50), 0.50, 0.045, m_tire, m_wood, m_gold, spokes=10)
    add_torus_wheel("Wheel_FR", (0.88, 0.26, 0.50), 0.50, 0.045, m_tire, m_wood, m_gold, spokes=10)
    add_torus_wheel("Wheel_RL", (-0.90, -1.48, 0.66), 0.66, 0.050, m_tire, m_wood, m_gold, spokes=12)
    add_torus_wheel("Wheel_RR", (0.90, -1.48, 0.66), 0.66, 0.050, m_tire, m_wood, m_gold, spokes=12)

    ground_and_export("pi_horse_carriage.glb")


# =============================================================================
# 7. PARADISE ISLAND — JET SKI (BATCH 11, TEAL/WHITE/CORAL, 2 SEATS)
# =============================================================================
def build_pi_jetski():
    clear_scene()
    m_teal = make_mat("JetTeal", (0.06, 0.64, 0.68), roughness=0.18, metallic=0.22, clearcoat=0.88)
    m_white = make_mat("JetWhite", (0.94, 0.96, 0.97), roughness=0.18, metallic=0.15, clearcoat=0.85)
    m_coral = make_mat("JetCoral", (0.92, 0.34, 0.22), roughness=0.28, metallic=0.15, clearcoat=0.5)
    m_dark = make_mat("FootwellDark", (0.10, 0.12, 0.14), roughness=0.82, metallic=0.1)
    m_seat = make_mat("JetSeat", (0.14, 0.56, 0.60), roughness=0.65, metallic=0.05)

    # Sculpted V-Hull + Upper Deck
    add_sphere("LowerHull", (0, 0.0, 0.26), 0.56, m_teal, scale=(0.98, 2.55, 0.46))
    add_box("UpperDeck", (0, -0.05, 0.46), (1.06, 2.45, 0.26), m_white, bevel=0.06)
    add_cone("BowPoint", (0, 1.38, 0.44), 0.48, 0.08, 0.64, m_white, rot=(-math.pi / 2, 0, 0), verts=14)
    add_box("RubRail", (0, 0.0, 0.38), (1.12, 2.58, 0.07), m_dark, bevel=0.02)

    # Non-slip side footwells
    for sx in (-0.36, 0.36):
        add_box(f"Footwell_{sx}", (sx, -0.25, 0.58), (0.24, 1.28, 0.05), m_dark, bevel=0.01)

    # Front cowl, Handlebars, Gauge & Safety Lanyard
    add_box("FrontCowl", (0, 0.66, 0.72), (0.64, 0.78, 0.36), m_teal, rot=(-0.25, 0, 0), bevel=0.06)
    add_box("DashScreen", (0, 0.46, 0.88), (0.22, 0.06, 0.12), m_dark)
    add_tube("BarL", (0, 0.36, 0.90), (-0.30, 0.26, 0.92), 0.020, m_dark)
    add_tube("BarR", (0, 0.36, 0.90), (0.30, 0.26, 0.92), 0.020, m_dark)
    add_tube("SafetyLanyard", (-0.12, 0.34, 0.86), (-0.18, 0.12, 0.74), 0.008, m_coral)

    # Two-person stepped saddle seat with coral bolster
    add_box("SeatFront", (0, -0.14, 0.72), (0.38, 0.64, 0.22), m_seat, bevel=0.06)
    add_box("SeatRear", (0, -0.68, 0.76), (0.42, 0.54, 0.24), m_coral, bevel=0.06)
    add_cyl("JetNozzle", (0, -1.36, 0.24), 0.10, 0.22, m_dark, rot=(math.pi / 2, 0, 0))

    ground_and_export("pi_jetski.glb")


# =============================================================================
# 8. PARADISE ISLAND — PARADISE SPEEDBOAT (BATCH 11, TEAL/WHITE, 5 SEATS)
# =============================================================================
def build_pi_speedboat():
    clear_scene()
    m_white = make_mat("BoatWhite", (0.95, 0.96, 0.97), roughness=0.18, metallic=0.12, clearcoat=0.9)
    m_teal = make_mat("BoatTeal", (0.06, 0.56, 0.62), roughness=0.20, metallic=0.24, clearcoat=0.85)
    m_coral = make_mat("BoatCoral", (0.92, 0.38, 0.26), roughness=0.26, metallic=0.12)
    m_teak = make_mat("TeakDeck", (0.58, 0.38, 0.20), roughness=0.68, metallic=0.04)
    m_seat = make_mat("BoatCushion", (0.93, 0.93, 0.92), roughness=0.62, metallic=0.04)
    m_glass = make_mat("Windshield", (0.14, 0.26, 0.32), roughness=0.06, metallic=0.22, alpha=0.42)
    m_dark = make_mat("OutboardBlack", (0.08, 0.09, 0.11), roughness=0.28, metallic=0.62)
    m_chrome = make_mat("ChromeRail", (0.84, 0.87, 0.90), roughness=0.14, metallic=0.92)
    m_nav_r = make_mat("NavRed", (1.0, 0.12, 0.10), emission=(1.0, 0.12, 0.10), emission_strength=2.5)
    m_nav_g = make_mat("NavGreen", (0.12, 1.0, 0.24), emission=(0.12, 1.0, 0.24), emission_strength=2.5)

    # Sculpted Bowrider Hull
    add_box("HullMid", (0, -0.25, 0.48), (2.18, 3.85, 0.72), m_teal, bevel=0.08)
    add_box("HullTopBand", (0, -0.20, 0.84), (2.26, 3.95, 0.24), m_white, bevel=0.04)
    add_cone("HullBow", (0, 2.38, 0.56), 1.08, 0.12, 1.48, m_teal, rot=(-math.pi / 2, 0, 0), verts=16)
    add_box("DeckFloor", (0, -0.15, 0.56), (1.88, 3.65, 0.08), m_teak)
    for sx in (-1.04, 1.04):
        add_box(f"Gunwale_{sx}", (sx, -0.18, 0.98), (0.18, 3.92, 0.24), m_white, bevel=0.04)
        add_box(f"Stripe_{sx}", (sx * 1.07, -0.45, 0.70), (0.04, 2.85, 0.08), m_coral)

    # Navigation Lights (Port Red, Starboard Green)
    add_sphere("NavLight_L", (-0.72, 2.35, 0.98), 0.06, m_nav_r)
    add_sphere("NavLight_R", (0.72, 2.35, 0.98), 0.06, m_nav_g)

    # Wrap-Around Windshield & Helm Console
    add_box("WindshieldF", (0, 0.82, 1.32), (1.96, 0.56, 0.05), m_glass, rot=(0.86, 0, 0))
    add_box("HelmConsole", (0.48, 0.62, 0.96), (0.76, 0.54, 0.52), m_dark, bevel=0.03)
    st = bpy.data.objects.new("Steering", None)
    st.location = (0.48, 0.34, 1.04)
    bpy.context.collection.objects.link(st)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.022, location=(0, 0, 0), rotation=(1.1, 0, 0))
    sw = bpy.context.active_object
    sw.name = "Steering_Wheel"
    sw.data.materials.append(m_chrome)
    add_uv_box(sw)
    sw.parent = st

    # Cockpit & Bow Seating (5 Seats)
    add_car_seat("HelmSeat", (0.48, -0.05, 0.62), m_seat, m_teal, scale=0.92)
    add_car_seat("CoPilotSeat", (-0.48, -0.05, 0.62), m_seat, m_teal, scale=0.92)
    add_box("RearLounge", (0, -1.48, 0.78), (1.84, 0.62, 0.34), m_seat, bevel=0.05)
    add_box("RearLoungeBack", (0, -1.78, 1.10), (1.84, 0.16, 0.42), m_teal, bevel=0.04)
    add_box("BowBenchL", (-0.54, 1.48, 0.76), (0.54, 0.92, 0.28), m_seat, bevel=0.04)
    add_box("BowBenchR", (0.54, 1.48, 0.76), (0.54, 0.92, 0.28), m_seat, bevel=0.04)

    # Bimini Shade Canopy
    for sx in (-0.98, 0.98):
        add_tube(f"BiminiPostF_{sx}", (sx, -0.15, 1.05), (sx, -0.25, 2.04), 0.022, m_chrome)
        add_tube(f"BiminiPostR_{sx}", (sx, -1.45, 1.05), (sx, -1.55, 2.04), 0.022, m_chrome)
    add_box("BiminiTop", (0, -0.90, 2.06), (2.06, 1.48, 0.06), m_teal, bevel=0.02)

    # Twin 300HP Outboard Motors at Stern
    for sx in (-0.36, 0.36):
        add_box(f"OutboardCowling_{sx}", (sx, -2.42, 0.96), (0.34, 0.46, 0.56), m_dark, bevel=0.05)
        add_box(f"OutboardLeg_{sx}", (sx, -2.44, 0.48), (0.14, 0.26, 0.52), m_dark)

    ground_and_export("pi_speedboat.glb")


# =============================================================================
# 9. PARADISE ISLAND — LUXURY YACHT (BATCH 11, MULTI-DECK WHITE/TEAK, 8 SEATS)
# =============================================================================
def build_pi_luxury_yacht():
    clear_scene()
    m_white = make_mat("YachtWhite", (0.96, 0.96, 0.97), roughness=0.16, metallic=0.10, clearcoat=0.92)
    m_teal = make_mat("YachtTeal", (0.06, 0.48, 0.56), roughness=0.22, metallic=0.25)
    m_teak = make_mat("YachtTeak", (0.58, 0.38, 0.20), roughness=0.62, metallic=0.04)
    m_glass = make_mat("YachtGlass", (0.08, 0.14, 0.20), roughness=0.05, metallic=0.35, alpha=0.52)
    m_cream = make_mat("SalonCream", (0.92, 0.89, 0.82), roughness=0.64, metallic=0.04)
    m_wood = make_mat("SalonWood", (0.36, 0.22, 0.12), roughness=0.36, metallic=0.06)
    m_chrome = make_mat("YachtChrome", (0.86, 0.88, 0.92), roughness=0.12, metallic=0.94)
    m_warm = make_mat("CabinLight", (1.0, 0.92, 0.72), emission=(1.0, 0.88, 0.62), emission_strength=1.8)

    # Grand Hull (10.8m long, 3.4m beam)
    add_box("HullBase", (0, -0.40, 0.62), (3.30, 8.20, 1.18), m_white, bevel=0.12)
    add_cone("HullBow", (0, 4.90, 0.72), 1.64, 0.18, 2.50, m_white, rot=(-math.pi / 2, 0, 0), verts=18)
    add_box("WaterlineStripe", (0, -0.35, 0.24), (3.36, 8.30, 0.16), m_teal)
    for sx in (-1.66, 1.66):
        add_box(f"HullWindow_{sx}", (sx, 0.30, 0.84), (0.06, 4.80, 0.42), m_glass)

    # Aft Teak Swim Platform & Boarding Stairs
    add_box("SwimPlatform", (0, -4.95, 0.36), (3.10, 1.05, 0.14), m_teak, bevel=0.03)
    for i in range(4):
        add_box(f"StairL_{i}", (-1.10, -4.45 + i * 0.22, 0.48 + i * 0.22), (0.64, 0.24, 0.10), m_teak)
        add_box(f"StairR_{i}", (1.10, -4.45 + i * 0.22, 0.48 + i * 0.22), (0.64, 0.24, 0.10), m_teak)

    # Main Deck Teak Floor & Aft Cockpit Lounge
    add_box("MainDeck", (0, -0.35, 1.24), (3.12, 8.00, 0.10), m_teak)
    add_box("AftSofa", (0, -3.72, 1.56), (2.24, 0.66, 0.44), m_cream, bevel=0.06)
    add_box("AftTable", (0, -3.05, 1.62), (1.10, 0.56, 0.08), m_wood, bevel=0.02)

    # Main Cabin Superstructure with Interior & Sliding Glass Doors
    add_box("CabinRoof", (0, 0.25, 2.94), (2.82, 4.85, 0.16), m_white, bevel=0.06)
    add_box("CabinWindshield", (0, 2.75, 2.18), (2.56, 0.96, 0.06), m_glass, rot=(0.82, 0, 0))
    for sx in (-1.38, 1.38):
        add_box(f"CabinSideLow_{sx}", (sx, 0.20, 1.64), (0.12, 4.70, 0.72), m_white)
        add_box(f"CabinGlass_{sx}", (sx, 0.20, 2.38), (0.06, 4.50, 0.88), m_glass)
    # Interior Salon Sofa & Warm Cabin Ceiling Strip
    add_box("SalonSofaL", (-0.98, -0.60, 1.56), (0.62, 2.20, 0.44), m_cream, bevel=0.05)
    add_box("SalonSofaR", (0.98, -0.60, 1.56), (0.62, 2.20, 0.44), m_cream, bevel=0.05)
    add_box("SalonLight", (0, 0.0, 2.82), (0.90, 2.60, 0.04), m_warm)
    # Helm Station
    add_box("HelmDash", (0.55, 1.85, 1.78), (1.10, 0.48, 0.62), m_wood, bevel=0.04)
    add_car_seat("CaptainChair", (0.55, 1.22, 1.34), m_cream, m_wood, scale=0.98)

    # Openable Sliding Glass Cabin Doors
    for name, hx in [("Door_SlideL", -0.52), ("Door_SlideR", 0.52)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, -2.14, 2.08)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Pane", (0, 0, 0), (1.02, 0.06, 1.58), m_glass, parent=piv)

    # Upper Flybridge Deck, Hardtop & Radar Arch
    add_box("FlybridgeFloor", (0, -0.10, 3.06), (2.42, 3.60, 0.10), m_teak)
    add_box("FlybridgeSofa", (0, -1.25, 3.36), (1.96, 0.68, 0.42), m_cream, bevel=0.05)
    add_box("FlybridgeHelm", (0, 1.15, 3.48), (1.12, 0.46, 0.56), m_white, bevel=0.04)
    add_box("FlybridgeCanopy", (0, -0.15, 4.46), (2.28, 2.85, 0.12), m_white, bevel=0.05)
    for sx in (-1.08, 1.08):
        add_tube(f"ArchPost_{sx}", (sx, -1.35, 3.08), (sx, -1.05, 4.44), 0.075, m_white)
        add_tube(f"BowRail_{sx}", (sx * 1.25, 2.60, 1.65), (sx * 0.25, 5.65, 1.72), 0.024, m_chrome)

    # Bow Sunpad Lounge
    add_box("BowSunpad", (0, 3.55, 1.46), (1.68, 1.55, 0.20), m_cream, bevel=0.06)

    ground_and_export("pi_luxury_yacht.glb")


# =============================================================================
# 10. NEON CITY — FUTURISTIC ELECTRIC SPORTS CAR (BATCH 12, 2 SEATS, GULLWING)
# =============================================================================
def build_nc_sports_car():
    clear_scene()
    m_body = make_mat("ObsidianViolet", (0.08, 0.09, 0.16), roughness=0.14, metallic=0.82, clearcoat=0.95)
    m_carbon = make_mat("CarbonFiber", (0.06, 0.06, 0.08), roughness=0.45, metallic=0.45)
    m_cyan = make_mat("NeonCyan", (0.15, 0.94, 1.0), emission=(0.15, 0.94, 1.0), emission_strength=3.2)
    m_purple = make_mat("NeonPurple", (0.68, 0.22, 1.0), emission=(0.68, 0.22, 1.0), emission_strength=2.8)
    m_red = make_mat("TailRed", (1.0, 0.12, 0.18), emission=(1.0, 0.12, 0.18), emission_strength=2.8)
    m_glass = make_mat("CanopyGlass", (0.08, 0.14, 0.24), roughness=0.05, metallic=0.28, alpha=0.44)
    m_tire = make_mat("SportTire", (0.06, 0.06, 0.07), roughness=0.84, metallic=0.05)
    m_rim = make_mat("SportRim", (0.18, 0.20, 0.26), roughness=0.22, metallic=0.88)
    m_seat = make_mat("SportSeat", (0.10, 0.11, 0.16), roughness=0.58, metallic=0.12)

    # Low sculpted aero chassis
    add_box("FloorChassis", (0, 0.0, 0.26), (1.84, 4.18, 0.14), m_carbon, bevel=0.02)
    add_box("FrontSplitter", (0, 2.02, 0.28), (1.92, 0.42, 0.12), m_carbon, bevel=0.02)
    add_box("FrontHood", (0, 1.38, 0.62), (1.76, 1.32, 0.26), m_body, rot=(-0.16, 0, 0), bevel=0.06)
    add_box("RearDeck", (0, -1.36, 0.74), (1.82, 1.24, 0.34), m_body, rot=(0.10, 0, 0), bevel=0.06)
    add_box("RearWing", (0, -1.96, 1.02), (1.78, 0.26, 0.05), m_carbon, bevel=0.01)

    # Side aero pods + glowing cyan/violet accent blades
    for sx in (-0.90, 0.90):
        add_box(f"SidePod_{sx}", (sx, -0.05, 0.48), (0.20, 2.60, 0.36), m_body, bevel=0.04)
        add_box(f"NeonSideBlade_{sx}", (sx * 1.07, -0.10, 0.38), (0.04, 2.30, 0.05), m_cyan)
        add_box(f"NeonRearBlade_{sx}", (sx * 1.05, -1.25, 0.56), (0.04, 0.85, 0.05), m_purple)

    # Headlights & Full-width Rear Light Bar
    for sx in (-0.64, 0.64):
        add_box(f"HeadBlade_{sx}", (sx, 2.02, 0.56), (0.48, 0.08, 0.06), m_cyan)
    add_box("RearLightBar", (0, -2.06, 0.78), (1.68, 0.06, 0.07), m_red)

    # Roof & Windshield
    add_box("RoofCenter", (0, -0.18, 1.18), (1.12, 1.28, 0.08), m_body, bevel=0.03)
    add_box("Windshield", (0, 0.74, 0.94), (1.36, 0.88, 0.04), m_glass, rot=(1.04, 0, 0))

    # Gullwing / Dihedral Doors (pivoted along roofline)
    for name, hx, sx in [("Door_GullL", -0.56, -1), ("Door_GullR", 0.56, 1)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, 0.02, 1.16)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Glass", (sx * 0.18, 0.0, -0.20), (0.04, 1.08, 0.42), m_glass, rot=(0, sx * 0.42, 0), parent=piv)
        add_box(f"{name}_Panel", (sx * 0.32, 0.0, -0.52), (0.10, 1.18, 0.34), m_body, parent=piv, bevel=0.03)
        add_box(f"{name}_Glow", (sx * 0.36, 0.0, -0.44), (0.03, 1.04, 0.03), m_cyan, parent=piv)

    # Futuristic Interior: Wide Cyan Dash, Yoke Steering, 2 Sport Seats
    add_box("Dash", (0, 0.62, 0.72), (1.42, 0.32, 0.22), m_carbon, bevel=0.03)
    add_box("DashHud", (0, 0.50, 0.80), (1.16, 0.04, 0.12), m_cyan)
    add_car_seat("SportSeat_L", (0.38, -0.12, 0.30), m_seat, m_cyan, scale=0.86)
    add_car_seat("SportSeat_R", (-0.38, -0.12, 0.30), m_seat, m_cyan, scale=0.86)

    # 4 Wheels with glowing blue brake discs
    for wn, wx, wy in [
        ("Wheel_FL", -0.92, 1.38),
        ("Wheel_FR", 0.92, 1.38),
        ("Wheel_RL", -0.94, -1.36),
        ("Wheel_RR", 0.94, -1.36),
    ]:
        add_torus_wheel(wn, (wx, wy, 0.34), 0.34, 0.11, m_tire, m_rim, m_cyan, spokes=7)

    ground_and_export("nc_sports_car.glb")


# =============================================================================
# 11. NEON CITY — FUTURISTIC FAMILY CAR (BATCH 12, PEARL WHITE 6-SEAT MPV)
# =============================================================================
def build_nc_family_car():
    clear_scene()
    m_white = make_mat("PearlWhite", (0.91, 0.93, 0.96), roughness=0.18, metallic=0.32, clearcoat=0.90)
    m_dark = make_mat("TrimDark", (0.10, 0.12, 0.16), roughness=0.45, metallic=0.4)
    m_glass = make_mat("PanoGlass", (0.10, 0.18, 0.28), roughness=0.05, metallic=0.25, alpha=0.42)
    m_cyan = make_mat("NeonCyan", (0.18, 0.92, 1.0), emission=(0.18, 0.92, 1.0), emission_strength=2.8)
    m_red = make_mat("TailRed", (1.0, 0.14, 0.18), emission=(1.0, 0.14, 0.18), emission_strength=2.4)
    m_cream = make_mat("CabinCream", (0.90, 0.86, 0.78), roughness=0.62, metallic=0.04)
    m_tire = make_mat("MpvTire", (0.07, 0.07, 0.08), roughness=0.86, metallic=0.04)
    m_rim = make_mat("MpvRim", (0.74, 0.78, 0.84), roughness=0.20, metallic=0.88)

    # Spacious MPV body (4.7m long, 1.96m wide, 1.78m tall)
    add_box("FloorPan", (0, 0.0, 0.32), (1.84, 4.45, 0.14), m_dark, bevel=0.02)
    add_box("FrontNose", (0, 1.98, 0.66), (1.88, 0.68, 0.56), m_white, rot=(-0.10, 0, 0), bevel=0.06)
    add_box("FrontLightBar", (0, 2.31, 0.78), (1.76, 0.06, 0.06), m_cyan)
    add_box("RearBumper", (0, -2.18, 0.50), (1.88, 0.34, 0.38), m_white, bevel=0.04)
    add_box("RearLightBar", (0, -2.32, 0.98), (1.78, 0.06, 0.07), m_red)

    # Panoramic Glass Roof + Framing Pillars
    add_box("RoofFrame", (0, -0.25, 1.72), (1.72, 3.05, 0.08), m_white, bevel=0.04)
    add_box("PanoRoofGlass", (0, -0.25, 1.75), (1.36, 2.55, 0.05), m_glass)
    add_box("Windshield", (0, 1.48, 1.32), (1.68, 0.96, 0.04), m_glass, rot=(0.76, 0, 0))
    for sx in (-0.86, 0.86):
        add_box(f"Sill_{sx}", (sx, 0.0, 0.38), (0.12, 3.85, 0.18), m_dark)
        add_tube(f"APil_{sx}", (sx, 1.74, 0.94), (sx * 0.94, 1.24, 1.70), 0.045, m_dark)
        add_tube(f"DPil_{sx}", (sx, -2.06, 0.96), (sx * 0.94, -1.78, 1.70), 0.065, m_white)

    # Front Hinged Doors + Rear Sliding Doors
    for name, hx, sx in [("Door_FL", -0.92, -1), ("Door_FR", 0.92, 1)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, 1.45, 0.78)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Panel", (0, -0.45, 0), (0.09, 0.92, 0.64), m_white, parent=piv, bevel=0.02)
        add_box(f"{name}_Glass", (-sx * 0.02, -0.45, 0.54), (0.03, 0.82, 0.50), m_glass, parent=piv)

    for name, hx, sx in [("Door_SlideL", -0.94, -1), ("Door_SlideR", 0.94, 1)]:
        piv = bpy.data.objects.new(name, None)
        piv.location = (hx, -0.28, 0.78)
        bpy.context.collection.objects.link(piv)
        add_box(f"{name}_Panel", (0, 0, 0), (0.09, 1.45, 0.64), m_white, parent=piv, bevel=0.02)
        add_box(f"{name}_Glass", (-sx * 0.02, 0, 0.54), (0.03, 1.36, 0.50), m_glass, parent=piv)

    # Openable Tailgate
    tg = bpy.data.objects.new("Tailgate", None)
    tg.location = (0, -1.86, 1.70)
    bpy.context.collection.objects.link(tg)
    add_box("Tailgate_Glass", (0, -0.30, -0.34), (1.58, 0.05, 0.56), m_glass, rot=(-0.28, 0, 0), parent=tg)
    add_box("Tailgate_Body", (0, -0.42, -0.84), (1.76, 0.10, 0.54), m_white, parent=tg, bevel=0.03)

    # 3-Row 6-Seat Luxury Cabin + Dashboard
    add_box("Dash", (0, 1.32, 0.96), (1.64, 0.38, 0.28), m_dark, bevel=0.03)
    add_box("DashScreen", (0, 1.18, 1.08), (0.86, 0.04, 0.14), m_cyan)
    for r_idx, ry in enumerate([0.72, -0.28, -1.24]):
        add_car_seat(f"Seat_Row{r_idx}_L", (0.44, ry, 0.42), m_cream, m_dark, scale=0.90)
        add_car_seat(f"Seat_Row{r_idx}_R", (-0.44, ry, 0.42), m_cream, m_dark, scale=0.90)

    for wn, wx, wy in [
        ("Wheel_FL", -0.94, 1.54),
        ("Wheel_FR", 0.94, 1.54),
        ("Wheel_RL", -0.94, -1.52),
        ("Wheel_RR", 0.94, -1.52),
    ]:
        add_torus_wheel(wn, (wx, wy, 0.36), 0.36, 0.11, m_tire, m_rim, m_cyan, spokes=6)

    ground_and_export("nc_family_car.glb")


# =============================================================================
# 12. NEON CITY — NEON MOTORCYCLE (BATCH 12, CYAN/PURPLE LEDS, 2 SEATS)
# =============================================================================
def build_nc_neon_moto():
    clear_scene()
    m_body = make_mat("MotoObsidian", (0.09, 0.10, 0.16), roughness=0.20, metallic=0.78, clearcoat=0.88)
    m_dark = make_mat("MotoFrame", (0.08, 0.09, 0.11), roughness=0.52, metallic=0.65)
    m_gold = make_mat("ForkGold", (0.85, 0.65, 0.20), roughness=0.22, metallic=0.90)
    m_cyan = make_mat("MotoCyan", (0.15, 0.94, 1.0), emission=(0.15, 0.94, 1.0), emission_strength=3.2)
    m_purple = make_mat("MotoPurple", (0.72, 0.24, 1.0), emission=(0.72, 0.24, 1.0), emission_strength=2.8)
    m_tire = make_mat("MotoTire", (0.06, 0.06, 0.07), roughness=0.86, metallic=0.05)
    m_seat = make_mat("MotoSeat", (0.12, 0.12, 0.15), roughness=0.72, metallic=0.08)

    add_torus_wheel("Wheel_Front", (0, 0.72, 0.32), 0.32, 0.082, m_tire, m_dark, m_cyan, spokes=6)
    add_torus_wheel("Wheel_Rear", (0, -0.72, 0.32), 0.32, 0.098, m_tire, m_dark, m_purple, spokes=6)

    # Gold inverted front forks & swingarm
    for sx in (-0.11, 0.11):
        add_tube(f"Fork_{sx}", (sx, 0.72, 0.32), (sx * 0.8, 0.44, 0.96), 0.024, m_gold)
        add_tube(f"Swingarm_{sx}", (sx, -0.72, 0.32), (sx, -0.18, 0.38), 0.024, m_dark)

    # Sculpted Tank, Engine Block & Tail Cowling
    add_box("EngineBlock", (0, 0.02, 0.44), (0.36, 0.56, 0.38), m_dark, bevel=0.04)
    add_sphere("FuelTank", (0, 0.18, 0.84), 0.26, m_body, scale=(0.92, 1.48, 0.78))
    add_box("FrontCowl", (0, 0.56, 0.86), (0.34, 0.32, 0.30), m_body, rot=(-0.22, 0, 0), bevel=0.04)
    add_box("Headlight", (0, 0.73, 0.86), (0.28, 0.06, 0.10), m_cyan)
    add_box("TailCowl", (0, -0.68, 0.86), (0.28, 0.54, 0.16), m_body, rot=(0.18, 0, 0), bevel=0.03)

    # Glowing Neon Trim Strips along Fairing & Tail
    for sx in (-0.21, 0.21):
        add_tube(f"NeonTank_{sx}", (sx, 0.48, 0.78), (sx, -0.02, 0.62), 0.014, m_cyan)
        add_tube(f"NeonTail_{sx}", (sx * 0.72, -0.32, 0.76), (sx * 0.55, -0.88, 0.92), 0.013, m_purple)
        add_tube(f"Footpeg_{sx}", (sx * 0.8, -0.18, 0.34), (sx * 1.4, -0.18, 0.34), 0.014, m_dark)

    # Handlebars & Digital Cluster
    add_box("DashDisplay", (0, 0.46, 0.98), (0.18, 0.05, 0.10), m_cyan)
    add_tube("BarL", (0, 0.42, 0.94), (-0.34, 0.32, 0.96), 0.016, m_dark)
    add_tube("BarR", (0, 0.42, 0.94), (0.34, 0.32, 0.96), 0.016, m_dark)

    # Rider & Pillion Seats
    add_box("RiderSeat", (0, -0.24, 0.74), (0.30, 0.40, 0.10), m_seat, bevel=0.03)
    add_box("PillionSeat", (0, -0.64, 0.84), (0.26, 0.34, 0.10), m_seat, bevel=0.03)

    ground_and_export("nc_neon_moto.glb")


# =============================================================================
# 13. NEON CITY — FUTURISTIC ELECTRIC SCOOTER (BATCH 12, SILVER/CYAN, 2 SEATS)
# =============================================================================
def build_nc_electric_scooter():
    clear_scene()
    m_silver = make_mat("ScooterSilver", (0.84, 0.88, 0.94), roughness=0.22, metallic=0.52, clearcoat=0.85)
    m_dark = make_mat("ScooterDark", (0.10, 0.12, 0.16), roughness=0.58, metallic=0.35)
    m_cyan = make_mat("ScooterCyan", (0.16, 0.94, 1.0), emission=(0.16, 0.94, 1.0), emission_strength=3.0)
    m_red = make_mat("ScooterTail", (1.0, 0.14, 0.18), emission=(1.0, 0.14, 0.18), emission_strength=2.2)
    m_tire = make_mat("ScooterTire", (0.07, 0.07, 0.08), roughness=0.86, metallic=0.05)
    m_seat = make_mat("ScooterSeat", (0.14, 0.15, 0.18), roughness=0.68, metallic=0.06)

    add_torus_wheel("Wheel_Front", (0, 0.64, 0.24), 0.24, 0.068, m_tire, m_dark, m_cyan, spokes=5)
    add_torus_wheel("Wheel_Rear", (0, -0.60, 0.24), 0.24, 0.072, m_tire, m_dark, m_cyan, spokes=5)

    # Flat Battery Floorboard & Sculpted Body Panels
    add_box("BatteryFloor", (0, 0.04, 0.26), (0.44, 0.86, 0.14), m_dark, bevel=0.02)
    add_box("FrontShield", (0, 0.56, 0.66), (0.46, 0.26, 0.72), m_silver, rot=(-0.22, 0, 0), bevel=0.05)
    add_box("RearBody", (0, -0.44, 0.56), (0.48, 0.86, 0.36), m_silver, bevel=0.06)
    add_box("Headlight", (0, 0.68, 0.62), (0.34, 0.06, 0.10), m_cyan)
    add_box("Taillight", (0, -0.88, 0.62), (0.34, 0.05, 0.08), m_red)

    # Signature Cyan Contour LED Strips
    for sx in (-0.24, 0.24):
        add_tube(f"CyanEdgeF_{sx}", (sx, 0.62, 0.92), (sx, 0.42, 0.28), 0.014, m_cyan)
        add_tube(f"CyanEdgeFloor_{sx}", (sx, 0.42, 0.28), (sx, -0.22, 0.28), 0.014, m_cyan)
        add_tube(f"CyanEdgeR_{sx}", (sx, -0.22, 0.28), (sx, -0.80, 0.58), 0.014, m_cyan)

    # Handlebars, Windscreen & Digital Display
    add_tube("Stem", (0, 0.48, 0.92), (0, 0.42, 1.04), 0.022, m_dark)
    add_box("DigitalDisplay", (0, 0.44, 1.04), (0.18, 0.05, 0.10), m_cyan)
    add_tube("BarL", (0, 0.42, 1.02), (-0.30, 0.34, 1.02), 0.016, m_dark)
    add_tube("BarR", (0, 0.42, 1.02), (0.30, 0.34, 1.02), 0.016, m_dark)

    # 2-Person Sculpted Seat
    add_box("Seat", (0, -0.36, 0.76), (0.34, 0.72, 0.14), m_seat, bevel=0.05)

    ground_and_export("nc_electric_scooter.glb")


if __name__ == "__main__":
    build_hm_compact_hatchback()
    build_pi_beach_bicycle()
    build_pi_tandem_bicycle()
    build_pi_beach_buggy()
    build_pi_horse()
    build_pi_horse_carriage()
    build_pi_jetski()
    build_pi_speedboat()
    build_pi_luxury_yacht()
    build_nc_sports_car()
    build_nc_family_car()
    build_nc_neon_moto()
    build_nc_electric_scooter()
    print("ALL 13 GROUP 3 VEHICLE GLBs BUILT SUCCESSFULLY!")
