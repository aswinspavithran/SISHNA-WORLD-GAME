import * as THREE from 'three';

export interface NpcNameLabelEntry {
  id: string;
  displayName: string;
  roleTag?: string;
  accentColor?: string;
  /** World-space anchor callback or Object3D (e.g. NPC root or Head bone) */
  getHeadWorldPos: (out: THREE.Vector3) => void;
  /** Optional visibility predicate (e.g. false when NPC is culled) */
  isNpcVisible?: () => boolean;
}

interface InternalLabel {
  entry: NpcNameLabelEntry;
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  baseScaleX: number;
  baseScaleY: number;
  lastDist: number;
}

function createNameLabelTexture(
  displayName: string,
  roleTag?: string,
  accentColor = '#ffe6a2'
): { texture: THREE.CanvasTexture; aspect: number } {
  const hasRole = Boolean(roleTag && roleTag.trim().length > 0);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const nameFont = '700 28px "Segoe UI", system-ui, -apple-system, sans-serif';
  const roleFont = '600 18px "Segoe UI", system-ui, -apple-system, sans-serif';

  ctx.font = nameFont;
  const nameW = ctx.measureText(displayName).width;
  let roleW = 0;
  if (hasRole && roleTag) {
    ctx.font = roleFont;
    roleW = ctx.measureText(roleTag).width;
  }

  const padX = 24;
  const contentW = Math.max(nameW, roleW);
  const width = Math.max(128, Math.min(512, Math.ceil(contentW + padX * 2)));
  const height = hasRole ? 76 : 52;

  canvas.width = width;
  canvas.height = height;

  // Rounded translucent dark glass pill
  const r = height * 0.44;
  ctx.clearRect(0, 0, width, height);
  ctx.beginPath();
  ctx.moveTo(r, 2);
  ctx.lineTo(width - r, 2);
  ctx.quadraticCurveTo(width - 2, 2, width - 2, r);
  ctx.lineTo(width - 2, height - r);
  ctx.quadraticCurveTo(width - 2, height - 2, width - r, height - 2);
  ctx.lineTo(r, height - 2);
  ctx.quadraticCurveTo(2, height - 2, 2, height - r);
  ctx.lineTo(2, r);
  ctx.quadraticCurveTo(2, 2, r, 2);
  ctx.closePath();

  ctx.fillStyle = 'rgba(12, 16, 28, 0.78)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(246, 210, 122, 0.46)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp subtle drop shadow for legibility against bright Thrissur sky or building walls
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 1;

  if (hasRole && roleTag) {
    ctx.font = nameFont;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(displayName, width / 2, height * 0.36);

    ctx.font = roleFont;
    ctx.fillStyle = accentColor;
    ctx.fillText(roleTag, width / 2, height * 0.72);
  } else {
    ctx.font = nameFont;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(displayName, width / 2, height * 0.52);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return { texture, aspect: width / height };
}

/**
 * Clean, camera-facing floating 3D name-label manager for all GECT NPCs
 * (14 named ECE students, 9 named faculty, and all background campus students/staff).
 *
 * Features:
 * - Follows each NPC's head bone/anchor smoothly during walk, sit, talk, and teach animations
 * - Distance-based opacity fade, subtle scale attenuation, and far-distance hiding
 * - Max visible cap (closest 14 labels) so dense areas never clutter the screen
 * - Instant ON/OFF toggle (default ON) wired to Settings and Campus HUD
 */
export class NpcNameLabelSystem {
  readonly group = new THREE.Group();
  private labels = new Map<string, InternalLabel>();
  private enabled = true;
  private tmpPos = new THREE.Vector3();
  private tmpCamDir = new THREE.Vector3();
  private tmpToLabel = new THREE.Vector3();

  private readonly nearFullDist = 14.0;
  private readonly maxVisibleDist = 26.0;
  private readonly maxSimultaneousLabels = 14;

  constructor() {
    this.group.name = 'GectNpcNameLabelsGroup';
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.group.visible = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  register(entry: NpcNameLabelEntry): void {
    if (this.labels.has(entry.id)) {
      this.unregister(entry.id);
    }
    const { texture, aspect } = createNameLabelTexture(
      entry.displayName,
      entry.roleTag,
      entry.accentColor
    );
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      fog: false,
      opacity: 1.0,
    });
    const sprite = new THREE.Sprite(material);
    sprite.name = `NpcLabel_${entry.id}`;
    sprite.renderOrder = 10;
    const baseScaleY = entry.roleTag ? 0.22 : 0.16;
    const baseScaleX = baseScaleY * aspect;
    sprite.scale.set(baseScaleX, baseScaleY, 1);
    sprite.visible = false;
    this.group.add(sprite);

    this.labels.set(entry.id, {
      entry,
      sprite,
      material,
      texture,
      baseScaleX,
      baseScaleY,
      lastDist: Infinity,
    });
  }

  unregister(id: string): void {
    const item = this.labels.get(id);
    if (!item) return;
    this.group.remove(item.sprite);
    item.material.dispose();
    item.texture.dispose();
    this.labels.delete(id);
  }

  update(camera: THREE.PerspectiveCamera, isAerial: boolean): void {
    if (!this.enabled || isAerial) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    camera.getWorldDirection(this.tmpCamDir);
    const camPos = camera.position;
    const candidates: InternalLabel[] = [];

    for (const item of this.labels.values()) {
      if (item.entry.isNpcVisible && !item.entry.isNpcVisible()) {
        item.sprite.visible = false;
        continue;
      }

      item.entry.getHeadWorldPos(this.tmpPos);
      // Position slightly above the crown of the head (never covering the face)
      item.sprite.position.set(this.tmpPos.x, this.tmpPos.y + 0.30, this.tmpPos.z);

      this.tmpToLabel.copy(item.sprite.position).sub(camPos);
      const dist = this.tmpToLabel.length();
      item.lastDist = dist;

      if (dist > this.maxVisibleDist || dist < 1.0) {
        item.sprite.visible = false;
        continue;
      }

      // Skip labels behind the camera
      if (this.tmpToLabel.dot(this.tmpCamDir) <= 0) {
        item.sprite.visible = false;
        continue;
      }

      candidates.push(item);
    }

    // Sort nearest first and cap simultaneously visible labels to avoid screen clutter
    if (candidates.length > this.maxSimultaneousLabels) {
      candidates.sort((a, b) => a.lastDist - b.lastDist);
      for (let i = this.maxSimultaneousLabels; i < candidates.length; i++) {
        candidates[i].sprite.visible = false;
      }
      candidates.length = this.maxSimultaneousLabels;
    }

    for (const item of candidates) {
      const d = item.lastDist;
      const tFade =
        d <= this.nearFullDist
          ? 1.0
          : THREE.MathUtils.clamp(
              1.0 - (d - this.nearFullDist) / (this.maxVisibleDist - this.nearFullDist),
              0,
              1
            );
      // Keep labels sleek when very close to the camera and readable at medium distance
      const nearClamp = THREE.MathUtils.clamp(d / 7.5, 0.56, 1.0);
      const scaleMul = nearClamp * THREE.MathUtils.lerp(0.86, 1.02, tFade);
      item.sprite.scale.set(item.baseScaleX * scaleMul, item.baseScaleY * scaleMul, 1);
      item.material.opacity = tFade * 0.94;
      item.sprite.visible = tFade > 0.05;
    }
  }

  getStats() {
    let visibleCount = 0;
    for (const item of this.labels.values()) {
      if (item.sprite.visible) visibleCount++;
    }
    return {
      enabled: this.enabled,
      totalRegistered: this.labels.size,
      visibleCount,
    };
  }

  dispose(): void {
    for (const id of [...this.labels.keys()]) {
      this.unregister(id);
    }
  }
}
