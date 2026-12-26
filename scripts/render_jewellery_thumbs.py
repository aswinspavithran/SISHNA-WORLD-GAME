"""
Render studio-lit 3D thumbnails for all 48 Jewellery items (jewellery_pack.glb)
and 14 Hair Accessories (hair_accessories.glb) into a single 8x8 sprite atlas:
  assets/ui/jewellery_thumbs_atlas.png (1280x1280, 160x160 per tile)

Every thumbnail is rendered from the actual 3D GLB mesh with studio jewellery-box
lighting so players can immediately recognize every earring, necklace, bangle,
ring, anklet, waist belt, armlet, and hair ornament before clicking it.
"""
import bpy
import math
import os
import json
from mathutils import Vector, Euler
from PIL import Image, ImageDraw, ImageFilter

JEWELLERY_GLB = "/workspace/assets/models/jewellery_pack.glb"
HAIR_ACC_GLB = "/workspace/assets/models/hair/hair_accessories.glb"
TMP_DIR = "/tmp/jewel_thumbs"
OUT_ATLAS = "/workspace/assets/ui/jewellery_thumbs_atlas.png"
OUT_MANIFEST = "/workspace/src/jewelleryThumbMap.ts"

os.makedirs(TMP_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUT_ATLAS), exist_ok=True)

TILE_SIZE = 160
COLS = 8
ROWS = 8

# Ordered list of all 62 items (48 jewellery + 14 hair accessories)
ITEMS = [
    # Necklaces (16)
    ("neck_kasavu_gold", "necklace"),
    ("neck_palakka_mala", "necklace"),
    ("neck_manga_mala", "necklace"),
    ("neck_mullamottu_mala", "necklace"),
    ("neck_kasu_mala", "necklace"),
    ("neck_nagapadam", "necklace"),
    ("neck_lakshmi_temple", "necklace"),
    ("neck_bridal_layered", "necklace"),
    ("neck_delicate_chain", "necklace"),
    ("neck_simple_pendant", "necklace"),
    ("neck_heart_pendant", "necklace"),
    ("neck_pearl_strand", "necklace"),
    ("neck_diamond_tennis", "necklace"),
    ("neck_velvet_choker", "necklace"),
    ("neck_minimalist_layered", "necklace"),
    ("neck_gemstone_pendant", "necklace"),
    # Earrings (16)
    ("ear_gold_jhumka", "earrings"),
    ("ear_temple_jhumka", "earrings"),
    ("ear_kerala_gold", "earrings"),
    ("ear_chandbali", "earrings_side"),
    ("ear_bridal_jhumka", "earrings"),
    ("ear_floral_gold", "earrings_side"),
    ("ear_antique_hanging", "earrings"),
    ("ear_pearl_jhumka", "earrings"),
    ("ear_gold_studs", "earrings"),
    ("ear_diamond_studs", "earrings_side"),
    ("ear_pearl_studs", "earrings"),
    ("ear_small_hoops", "earrings_side"),
    ("ear_large_hoops", "earrings_side"),
    ("ear_crystal_drops", "earrings"),
    ("ear_minimalist_bar", "earrings"),
    ("ear_gold_cuff", "earrings"),
    # Wrist / Bangles / Watches (6)
    ("wrist_gold_bangles", "wrist"),
    ("wrist_bridal_bangles", "wrist"),
    ("wrist_pearl_bracelet", "wrist"),
    ("wrist_minimal_cuff", "wrist"),
    ("wrist_silver_bracelet", "wrist"),
    ("wrist_luxury_watch", "watch"),
    # Rings (4)
    ("ring_diamond_solitaire", "ring"),
    ("ring_temple_gold", "ring"),
    ("ring_pearl_ruby", "ring"),
    ("ring_minimal_band", "ring"),
    # Anklets (3)
    ("anklet_gold_payal", "anklet"),
    ("anklet_silver_ghungroo", "anklet"),
    ("anklet_pearl_chain", "anklet"),
    # Waist & Armlet (3)
    ("waist_oddiyanam", "waist"),
    ("waist_delicate_chain", "waist"),
    ("armlet_gold_vanki", "armlet"),
    # Hair Accessories (14)
    ("acc_mullappoo_bun", "hair_back"),
    ("acc_gajra_garland", "hair_back"),
    ("acc_mullappoo_braid", "hair_braid"),
    ("acc_mullappoo_ears", "earrings"),
    ("acc_red_roses", "hair_back"),
    ("acc_gold_rakodi", "hair_back"),
    ("acc_jadai_billai", "hair_braid"),
    ("acc_gold_hair_chains", "hair_back"),
    ("acc_netti_chutti", "hair_front"),
    ("acc_maang_tikka", "hair_front"),
    ("acc_decorative_pins", "hair_top"),
    ("acc_decorative_hairpins", "hair_top"),
    ("acc_crystal_hair_clip", "hair_top"),
    ("acc_floral_hair_pins", "earrings"),
]


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 18
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.05
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 2
    scene.cycles.use_denoising = False

    scene.render.resolution_x = TILE_SIZE
    scene.render.resolution_y = TILE_SIZE
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = -0.15

    # Studio bright reflection environment so metallic gold/silver/gems sparkle vividly
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.28, 0.22, 0.36, 1.0)
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = (0.98, 0.90, 0.78, 1.0)
    e2 = ramp.color_ramp.elements.new(0.85)
    e2.color = (1.0, 0.98, 0.92, 1.0)
    bg.inputs["Strength"].default_value = 1.65
    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # Camera
    cam_data = bpy.data.cameras.new("ThumbCam")
    cam_data.lens = 68
    cam_obj = bpy.data.objects.new("ThumbCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # 3-Point Jewellery Studio Lights
    def add_area(name, loc, rot_deg, energy, size, color):
        ld = bpy.data.lights.new(name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
        scene.collection.objects.link(lo)
        return lo

    add_area("KeyWarm", (2.2, -2.8, 2.4), (55, 0, 38), 160, 2.2, (1.0, 0.94, 0.84))
    add_area("FillCool", (-2.6, -2.0, 1.4), (68, 0, -52), 85, 2.6, (0.86, 0.92, 1.0))
    add_area("RimGold", (0.2, 2.6, 2.2), (-52, 0, 180), 110, 2.0, (1.0, 0.88, 0.68))

    return scene, cam_obj


def import_all():
    objs = {}
    for path in (JEWELLERY_GLB, HAIR_ACC_GLB):
        bpy.ops.import_scene.gltf(filepath=path)
    for o in list(bpy.data.objects):
        if o.type == 'MESH':
            o.hide_render = True
            o.hide_viewport = True
            objs[o.name] = o
    return objs


def find_mesh_for_id(objs, item_id):
    if item_id in objs:
        return objs[item_id]
    if f"{item_id}__L" in objs:
        return objs[f"{item_id}__L"]
    if f"{item_id}__R" in objs:
        return objs[f"{item_id}__R"]
    # Fallback prefix search
    for k, v in objs.items():
        if k == item_id or k.startswith(item_id + ".") or k.startswith(item_id + "__"):
            return v
    return None


def make_tight_earring_pair(src_obj):
    """For earrings (which span left/right earlobes ~16cm apart), duplicate and
    bring the left & right halves close together for a crisp jewellery-catalog pair shot."""
    dup = src_obj.copy()
    dup.data = src_obj.data.copy()
    bpy.context.scene.collection.objects.link(dup)

    verts = dup.data.vertices
    pos_x = [v.co.x for v in verts if v.co.x >= 0.0]
    neg_x = [v.co.x for v in verts if v.co.x < 0.0]

    if pos_x and neg_x:
        # Compute each half's X span and shift both neatly towards x=0
        r_min, r_max = min(pos_x), max(pos_x)
        l_min, l_max = min(neg_x), max(neg_x)
        r_w = max(0.004, r_max - r_min)
        l_w = max(0.004, l_max - l_min)
        gap = max(r_w, l_w) * 0.28
        r_shift = -(r_min) + gap * 0.5
        l_shift = -(l_max) - gap * 0.5
        for v in verts:
            if v.co.x >= 0.0:
                v.co.x += r_shift
            else:
                v.co.x += l_shift
        dup.data.update()
    return dup


def make_single_right_earring(src_obj):
    """Keep only the right-side (x >= 0) earring and center it for face-on side-profile hoops/chandbali."""
    dup = src_obj.copy()
    dup.data = src_obj.data.copy()
    bpy.context.scene.collection.objects.link(dup)

    import bmesh
    bm = bmesh.new()
    bm.from_mesh(dup.data)
    to_del = [v for v in bm.verts if v.co.x < 0.0]
    if to_del and len(to_del) < len(bm.verts):
        bmesh.ops.delete(bm, geom=to_del, context='VERTS')
    bm.to_mesh(dup.data)
    bm.free()
    dup.data.update()
    return dup


def frame_and_render(scene, cam_obj, obj, kind, out_path):
    temp_obj = None
    target = obj
    if kind == "earrings":
        temp_obj = make_tight_earring_pair(obj)
        target = temp_obj
    elif kind == "earrings_side":
        temp_obj = make_single_right_earring(obj)
        target = temp_obj

    target.hide_render = False
    target.hide_viewport = False

    # Compute world-space bounding box of vertices
    mat = target.matrix_world
    pts = [mat @ v.co for v in target.data.vertices]
    if not pts:
        return
    min_v = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    max_v = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (min_v + max_v) * 0.5
    size = max_v - min_v
    radius = max(size.length * 0.5, 0.005)

    # Choose optimal studio camera angle per accessory category
    # Remember Blender world: -Y is front of Sishna, +Y is back, +Z is up
    if kind == "necklace":
        dir_vec = Vector((0.18, -1.0, 0.42)).normalized()
        pad = 1.18
    elif kind == "earrings":
        dir_vec = Vector((0.12, -1.0, 0.14)).normalized()
        pad = 1.25
    elif kind == "earrings_side":
        dir_vec = Vector((0.92, -0.45, 0.14)).normalized()
        pad = 1.24
    elif kind == "wrist":
        dir_vec = Vector((0.55, -0.85, 0.62)).normalized()
        pad = 1.24
    elif kind == "watch":
        dir_vec = Vector((1.0, -0.32, 0.48)).normalized()
        pad = 1.24
    elif kind == "ring":
        dir_vec = Vector((0.45, -0.90, 0.58)).normalized()
        pad = 1.32
    elif kind == "anklet":
        dir_vec = Vector((0.35, -0.95, 0.58)).normalized()
        pad = 1.24
    elif kind == "waist":
        dir_vec = Vector((0.12, -1.0, 0.36)).normalized()
        pad = 1.20
    elif kind == "armlet":
        dir_vec = Vector((0.62, -0.82, 0.40)).normalized()
        pad = 1.26
    elif kind == "hair_back":
        dir_vec = Vector((0.28, 1.0, 0.45)).normalized()
        pad = 1.22
    elif kind == "hair_braid":
        dir_vec = Vector((0.22, 1.0, 0.18)).normalized()
        pad = 1.22
    elif kind == "hair_front":
        dir_vec = Vector((0.15, -1.0, 0.25)).normalized()
        pad = 1.24
    else:  # hair_top
        dir_vec = Vector((0.32, -0.88, 0.68)).normalized()
        pad = 1.22

    # Position camera based on FOV (lens=68mm on 36mm sensor -> half-angle ~14.8 deg)
    fov = 2.0 * math.atan(18.0 / cam_obj.data.lens)
    dist = (radius * pad) / math.sin(fov * 0.5)

    # Move target to origin so lighting stays consistent across all items regardless of body height!
    orig_loc = target.location.copy()
    target.location = orig_loc - center
    bpy.context.view_layer.update()

    # Scale normalized to ~1.0 unit radius so area light falloff is identical for tiny rings & large necklaces
    norm_scale = 0.65 / max(radius, 0.002)
    orig_scale = target.scale.copy()
    target.scale = orig_scale * norm_scale
    target.location = target.location * norm_scale
    bpy.context.view_layer.update()

    cam_dist = (0.65 * pad) / math.sin(fov * 0.5)
    cam_obj.location = dir_vec * cam_dist
    direction = Vector((0, 0, 0)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    cam_obj.data.clip_start = 0.05
    cam_obj.data.clip_end = 50.0

    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)

    # Restore / cleanup
    if temp_obj is not None:
        bpy.data.objects.remove(temp_obj, do_unlink=True)
    else:
        target.location = orig_loc
        target.scale = orig_scale
        target.hide_render = True
        target.hide_viewport = True


def make_velvet_tile_bg(size):
    """Create a rich dark royal plum-velvet jewellery display card background."""
    bg = Image.new("RGBA", (size, size), (22, 16, 40, 255))
    px = bg.load()
    cx, cy = size * 0.5, size * 0.46
    max_r = size * 0.78
    for y in range(size):
        for x in range(size):
            d = math.hypot(x - cx, y - cy) / max_r
            t = max(0.0, min(1.0, 1.0 - d))
            t2 = t * t
            r = int(17 + 44 * t2)
            g = int(13 + 31 * t2)
            b = int(33 + 52 * t2)
            px[x, y] = (r, g, b, 255)
    # Subtle warm gold inner glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glow)
    draw.ellipse(
        [int(size * 0.14), int(size * 0.14), int(size * 0.86), int(size * 0.86)],
        fill=(242, 196, 100, 26),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=18))
    return Image.alpha_composite(bg, glow)


def main():
    scene, cam_obj = setup_scene()
    objs = import_all()
    print(f"Loaded {len(objs)} meshes from GLBs.")

    atlas = Image.new("RGBA", (COLS * TILE_SIZE, ROWS * TILE_SIZE), (18, 14, 34, 255))
    tile_bg = make_velvet_tile_bg(TILE_SIZE)

    thumb_map = {}
    for idx, (item_id, kind) in enumerate(ITEMS):
        col = idx % COLS
        row = idx // COLS
        mesh_obj = find_mesh_for_id(objs, item_id)
        if mesh_obj is None:
            print(f"WARNING: Missing mesh for {item_id}")
            continue
        tmp_png = os.path.join(TMP_DIR, f"{item_id}.png")
        frame_and_render(scene, cam_obj, mesh_obj, kind, tmp_png)

        fg = Image.open(tmp_png).convert("RGBA")
        # Tight auto-crop with padding so every piece fills the thumbnail nicely
        bbox = fg.getbbox()
        tile = tile_bg.copy()
        if bbox:
            cropped = fg.crop(bbox)
            cw, ch = cropped.size
            max_side = int(TILE_SIZE * 0.82)
            scale = min(max_side / max(1, cw), max_side / max(1, ch))
            nw, nh = max(1, int(cw * scale)), max(1, int(ch * scale))
            resized = cropped.resize((nw, nh), Image.LANCZOS)
            # Soft drop shadow under jewellery for 3D depth
            shadow = Image.new("RGBA", (TILE_SIZE, TILE_SIZE), (0, 0, 0, 0))
            ox = (TILE_SIZE - nw) // 2
            oy = (TILE_SIZE - nh) // 2
            alpha_ch = resized.split()[3]
            shadow_fill = Image.new("RGBA", (nw, nh), (6, 4, 14, 145))
            shadow.paste(shadow_fill, (ox, min(TILE_SIZE - nh, oy + 5)), alpha_ch)
            shadow = shadow.filter(ImageFilter.GaussianBlur(radius=5))
            tile = Image.alpha_composite(tile, shadow)
            tile.paste(resized, (ox, oy), resized)

        atlas.paste(tile, (col * TILE_SIZE, row * TILE_SIZE))
        thumb_map[item_id] = [col, row]
        print(f"[{idx + 1}/{len(ITEMS)}] Rendered {item_id} -> ({col}, {row})")

    atlas.convert("RGB").save(OUT_ATLAS, "PNG", optimize=True)
    print(f"Saved atlas: {OUT_ATLAS} ({atlas.size})")

    # Write TypeScript lookup map
    lines = [
        "// Auto-generated by scripts/render_jewellery_thumbs.py",
        f"export const JEWELLERY_ATLAS_COLS = {COLS};",
        f"export const JEWELLERY_ATLAS_ROWS = {ROWS};",
        "export const JEWELLERY_THUMB_COORDS: Record<string, [number, number]> = {",
    ]
    for k, (c, r) in thumb_map.items():
        lines.append(f"  '{k}': [{c}, {r}],")
    lines.append("};")
    lines.append("")
    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Saved map: {OUT_MANIFEST}")


if __name__ == "__main__":
    main()
