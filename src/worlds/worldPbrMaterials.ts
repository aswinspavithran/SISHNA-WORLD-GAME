import * as THREE from 'three';

export type BiomeMaterialKey =
  | 'sandstone_carved'
  | 'royal_marble'
  | 'cyber_chrome'
  | 'ancient_bark_moss'
  | 'glacial_ice'
  | 'coral_pearl'
  | 'titanium_hull'
  | 'terracotta_tile'
  | 'teak_wood'
  | 'woven_canopy'
  | 'biolum_sand'
  | 'moonlit_slate';

export interface ProceduralPbrSet {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

const pbrCache = new Map<BiomeMaterialKey, ProceduralPbrSet>();

/** Deterministic pseudo-random helper for repeatable organic grain */
function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 2,
  repeatY = 2
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function addSurfaceSpeckle(
  ctx: CanvasRenderingContext2D,
  size: number,
  count: number,
  seed: number,
  lightAlpha: number,
  darkAlpha: number,
  maxR = 2.2
): void {
  for (let i = 0; i < count; i++) {
    const x = hash2(i, 1, seed) * size;
    const y = hash2(i, 2, seed) * size;
    const r = 0.6 + hash2(i, 3, seed) * maxR;
    const bright = hash2(i, 4, seed) > 0.5;
    ctx.fillStyle = bright
      ? `rgba(255,255,255,${(lightAlpha * (0.4 + 0.6 * hash2(i, 5, seed))).toFixed(3)})`
      : `rgba(0,0,0,${(darkAlpha * (0.4 + 0.6 * hash2(i, 5, seed))).toFixed(3)})`;
    ctx.fillRect(x, y, r, r);
  }
}

/**
 * Generates and caches a matched Albedo + Bump + Roughness procedural PBR texture set
 * tailored to each world's authentic architectural and natural materials.
 */
export function getBiomePbrSet(key: BiomeMaterialKey): ProceduralPbrSet {
  const existing = pbrCache.get(key);
  if (existing) return existing;

  const S = 256;
  const [ac, actx] = makeCanvas(S);
  const [bc, bctx] = makeCanvas(S);
  const [rc, rctx] = makeCanvas(S);

  // Neutral starting points
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#b0b0b0';
  rctx.fillRect(0, 0, S, S);

  switch (key) {
    case 'sandstone_carved': {
      // Warm weathered sandstone ashlar courses with mortar joints & porous grit
      actx.fillStyle = '#c49866';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#d4d4d4';
      rctx.fillRect(0, 0, S, S);
      const rows = 8;
      const cols = 4;
      const rh = S / rows;
      const cw = S / cols;
      const tones = ['#cca06c', '#bd905e', '#d3a974', '#b58654', '#c79b68'];
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          actx.fillStyle = tones[(r * 5 + c * 3 + 16) % tones.length];
          actx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          // Mortar grooves
          actx.strokeStyle = 'rgba(72,46,24,0.55)';
          actx.lineWidth = 2;
          actx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
          bctx.fillStyle = '#a8a8a8';
          bctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          bctx.strokeStyle = '#303030';
          bctx.lineWidth = 2.5;
          bctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
        }
      }
      addSurfaceSpeckle(actx, S, 700, 11, 0.12, 0.14, 2.0);
      addSurfaceSpeckle(bctx, S, 850, 12, 0.25, 0.28, 2.2);
      addSurfaceSpeckle(rctx, S, 500, 13, 0.18, 0.14, 2.5);
      break;
    }

    case 'royal_marble': {
      // Polished veined cream/Carrara marble with delicate golden filigree seams
      actx.fillStyle = '#f2ece2';
      actx.fillRect(0, 0, S, S);
      bctx.fillStyle = '#909090';
      bctx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#383838'; // glossy low roughness
      rctx.fillRect(0, 0, S, S);

      // Organic marble veins
      for (let v = 0; v < 14; v++) {
        actx.beginPath();
        bctx.beginPath();
        rctx.beginPath();
        let vx = hash2(v, 1, 21) * S;
        let vy = 0;
        actx.moveTo(vx, vy);
        bctx.moveTo(vx, vy);
        rctx.moveTo(vx, vy);
        for (let step = 1; step <= 16; step++) {
          vy = (step / 16) * S;
          vx += (hash2(v, step, 22) - 0.5) * 26;
          actx.lineTo(vx, vy);
          bctx.lineTo(vx, vy);
          rctx.lineTo(vx, vy);
        }
        actx.strokeStyle = v % 3 === 0 ? 'rgba(196,172,134,0.38)' : 'rgba(154,158,172,0.28)';
        actx.lineWidth = 1.2 + (v % 3) * 0.9;
        actx.stroke();
        bctx.strokeStyle = 'rgba(90,90,90,0.45)';
        bctx.lineWidth = 1.4;
        bctx.stroke();
        rctx.strokeStyle = 'rgba(140,140,140,0.5)';
        rctx.lineWidth = 2;
        rctx.stroke();
      }
      // Subtle tile borders
      actx.strokeStyle = 'rgba(202,168,94,0.34)';
      actx.lineWidth = 2;
      actx.strokeRect(1, 1, S - 2, S - 2);
      actx.strokeRect(S / 2, 0, 1, S);
      actx.strokeRect(0, S / 2, S, 1);
      bctx.strokeStyle = '#555555';
      bctx.lineWidth = 2;
      bctx.strokeRect(1, 1, S - 2, S - 2);
      break;
    }

    case 'cyber_chrome': {
      // Dark anisotropic brushed chrome + glowing micro-circuit panel grid
      actx.fillStyle = '#18223a';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#484848';
      rctx.fillRect(0, 0, S, S);

      // Horizontal brushed metal grain
      for (let y = 0; y < S; y += 2) {
        const shade = Math.floor(24 + hash2(y, 1, 31) * 20);
        actx.fillStyle = `rgba(${shade},${shade + 14},${shade + 36},0.55)`;
        actx.fillRect(0, y, S, 1.5);
        const rVal = Math.floor(55 + hash2(y, 2, 32) * 35);
        rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
        rctx.fillRect(0, y, S, 1.5);
      }

      // Recessed cyber panel seams & subtle cyan-magenta accent traces
      const step = 64;
      for (let x = 0; x < S; x += step) {
        for (let y = 0; y < S; y += step) {
          actx.strokeStyle = 'rgba(64,218,255,0.28)';
          actx.lineWidth = 1.5;
          actx.strokeRect(x + 3, y + 3, step - 6, step - 6);
          bctx.strokeStyle = '#242424';
          bctx.lineWidth = 2.5;
          bctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
          // Corner rivets
          bctx.fillStyle = '#d8d8d8';
          bctx.fillRect(x + 6, y + 6, 3, 3);
          bctx.fillRect(x + step - 9, y + 6, 3, 3);
        }
      }
      break;
    }

    case 'ancient_bark_moss': {
      // Deep organic fissured tree bark with emerald & bioluminescent moss veins
      actx.fillStyle = '#4a3525';
      actx.fillRect(0, 0, S, S);
      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#e0e0e0';
      rctx.fillRect(0, 0, S, S);

      for (let i = 0; i < 42; i++) {
        const x = (i / 42) * S;
        const w = 3 + hash2(i, 1, 41) * 6;
        actx.fillStyle = i % 3 === 0 ? '#362417' : i % 3 === 1 ? '#5d442f' : '#4b3626';
        actx.fillRect(x, 0, w, S);
        bctx.fillStyle = i % 2 === 0 ? '#383838' : '#b8b8b8';
        bctx.fillRect(x, 0, w * 0.7, S);
      }
      // Moss patches
      for (let m = 0; m < 18; m++) {
        const mx = hash2(m, 1, 43) * S;
        const my = hash2(m, 2, 43) * S;
        const mr = 8 + hash2(m, 3, 43) * 18;
        const g = actx.createRadialGradient(mx, my, 1, mx, my, mr);
        g.addColorStop(0, m % 4 === 0 ? 'rgba(66,214,154,0.72)' : 'rgba(54,132,68,0.68)');
        g.addColorStop(1, 'rgba(54,132,68,0)');
        actx.fillStyle = g;
        actx.beginPath();
        actx.arc(mx, my, mr, 0, Math.PI * 2);
        actx.fill();
      }
      addSurfaceSpeckle(bctx, S, 900, 44, 0.3, 0.3, 2.5);
      break;
    }

    case 'glacial_ice': {
      // Translucent crystalline glacial ice with internal fracture lines & frosty sheen
      const grad = actx.createLinearGradient(0, 0, S, S);
      grad.addColorStop(0, '#c8f0ff');
      grad.addColorStop(0.5, '#9ed8f6');
      grad.addColorStop(1, '#dcf6ff');
      actx.fillStyle = grad;
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#262626'; // very slick glossy ice
      rctx.fillRect(0, 0, S, S);

      // Internal faceted fracture shards
      for (let i = 0; i < 24; i++) {
        const x1 = hash2(i, 1, 51) * S;
        const y1 = hash2(i, 2, 51) * S;
        const x2 = x1 + (hash2(i, 3, 51) - 0.5) * 90;
        const y2 = y1 + (hash2(i, 4, 51) - 0.5) * 90;
        actx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.62)' : 'rgba(96,178,230,0.45)';
        actx.lineWidth = 1.4;
        actx.beginPath();
        actx.moveTo(x1, y1);
        actx.lineTo(x2, y2);
        actx.stroke();

        bctx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#404040';
        bctx.lineWidth = 1.6;
        bctx.beginPath();
        bctx.moveTo(x1, y1);
        bctx.lineTo(x2, y2);
        bctx.stroke();

        rctx.strokeStyle = '#909090';
        rctx.lineWidth = 2.2;
        rctx.beginPath();
        rctx.moveTo(x1, y1);
        rctx.lineTo(x2, y2);
        rctx.stroke();
      }
      addSurfaceSpeckle(actx, S, 420, 52, 0.35, 0.08, 2.0);
      break;
    }

    case 'coral_pearl': {
      // Porous organic coral-stone & iridescent nacre mother-of-pearl texture
      const grad = actx.createLinearGradient(0, 0, S, S);
      grad.addColorStop(0, '#f4d8e4');
      grad.addColorStop(0.5, '#c4eef2');
      grad.addColorStop(1, '#e8d4fa');
      actx.fillStyle = grad;
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#4c4c4c';
      rctx.fillRect(0, 0, S, S);

      for (let i = 0; i < 65; i++) {
        const cx = hash2(i, 1, 61) * S;
        const cy = hash2(i, 2, 61) * S;
        const cr = 3 + hash2(i, 3, 61) * 9;
        actx.strokeStyle = 'rgba(255,255,255,0.4)';
        actx.lineWidth = 1.3;
        actx.beginPath();
        actx.arc(cx, cy, cr, 0, Math.PI * 2);
        actx.stroke();

        bctx.fillStyle = i % 2 === 0 ? '#505050' : '#bcbcbc';
        bctx.beginPath();
        bctx.arc(cx, cy, cr * 0.72, 0, Math.PI * 2);
        bctx.fill();
      }
      addSurfaceSpeckle(bctx, S, 550, 62, 0.2, 0.22, 2.0);
      break;
    }

    case 'titanium_hull': {
      // Brushed aerospace titanium hexagonal & riveted hull plating
      actx.fillStyle = '#94a4bc';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#5a5a5a';
      rctx.fillRect(0, 0, S, S);

      const cell = 64;
      for (let gx = 0; gx < S; gx += cell) {
        for (let gy = 0; gy < S; gy += cell) {
          const tint = Math.floor(136 + hash2(gx, gy, 71) * 32);
          actx.fillStyle = `rgb(${tint},${tint + 12},${tint + 26})`;
          actx.fillRect(gx + 2, gy + 2, cell - 4, cell - 4);
          actx.strokeStyle = 'rgba(40,56,82,0.6)';
          actx.lineWidth = 2;
          actx.strokeRect(gx + 1, gy + 1, cell - 2, cell - 2);

          bctx.strokeStyle = '#2c2c2c';
          bctx.lineWidth = 2.5;
          bctx.strokeRect(gx + 1, gy + 1, cell - 2, cell - 2);
          // Tech seam diagonal
          bctx.strokeStyle = '#585858';
          bctx.lineWidth = 1.2;
          bctx.beginPath();
          bctx.moveTo(gx + 8, gy + cell - 8);
          bctx.lineTo(gx + cell - 8, gy + 8);
          bctx.stroke();
        }
      }
      addSurfaceSpeckle(rctx, S, 400, 72, 0.16, 0.18, 1.8);
      break;
    }

    case 'terracotta_tile': {
      // Authentic Kerala Mangalore scalloped terracotta roof tiles
      actx.fillStyle = '#b65232';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#c8c8c8';
      rctx.fillRect(0, 0, S, S);

      const rows = 8;
      const cols = 8;
      const rh = S / rows;
      const cw = S / cols;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          const shade = (r * 3 + c * 7) % 4;
          actx.fillStyle = shade === 0 ? '#c45b38' : shade === 1 ? '#ab492a' : shade === 2 ? '#cf653e' : '#9c4226';
          actx.beginPath();
          actx.arc(x + cw * 0.5, y + rh * 0.65, cw * 0.52, 0, Math.PI);
          actx.lineTo(x, y);
          actx.lineTo(x + cw, y);
          actx.closePath();
          actx.fill();
          actx.strokeStyle = 'rgba(54,20,10,0.48)';
          actx.lineWidth = 1.5;
          actx.stroke();

          bctx.fillStyle = '#b4b4b4';
          bctx.fillRect(x + 2, y + 2, cw - 4, rh - 6);
          bctx.fillStyle = '#383838';
          bctx.fillRect(x, y + rh - 4, cw, 4);
        }
      }
      addSurfaceSpeckle(actx, S, 500, 81, 0.1, 0.14, 1.8);
      break;
    }

    case 'teak_wood': {
      // Rich carved tropical teakwood planks with fine grain & plank joints
      actx.fillStyle = '#7c4c2a';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#b4b4b4';
      rctx.fillRect(0, 0, S, S);

      const planks = 8;
      const ph = S / planks;
      for (let p = 0; p < planks; p++) {
        const y = p * ph;
        actx.fillStyle = p % 2 === 0 ? '#84522f' : '#734525';
        actx.fillRect(0, y, S, ph - 2);
        // Wood grain streaks
        for (let g = 0; g < 6; g++) {
          actx.fillStyle = g % 2 === 0 ? 'rgba(46,24,10,0.22)' : 'rgba(182,124,74,0.16)';
          actx.fillRect(0, y + (g / 6) * ph, S, 2);
        }
        bctx.fillStyle = '#9a9a9a';
        bctx.fillRect(0, y + 2, S, ph - 4);
        bctx.fillStyle = '#2a2a2a';
        bctx.fillRect(0, y, S, 2.5);
      }
      break;
    }

    case 'woven_canopy': {
      // Rich festive woven silk awning fabric with fine warp/weft linen relief
      actx.fillStyle = '#d43a54';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#c4c4c4';
      rctx.fillRect(0, 0, S, S);

      const stripes = 8;
      const sw = S / stripes;
      for (let i = 0; i < stripes; i++) {
        actx.fillStyle = i % 2 === 0 ? '#d83850' : '#f8ead0';
        actx.fillRect(i * sw, 0, sw, S);
      }
      // Woven cross-hatch micro-texture
      for (let i = 0; i < S; i += 4) {
        actx.fillStyle = 'rgba(0,0,0,0.06)';
        actx.fillRect(0, i, S, 1);
        actx.fillRect(i, 0, 1, S);
        bctx.fillStyle = i % 8 === 0 ? '#989898' : '#686868';
        bctx.fillRect(0, i, S, 2);
        bctx.fillRect(i, 0, 2, S);
      }
      // Gold embroidered trim band
      actx.fillStyle = '#f2c45a';
      actx.fillRect(0, S - 18, S, 18);
      break;
    }

    case 'biolum_sand': {
      // Soft wind-rippled beach sand with subtle turquoise-blue bioluminescent tide flecks
      actx.fillStyle = '#d8c8a8';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#d6d6d6';
      rctx.fillRect(0, 0, S, S);

      for (let y = 0; y < S; y += 6) {
        const wave = Math.sin((y / S) * Math.PI * 10) * 0.5 + 0.5;
        actx.fillStyle = `rgba(255,244,218,${(0.08 + wave * 0.1).toFixed(3)})`;
        actx.fillRect(0, y, S, 4);
        const bVal = Math.floor(100 + wave * 65);
        bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
        bctx.fillRect(0, y, S, 5);
      }
      addSurfaceSpeckle(actx, S, 800, 91, 0.16, 0.12, 1.8);
      // Subtle glowing cyan flecks
      for (let i = 0; i < 55; i++) {
        const x = hash2(i, 1, 92) * S;
        const y = hash2(i, 2, 92) * S;
        actx.fillStyle = 'rgba(84,242,255,0.55)';
        actx.fillRect(x, y, 2, 2);
      }
      break;
    }

    case 'moonlit_slate': {
      // Weathered Gothic blue-grey castle stonework & overlapping slate shingles
      actx.fillStyle = '#5c6684';
      actx.fillRect(0, 0, S, S);
      rctx.fillStyle = '#a8a8a8';
      rctx.fillRect(0, 0, S, S);

      const rows = 8;
      const cols = 6;
      const rh = S / rows;
      const cw = S / cols;
      const tones = ['#5a6482', '#687394', '#4e5874', '#707b9c'];
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          actx.fillStyle = tones[(r * 5 + c * 3 + 24) % tones.length];
          actx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          actx.strokeStyle = 'rgba(22,26,44,0.6)';
          actx.lineWidth = 2;
          actx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
          bctx.fillStyle = '#a4a4a4';
          bctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          bctx.strokeStyle = '#282828';
          bctx.lineWidth = 2.5;
          bctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
        }
      }
      addSurfaceSpeckle(bctx, S, 700, 101, 0.22, 0.25, 2.0);
      break;
    }
  }

  const result: ProceduralPbrSet = {
    albedo: finalizeTexture(ac, true, 2, 2),
    bump: finalizeTexture(bc, false, 2, 2),
    roughness: finalizeTexture(rc, false, 2, 2),
  };
  pbrCache.set(key, result);
  return result;
}

/**
 * Creates a ready-to-use PBR MeshStandardMaterial from a procedural biome set.
 */
export function createBiomePbrMaterial(
  key: BiomeMaterialKey,
  opts?: {
    color?: number;
    roughness?: number;
    metalness?: number;
    bumpScale?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
  }
): THREE.MeshStandardMaterial {
  const set = getBiomePbrSet(key);
  return new THREE.MeshStandardMaterial({
    map: set.albedo,
    bumpMap: set.bump,
    bumpScale: opts?.bumpScale ?? 0.06,
    roughnessMap: set.roughness,
    color: opts?.color ?? 0xffffff,
    roughness: opts?.roughness ?? 0.78,
    metalness: opts?.metalness ?? 0.06,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1.0,
    side: opts?.side ?? THREE.FrontSide,
  });
}

const WORLD_SURFACE_BIOME_MAP: Record<
  string,
  { primary: BiomeMaterialKey; secondary: BiomeMaterialKey; bumpScale: number }
> = {
  paradise_island: { primary: 'teak_wood', secondary: 'biolum_sand', bumpScale: 0.05 },
  dream_carnival: { primary: 'woven_canopy', secondary: 'teak_wood', bumpScale: 0.045 },
  neon_city: { primary: 'cyber_chrome', secondary: 'titanium_hull', bumpScale: 0.055 },
  mystery_forest: { primary: 'ancient_bark_moss', secondary: 'moonlit_slate', bumpScale: 0.075 },
  ice_land: { primary: 'glacial_ice', secondary: 'moonlit_slate', bumpScale: 0.06 },
  underwater_world: { primary: 'coral_pearl', secondary: 'biolum_sand', bumpScale: 0.065 },
  galaxy_zone: { primary: 'titanium_hull', secondary: 'cyber_chrome', bumpScale: 0.055 },
  sishnas_mansion: { primary: 'royal_marble', secondary: 'terracotta_tile', bumpScale: 0.045 },
  aswins_special_surprise: { primary: 'terracotta_tile', secondary: 'teak_wood', bumpScale: 0.05 },
  moonlit_castle: { primary: 'moonlit_slate', secondary: 'royal_marble', bumpScale: 0.065 },
  royal_garden: { primary: 'royal_marble', secondary: 'sandstone_carved', bumpScale: 0.045 },
  starlight_beach: { primary: 'biolum_sand', secondary: 'teak_wood', bumpScale: 0.05 },
  grand_night_bazaar: { primary: 'sandstone_carved', secondary: 'woven_canopy', bumpScale: 0.065 },
};

/**
 * Traverses an existing world scene group and upgrades flat, untextured MeshStandardMaterials
 * with world-authentic procedural bump & roughness micro-detail so architectural masonry,
 * woodwork, ice, coral, and metal surfaces catch light realistically instead of looking plastic.
 * Preserves all custom shaders, emissive signage, vertex-colored terrain, and transparent glass.
 */
export function enhanceWorldScenePbrMaterials(group: THREE.Group, worldId: string): void {
  const cfg = WORLD_SURFACE_BIOME_MAP[worldId];
  if (!cfg) return;

  const primarySet = getBiomePbrSet(cfg.primary);
  const secondarySet = getBiomePbrSet(cfg.secondary);
  const visited = new Set<THREE.Material>();

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.subId || obj.userData?.worldId || obj.userData?.isCrystal) return;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      if (visited.has(mat)) continue;
      visited.add(mat);

      // Skip highly emissive glow strips/lanterns, transparent effects, or already bump-mapped materials
      if (mat.bumpMap || mat.normalMap || mat.roughnessMap) continue;
      if (mat.transparent && mat.opacity < 0.85) continue;
      if (mat.emissiveIntensity > 0.75) continue;

      // Choose primary vs secondary surface relief based on material metalness/roughness
      const useSecondary = mat.metalness > 0.35 || mat.roughness < 0.35;
      const chosen = useSecondary ? secondarySet : primarySet;

      mat.bumpMap = chosen.bump;
      mat.bumpScale = mat.map ? cfg.bumpScale * 0.72 : cfg.bumpScale;
      if (!mat.vertexColors) {
        mat.roughnessMap = chosen.roughness;
      }
      mat.needsUpdate = true;
    }
  });
}
