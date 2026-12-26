"""
Builds sleek, realistic 3D hero vehicles (.glb) for SISHNA-WORLD: Sishna's Mansion:
1. personal_yacht.glb — Sleek luxury motor yacht moored at the private harbour dock
   (Catmull-Clark sculpted flared V-hull, swept curved cabin superstructure, sloped
    panoramic tinted windshield, teak planked decks, curved stainless bow railings,
    sculpted radar arch, flybridge helm & lounge, hull portholes, nav & deck lights).
2. luxury_sedan.glb — Sculpted metallic luxury grand-tourer sedan for the Grand Entrance
   driveway (Catmull-Clark lofted body, clearcoat obsidian-sapphire paint, tinted glass
   greenhouse with visible tan leather interior & steering wheel, chrome grille, LED
   headlights & taillight bar, side mirrors, dual exhausts, and 4 articulated multi-spoke
   wheels parented to Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR pivots).

Run with:
  blender --background --python scripts/build_mansion_assets.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/workspace/assets/models/sishnas_mansion"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(
    name,
    base_color,
    metallic=0.1,
    roughness=0.35,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    clearcoat=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if clearcoat > 0.0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


def add_uv_box_projection(obj, scale=0.5):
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
                uv_layer[loop_idx].uv = (v.x * scale + 0.5, v.y * scale + 0.5)
            elif ax >= ay and ax >= az:
                uv_layer[loop_idx].uv = (v.y * scale + 0.5, v.z * scale + 0.5)
            else:
                uv_layer[loop_idx].uv = (v.x * scale + 0.5, v.z * scale + 0.5)


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def apply_subsurf(obj, levels=1):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Subsurf")
    obj.select_set(False)


def apply_bevel(obj, width=0.04, segments=2):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier="Bevel")
    obj.select_set(False)


def loft_profiles(name, rings_pts, mat, subsurf_levels=1, smooth=True):
    bm = bmesh.new()
    rings = []
    for pts in rings_pts:
        rings.append([bm.verts.new(Vector(p)) for p in pts])
    n = len(rings[0])
    for r in range(len(rings) - 1):
        r0, r1 = rings[r], rings[r + 1]
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"{name}Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if subsurf_levels > 0:
        apply_subsurf(obj, subsurf_levels)
    if smooth:
        set_smooth(obj)
    add_uv_box_projection(obj)
    return obj


def add_beveled_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    if bevel > 0.0:
        apply_bevel(obj, width=bevel, segments=2)
    set_smooth(obj)
    add_uv_box_projection(obj)
    return obj


def add_cyl(name, loc, radius, depth, mat, verts=16, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    add_uv_box_projection(obj)
    return obj


def add_tube_path(name, points, radius, mat, segments=10):
    curve_data = bpy.data.curves.new(name=f"{name}Curve", type="CURVE")
    curve_data.dimensions = "3D"
    curve_data.bevel_depth = radius
    curve_data.bevel_resolution = 4
    spline = curve_data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for i, pt in enumerate(points):
        spline.points[i].co = (pt[0], pt[1], pt[2], 1.0)
    curve_obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(curve_obj)
    bpy.context.view_layer.objects.active = curve_obj
    curve_obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.active_object
    mesh_obj.data.materials.append(mat)
    set_smooth(mesh_obj)
    add_uv_box_projection(mesh_obj)
    mesh_obj.select_set(False)
    return mesh_obj


def ground_and_export(filepath):
    bpy.context.view_layer.update()
    all_objs = list(bpy.data.objects)
    min_z = 1e9
    for o in all_objs:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        for v in o.data.vertices:
            wz = (mw @ v.co).z
            if wz < min_z:
                min_z = wz
    if min_z < 1e8 and abs(min_z) > 1e-4:
        for o in all_objs:
            if o.parent is None:
                o.location.z -= min_z
    bpy.context.view_layer.update()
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
# 1. SLEEK LUXURY MOTOR YACHT (Forward = +Y in Blender -> -Z in GLTF, rotated by loader)
# =============================================================================
def build_personal_yacht():
    clear_scene()

    mat_white = make_mat("YachtPearlWhite", (0.95, 0.96, 0.98), metallic=0.14, roughness=0.14, clearcoat=1.0)
    mat_navy = make_mat("YachtNavyBoot", (0.06, 0.13, 0.27), metallic=0.28, roughness=0.20, clearcoat=0.8)
    mat_gold = make_mat("YachtGoldTrim", (0.86, 0.68, 0.30), metallic=0.88, roughness=0.20)
    mat_teak = make_mat("YachtTeakDeck", (0.52, 0.32, 0.16), metallic=0.02, roughness=0.55)
    mat_teak_dark = make_mat("YachtTeakPlank", (0.36, 0.21, 0.10), metallic=0.02, roughness=0.60)
    mat_glass = make_mat("YachtTintedGlass", (0.04, 0.09, 0.15), metallic=0.55, roughness=0.05, clearcoat=1.0)
    mat_chrome = make_mat("YachtChrome", (0.88, 0.91, 0.95), metallic=0.96, roughness=0.10)
    mat_cushion = make_mat("YachtCreamLeather", (0.94, 0.90, 0.82), metallic=0.0, roughness=0.62)
    mat_pillow = make_mat("YachtNavyPillow", (0.14, 0.25, 0.45), metallic=0.0, roughness=0.72)
    mat_warm = make_mat("YachtWarmLight", (1.0, 0.90, 0.65), metallic=0.0, roughness=0.18, emission=(1.0, 0.80, 0.42), emission_strength=3.6)
    mat_port = make_mat("NavRed", (0.98, 0.10, 0.10), emission=(1.0, 0.08, 0.08), emission_strength=4.0)
    mat_stbd = make_mat("NavGreen", (0.10, 0.98, 0.32), emission=(0.08, 1.0, 0.32), emission_strength=4.0)
    mat_mast = make_mat("NavWhite", (0.96, 0.98, 1.0), emission=(0.95, 0.97, 1.0), emission_strength=3.8)
    mat_under = make_mat("UnderwaterLED", (0.16, 0.88, 1.0), emission=(0.14, 0.86, 1.0), emission_strength=3.0)

    # 1. Sculpted Flared V-Hull (stern at -5.4, sharp bow at +6.4)
    hull_stations = [
        # (y, half_beam_gunwale, half_beam_chine, gunwale_z, chine_z, keel_z)
        (-5.40, 1.66, 1.38, 1.24, 0.56, 0.20),
        (-4.20, 1.78, 1.48, 1.30, 0.52, 0.10),
        (-2.20, 1.88, 1.54, 1.38, 0.48, 0.05),
        (0.20,  1.86, 1.48, 1.48, 0.50, 0.05),
        (2.40,  1.62, 1.18, 1.60, 0.58, 0.12),
        (4.20,  1.10, 0.68, 1.72, 0.74, 0.28),
        (5.55,  0.44, 0.20, 1.82, 0.98, 0.58),
        (6.35,  0.04, 0.02, 1.88, 1.28, 0.96),
    ]
    hull_rings = []
    for y, hbg, hbc, gz, cz, kz in hull_stations:
        hull_rings.append([
            (0.0, y, kz),
            (hbc * 0.55, y, (kz + cz) * 0.48),
            (hbc, y, cz),
            (hbg, y, gz),
            (hbg * 0.88, y, gz + 0.04),
            (0.0, y, gz + 0.06),
            (-hbg * 0.88, y, gz + 0.04),
            (-hbg, y, gz),
            (-hbc, y, cz),
            (-hbc * 0.55, y, (kz + cz) * 0.48),
        ])
    loft_profiles("YachtHull", hull_rings, mat_white, subsurf_levels=1, smooth=True)

    # Curved Navy Boot Stripe + Gold Sheer Accent along both hull sides
    for side in (-1, 1):
        boot_pts = [
            (side * 1.48, -5.0, 0.68),
            (side * 1.68, -2.2, 0.66),
            (side * 1.66, 0.4, 0.68),
            (side * 1.36, 2.6, 0.78),
            (side * 0.78, 4.4, 0.95),
            (side * 0.16, 5.8, 1.22),
        ]
        add_tube_path(f"NavyBootStripe_{side}", boot_pts, 0.075, mat_navy)

        sheer_pts = [
            (side * 1.66, -5.2, 1.24),
            (side * 1.88, -2.0, 1.38),
            (side * 1.86, 0.4, 1.48),
            (side * 1.60, 2.5, 1.60),
            (side * 1.06, 4.3, 1.72),
            (side * 0.14, 6.1, 1.86),
        ]
        add_tube_path(f"ChromeRubRail_{side}", sheer_pts, 0.032, mat_chrome)

        # Hull side porthole windows (3 oval tinted glass portholes with chrome frames)
        for idx, (py, pz, px) in enumerate([(-1.2, 1.05, 1.78), (0.6, 1.12, 1.74), (2.2, 1.20, 1.54)]):
            add_cyl(
                f"PortholeFrame_{side}_{idx}",
                (side * px, py, pz),
                0.20,
                0.08,
                mat_chrome,
                verts=16,
                rot=(0, math.pi / 2, 0),
            )
            add_cyl(
                f"PortholeGlass_{side}_{idx}",
                (side * (px + 0.02), py, pz),
                0.15,
                0.08,
                mat_glass,
                verts=16,
                rot=(0, math.pi / 2, 0),
            )

    # Hydraulic Teak Swim Platform at Stern + Chrome Boarding Ladder
    add_beveled_box("SwimPlatform", (0.0, -5.85, 0.56), (3.15, 1.15, 0.16), mat_teak, bevel=0.04)
    add_beveled_box("TransomStepsL", (-1.15, -5.15, 0.92), (0.55, 0.52, 0.56), mat_teak, bevel=0.03)
    add_beveled_box("TransomStepsR", (1.15, -5.15, 0.92), (0.55, 0.52, 0.56), mat_teak, bevel=0.03)
    # Subtle cyan underwater transom LED bar
    add_beveled_box("UnderwaterGlow", (0.0, -5.42, 0.34), (2.2, 0.06, 0.07), mat_under, bevel=0.01)

    # Teak Planked Decks (Aft Cockpit & Swept Foredeck)
    add_beveled_box("TeakDeckAft", (0.0, -3.55, 1.33), (3.18, 3.3, 0.08), mat_teak, bevel=0.02)
    add_beveled_box("TeakDeckFore", (0.0, 3.05, 1.58), (2.35, 3.6, 0.08), mat_teak, rot=(0.06, 0, 0), bevel=0.02)
    # Teak plank seam strips for crisp wood texture
    for sx in (-1.1, -0.55, 0.0, 0.55, 1.1):
        add_beveled_box(f"TeakSeamAft_{sx}", (sx, -3.55, 1.375), (0.03, 3.2, 0.015), mat_teak_dark, bevel=0.0)

    # Foredeck Sculpted Sunpad Lounger with Bolster Pillows
    add_beveled_box("ForeSunpad", (0.0, 2.85, 1.72), (1.72, 2.15, 0.18), mat_cushion, rot=(0.06, 0, 0), bevel=0.06)
    add_beveled_box("ForeHeadrest", (0.0, 1.88, 1.82), (1.68, 0.36, 0.20), mat_cushion, rot=(0.35, 0, 0), bevel=0.06)
    for px in (-0.42, 0.42):
        add_beveled_box(f"ForePillow_{px}", (px, 2.08, 1.90), (0.48, 0.30, 0.14), mat_pillow, rot=(0.25, 0, 0), bevel=0.04)

    # 2. Sculpted Aerodynamic Cabin Superstructure (Lofted & Smooth — NOT a box!)
    cabin_stations = [
        # (y, bot_w, top_w, bot_z, top_z)
        (-2.55, 1.46, 1.24, 1.34, 2.68),
        (-1.60, 1.50, 1.28, 1.36, 2.74),
        (-0.20, 1.48, 1.24, 1.40, 2.76),
        (1.05,  1.38, 1.10, 1.44, 2.66),
        (1.95,  1.16, 0.88, 1.50, 2.16),
        (2.45,  0.94, 0.70, 1.54, 1.76),
    ]
    cabin_rings = []
    for y, bw, tw, bz, tz in cabin_stations:
        mid_z = bz + (tz - bz) * 0.45
        cabin_rings.append([
            (0.0, y, bz),
            (bw, y, bz),
            (bw * 0.98, y, mid_z),
            (tw, y, tz),
            (0.0, y, tz + 0.05),
            (-tw, y, tz),
            (-bw * 0.98, y, mid_z),
            (-bw, y, bz),
        ])
    loft_profiles("CabinSuperstructure", cabin_rings, mat_white, subsurf_levels=1, smooth=True)

    # Wrap-Around Panoramic Tinted Glass Band (Curved Lofted Shell seated cleanly around cabin)
    glass_stations = [
        (-2.25, 1.48, 1.33, 1.72, 2.48),
        (-0.40, 1.52, 1.35, 1.75, 2.52),
        (0.95,  1.41, 1.20, 1.76, 2.46),
        (1.88,  1.18, 0.96, 1.70, 2.16),
        (2.22,  0.98, 0.80, 1.66, 1.92),
    ]
    glass_rings = []
    for y, bw, tw, bz, tz in glass_stations:
        glass_rings.append([
            (0.0, y, bz),
            (bw, y, bz),
            (tw, y, tz),
            (0.0, y, tz + 0.03),
            (-tw, y, tz),
            (-bw, y, bz),
        ])
    loft_profiles("CabinPanoramicGlass", glass_rings, mat_glass, subsurf_levels=1, smooth=True)

    # Subtle Warm Interior Salon Glow visible through aft sliding door
    add_beveled_box("AftSalonDoor", (0.0, -2.54, 1.96), (1.72, 0.08, 1.12), mat_glass, bevel=0.02)
    add_beveled_box("InteriorWarmAccent", (0.0, -2.42, 2.02), (1.42, 0.10, 0.72), mat_warm, bevel=0.02)

    # Sculpted Overhanging Flybridge Roof / Hardtop Canopy
    roof_stations = [
        (-3.25, 1.38, 2.74, 2.86),
        (-1.80, 1.42, 2.76, 2.90),
        (-0.10, 1.36, 2.78, 2.92),
        (1.05,  1.22, 2.74, 2.86),
    ]
    roof_rings = []
    for y, hw, bz, tz in roof_stations:
        roof_rings.append([
            (0.0, y, bz),
            (hw, y, bz),
            (hw * 0.92, y, tz),
            (0.0, y, tz + 0.04),
            (-hw * 0.92, y, tz),
            (-hw, y, bz),
        ])
    loft_profiles("FlybridgeDeck", roof_rings, mat_white, subsurf_levels=1, smooth=True)

    # Flybridge Helm Console, Swept Windscreen, Captain Bench & Sun Lounger
    add_beveled_box("FlyHelmConsole", (0.0, 0.42, 3.16), (1.58, 0.76, 0.56), mat_white, bevel=0.08)
    add_beveled_box("FlyWindscreen", (0.0, 0.82, 3.52), (1.68, 0.10, 0.42), mat_glass, rot=(0.52, 0, 0), bevel=0.03)
    add_beveled_box("FlyCaptainSeat", (0.0, -0.35, 3.12), (1.44, 0.68, 0.34), mat_cushion, bevel=0.07)
    add_beveled_box("FlyCaptainBack", (0.0, -0.66, 3.46), (1.44, 0.20, 0.44), mat_cushion, rot=(-0.15, 0, 0), bevel=0.06)
    # Steering wheel on helm
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.18, minor_radius=0.024, major_segments=18, minor_segments=8,
        location=(0.32, 0.05, 3.36), rotation=(math.radians(65), 0, 0)
    )
    sw = bpy.context.active_object
    sw.name = "HelmWheel"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    sw.data.materials.append(mat_chrome)
    set_smooth(sw)
    add_uv_box_projection(sw)

    # Swept Sculpted Curved Radar Arch (curved tube arch + radome + masthead light)
    arch_pts = [
        (-1.28, -1.70, 2.86),
        (-1.32, -2.05, 3.48),
        (-1.02, -2.30, 4.02),
        (0.0,   -2.36, 4.18),
        (1.02,  -2.30, 4.02),
        (1.32,  -2.05, 3.48),
        (1.28,  -1.70, 2.86),
    ]
    add_tube_path("SweptRadarArch", arch_pts, 0.14, mat_white)

    # Satellite Radome & Masthead Light
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=10, radius=0.30, location=(0.0, -2.36, 4.46))
    dome = bpy.context.active_object
    dome.name = "SatDome"
    dome.scale = (1.0, 1.0, 0.72)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    dome.data.materials.append(mat_white)
    set_smooth(dome)
    add_uv_box_projection(dome)

    add_cyl("MastPost", (0.0, -2.36, 4.86), 0.025, 0.56, mat_chrome, verts=10)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.065, location=(0.0, -2.36, 5.16))
    mlight = bpy.context.active_object
    mlight.name = "MastheadLight"
    mlight.data.materials.append(mat_mast)
    set_smooth(mlight)
    add_uv_box_projection(mlight)

    # Aft Cockpit U-Shaped Lounge Sofa & Teak Table
    add_beveled_box("AftSofaBase", (0.0, -4.65, 1.62), (2.55, 0.78, 0.42), mat_cushion, bevel=0.08)
    add_beveled_box("AftSofaBack", (0.0, -4.98, 1.98), (2.55, 0.22, 0.44), mat_cushion, bevel=0.07)
    for sx in (-1.15, 1.15):
        add_beveled_box(f"AftSofaWing_{sx}", (sx, -4.05, 1.62), (0.58, 1.25, 0.42), mat_cushion, bevel=0.07)
    add_beveled_box("AftTableTop", (0.0, -3.72, 1.72), (1.18, 0.74, 0.07), mat_teak, bevel=0.025)
    add_cyl("AftTablePedestal", (0.0, -3.72, 1.52), 0.075, 0.36, mat_chrome, verts=12)

    # Curved Stainless Steel Bow Railings & Vertical Stanchions
    for side in (-1, 1):
        rail_pts = [
            (side * 0.08, 6.18, 2.26),
            (side * 0.46, 5.30, 2.22),
            (side * 1.02, 4.10, 2.16),
            (side * 1.48, 2.55, 2.08),
            (side * 1.72, 0.65, 2.00),
            (side * 1.74, -1.20, 1.94),
        ]
        add_tube_path(f"BowTopRail_{side}", rail_pts, 0.024, mat_chrome)
        mid_pts = [(p[0], p[1], p[2] - 0.19) for p in rail_pts]
        add_tube_path(f"BowMidRail_{side}", mid_pts, 0.015, mat_chrome)
        for idx, pt in enumerate(rail_pts[1:]):
            add_cyl(f"Stanchion_{side}_{idx}", (pt[0], pt[1], pt[2] - 0.22), 0.018, 0.44, mat_chrome, verts=8)
        # Chrome mooring cleats
        for cy in (-4.8, 4.6):
            add_beveled_box(f"Cleat_{side}_{cy}", (side * (1.58 if cy < 0 else 0.72), cy, 1.38 if cy < 0 else 1.76), (0.08, 0.26, 0.06), mat_chrome, bevel=0.015)

    # Port (Red) & Starboard (Green) Navigation Lights + Warm Cockpit Courtesy Lights
    add_beveled_box("NavLightPort", (-1.36, 0.95, 2.86), (0.12, 0.20, 0.10), mat_port, bevel=0.02)
    add_beveled_box("NavLightStbd", (1.36, 0.95, 2.86), (0.12, 0.20, 0.10), mat_stbd, bevel=0.02)
    for lx in (-1.22, 1.22):
        add_cyl(f"CockpitSpot_{lx}", (lx, -2.95, 2.72), 0.08, 0.04, mat_warm, verts=12)
        add_beveled_box(f"DeckAccent_{lx}", (lx * 1.24, -3.55, 1.44), (0.04, 1.6, 0.04), mat_warm, bevel=0.01)

    ground_and_export(os.path.join(OUT_DIR, "personal_yacht.glb"))


# =============================================================================
# 2. REALISTIC SCULPTED LUXURY GRAND-TOURER SEDAN
#    Forward = +Y in Blender -> rotated by loader so +Z is forward in Three.js!
#    Articulated wheel pivots: Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR
# =============================================================================
def build_luxury_sedan():
    clear_scene()

    mat_paint = make_mat("CarPaint", (0.06, 0.09, 0.16), metallic=0.86, roughness=0.14, clearcoat=1.0)
    mat_trim = make_mat("CarDarkTrim", (0.06, 0.065, 0.08), metallic=0.35, roughness=0.42)
    mat_chrome = make_mat("CarChrome", (0.88, 0.90, 0.94), metallic=0.96, roughness=0.10)
    mat_glass = make_mat("CarGlass", (0.04, 0.08, 0.13), metallic=0.35, roughness=0.05, alpha=0.72, clearcoat=1.0)
    mat_leather = make_mat("CarTanLeather", (0.58, 0.36, 0.20), metallic=0.0, roughness=0.58)
    mat_dash = make_mat("CarDashboard", (0.10, 0.10, 0.12), metallic=0.08, roughness=0.55)
    mat_tire = make_mat("CarTire", (0.045, 0.048, 0.055), metallic=0.04, roughness=0.86)
    mat_alloy = make_mat("CarAlloy", (0.82, 0.85, 0.90), metallic=0.94, roughness=0.15)
    mat_caliper = make_mat("CarCaliper", (0.86, 0.64, 0.20), metallic=0.72, roughness=0.25)
    mat_head = make_mat("CarHeadlight", (0.98, 0.97, 0.92), roughness=0.08, emission=(1.0, 0.96, 0.86), emission_strength=5.0)
    mat_drl = make_mat("CarDRL", (0.92, 0.98, 1.0), roughness=0.08, emission=(0.88, 0.96, 1.0), emission_strength=4.2)
    mat_tail = make_mat("CarTaillight", (0.98, 0.08, 0.10), roughness=0.08, emission=(1.0, 0.08, 0.10), emission_strength=4.5)

    # 1. Sculpted Lofted Executive Luxury Sedan Body (rear at -2.42, front at +2.48)
    # (y, half_width, bottom_z, fender_z, belt_z, roof_z, roof_half_w)
    body_profiles = [
        (-2.42, 0.82, 0.28, 0.56, 0.86, 0.88, 0.68),
        (-2.12, 0.94, 0.24, 0.64, 0.96, 1.00, 0.78),
        (-1.55, 0.98, 0.22, 0.68, 0.98, 1.12, 0.74),
        (-0.92, 0.97, 0.22, 0.66, 0.96, 1.40, 0.62),
        (-0.15, 0.97, 0.22, 0.65, 0.94, 1.45, 0.60),
        (0.55,  0.98, 0.22, 0.66, 0.92, 1.38, 0.60),
        (1.12,  0.99, 0.22, 0.68, 0.90, 0.98, 0.78),
        (1.78,  0.96, 0.23, 0.64, 0.84, 0.90, 0.76),
        (2.26,  0.88, 0.24, 0.54, 0.72, 0.76, 0.66),
        (2.48,  0.74, 0.26, 0.44, 0.58, 0.60, 0.52),
    ]
    body_rings = []
    for y, hw, bz, fz, belt_z, rz, rhw in body_profiles:
        body_rings.append([
            (0.0, y, bz),
            (hw * 0.78, y, bz + 0.02),
            (hw, y, fz),
            (hw * 0.96, y, belt_z),
            (rhw, y, rz),
            (0.0, y, rz + 0.03),
            (-rhw, y, rz),
            (-hw * 0.96, y, belt_z),
            (-hw, y, fz),
            (-hw * 0.78, y, bz + 0.02),
        ])
    loft_profiles("SedanBody", body_rings, mat_paint, subsurf_levels=1, smooth=True)

    # 2. Tinted Glass Greenhouse Shell (Windshield, Side Windows, Rear Glass)
    glass_profiles = [
        (-1.42, 0.78, 0.64, 0.96, 1.18),
        (-0.92, 0.86, 0.64, 0.96, 1.39),
        (-0.12, 0.88, 0.63, 0.95, 1.44),
        (0.54,  0.86, 0.62, 0.93, 1.38),
        (1.06,  0.80, 0.68, 0.91, 1.02),
    ]
    glass_rings = []
    for y, bw, tw, bz, tz in glass_profiles:
        glass_rings.append([
            (0.0, y, bz),
            (bw, y, bz),
            (tw, y, tz),
            (0.0, y, tz + 0.02),
            (-tw, y, tz),
            (-bw, y, bz),
        ])
    loft_profiles("SedanGreenhouse", glass_rings, mat_glass, subsurf_levels=1, smooth=True)

    # 3. Visible Luxury Tan Leather Interior (Dashboard, Front & Rear Seats, Steering Wheel)
    add_beveled_box("Dashboard", (0.0, 0.68, 0.88), (1.42, 0.44, 0.24), mat_dash, bevel=0.04)
    for sx in (-0.38, 0.38):
        add_beveled_box(f"FrontSeatBase_{sx}", (sx, 0.05, 0.56), (0.50, 0.52, 0.18), mat_leather, bevel=0.05)
        add_beveled_box(f"FrontSeatBack_{sx}", (sx, -0.18, 0.88), (0.48, 0.16, 0.54), mat_leather, rot=(-0.18, 0, 0), bevel=0.05)
        add_beveled_box(f"Headrest_{sx}", (sx, -0.25, 1.20), (0.24, 0.12, 0.16), mat_leather, bevel=0.04)
    add_beveled_box("RearBenchBase", (0.0, -0.78, 0.58), (1.36, 0.52, 0.20), mat_leather, bevel=0.05)
    add_beveled_box("RearBenchBack", (0.0, -1.04, 0.88), (1.34, 0.18, 0.50), mat_leather, rot=(-0.20, 0, 0), bevel=0.05)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.16, minor_radius=0.022, major_segments=18, minor_segments=8,
        location=(0.38, 0.44, 0.96), rotation=(math.radians(70), 0, 0)
    )
    steer = bpy.context.active_object
    steer.name = "SteeringWheel"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    steer.data.materials.append(mat_dash)
    set_smooth(steer)
    add_uv_box_projection(steer)

    # 4. Chrome Front Grille, Vertical Slats, Lower Lip, Side Mirrors, Door Handles & Exhausts
    add_beveled_box("GrilleFrame", (0.0, 2.46, 0.54), (0.96, 0.08, 0.30), mat_chrome, bevel=0.025)
    add_beveled_box("GrilleBacking", (0.0, 2.44, 0.54), (0.88, 0.06, 0.24), mat_trim, bevel=0.01)
    for gx in (-0.34, -0.20, -0.07, 0.07, 0.20, 0.34):
        add_beveled_box(f"GrilleSlat_{gx}", (gx, 2.48, 0.54), (0.025, 0.05, 0.24), mat_chrome, bevel=0.005)
    add_beveled_box("FrontLip", (0.0, 2.38, 0.26), (1.68, 0.22, 0.06), mat_trim, bevel=0.02)
    add_beveled_box("RearDiffuser", (0.0, -2.38, 0.28), (1.64, 0.24, 0.14), mat_trim, bevel=0.02)
    add_beveled_box("LicensePlate", (0.0, -2.43, 0.58), (0.48, 0.04, 0.14), mat_chrome, bevel=0.01)

    for sx in (-1, 1):
        # Sleek LED Headlights + Signature DRL brow
        add_beveled_box(f"Headlight_{sx}", (sx * 0.66, 2.32, 0.66), (0.36, 0.18, 0.12), mat_head, rot=(0.08, 0, sx * -0.24), bevel=0.03)
        add_beveled_box(f"DRL_{sx}", (sx * 0.68, 2.34, 0.72), (0.38, 0.12, 0.035), mat_drl, rot=(0.08, 0, sx * -0.24), bevel=0.01)
        # Side Mirrors
        add_beveled_box(f"MirrorArm_{sx}", (sx * 0.92, 0.72, 0.96), (0.14, 0.08, 0.06), mat_trim, bevel=0.015)
        add_beveled_box(f"MirrorCap_{sx}", (sx * 1.04, 0.70, 0.98), (0.20, 0.14, 0.10), mat_paint, rot=(0, 0, sx * -0.14), bevel=0.035)
        # Chrome Beltline Accent & Flush Door Handles
        add_beveled_box(f"ChromeTrim_{sx}", (sx * 0.94, -0.15, 0.94), (0.03, 2.25, 0.035), mat_chrome, bevel=0.01)
        add_beveled_box(f"HandleF_{sx}", (sx * 0.97, 0.12, 0.84), (0.04, 0.20, 0.04), mat_chrome, bevel=0.01)
        add_beveled_box(f"HandleR_{sx}", (sx * 0.97, -0.78, 0.85), (0.04, 0.20, 0.04), mat_chrome, bevel=0.01)
        # Side Skirt Chrome Sill
        add_beveled_box(f"SideSkirt_{sx}", (sx * 0.95, 0.0, 0.24), (0.08, 2.45, 0.08), mat_trim, bevel=0.02)
        # Dual Chrome Exhaust Tips
        add_cyl(f"Exhaust_{sx}", (sx * 0.56, -2.42, 0.28), 0.065, 0.18, mat_chrome, verts=14, rot=(math.pi / 2, 0, 0))

    # Full-Width Ruby LED Taillight Bar
    add_beveled_box("TaillightBar", (0.0, -2.40, 0.78), (1.66, 0.08, 0.10), mat_tail, bevel=0.025)

    # 5. Four Articulated Multi-Spoke Wheels (Exact hub-centered Empty pivots for steering & spinning!)
    wheel_specs = [
        ("Wheel_FL", -0.94,  1.46, 0.36, 0.27),
        ("Wheel_FR",  0.94,  1.46, 0.36, 0.27),
        ("Wheel_RL", -0.95, -1.44, 0.36, 0.28),
        ("Wheel_RR",  0.95, -1.44, 0.36, 0.28),
    ]
    for wname, wx, wy, wr, ww in wheel_specs:
        pivot = bpy.data.objects.new(wname, None)
        pivot.location = (wx, wy, wr)
        bpy.context.collection.objects.link(pivot)

        # Tire cylinder with beveled sidewall
        tyre = add_cyl(f"{wname}_Tyre", (0, 0, 0), wr, ww, mat_tire, verts=28, rot=(0, math.pi / 2, 0))
        apply_bevel(tyre, width=0.045, segments=2)
        tyre.parent = pivot

        # Inner rim barrel
        rim = add_cyl(f"{wname}_Rim", (0, 0, 0), wr * 0.70, ww + 0.015, mat_alloy, verts=24, rot=(0, math.pi / 2, 0))
        rim.parent = pivot

        # 5 Sculpted Alloy Spokes on outer face
        out_x = math.copysign(ww * 0.46, wx)
        for sp in range(5):
            ang = (sp / 5.0) * math.pi * 2.0
            sy = math.cos(ang) * (wr * 0.35)
            sz = math.sin(ang) * (wr * 0.35)
            spoke = add_beveled_box(
                f"{wname}_Spoke_{sp}",
                (out_x, sy, sz),
                (0.035, wr * 0.56, 0.055),
                mat_alloy,
                rot=(ang, 0, 0),
                bevel=0.008,
            )
            spoke.parent = pivot

        # Center cap
        cap = add_cyl(f"{wname}_Cap", (math.copysign(ww * 0.50, wx), 0, 0), 0.07, 0.03, mat_chrome, verts=14, rot=(0, math.pi / 2, 0))
        cap.parent = pivot

        # Gold brake caliper
        cal = add_beveled_box(f"{wname}_Caliper", (math.copysign(ww * 0.16, wx), 0.12, 0.05), (0.09, 0.14, 0.18), mat_caliper, bevel=0.015)
        cal.parent = pivot

    ground_and_export(os.path.join(OUT_DIR, "luxury_sedan.glb"))


if __name__ == "__main__":
    build_personal_yacht()
    build_luxury_sedan()
    print("ALL MANSION HERO GLBs BUILT SUCCESSFULLY.")
