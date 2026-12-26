import * as THREE from 'three';
import { getSharedAswinAvatar, type AswinAnimationMode, type AswinExpression } from './aswinAvatar';
import { getSharedSahishnaAvatar, type FamilyAnimationMode, type FamilyExpression } from './familyAvatars';
import type { FacialExpression } from './beautyCatalog';
import type { SishnaAvatar } from './sishnaAvatar';
import type { AnimationMode } from './types';
import {
  findCompanionAnimationById,
  type CompanionAnimationDef,
  type ParticipantId,
} from './companionAnimationsCatalog';
import { InteractionPropsSystem, type SpawnedPropSession } from './interactionPropsSystem';

export interface CompanionAvailability {
  aswin: boolean;
  sahishna: boolean;
}

export interface CompanionAnimationPlaybackContext {
  worldKey: string | null;
  avatar: SishnaAvatar;
  camera: THREE.PerspectiveCamera;
  availability: CompanionAvailability;
  sampleY: (x: number, z: number) => number | null;
  onSyncSishnaTransform?: (pos: THREE.Vector3, rotY: number) => void;
  onSetExternalCompanionControl?: (id: 'aswin' | 'sahishna', controlled: boolean) => void;
  onFeedback?: (msg: string) => void;
}

export interface ActiveCompanionAnimationState {
  active: boolean;
  animationId: string | null;
  name: string;
  icon: string;
  mode: string | null;
  participants: ParticipantId[];
  progress: number;
  elapsed: number;
  duration: number;
  sessionId: string | null;
  activePropCount: number;
  statusCaption: string;
}

interface SavedTransform {
  pos: THREE.Vector3;
  rotY: number;
  parent: THREE.Object3D | null;
  visible: boolean;
}

/**
 * Universal Companion Animation Controller.
 * Orchestrates 1-, 2-, and 3-character synchronized animations across all worlds,
 * integrates automatically with InteractionPropsSystem for temporary prop spawning/cleanup,
 * frames the camera smoothly on Sishna & participants, and restores normal movement afterward.
 */
export class CompanionAnimationsController {
  readonly propsSystem = new InteractionPropsSystem();

  private activeDef: CompanionAnimationDef | null = null;
  private activeSession: SpawnedPropSession | null = null;
  private activeWorldKey: string | null = null;
  private animElapsed = 0;
  private statusCaption = '';

  private savedSishna: SavedTransform | null = null;
  private savedAswin: SavedTransform | null = null;
  private savedSahishna: SavedTransform | null = null;
  private currentParticipants = new Set<ParticipantId>();
  private externalReleaseCallback: ((id: 'aswin' | 'sahishna', controlled: boolean) => void) | null = null;
  private syncSishnaCallback: ((pos: THREE.Vector3, rotY: number) => void) | null = null;

  private readonly camCurrentPos = new THREE.Vector3();
  private readonly camCurrentLook = new THREE.Vector3();
  private camInitialized = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (!this.activeDef) return;
        const k = e.key.toLowerCase();
        if (k === 'escape' || k === 'w' || k === 'a' || k === 's' || k === 'd') {
          this.stopAnimation();
        }
      });
    }
  }

  isPlaying(): boolean {
    return this.activeDef !== null;
  }

  getControllingCompanions(): { aswin: boolean; sahishna: boolean } {
    return {
      aswin: this.activeDef !== null && this.currentParticipants.has('aswin'),
      sahishna: this.activeDef !== null && this.currentParticipants.has('sahishna'),
    };
  }

  checkCanPlay(
    def: CompanionAnimationDef,
    worldKey: string | null,
    availability: CompanionAvailability
  ): { ok: boolean; reason?: string } {
    if (!worldKey) {
      return { ok: false, reason: 'Enter a playable world first.' };
    }
    if (def.participants.includes('aswin') && !availability.aswin) {
      return { ok: false, reason: 'Invite Aswin via Companion Phone first.' };
    }
    if (def.participants.includes('sahishna') && !availability.sahishna) {
      return { ok: false, reason: 'Invite Sahishna via Companion Phone first.' };
    }
    const envCheck = this.propsSystem.checkEnvironment(def.envRequirement, worldKey);
    if (!envCheck.ok) {
      return envCheck;
    }
    return { ok: true };
  }

  startAnimation(animationId: string, ctx: CompanionAnimationPlaybackContext): { ok: boolean; reason?: string } {
    const def = findCompanionAnimationById(animationId);
    if (!def) {
      return { ok: false, reason: 'Animation not found.' };
    }

    const check = this.checkCanPlay(def, ctx.worldKey, ctx.availability);
    if (!check.ok) {
      ctx.onFeedback?.(`⚠️ ${check.reason}`);
      return check;
    }

    // Safely clean up any prior animation before starting a new one
    if (this.activeDef) {
      this.stopAnimation();
    }

    const anchor = this.propsSystem.findSuitableAnchor(
      ctx.avatar.root.position,
      ctx.avatar.root.rotation.y,
      ctx.sampleY
    );
    const yaw = ctx.avatar.root.rotation.y;

    // Spawn temporary props & compute participant slots
    const session = this.propsSystem.spawnSession(
      def.propKit,
      anchor,
      yaw,
      def.participants.length,
      ctx.sampleY
    );

    this.activeDef = def;
    this.activeSession = session;
    this.activeWorldKey = ctx.worldKey;
    this.animElapsed = 0;
    this.statusCaption = `${def.name}…`;
    this.currentParticipants = new Set(def.participants);
    this.externalReleaseCallback = ctx.onSetExternalCompanionControl ?? null;
    this.syncSishnaCallback = ctx.onSyncSishnaTransform ?? null;

    // Snapshot pre-animation transforms & parents so characters return cleanly afterward
    this.savedSishna = {
      pos: ctx.avatar.root.position.clone(),
      rotY: ctx.avatar.root.rotation.y,
      parent: ctx.avatar.root.parent,
      visible: ctx.avatar.root.visible,
    };

    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();

    if (this.currentParticipants.has('aswin')) {
      void aswin.load();
      this.savedAswin = {
        pos: aswin.root.position.clone(),
        rotY: aswin.root.rotation.y,
        parent: aswin.root.parent,
        visible: aswin.root.visible,
      };
      this.externalReleaseCallback?.('aswin', true);
      // CRITICAL FIX: Reparent to world-origin propsSystem.root so world-space slot positions
      // are never double-offset by GlobalCompanion_aswin / AswinCompanionHost!
      if (aswin.root.parent !== this.propsSystem.root) {
        this.propsSystem.root.add(aswin.root);
      }
      aswin.root.visible = true;
      aswin.root.scale.set(1, 1, 1);
    } else {
      this.savedAswin = null;
    }

    if (this.currentParticipants.has('sahishna')) {
      void sahishna.load();
      this.savedSahishna = {
        pos: sahishna.root.position.clone(),
        rotY: sahishna.root.rotation.y,
        parent: sahishna.root.parent,
        visible: sahishna.root.visible,
      };
      this.externalReleaseCallback?.('sahishna', true);
      if (sahishna.root.parent !== this.propsSystem.root) {
        this.propsSystem.root.add(sahishna.root);
      }
      sahishna.root.visible = true;
      sahishna.root.scale.set(1, 1, 1);
    } else {
      this.savedSahishna = null;
    }

    // Position all participating characters cleanly into their assigned world-space prop slots
    def.participants.forEach((pid, idx) => {
      const slot = session.participantSlots[idx] ?? session.participantSlots[0];
      if (!slot) return;
      const yPos = slot.isSeated ? slot.position.y - 0.04 : slot.position.y;
      if (pid === 'sishna') {
        const p = new THREE.Vector3(slot.position.x, yPos, slot.position.z);
        ctx.avatar.root.position.copy(p);
        ctx.avatar.root.rotation.set(0, slot.rotationY, 0);
        this.syncSishnaCallback?.(p, slot.rotationY);
      } else if (pid === 'aswin') {
        aswin.root.visible = true;
        aswin.root.position.set(slot.position.x, yPos, slot.position.z);
        aswin.root.rotation.set(0, slot.rotationY, 0);
      } else if (pid === 'sahishna') {
        sahishna.root.visible = true;
        sahishna.root.position.set(slot.position.x, yPos, slot.position.z);
        sahishna.root.rotation.set(0, slot.rotationY, 0);
      }
    });

    this.camCurrentPos.copy(ctx.camera.position);
    this.camCurrentLook.copy(anchor).add(new THREE.Vector3(0, 1.25, 0));
    this.camInitialized = true;

    ctx.onFeedback?.(`${def.icon} Playing: ${def.name}`);
    return { ok: true };
  }

  stopAnimation(notify?: (msg: string) => void | false): void {
    const prevName = this.activeDef?.name ?? null;
    if (this.activeSession) {
      this.propsSystem.endSession(this.activeSession.sessionId);
      this.activeSession = null;
    }

    const restoreCompanion = (
      id: 'aswin' | 'sahishna',
      saved: SavedTransform | null,
      root: THREE.Group
    ) => {
      const worldPos = root.position.clone();
      const worldRotY = root.rotation.y;
      if (saved?.parent) {
        if (
          saved.parent.name.includes('GlobalCompanion_') ||
          saved.parent.name.includes('AswinCompanionHost')
        ) {
          saved.parent.position.set(worldPos.x, saved.parent.position.y, worldPos.z);
          saved.parent.rotation.y = worldRotY;
          saved.parent.add(root);
          root.position.set(0, 0, 0);
          root.rotation.set(0, 0, 0);
        } else {
          saved.parent.add(root);
          root.position.set(worldPos.x, saved.pos.y, worldPos.z);
          root.rotation.set(0, worldRotY, 0);
        }
        root.visible = saved.visible;
      }
      this.externalReleaseCallback?.(id, false);
    };

    // Release companion external control & reparent back cleanly so normal following resumes seamlessly
    if (this.currentParticipants.has('aswin')) {
      const aswin = getSharedAswinAvatar();
      restoreCompanion('aswin', this.savedAswin, aswin.root);
      aswin.setMode('idle');
      aswin.setExpression('smile');
    }
    if (this.currentParticipants.has('sahishna')) {
      const sahishna = getSharedSahishnaAvatar();
      restoreCompanion('sahishna', this.savedSahishna, sahishna.root);
      sahishna.setMode('idle');
      sahishna.setExpression('smile');
    }

    this.activeDef = null;
    this.animElapsed = 0;
    this.statusCaption = '';
    this.currentParticipants.clear();
    this.camInitialized = false;

    if (prevName && typeof notify === 'function') {
      notify(`✨ Finished ${prevName} — temporary props cleared!`);
    }
  }

  onWorldChanged(newWorldKey: string | null): void {
    if (newWorldKey !== this.activeWorldKey) {
      if (this.activeDef) {
        this.stopAnimation();
      }
      this.propsSystem.clearAllSessions();
      this.activeWorldKey = newWorldKey;
    }
  }

  getState(): ActiveCompanionAnimationState {
    const def = this.activeDef;
    return {
      active: def !== null,
      animationId: def?.id ?? null,
      name: def?.name ?? '',
      icon: def?.icon ?? '',
      mode: def?.mode ?? null,
      participants: def ? [...def.participants] : [],
      progress: def ? Math.min(1, this.animElapsed / Math.max(0.1, def.durationSec)) : 0,
      elapsed: this.animElapsed,
      duration: def?.durationSec ?? 0,
      sessionId: this.activeSession?.sessionId ?? null,
      activePropCount: this.propsSystem.getActiveSessionCount(),
      statusCaption: this.statusCaption,
    };
  }

  /**
   * Steps active choreography, updates temporary interaction props, and frames the camera.
   * Returns `true` if an animation is actively controlling participants/camera this frame.
   */
  update(
    dt: number,
    elapsed: number,
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    onFinishedFeedback?: (msg: string) => void
  ): boolean {
    const phaseMap = new Map<string, number>();

    if (!this.activeDef || !this.activeSession) {
      // Still tick closing prop animations so fade-out finishes smoothly!
      this.propsSystem.update(dt, elapsed);
      return false;
    }

    const def = this.activeDef;
    const sess = this.activeSession;
    this.animElapsed += dt;
    const progress = Math.min(1, this.animElapsed / Math.max(0.1, def.durationSec));
    phaseMap.set(sess.sessionId, progress);

    const aswin = getSharedAswinAvatar();
    const sahishna = getSharedSahishnaAvatar();

    const applySishna = (anim: AnimationMode, expr?: FacialExpression) => {
      avatar.setMode(anim);
      if (expr) avatar.setExpression(expr);
    };
    const applyAswin = (anim: AswinAnimationMode, expr: AswinExpression) => {
      aswin.setMoveSpeed(0);
      aswin.setMode(anim);
      aswin.setExpression(expr);
      aswin.update(dt);
    };
    const applySahishna = (anim: FamilyAnimationMode, expr: FamilyExpression) => {
      sahishna.setMoveSpeed(0);
      sahishna.setMode(anim);
      sahishna.setExpression(expr);
      sahishna.update(dt);
    };

    const setSlotPos = (pid: ParticipantId, idx: number, extraLocalX = 0, extraY = 0, extraYaw = 0) => {
      const slot = sess.participantSlots[idx] ?? sess.participantSlots[0];
      if (!slot) return;
      const cos = Math.cos(sess.yaw);
      const sin = Math.sin(sess.yaw);
      const wx = slot.position.x + extraLocalX * cos;
      const wz = slot.position.z - extraLocalX * sin;
      const wy = (slot.isSeated ? slot.position.y - 0.04 : slot.position.y) + extraY;
      const ry = slot.rotationY + extraYaw;
      if (pid === 'sishna') {
        avatar.root.position.set(wx, wy, wz);
        avatar.root.rotation.set(0, ry, 0);
        this.syncSishnaCallback?.(avatar.root.position, ry);
      } else if (pid === 'aswin') {
        aswin.root.position.set(wx, wy, wz);
        aswin.root.rotation.set(0, ry, 0);
      } else if (pid === 'sahishna') {
        sahishna.root.position.set(wx, wy, wz);
        sahishna.root.rotation.set(0, ry, 0);
      }
    };

    // ==================== SYNCHRONIZED CHOREOGRAPHY PER ANIMATION ====================
    const choreo = def.choreography;

    if (choreo === 'water_bottle_surprise') {
      // Phase 1 (0.00-0.22): Sishna raises water bottle above Aswin's head
      // Phase 2 (0.22-0.58): Water pours & splashes on Aswin; Aswin reacts surprised & shakes head!
      // Phase 3 (0.58-0.78): Aswin wipes face; Sishna laughs!
      // Phase 4 (0.78-1.00): Both burst into friendly shared laughter!
      if (progress < 0.22) {
        this.statusCaption = 'Sishna playfully raises the water bottle above Aswin…';
        setSlotPos('sishna', 0, 0.05);
        setSlotPos('aswin', 1, 0);
        applySishna('wave', 'smile');
        applyAswin('idle', 'smile');
      } else if (progress < 0.58) {
        this.statusCaption = '💦 Splash! Sishna pours water over Aswin’s head!';
        setSlotPos('sishna', 0, 0.08);
        const shakeYaw = Math.sin(elapsed * 22) * 0.28;
        setSlotPos('aswin', 1, 0.08, Math.abs(Math.sin(elapsed * 12)) * 0.04, shakeYaw);
        applySishna('wave', 'happy');
        applyAswin('wave', 'surprised');
      } else if (progress < 0.78) {
        this.statusCaption = 'Aswin shakes off the water and wipes his face while Sishna laughs!';
        setSlotPos('sishna', 0, -0.04, Math.abs(Math.sin(elapsed * 9)) * 0.04);
        setSlotPos('aswin', 1, 0.14, 0, Math.sin(elapsed * 14) * 0.18);
        applySishna('dance', 'happy');
        applyAswin('nod', 'surprised');
      } else {
        this.statusCaption = '😂 Both burst into laughter together!';
        setSlotPos('sishna', 0, 0, Math.abs(Math.sin(elapsed * 8)) * 0.03);
        setSlotPos('aswin', 1, 0, Math.abs(Math.sin(elapsed * 8 + 1)) * 0.03);
        applySishna('wave', 'happy');
        applyAswin('laugh', 'happy');
      }
    } else if (choreo === 'mock_fight_laughter') {
      // Harmless comedy choreography: playful feints, fake blocks, comedic balance wobble, then shared laughter
      if (progress < 0.24) {
        this.statusCaption = 'Playful comedy stance & goofy feint!';
        setSlotPos('sishna', 0, Math.sin(elapsed * 7) * 0.12);
        setSlotPos('aswin', 1, -Math.sin(elapsed * 7) * 0.12);
        applySishna('wave', 'smile');
        applyAswin('wave', 'smile');
      } else if (progress < 0.54) {
        this.statusCaption = '😂 Playful dodge & exaggerated fake block!';
        const lunge = Math.sin(elapsed * 8.5) * 0.18;
        setSlotPos('sishna', 0, lunge, Math.abs(lunge) * 0.18);
        setSlotPos('aswin', 1, lunge * 0.85, Math.abs(lunge) * 0.12, Math.sin(elapsed * 9) * 0.22);
        applySishna('dance', 'smile');
        applyAswin('examine', 'surprised');
      } else if (progress < 0.72) {
        this.statusCaption = 'Comedic exaggerated balance hop — completely harmless!';
        setSlotPos('sishna', 0, -0.05);
        const wobble = Math.sin(elapsed * 16) * 0.25;
        setSlotPos('aswin', 1, 0.26, Math.abs(Math.sin(elapsed * 10)) * 0.10, wobble);
        applySishna('wave', 'happy');
        applyAswin('wave', 'surprised');
      } else {
        this.statusCaption = '😂 Both stop and burst into synchronized laughter!';
        setSlotPos('sishna', 0, 0, Math.abs(Math.sin(elapsed * 8)) * 0.03);
        setSlotPos('aswin', 1, 0, Math.abs(Math.sin(elapsed * 8 + 1)) * 0.03);
        applySishna('wave', 'happy');
        applyAswin('laugh', 'happy');
      }
    } else if (choreo === 'water_splash_chase') {
      if (progress < 0.48) {
        this.statusCaption = '🌊 Playfully splashing water back and forth!';
        setSlotPos('sishna', 0, Math.sin(elapsed * 6) * 0.15, Math.abs(Math.sin(elapsed * 6)) * 0.05);
        setSlotPos('aswin', 1, -Math.sin(elapsed * 6) * 0.15, Math.abs(Math.cos(elapsed * 6)) * 0.05);
        applySishna('wave', 'happy');
        applyAswin('wave', 'happy');
      } else if (progress < 0.80) {
        this.statusCaption = '💦 Cheerful playful chase around the water!';
        const ang = (progress - 0.48) * Math.PI * 3.8;
        const r = 1.05;
        const sx = sess.center.x + Math.cos(ang) * r;
        const sz = sess.center.z + Math.sin(ang) * r;
        const ax = sess.center.x + Math.cos(ang + Math.PI * 0.85) * r;
        const az = sess.center.z + Math.sin(ang + Math.PI * 0.85) * r;
        avatar.root.position.set(sx, sess.center.y, sz);
        avatar.root.rotation.set(0, Math.atan2(-Math.sin(ang), Math.cos(ang)), 0);
        this.syncSishnaCallback?.(avatar.root.position, avatar.root.rotation.y);
        aswin.root.position.set(ax, sess.center.y, az);
        aswin.root.rotation.set(0, Math.atan2(-Math.sin(ang + Math.PI * 0.85), Math.cos(ang + Math.PI * 0.85)), 0);
        applySishna('walk', 'happy');
        applyAswin('run', 'happy');
      } else {
        this.statusCaption = '😂 Stopping to catch their breath and laugh!';
        setSlotPos('sishna', 0);
        setSlotPos('aswin', 1);
        applySishna('wave', 'happy');
        applyAswin('laugh', 'happy');
      }
    } else if (choreo === 'shoulder_tap') {
      if (progress < 0.30) {
        this.statusCaption = 'Sishna sneaks up for a playful shoulder tap…';
        setSlotPos('sishna', 0, progress * 0.45);
        setSlotPos('aswin', 1, 0, 0, Math.PI); // Facing away initially
        applySishna('walk', 'smile');
        applyAswin('idle', 'neutral');
      } else if (progress < 0.56) {
        this.statusCaption = 'Tap! Aswin spins around surprised!';
        setSlotPos('sishna', 0, 0.14);
        const turnT = Math.min(1, (progress - 0.30) / 0.16);
        setSlotPos('aswin', 1, 0, Math.sin(turnT * Math.PI) * 0.08, Math.PI * (1 - turnT));
        applySishna('wave', 'smile');
        applyAswin('wave', 'surprised');
      } else {
        this.statusCaption = '😄 Both laugh and exchange a funny gesture!';
        setSlotPos('sishna', 0);
        setSlotPos('aswin', 1);
        applySishna('wave', 'happy');
        applyAswin('laugh', 'happy');
      }
    } else if (choreo === 'friendly_push_react') {
      if (progress < 0.32) {
        this.statusCaption = 'Sishna gives a gentle, playful shoulder nudge…';
        setSlotPos('sishna', 0, Math.sin((progress / 0.32) * Math.PI) * 0.18);
        setSlotPos('aswin', 1, 0);
        applySishna('wave', 'smile');
        applyAswin('idle', 'smile');
      } else if (progress < 0.62) {
        this.statusCaption = 'Aswin responds with a theatrical comedic hop-back!';
        const hop = Math.sin(((progress - 0.32) / 0.30) * Math.PI);
        setSlotPos('sishna', 0, 0);
        setSlotPos('aswin', 1, hop * 0.36, hop * 0.14, hop * 0.18);
        applySishna('dance', 'happy');
        applyAswin('wave', 'surprised');
      } else {
        this.statusCaption = '😂 Both burst out laughing together!';
        setSlotPos('sishna', 0);
        setSlotPos('aswin', 1);
        applySishna('wave', 'happy');
        applyAswin('laugh', 'happy');
      }
    } else if (
      choreo === 'tea_table' ||
      choreo === 'chess' ||
      choreo === 'drawing' ||
      choreo === 'board_game' ||
      choreo === 'read_book' ||
      choreo === 'picnic' ||
      choreo === 'campfire' ||
      choreo === 'stargazing'
    ) {
      this.statusCaption =
        choreo === 'tea_table'
          ? '☕ Sipping warm tea, enjoying snacks & chatting…'
          : choreo === 'chess'
            ? '♟️ Thinking through chess moves together…'
            : choreo === 'campfire'
              ? '🔥 Roasting marshmallows around the cozy campfire…'
              : choreo === 'picnic'
                ? '🧺 Enjoying a relaxing picnic together…'
                : choreo === 'stargazing'
                  ? '🌌 Admiring the sky together…'
                  : choreo === 'drawing'
                    ? '🎨 Sketching and colouring side by side…'
                    : choreo === 'board_game'
                      ? '🎲 Rolling dice and moving game tokens…'
                      : '📖 Reading comfortably together…';

      def.participants.forEach((pid, idx) => {
        setSlotPos(pid, idx);
        if (pid === 'sishna') applySishna('sit_chair', 'happy');
        else if (pid === 'aswin') applyAswin('sit_chair', 'smile');
        else if (pid === 'sahishna') applySahishna('sit_chair', 'happy');
      });
    } else if (choreo === 'badminton' || choreo === 'play_catch') {
      this.statusCaption =
        choreo === 'badminton' ? '🏸 Live badminton rally!' : '🏐 Tossing the ball back and forth!';
      def.participants.forEach((pid, idx) => {
        const sway = Math.sin(elapsed * 4.2 + idx * 1.8) * 0.18;
        const hop = Math.max(0, Math.sin(elapsed * 5.0 + idx * Math.PI)) * 0.08;
        setSlotPos(pid, idx, sway, hop);
        if (pid === 'sishna') applySishna('wave', 'happy');
        else if (pid === 'aswin') applyAswin('wave', 'happy');
        else if (pid === 'sahishna') applySahishna('excited', 'happy');
      });
    } else if (choreo === 'selfie') {
      this.statusCaption = progress > 0.48 && progress < 0.65 ? '📸 Click! Perfect smile!' : '🤳 Posing for a selfie…';
      def.participants.forEach((pid, idx) => {
        setSlotPos(pid, idx);
        if (pid === 'sishna') applySishna('wave', 'happy');
        else if (pid === 'aswin') applyAswin('wave', 'happy');
        else if (pid === 'sahishna') applySahishna('wave', 'happy');
      });
    } else if (choreo === 'high_five' || choreo === 'fist_bump') {
      const peak = Math.sin(progress * Math.PI);
      this.statusCaption = choreo === 'high_five' ? '🙌 Awesome High-Five!' : '👊 Cool Fist Bump!';
      def.participants.forEach((pid, idx) => {
        const inward = idx === 0 ? peak * 0.18 : -peak * 0.18;
        setSlotPos(pid, idx, inward, peak * 0.07);
        if (pid === 'sishna') applySishna('wave', 'happy');
        else if (pid === 'aswin') applyAswin('wave', 'happy');
        else if (pid === 'sahishna') applySahishna('excited', 'happy');
      });
    } else if (choreo === 'walk_hold_hands') {
      this.statusCaption = '👭 Strolling warmly hand in hand…';
      const walkStep = Math.sin(progress * Math.PI * 2) * 0.45;
      def.participants.forEach((pid, idx) => {
        const slot = sess.participantSlots[idx] ?? sess.participantSlots[0];
        const fwdX = Math.sin(sess.yaw) * walkStep;
        const fwdZ = Math.cos(sess.yaw) * walkStep;
        if (pid === 'sishna') {
          avatar.root.position.set(slot.position.x + fwdX, slot.position.y, slot.position.z + fwdZ);
          avatar.root.rotation.set(0, sess.yaw, 0);
          this.syncSishnaCallback?.(avatar.root.position, sess.yaw);
          applySishna('walk', 'happy');
        } else if (pid === 'aswin') {
          aswin.root.position.set(slot.position.x + fwdX, slot.position.y, slot.position.z + fwdZ);
          aswin.root.rotation.set(0, sess.yaw, 0);
          applyAswin('walk', 'happy');
        } else if (pid === 'sahishna') {
          sahishna.root.position.set(slot.position.x + fwdX, slot.position.y, slot.position.z + fwdZ);
          sahishna.root.rotation.set(0, sess.yaw, 0);
          applySahishna('walk', 'happy');
        }
      });
    } else {
      // Dance, celebrate_jump, bubbles, stretch, kite_fly, ice_cream, cooking, wave_pose
      this.statusCaption = `${def.icon} ${def.name}…`;
      def.participants.forEach((pid, idx) => {
        const hop =
          choreo === 'celebrate_jump'
            ? Math.abs(Math.sin(elapsed * 7.2 + idx)) * 0.22
            : choreo === 'dance'
              ? Math.abs(Math.sin(elapsed * 5.8 + idx * 0.8)) * 0.08
              : 0;
        const spin = choreo === 'dance' ? Math.sin(elapsed * 2.2 + idx) * 0.35 : 0;
        setSlotPos(pid, idx, 0, hop, spin);
        if (pid === 'sishna') {
          applySishna(choreo === 'dance' ? 'dance' : 'wave', 'happy');
        } else if (pid === 'aswin') {
          applyAswin(choreo === 'dance' || choreo === 'celebrate_jump' ? 'wave' : 'talk', 'happy');
        } else if (pid === 'sahishna') {
          applySahishna(choreo === 'dance' || choreo === 'celebrate_jump' ? 'excited' : 'wave', 'happy');
        }
      });
    }

    // Update temporary props & particle effects synchronized with animation phase
    this.propsSystem.update(dt, elapsed, phaseMap);

    // ==================== CINEMATIC CAMERA FRAMING ====================
    // Frame Sishna + all participants + props smoothly without cutting anyone off
    const camDist =
      def.propKit === 'badminton_set' || def.propKit === 'ball_prop'
        ? 5.6
        : def.participants.length === 3
          ? 4.9
          : def.participants.length === 2
            ? 4.1
            : 3.3;
    const camHeight = def.propKit === 'kite_prop' ? 2.6 : 1.95;
    const orbitYaw = sess.yaw + Math.sin(progress * Math.PI * 0.65) * 0.28;
    const desiredCamPos = new THREE.Vector3(
      sess.center.x + Math.sin(orbitYaw) * camDist,
      sess.center.y + camHeight,
      sess.center.z + Math.cos(orbitYaw) * camDist
    );
    const desiredLook = new THREE.Vector3(
      sess.center.x,
      sess.center.y + (def.propKit === 'kite_prop' ? 2.1 : 1.28),
      sess.center.z
    );

    if (!this.camInitialized) {
      this.camCurrentPos.copy(desiredCamPos);
      this.camCurrentLook.copy(desiredLook);
      this.camInitialized = true;
    } else {
      const k = 1 - Math.exp(-5.5 * Math.min(dt, 0.05));
      this.camCurrentPos.lerp(desiredCamPos, k);
      this.camCurrentLook.lerp(desiredLook, k);
    }
    camera.position.copy(this.camCurrentPos);
    camera.lookAt(this.camCurrentLook);

    // Finish cleanly when duration completes
    if (this.animElapsed >= def.durationSec) {
      this.stopAnimation(onFinishedFeedback);
      return false;
    }

    return true;
  }
}
