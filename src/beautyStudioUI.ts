import {
  BEAUTY_CATEGORIES,
  BINDI_COLORS,
  BINDI_DESIGNS,
  BLUSH_COLORS,
  DEFAULT_BEAUTY_STATE,
  EYEBROW_COLORS,
  EYEBROW_SHAPES,
  EYELINER_STYLES,
  EYESHADOW_COLORS,
  EYE_SHAPE_PRESETS,
  HIGHLIGHTER_COLORS,
  IRIS_COLORS,
  LASH_STYLES,
  LIPSTICK_COLORS,
  LIP_SHAPE_PRESETS,
  MAKEUP_LOOK_PRESETS,
  NOSE_JEWEL_METALS,
  NOSE_JEWEL_STYLES,
  SKIN_TONES,
  type BeautyCategory,
  type BeautyMarkPlacement,
  type BeautyState,
  type FacialExpression,
  type LipstickFinish,
  type SavedBeautyLook,
  type SkinUndertone,
} from './beautyCatalog';
import {
  renderBindiPreviewSvg,
  renderBlushPreviewSvg,
  renderBrowPreviewSvg,
  renderEyeShapePreviewSvg,
  renderEyelinerPreviewSvg,
  renderEyeshadowPreviewSvg,
  renderHighlighterPreviewSvg,
  renderIrisPreviewSvg,
  renderLashPreviewSvg,
  renderLipShapePreviewSvg,
  renderLipstickPreviewSvg,
  renderMakeupPresetPreviewHtml,
  renderNoseJewelPreviewSvg,
} from './beautyPreviews';

export interface BeautyStudioViewModel {
  category: BeautyCategory;
  draft: BeautyState;
  savedLooks: SavedBeautyLook[];
  camPreset: string;
  expression: FacialExpression;
  comparingOriginal: boolean;
  lookNameInput: string;
}

export interface BeautyStudioHandlers {
  onSelectCategory(cat: BeautyCategory): void;
  onPatchDraft(patch: Partial<BeautyState>, rerender?: boolean): void;
  onResetCategory(): void;
  onResetDefaultSishna(): void;
  onToggleCompare(): void;
  onCamera(action: string): void;
  onExpression(expr: FacialExpression): void;
  onSaveLook(name: string): void;
  onLoadLook(lookId: string): void;
  onDeleteLook(lookId: string): void;
  onUpdateLookName(val: string): void;
  onJumpHairStudio(): void;
  onJumpAccessoryStudio(): void;
  onApply(): void;
  onCancel(): void;
  onClose(): void;
}

function sliderRow(
  id: string,
  label: string,
  value: number,
  min: number,
  max: number,
  step: number,
  display: string
): string {
  return `
    <div class="bs-slider-row">
      <div class="bs-slider-head">
        <span>${label}</span>
        <span class="bs-slider-val" data-bs-val="${id}">${display}</span>
      </div>
      <input type="range" class="bs-range interactive" data-bs-slider="${id}" min="${min}" max="${max}" step="${step}" value="${value}" />
    </div>
  `;
}

function pctDisplay(v: number): string {
  return `${Math.round(v * 100)}%`;
}

function signedDisplay(v: number): string {
  const n = Math.round(v * 100);
  return n > 0 ? `+${n}` : `${n}`;
}

export function resetBeautyCategoryPatch(cat: BeautyCategory): Partial<BeautyState> {
  const d = DEFAULT_BEAUTY_STATE;
  switch (cat) {
    case 'face_shape':
      return {
        faceWidth: d.faceWidth,
        cheekFullness: d.cheekFullness,
        cheekboneDef: d.cheekboneDef,
        jawWidth: d.jawWidth,
        chinShape: d.chinShape,
        chinLength: d.chinLength,
        forehead: d.forehead,
      };
    case 'eyes':
      return {
        eyeShape: d.eyeShape,
        irisColor: d.irisColor,
        eyeSize: d.eyeSize,
        eyeSpacing: d.eyeSpacing,
        eyeTilt: d.eyeTilt,
        lashStyle: d.lashStyle,
        lashLength: d.lashLength,
        lashThickness: d.lashThickness,
      };
    case 'eyebrows':
      return {
        browShape: d.browShape,
        browColor: d.browColor,
        browThickness: d.browThickness,
        browHeight: d.browHeight,
        browIntensity: d.browIntensity,
      };
    case 'eye_makeup':
      return {
        eyeshadowColor: d.eyeshadowColor,
        eyeshadowIntensity: d.eyeshadowIntensity,
        eyelinerStyle: d.eyelinerStyle,
        eyelinerIntensity: d.eyelinerIntensity,
      };
    case 'nose':
      return {
        noseWidth: d.noseWidth,
        noseBridge: d.noseBridge,
        noseTip: d.noseTip,
      };
    case 'lips':
      return {
        lipShape: d.lipShape,
        lipUpperFullness: d.lipUpperFullness,
        lipLowerFullness: d.lipLowerFullness,
        lipstickColor: d.lipstickColor,
        lipstickFinish: d.lipstickFinish,
        lipstickIntensity: d.lipstickIntensity,
        lipLinerEnabled: d.lipLinerEnabled,
      };
    case 'skin':
      return {
        skinTone: d.skinTone,
        skinUndertone: d.skinUndertone,
        skinBrightness: d.skinBrightness,
        blushColor: d.blushColor,
        blushIntensity: d.blushIntensity,
        highlighterColor: d.highlighterColor,
        highlighterIntensity: d.highlighterIntensity,
        contourIntensity: d.contourIntensity,
        frecklesIntensity: d.frecklesIntensity,
        beautyMark: d.beautyMark,
      };
    case 'bindi':
      return {
        bindiDesign: d.bindiDesign,
        bindiColor: d.bindiColor,
        bindiSize: d.bindiSize,
        bindiYOffset: d.bindiYOffset,
      };
    case 'nose_jewellery':
      return {
        noseJewelStyle: d.noseJewelStyle,
        noseJewelMetal: d.noseJewelMetal,
        noseJewelSide: d.noseJewelSide,
      };
    default:
      return { ...d };
  }
}

export function buildBeautyCategoryControlsHtml(vm: BeautyStudioViewModel): string {
  const s = vm.draft;

  let controlsHtml = '';

  if (vm.category === 'makeup_presets') {
    controlsHtml = `
      <div class="hs-section-lbl">Curated Indian &amp; Modern Makeup Looks</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${MAKEUP_LOOK_PRESETS.map(
          (p) => `
          <button class="hs-info-box interactive bs-preset-card" data-bs-makeup-preset="${p.id}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="hs-info-name" style="font-size:12.5px;">✨ ${p.name}</span>
              <span class="hs-ref-zoom-pill">${p.tag}</span>
            </div>
            ${renderMakeupPresetPreviewHtml(p)}
            <div class="hs-info-meta" style="font-size:10.5px;">${p.desc}</div>
          </button>`
        ).join('')}
      </div>
    `;
  } else if (vm.category === 'face_shape') {
    controlsHtml = `
      <div class="hs-section-lbl">Safe Anatomical Facial Proportions</div>
      ${sliderRow('faceWidth', 'Face Width', s.faceWidth, -1, 1, 0.05, signedDisplay(s.faceWidth))}
      ${sliderRow('cheekFullness', 'Cheek Fullness', s.cheekFullness, -1, 1, 0.05, signedDisplay(s.cheekFullness))}
      ${sliderRow('cheekboneDef', 'Cheekbone Definition', s.cheekboneDef, -1, 1, 0.05, signedDisplay(s.cheekboneDef))}
      ${sliderRow('jawWidth', 'Jaw Width', s.jawWidth, -1, 1, 0.05, signedDisplay(s.jawWidth))}
      ${sliderRow('chinShape', 'Chin Shape (Rounded ↔ Pointed)', s.chinShape, -1, 1, 0.05, signedDisplay(s.chinShape))}
      ${sliderRow('chinLength', 'Chin Length', s.chinLength, -1, 1, 0.05, signedDisplay(s.chinLength))}
      ${sliderRow('forehead', 'Forehead Proportion', s.forehead, -1, 1, 0.05, signedDisplay(s.forehead))}
    `;
  } else if (vm.category === 'eyes') {
    controlsHtml = `
      <div class="hs-section-lbl">Eye Shape Presets</div>
      <div class="bs-visual-grid">
        ${EYE_SHAPE_PRESETS.map(
          (e) => `
          <button class="bs-swatch-card interactive ${s.eyeShape === e.id ? 'selected' : ''}" data-bs-eye-shape="${e.id}">
            <div class="bs-swatch-art">${renderEyeShapePreviewSvg(e.id)}</div>
            <div class="bs-swatch-name">${e.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Iris Colour</div>
      <div class="bs-visual-grid cols-3">
        ${IRIS_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.irisColor === c.id ? 'selected' : ''}" data-bs-set="irisColor" data-bs-val="${c.id}" title="${c.name}">
            <div class="bs-swatch-art">${renderIrisPreviewSvg(c.hex, c.ringHex, 38)}</div>
            <div class="bs-swatch-name">${c.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Eye Fine-Tuning</div>
      ${sliderRow('eyeSize', 'Eye Size', s.eyeSize, -1, 1, 0.05, signedDisplay(s.eyeSize))}
      ${sliderRow('eyeSpacing', 'Eye Spacing', s.eyeSpacing, -1, 1, 0.05, signedDisplay(s.eyeSpacing))}
      ${sliderRow('eyeTilt', 'Outer Corner Tilt', s.eyeTilt, -1, 1, 0.05, signedDisplay(s.eyeTilt))}

      <div class="hs-section-lbl">Eyelash Style &amp; Volume</div>
      <div class="bs-visual-grid">
        ${LASH_STYLES.map(
          (l) => `
          <button class="bs-swatch-card interactive ${s.lashStyle === l.id ? 'selected' : ''}" data-bs-lash-style="${l.id}">
            <div class="bs-swatch-art">${renderLashPreviewSvg(l.id)}</div>
            <div class="bs-swatch-name">${l.name}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('lashLength', 'Eyelash Length', s.lashLength, 0.65, 1.55, 0.05, `${Math.round(s.lashLength * 100)}%`)}
      ${sliderRow('lashThickness', 'Eyelash Thickness', s.lashThickness, 0.70, 1.50, 0.05, `${Math.round(s.lashThickness * 100)}%`)}
    `;
  } else if (vm.category === 'eyebrows') {
    const activeBrowHex = EYEBROW_COLORS.find((c) => c.id === s.browColor)?.hex ?? '#241b18';
    const previewBrowHex = activeBrowHex === '#1a1514' ? '#3a2c26' : activeBrowHex;
    controlsHtml = `
      <div class="hs-section-lbl">Eyebrow Shape</div>
      <div class="bs-visual-grid">
        ${EYEBROW_SHAPES.map(
          (b) => `
          <button class="bs-swatch-card interactive ${s.browShape === b.id ? 'selected' : ''}" data-bs-brow-shape="${b.id}">
            <div class="bs-swatch-art bs-art-warm">${renderBrowPreviewSvg(b.id, previewBrowHex)}</div>
            <div class="bs-swatch-name">${b.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Natural Eyebrow Colour</div>
      <div class="bs-visual-grid">
        ${EYEBROW_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.browColor === c.id ? 'selected' : ''}" data-bs-set="browColor" data-bs-val="${c.id}" title="${c.name}" style="flex-direction:row;align-items:center;gap:8px;padding:7px 9px;">
            <span class="swatch-dot" style="background:${c.hex};width:20px;height:20px;flex-shrink:0;"></span>
            <span class="bs-swatch-name" style="text-align:left;">${c.name}</span>
          </button>`
        ).join('')}
      </div>

      ${sliderRow('browHeight', 'Eyebrow Height & Arch', s.browHeight, -1, 1, 0.05, signedDisplay(s.browHeight))}
      ${sliderRow('browThickness', 'Eyebrow Thickness', s.browThickness, -1, 1, 0.05, signedDisplay(s.browThickness))}
      ${sliderRow('browIntensity', 'Brow Pencil Definition', s.browIntensity, 0, 1, 0.05, pctDisplay(s.browIntensity))}
    `;
  } else if (vm.category === 'eye_makeup') {
    controlsHtml = `
      <div class="hs-section-lbl">Eyeshadow Palette &amp; Finish</div>
      <div class="bs-visual-grid">
        ${EYESHADOW_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.eyeshadowColor === c.id ? 'selected' : ''}" data-bs-eyeshadow="${c.id}" title="${c.name}">
            <div class="bs-swatch-art">${renderEyeshadowPreviewSvg(c.hex, Boolean(c.shimmer), 46)}</div>
            <div class="bs-swatch-name">${c.name}</div>
            <div class="bs-swatch-tag">${c.shimmer ? '✨ Shimmer' : 'Velvet Matte'}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('eyeshadowIntensity', 'Eyeshadow Intensity', s.eyeshadowIntensity, 0, 1, 0.05, pctDisplay(s.eyeshadowIntensity))}

      <div class="hs-section-lbl">Eyeliner &amp; Kajal Style</div>
      <div class="bs-visual-grid">
        ${EYELINER_STYLES.map(
          (e) => `
          <button class="bs-swatch-card interactive ${s.eyelinerStyle === e.id ? 'selected' : ''}" data-bs-set="eyelinerStyle" data-bs-val="${e.id}">
            <div class="bs-swatch-art bs-art-warm">${renderEyelinerPreviewSvg(e.id, 78, 38)}</div>
            <div class="bs-swatch-name">${e.name}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('eyelinerIntensity', 'Eyeliner / Kajal Intensity', s.eyelinerIntensity, 0, 1, 0.05, pctDisplay(s.eyelinerIntensity))}
    `;
  } else if (vm.category === 'nose') {
    controlsHtml = `
      <div class="hs-section-lbl">Proportionate Nose Refinements</div>
      ${sliderRow('noseWidth', 'Nose Width', s.noseWidth, -1, 1, 0.05, signedDisplay(s.noseWidth))}
      ${sliderRow('noseBridge', 'Nose Bridge Height', s.noseBridge, -1, 1, 0.05, signedDisplay(s.noseBridge))}
      ${sliderRow('noseTip', 'Nose Tip Definition', s.noseTip, -1, 1, 0.05, signedDisplay(s.noseTip))}
    `;
  } else if (vm.category === 'lips') {
    const activeLipHex = LIPSTICK_COLORS.find((c) => c.id === s.lipstickColor)?.hex ?? '#c46a72';
    const finishes: Array<{ id: LipstickFinish; label: string; tag: string }> = [
      { id: 'matte', label: 'Matte', tag: 'Velvet Soft' },
      { id: 'satin', label: 'Satin', tag: 'Creamy Sheen' },
      { id: 'glossy', label: 'Glossy', tag: 'Mirror Shine' },
    ];
    controlsHtml = `
      <div class="hs-section-lbl">Lipstick Shade (${s.lipstickFinish.toUpperCase()})</div>
      <div class="bs-visual-grid cols-3">
        ${LIPSTICK_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.lipstickColor === c.id ? 'selected' : ''}" data-bs-lipstick="${c.id}" title="${c.name}">
            <div class="bs-swatch-art">${renderLipstickPreviewSvg(c.hex, s.lipstickFinish, s.lipLinerEnabled, 60, 34)}</div>
            <div class="bs-swatch-name">${c.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Lipstick Finish &amp; Liner</div>
      <div class="bs-visual-grid cols-3">
        ${finishes
          .map(
            (f) => `
          <button class="bs-swatch-card interactive ${s.lipstickFinish === f.id ? 'selected' : ''}" data-bs-set="lipstickFinish" data-bs-val="${f.id}">
            <div class="bs-swatch-art">${renderLipstickPreviewSvg(activeLipHex, f.id, s.lipLinerEnabled, 56, 32)}</div>
            <div class="bs-swatch-name">${f.label}</div>
            <div class="bs-swatch-tag">${f.tag}</div>
          </button>`
          )
          .join('')}
      </div>
      <button class="hs-cat-btn interactive ${s.lipLinerEnabled ? 'active' : ''}" id="bs-toggle-lipliner" style="width:100%;text-align:center;">
        Defined Lip Liner: ${s.lipLinerEnabled ? 'ON ✓' : 'OFF'}
      </button>
      ${sliderRow('lipstickIntensity', 'Lipstick Intensity', s.lipstickIntensity, 0, 1, 0.05, pctDisplay(s.lipstickIntensity))}

      <div class="hs-section-lbl">Lip Shape</div>
      <div class="bs-visual-grid">
        ${LIP_SHAPE_PRESETS.map(
          (l) => `
          <button class="bs-swatch-card interactive ${s.lipShape === l.id ? 'selected' : ''}" data-bs-lip-shape="${l.id}">
            <div class="bs-swatch-art">${renderLipShapePreviewSvg(l.id)}</div>
            <div class="bs-swatch-name">${l.name}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('lipUpperFullness', 'Upper Lip Fullness', s.lipUpperFullness, -1, 1, 0.05, signedDisplay(s.lipUpperFullness))}
      ${sliderRow('lipLowerFullness', 'Lower Lip Fullness', s.lipLowerFullness, -1, 1, 0.05, signedDisplay(s.lipLowerFullness))}
    `;
  } else if (vm.category === 'skin') {
    const undertones: Array<{ id: SkinUndertone; label: string }> = [
      { id: 'warm', label: 'Warm' },
      { id: 'neutral', label: 'Neutral' },
      { id: 'cool', label: 'Cool' },
    ];
    const marks: Array<{ id: BeautyMarkPlacement; label: string }> = [
      { id: 'none', label: 'None' },
      { id: 'left_cheek', label: 'Left Cheek' },
      { id: 'right_cheek', label: 'Right Cheek' },
      { id: 'near_lip', label: 'Near Lip' },
      { id: 'above_brow', label: 'Above Brow' },
    ];
    controlsHtml = `
      <div class="hs-section-lbl">Blush Shades</div>
      <div class="bs-visual-grid cols-3">
        ${BLUSH_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.blushColor === c.id ? 'selected' : ''}" data-bs-blush="${c.id}" title="${c.name}">
            <div class="bs-swatch-art">${renderBlushPreviewSvg(c.hex, 42)}</div>
            <div class="bs-swatch-name">${c.name}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('blushIntensity', 'Blush Intensity', s.blushIntensity, 0, 1, 0.05, pctDisplay(s.blushIntensity))}

      <div class="hs-section-lbl">Highlighter &amp; Contour</div>
      <div class="bs-visual-grid cols-3">
        ${HIGHLIGHTER_COLORS.map(
          (c) => `
          <button class="bs-swatch-card interactive ${s.highlighterColor === c.id ? 'selected' : ''}" data-bs-highlight="${c.id}" title="${c.name}">
            <div class="bs-swatch-art">${renderHighlighterPreviewSvg(c.hex, 42)}</div>
            <div class="bs-swatch-name">${c.name}</div>
          </button>`
        ).join('')}
      </div>
      ${sliderRow('highlighterIntensity', 'Highlighter Glow', s.highlighterIntensity, 0, 1, 0.05, pctDisplay(s.highlighterIntensity))}
      ${sliderRow('contourIntensity', 'Contour & Bronzer', s.contourIntensity, 0, 1, 0.05, pctDisplay(s.contourIntensity))}

      <div class="hs-section-lbl">Natural Indian Skin Tone</div>
      <div class="bs-visual-grid cols-3">
        ${SKIN_TONES.map(
          (t) => `
          <button class="bs-swatch-card interactive ${s.skinTone === t.id ? 'selected' : ''}" data-bs-set="skinTone" data-bs-val="${t.id}" title="${t.name}">
            <span class="swatch-dot" style="background:radial-gradient(circle at 35% 30%, #fff4eb 0%, ${t.hex} 48%, ${t.hex} 100%);width:30px;height:30px;"></span>
            <div class="bs-swatch-name">${t.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Undertone</div>
      <div class="hs-cat-list">
        ${undertones
          .map((u) => `<button class="hs-cat-btn interactive ${s.skinUndertone === u.id ? 'active' : ''}" data-bs-set="skinUndertone" data-bs-val="${u.id}">${u.label}</button>`)
          .join('')}
      </div>
      ${sliderRow('skinBrightness', 'Complexion Radiance', s.skinBrightness, -0.14, 0.10, 0.01, signedDisplay(s.skinBrightness * 5))}

      <div class="hs-section-lbl">Skin Details</div>
      ${sliderRow('frecklesIntensity', 'Natural Freckles', s.frecklesIntensity, 0, 1, 0.05, pctDisplay(s.frecklesIntensity))}
      <div class="hs-cat-list">
        ${marks
          .map((m) => `<button class="hs-cat-btn interactive ${s.beautyMark === m.id ? 'active' : ''}" data-bs-set="beautyMark" data-bs-val="${m.id}">${m.label}</button>`)
          .join('')}
      </div>
    `;
  } else if (vm.category === 'bindi') {
    controlsHtml = `
      <div class="hs-section-lbl">3D Forehead Bindi Designs</div>
      <div class="bs-visual-grid">
        ${BINDI_DESIGNS.map((b) => {
          const isWorn = s.bindiDesign === b.id;
          const previewCol = isWorn ? s.bindiColor : b.defaultColor;
          return `
          <button class="bs-swatch-card interactive ${isWorn ? 'selected' : ''}" data-bs-bindi="${b.id}">
            <div class="bs-swatch-art bs-art-velvet">
              ${renderBindiPreviewSvg(b.id, previewCol, 76, 48)}
              ${isWorn ? '<span class="jw-badge worn">WORN ✓</span>' : ''}
            </div>
            <div class="bs-swatch-name">${b.name}</div>
            <div class="bs-swatch-tag">${b.tag}</div>
          </button>`;
        }).join('')}
      </div>

      <div class="hs-section-lbl">Bindi Colour</div>
      <div class="hs-color-row">
        ${BINDI_COLORS.map(
          (c) => `<button class="hs-color-btn interactive ${s.bindiColor.toLowerCase() === c.hex.toLowerCase() ? 'active' : ''}" data-bs-set="bindiColor" data-bs-val="${c.hex}" style="background:${c.hex};" title="${c.name}"></button>`
        ).join('')}
      </div>
      ${sliderRow('bindiSize', 'Bindi Size', s.bindiSize, 0.65, 1.65, 0.05, `${Math.round(s.bindiSize * 100)}%`)}
      ${sliderRow('bindiYOffset', 'Forehead Position (Low ↔ High)', s.bindiYOffset, -1, 1, 0.05, signedDisplay(s.bindiYOffset))}
    `;
  } else if (vm.category === 'nose_jewellery') {
    controlsHtml = `
      <div class="hs-section-lbl">3D Nose Studs, Pins &amp; Nath</div>
      <div class="bs-visual-grid">
        ${NOSE_JEWEL_STYLES.map((n) => {
          const isWorn = s.noseJewelStyle === n.id;
          return `
          <button class="bs-swatch-card interactive ${isWorn ? 'selected' : ''}" data-bs-set="noseJewelStyle" data-bs-val="${n.id}">
            <div class="bs-swatch-art bs-art-velvet">
              ${renderNoseJewelPreviewSvg(n.id, s.noseJewelMetal, 76, 48)}
              ${isWorn ? '<span class="jw-badge worn">WORN ✓</span>' : ''}
            </div>
            <div class="bs-swatch-name">${n.name}</div>
            <div class="bs-swatch-tag">${n.tag}</div>
          </button>`;
        }).join('')}
      </div>

      <div class="hs-section-lbl">Metal &amp; Gemstone</div>
      <div class="bs-visual-grid cols-3">
        ${NOSE_JEWEL_METALS.map(
          (m) => `
          <button class="bs-swatch-card interactive ${s.noseJewelMetal === m.id ? 'selected' : ''}" data-bs-set="noseJewelMetal" data-bs-val="${m.id}" title="${m.name}" style="padding:6px;">
            <span class="swatch-dot" style="background:${m.swatch};width:22px;height:22px;"></span>
            <div class="bs-swatch-name" style="font-size:10px;">${m.name}</div>
          </button>`
        ).join('')}
      </div>

      <div class="hs-section-lbl">Placement</div>
      <div class="hs-cat-list">
        <button class="hs-cat-btn interactive ${s.noseJewelSide === 'left' ? 'active' : ''}" data-bs-set="noseJewelSide" data-bs-val="left">Left Nostril (Traditional)</button>
        <button class="hs-cat-btn interactive ${s.noseJewelSide === 'right' ? 'active' : ''}" data-bs-set="noseJewelSide" data-bs-val="right">Right Nostril</button>
      </div>
    `;
  } else if (vm.category === 'saved_looks') {
    controlsHtml = `
      <div class="hs-section-lbl">Save Current Custom Look</div>
      <div style="display:flex;gap:6px;">
        <input type="text" id="bs-look-name-input" class="hs-search interactive" maxlength="26" placeholder="e.g. Festive Onam Glow…" value="${vm.lookNameInput.replace(/"/g, '&quot;')}" />
        <button class="hs-apply-btn interactive" id="bs-save-look-btn" style="flex:0 0 auto;padding:8px 12px;">Save</button>
      </div>

      <div class="hs-section-lbl" style="margin-top:4px;">Saved Looks (${vm.savedLooks.length})</div>
      ${
        vm.savedLooks.length === 0
          ? '<div class="hs-info-meta" style="padding:8px 0;">No custom looks saved yet. Style Sishna and save your favourite combinations!</div>'
          : `<div style="display:flex;flex-direction:column;gap:7px;">
              ${vm.savedLooks
                .map(
                  (lk) => `
                <div class="hs-info-box" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;">
                  <div>
                    <div class="hs-info-name" style="font-size:12.5px;">${lk.name}</div>
                    <div class="hs-info-meta" style="font-size:10px;">Custom Beauty Preset</div>
                  </div>
                  <div style="display:flex;gap:5px;">
                    <button class="hs-cat-btn interactive active" data-bs-load-look="${lk.id}">Load</button>
                    <button class="hs-cat-btn interactive" data-bs-del-look="${lk.id}">✕</button>
                  </div>
                </div>`
                )
                .join('')}
            </div>`
      }
    `;
  }

  return controlsHtml;
}

export function buildBeautyStudioHtml(vm: BeautyStudioViewModel): string {
  const catMeta = BEAUTY_CATEGORIES.find((c) => c.id === vm.category) ?? BEAUTY_CATEGORIES[0];
  const controlsHtml = buildBeautyCategoryControlsHtml(vm);

  return `
    <div class="hair-studio-shell" aria-label="Sishna 3D Face & Beauty Studio">
      <div class="hair-studio-main">
        <!-- LEFT PANEL: Categories, Quick Studio Links & Original Sishna Preservation -->
        <aside class="hs-panel hs-left interactive">
          <div class="hs-head">
            <h2 class="hs-title">BEAUTY STUDIO</h2>
            <button class="hs-cancel-btn interactive" id="bs-back-wardrobe" style="padding:5px 9px;font-size:11px;">← Wardrobe</button>
          </div>
          <div class="hs-body" data-scroll-key="bs:left">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
              <button class="hs-cat-btn interactive" id="bs-jump-hair" style="text-align:center;">✨ Hairstyles (56)</button>
              <button class="hs-cat-btn interactive" id="bs-jump-acc" style="text-align:center;">💎 Jewellery (62)</button>
            </div>

            <div>
              <div class="hs-section-lbl" style="margin-bottom:6px;">Beauty Categories</div>
              <div class="bs-cat-grid">
                ${BEAUTY_CATEGORIES.map(
                  (c) => `<button class="hs-cat-btn interactive ${vm.category === c.id ? 'active' : ''}" data-bs-cat="${c.id}" style="text-align:left;">${c.icon} ${c.label}</button>`
                ).join('')}
              </div>
            </div>

            <div class="hs-info-box" style="gap:7px;">
              <div class="hs-section-lbl">Character Preservation</div>
              <div class="hs-info-meta">Original approved Sishna face is always preserved &amp; reversible.</div>
              <button class="hs-cat-btn interactive ${vm.comparingOriginal ? 'active' : ''}" id="bs-compare-btn" style="width:100%;text-align:center;">
                ${vm.comparingOriginal ? '👁️ Viewing: ORIGINAL SISHNA' : '👁️ Before / After Compare'}
              </button>
              <button class="hs-cancel-btn interactive" id="bs-reset-all-btn" style="width:100%;padding:7px 10px;font-size:11.5px;">
                ↺ Reset to Default Sishna
              </button>
            </div>
          </div>
        </aside>

        <!-- RIGHT PANEL: Active Category Live Controls -->
        <aside class="hs-panel hs-right interactive">
          <div class="hs-head">
            <h2 class="hs-title">${catMeta.icon} ${catMeta.label.toUpperCase()}</h2>
            <div style="display:flex;align-items:center;gap:6px;">
              <button class="hs-cat-btn interactive" id="bs-reset-cat-btn" style="padding:4px 8px;font-size:10.5px;">Reset</button>
              <button class="close-btn interactive" id="bs-close-btn" aria-label="Close Beauty Studio">✕</button>
            </div>
          </div>
          <div class="hs-body" data-scroll-key="bs:right:${vm.category}">
            ${vm.comparingOriginal ? '<div class="dev-bypass-banner"><span>👁️</span><span><strong>Before View Active:</strong> Showing Original Approved Sishna. Click Compare again to resume editing.</span></div>' : ''}
            ${controlsHtml}
          </div>
          <div class="hs-footer-actions">
            <button class="hs-cancel-btn interactive" id="bs-cancel-btn">Cancel</button>
            <button class="hs-apply-btn interactive" id="bs-apply-btn">Apply &amp; Save</button>
          </div>
        </aside>
      </div>

      <!-- BOTTOM BAR: Face Inspection Cameras, Before/After & Live Facial Expressions -->
      <div class="hs-cam-bar interactive">
        <button class="hs-cam-btn interactive" data-bs-cam="rot_left">⟲</button>
        <button class="hs-cam-btn interactive" data-bs-cam="rot_right">⟳</button>
        <button class="hs-cam-btn interactive ${vm.camPreset === 'closeup' ? 'active' : ''}" data-bs-cam="closeup">Front</button>
        <button class="hs-cam-btn interactive ${vm.camPreset === 'face_left' ? 'active' : ''}" data-bs-cam="face_left">Left Profile</button>
        <button class="hs-cam-btn interactive ${vm.camPreset === 'face_right' ? 'active' : ''}" data-bs-cam="face_right">Right Profile</button>
        <button class="hs-cam-btn interactive ${vm.camPreset === 'face_34' ? 'active' : ''}" data-bs-cam="face_34">3/4 View</button>
        <button class="hs-cam-btn interactive ${vm.camPreset === 'face_macro' ? 'active' : ''}" data-bs-cam="face_macro">Close-Up</button>
        <button class="hs-cam-btn interactive" data-bs-cam="zoom_in">+</button>
        <button class="hs-cam-btn interactive" data-bs-cam="zoom_out">−</button>
        <span style="width:1px;height:18px;background:rgba(242,196,100,0.3);margin:0 2px;"></span>
        <button class="hs-cam-btn interactive ${vm.expression === 'neutral' ? 'active' : ''}" data-bs-expr="neutral">Neutral</button>
        <button class="hs-cam-btn interactive ${vm.expression === 'smile' ? 'active' : ''}" data-bs-expr="smile">Smile</button>
        <button class="hs-cam-btn interactive ${vm.expression === 'happy' ? 'active' : ''}" data-bs-expr="happy">Happy</button>
        <button class="hs-cam-btn interactive ${vm.expression === 'surprised' ? 'active' : ''}" data-bs-expr="surprised">Surprised</button>
        <button class="hs-cam-btn interactive ${vm.expression === 'talk' ? 'active' : ''}" data-bs-expr="talk">Talk</button>
      </div>
    </div>
  `;
}

export function bindBeautyStudioEvents(root: HTMLElement, h: BeautyStudioHandlers): void {
  root.querySelectorAll<HTMLButtonElement>('[data-bs-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      h.onSelectCategory(btn.dataset.bsCat as BeautyCategory);
    });
  });

  root.querySelector('#bs-jump-hair')?.addEventListener('click', () => h.onJumpHairStudio());
  root.querySelector('#bs-jump-acc')?.addEventListener('click', () => h.onJumpAccessoryStudio());
  root.querySelector('#bs-compare-btn')?.addEventListener('click', () => h.onToggleCompare());
  root.querySelector('#bs-reset-all-btn')?.addEventListener('click', () => h.onResetDefaultSishna());
  root.querySelector('#bs-reset-cat-btn')?.addEventListener('click', () => h.onResetCategory());
  root.querySelector('#bs-apply-btn')?.addEventListener('click', () => h.onApply());
  root.querySelector('#bs-cancel-btn')?.addEventListener('click', () => h.onCancel());
  root.querySelector('#bs-back-wardrobe')?.addEventListener('click', () => h.onCancel());
  root.querySelector('#bs-close-btn')?.addEventListener('click', () => h.onClose());

  // Camera & Expression bar
  root.querySelectorAll<HTMLButtonElement>('[data-bs-cam]').forEach((btn) => {
    btn.addEventListener('click', () => h.onCamera(btn.dataset.bsCam!));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-bs-expr]').forEach((btn) => {
    btn.addEventListener('click', () => h.onExpression(btn.dataset.bsExpr as FacialExpression));
  });

  bindBeautyCategoryControlsEvents(root, h);
}

export type BeautyCategoryControlHandlers = Pick<
  BeautyStudioHandlers,
  'onPatchDraft' | 'onUpdateLookName' | 'onSaveLook' | 'onLoadLook' | 'onDeleteLook'
>;

export function bindBeautyCategoryControlsEvents(root: HTMLElement, h: BeautyCategoryControlHandlers): void {
  // Generic property setters
  root.querySelectorAll<HTMLButtonElement>('[data-bs-set]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.bsSet as keyof BeautyState;
      const val = btn.dataset.bsVal!;
      h.onPatchDraft({ [key]: val } as Partial<BeautyState>, true);
    });
  });

  // Auto-raise intensity slightly when user picks a shade while intensity is 0 so they see immediate feedback!
  root.querySelectorAll<HTMLButtonElement>('[data-bs-lipstick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.bsLipstick!;
      const slider = root.querySelector<HTMLInputElement>('[data-bs-slider="lipstickIntensity"]');
      const cur = slider ? parseFloat(slider.value) : 0;
      h.onPatchDraft({ lipstickColor: id, lipstickIntensity: cur < 0.15 ? 0.58 : cur }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-eyeshadow]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.bsEyeshadow!;
      const slider = root.querySelector<HTMLInputElement>('[data-bs-slider="eyeshadowIntensity"]');
      const cur = slider ? parseFloat(slider.value) : 0;
      h.onPatchDraft({ eyeshadowColor: id, eyeshadowIntensity: cur < 0.15 ? 0.45 : cur }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-blush]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.bsBlush!;
      const slider = root.querySelector<HTMLInputElement>('[data-bs-slider="blushIntensity"]');
      const cur = slider ? parseFloat(slider.value) : 0;
      h.onPatchDraft({ blushColor: id, blushIntensity: cur < 0.15 ? 0.38 : cur }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-highlight]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.bsHighlight!;
      const slider = root.querySelector<HTMLInputElement>('[data-bs-slider="highlighterIntensity"]');
      const cur = slider ? parseFloat(slider.value) : 0;
      h.onPatchDraft({ highlighterColor: id, highlighterIntensity: cur < 0.15 ? 0.40 : cur }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-bindi]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.bsBindi!;
      const meta = BINDI_DESIGNS.find((b) => b.id === id);
      if (!meta) return;
      h.onPatchDraft({ bindiDesign: meta.id, bindiColor: meta.defaultColor }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-eye-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = EYE_SHAPE_PRESETS.find((e) => e.id === btn.dataset.bsEyeShape);
      if (!p) return;
      h.onPatchDraft({ eyeShape: p.id, eyeSize: p.size, eyeSpacing: p.spacing, eyeTilt: p.tilt }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-lash-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const l = LASH_STYLES.find((x) => x.id === btn.dataset.bsLashStyle);
      if (!l) return;
      h.onPatchDraft({ lashStyle: l.id, lashLength: l.length, lashThickness: l.thickness }, true);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-brow-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const b = EYEBROW_SHAPES.find((x) => x.id === btn.dataset.bsBrowShape);
      if (!b) return;
      const slider = root.querySelector<HTMLInputElement>('[data-bs-slider="browIntensity"]');
      const cur = slider ? parseFloat(slider.value) : 0;
      h.onPatchDraft(
        {
          browShape: b.id,
          browHeight: b.arch,
          browThickness: b.thick,
          browIntensity: cur < 0.15 ? 0.40 : cur,
        },
        true
      );
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-lip-shape]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const l = LIP_SHAPE_PRESETS.find((x) => x.id === btn.dataset.bsLipShape);
      if (!l) return;
      h.onPatchDraft({ lipShape: l.id, lipUpperFullness: l.upper, lipLowerFullness: l.lower }, true);
    });
  });

  root.querySelector('#bs-toggle-lipliner')?.addEventListener('click', () => {
    const isOn = root.querySelector('#bs-toggle-lipliner')?.classList.contains('active') ?? false;
    h.onPatchDraft({ lipLinerEnabled: !isOn }, true);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bs-makeup-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = MAKEUP_LOOK_PRESETS.find((x) => x.id === btn.dataset.bsMakeupPreset);
      if (!p) return;
      h.onPatchDraft({ ...p.patch }, true);
    });
  });

  // Live sliders (update 3D avatar immediately on 'input' without full DOM teardown so dragging stays buttery 60fps!)
  root.querySelectorAll<HTMLInputElement>('[data-bs-slider]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const key = inp.dataset.bsSlider as keyof BeautyState;
      const num = parseFloat(inp.value);
      const valEl = root.querySelector(`[data-bs-val="${key}"]`);
      if (valEl) {
        if (key === 'skinBrightness') valEl.textContent = signedDisplay(num * 5);
        else if (
          key === 'eyeshadowIntensity' ||
          key === 'eyelinerIntensity' ||
          key === 'lipstickIntensity' ||
          key === 'blushIntensity' ||
          key === 'highlighterIntensity' ||
          key === 'contourIntensity' ||
          key === 'frecklesIntensity' ||
          key === 'browIntensity'
        ) {
          valEl.textContent = pctDisplay(num);
        } else if (key === 'lashLength' || key === 'lashThickness' || key === 'bindiSize') {
          valEl.textContent = `${Math.round(num * 100)}%`;
        } else {
          valEl.textContent = signedDisplay(num);
        }
      }
      h.onPatchDraft({ [key]: num } as Partial<BeautyState>, false);
    });
  });

  // Saved Looks
  const nameInput = root.querySelector<HTMLInputElement>('#bs-look-name-input');
  nameInput?.addEventListener('input', () => {
    h.onUpdateLookName(nameInput.value);
  });
  root.querySelector('#bs-save-look-btn')?.addEventListener('click', () => {
    h.onSaveLook(nameInput?.value.trim() || 'My Sishna Look');
  });
  root.querySelectorAll<HTMLButtonElement>('[data-bs-load-look]').forEach((btn) => {
    btn.addEventListener('click', () => h.onLoadLook(btn.dataset.bsLoadLook!));
  });
  root.querySelectorAll<HTMLButtonElement>('[data-bs-del-look]').forEach((btn) => {
    btn.addEventListener('click', () => h.onDeleteLook(btn.dataset.bsDelLook!));
  });
}
