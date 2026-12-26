"""
Extract all 56 individual hairstyle reference panels from the creator's 10 staged
reference sheets into /workspace/assets/ui/hair_refs/<style_id>.jpg.

Each extracted image preserves all 5 reference views (Front, Left, Right, Back, 3/4)
for side-by-side comparison against the live 3D hairstyle in Hair Studio.
"""
import os
from PIL import Image

UPLOAD_DIR = "/uploads/7e75a376-d4e9-44b8-93da-5e1778f18698"
OUT_DIR = "/workspace/assets/ui/hair_refs"
os.makedirs(OUT_DIR, exist_ok=True)

# Normalized crop boxes (x0, y0, x1, y1) matching the exact grid dividers of each uploaded sheet
CROPS = [
    # Batch 1 — Open Hairstyles (#1–#6): 3 cols x 2 rows
    ("Max_a_SISHNA-WORLD___PROFE__3_.png", [
        ("hair_01_long_straight_center",   (0.000, 0.000, 0.333, 0.500)),
        ("hair_02_long_straight_side",     (0.333, 0.000, 0.666, 0.500)),
        ("hair_03_long_layered_framing",   (0.666, 0.000, 1.000, 0.500)),
        ("hair_04_long_soft_waves",        (0.000, 0.500, 0.333, 1.000)),
        ("hair_05_long_voluminous_curls",  (0.333, 0.500, 0.666, 1.000)),
        ("hair_06_long_butterfly_layer",   (0.666, 0.500, 1.000, 1.000)),
    ]),
    # Batch 2 — Ponytails (#7–#12): 3 cols x 2 rows
    ("Max_a_SISHNA-WORLD___PROFE.png", [
        ("hair_07_high_sleek_ponytail",      (0.000, 0.000, 0.333, 0.500)),
        ("hair_08_high_voluminous_ponytail", (0.333, 0.000, 0.666, 0.500)),
        ("hair_09_low_elegant_ponytail",     (0.666, 0.000, 1.000, 0.500)),
        ("hair_10_side_ponytail",            (0.000, 0.500, 0.333, 1.000)),
        ("hair_11_wavy_high_ponytail",       (0.333, 0.500, 0.666, 1.000)),
        ("hair_12_ponytail_face_framing",    (0.666, 0.500, 1.000, 1.000)),
    ]),
    # Batch 3 — Braids (#13–#18): 2 cols x 3 rows
    ("Max_a_SISHNA-WORLD___PROFE__1_.png", [
        ("hair_13_single_long_braid",       (0.000, 0.000, 0.500, 0.333)),
        ("hair_14_thick_loose_side_braid",  (0.500, 0.000, 1.000, 0.333)),
        ("hair_15_two_symmetrical_braids",  (0.000, 0.333, 0.500, 0.666)),
        ("hair_16_french_braid",            (0.500, 0.333, 1.000, 0.666)),
        ("hair_17_dutch_braid",             (0.000, 0.666, 0.500, 1.000)),
        ("hair_18_crown_braid",             (0.500, 0.666, 1.000, 1.000)),
    ]),
    # Batch 4 — Buns (#19–#24): 2 cols x 3 rows
    ("Max_a_SISHNA-WORLD___PROFE__2_.png", [
        ("hair_19_high_elegant_bun",              (0.000, 0.000, 0.500, 0.333)),
        ("hair_20_low_messy_bun",                 (0.500, 0.000, 1.000, 0.333)),
        ("hair_21_sleek_low_bun",                 (0.000, 0.333, 0.500, 0.666)),
        ("hair_22_romantic_loose_bun",            (0.500, 0.333, 1.000, 0.666)),
        ("hair_23_traditional_indian_flower_bun", (0.000, 0.666, 0.500, 1.000)),
        ("hair_24_twisted_braided_bun",           (0.500, 0.666, 1.000, 1.000)),
    ]),
    # Batch 5 — Modern / Half-Up (#25–#30): 3 cols x 2 rows
    ("Max_a_SISHNA-WORLD___PROFE__4_.png", [
        ("hair_25_half_up_half_down",          (0.000, 0.000, 0.333, 0.500)),
        ("hair_26_half_up_ponytail_waves",     (0.333, 0.000, 0.666, 0.500)),
        ("hair_27_shoulder_length_layered",    (0.666, 0.000, 1.000, 0.500)),
        ("hair_28_curtain_bangs_soft_waves",   (0.000, 0.500, 0.333, 1.000)),
        ("hair_29_butterfly_voluminous_layers",(0.333, 0.500, 0.666, 1.000)),
        ("hair_30_korean_soft_layered",        (0.666, 0.500, 1.000, 1.000)),
    ]),
    # Batch 6 — Special Hairstyles (#31–#36): 2 cols x 3 rows
    ("Max_a_SISHNA-WORLD___PROFE__5_.png", [
        ("hair_31_decorative_hair_clip",       (0.000, 0.000, 0.500, 0.333)),
        ("hair_32_wavy_delicate_hairband",     (0.500, 0.000, 1.000, 0.333)),
        ("hair_33_festive_indian_jasmine_bun", (0.000, 0.333, 0.500, 0.666)),
        ("hair_34_side_swept_accessories",     (0.500, 0.333, 1.000, 0.666)),
        ("hair_35_messy_braided_half_up",      (0.000, 0.666, 0.500, 1.000)),
        ("hair_36_double_space_buns",          (0.500, 0.666, 1.000, 1.000)),
    ]),
    # Batch 7A — Kerala Traditional 1–5 (#37–#41): top row 3 cols (y: 0..0.51), bottom row 2 cols (y: 0.51..1.0)
    ("Max_a_SISHNA-WORLD___BATCH.png", [
        ("hair_37_kerala_long_mullappoo_braid", (0.000, 0.000, 0.344, 0.510)),
        ("hair_38_kerala_bridal_gold_braid",    (0.344, 0.000, 0.667, 0.510)),
        ("hair_39_long_thick_jasmine_braid",    (0.667, 0.000, 1.000, 0.510)),
        ("hair_40_kerala_low_bun_garland",      (0.000, 0.510, 0.500, 1.000)),
        ("hair_41_kerala_festive_side_waves",   (0.500, 0.510, 1.000, 1.000)),
    ]),
    # Batch 7B — Kerala Traditional 6–10 (#42–#46): row1 2 cols, row2 2 cols, row3 1 full
    ("Max_a_SISHNA-WORLD___BATCH__1_.png", [
        ("hair_42_nair_style_long_braid", (0.000, 0.000, 0.500, 0.333)),
        ("hair_43_kerala_bridal_bun_gold",(0.500, 0.000, 1.000, 0.333)),
        ("hair_44_long_braid_rakodi",     (0.000, 0.333, 0.500, 0.666)),
        ("hair_45_netti_chutti_bun",      (0.500, 0.333, 1.000, 0.666)),
        ("hair_46_kerala_temple_braid",   (0.040, 0.666, 0.960, 1.000)),
    ]),
    # Batch 7C — Tamil Jadai & South Indian Bridal 11–15 (#47–#51): row1 2 cols, row2 1 full, row3 2 cols
    ("Max_a_SISHNA-WORLD___BATCH__2_.png", [
        ("hair_47_tamil_bridal_braid",       (0.000, 0.000, 0.500, 0.365)),
        ("hair_48_jadai_billai_braid",       (0.500, 0.000, 1.000, 0.365)),
        ("hair_49_south_indian_rakodi_bun",  (0.100, 0.365, 0.900, 0.666)),
        ("hair_50_braid_gold_chains",        (0.000, 0.666, 0.500, 1.000)),
        ("hair_51_braid_flowers_gold",       (0.500, 0.666, 1.000, 1.000)),
    ]),
    # Batch 7D — North & South Indian Bridal 16–20 (#52–#56): row1 2 cols, row2 2 cols, row3 1 full
    ("Max_a_SISHNA-WORLD___BATCH__3_.png", [
        ("hair_52_north_indian_rose_bun",     (0.000, 0.000, 0.500, 0.333)),
        ("hair_53_gajra_jasmine_bun",         (0.500, 0.000, 1.000, 0.333)),
        ("hair_54_side_parted_low_bun_pins",  (0.000, 0.333, 0.500, 0.666)),
        ("hair_55_long_wavy_maang_tikka",     (0.500, 0.333, 1.000, 0.666)),
        ("hair_56_braided_floral_jewellery",  (0.130, 0.666, 0.870, 1.000)),
    ]),
]

total_bytes = 0
count = 0
for fname, items in CROPS:
    src_path = os.path.join(UPLOAD_DIR, fname)
    img = Image.open(src_path).convert("RGB")
    w, h = img.size
    for style_id, (x0, y0, x1, y1) in items:
        pad_x = int(w * 0.003)
        pad_y = int(h * 0.003)
        box = (
            max(0, int(w * x0) + pad_x),
            max(0, int(h * y0) + pad_y),
            min(w, int(w * x1) - pad_x),
            min(h, int(h * y1) - pad_y),
        )
        crop = img.crop(box)
        # Resize cleanly to max width 620px for crisp side-by-side preview without bloating bundle
        max_w = 620
        if crop.width > max_w:
            nh = max(1, int(crop.height * (max_w / crop.width)))
            crop = crop.resize((max_w, nh), Image.LANCZOS)
        out_path = os.path.join(OUT_DIR, f"{style_id}.jpg")
        crop.save(out_path, "JPEG", quality=86, optimize=True)
        total_bytes += os.path.getsize(out_path)
        count += 1

print(f"Extracted {count} exact hairstyle reference sheets to {OUT_DIR} ({total_bytes // 1024} KB total)")
