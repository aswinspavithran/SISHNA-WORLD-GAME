import * as THREE from 'three';
import {
  getSharedAswinAvatar,
  type AswinAnimationMode,
  type AswinExpression,
} from '../../aswinAvatar';
import type { HarbourNavGrid, NavWaypoint } from '../paradise_island/harbourNav';
import type {
  CampusBoxCollider,
  CampusCircleCollider,
  CompanionCommand,
  CompanionDialogueState,
  CompanionMode,
} from './campusTypes';

export interface AswinCompanionNavContext {
  locationId: string;
  locationName: string;
  navGrid?: HarbourNavGrid;
  boxColliders?: CampusBoxCollider[];
  circleColliders?: CampusCircleCollider[];
  seatCandidates?: Array<{
    position: THREE.Vector3;
    rotationY: number;
    label: string;
  }>;
  currentZoneLabel?: string;
}

import type { CompanionTransportOverride } from '../../globalCompanion';

export interface AswinCompanionHandle {
  root: THREE.Group;
  getMode(): CompanionMode;
  getDialogueState(): CompanionDialogueState | null;
  getStatusLabel(): string;
  getPosition(): { x: number; y: number; z: number; rotY: number };
  getAnimationMode(): AswinAnimationMode;
  getExpression(): AswinExpression;
  setMode(mode: CompanionMode, anchorPos?: THREE.Vector3, anchorRotY?: number): void;
  setVehicleTransportOverride(override: CompanionTransportOverride | null): void;
  disembarkTo(pos: THREE.Vector3, rotY: number): void;
  issueCommand(
    cmd: CompanionCommand,
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: AswinCompanionNavContext
  ): { mode: CompanionMode; feedback: string };
  selectDialogueTopic(topicIndex: number, navCtx?: AswinCompanionNavContext): void;
  closeDialogue(): void;
  cycleMode(playerPos: THREE.Vector3, playerRotY: number): CompanionMode;
  notifyZoneChanged(zoneLabel: string): string | null;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    playerSeated: boolean,
    sampleY: (x: number, z: number) => number | null,
    navCtx?: AswinCompanionNavContext
  ): void;
  dispose(): void;
}

interface DialogueEntry {
  topic: string;
  reply: string;
  expression: AswinExpression;
  anim: AswinAnimationMode;
}

function getLocationDialogues(locationId: string, zoneLabel?: string): DialogueEntry[] {
  const z = zoneLabel || 'this place';
  if (locationId === 'jyothi_engineering_college') {
    return [
      {
        topic: 'Ask about Jyothi campus',
        reply: `Jyothi Engineering College always has such a peaceful vibe around ${z}. Want to walk over to the labs or the amphitheatre next?`,
        expression: 'smile',
        anim: 'talk',
      },
      {
        topic: 'Talk about engineering projects',
        reply: 'The Mechatronics and AI labs inside the Main Block are my favourite spots. Always fun checking out the robotics demos together!',
        expression: 'happy',
        anim: 'talk',
      },
      {
        topic: 'Take a break at the canteen',
        reply: 'Sounds like a great idea! Lead the way whenever you want to head over to the canteen or gardens.',
        expression: 'smile',
        anim: 'nod',
      },
    ];
  }
  if (locationId === 'gec_thrissur') {
    return [
      {
        topic: 'Ask about GEC Thrissur',
        reply: `GEC Thrissur is huge and so green! Standing here near ${z}, you can really feel the heritage of the campus.`,
        expression: 'smile',
        anim: 'talk',
      },
      {
        topic: 'Check out the workshops & ground',
        reply: 'The Main Ground and the Mechanical workshops have so much history. Just say the word and I will walk alongside you!',
        expression: 'happy',
        anim: 'talk',
      },
      {
        topic: 'Visit Hugga Mug corner',
        reply: 'A hot cup of lemon tea after exploring campus? Count me in! Lead the way whenever you are ready.',
        expression: 'smile',
        anim: 'nod',
      },
    ];
  }
  if (locationId === 'huggamug_cafe') {
    return [
      {
        topic: 'Chat over Lemon Tea',
        reply: 'Nothing beats evening string lights and steaming Kerala lemon tea at Hugga Mug Caffe. So glad we stopped by!',
        expression: 'happy',
        anim: 'talk',
      },
      {
        topic: 'Admire the courtyard vibe',
        reply: 'The grass-lined stone tiles and warm fairy lights make this courtyard super relaxing. Want to sit at one of the benches?',
        expression: 'smile',
        anim: 'talk',
      },
      {
        topic: 'Plan where to explore next',
        reply: 'Whenever you finish your tea, we can head to Rapid Tech, Jyothi, or GEC Thrissur—totally your call!',
        expression: 'smile',
        anim: 'nod',
      },
    ];
  }
  if (locationId === 'rapid_tech') {
    return [
      {
        topic: 'Ask about Rapid Tech',
        reply: `Rapid Tech is where all the cool embedded systems and robotics prototypes come together. Looking around ${z} is inspiring!`,
        expression: 'happy',
        anim: 'talk',
      },
      {
        topic: 'Examine a prototype together',
        reply: 'Let us check out the robotic arm and microcontroller benches—I can walk right beside you and take a closer look.',
        expression: 'smile',
        anim: 'talk',
      },
      {
        topic: 'Take a quick break',
        reply: 'All this tech talk makes me think of a lemon tea break! Just let me know whenever you want to head out.',
        expression: 'smile',
        anim: 'nod',
      },
    ];
  }
  return [
    {
      topic: `Ask about ${z}`,
      reply: `This place looks amazing! Exploring ${z} together makes it even better—where would you like to go next?`,
      expression: 'smile',
      anim: 'talk',
    },
    {
      topic: 'Walk together',
      reply: 'Always happy to tag along. Tell me if you want me to walk beside you, follow behind, or wait right here.',
      expression: 'happy',
      anim: 'talk',
    },
    {
      topic: 'Take a quiet moment',
      reply: 'No rush at all. Take in the view and let me know whenever you feel like moving on.',
      expression: 'smile',
      anim: 'nod',
    },
  ];
}

/**
 * Sishna-controlled persistent 3D main companion controller (Aswin).
 * Reuses the single shared realistic 3D AswinAvatar across every SISHNA-WORLD
 * destination, with full pathfinding, obstacle avoidance, 9 companion commands,
 * friendly contextual dialogue, and smooth animations.
 */
export function createAswinCompanion(): AswinCompanionHandle {
  const root = new THREE.Group();
  root.name = 'AswinCompanionHost';
  root.visible = false;

  const avatar = getSharedAswinAvatar();
  void avatar.load();

  const AGENT_RADIUS = 0.42;
  let mode: CompanionMode = 'off';
  let currentSpeed = 0;
  let isSeated = false;
  let seatLabel = '';
  let gestureTimer = 0;
  let activeGesture: AswinAnimationMode | null = null;
  let activeGestureExpr: AswinExpression = 'smile';
  let dialogueState: CompanionDialogueState | null = null;

  // Pathfinding & recovery state
  let path: NavWaypoint[] = [];
  let repathTimer = 0;
  let stuckTimer = 0;
  let stuckAnchorX = 0;
  let stuckAnchorZ = 0;
  let comeTarget: THREE.Vector3 | null = null;
  let exploreInspectTimer = 0;

  const tmpLookVec = new THREE.Vector3();

  const attachSharedAvatar = () => {
    if (avatar.root.parent !== root) {
      root.add(avatar.root);
    }
    avatar.root.position.set(0, 0, 0);
    avatar.root.rotation.set(0, 0, 0);
    avatar.root.visible = true;
  };

  const resolveCollisions = (
    x: number,
    z: number,
    navCtx?: AswinCompanionNavContext
  ): [number, number] => {
    let rx = x;
    let rz = z;
    const boxes = navCtx?.boxColliders;
    if (boxes) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.enabled === false) continue;
        const cx = Math.max(b.minX, Math.min(rx, b.maxX));
        const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
        const dx = rx - cx;
        const dz = rz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < AGENT_RADIUS * AGENT_RADIUS) {
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = AGENT_RADIUS - d;
            rx += (dx / d) * push;
            rz += (dz / d) * push;
          } else {
            const dL = Math.abs(rx - b.minX);
            const dR = Math.abs(b.maxX - rx);
            const dT = Math.abs(rz - b.minZ);
            const dB = Math.abs(b.maxZ - rz);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) rx = b.minX - AGENT_RADIUS;
            else if (m === dR) rx = b.maxX + AGENT_RADIUS;
            else if (m === dT) rz = b.minZ - AGENT_RADIUS;
            else rz = b.maxZ + AGENT_RADIUS;
          }
        }
      }
    }
    const circles = navCtx?.circleColliders;
    if (circles) {
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minD = c.radius + AGENT_RADIUS;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = minD - d;
          rx += (dx / d) * push;
          rz += (dz / d) * push;
        }
      }
    }
    return [rx, rz];
  };

  const triggerGesture = (anim: AswinAnimationMode, expr: AswinExpression, duration: number) => {
    activeGesture = anim;
    activeGestureExpr = expr;
    gestureTimer = duration;
  };

  const placeNearPlayer = (
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: AswinCompanionNavContext
  ) => {
    // Place Aswin naturally to Sishna's right-front/side so she immediately sees him clearly
    const candidates: Array<[number, number]> = [
      [Math.cos(playerRotY) * 1.35 + Math.sin(playerRotY) * 0.45, -Math.sin(playerRotY) * 1.35 + Math.cos(playerRotY) * 0.45],
      [-Math.cos(playerRotY) * 1.35 + Math.sin(playerRotY) * 0.45, Math.sin(playerRotY) * 1.35 + Math.cos(playerRotY) * 0.45],
      [-Math.sin(playerRotY) * 1.45, -Math.cos(playerRotY) * 1.45],
    ];
    for (const [ox, oz] of candidates) {
      const [cx, cz] = resolveCollisions(playerPos.x + ox, playerPos.z + oz, navCtx);
      const cy = sampleY ? sampleY(cx, cz) : playerPos.y;
      if (cy !== null) {
        root.position.set(cx, cy, cz);
        root.rotation.y = Math.atan2(playerPos.x - cx, playerPos.z - cz);
        return;
      }
    }
    root.position.set(playerPos.x + 1.25, playerPos.y, playerPos.z);
    root.rotation.y = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
  };

  const setMode = (next: CompanionMode, anchorPos?: THREE.Vector3, anchorRotY = 0) => {
    mode = next;
    root.visible = mode !== 'off';
    if (mode === 'off') {
      isSeated = false;
      seatLabel = '';
      dialogueState = null;
      path = [];
      comeTarget = null;
      return;
    }
    attachSharedAvatar();
    if (anchorPos && (mode === 'follow' || mode === 'beside' || mode === 'explore')) {
      placeNearPlayer(anchorPos, anchorRotY);
    }
  };

  const openConversation = (navCtx?: AswinCompanionNavContext) => {
    const entries = getLocationDialogues(navCtx?.locationId ?? 'world', navCtx?.currentZoneLabel);
    dialogueState = {
      speaker: 'Aswin',
      text: `Hey Sishna! Good to be here with you${navCtx?.currentZoneLabel ? ` at ${navCtx.currentZoneLabel}` : ''}. What would you like to do?`,
      topics: entries.map((e) => e.topic),
      activeTopicIndex: -1,
    };
    triggerGesture('talk', 'talking', 3.4);
  };

  const selectDialogueTopic = (topicIndex: number, navCtx?: AswinCompanionNavContext) => {
    const entries = getLocationDialogues(navCtx?.locationId ?? 'world', navCtx?.currentZoneLabel);
    const chosen = entries[topicIndex];
    if (!chosen) return;
    dialogueState = {
      speaker: 'Aswin',
      text: chosen.reply,
      topics: entries.map((e) => e.topic),
      activeTopicIndex: topicIndex,
    };
    triggerGesture(chosen.anim, chosen.anim === 'talk' ? 'talking' : chosen.expression, 3.8);
  };

  const closeDialogue = () => {
    dialogueState = null;
    if (activeGesture === 'talk') {
      activeGesture = null;
      gestureTimer = 0;
    }
  };

  const issueCommand = (
    cmd: CompanionCommand,
    playerPos: THREE.Vector3,
    playerRotY: number,
    sampleY?: (x: number, z: number) => number | null,
    navCtx?: AswinCompanionNavContext
  ): { mode: CompanionMode; feedback: string } => {
    if (cmd === 'dismiss') {
      setMode('off');
      return { mode, feedback: '👋 Aswin stepped aside — you can call him anytime.' };
    }

    const wasOff = mode === 'off';
    if (wasOff) {
      root.visible = true;
      attachSharedAvatar();
      placeNearPlayer(playerPos, playerRotY, sampleY, navCtx);
    } else {
      attachSharedAvatar();
    }

    if (cmd === 'call') {
      mode = 'beside';
      isSeated = false;
      dialogueState = null;
      path = [];
      comeTarget = null;
      triggerGesture('wave', 'smile', 2.4);
      return { mode, feedback: '🤝 Aswin joined you and waved hello!' };
    }

    if (cmd === 'follow') {
      mode = 'follow';
      isSeated = false;
      dialogueState = null;
      comeTarget = null;
      triggerGesture('nod', 'smile', 1.2);
      return { mode, feedback: '🚶 Aswin is following behind you.' };
    }

    if (cmd === 'beside') {
      mode = 'beside';
      isSeated = false;
      dialogueState = null;
      comeTarget = null;
      triggerGesture('nod', 'smile', 1.2);
      return { mode, feedback: '🤝 Aswin is walking beside you.' };
    }

    if (cmd === 'wait') {
      mode = 'wait';
      isSeated = false;
      dialogueState = null;
      path = [];
      comeTarget = null;
      triggerGesture('nod', 'smile', 1.4);
      return { mode, feedback: '⏳ Aswin will wait right here.' };
    }

    if (cmd === 'come') {
      mode = 'beside';
      isSeated = false;
      dialogueState = null;
      const gx = playerPos.x + Math.cos(playerRotY) * 1.25;
      const gz = playerPos.z - Math.sin(playerRotY) * 1.25;
      comeTarget = new THREE.Vector3(gx, playerPos.y, gz);
      if (navCtx?.navGrid) {
        path = navCtx.navGrid.findPath(root.position.x, root.position.z, gx, gz) ?? [];
      }
      return { mode, feedback: '🏃 Aswin is coming over to you!' };
    }

    if (cmd === 'sit') {
      mode = 'sit';
      dialogueState = null;
      path = [];
      comeTarget = null;
      // Find nearest available seat near Sishna if provided
      let chosenSeat: { position: THREE.Vector3; rotationY: number; label: string } | null = null;
      if (navCtx?.seatCandidates && navCtx.seatCandidates.length > 0) {
        let bestD = 9.0;
        for (const s of navCtx.seatCandidates) {
          const dToPlayer = Math.hypot(s.position.x - playerPos.x, s.position.z - playerPos.z);
          if (dToPlayer > 0.55 && dToPlayer < bestD) {
            bestD = dToPlayer;
            chosenSeat = s;
          }
        }
      }
      if (chosenSeat) {
        root.position.copy(chosenSeat.position);
        root.rotation.y = chosenSeat.rotationY;
        seatLabel = chosenSeat.label;
      } else {
        seatLabel = 'nearby';
      }
      isSeated = true;
      avatar.setMode('sit_chair');
      avatar.setExpression('smile');
      return { mode, feedback: `🪑 Aswin sat down ${seatLabel === 'nearby' ? 'beside you' : `at ${seatLabel}`}.` };
    }

    if (cmd === 'stand') {
      isSeated = false;
      seatLabel = '';
      mode = 'beside';
      avatar.setMode('idle');
      triggerGesture('nod', 'smile', 1.0);
      return { mode, feedback: '🧍 Aswin stood up and is ready to walk.' };
    }

    if (cmd === 'explore') {
      mode = 'explore';
      isSeated = false;
      dialogueState = null;
      comeTarget = null;
      exploreInspectTimer = 0;
      triggerGesture('wave', 'happy', 1.8);
      return { mode, feedback: '🧭 Aswin is exploring with you!' };
    }

    if (cmd === 'talk') {
      if (mode === 'off') mode = 'wait';
      if (mode !== 'sit') {
        mode = 'wait';
      }
      openConversation(navCtx);
      return { mode, feedback: '💬 Talking with Aswin' };
    }

    return { mode, feedback: '' };
  };

  const cycleMode = (playerPos: THREE.Vector3, playerRotY: number): CompanionMode => {
    if (mode === 'off') {
      issueCommand('call', playerPos, playerRotY);
    } else if (mode === 'beside' || mode === 'follow' || mode === 'explore') {
      issueCommand('wait', playerPos, playerRotY);
    } else {
      issueCommand('dismiss', playerPos, playerRotY);
    }
    return mode;
  };

  const notifyZoneChanged = (zoneLabel: string): string | null => {
    if (mode === 'off' || mode === 'wait' || mode === 'sit') return null;
    if (mode === 'explore') {
      triggerGesture('nod', 'happy', 1.6);
      return `Aswin: "Look at ${zoneLabel} — want to check it out?"`;
    }
    return `Aswin: "We're at ${zoneLabel}!"`;
  };

  const getStatusLabel = (): string => {
    switch (mode) {
      case 'follow':
        return '🤝 Aswin: Following';
      case 'beside':
        return '🤝 Aswin: Beside You';
      case 'wait':
        return dialogueState ? '💬 Aswin: Talking' : '⏳ Aswin: Waiting';
      case 'sit':
        return '🪑 Aswin: Seated';
      case 'explore':
        return '🧭 Aswin: Exploring';
      default:
        return '🤝 Call Aswin';
    }
  };

  let transportOverride: CompanionTransportOverride | null = null;

  const setVehicleTransportOverride = (override: CompanionTransportOverride | null) => {
    transportOverride = override;
  };

  const disembarkTo = (pos: THREE.Vector3, rotY: number) => {
    transportOverride = null;
    isSeated = false;
    path = [];
    comeTarget = null;
    root.position.copy(pos);
    root.rotation.y = rotY;
    currentSpeed = 0;
    if (mode === 'off' || mode === 'sit') mode = 'beside';
    triggerGesture('nod', 'happy', 1.4);
  };

  const update = (
    dt: number,
    _elapsed: number,
    playerPos: THREE.Vector3,
    playerRotY: number,
    playerSeated: boolean,
    sampleY: (x: number, z: number) => number | null,
    navCtx?: AswinCompanionNavContext
  ) => {
    if (mode === 'off' && !transportOverride) return;
    attachSharedAvatar();

    const clampedDt = Math.min(dt, 0.05);

    if (transportOverride) {
      if (transportOverride.mode === 'seated') {
        root.position.copy(transportOverride.position);
        root.rotation.y = transportOverride.rotationY;
        currentSpeed = 0;
        avatar.setMoveSpeed(0);
        avatar.setLookTarget(null);
        avatar.setMode('sit_chair');
        avatar.setExpression((transportOverride.expression as AswinExpression) ?? 'happy');
        avatar.update(clampedDt);
        return;
      }
      if (transportOverride.mode === 'waiting_departure') {
        currentSpeed = 0;
        avatar.setMoveSpeed(0);
        avatar.setMode('idle');
        avatar.setExpression('smile');
        avatar.update(clampedDt);
        return;
      }
      if (transportOverride.mode === 'walking_to_vehicle') {
        const dx = transportOverride.position.x - root.position.x;
        const dz = transportOverride.position.z - root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.2) {
          const spd = Math.min(4.8, Math.max(2.6, dist * 1.5));
          currentSpeed = spd;
          const step = Math.min(dist, spd * clampedDt);
          const nx = root.position.x + (dx / dist) * step;
          const nz = root.position.z + (dz / dist) * step;
          const ny = sampleY(nx, nz) ?? root.position.y;
          root.position.set(nx, ny, nz);
          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          root.rotation.y += diff * Math.min(1, clampedDt * 10);
          avatar.setMoveSpeed(spd);
          avatar.setMode(spd > 3.8 ? 'run' : 'walk');
          avatar.setExpression('smile');
        } else {
          currentSpeed = 0;
          avatar.setMoveSpeed(0);
          avatar.setMode('idle');
          avatar.setExpression('happy');
        }
        avatar.update(clampedDt);
        return;
      }
    }

    if (gestureTimer > 0) {
      gestureTimer = Math.max(0, gestureTimer - clampedDt);
      if (gestureTimer === 0) activeGesture = null;
    }

    let moving = false;
    const isFollowingLike = mode === 'follow' || mode === 'beside' || mode === 'explore';

    // Determine desired target position
    let desiredX = root.position.x;
    let desiredZ = root.position.z;
    let hasTarget = false;

    if (comeTarget) {
      desiredX = comeTarget.x;
      desiredZ = comeTarget.z;
      hasTarget = true;
    } else if (isFollowingLike && !isSeated) {
      if (mode === 'beside' || mode === 'explore') {
        // Walk naturally alongside Sishna's right side (~1.3m beside, slightly offset)
        desiredX = playerPos.x + Math.cos(playerRotY) * 1.32 - Math.sin(playerRotY) * 0.28;
        desiredZ = playerPos.z - Math.sin(playerRotY) * 1.32 - Math.cos(playerRotY) * 0.28;
      } else {
        // Follow comfortably behind Sishna's shoulder (~1.75m back, 0.8m side)
        desiredX = playerPos.x + Math.cos(playerRotY) * 0.85 - Math.sin(playerRotY) * 1.65;
        desiredZ = playerPos.z - Math.sin(playerRotY) * 0.85 - Math.cos(playerRotY) * 1.65;
      }
      hasTarget = true;
    }

    if (hasTarget) {
      const dxGoal = desiredX - root.position.x;
      const dzGoal = desiredZ - root.position.z;
      const distGoal = Math.hypot(dxGoal, dzGoal);

      if (distGoal > 18) {
        // Clean recovery if Sishna teleported via Aerial View or zone jump
        const [rx, rz] = resolveCollisions(desiredX, desiredZ, navCtx);
        const ry = sampleY(rx, rz) ?? playerPos.y;
        root.position.set(rx, ry, rz);
        root.rotation.y = playerRotY;
        path = [];
        comeTarget = null;
        currentSpeed = 0;
      } else if (distGoal > 0.58) {
        // Re-plan A* path periodically when navGrid is available
        repathTimer -= clampedDt;
        if (navCtx?.navGrid && (path.length === 0 || repathTimer <= 0)) {
          repathTimer = 0.65;
          const computed = navCtx.navGrid.findPath(root.position.x, root.position.z, desiredX, desiredZ);
          if (computed && computed.length > 0) {
            path = computed;
          }
        }

        // Advance toward next waypoint or direct target
        let tx = desiredX;
        let tz = desiredZ;
        while (path.length > 0) {
          const wp = path[0];
          if (Math.hypot(wp.x - root.position.x, wp.z - root.position.z) < 0.65) {
            path.shift();
          } else {
            tx = wp.x;
            tz = wp.z;
            break;
          }
        }

        const dx = tx - root.position.x;
        const dz = tz - root.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.05) {
          const targetSpd = distGoal > 4.2 ? Math.min(6.4, distGoal * 1.45) : Math.min(4.2, Math.max(1.75, distGoal * 1.65));
          currentSpeed = THREE.MathUtils.lerp(currentSpeed, targetSpd, Math.min(1, clampedDt * 8));
          const step = Math.min(d, currentSpeed * clampedDt);
          let nx = root.position.x + (dx / d) * step;
          let nz = root.position.z + (dz / d) * step;

          // Keep comfortable personal space from Sishna (never overlap her body!)
          const px = nx - playerPos.x;
          const pz = nz - playerPos.z;
          const pDist = Math.hypot(px, pz);
          if (pDist < 0.88 && pDist > 1e-4) {
            const push = 0.88 - pDist;
            nx += (px / pDist) * push;
            nz += (pz / pDist) * push;
          }

          const [rx, rz] = resolveCollisions(nx, nz, navCtx);
          const ny = sampleY(rx, rz);
          if (ny !== null) {
            // Smooth Y interpolation for stairs and gentle terrain slopes
            const smoothY = THREE.MathUtils.lerp(root.position.y, ny, Math.min(1, clampedDt * 14));
            root.position.set(rx, Math.abs(ny - root.position.y) > 0.6 ? ny : smoothY, rz);
          }

          const targetRot = Math.atan2(dx, dz);
          let diff = targetRot - root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          root.rotation.y += diff * Math.min(1, clampedDt * 9);
          moving = true;

          // Stuck detection & automatic recovery
          stuckTimer += clampedDt;
          if (stuckTimer > 1.6) {
            if (Math.hypot(root.position.x - stuckAnchorX, root.position.z - stuckAnchorZ) < 0.25) {
              path = [];
              repathTimer = 0;
              if (distGoal > 6.5) {
                placeNearPlayer(playerPos, playerRotY, sampleY, navCtx);
              }
            }
            stuckTimer = 0;
            stuckAnchorX = root.position.x;
            stuckAnchorZ = root.position.z;
          }
        }
      } else {
        currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, clampedDt * 10));
        path = [];
        if (comeTarget) {
          comeTarget = null;
          triggerGesture('wave', 'smile', 1.8);
        }
      }
    } else {
      currentSpeed = THREE.MathUtils.lerp(currentSpeed, 0, Math.min(1, clampedDt * 10));
    }

    // Face Sishna respectfully when standing near her, waiting, or talking
    const distToSishna = Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z);
    if (!moving && !isSeated && (dialogueState || distToSishna < 4.5)) {
      const lookRot = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
      let diff = lookRot - root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      root.rotation.y += diff * Math.min(1, clampedDt * 4.5);
    }

    // Subtle gaze tracking toward Sishna
    if (distToSishna < 6.5) {
      tmpLookVec.copy(playerPos);
      avatar.setLookTarget(tmpLookVec);
    } else {
      avatar.setLookTarget(null);
    }

    // Select final animation mode & expression
    avatar.setMoveSpeed(currentSpeed);
    if (moving) {
      avatar.setMode(currentSpeed > 3.8 ? 'run' : 'walk');
      avatar.setExpression(mode === 'explore' ? 'smile' : 'neutral');
      exploreInspectTimer = 0;
    } else if (isSeated || (playerSeated && isFollowingLike)) {
      avatar.setMode('sit_chair');
      avatar.setExpression(dialogueState ? 'talking' : 'smile');
    } else if (dialogueState) {
      avatar.setMode(activeGesture ?? 'talk');
      avatar.setExpression(gestureTimer > 0 ? activeGestureExpr : 'smile');
    } else if (activeGesture && gestureTimer > 0) {
      avatar.setMode(activeGesture);
      avatar.setExpression(activeGestureExpr);
    } else if (mode === 'explore') {
      exploreInspectTimer += clampedDt;
      if (exploreInspectTimer > 3.2 && exploreInspectTimer < 7.2) {
        avatar.setMode('examine');
        avatar.setExpression('smile');
      } else {
        avatar.setMode('idle');
        avatar.setExpression('smile');
        if (exploreInspectTimer >= 9.0) exploreInspectTimer = 0;
      }
    } else {
      avatar.setMode('idle');
      avatar.setExpression(distToSishna < 3.2 ? 'smile' : 'neutral');
    }

    avatar.update(clampedDt);
  };

  return {
    root,
    getMode: () => mode,
    getDialogueState: () => dialogueState,
    getStatusLabel,
    getPosition: () => ({
      x: Number(root.position.x.toFixed(3)),
      y: Number(root.position.y.toFixed(3)),
      z: Number(root.position.z.toFixed(3)),
      rotY: Number(root.rotation.y.toFixed(3)),
    }),
    getAnimationMode: () => avatar.getMode(),
    getExpression: () => avatar.getExpression(),
    setMode,
    setVehicleTransportOverride,
    disembarkTo,
    issueCommand,
    selectDialogueTopic,
    closeDialogue,
    cycleMode,
    notifyZoneChanged,
    update,
    dispose() {
      if (avatar.root.parent === root) {
        root.remove(avatar.root);
      }
    },
  };
}
