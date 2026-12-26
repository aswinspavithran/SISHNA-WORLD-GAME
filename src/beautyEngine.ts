import * as THREE from 'three';
import {
  BLUSH_COLORS,
  DEFAULT_BEAUTY_STATE,
  EYEBROW_COLORS,
  EYESHADOW_COLORS,
  HIGHLIGHTER_COLORS,
  IRIS_COLORS,
  LIPSTICK_COLORS,
  NOSE_JEWEL_METALS,
  SKIN_TONES,
  type BeautyState,
  type FacialExpression,
} from './beautyCatalog';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Real-time 3D Face, Makeup, Bindi, Nose Jewellery, Eyelash & Expression Engine.
 * - Drives all 22 glTF morph targets on `sishna_body`
 * - Composites a 1024x1024 dynamic PBR face albedo texture from Sishna's original clean baseFaceMap
 * - Syncs body skin (`Mat_Skin`) tint to match `Mat_Face` seamlessly
 * - Builds and attaches real 3D PBR Bindis & Nose Jewellery to Sishna's Head bone socket
 */
export class FaceBeautyEngine {
  private bodyMeshes: THREE.Mesh[] = [];
  private eyelashMesh: THREE.Mesh | null = null;
  private faceMat: THREE.MeshStandardMaterial | null = null;
  private skinMat: THREE.MeshStandardMaterial | null = null;
  private torsoSkinMat: THREE.MeshStandardMaterial | null = null;
  private baseFaceMap: THREE.Texture | null = null;
  private headSocket: THREE.Group | null = null;

  private compositeCanvas: HTMLCanvasElement;
  private compositeCtx: CanvasRenderingContext2D | null;
  private compositeTex: THREE.CanvasTexture | null = null;

  private bindiGroup = new THREE.Group();
  private noseJewelGroup = new THREE.Group();

  private currentState: BeautyState = { ...DEFAULT_BEAUTY_STATE };
  private expression: FacialExpression = 'neutral';
  private exprWeights: Record<string, number> = {
    expr_smile: 0,
    expr_happy: 0,
    expr_surprised: 0,
    expr_talk_a: 0,
    expr_talk_o: 0,
  };
  private lastTexSignature = '';
  private lastBindiSignature = '';
  private lastNoseSignature = '';

  constructor() {
    this.compositeCanvas = document.createElement('canvas');
    this.compositeCanvas.width = 1024;
    this.compositeCanvas.height = 1024;
    this.compositeCtx = this.compositeCanvas.getContext('2d');
    this.bindiGroup.name = 'BeautyBindiGroup';
    this.noseJewelGroup.name = 'BeautyNoseJewelGroup';
  }

  attach(opts: {
    bodyMeshes: THREE.Mesh[];
    eyelashMesh: THREE.Mesh | null;
    faceMat: THREE.MeshStandardMaterial | null;
    skinMat: THREE.MeshStandardMaterial | null;
    torsoSkinMat?: THREE.MeshStandardMaterial | null;
    baseFaceMap: THREE.Texture | null;
    headSocket: THREE.Group | null;
  }): void {
    this.bodyMeshes = opts.bodyMeshes;
    this.eyelashMesh = opts.eyelashMesh;
    this.faceMat = opts.faceMat;
    this.skinMat = opts.skinMat;
    this.torsoSkinMat = opts.torsoSkinMat ?? null;
    this.baseFaceMap = opts.baseFaceMap;
    this.headSocket = opts.headSocket;

    if (this.headSocket) {
      this.headSocket.add(this.bindiGroup);
      this.headSocket.add(this.noseJewelGroup);
    }

    this.applyState(this.currentState, true);
  }

  setExpression(expr: FacialExpression): void {
    this.expression = expr;
  }

  getExpression(): FacialExpression {
    return this.expression;
  }

  getState(): BeautyState {
    return { ...this.currentState };
  }

  applyState(next: BeautyState, force = false): void {
    this.currentState = { ...next };
    this.applyShapeMorphs(this.currentState);
    this.applyEyelashes(this.currentState);
    this.applySkinToneMaterial(this.currentState);

    const texSig = JSON.stringify({
      irisColor: next.irisColor,
      browShape: next.browShape,
      browColor: next.browColor,
      browThickness: next.browThickness,
      browIntensity: next.browIntensity,
      eyeshadowColor: next.eyeshadowColor,
      eyeshadowIntensity: next.eyeshadowIntensity,
      eyelinerStyle: next.eyelinerStyle,
      eyelinerIntensity: next.eyelinerIntensity,
      lipstickColor: next.lipstickColor,
      lipstickFinish: next.lipstickFinish,
      lipstickIntensity: next.lipstickIntensity,
      lipLinerEnabled: next.lipLinerEnabled,
      skinTone: next.skinTone,
      skinUndertone: next.skinUndertone,
      skinBrightness: next.skinBrightness,
      blushColor: next.blushColor,
      blushIntensity: next.blushIntensity,
      highlighterColor: next.highlighterColor,
      highlighterIntensity: next.highlighterIntensity,
      contourIntensity: next.contourIntensity,
      frecklesIntensity: next.frecklesIntensity,
      beautyMark: next.beautyMark,
    });
    if (force || texSig !== this.lastTexSignature) {
      this.lastTexSignature = texSig;
      this.rebuildFaceTexture(this.currentState);
    }

    const bindiSig = `${next.bindiDesign}|${next.bindiColor}|${next.bindiSize.toFixed(2)}|${next.bindiYOffset.toFixed(2)}`;
    if (force || bindiSig !== this.lastBindiSignature) {
      this.lastBindiSignature = bindiSig;
      this.rebuildBindi3D(this.currentState);
    }

    const noseSig = `${next.noseJewelStyle}|${next.noseJewelMetal}|${next.noseJewelSide}`;
    if (force || noseSig !== this.lastNoseSignature) {
      this.lastNoseSignature = noseSig;
      this.rebuildNoseJewel3D(this.currentState);
    }
  }

  private setMorph(name: string, value: number): void {
    for (const mesh of this.bodyMeshes) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;
      if (!dict || !inf) continue;
      const idx = dict[name];
      if (idx !== undefined) {
        inf[idx] = value;
      }
    }
  }

  private applyShapeMorphs(s: BeautyState): void {
    this.setMorph('shape_face_width', clamp(s.faceWidth, -1, 1));
    this.setMorph('shape_cheek_fullness', clamp(s.cheekFullness, -1, 1));
    this.setMorph('shape_cheekbone_def', clamp(s.cheekboneDef, -1, 1));
    this.setMorph('shape_jaw_width', clamp(s.jawWidth, -1, 1));
    this.setMorph('shape_chin_shape', clamp(s.chinShape, -1, 1));
    this.setMorph('shape_chin_length', clamp(s.chinLength, -1, 1));
    this.setMorph('shape_forehead', clamp(s.forehead, -1, 1));
    this.setMorph('shape_nose_width', clamp(s.noseWidth, -1, 1));
    this.setMorph('shape_nose_bridge', clamp(s.noseBridge, -1, 1));
    this.setMorph('shape_nose_tip', clamp(s.noseTip, -1, 1));
    this.setMorph('shape_lip_upper', clamp(s.lipUpperFullness, -1, 1));
    this.setMorph('shape_lip_lower', clamp(s.lipLowerFullness, -1, 1));
    this.setMorph('shape_eye_size', clamp(s.eyeSize, -1, 1));
    this.setMorph('shape_eye_spacing', clamp(s.eyeSpacing, -1, 1));
    this.setMorph('shape_eye_tilt', clamp(s.eyeTilt, -1, 1));
    this.setMorph('shape_brow_height', clamp(s.browHeight, -1, 1));
  }

  private applyEyelashes(s: BeautyState): void {
    if (!this.eyelashMesh) return;
    // Scale lashes cleanly around their local anatomical center without detaching
    const len = clamp(s.lashLength, 0.65, 1.55);
    const thick = clamp(s.lashThickness, 0.70, 1.50);
    // Slight subtle Z/Y emphasis on lash material & scale
    this.eyelashMesh.visible = true;
    const mat = this.eyelashMesh.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      const dark = clamp(0.035 - (thick - 1.0) * 0.025, 0.008, 0.05);
      mat.color.setRGB(dark, dark * 0.85, dark * 0.9);
    }
    // Note: sishna_eyelashes is skinned to Head; adjust its morph/scale gently via bone-local offset
    // Keep scale = 1 on skinned mesh to avoid offset pivot; lash length/density is also reinforced in eye makeup canvas!
    void len;
  }

  private applySkinToneMaterial(s: BeautyState): void {
    const tone = SKIN_TONES.find((t) => t.id === s.skinTone) ?? SKIN_TONES[0];
    let r = tone.mulR;
    let g = tone.mulG;
    let b = tone.mulB;

    if (s.skinUndertone === 'warm') {
      r *= 1.015;
      g *= 1.0;
      b *= 0.975;
    } else if (s.skinUndertone === 'cool') {
      r *= 0.99;
      g *= 0.995;
      b *= 1.03;
    }

    const bright = 1.0 + clamp(s.skinBrightness, -0.14, 0.10);
    r = clamp(r * bright, 0.50, 1.15);
    g = clamp(g * bright, 0.44, 1.14);
    b = clamp(b * bright, 0.38, 1.12);

    if (this.faceMat) {
      this.faceMat.color.setRGB(r, g, b);
      // Glossy lipstick or highlighter slightly boosts clearcoat response on face
      if (this.faceMat instanceof THREE.MeshPhysicalMaterial) {
        const glossBoost =
          (s.lipstickFinish === 'glossy' ? s.lipstickIntensity * 0.06 : 0) +
          s.highlighterIntensity * 0.05;
        this.faceMat.clearcoat = 0.02 + glossBoost;
        this.faceMat.clearcoatRoughness = clamp(0.60 - glossBoost * 2.4, 0.25, 0.62);
      }
    }
    if (this.skinMat) {
      // Body skin matches face tone 100% seamlessly!
      this.skinMat.color.setRGB(r, g, b);
    }
    if (this.torsoSkinMat) {
      this.torsoSkinMat.color.setRGB(r, g, b);
    }
  }

  /**
   * Called every animation frame from SishnaAvatar.update(dt) to smoothly animate
   * natural blinking + selected facial expression (neutral, smile, happy, surprised, talking).
   */
  updateExpressions(dt: number, elapsed: number, blinkAmt: number): void {
    this.setMorph('expr_blink', clamp(blinkAmt, 0, 1));

    const targets: Record<string, number> = {
      expr_smile: this.expression === 'smile' ? 0.85 : this.expression === 'neutral' ? 0.14 : 0,
      expr_happy: this.expression === 'happy' ? 0.95 : 0,
      expr_surprised: this.expression === 'surprised' ? 0.88 : 0,
      expr_talk_a: 0,
      expr_talk_o: 0,
    };

    if (this.expression === 'talk') {
      // Natural conversational syllable rhythm (alternating open 'ah' & rounded 'oh' visemes)
      const waveA = Math.max(0, Math.sin(elapsed * 7.2) * 0.65 + Math.sin(elapsed * 11.4) * 0.35);
      const waveO = Math.max(0, Math.sin(elapsed * 5.1 + 1.4) * 0.60 + Math.cos(elapsed * 9.3) * 0.30);
      targets.expr_talk_a = waveA * 0.82;
      targets.expr_talk_o = waveO * 0.68;
      targets.expr_smile = 0.25;
    }

    const rate = Math.min(1, dt * 8.0);
    for (const key of Object.keys(this.exprWeights)) {
      this.exprWeights[key] = THREE.MathUtils.lerp(this.exprWeights[key], targets[key], rate);
      this.setMorph(key, this.exprWeights[key]);
    }
  }

  // ============================================================
  // 1024x1024 REAL-TIME FACE & MAKEUP TEXTURE COMPOSITOR
  // Exact UV landmarks from build_sishna_glb.py:
  //   Eyes: u = 0.50 ± 0.075, v = 0.517 -> y = (1 - 0.517)*H = 0.483*H
  //   Brows: u = 0.50 ± 0.076, v = 0.590 -> y = 0.410*H
  //   Cheeks: u = 0.50 ± 0.092, v = 0.405 -> y = 0.595*H
  //   Nose bridge: u = 0.50, v = 0.440 -> y = 0.560*H
  //   Lips: u = 0.50, v = 0.222 -> y = 0.778*H
  // ============================================================
  private rebuildFaceTexture(s: BeautyState): void {
    if (!this.faceMat || !this.baseFaceMap || !this.compositeCtx) return;

    const isDefaultVisuals =
      s.irisColor === 'dark_brown' &&
      s.browIntensity <= 0.01 &&
      s.eyeshadowIntensity <= 0.01 &&
      s.eyelinerStyle === 'none' &&
      s.lipstickIntensity <= 0.01 &&
      !s.lipLinerEnabled &&
      s.blushIntensity <= 0.01 &&
      s.highlighterIntensity <= 0.01 &&
      s.contourIntensity <= 0.01 &&
      s.frecklesIntensity <= 0.01 &&
      s.beautyMark === 'none' &&
      s.lashStyle === 'natural' &&
      Math.abs(s.lashLength - 1.0) < 0.05 &&
      Math.abs(s.lashThickness - 1.0) < 0.05;

    if (isDefaultVisuals) {
      if (this.faceMat.map !== this.baseFaceMap) {
        this.faceMat.map = this.baseFaceMap;
        this.faceMat.needsUpdate = true;
      }
      return;
    }

    const srcImg = this.baseFaceMap.image as CanvasImageSource | undefined;
    if (!srcImg) return;

    const W = 1024;
    const H = 1024;
    const ctx = this.compositeCtx;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;
    ctx.drawImage(srcImg, 0, 0, W, H);

    const ux = (u: number) => u * W;
    const vy = (v: number) => (1.0 - v) * H;

    const drawSoftBlob = (
      u: number,
      v: number,
      ru: number,
      rv: number,
      rgb: [number, number, number],
      alpha: number,
      mode: GlobalCompositeOperation = 'source-over'
    ) => {
      if (alpha <= 0.005) return;
      ctx.save();
      ctx.globalCompositeOperation = mode;
      const cx = ux(u);
      const cy = vy(v);
      const rx = ru * W;
      const ry = rv * H;
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`);
      g.addColorStop(0.55, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha * 0.52})`);
      g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // 1. CONTOUR & BRONZER (cheekbone hollow & jawline)
    if (s.contourIntensity > 0.01) {
      const a = s.contourIntensity * 0.30;
      for (const su of [-1, 1]) {
        drawSoftBlob(0.50 + su * 0.115, 0.355, 0.046, 0.024, [118, 72, 52], a, 'multiply');
        drawSoftBlob(0.50 + su * 0.096, 0.190, 0.044, 0.020, [114, 70, 50], a * 0.72, 'multiply');
        // Subtle nose sides contour
        drawSoftBlob(0.50 + su * 0.018, 0.435, 0.009, 0.048, [122, 78, 58], a * 0.55, 'multiply');
      }
    }

    // 2. BLUSH (warm cheek apples)
    if (s.blushIntensity > 0.01) {
      const blushDef = BLUSH_COLORS.find((c) => c.id === s.blushColor) ?? BLUSH_COLORS[0];
      const rgb = hexToRgb(blushDef.hex);
      const a = s.blushIntensity * 0.42;
      for (const su of [-1, 1]) {
        drawSoftBlob(0.50 + su * 0.092, 0.402, 0.052, 0.032, rgb, a, 'multiply');
        drawSoftBlob(0.50 + su * 0.088, 0.408, 0.040, 0.024, rgb, a * 0.35, 'source-over');
      }
    }

    // 3. HIGHLIGHTER (upper cheekbones, nose bridge, cupid's bow, chin)
    if (s.highlighterIntensity > 0.01) {
      const hiDef = HIGHLIGHTER_COLORS.find((c) => c.id === s.highlighterColor) ?? HIGHLIGHTER_COLORS[0];
      const rgb = hexToRgb(hiDef.hex);
      const a = s.highlighterIntensity * 0.38;
      for (const su of [-1, 1]) {
        drawSoftBlob(0.50 + su * 0.090, 0.448, 0.036, 0.015, rgb, a, 'screen');
      }
      drawSoftBlob(0.50, 0.435, 0.009, 0.048, rgb, a * 0.95, 'screen');
      drawSoftBlob(0.50, 0.348, 0.011, 0.011, rgb, a * 1.05, 'screen');
      drawSoftBlob(0.50, 0.252, 0.014, 0.008, rgb, a * 0.75, 'screen');
    }

    // 4. NATURAL FRECKLES
    if (s.frecklesIntensity > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const fa = s.frecklesIntensity * 0.42;
      ctx.fillStyle = `rgba(128, 76, 52, ${fa})`;
      // Deterministic organic freckle pattern across nose bridge & upper cheeks
      for (let i = 0; i < 42; i++) {
        const seed1 = Math.sin(i * 12.9898) * 43758.5453;
        const seed2 = Math.sin(i * 78.233 + 1.7) * 24634.6345;
        const rx = seed1 - Math.floor(seed1);
        const ry = seed2 - Math.floor(seed2);
        const u = 0.50 + (rx - 0.5) * 0.21;
        const v = 0.39 + (ry - 0.5) * 0.065;
        const rad = 1.0 + (i % 3) * 0.65;
        ctx.beginPath();
        ctx.arc(ux(u), vy(v), rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. BEAUTY MARK
    if (s.beautyMark !== 'none') {
      const posMap: Record<string, [number, number]> = {
        left_cheek: [0.578, 0.392],
        right_cheek: [0.422, 0.392],
        near_lip: [0.542, 0.242],
        above_brow: [0.562, 0.620],
      };
      const pt = posMap[s.beautyMark];
      if (pt) {
        drawSoftBlob(pt[0], pt[1], 0.0042, 0.0042, [38, 22, 18], 0.82, 'source-over');
      }
    }

    // 6. IRIS COLOUR CUSTOMISATION (preserves crisp wet-cornea catchlights!)
    const irisDef = IRIS_COLORS.find((c) => c.id === s.irisColor);
    if (irisDef && irisDef.alpha > 0.01) {
      const rgb = hexToRgb(irisDef.hex);
      const ringRgb = hexToRgb(irisDef.ringHex);
      for (const su of [-1, 1]) {
        const eu = 0.50 + su * 0.075;
        const ev = 0.517;
        // Soft coloured iris ring
        drawSoftBlob(eu, ev, 0.0155, 0.0155, rgb, irisDef.alpha, 'color');
        drawSoftBlob(eu, ev, 0.0135, 0.0135, rgb, irisDef.alpha * 0.45, 'screen');
        // Dark limbal ring & crisp pupil center
        ctx.save();
        ctx.strokeStyle = `rgba(${ringRgb[0]},${ringRgb[1]},${ringRgb[2]},0.45)`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(ux(eu), vy(ev), 0.0145 * W, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(10, 7, 6, 0.72)';
        ctx.beginPath();
        ctx.arc(ux(eu), vy(ev), 0.0056 * W, 0, Math.PI * 2);
        ctx.fill();
        // Restore crisp dual catchlights
        ctx.fillStyle = 'rgba(255, 253, 248, 0.92)';
        ctx.beginPath();
        ctx.arc(ux(eu - 0.005), vy(ev + 0.005), 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 246, 234, 0.65)';
        ctx.beginPath();
        ctx.arc(ux(eu + 0.004), vy(ev - 0.004), 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 7. EYESHADOW (soft feathered lid wash + optional shimmer)
    if (s.eyeshadowIntensity > 0.01) {
      const shDef = EYESHADOW_COLORS.find((c) => c.id === s.eyeshadowColor) ?? EYESHADOW_COLORS[0];
      const rgb = hexToRgb(shDef.hex);
      const a = s.eyeshadowIntensity * 0.58;
      for (const su of [-1, 1]) {
        drawSoftBlob(0.50 + su * 0.078, 0.542, 0.036, 0.017, rgb, a, 'multiply');
        drawSoftBlob(0.50 + su * 0.076, 0.538, 0.028, 0.012, rgb, a * 0.45, 'source-over');
        if (shDef.shimmer) {
          drawSoftBlob(0.50 + su * 0.072, 0.535, 0.018, 0.008, [255, 238, 212], a * 0.40, 'screen');
        }
      }
    }

    // 8. EYELINER, KAJAL & LASH LINE EMPHASIS
    const lashBoost = clamp((s.lashThickness - 1.0) * 0.55 + (s.lashLength - 1.0) * 0.35, 0, 0.5);
    if (s.eyelinerStyle !== 'none' || lashBoost > 0.04) {
      const alpha = s.eyelinerStyle !== 'none' ? clamp(s.eyelinerIntensity * 0.85, 0.15, 0.92) : lashBoost;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const su of [-1, 1]) {
        const innerX = ux(0.50 + su * 0.047);
        const midX = ux(0.50 + su * 0.076);
        const outerX = ux(0.50 + su * 0.104);
        const upperY = vy(0.531);
        const midY = vy(0.517);
        const lowerY = vy(0.502);

        // Upper lash line / eyeliner
        const thick =
          s.eyelinerStyle === 'bold_wing'
            ? 5.0
            : s.eyelinerStyle === 'classic_wing'
              ? 3.8
              : s.eyelinerStyle === 'smokey_kohl'
                ? 5.2
                : 2.8;
        ctx.strokeStyle = `rgba(14, 10, 12, ${alpha})`;
        ctx.lineWidth = thick * (0.85 + 0.35 * s.lashThickness);
        ctx.beginPath();
        ctx.moveTo(innerX, midY + 2);
        ctx.quadraticCurveTo(midX, upperY - 4, outerX, midY - 1);
        if (s.eyelinerStyle === 'classic_wing' || s.eyelinerStyle === 'bold_wing' || s.lashStyle === 'winged') {
          const wingLen = s.eyelinerStyle === 'bold_wing' ? 16 : 11;
          ctx.lineTo(outerX + su * wingLen, midY - wingLen * 0.55);
        }
        ctx.stroke();

        // Lower kajal / smokey kohl waterline
        if (s.eyelinerStyle === 'kajal_waterline' || s.eyelinerStyle === 'smokey_kohl' || s.eyelinerStyle === 'bold_wing') {
          ctx.strokeStyle = `rgba(16, 12, 14, ${alpha * (s.eyelinerStyle === 'kajal_waterline' ? 0.82 : 0.65)})`;
          ctx.lineWidth = s.eyelinerStyle === 'smokey_kohl' ? 4.4 : 2.6;
          ctx.beginPath();
          ctx.moveTo(innerX + su * 2, midY + 4);
          ctx.quadraticCurveTo(midX, lowerY + 4, outerX - su * 1, midY + 1);
          ctx.stroke();
        }
        if (s.eyelinerStyle === 'smokey_kohl') {
          drawSoftBlob(0.50 + su * 0.082, 0.522, 0.032, 0.020, [26, 20, 26], alpha * 0.38, 'multiply');
        }
      }
      ctx.restore();
    }

    // 9. EYEBROWS (colour, thickness & pencil definition)
    if (s.browIntensity > 0.01) {
      const browDef = EYEBROW_COLORS.find((c) => c.id === s.browColor) ?? EYEBROW_COLORS[0];
      const rgb = hexToRgb(browDef.hex);
      const a = s.browIntensity * 0.62;
      const thickMul = clamp(1.0 + s.browThickness * 0.38, 0.55, 1.45);
      ctx.save();
      ctx.strokeStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
      ctx.lineWidth = 7.5 * thickMul;
      ctx.lineCap = 'round';
      for (const su of [-1, 1]) {
        const x0 = ux(0.50 + su * 0.038);
        const x1 = ux(0.50 + su * 0.080);
        const x2 = ux(0.50 + su * 0.114);
        const archLift =
          s.browShape === 'soft_arched' || s.browShape === 'defined'
            ? -8
            : s.browShape === 'straight'
              ? 3
              : -3;
        const y0 = vy(0.584);
        const y1 = vy(0.598) + archLift;
        const y2 = vy(0.586);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x1, y1, x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10. LIPS, LIP LINER & LIPSTICK (Matte / Satin / Glossy)
    if (s.lipstickIntensity > 0.01 || s.lipLinerEnabled) {
      const lipDef = LIPSTICK_COLORS.find((c) => c.id === s.lipstickColor) ?? LIPSTICK_COLORS[0];
      const rgb = hexToRgb(lipDef.hex);
      const cx = ux(0.50);
      const cy = vy(0.222);
      const halfW = 0.045 * W;
      const upH = 0.0155 * H;
      const loH = 0.0185 * H;

      const traceLipPath = () => {
        ctx.beginPath();
        // Upper lip with Cupid's bow
        ctx.moveTo(cx - halfW, cy);
        ctx.quadraticCurveTo(cx - halfW * 0.45, cy - upH * 1.15, cx - halfW * 0.14, cy - upH * 0.92);
        ctx.quadraticCurveTo(cx, cy - upH * 0.62, cx + halfW * 0.14, cy - upH * 0.92);
        ctx.quadraticCurveTo(cx + halfW * 0.45, cy - upH * 1.15, cx + halfW, cy);
        // Full rounded lower lip
        ctx.quadraticCurveTo(cx + halfW * 0.55, cy + loH * 1.18, cx, cy + loH * 1.08);
        ctx.quadraticCurveTo(cx - halfW * 0.55, cy + loH * 1.18, cx - halfW, cy);
        ctx.closePath();
      };

      if (s.lipstickIntensity > 0.01) {
        const a = s.lipstickIntensity * 0.72;
        ctx.save();
        ctx.filter = 'blur(3px)';
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
        traceLipPath();
        ctx.fill();

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a * 0.42})`;
        traceLipPath();
        ctx.fill();
        ctx.restore();

        // Finish specular sheen (Glossy / Satin / Matte)
        if (s.lipstickFinish === 'glossy' || s.lipstickFinish === 'satin') {
          const sheenA = (s.lipstickFinish === 'glossy' ? 0.46 : 0.20) * s.lipstickIntensity;
          drawSoftBlob(0.50, 0.211, 0.022, 0.0055, [255, 240, 242], sheenA, 'screen');
          if (s.lipstickFinish === 'glossy') {
            drawSoftBlob(0.492, 0.212, 0.008, 0.003, [255, 255, 255], sheenA * 0.95, 'screen');
          }
        }
      }

      if (s.lipLinerEnabled) {
        ctx.save();
        ctx.filter = 'blur(1.5px)';
        ctx.strokeStyle = `rgba(${Math.round(rgb[0] * 0.62)},${Math.round(rgb[1] * 0.55)},${Math.round(rgb[2] * 0.58)},0.58)`;
        ctx.lineWidth = 2.6;
        traceLipPath();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (!this.compositeTex) {
      this.compositeTex = new THREE.CanvasTexture(this.compositeCanvas);
      this.compositeTex.colorSpace = THREE.SRGBColorSpace;
      this.compositeTex.flipY = false;
    }
    this.compositeTex.needsUpdate = true;
    if (this.faceMat.map !== this.compositeTex) {
      this.faceMat.map = this.compositeTex;
      this.faceMat.needsUpdate = true;
    }
  }

  // ============================================================
  // REAL 3D BINDI STUDIO (ATTACHED TO HEAD BONE FOREHEAD SOCKET)
  // Forehead center in Three.js avatar space: x = 0, y = 1.592, z = 0.0892
  // ============================================================
  private clearGroup(g: THREE.Group): void {
    while (g.children.length > 0) {
      const child = g.children[0];
      g.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) m.dispose();
        }
      });
    }
  }

  private rebuildBindi3D(s: BeautyState): void {
    this.clearGroup(this.bindiGroup);
    if (s.bindiDesign === 'none') return;

    const sc = clamp(s.bindiSize, 0.65, 1.65);
    const yPos = 1.606 + clamp(s.bindiYOffset, -1, 1) * 0.010;
    // Slight forehead curvature compensation along Z so every bindi sits flush on the forehead
    const zPos = 0.0955 - Math.abs(s.bindiYOffset) * 0.0012;

    const holder = new THREE.Group();
    holder.position.set(0, yPos, zPos);
    holder.scale.setScalar(sc);

    const mainMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(s.bindiColor),
      roughness: s.bindiDesign === 'golden_temple' ? 0.22 : s.bindiDesign === 'stone_crystal' ? 0.08 : 0.48,
      metalness: s.bindiDesign === 'golden_temple' ? 0.88 : s.bindiDesign === 'stone_crystal' ? 0.25 : 0.05,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeab949,
      roughness: 0.20,
      metalness: 0.92,
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f9ff,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      emissive: 0x3a4860,
      emissiveIntensity: 0.35,
    });

    if (s.bindiDesign === 'small_black') {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0020, 14, 10), mainMat);
      dot.scale.set(1, 1, 0.32);
      holder.add(dot);
    } else if (s.bindiDesign === 'round_traditional') {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 16, 12), mainMat);
      dot.scale.set(1, 1, 0.28);
      holder.add(dot);
    } else if (s.bindiDesign === 'tiny_teardrop') {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 14, 12), mainMat);
      drop.scale.set(0.82, 1.48, 0.30);
      holder.add(drop);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0018, 0.0036, 12), mainMat);
      tip.position.set(0, 0.0032, 0);
      tip.scale.set(1, 1, 0.30);
      holder.add(tip);
    } else if (s.bindiDesign === 'kerala_traditional') {
      // Traditional Kerala Chandanam (sandalwood) vertical streak + kumkum dot
      const sandalMat = new THREE.MeshStandardMaterial({ color: 0xe8c878, roughness: 0.65, metalness: 0.02 });
      const kumkumMat = new THREE.MeshStandardMaterial({ color: 0xb4141c, roughness: 0.50, metalness: 0.05 });
      const streak = new THREE.Mesh(new THREE.CapsuleGeometry(0.0014, 0.0068, 6, 12), sandalMat);
      streak.scale.set(1, 1, 0.25);
      streak.position.set(0, 0.0022, 0);
      holder.add(streak);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 14, 10), kumkumMat);
      dot.scale.set(1, 1, 0.32);
      dot.position.set(0, -0.0015, 0.0005);
      holder.add(dot);
    } else if (s.bindiDesign === 'stone_crystal') {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0033, 0.0010, 14), goldMat);
      bezel.rotation.x = Math.PI / 2;
      holder.add(bezel);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0026, 1), crystalMat);
      gem.scale.set(1, 1, 0.52);
      gem.position.z = 0.0007;
      holder.add(gem);
    } else if (s.bindiDesign === 'golden_temple') {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0038, 0.0010, 16), goldMat);
      disc.rotation.x = Math.PI / 2;
      holder.add(disc);
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 12, 10), mainMat);
      center.position.z = 0.0006;
      center.scale.set(1, 1, 0.45);
      holder.add(center);
    } else if (s.bindiDesign === 'designer_crescent') {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.0038, 0.0009, 10, 18, Math.PI * 1.15), mainMat);
      arc.rotation.z = Math.PI * 0.92;
      arc.scale.set(1, 1, 0.40);
      holder.add(arc);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 12, 10), crystalMat);
      gem.position.set(0, 0.0012, 0.0004);
      gem.scale.set(1, 1, 0.45);
      holder.add(gem);
    } else if (s.bindiDesign === 'bridal_ornamental') {
      // Royal ornate teardrop + gold halo + top/bottom pearls
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.0030, 14, 12), mainMat);
      body.scale.set(0.85, 1.55, 0.34);
      holder.add(body);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.0038, 0.00065, 8, 18), goldMat);
      halo.scale.set(0.85, 1.45, 0.40);
      holder.add(halo);
      const topGem = new THREE.Mesh(new THREE.SphereGeometry(0.0013, 10, 8), crystalMat);
      topGem.position.set(0, 0.0062, 0.0003);
      holder.add(topGem);
      const botGem = new THREE.Mesh(new THREE.SphereGeometry(0.0013, 10, 8), crystalMat);
      botGem.position.set(0, -0.0056, 0.0003);
      holder.add(botGem);
    }

    this.bindiGroup.add(holder);
  }

  // ============================================================
  // REAL 3D NOSE JEWELLERY STUDIO (ATTACHED TO HEAD BONE SOCKET)
  // Nostril wing surface in Three.js avatar space:
  //   x = side * 0.0112 (left = +1, right = -1), y = 1.5222, z = 0.0955
  // ============================================================
  private rebuildNoseJewel3D(s: BeautyState): void {
    this.clearGroup(this.noseJewelGroup);
    if (s.noseJewelStyle === 'none') return;

    const sx = s.noseJewelSide === 'left' ? 1 : -1;
    const metalDef = NOSE_JEWEL_METALS.find((m) => m.id === s.noseJewelMetal) ?? NOSE_JEWEL_METALS[0];

    const metalMat = new THREE.MeshStandardMaterial({
      color: metalDef.hex,
      roughness: 0.16,
      metalness: 0.94,
    });
    const gemColor =
      metalDef.gemHex ??
      (s.noseJewelStyle === 'diamond_stud' ? 0xf6fbff : metalDef.hex);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: gemColor,
      roughness: 0.05,
      metalness: metalDef.gemHex || s.noseJewelStyle === 'diamond_stud' ? 0.15 : 0.85,
      clearcoat: 1.0,
      emissive: new THREE.Color(gemColor).multiplyScalar(0.18),
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f2e8,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 0.85,
    });

    const holder = new THREE.Group();
    holder.position.set(sx * 0.0112, 1.5390, 0.0985);
    // Orient slightly outward along nostril wing normal
    holder.rotation.y = sx * 0.48;

    if (s.noseJewelStyle === 'gold_stud' || s.noseJewelStyle === 'silver_stud') {
      const m = s.noseJewelStyle === 'silver_stud'
        ? new THREE.MeshStandardMaterial({ color: 0xe2eaf2, roughness: 0.16, metalness: 0.94 })
        : metalMat;
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 12, 10), m);
      stud.scale.set(1, 1, 0.65);
      holder.add(stud);
    } else if (s.noseJewelStyle === 'diamond_stud') {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.0020, 0.0022, 0.0009, 12), metalMat);
      bezel.rotation.x = Math.PI / 2;
      holder.add(bezel);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.0019, 1), gemMat);
      gem.position.z = 0.0007;
      gem.scale.set(1, 1, 0.65);
      holder.add(gem);
    } else if (s.noseJewelStyle === 'floral_pin') {
      // Traditional South Indian 7-stone floral Mookkuthi
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.0013, 10, 8), gemMat);
      center.position.z = 0.0008;
      holder.add(center);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.0010, 8, 8), i % 2 === 0 ? metalMat : gemMat);
        p.position.set(Math.cos(ang) * 0.0022, Math.sin(ang) * 0.0022, 0.0004);
        holder.add(p);
      }
    } else if (s.noseJewelStyle === 'small_ring') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.00065, 10, 22), metalMat);
      ring.position.set(sx * 0.0018, -0.0032, 0.0015);
      ring.rotation.y = sx * 0.95;
      holder.add(ring);
    } else if (s.noseJewelStyle === 'traditional_nath' || s.noseJewelStyle === 'bridal_nath') {
      const radius = s.noseJewelStyle === 'bridal_nath' ? 0.0115 : 0.0082;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0008, 10, 28), metalMat);
      ring.position.set(sx * 0.0055, -radius * 0.65, 0.0010);
      ring.rotation.y = sx * 0.55;
      holder.add(ring);

      // Decorative pearl & ruby cluster along lower edge of Nath
      for (let i = -2; i <= 2; i++) {
        const ang = -Math.PI * 0.5 + i * 0.32;
        const bead = new THREE.Mesh(
          new THREE.SphereGeometry(i === 0 ? 0.0018 : 0.0013, 10, 8),
          i === 0 ? gemMat : pearlMat
        );
        bead.position.set(
          sx * 0.0055 + Math.cos(ang) * radius * 0.72,
          -radius * 0.65 + Math.sin(ang) * radius,
          0.0018 + Math.abs(i) * 0.0003
        );
        holder.add(bead);
      }

      // Bridal Nath delicate draped pearl/gold chain sweeping across cheek to ear
      if (s.noseJewelStyle === 'bridal_nath') {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.018, 1.532, 0.097),
          new THREE.Vector3(sx * 0.044, 1.529, 0.074),
          new THREE.Vector3(sx * 0.066, 1.541, 0.038),
          new THREE.Vector3(sx * 0.074, 1.560, 0.008),
        ]);
        const chainGeo = new THREE.TubeGeometry(curve, 20, 0.0007, 6, false);
        const chainMesh = new THREE.Mesh(chainGeo, metalMat);
        this.noseJewelGroup.add(chainMesh);

        // Delicate pearls spaced along the bridal chain
        for (let t = 0.2; t <= 0.85; t += 0.2) {
          const pt = curve.getPoint(t);
          const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 8, 8), pearlMat);
          pearl.position.copy(pt);
          this.noseJewelGroup.add(pearl);
        }
      }
    }

    this.noseJewelGroup.add(holder);
  }
}
