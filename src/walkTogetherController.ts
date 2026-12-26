import * as THREE from 'three';
import { getSharedAswinAvatar } from './aswinAvatar';
import { getSharedSahishnaAvatar } from './familyAvatars';
import type { SishnaAvatar } from './sishnaAvatar';
import type { CompanionAvailability } from './companionAnimationsController';
import { clearHudSlot, getHudSlot } from './hudLayoutManager';

export type WalkTogetherModeId = 'none' | 'sishna_sahishna' | 'sishna_aswin' | 'triple';

const WALK_TOGETHER_SVG = `<svg width="24" height="22" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="8" cy="5.5" r="2.6" fill="rgba(255,220,150,0.32)"/>
  <path d="M5 21l2.2-7.5 2.3 3.2 1.2 4.3"/>
  <path d="M6.2 11.2l3.8 1.4 3.5-1.2"/>
  <circle cx="19.5" cy="6.2" r="2.4" fill="rgba(162,240,210,0.32)"/>
  <path d="M16.8 21l1.8-6.8 2.2 2.8 1.1 4"/>
  <path d="M17.5 11.5l-4 0"/>
</svg>`;

interface ReparentRecord {
  root: THREE.Group;
  originalParent: THREE.Object3D | null;
  originalPos: THREE.Vector3;
  originalRotY: number;
  originalVisible: boolean;
}

export interface WalkTogetherCallbacks {
  onSetExternalCompanionControl(id: 'aswin' | 'sahishna', controlled: boolean): void;
  onOpenCompanionPhone(): void;
  onFeedback(msg: string): void;
}

export interface WalkTogetherState {
  active: boolean;
  mode: WalkTogetherModeId;
  participants: Array<'sishna' | 'aswin' | 'sahishna'>;
  walking: boolean;
  spacingAdjusted: boolean;
}

/**
 * Dedicated WALK TOGETHER System:
 * - Permanent left-side WALK TOGETHER button (separate from Personal Vehicle, Companion Animations, Wardrobe).
 * - Three hand-holding modes:
 *     1. Sishna + Sahishna (Hold Hands & Walk)
 *     2. Sishna + Aswin (Hold Hands & Walk)
 *     3. Sishna + Aswin + Sahishna (Three-Person Hand-Holding Walk, Sishna in center)
 * - Uses Sishna's existing movement controller (WASD + tap-to-move + auto-nav).
 * - Synchronizes walking/stopping, stride speed, heading, and hand-to-hand arm alignment.
 * - Cleanly releases hand connections without teleporting anyone or resetting camera.
 */
export class WalkTogetherController {
  readonly root = new THREE.Group();

  private mode: WalkTogetherModeId = 'none';
  private panelOpen = false;
  private isWalkingNow = false;
  private spacingAdjusted = false;
  private activeWorldKey: string | null = null;

  private prevSishnaPos = new THREE.Vector3();
  private hasPrevPos = false;
  private smoothedSpeed = 0;

  private savedRecords = new Map<'aswin' | 'sahishna', ReparentRecord>();
  private lastAvailability: CompanionAvailability = { aswin: false, sahishna: false };
  private lastBtnHash = '';
  private lastBarHash = '';

  private btnRoot: HTMLDivElement | null = null;
  private modalRoot: HTMLDivElement | null = null;
  private barRoot: HTMLDivElement | null = null;
  private callbacks: WalkTogetherCallbacks;

  constructor(callbacks: WalkTogetherCallbacks) {
    this.callbacks = callbacks;
    this.root.name = 'WalkTogetherWorldRoot';

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.panelOpen) {
          this.closePanel();
        }
      });
    }
  }

  private ensureRoot(kind: 'btn' | 'modal' | 'bar'): HTMLDivElement {
    if (kind === 'btn') {
      if (this.btnRoot && document.body.contains(this.btnRoot)) return this.btnRoot;
      const el = document.createElement('div');
      el.id = 'walk-together-btn-root';
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:52;';
      document.body.appendChild(el);
      this.btnRoot = el;
      return el;
    }
    if (kind === 'modal') {
      if (this.modalRoot && document.body.contains(this.modalRoot)) return this.modalRoot;
      const el = document.createElement('div');
      el.id = 'walk-together-modal-root';
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:85;';
      document.body.appendChild(el);
      this.modalRoot = el;
      return el;
    }
    if (this.barRoot && document.body.contains(this.barRoot)) return this.barRoot;
    const el = document.createElement('div');
    el.id = 'walk-together-bar-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:56;';
    document.body.appendChild(el);
    this.barRoot = el;
    return el;
  }

  isActive(): boolean {
    return this.mode !== 'none';
  }

  isPanelOpen(): boolean {
    return this.panelOpen;
  }

  getControllingCompanions(): { aswin: boolean; sahishna: boolean } {
    return {
      aswin: this.mode === 'sishna_aswin' || this.mode === 'triple',
      sahishna: this.mode === 'sishna_sahishna' || this.mode === 'triple',
    };
  }

  getState(): WalkTogetherState {
    const participants: Array<'sishna' | 'aswin' | 'sahishna'> = ['sishna'];
    if (this.mode === 'sishna_aswin' || this.mode === 'triple') participants.push('aswin');
    if (this.mode === 'sishna_sahishna' || this.mode === 'triple') participants.push('sahishna');
    return {
      active: this.mode !== 'none',
      mode: this.mode,
      participants,
      walking: this.isWalkingNow,
      spacingAdjusted: this.spacingAdjusted,
    };
  }

  openPanel(): void {
    this.panelOpen = true;
    this.renderModal();
  }

  closePanel(): void {
    this.panelOpen = false;
    if (this.modalRoot) this.modalRoot.innerHTML = '';
  }

  onWorldChanged(worldKey: string | null, avatar?: SishnaAvatar): void {
    if (worldKey !== this.activeWorldKey) {
      if (this.mode !== 'none') {
        this.stop(avatar, false);
      }
      this.closePanel();
      this.activeWorldKey = worldKey;
    }
  }

  start(
    mode: Exclude<WalkTogetherModeId, 'none'>,
    avatar: SishnaAvatar,
    availability: CompanionAvailability,
    sampleY: (x: number, z: number) => number | null
  ): { ok: boolean; reason?: string } {
    const needsAswin = mode === 'sishna_aswin' || mode === 'triple';
    const needsSahishna = mode === 'sishna_sahishna' || mode === 'triple';

    if (needsAswin && !availability.aswin) {
      const msg = 'Invite Aswin via Companion Phone first to walk together.';
      this.callbacks.onFeedback(`⚠️ ${msg}`);
      return { ok: false, reason: msg };
    }
    if (needsSahishna && !availability.sahishna) {
      const msg = 'Invite Sahishna via Companion Phone first to walk together.';
      this.callbacks.onFeedback(`⚠️ ${msg}`);
      return { ok: false, reason: msg };
    }

    if (this.mode !== 'none') {
      this.stop(avatar, false);
    }

    this.mode = mode;
    this.hasPrevPos = true;
    this.prevSishnaPos.copy(avatar.root.position);
    this.smoothedSpeed = 0;
    this.isWalkingNow = false;
    this.spacingAdjusted = false;

    const takeCompanion = (id: 'aswin' | 'sahishna', sideSign: number) => {
      const comp = id === 'aswin' ? getSharedAswinAvatar() : getSharedSahishnaAvatar();
      void comp.load();
      const worldPos = new THREE.Vector3();
      comp.root.getWorldPosition(worldPos);
      this.savedRecords.set(id, {
        root: comp.root,
        originalParent: comp.root.parent,
        originalPos: comp.root.position.clone(),
        originalRotY: comp.root.rotation.y,
        originalVisible: comp.root.visible,
      });
      this.callbacks.onSetExternalCompanionControl(id, true);
      if (comp.root.parent !== this.root) {
        this.root.add(comp.root);
      }
      comp.root.visible = true;

      // Place smoothly beside Sishna right away
      const rotY = avatar.root.rotation.y;
      const rightX = Math.cos(rotY);
      const rightZ = -Math.sin(rotY);
      const offset = id === 'aswin' ? 0.66 * sideSign : 0.58 * sideSign;
      const tx = avatar.root.position.x + rightX * offset;
      const tz = avatar.root.position.z + rightZ * offset;
      const ty = sampleY(tx, tz) ?? avatar.root.position.y;
      comp.root.position.set(tx, ty, tz);
      comp.root.rotation.set(0, rotY, 0);
    };

    if (mode === 'sishna_sahishna') {
      takeCompanion('sahishna', -1); // Sahishna on Sishna's left
      avatar.setHandHoldPose('left');
      getSharedSahishnaAvatar().setHandHoldPose('right');
      this.callbacks.onFeedback('👭 Walking hand-in-hand with Sahishna!');
    } else if (mode === 'sishna_aswin') {
      takeCompanion('aswin', 1); // Aswin on Sishna's right
      avatar.setHandHoldPose('right');
      getSharedAswinAvatar().setHandHoldPose('left');
      this.callbacks.onFeedback('🤝 Walking hand-in-hand with Aswin!');
    } else {
      // Triple: Sishna in center, Aswin on right, Sahishna on left
      takeCompanion('aswin', 1);
      takeCompanion('sahishna', -1);
      avatar.setHandHoldPose('both');
      getSharedAswinAvatar().setHandHoldPose('left');
      getSharedSahishnaAvatar().setHandHoldPose('right');
      this.callbacks.onFeedback('👨‍👩‍👧 Walking hand-in-hand together with Aswin & Sahishna!');
    }

    this.closePanel();
    return { ok: true };
  }

  stop(avatar?: SishnaAvatar, notify = true): void {
    if (this.mode === 'none') return;

    avatar?.setHandHoldPose('none');
    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();
    aswin.setHandHoldPose('none');
    sahishna.setHandHoldPose('none');

    for (const [id, rec] of this.savedRecords.entries()) {
      const worldPos = rec.root.position.clone();
      const worldRotY = rec.root.rotation.y;

      // Return companion cleanly to their original parent WITHOUT teleporting them
      if (rec.originalParent) {
        // If parent is a host group (like GlobalCompanion_aswin or AswinCompanionHost),
        // update the host group's position to where the companion currently stands!
        if (
          rec.originalParent.name.includes('GlobalCompanion_') ||
          rec.originalParent.name.includes('AswinCompanionHost')
        ) {
          rec.originalParent.position.copy(worldPos);
          rec.originalParent.rotation.y = worldRotY;
          rec.originalParent.add(rec.root);
          rec.root.position.set(0, 0, 0);
          rec.root.rotation.set(0, 0, 0);
        } else {
          rec.originalParent.add(rec.root);
          rec.root.position.copy(worldPos);
          rec.root.rotation.set(0, worldRotY, 0);
        }
      }
      rec.root.visible = rec.originalVisible;

      if (id === 'aswin') {
        aswin.setMode('idle');
        aswin.setMoveSpeed(0);
        aswin.setExpression('smile');
      } else {
        sahishna.setMode('idle');
        sahishna.setMoveSpeed(0);
        sahishna.setExpression('smile');
      }
      this.callbacks.onSetExternalCompanionControl(id, false);
    }

    this.savedRecords.clear();
    this.mode = 'none';
    this.isWalkingNow = false;
    this.hasPrevPos = false;
    this.smoothedSpeed = 0;

    if (notify) {
      this.callbacks.onFeedback('✨ Released hands — companions resumed normal following.');
    }
  }

  update(
    dt: number,
    avatar: SishnaAvatar,
    sampleY: (x: number, z: number) => number | null,
    opts: {
      visible: boolean;
      worldKey: string | null;
      availability: CompanionAvailability;
      pausedByOtherSystem?: boolean;
    }
  ): void {
    this.lastAvailability = opts.availability;

    // Auto-stop if entering a vehicle or starting another scripted animation
    if (this.mode !== 'none' && opts.pausedByOtherSystem) {
      this.stop(avatar, false);
    }

    if (this.mode !== 'none') {
      const clampedDt = Math.max(0.001, Math.min(dt, 0.05));
      if (!this.hasPrevPos) {
        this.prevSishnaPos.copy(avatar.root.position);
        this.hasPrevPos = true;
      }
      const dx = avatar.root.position.x - this.prevSishnaPos.x;
      const dz = avatar.root.position.z - this.prevSishnaPos.z;
      const instSpeed = Math.hypot(dx, dz) / clampedDt;
      this.prevSishnaPos.copy(avatar.root.position);

      this.smoothedSpeed = THREE.MathUtils.lerp(this.smoothedSpeed, instSpeed, Math.min(1, clampedDt * 12));
      this.isWalkingNow = this.smoothedSpeed > 0.14 || avatar.getMode() === 'walk';

      const rotY = avatar.root.rotation.y;
      const rightX = Math.cos(rotY);
      const rightZ = -Math.sin(rotY);
      const fwdX = Math.sin(rotY);
      const fwdZ = Math.cos(rotY);
      const followLerp = 1 - Math.exp(-11 * clampedDt);

      const updatePartner = (
        id: 'aswin' | 'sahishna',
        desiredSide: number,
        baseDist: number,
        handSide: 'left' | 'right'
      ) => {
        const comp = id === 'aswin' ? getSharedAswinAvatar() : getSharedSahishnaAvatar();
        // Check if full side offset is walkable; if narrow, tighten spacing slightly
        let offsetDist = baseDist;
        let tx = avatar.root.position.x + rightX * (offsetDist * desiredSide) - fwdX * 0.04;
        let tz = avatar.root.position.z + rightZ * (offsetDist * desiredSide) - fwdZ * 0.04;
        let ty = sampleY(tx, tz);
        if (ty === null) {
          offsetDist = baseDist * 0.72;
          tx = avatar.root.position.x + rightX * (offsetDist * desiredSide) - fwdX * 0.12;
          tz = avatar.root.position.z + rightZ * (offsetDist * desiredSide) - fwdZ * 0.12;
          ty = sampleY(tx, tz) ?? avatar.root.position.y;
          this.spacingAdjusted = true;
        } else {
          this.spacingAdjusted = false;
        }

        comp.root.position.x = THREE.MathUtils.lerp(comp.root.position.x, tx, followLerp);
        comp.root.position.z = THREE.MathUtils.lerp(comp.root.position.z, tz, followLerp);
        comp.root.position.y = THREE.MathUtils.lerp(comp.root.position.y, ty, followLerp);

        // Smoothly match Sishna's facing angle
        let diff = rotY - comp.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        comp.root.rotation.y += diff * followLerp;

        comp.setHandHoldPose(handSide);
        if (this.isWalkingNow) {
          const matchedSpeed = Math.max(1.5, Math.min(4.6, this.smoothedSpeed));
          comp.setMoveSpeed(matchedSpeed);
          comp.setMode(matchedSpeed > 3.7 ? 'run' : 'walk');
          comp.setExpression('happy');
        } else {
          comp.setMoveSpeed(0);
          comp.setMode('idle');
          comp.setExpression('smile');
        }
        comp.update(clampedDt);
      };

      if (this.mode === 'sishna_sahishna') {
        avatar.setHandHoldPose('left');
        updatePartner('sahishna', -1, 0.58, 'right');
      } else if (this.mode === 'sishna_aswin') {
        avatar.setHandHoldPose('right');
        updatePartner('aswin', 1, 0.66, 'left');
      } else if (this.mode === 'triple') {
        avatar.setHandHoldPose('both');
        updatePartner('aswin', 1, 0.66, 'left');
        updatePartner('sahishna', -1, 0.58, 'right');
      }
    }

    this.renderButton(opts.visible);
    this.renderActiveBar(opts.visible);
  }

  private renderButton(visible: boolean): void {
    const slot = getHudSlot('hud-slot-walk-together');
    const show = visible && !this.panelOpen;
    const hash = `${show}|${this.mode}`;
    if (hash === this.lastBtnHash) return;
    this.lastBtnHash = hash;

    if (!show) {
      clearHudSlot('hud-slot-walk-together');
      return;
    }

    const active = this.mode !== 'none';
    slot.innerHTML = `
      <button
        type="button"
        id="btn-walk-together-hud"
        class="hud-rail-btn interactive ${active ? 'hud-rail-btn--active' : ''}"
        aria-label="Walk Together Hand-Holding Modes"
        title="Walk Together — Hold Hands with Aswin & Sahishna"
      >
        <span class="hud-rail-icon" aria-hidden="true">${WALK_TOGETHER_SVG}</span>
        <span class="hud-rail-copy">
          <span class="hud-rail-label">WALK TOGETHER</span>
          <span class="hud-rail-sub">${active ? '● Active' : '3 Modes'}</span>
        </span>
      </button>
    `;

    slot.querySelector('#btn-walk-together-hud')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openPanel();
    });
  }

  private renderActiveBar(visible: boolean): void {
    const root = this.ensureRoot('bar');
    const show = visible && this.mode !== 'none';
    const hash = `${show}|${this.mode}|${this.isWalkingNow}`;
    if (hash === this.lastBarHash) return;
    this.lastBarHash = hash;

    if (!show) {
      root.innerHTML = '';
      return;
    }

    const label =
      this.mode === 'sishna_sahishna'
        ? 'Sishna + Sahishna · Holding Hands'
        : this.mode === 'sishna_aswin'
          ? 'Sishna + Aswin · Holding Hands'
          : 'Sishna + Aswin + Sahishna · 3-Person Walk';

    root.innerHTML = `
      <div
        id="walk-together-active-bar"
        class="interactive"
        style="position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom,20px));transform:translateX(-50%);pointer-events:auto;display:flex;align-items:center;gap:12px;padding:9px 14px;border-radius:18px;border:1.5px solid rgba(142,245,190,0.75);background:linear-gradient(160deg,rgba(16,44,50,0.92),rgba(10,20,34,0.95));backdrop-filter:blur(10px);color:#f2fff8;box-shadow:0 12px 30px rgba(0,0,0,0.58);max-width:min(500px,92vw);"
      >
        <span style="font-size:18px;">🤝</span>
        <div style="flex:1;min-width:140px;">
          <div style="font-size:12px;font-weight:800;color:#b4ffdc;">WALK TOGETHER ACTIVE</div>
          <div style="font-size:11px;color:#e4f8f0;">${label} · ${this.isWalkingNow ? 'Walking together' : 'Standing together'}</div>
        </div>
        <button
          type="button"
          id="btn-end-walk-together"
          class="interactive"
          style="min-height:38px;padding:7px 13px;border-radius:12px;border:1px solid rgba(255,168,168,0.75);background:rgba(196,52,78,0.88);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap;"
        >End Walking Together</button>
      </div>
    `;

    root.querySelector('#btn-end-walk-together')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stop(undefined, true);
    });
  }

  private renderModal(): void {
    const root = this.ensureRoot('modal');
    if (!this.panelOpen) {
      root.innerHTML = '';
      return;
    }

    const av = this.lastAvailability;
    const modes: Array<{
      id: Exclude<WalkTogetherModeId, 'none'>;
      title: string;
      desc: string;
      icon: string;
      ok: boolean;
      reason?: string;
    }> = [
      {
        id: 'sishna_sahishna',
        title: 'Sishna + Sahishna',
        desc: 'Hold hands and stroll side-by-side with Sahishna at a comfortable synchronized pace.',
        icon: '👭',
        ok: av.sahishna,
        reason: 'Invite Sahishna via Companion Phone first.',
      },
      {
        id: 'sishna_aswin',
        title: 'Sishna + Aswin',
        desc: 'Hold hands and walk together smoothly beside Aswin across paths and gardens.',
        icon: '🤝',
        ok: av.aswin,
        reason: 'Invite Aswin via Companion Phone first.',
      },
      {
        id: 'triple',
        title: 'Sishna + Aswin + Sahishna',
        desc: 'Three-person hand-holding walk with Sishna in the center, Aswin on her right and Sahishna on her left.',
        icon: '✨',
        ok: av.aswin && av.sahishna,
        reason: !av.aswin && !av.sahishna
          ? 'Invite both Aswin and Sahishna via Companion Phone first.'
          : !av.aswin
            ? 'Invite Aswin via Companion Phone first.'
            : 'Invite Sahishna via Companion Phone first.',
      },
    ];

    const cardsHtml = modes
      .map((m) => {
        const isCurrent = this.mode === m.id;
        return `
          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;padding:14px;border-radius:16px;border:1.5px solid ${isCurrent ? '#8ef5be' : m.ok ? 'rgba(136,238,200,0.45)' : 'rgba(255,255,255,0.14)'};background:${isCurrent ? 'rgba(34,126,96,0.28)' : 'rgba(255,255,255,0.06)'};">
            <div>
              <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;color:#fff;">
                <span style="font-size:21px;">${m.icon}</span>
                <span>${m.title}</span>
              </div>
              <p style="margin:7px 0 0;font-size:12px;line-height:1.45;color:#dbeee8;">${m.desc}</p>
            </div>
            ${
              m.ok
                ? `<button type="button" class="interactive" data-walk-mode="${m.id}" style="min-height:42px;padding:8px 14px;border-radius:12px;border:1px solid #b8ffe4;background:linear-gradient(135deg,#1d8e72,#22689c);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">${isCurrent ? '● ACTIVE — RESTART' : '🤝 START WALKING TOGETHER'}</button>`
                : `<div style="font-size:11.5px;color:#ffd096;padding:7px 10px;border-radius:10px;background:rgba(255,190,110,0.12);border:1px solid rgba(255,190,110,0.3);">🔒 ${m.reason}</div>`
            }
          </div>
        `;
      })
      .join('');

    root.innerHTML = `
      <div
        id="walk-together-backdrop"
        class="interactive"
        style="position:fixed;inset:0;pointer-events:auto;background:rgba(8,12,24,0.72);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;"
      >
        <div
          id="walk-together-panel"
          class="interactive"
          style="width:min(700px,95vw);max-height:86dvh;display:flex;flex-direction:column;border-radius:24px;background:linear-gradient(165deg,rgba(16,34,48,0.98),rgba(10,16,32,0.98));border:2px solid rgba(136,238,200,0.62);box-shadow:0 24px 64px rgba(0,0,0,0.7);color:#f4fffb;overflow:hidden;"
        >
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.12);">
            <div>
              <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#8ef5be;">🤝 HAND-HOLDING WALK SYSTEM</div>
              <div style="font-size:19px;font-weight:800;color:#fff;margin-top:2px;">Walk Together</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="wt-open-phone" class="interactive" style="min-height:40px;padding:7px 12px;border-radius:11px;border:1px solid rgba(186,150,255,0.65);background:rgba(126,72,216,0.34);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">📱 Invite Companions</button>
              <button type="button" id="wt-close" class="interactive" style="min-width:42px;min-height:42px;border-radius:50%;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.10);color:#fff;font-size:15px;font-weight:700;cursor:pointer;">✕</button>
            </div>
          </div>

          <div style="padding:14px 20px 18px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;">
            ${cardsHtml}
          </div>

          ${
            this.mode !== 'none'
              ? `<div style="padding:12px 20px;border-top:1px solid rgba(255,255,255,0.10);display:flex;justify-content:center;">
                  <button type="button" id="wt-modal-stop" class="interactive" style="min-height:42px;padding:9px 22px;border-radius:12px;border:1px solid rgba(255,168,168,0.75);background:rgba(196,52,78,0.88);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;">End Walking Together</button>
                </div>`
              : ''
          }
        </div>
      </div>
    `;

    root.querySelector('#wt-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePanel();
    });
    root.querySelector('#walk-together-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.closePanel();
    });
    root.querySelector('#wt-open-phone')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closePanel();
      this.callbacks.onOpenCompanionPhone();
    });
    root.querySelector('#wt-modal-stop')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.stop(undefined, true);
      this.closePanel();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-walk-mode]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mode = btn.dataset.walkMode as Exclude<WalkTogetherModeId, 'none'> | undefined;
        if (mode) {
          this.onSelectModeHook?.(mode);
        }
      });
    });
  }

  private onSelectModeHook: ((mode: Exclude<WalkTogetherModeId, 'none'>) => void) | null = null;
  setOnSelectMode(fn: (mode: Exclude<WalkTogetherModeId, 'none'>) => void): void {
    this.onSelectModeHook = fn;
  }
}
