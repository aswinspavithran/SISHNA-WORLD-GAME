"""
Generate ultra-fine 1024x1024 real-time hair-card & combed-strand PBR texture maps:
1. hair_card_albedo.png    (1024x1024 RGBA: crisp individual micro-strands + natural feathered alpha)
2. hair_card_normal.png    (1024x1024 RGB:  tangent-space micro-strand normal map)
3. hair_card_roughness.png (512x512   L:    per-strand organic silky roughness variation)
4. hair_dense_albedo.png   (1024x1024 RGB:  dense combed micro-strand map for scalp/braids/buns)
5. hair_dense_normal.png   (1024x1024 RGB:  dense combed micro-strand normal map)

Designed so individual silky human hair fibers read clearly at close-up and mid-range
without turning into a flat black blob or shiny plastic sheet.
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

OUT_DIR = "/workspace/assets/textures"
os.makedirs(OUT_DIR, exist_ok=True)


def height_to_normal(height_arr: np.ndarray, strength: float = 2.8) -> Image.Image:
    gy, gx = np.gradient(height_arr)
    nx = -gx * strength
    ny = gy * strength
    nz = np.ones_like(height_arr, dtype=np.float32)
    inv = 1.0 / (np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6)
    r = np.clip((nx * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    g = np.clip((ny * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    b = np.clip((nz * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(np.stack([r, g, b], axis=-1), mode="RGB")


def build_hair_card_maps():
    W, H = 1024, 1024
    rng = np.random.default_rng(7719)

    alpha_img = Image.new("F", (W, H), 0.0)
    height_img = Image.new("F", (W, H), 0.0)
    tone_img = Image.new("F", (W, H), 0.42)

    da = ImageDraw.Draw(alpha_img)
    dh = ImageDraw.Draw(height_img)
    dt = ImageDraw.Draw(tone_img)

    # 3 layers of realistic human hair fibers:
    # Layer 1: Dense inner volume fibers (solid near root & core, natural split into locks toward tips)
    # Layer 2: Crisp 1-2px surface silk strands with rich tonal breakup (espresso/charcoal/warm highlights)
    # Layer 3: Airy wispy flyaway strands along edges and tips
    n_core = 1400
    n_primary = 1850
    n_flyaway = 220

    # Create 5 natural sub-clump centers across the card width so tips separate into organic lock points!
    clump_centers = np.array([0.22, 0.36, 0.50, 0.64, 0.78], dtype=np.float32)
    clump_lens = np.array([0.80, 0.90, 0.98, 0.91, 0.82], dtype=np.float32)

    def draw_strand(u0, v_start, v_end, wav_amp, wav_freq, wav_phase, pull_u, width_px, opacity, h_val, tone_val):
        steps = 28
        pts = []
        for s in range(steps + 1):
            t = s / steps
            v = v_start + (v_end - v_start) * t
            # Gently converge toward nearest sub-clump tip for natural tapered lock silhouette
            u = u0 + pull_u * (t ** 1.45) + math.sin(t * math.pi * wav_freq + wav_phase) * wav_amp * (0.20 + 0.80 * t)
            pts.append((u * W, v * H))
        da.line(pts, fill=opacity, width=width_px)
        dh.line(pts, fill=h_val, width=width_px)
        dt.line(pts, fill=tone_val, width=width_px)

    # Layer 1: Lush core strands
    for _ in range(n_core):
        c_idx = int(rng.integers(0, len(clump_centers)))
        u0 = float(np.clip(clump_centers[c_idx] + rng.normal(0.0, 0.085), 0.08, 0.92))
        pull_u = float((clump_centers[c_idx] - u0) * rng.uniform(0.18, 0.52) + rng.normal(0.0, 0.012))
        v_start = float(rng.uniform(0.0, 0.012))
        v_end = float(np.clip(clump_lens[c_idx] - abs(u0 - clump_centers[c_idx]) * 1.15 - rng.uniform(0.0, 0.14), 0.42, 0.97))
        wav_amp = float(rng.uniform(0.002, 0.011))
        wav_freq = float(rng.uniform(0.8, 2.0))
        wav_phase = float(rng.uniform(0.0, math.tau))
        w_px = int(rng.choice([2, 2, 3]))
        op = float(rng.uniform(0.80, 1.0))
        hv = float(rng.uniform(0.28, 0.70))
        tv = float(rng.uniform(0.25, 0.68))
        draw_strand(u0, v_start, v_end, wav_amp, wav_freq, wav_phase, pull_u, w_px, op, hv, tv)

    # Layer 2: Crisp fine silky surface strands (1-2px wide!) for legible strand-by-strand detail
    for _ in range(n_primary):
        c_idx = int(rng.integers(0, len(clump_centers)))
        u0 = float(np.clip(clump_centers[c_idx] + rng.normal(0.0, 0.095), 0.05, 0.95))
        pull_u = float((clump_centers[c_idx] - u0) * rng.uniform(0.15, 0.58) + rng.normal(0.0, 0.016))
        v_start = float(rng.uniform(0.0, 0.015))
        v_end = float(np.clip(clump_lens[c_idx] - abs(u0 - clump_centers[c_idx]) * 1.10 - rng.uniform(0.0, 0.22), 0.36, 0.99))
        wav_amp = float(rng.uniform(0.003, 0.014))
        wav_freq = float(rng.uniform(1.0, 2.6))
        wav_phase = float(rng.uniform(0.0, math.tau))
        w_px = int(rng.choice([1, 1, 2]))
        op = float(rng.uniform(0.85, 1.0))
        hv = float(rng.uniform(0.55, 1.0))
        tv = float(rng.uniform(0.38, 1.0))
        draw_strand(u0, v_start, v_end, wav_amp, wav_freq, wav_phase, pull_u, w_px, op, hv, tv)

    # Layer 3: Airy border & tip flyaway fibers
    for i in range(n_flyaway):
        side = -1.0 if (i % 2 == 0) else 1.0
        u0 = float(np.clip(0.5 + side * rng.uniform(0.26, 0.46), 0.03, 0.97))
        v_start = float(rng.uniform(0.02, 0.28))
        v_end = float(np.clip(v_start + rng.uniform(0.28, 0.64), 0.32, 0.96))
        wav_amp = float(rng.uniform(0.008, 0.024))
        wav_freq = float(rng.uniform(1.2, 2.8))
        wav_phase = float(rng.uniform(0.0, math.tau))
        pull_u = float(side * rng.uniform(0.006, 0.036))
        draw_strand(
            u0, v_start, v_end, wav_amp, wav_freq, wav_phase, pull_u, 1,
            float(rng.uniform(0.58, 0.92)),
            float(rng.uniform(0.60, 0.96)),
            float(rng.uniform(0.48, 0.95)),
        )

    alpha = np.asarray(alpha_img, dtype=np.float32)
    height = np.asarray(height_img, dtype=np.float32)
    tone = np.asarray(tone_img, dtype=np.float32)

    height_sm = gaussian_filter(height, sigma=0.65)

    v_grad = np.linspace(0.0, 1.0, H, dtype=np.float32)[:, None]
    u_grad = np.linspace(0.0, 1.0, W, dtype=np.float32)[None, :]

    # Deep natural root occlusion -> luminous mid-shaft -> feathery individual-strand tips
    root_ao = 0.68 + 0.32 * np.clip(v_grad / 0.22, 0.0, 1.0)
    tip_taper = 1.0 - np.clip((v_grad - 0.66) / 0.33, 0.0, 1.0) ** 1.35
    edge_soft = 1.0 - np.clip((np.abs(u_grad - 0.5) - 0.36) / 0.14, 0.0, 1.0) ** 1.40

    alpha_final = np.clip(alpha * tip_taper * edge_soft, 0.0, 1.0)
    # Solid root-to-upper-shaft anchoring (v < 0.22) so crown transitions are 100% seamless
    root_boost = np.clip(1.0 - v_grad / 0.22, 0.0, 1.0) * (1.0 - np.clip((np.abs(u_grad - 0.5) - 0.34) / 0.14, 0.0, 1.0))
    alpha_final = np.clip(np.maximum(alpha_final, root_boost * 0.96), 0.0, 1.0)

    # Natural silky Indian espresso-black hair palette with clearly readable per-strand contrast
    # (Rich deep charcoal-espresso base + warm soft dark-brown mid-strand variation, never flat black void)
    strand_val = (0.38 + 0.82 * tone) * (0.72 + 0.28 * height_sm) * root_ao
    mid_sheen = 1.0 + 0.22 * np.exp(-(((v_grad - 0.32) / 0.18) ** 2))
    r = np.clip((strand_val * 36.0 + 10.0) * mid_sheen, 10, 92)
    g = np.clip((strand_val * 28.5 + 8.0) * mid_sheen, 9, 76)
    b = np.clip((strand_val * 27.5 + 8.5) * mid_sheen, 9, 74)

    rgba = np.stack([
        r.astype(np.uint8),
        g.astype(np.uint8),
        b.astype(np.uint8),
        np.clip(alpha_final * 255.0, 0, 255).astype(np.uint8),
    ], axis=-1)
    Image.fromarray(rgba, mode="RGBA").save(os.path.join(OUT_DIR, "hair_card_albedo.png"))

    height_to_normal(height_sm, strength=3.6).save(os.path.join(OUT_DIR, "hair_card_normal.png"))

    # Natural human hair roughness [0.36, 0.64]: soft silky luster, NEVER glossy vinyl plastic!
    rough = np.clip(0.52 - 0.14 * height_sm + (0.5 - tone) * 0.10 + 0.06 * (1.0 - root_ao), 0.36, 0.64)
    rough_img = Image.fromarray((rough * 255.0).astype(np.uint8), mode="L").resize((512, 512), Image.LANCZOS)
    rough_img.save(os.path.join(OUT_DIR, "hair_card_roughness.png"))
    print("Generated hair_card_albedo.png, hair_card_normal.png, hair_card_roughness.png")


def build_dense_combed_maps():
    """Tileable 1024x1024 dense combed micro-strand albedo + normal map matched 100% to hair_card_albedo."""
    W, H = 1024, 1024
    rng = np.random.default_rng(9947)

    height_img = Image.new("F", (W, H), 0.34)
    tone_img = Image.new("F", (W, H), 0.42)
    dh = ImageDraw.Draw(height_img)
    dt = ImageDraw.Draw(tone_img)

    # 4,200 ultra-fine continuous combed strands with rich light/shadow groove depth
    for _ in range(4200):
        u0 = float(rng.uniform(0.0, 1.0))
        wav_amp = float(rng.uniform(0.002, 0.009))
        wav_freq = float(rng.choice([1.0, 2.0, 3.0]))
        wav_phase = float(rng.uniform(0.0, math.tau))
        w_px = int(rng.choice([1, 1, 2]))
        hv = float(rng.uniform(0.18, 1.0))
        tv = float(rng.uniform(0.24, 0.96))
        pts = []
        for s in range(25):
            t = s / 24.0
            u = (u0 + math.sin(t * math.tau * wav_freq + wav_phase) * wav_amp) % 1.0
            pts.append((u * W, t * H))
        dh.line(pts, fill=hv, width=w_px)
        dt.line(pts, fill=tv, width=w_px)

    height_sm = gaussian_filter(np.asarray(height_img, dtype=np.float32), sigma=0.65)
    tone = np.asarray(tone_img, dtype=np.float32)

    strand_val = (0.38 + 0.82 * tone) * (0.72 + 0.28 * height_sm)
    r = np.clip(strand_val * 36.0 + 10.0, 10, 88)
    g = np.clip(strand_val * 28.5 + 8.0, 9, 72)
    b = np.clip(strand_val * 27.5 + 8.5, 9, 70)

    rgb = np.stack([r.astype(np.uint8), g.astype(np.uint8), b.astype(np.uint8)], axis=-1)
    Image.fromarray(rgb, mode="RGB").save(os.path.join(OUT_DIR, "hair_dense_albedo.png"))
    height_to_normal(height_sm, strength=3.5).save(os.path.join(OUT_DIR, "hair_dense_normal.png"))
    print("Generated hair_dense_albedo.png, hair_dense_normal.png")


if __name__ == "__main__":
    build_hair_card_maps()
    build_dense_combed_maps()
