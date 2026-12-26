import {
  BINDI_DESIGNS,
  BLUSH_COLORS,
  EYESHADOW_COLORS,
  LIPSTICK_COLORS,
  NOSE_JEWEL_METALS,
  type BindiDesign,
  type EyeShapePreset,
  type EyebrowShapePreset,
  type EyelinerStyle,
  type LashStyle,
  type LipShapePreset,
  type LipstickFinish,
  type MakeupLookPreset,
  type NoseJewelMetal,
  type NoseJewelStyle,
} from './beautyCatalog';

/**
 * High-detail, crisp SVG visual preview generators for Sishna's Face & Beauty Studio.
 * Zero network overhead, instant rendering, and dynamically reflects active colors/finishes/metals.
 */

export function renderEyeshadowPreviewSvg(hex: string, shimmer = false, size = 46): string {
  const uid = `es_${hex.replace('#', '')}_${shimmer ? 's' : 'm'}_${size}`;
  const sparkles = shimmer
    ? `
      <g fill="#fff9e2" opacity="0.92">
        <path d="M17 15 L18.3 18.2 L21.5 19.5 L18.3 20.8 L17 24 L15.7 20.8 L12.5 19.5 L15.7 18.2 Z"/>
        <path d="M35 28 L35.9 30.1 L38 31 L35.9 31.9 L35 34 L34.1 31.9 L32 31 L34.1 30.1 Z"/>
        <circle cx="33" cy="17" r="1.4"/>
        <circle cx="22" cy="34" r="1.1"/>
      </g>`
    : '';
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <defs>
        <radialGradient id="${uid}" cx="36%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="${shimmer ? '0.48' : '0.22'}"/>
          <stop offset="42%" stop-color="${hex}" stop-opacity="1"/>
          <stop offset="100%" stop-color="#140c18" stop-opacity="0.55"/>
        </radialGradient>
      </defs>
      <circle cx="26" cy="26" r="24" fill="#1b142c" stroke="rgba(242,196,100,0.52)" stroke-width="1.5"/>
      <circle cx="26" cy="26" r="20" fill="${hex}"/>
      <circle cx="26" cy="26" r="20" fill="url(#${uid})"/>
      <ellipse cx="20" cy="17" rx="7" ry="3.5" transform="rotate(-24 20 17)" fill="#ffffff" opacity="${shimmer ? '0.32' : '0.12'}"/>
      ${sparkles}
    </svg>`;
}

export function renderEyelinerPreviewSvg(style: EyelinerStyle, width = 76, height = 38): string {
  let linerSvg = '';
  if (style === 'natural_upper') {
    linerSvg = `<path d="M13 21 Q40 8 65 20" stroke="#120e14" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  } else if (style === 'kajal_waterline') {
    linerSvg = `
      <path d="M13 21 Q40 8 65 20" stroke="#110d14" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M15 22 Q40 33 65 21" stroke="#110d14" stroke-width="3.0" stroke-linecap="round" fill="none"/>
      <path d="M16 22 Q40 34.5 64 21.5" stroke="#1c1420" stroke-width="4.8" stroke-linecap="round" opacity="0.32" fill="none"/>`;
  } else if (style === 'classic_wing') {
    linerSvg = `
      <path d="M13 21 Q40 7 65 19 L74 13 L64 21 Z" fill="#110d14"/>
      <path d="M13 21 Q40 8 65 19.5" stroke="#110d14" stroke-width="3.0" stroke-linecap="round" fill="none"/>`;
  } else if (style === 'bold_wing') {
    linerSvg = `
      <path d="M12 21 Q40 5 64 17 L77 10 L65 21.5 Q40 12 12 21 Z" fill="#0d0a10"/>
      <path d="M16 22.5 Q40 32 64 21" stroke="#141018" stroke-width="1.8" stroke-linecap="round" opacity="0.7" fill="none"/>`;
  } else if (style === 'smokey_kohl') {
    linerSvg = `
      <path d="M12 21 Q40 6 68 18" stroke="#1b1422" stroke-width="8" stroke-linecap="round" opacity="0.45" fill="none"/>
      <path d="M15 22 Q40 34 65 21" stroke="#1b1422" stroke-width="6.5" stroke-linecap="round" opacity="0.42" fill="none"/>
      <path d="M13 21 Q40 8 67 19" stroke="#0f0b12" stroke-width="3.4" stroke-linecap="round" fill="none"/>
      <path d="M15 22 Q40 32.5 64 21" stroke="#0f0b12" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
  }

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 84 42" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <!-- Subtle warm skin almond eye base -->
      <path d="M14 21 Q40 10 65 20 Q40 31 14 21 Z" fill="#f7f1ec" stroke="rgba(220,175,150,0.55)" stroke-width="1"/>
      <circle cx="40" cy="20.5" r="7.5" fill="#46281c"/>
      <circle cx="40" cy="20.5" r="3.6" fill="#120c0c"/>
      <circle cx="37.8" cy="18.2" r="1.7" fill="#ffffff" opacity="0.9"/>
      <path d="M14 21 Q40 10 65 20" stroke="#7d5342" stroke-width="1.2" fill="none" opacity="0.75"/>
      <path d="M14 21 Q40 31 65 20" stroke="#9e705c" stroke-width="1" fill="none" opacity="0.55"/>
      ${linerSvg}
    </svg>`;
}

export function renderLipstickPreviewSvg(
  hex: string,
  finish: LipstickFinish,
  liner = false,
  width = 64,
  height = 36
): string {
  const uid = `lip_${hex.replace('#', '')}_${finish}_${width}`;
  let shineSvg = '';
  if (finish === 'satin') {
    shineSvg = `
      <path d="M23 24 Q36 28.5 49 24" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" opacity="0.34" fill="none"/>
      <ellipse cx="29" cy="14" rx="5" ry="1.4" fill="#ffffff" opacity="0.20"/>`;
  } else if (finish === 'glossy') {
    shineSvg = `
      <path d="M22 23.5 Q36 29.5 50 23.5" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round" opacity="0.62" fill="none"/>
      <ellipse cx="28" cy="13.5" rx="6.5" ry="1.8" fill="#ffffff" opacity="0.48"/>
      <ellipse cx="44" cy="13.5" rx="5.0" ry="1.5" fill="#ffffff" opacity="0.38"/>
      <circle cx="45" cy="24.5" r="1.6" fill="#ffffff" opacity="0.88"/>`;
  } else {
    // Velvet matte soft highlight
    shineSvg = `<path d="M26 24.5 Q36 27 46 24.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.12" fill="none"/>`;
  }

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 72 40" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <defs>
        <linearGradient id="${uid}" x1="36" y1="7" x2="36" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="${hex}"/>
          <stop offset="48%" stop-color="#1a060c" stop-opacity="0.28"/>
          <stop offset="56%" stop-color="${hex}"/>
          <stop offset="100%" stop-color="#14040a" stop-opacity="0.35"/>
        </linearGradient>
      </defs>
      <!-- Upper lip -->
      <path d="M8 20 Q20 8 30 10 Q36 13 42 10 Q52 8 64 20 Q50 21 36 19.5 Q22 21 8 20 Z"
        fill="${hex}" stroke="${liner ? '#2b0912' : 'rgba(255,255,255,0.2)'}" stroke-width="${liner ? '1.8' : '0.8'}"/>
      <!-- Lower lip -->
      <path d="M10 20.5 Q36 19 62 20.5 Q52 33 36 33 Q20 33 10 20.5 Z"
        fill="${hex}" stroke="${liner ? '#2b0912' : 'rgba(255,255,255,0.18)'}" stroke-width="${liner ? '1.8' : '0.8'}"/>
      <!-- Depth shading -->
      <path d="M8 20 Q20 8 30 10 Q36 13 42 10 Q52 8 64 20 Q52 33 36 33 Q20 33 8 20 Z" fill="url(#${uid})" opacity="0.45"/>
      <!-- Center lip crease -->
      <path d="M12 20.2 Q36 21.8 60 20.2" stroke="rgba(25,5,10,0.45)" stroke-width="1.2" fill="none"/>
      ${shineSvg}
    </svg>`;
}

export function renderBlushPreviewSvg(hex: string, size = 44): string {
  const uid = `bl_${hex.replace('#', '')}_${size}`;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <defs>
        <radialGradient id="${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${hex}" stop-opacity="0.96"/>
          <stop offset="68%" stop-color="${hex}" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="${hex}" stop-opacity="0.10"/>
        </radialGradient>
      </defs>
      <circle cx="26" cy="26" r="23" fill="#221936" stroke="rgba(242,196,100,0.48)" stroke-width="1.4"/>
      <circle cx="26" cy="26" r="19" fill="url(#${uid})"/>
      <ellipse cx="20" cy="18" rx="6" ry="3" transform="rotate(-28 20 18)" fill="#ffffff" opacity="0.22"/>
    </svg>`;
}

export function renderHighlighterPreviewSvg(hex: string, size = 44): string {
  const uid = `hl_${hex.replace('#', '')}_${size}`;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <defs>
        <radialGradient id="${uid}" cx="40%" cy="36%" r="65%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98"/>
          <stop offset="45%" stop-color="${hex}" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="#6c5032" stop-opacity="0.82"/>
        </radialGradient>
      </defs>
      <circle cx="26" cy="26" r="23" fill="#1e1730" stroke="rgba(242,196,100,0.62)" stroke-width="1.5"/>
      <circle cx="26" cy="26" r="19" fill="url(#${uid})"/>
      <path d="M26 11 L27.8 22.5 L39 24.5 L27.8 26.5 L26 38 L24.2 26.5 L13 24.5 L24.2 22.5 Z" fill="#ffffff" opacity="0.82"/>
    </svg>`;
}

export function renderIrisPreviewSvg(hex: string, ringHex: string, size = 40): string {
  const uid = `ir_${hex.replace('#', '')}_${size}`;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <defs>
        <radialGradient id="${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="28%" stop-color="#110a08"/>
          <stop offset="48%" stop-color="${hex}"/>
          <stop offset="86%" stop-color="${ringHex}"/>
          <stop offset="100%" stop-color="#090607"/>
        </radialGradient>
      </defs>
      <circle cx="22" cy="22" r="20" fill="url(#${uid})" stroke="rgba(242,196,100,0.45)" stroke-width="1.4"/>
      <circle cx="22" cy="22" r="7.2" fill="#0c0809"/>
      <circle cx="17.5" cy="16.5" r="3.2" fill="#ffffff" opacity="0.9"/>
      <circle cx="26.5" cy="26" r="1.4" fill="#ffffff" opacity="0.55"/>
    </svg>`;
}

export function renderBindiPreviewSvg(design: BindiDesign, colorHex?: string, width = 76, height = 52): string {
  const meta = BINDI_DESIGNS.find((b) => b.id === design);
  const c = colorHex || meta?.defaultColor || '#b8141c';
  let art = '';

  if (design === 'none') {
    art = `<circle cx="40" cy="24" r="9" stroke="rgba(255,255,255,0.28)" stroke-width="1.4" stroke-dasharray="3 2"/>
           <line x1="34" y1="30" x2="46" y2="18" stroke="rgba(255,255,255,0.35)" stroke-width="1.4"/>`;
  } else if (design === 'small_black') {
    art = `<circle cx="40" cy="26" r="3.4" fill="${c}" stroke="rgba(255,255,255,0.25)" stroke-width="0.6"/>`;
  } else if (design === 'round_traditional') {
    art = `
      <circle cx="40" cy="25" r="7.2" fill="${c}"/>
      <ellipse cx="37.8" cy="22.5" rx="2.4" ry="1.4" fill="#ffffff" opacity="0.22"/>`;
  } else if (design === 'tiny_teardrop') {
    art = `
      <path d="M40 13 C40 13 46 22 46 26.5 A6 6 0 1 1 34 26.5 C34 22 40 13 40 13 Z" fill="${c}"/>
      <ellipse cx="38.2" cy="24.5" rx="1.5" ry="2.6" fill="#ffffff" opacity="0.25"/>`;
  } else if (design === 'kerala_traditional') {
    art = `
      <!-- Chandanam vertical sandal stroke + Kumkum dot -->
      <rect x="37.2" y="10" width="5.6" height="19" rx="2.8" fill="#ebd088" stroke="#c8a048" stroke-width="0.8"/>
      <circle cx="40" cy="27.5" r="4.8" fill="#b8141c" stroke="#f2c464" stroke-width="0.6"/>
      <circle cx="38.8" cy="26" r="1.2" fill="#ffffff" opacity="0.32"/>`;
  } else if (design === 'stone_crystal') {
    art = `
      <polygon points="40,14 48,25 40,36 32,25" fill="#eef6ff" stroke="#f2c464" stroke-width="1.2"/>
      <polygon points="40,17 45,25 40,33 35,25" fill="#ffffff"/>
      <path d="M40 10 L41 14 L45 15 L41 16 L40 20 L39 16 L35 15 L39 14 Z" fill="#ffffff" opacity="0.92"/>`;
  } else if (design === 'golden_temple') {
    art = `
      <path d="M40 11 C44 17 47 22 47 27 A7 7 0 1 1 33 27 C33 22 36 17 40 11 Z" fill="#e8b948" stroke="#fff0b8" stroke-width="1"/>
      <circle cx="40" cy="26" r="3.4" fill="#9e1424"/>
      <circle cx="40" cy="9" r="1.5" fill="#fff0b8"/>`;
  } else if (design === 'designer_crescent') {
    art = `
      <path d="M31 23 A9.5 9.5 0 0 0 49 23 A7.8 7.8 0 0 1 31 23 Z" fill="#f2c464" stroke="#fff0b8" stroke-width="0.7"/>
      <circle cx="40" cy="19.5" r="4.2" fill="${c}"/>
      <circle cx="40" cy="12" r="1.5" fill="#fff0b8"/>`;
  } else if (design === 'bridal_ornamental') {
    art = `
      <path d="M40 9 C45 16 49 22 49 27.5 A9 9 0 1 1 31 27.5 C31 22 35 16 40 9 Z" fill="#e6b848" stroke="#fff3c2" stroke-width="1.1"/>
      <path d="M40 13.5 C43.5 18.5 46 22.5 46 27 A6 6 0 1 1 34 27 C34 22.5 36.5 18.5 40 13.5 Z" fill="${c}"/>
      <circle cx="40" cy="27" r="2.2" fill="#f6f8ff"/>
      <circle cx="27" cy="27" r="1.5" fill="#fff3c2"/>
      <circle cx="53" cy="27" r="1.5" fill="#fff3c2"/>
      <circle cx="40" cy="6.5" r="1.7" fill="#fff3c2"/>`;
  }

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 80 50" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <!-- Subtle brow curves at bottom to frame forehead bindi placement -->
      <path d="M10 42 Q23 36 33 40" stroke="rgba(240,210,185,0.28)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="M70 42 Q57 36 47 40" stroke="rgba(240,210,185,0.28)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      ${art}
    </svg>`;
}

export function renderNoseJewelPreviewSvg(
  style: NoseJewelStyle,
  metalId: NoseJewelMetal,
  width = 76,
  height = 52
): string {
  const m = NOSE_JEWEL_METALS.find((x) => x.id === metalId) ?? NOSE_JEWEL_METALS[0];
  const metalColor =
    metalId === 'rose_gold'
      ? '#e8a490'
      : metalId === 'silver'
        ? '#dce4ef'
        : '#f2c458';
  const gemColor =
    metalId === 'ruby'
      ? '#c81c36'
      : metalId === 'emerald'
        ? '#168848'
        : metalId === 'diamond'
          ? '#f4faff'
          : metalColor;

  let art = '';
  if (style === 'none') {
    art = `<circle cx="38" cy="27" r="8" stroke="rgba(255,255,255,0.26)" stroke-width="1.3" stroke-dasharray="3 2"/>
           <line x1="33" y1="32" x2="43" y2="22" stroke="rgba(255,255,255,0.34)" stroke-width="1.3"/>`;
  } else if (style === 'gold_stud') {
    art = `
      <circle cx="38" cy="27" r="4.8" fill="${metalColor}" stroke="#fff2c2" stroke-width="1"/>
      <circle cx="36.5" cy="25.5" r="1.4" fill="#ffffff" opacity="0.72"/>`;
  } else if (style === 'diamond_stud') {
    art = `
      <circle cx="38" cy="27" r="5.5" fill="${metalColor}"/>
      <polygon points="38,21 43,27 38,33 33,27" fill="#f6fbff" stroke="#ffffff" stroke-width="0.9"/>
      <path d="M38 16 L39.2 21 L44 22.2 L39.2 23.4 L38 28 L36.8 23.4 L32 22.2 L36.8 21 Z" fill="#ffffff" opacity="0.86"/>`;
  } else if (style === 'silver_stud') {
    art = `
      <circle cx="38" cy="27" r="4.4" fill="#dce4ef" stroke="#ffffff" stroke-width="1"/>
      <circle cx="36.6" cy="25.6" r="1.5" fill="#ffffff" opacity="0.85"/>`;
  } else if (style === 'floral_pin') {
    const petals = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      const px = (38 + Math.cos(a) * 6.4).toFixed(1);
      const py = (27 + Math.sin(a) * 6.4).toFixed(1);
      return `<circle cx="${px}" cy="${py}" r="2.7" fill="#f6fbff" stroke="${metalColor}" stroke-width="0.9"/>`;
    }).join('');
    art = `
      <circle cx="38" cy="27" r="9.5" fill="${metalColor}" opacity="0.32"/>
      ${petals}
      <circle cx="38" cy="27" r="3.4" fill="${gemColor === metalColor ? '#c81c36' : gemColor}" stroke="${metalColor}" stroke-width="0.9"/>`;
  } else if (style === 'small_ring') {
    art = `
      <circle cx="38" cy="29" r="9.5" stroke="${metalColor}" stroke-width="2.4" fill="none"/>
      <circle cx="45" cy="23" r="2.0" fill="#fff4cc"/>`;
  } else if (style === 'traditional_nath') {
    art = `
      <circle cx="36" cy="29" r="12.5" stroke="${metalColor}" stroke-width="2.3" fill="none"/>
      <circle cx="47.5" cy="25" r="2.5" fill="#faf5e8"/>
      <circle cx="47" cy="32" r="2.8" fill="${gemColor === metalColor ? '#c81c36' : gemColor}"/>
      <circle cx="42" cy="39" r="2.4" fill="#faf5e8"/>`;
  } else if (style === 'bridal_nath') {
    art = `
      <!-- Sweeping pearl-and-gold ear chain -->
      <path d="M45 25 Q58 32 72 15" stroke="${metalColor}" stroke-width="1.6" fill="none" stroke-dasharray="2.5 2"/>
      <circle cx="54" cy="27" r="1.9" fill="#faf5e8"/>
      <circle cx="62" cy="24" r="1.9" fill="#faf5e8"/>
      <circle cx="69" cy="18" r="1.9" fill="#faf5e8"/>
      <!-- Grand bridal nath ring -->
      <circle cx="33" cy="29" r="13.5" stroke="${metalColor}" stroke-width="2.5" fill="none"/>
      <circle cx="45" cy="25" r="3.2" fill="${gemColor === metalColor ? '#c81c36' : gemColor}" stroke="#fff0c2" stroke-width="0.8"/>
      <circle cx="43.5" cy="35" r="2.5" fill="#faf5e8"/>
      <circle cx="37" cy="41" r="2.5" fill="#faf5e8"/>`;
  }

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 80 52" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <!-- Subtle nose silhouette hint -->
      <path d="M34 8 C31 18 24 27 25 34 C26 39 33 41 40 39" stroke="rgba(240,210,185,0.28)" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      ${art}
    </svg>`;
}

export function renderLashPreviewSvg(style: LashStyle): string {
  const count = style === 'natural' ? 6 : style === 'wispy' ? 8 : style === 'full_glam' ? 11 : 10;
  const lashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = 14 + t * 44;
    const baseY = 25 - Math.sin(t * Math.PI) * 7;
    const len =
      style === 'natural'
        ? 6 + Math.sin(t * Math.PI) * 3
        : style === 'wispy'
          ? 7 + (i % 2 === 0 ? 5 : 2)
          : style === 'full_glam'
            ? 10 + Math.sin(t * Math.PI) * 5
            : 6 + t * 11; // winged flares outward
    const dx = (t - 0.35) * (style === 'winged' ? 10 : 6);
    const w = style === 'full_glam' ? 2.1 : style === 'winged' ? 1.8 : 1.3;
    lashes.push(
      `<path d="M${x.toFixed(1)} ${baseY.toFixed(1)} Q${(x + dx * 0.4).toFixed(1)} ${(baseY - len * 0.6).toFixed(1)} ${(x + dx).toFixed(1)} ${(baseY - len).toFixed(1)}" stroke="#f8efe2" stroke-width="${w}" stroke-linecap="round" fill="none"/>`
    );
  }
  return `
    <svg width="70" height="32" viewBox="0 0 72 34" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <path d="M12 26 Q36 16 60 25" stroke="#f2c464" stroke-width="1.6" stroke-linecap="round" fill="none"/>
      ${lashes.join('')}
    </svg>`;
}

export function renderBrowPreviewSvg(shape: EyebrowShapePreset, hex: string): string {
  const paths: Record<EyebrowShapePreset, { d: string; w: number }> = {
    natural_thick: { d: 'M10 22 Q32 10 62 18', w: 5.0 },
    soft_arched: { d: 'M10 23 Q38 7 62 19', w: 4.0 },
    straight: { d: 'M10 19 Q36 16 62 17', w: 4.4 },
    rounded: { d: 'M10 23 Q36 10 62 22', w: 4.2 },
    thin: { d: 'M10 22 Q38 10 62 19', w: 2.3 },
    defined: { d: 'M10 23 L42 10 L62 19', w: 4.4 },
    feathered: { d: 'M10 21 Q34 11 62 18', w: 5.8 },
  };
  const cfg = paths[shape] ?? paths.natural_thick;
  return `
    <svg width="68" height="28" viewBox="0 0 72 30" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <path d="${cfg.d}" stroke="${hex}" stroke-width="${cfg.w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="${cfg.d}" stroke="rgba(255,240,215,0.28)" stroke-width="0.9" stroke-linecap="round" fill="none"/>
    </svg>`;
}

export function renderEyeShapePreviewSvg(shape: EyeShapePreset): string {
  const paths: Record<EyeShapePreset, string> = {
    natural_almond: 'M12 18 Q36 7 60 18 Q36 28 12 18 Z',
    large_expressive: 'M11 18 Q36 3 61 18 Q36 32 11 18 Z',
    soft_round: 'M15 18 Q36 4 57 18 Q36 32 15 18 Z',
    elongated: 'M7 18 Q36 9 65 18 Q36 26 7 18 Z',
    soft_lifted: 'M12 20 Q36 9 62 13 Q38 27 12 20 Z',
  };
  return `
    <svg width="68" height="32" viewBox="0 0 72 34" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <path d="${paths[shape] ?? paths.natural_almond}" fill="rgba(255,248,242,0.18)" stroke="#f6d58e" stroke-width="1.6"/>
      <circle cx="36" cy="18" r="6" fill="#5e3a28"/>
      <circle cx="36" cy="18" r="2.8" fill="#120c0c"/>
      <circle cx="34.2" cy="16.2" r="1.2" fill="#ffffff"/>
    </svg>`;
}

export function renderLipShapePreviewSvg(shape: LipShapePreset): string {
  const shapes: Record<LipShapePreset, string> = {
    natural_sishna: 'M12 18 Q24 10 32 12 Q36 14 40 12 Q48 10 60 18 Q48 27 36 27 Q24 27 12 18 Z',
    soft_full: 'M10 18 Q24 7 32 9 Q36 12 40 9 Q48 7 62 18 Q50 31 36 31 Q22 31 10 18 Z',
    cupids_bow: 'M12 19 Q23 7 31 9 L36 15 L41 9 Q49 7 60 19 Q48 27 36 27 Q24 27 12 19 Z',
    delicate: 'M15 18 Q26 12 33 13.5 Q36 15 39 13.5 Q46 12 57 18 Q46 24.5 36 24.5 Q26 24.5 15 18 Z',
  };
  return `
    <svg width="68" height="32" viewBox="0 0 72 34" fill="none" xmlns="http://www.w3.org/2000/svg" class="bs-preview-svg">
      <path d="${shapes[shape] ?? shapes.natural_sishna}" fill="rgba(218,112,130,0.55)" stroke="#f6d58e" stroke-width="1.4"/>
      <path d="M16 18.2 Q36 19.6 56 18.2" stroke="rgba(255,240,235,0.45)" stroke-width="1"/>
    </svg>`;
}

/**
 * Renders a compact visual makeup palette strip for each full Makeup Look Preset card:
 * Eyeshadow pan + Eyeliner diagram + Blush glow + Lipstick lip swatch + Bindi + Nose jewel.
 */
export function renderMakeupPresetPreviewHtml(preset: MakeupLookPreset): string {
  const p = preset.patch;
  const shadow = EYESHADOW_COLORS.find((c) => c.id === (p.eyeshadowColor ?? 'soft_brown')) ?? EYESHADOW_COLORS[0];
  const lip = LIPSTICK_COLORS.find((c) => c.id === (p.lipstickColor ?? 'natural_pink')) ?? LIPSTICK_COLORS[0];
  const blush = BLUSH_COLORS.find((c) => c.id === (p.blushColor ?? 'soft_rose')) ?? BLUSH_COLORS[0];
  const liner = p.eyelinerStyle ?? 'none';
  const finish = p.lipstickFinish ?? 'satin';
  const bindi = p.bindiDesign ?? 'none';
  const nose = p.noseJewelStyle ?? 'none';
  const metal = p.noseJewelMetal ?? 'yellow_gold';

  const shadowOff = (p.eyeshadowIntensity ?? 0) < 0.05;
  const blushOff = (p.blushIntensity ?? 0) < 0.05;
  const lipOff = (p.lipstickIntensity ?? 0) < 0.05;

  return `
    <div class="bs-preset-strip">
      <div class="bs-preset-chip" title="Eyeshadow: ${shadowOff ? 'Natural' : shadow.name}">
        ${renderEyeshadowPreviewSvg(shadowOff ? '#c69e86' : shadow.hex, !shadowOff && Boolean(shadow.shimmer), 30)}
        <span>Shadow</span>
      </div>
      <div class="bs-preset-chip" title="Eyeliner: ${liner}">
        ${renderEyelinerPreviewSvg(liner, 46, 26)}
        <span>Liner</span>
      </div>
      <div class="bs-preset-chip" title="Blush: ${blushOff ? 'Natural' : blush.name}">
        ${renderBlushPreviewSvg(blushOff ? '#d8a694' : blush.hex, 30)}
        <span>Blush</span>
      </div>
      <div class="bs-preset-chip" title="Lips: ${lipOff ? 'Natural' : `${lip.name} (${finish})`}">
        ${renderLipstickPreviewSvg(lipOff ? '#c88084' : lip.hex, finish, Boolean(p.lipLinerEnabled), 44, 26)}
        <span>${lipOff ? 'Natural' : finish[0].toUpperCase() + finish.slice(1)}</span>
      </div>
      ${
        bindi !== 'none'
          ? `<div class="bs-preset-chip" title="Bindi">
              ${renderBindiPreviewSvg(bindi, p.bindiColor, 36, 26)}
              <span>Bindi</span>
            </div>`
          : ''
      }
      ${
        nose !== 'none'
          ? `<div class="bs-preset-chip" title="Nose Jewel">
              ${renderNoseJewelPreviewSvg(nose, metal, 36, 26)}
              <span>Nose</span>
            </div>`
          : ''
      }
    </div>
  `;
}
