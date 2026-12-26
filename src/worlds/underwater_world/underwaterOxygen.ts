import * as THREE from 'three';

/**
 * Creates a sleek, non-clipping 3D underwater breathing helmet (transparent acrylic visor dome,
 * metallic neck collar, glowing cyan oxygen seal ring, and twin side regulator pods) sized cleanly
 * around a character's head without altering their face or hair permanently.
 */
export function createUnderwaterDivingHelmet(scale = 1.0): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'UnderwaterDivingHelmet';

  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6ecff,
    transparent: true,
    opacity: 0.26,
    roughness: 0.05,
    metalness: 0.08,
    depthWrite: false,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    roughness: 0.25,
    metalness: 0.72,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x16d8ff,
    emissive: 0x12c8ff,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a2434,
    roughness: 0.45,
    metalness: 0.65,
  });

  // Transparent bubble visor clearing face & hair
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.195 * scale, 18, 14), domeMat);
  dome.position.set(0, 0.04 * scale, 0.01 * scale);
  grp.add(dome);

  // Metallic neck ring collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135 * scale, 0.026 * scale, 10, 20), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, -0.105 * scale, 0);
  grp.add(collar);

  // Glowing cyan pressure seal indicator
  const seal = new THREE.Mesh(new THREE.TorusGeometry(0.142 * scale, 0.01 * scale, 8, 20), trimMat);
  seal.rotation.x = Math.PI / 2;
  seal.position.set(0, -0.095 * scale, 0);
  grp.add(seal);

  // Side breathing regulator pods & top micro-lamp
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * scale, 0.032 * scale, 0.055 * scale, 10), darkMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(sx * 0.185 * scale, 0.01 * scale, 0);
    grp.add(pod);
  }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.024 * scale, 0.028 * scale, 0.032 * scale, 10), trimMat);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0, 0.195 * scale, 0.10 * scale);
  grp.add(lamp);

  grp.visible = false;
  return grp;
}

export interface OxygenUpdateContext {
  inUnderwaterWorld: boolean;
  inGalaxyZone?: boolean;
  playerY: number;
  inPressurisedSubmarine: boolean;
  onRefillFeedback?: (msg: string) => void;
}

/**
 * Approachable Oxygen & Environmental Safety HUD + Diving/Space Helmet Controller.
 * - Underwater World: Oxygen depletes gently underwater outside a pressurised submarine;
 *   automatically refills inside pressurised submarines, at the surface, or via Quick Refill.
 * - Galaxy Zone: Equips sleek transparent EVA Space Helmet outside pressurised spacecraft/rovers;
 *   automatically seals pressurised cabins with full Life Support O₂ inside spacecraft.
 * - Never abruptly ends gameplay or kills/teleports Sishna unexpectedly.
 */
export class UnderwaterOxygenController {
  private oxygen = 100;
  private rootEl: HTMLDivElement | null = null;
  private lastHash = '';
  private lowWarningShown = false;
  private helmetActive = false;

  private ensureRoot(): HTMLDivElement {
    if (this.rootEl && document.body.contains(this.rootEl)) return this.rootEl;
    const el = document.createElement('div');
    el.id = 'underwater-oxygen-hud';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:51;';
    document.body.appendChild(el);
    this.rootEl = el;
    return el;
  }

  getOxygen(): number {
    return this.oxygen;
  }

  isHelmetRequired(): boolean {
    return this.helmetActive;
  }

  refillOxygen(): void {
    this.oxygen = 100;
    this.lowWarningShown = false;
  }

  update(dt: number, ctx: OxygenUpdateContext): { helmetRequired: boolean; oxygen: number } {
    if (!ctx.inUnderwaterWorld && !ctx.inGalaxyZone) {
      this.helmetActive = false;
      this.oxygen = 100;
      this.lowWarningShown = false;
      if (this.lastHash !== 'hidden') {
        if (this.rootEl) this.rootEl.innerHTML = '';
        this.lastHash = 'hidden';
      }
      return { helmetRequired: false, oxygen: 100 };
    }

    // GALAXY ZONE SPACE LIFE SUPPORT & PRESSURISED CABIN MODE
    if (ctx.inGalaxyZone) {
      this.helmetActive = !ctx.inPressurisedSubmarine;
      if (ctx.inPressurisedSubmarine) {
        this.oxygen = Math.min(100, this.oxygen + dt * 32);
        if (this.oxygen > 40) this.lowWarningShown = false;
      } else {
        this.oxygen = Math.max(15, this.oxygen - dt * 0.25);
      }
      const oxInt = Math.round(this.oxygen);
      const altM = Math.max(0, Math.round(ctx.playerY));
      const statusLabel = ctx.inPressurisedSubmarine
        ? 'Pressurised Cabin · Safe'
        : 'EVA Space Helmet Active';
      const hash = `gz|${oxInt}|${altM}|${statusLabel}`;
      if (hash !== this.lastHash) {
        this.lastHash = hash;
        const root = this.ensureRoot();
        const barColor = ctx.inPressurisedSubmarine
          ? 'linear-gradient(90deg,#48f5a8,#24d8ff)'
          : 'linear-gradient(90deg,#8c64ff,#28d8ff)';
        root.innerHTML = `
          <div style="position:fixed;right:max(14px,env(safe-area-inset-right,14px));top:max(78px,env(safe-area-inset-top,78px));pointer-events:auto;width:214px;border-radius:16px;background:linear-gradient(160deg,rgba(14,12,38,0.90),rgba(8,10,28,0.94));backdrop-filter:blur(10px);border:1.5px solid rgba(132,168,255,0.58);box-shadow:0 10px 26px rgba(0,0,0,0.5);padding:10px 12px;color:#eef4ff;font-family:system-ui,-apple-system,sans-serif;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;letter-spacing:0.06em;">
              <span style="color:#a4b8ff;">👩‍🚀 LIFE SUPPORT</span>
              <span>${oxInt}% · ${altM}m</span>
            </div>
            <div style="height:8px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;margin:6px 0;">
              <div style="height:100%;width:${oxInt}%;background:${barColor};border-radius:999px;transition:width 0.2s;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-size:10px;color:#c8d8ff;font-weight:700;">${statusLabel}</span>
              ${
                oxInt < 88 && this.helmetActive
                  ? `<button id="btn-o2-refill" type="button" class="interactive" style="padding:3px 7px;border-radius:8px;border:1px solid #8ca8ff;background:rgba(120,148,255,0.22);color:#fff;font-size:10px;font-weight:800;cursor:pointer;">+O₂</button>`
                  : ''
              }
            </div>
          </div>
        `;
        root.querySelector('#btn-o2-refill')?.addEventListener('click', (e) => {
          e.stopPropagation();
          this.refillOxygen();
          ctx.onRefillFeedback?.('👩‍🚀 Space suit O₂ reserve recharged to 100%!');
        });
      }
      return { helmetRequired: this.helmetActive, oxygen: this.oxygen };
    }

    const isSubmerged = ctx.playerY < -0.35;
    this.helmetActive = isSubmerged && !ctx.inPressurisedSubmarine;

    if (ctx.inPressurisedSubmarine || !isSubmerged) {
      this.oxygen = Math.min(100, this.oxygen + dt * 28);
      if (this.oxygen > 40) this.lowWarningShown = false;
    } else {
      // Gentle, approachable depletion (~2.5 minutes underwater before needing refill/sub)
      const depthFactor = 1 + Math.min(0.6, Math.abs(ctx.playerY) / 30);
      this.oxygen = Math.max(8, this.oxygen - dt * 0.65 * depthFactor);
      if (this.oxygen < 28 && !this.lowWarningShown) {
        this.lowWarningShown = true;
        ctx.onRefillFeedback?.('🫧 Oxygen getting low — board a Submarine, ascend to Surface Island, or tap Refill Tank!');
      }
    }

    const oxInt = Math.round(this.oxygen);
    const depthM = Math.max(0, Math.round(-ctx.playerY));
    const statusLabel = ctx.inPressurisedSubmarine
      ? 'Pressurised Cabin · Auto-O₂'
      : isSubmerged
        ? 'Diving Helmet Active'
        : 'Surface Air · Full O₂';
    const isLow = oxInt < 30 && this.helmetActive;
    const hash = `${oxInt}|${depthM}|${statusLabel}|${isLow}`;
    if (hash !== this.lastHash) {
      this.lastHash = hash;
      const root = this.ensureRoot();
      const barColor = isLow
        ? 'linear-gradient(90deg,#ff5e62,#ff9966)'
        : ctx.inPressurisedSubmarine
          ? 'linear-gradient(90deg,#48f5a8,#24d8ff)'
          : 'linear-gradient(90deg,#24d8ff,#689eff)';
      root.innerHTML = `
        <div style="position:fixed;right:max(14px,env(safe-area-inset-right,14px));top:max(78px,env(safe-area-inset-top,78px));pointer-events:auto;width:210px;border-radius:16px;background:linear-gradient(160deg,rgba(8,26,48,0.90),rgba(6,16,34,0.94));backdrop-filter:blur(10px);border:1.5px solid ${isLow ? 'rgba(255,120,110,0.82)' : 'rgba(92,224,255,0.58)'};box-shadow:0 10px 26px rgba(0,0,0,0.5);padding:10px 12px;color:#eaf9ff;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;letter-spacing:0.06em;">
            <span style="color:${isLow ? '#ff9f94' : '#7aeaff'};">🫧 OXYGEN</span>
            <span>${oxInt}% · ${depthM}m</span>
          </div>
          <div style="height:8px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden;margin:6px 0;">
            <div style="height:100%;width:${oxInt}%;background:${barColor};border-radius:999px;transition:width 0.2s;"></div>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="font-size:10px;color:#bfeaff;font-weight:700;">${statusLabel}</span>
            ${
              oxInt < 85 && this.helmetActive
                ? `<button id="btn-o2-refill" type="button" class="interactive" style="padding:3px 7px;border-radius:8px;border:1px solid #7aeaff;background:rgba(36,216,255,0.22);color:#fff;font-size:10px;font-weight:800;cursor:pointer;">+O₂</button>`
                : ''
            }
          </div>
        </div>
      `;
      root.querySelector('#btn-o2-refill')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.refillOxygen();
        ctx.onRefillFeedback?.('🫧 Emergency reserve tank engaged — Oxygen refilled to 100%!');
      });
    }

    return { helmetRequired: this.helmetActive, oxygen: this.oxygen };
  }

  dispose(): void {
    if (this.rootEl) {
      this.rootEl.remove();
      this.rootEl = null;
    }
  }
}
