import * as THREE from 'three';
import {
  createMohananAvatar,
  createSwapnaAvatar,
  getSharedSahishnaAvatar,
  type FamilyAnimationMode,
  type FamilyExpression,
  type FamilyHumanAvatar,
} from '../../familyAvatars';
import type { CompanionPersistenceState } from '../../companionState';
import { sampleMansionWalkableY } from './mansionTerrain';
import type { MansionInteractable } from './mansionTypes';

export type MansionFamilyMemberId = 'swapna' | 'mohanan' | 'sahishna';

export interface MansionFamilyDialogueState {
  memberId: MansionFamilyMemberId;
  speaker: string;
  roleLabel: string;
  portraitPath: string;
  text: string;
  isFirstMeeting: boolean;
  firstMeetingStep?: number;
  topics: Array<{ label: string; isCompleteIntro?: boolean }>;
  activeTopicIndex: number;
}

export interface MansionFamilyHandle {
  group: THREE.Group;
  onEnter(companionState: CompanionPersistenceState): void;
  onExit(): void;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    companionState: CompanionPersistenceState
  ): void;
  startInteraction(
    memberId: MansionFamilyMemberId,
    companionState: CompanionPersistenceState
  ): MansionFamilyDialogueState;
  selectTopic(
    topicIndex: number,
    companionState: CompanionPersistenceState
  ): {
    dialogue: MansionFamilyDialogueState | null;
    unlockedSahishna?: boolean;
    feedback?: string;
  };
  closeDialogue(): void;
  getDialogue(): MansionFamilyDialogueState | null;
  getMemberStates(): Array<{
    id: MansionFamilyMemberId;
    loaded: boolean;
    anim: string;
    expression: string;
    pos: { x: number; y: number; z: number };
  }>;
  dispose(): void;
}

interface MemberRuntime {
  id: MansionFamilyMemberId;
  name: string;
  roleLabel: string;
  portraitPath: string;
  avatar: FamilyHumanAvatar;
  homePos: THREE.Vector3;
  homeRotY: number;
  sofaPos: THREE.Vector3;
  sofaRotY: number;
  isSeatedOnSofa: boolean;
  gesture: FamilyAnimationMode | null;
  gestureExpr: FamilyExpression;
  gestureTimer: number;
  greetedThisVisit: boolean;
  interactable: MansionInteractable;
}

const FLOOR_Y = 6.66; // Walkable Main Mansion ground-floor marble top (mY=6.2 + 0.46)
const SOFA_Y = 7.28; // Living Room Sofa seat height matching mansionLocationsMain.ts (6.2 + 1.08)

export function createMansionFamilySystem(
  interactables: MansionInteractable[]
): MansionFamilyHandle {
  const group = new THREE.Group();
  group.name = 'MansionFamilyGroup';

  // Swapna & Mohanan are created strictly inside Sishna's Mansion ONLY.
  // Sahishna uses the shared singleton so she NEVER duplicates when traveling.
  const swapnaAvatar = createSwapnaAvatar();
  const mohananAvatar = createMohananAvatar();
  const sahishnaAvatar = getSharedSahishnaAvatar();

  void swapnaAvatar.load();
  void mohananAvatar.load();
  void sahishnaAvatar.load();

  const makeMember = (
    id: MansionFamilyMemberId,
    name: string,
    roleLabel: string,
    portraitPath: string,
    avatar: FamilyHumanAvatar,
    homeX: number,
    homeZ: number,
    homeRotY: number,
    sofaX: number,
    sofaZ: number
  ): MemberRuntime => {
    const wy = sampleMansionWalkableY(homeX, homeZ) ?? FLOOR_Y;
    const homePos = new THREE.Vector3(homeX, wy, homeZ);
    const sofaPos = new THREE.Vector3(sofaX, SOFA_Y, sofaZ);
    const interactable: MansionInteractable = {
      id: `family_${id}`,
      kind: 'family_talk',
      label: `${name} (${roleLabel})`,
      actionVerb: id === 'sahishna' ? 'Meet' : 'Talk to',
      position: homePos.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 3.4,
      familyMemberId: id,
    };
    interactables.push(interactable);
    return {
      id,
      name,
      roleLabel,
      portraitPath,
      avatar,
      homePos,
      homeRotY,
      sofaPos,
      sofaRotY: 0,
      isSeatedOnSofa: false,
      gesture: null,
      gestureExpr: 'smile',
      gestureTimer: 0,
      greetedThisVisit: false,
      interactable,
    };
  };

  // Placed naturally inside the walkable Main Mansion ground-floor foyer & living area
  const swapna = makeMember(
    'swapna',
    'Swapna',
    "Sishna's Mother",
    'assets/textures/portraits/swapna_portrait.png',
    swapnaAvatar,
    -4.6,
    -7.8,
    0.32,
    -11.4,
    -11.5
  );
  const mohanan = makeMember(
    'mohanan',
    'Mohanan',
    "Sishna's Father",
    'assets/textures/portraits/mohanan_portrait.png',
    mohananAvatar,
    0.8,
    -8.0,
    -0.38,
    -9.6,
    -11.5
  );
  const sahishna = makeMember(
    'sahishna',
    'Sahishna',
    'Little Sister · 15',
    'assets/textures/portraits/sahishna_portrait.png',
    sahishnaAvatar,
    -2.0,
    -5.4,
    0.0,
    -10.5,
    -11.5
  );

  const members: MemberRuntime[] = [swapna, mohanan, sahishna];
  const memberById = new Map<MansionFamilyMemberId, MemberRuntime>(members.map((m) => [m.id, m]));

  let activeDialogue: MansionFamilyDialogueState | null = null;
  let familyChatterTimer = 6.0;
  let sofaPhase = false;
  const tmpLook = new THREE.Vector3();

  const attachAllToMansion = () => {
    for (const m of members) {
      if (m.avatar.root.parent !== group) {
        group.add(m.avatar.root);
      }
      m.avatar.root.visible = true;
      m.isSeatedOnSofa = false;
      m.avatar.root.position.copy(m.homePos);
      m.avatar.root.rotation.set(0, m.homeRotY, 0);
      m.avatar.setMode('idle');
      m.avatar.setExpression('smile');
      m.greetedThisVisit = false;
      m.interactable.position.set(m.homePos.x, m.homePos.y + 1.0, m.homePos.z);
    }
  };

  const triggerGesture = (
    m: MemberRuntime,
    anim: FamilyAnimationMode,
    expr: FamilyExpression,
    duration: number
  ) => {
    m.gesture = anim;
    m.gestureExpr = expr;
    m.gestureTimer = duration;
  };

  const getAdultTopics = (id: 'swapna' | 'mohanan') => {
    if (id === 'swapna') {
      return [
        {
          label: 'Ask how Amma is doing',
          reply:
            'I am doing wonderfully, mole! Seeing you home in the Mansion always brightens my whole day. Have you eaten properly?',
          anim: 'talk' as FamilyAnimationMode,
          expr: 'talking' as FamilyExpression,
        },
        {
          label: 'Ask about Achan & Sahishna',
          reply:
            'Achan was just admiring the front garden, and Sahishna has been waiting excitedly to talk to you! She really looks up to her Chechi.',
          anim: 'talk' as FamilyAnimationMode,
          expr: 'happy' as FamilyExpression,
        },
        {
          label: 'Sit together on the Living Room Sofa',
          reply:
            'Come, let us sit on the sofa for a peaceful moment together. Home is always warmer when our whole family is here!',
          anim: 'sit_chair' as FamilyAnimationMode,
          expr: 'smile' as FamilyExpression,
          sitSofa: true,
        },
        {
          label: 'Receive Amma’s blessing',
          reply:
            'May you always be happy, safe, and shining bright wherever you travel in Sishna-World, my dear!',
          anim: 'blessing' as FamilyAnimationMode,
          expr: 'happy' as FamilyExpression,
        },
      ];
    }
    return [
      {
        label: 'Greet Achan warmly',
        reply:
          'Welcome home, Sishna! Everything around the Mansion looks peaceful tonight. Take your time and enjoy being home with us.',
        anim: 'wave' as FamilyAnimationMode,
        expr: 'happy' as FamilyExpression,
      },
      {
        label: 'Chat about family time',
        reply:
          'Your Amma and I are so proud of you. And Sahishna keeps asking when she gets to go on an adventure with her big sister!',
        anim: 'talk' as FamilyAnimationMode,
        expr: 'talking' as FamilyExpression,
      },
      {
        label: 'Relax on the Living Room Sofa',
        reply:
          'A quiet evening on the living room sofa with the family is the greatest joy of all. Come sit whenever you like!',
        anim: 'sit_chair' as FamilyAnimationMode,
        expr: 'smile' as FamilyExpression,
        sitSofa: true,
      },
      {
        label: 'Receive Achan’s blessing',
        reply:
          'Always stay kind, brave, and curious, mole. No matter which world you explore, Amma and I are always cheering for you here at home.',
        anim: 'blessing' as FamilyAnimationMode,
        expr: 'happy' as FamilyExpression,
      },
    ];
  };

  const getSahishnaTopics = () => [
    {
      label: 'Chat about school & hobbies',
      reply:
        'SSLC prep is going great, Chechi! Whenever I take a break, I love hanging out in the flower garden or listening to your stories about all the worlds!',
      anim: 'talk' as FamilyAnimationMode,
      expr: 'talking' as FamilyExpression,
    },
    {
      label: 'Laugh & hang out together',
      reply:
        'Hahaha! Remember when we raced from the front fountain to the portico? I bet I can beat you next time, Chechi!',
      anim: 'laugh' as FamilyAnimationMode,
      expr: 'happy' as FamilyExpression,
    },
    {
      label: 'Sit together on the Sofa',
      reply:
        'Yay! Let us chill on the living room sofa with Amma and Achan for a bit!',
      anim: 'sit_chair' as FamilyAnimationMode,
      expr: 'happy' as FamilyExpression,
      sitSofa: true,
    },
    {
      label: 'Ask about exploring together',
      reply:
        'Whenever you leave the Mansion—or anytime you call me on the Companion Phone—I am totally ready to come explore Sishna-World with you!',
      anim: 'excited' as FamilyAnimationMode,
      expr: 'happy' as FamilyExpression,
    },
  ];

  const startInteraction = (
    memberId: MansionFamilyMemberId,
    companionState: CompanionPersistenceState
  ): MansionFamilyDialogueState => {
    const m = memberById.get(memberId)!;
    m.isSeatedOnSofa = false;
    m.avatar.root.position.copy(m.homePos);

    if (memberId === 'sahishna' && !companionState.sahishnaFirstMeetingDone) {
      // Proper interactive 3D First Meeting Event inside Sishna's Mansion!
      triggerGesture(m, 'wave', 'happy', 3.2);
      activeDialogue = {
        memberId: 'sahishna',
        speaker: 'Sahishna',
        roleLabel: 'Little Sister · 15 (First Meeting)',
        portraitPath: m.portraitPath,
        text: "Chechi!! You're finally here! I was waiting by the foyer—Amma and Achan are right inside too!",
        isFirstMeeting: true,
        firstMeetingStep: 1,
        topics: [
          { label: 'Smile & say "Hey Sahishna! Missed you!"' },
        ],
        activeTopicIndex: -1,
      };
      return activeDialogue;
    }

    if (memberId === 'sahishna') {
      triggerGesture(m, 'wave', 'happy', 2.4);
      const topics = getSahishnaTopics();
      activeDialogue = {
        memberId: 'sahishna',
        speaker: 'Sahishna',
        roleLabel: 'Little Sister · 15',
        portraitPath: m.portraitPath,
        text: 'Hey Chechi! What should we do together today?',
        isFirstMeeting: false,
        topics: topics.map((t) => ({ label: t.label })),
        activeTopicIndex: -1,
      };
      return activeDialogue;
    }

    triggerGesture(m, 'wave', 'smile', 2.2);
    const topics = getAdultTopics(memberId);
    activeDialogue = {
      memberId,
      speaker: m.name,
      roleLabel: m.roleLabel,
      portraitPath: m.portraitPath,
      text:
        memberId === 'swapna'
          ? 'Welcome home, Sishna mole! It makes me so happy to see you. Come, let us talk!'
          : 'Hello Sishna! Good to see you home safely. How are your adventures going?',
      isFirstMeeting: false,
      topics: topics.map((t) => ({ label: t.label })),
      activeTopicIndex: -1,
    };
    return activeDialogue;
  };

  const selectTopic = (
    topicIndex: number,
    companionState: CompanionPersistenceState
  ): {
    dialogue: MansionFamilyDialogueState | null;
    unlockedSahishna?: boolean;
    feedback?: string;
  } => {
    if (!activeDialogue) return { dialogue: null };
    const m = memberById.get(activeDialogue.memberId)!;

    // Handle Sahishna's multi-step 3D First Meeting Event
    if (activeDialogue.memberId === 'sahishna' && activeDialogue.isFirstMeeting) {
      const step = activeDialogue.firstMeetingStep ?? 1;
      if (step === 1) {
        triggerGesture(m, 'excited', 'happy', 3.2);
        activeDialogue = {
          ...activeDialogue,
          firstMeetingStep: 2,
          text: "I've been hearing all about Paradise Island, Neon City, and the Starlight Beach! Can I come explore Sishna-World with you sometime, Chechi?",
          topics: [
            { label: '✨ "Of course! Come explore with me anytime!"', isCompleteIntro: true },
          ],
          activeTopicIndex: -1,
        };
        return { dialogue: activeDialogue };
      }
      // Step 2 completes the introduction and permanently unlocks Sahishna!
      triggerGesture(m, 'laugh', 'happy', 3.4);
      activeDialogue = {
        ...activeDialogue,
        isFirstMeeting: false,
        firstMeetingStep: 3,
        text: "Yay!! Thank you, Chechi! You can invite me whenever you leave the Mansion or call me anytime on your Companion Phone!",
        topics: getSahishnaTopics().map((t) => ({ label: t.label })),
        activeTopicIndex: -1,
      };
      sahishna.interactable.actionVerb = 'Talk to';
      return {
        dialogue: activeDialogue,
        unlockedSahishna: !companionState.sahishnaUnlocked,
        feedback: '✨ Sahishna unlocked as a Companion! Choose to bring her when leaving the Mansion or via Companion Phone.',
      };
    }

    if (activeDialogue.memberId === 'sahishna') {
      const list = getSahishnaTopics();
      const chosen = list[topicIndex];
      if (!chosen) return { dialogue: activeDialogue };
      if (chosen.sitSofa) {
        m.isSeatedOnSofa = true;
        m.avatar.root.position.copy(m.sofaPos);
        m.avatar.root.rotation.set(0, m.sofaRotY, 0);
      } else {
        m.isSeatedOnSofa = false;
        m.avatar.root.position.copy(m.homePos);
        triggerGesture(m, chosen.anim, chosen.expr, 3.4);
      }
      activeDialogue = {
        ...activeDialogue,
        text: chosen.reply,
        activeTopicIndex: topicIndex,
      };
      return { dialogue: activeDialogue };
    }

    const list = getAdultTopics(activeDialogue.memberId);
    const chosen = list[topicIndex];
    if (!chosen) return { dialogue: activeDialogue };
    if (chosen.sitSofa) {
      m.isSeatedOnSofa = true;
      m.avatar.root.position.copy(m.sofaPos);
      m.avatar.root.rotation.set(0, m.sofaRotY, 0);
    } else {
      m.isSeatedOnSofa = false;
      m.avatar.root.position.copy(m.homePos);
      triggerGesture(m, chosen.anim, chosen.expr, 3.4);
    }
    activeDialogue = {
      ...activeDialogue,
      text: chosen.reply,
      activeTopicIndex: topicIndex,
    };
    return { dialogue: activeDialogue };
  };

  const closeDialogue = () => {
    activeDialogue = null;
  };

  return {
    group,
    onEnter(companionState) {
      activeDialogue = null;
      attachAllToMansion();
      sahishna.interactable.actionVerb = companionState.sahishnaFirstMeetingDone ? 'Talk to' : 'Meet';
      familyChatterTimer = 5.0;
      sofaPhase = false;
    },
    onExit() {
      activeDialogue = null;
      // Detach Sahishna cleanly if she is about to travel with Sishna outside the Mansion
      if (sahishnaAvatar.root.parent === group) {
        group.remove(sahishnaAvatar.root);
      }
    },
    update(dt, _elapsed, playerPos, companionState) {
      const clampedDt = Math.min(dt, 0.05);

      // Ensure Sahishna's singleton is attached inside Mansion (no duplicates!)
      if (sahishnaAvatar.root.parent !== group) {
        group.add(sahishnaAvatar.root);
        sahishnaAvatar.root.visible = true;
      }
      sahishna.interactable.actionVerb = companionState.sahishnaFirstMeetingDone ? 'Talk to' : 'Meet';

      // Periodic living family interaction between Swapna & Mohanan when Sishna is not chatting
      familyChatterTimer -= clampedDt;
      if (familyChatterTimer <= 0 && !activeDialogue) {
        familyChatterTimer = 11.0;
        sofaPhase = !sofaPhase;
        // Alternate gently between warm foyer conversation & sitting together on the Living Room Sofa
        if (sofaPhase) {
          swapna.isSeatedOnSofa = true;
          swapna.avatar.root.position.copy(swapna.sofaPos);
          swapna.avatar.root.rotation.set(0, swapna.sofaRotY, 0);
          swapna.interactable.position.set(swapna.sofaPos.x, swapna.sofaPos.y + 0.6, swapna.sofaPos.z);

          mohanan.isSeatedOnSofa = true;
          mohanan.avatar.root.position.copy(mohanan.sofaPos);
          mohanan.avatar.root.rotation.set(0, mohanan.sofaRotY, 0);
          mohanan.interactable.position.set(mohanan.sofaPos.x, mohanan.sofaPos.y + 0.6, mohanan.sofaPos.z);
        } else {
          swapna.isSeatedOnSofa = false;
          swapna.avatar.root.position.copy(swapna.homePos);
          swapna.interactable.position.set(swapna.homePos.x, swapna.homePos.y + 1.0, swapna.homePos.z);
          triggerGesture(swapna, 'talk', 'smile', 3.5);

          mohanan.isSeatedOnSofa = false;
          mohanan.avatar.root.position.copy(mohanan.homePos);
          mohanan.interactable.position.set(mohanan.homePos.x, mohanan.homePos.y + 1.0, mohanan.homePos.z);
          triggerGesture(mohanan, 'nod', 'smile', 3.5);
        }
      }

      for (const m of members) {
        if (m.gestureTimer > 0) {
          m.gestureTimer = Math.max(0, m.gestureTimer - clampedDt);
          if (m.gestureTimer === 0) m.gesture = null;
        }

        const pos = m.avatar.root.position;
        const dist = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);

        // Warm automatic greeting wave when Sishna approaches for the first time
        if (dist < 4.4 && !m.greetedThisVisit && !m.isSeatedOnSofa) {
          m.greetedThisVisit = true;
          triggerGesture(m, m.id === 'sahishna' ? 'excited' : 'wave', 'happy', 2.4);
        }

        // Smoothly turn toward Sishna when she is nearby or talking (unless seated on sofa)
        if (!m.isSeatedOnSofa) {
          let desiredRot = m.homeRotY;
          if (dist < 5.5 || activeDialogue?.memberId === m.id) {
            desiredRot = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
          } else if (m.id === 'swapna') {
            desiredRot = Math.atan2(mohanan.avatar.root.position.x - pos.x, mohanan.avatar.root.position.z - pos.z);
          } else if (m.id === 'mohanan') {
            desiredRot = Math.atan2(swapna.avatar.root.position.x - pos.x, swapna.avatar.root.position.z - pos.z);
          }
          let diff = desiredRot - m.avatar.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          m.avatar.root.rotation.y += diff * Math.min(1, clampedDt * 4.2);
        }

        if (dist < 6.5) {
          tmpLook.copy(playerPos);
          m.avatar.setLookTarget(tmpLook);
        } else {
          m.avatar.setLookTarget(null);
        }

        if (m.isSeatedOnSofa) {
          m.avatar.setMode('sit_chair');
          m.avatar.setExpression(activeDialogue?.memberId === m.id ? 'talking' : 'smile');
        } else if (activeDialogue?.memberId === m.id) {
          m.avatar.setMode(m.gesture ?? 'talk');
          m.avatar.setExpression(m.gestureTimer > 0 ? m.gestureExpr : 'smile');
        } else if (m.gesture && m.gestureTimer > 0) {
          m.avatar.setMode(m.gesture);
          m.avatar.setExpression(m.gestureExpr);
        } else if (m.id === 'sahishna' && dist > 6.0) {
          m.avatar.setMode('look_around');
          m.avatar.setExpression('smile');
        } else {
          m.avatar.setMode('idle');
          m.avatar.setExpression(dist < 4.5 ? 'smile' : 'neutral');
        }

        m.avatar.update(clampedDt);
      }
    },
    startInteraction,
    selectTopic,
    closeDialogue,
    getDialogue: () => activeDialogue,
    getMemberStates: () =>
      members.map((m) => ({
        id: m.id,
        loaded: m.avatar.isLoaded(),
        anim: m.avatar.getMode(),
        expression: m.avatar.getExpression(),
        pos: {
          x: Number(m.avatar.root.position.x.toFixed(2)),
          y: Number(m.avatar.root.position.y.toFixed(2)),
          z: Number(m.avatar.root.position.z.toFixed(2)),
        },
      })),
    dispose() {
      this.onExit();
    },
  };
}
