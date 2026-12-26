export type SahishnaUnlockState =
  | 'NOT_MET'
  | 'INTRODUCTION_STARTED'
  | 'UNLOCKED'
  | 'COMPANION_SELECTED'
  | 'STAYING_IN_MANSION';

export type AswinGlobalDecision = 'undecided' | 'yes' | 'no';

/**
 * Strictly ONLY 'none', 'aswin', 'sahishna', or 'both' can EVER be global companions.
 * Swapna (Mother) and Mohanan (Father) are Mansion-only family NPCs and are
 * intentionally excluded from the companion type system.
 */
export type SingleCompanionId = 'aswin' | 'sahishna';
export type GlobalCompanionId = 'none' | 'aswin' | 'sahishna' | 'both';

export interface CompanionPersistenceState {
  sahishnaState: SahishnaUnlockState;
  sahishnaFirstMeetingDone: boolean;
  sahishnaUnlocked: boolean;
  sahishnaTraveling: boolean;
  aswinSpecialSurpriseEntered: boolean;
  aswinExitQuestionAsked: boolean;
  aswinGlobalDecision: AswinGlobalDecision;
  aswinGlobalUnlocked: boolean;
  activeGlobalCompanion: GlobalCompanionId;
  /** Explicit dual-companion active flags (synced with activeGlobalCompanion). */
  aswinActive?: boolean;
  sahishnaActive?: boolean;
}

export const DEFAULT_COMPANION_PERSISTENCE: CompanionPersistenceState = {
  sahishnaState: 'NOT_MET',
  sahishnaFirstMeetingDone: false,
  sahishnaUnlocked: false,
  sahishnaTraveling: false,
  aswinSpecialSurpriseEntered: false,
  aswinExitQuestionAsked: false,
  aswinGlobalDecision: 'undecided',
  aswinGlobalUnlocked: false,
  activeGlobalCompanion: 'none',
  aswinActive: false,
  sahishnaActive: false,
};

export function computeActiveCompanionId(aswinActive: boolean, sahishnaActive: boolean): GlobalCompanionId {
  if (aswinActive && sahishnaActive) return 'both';
  if (aswinActive) return 'aswin';
  if (sahishnaActive) return 'sahishna';
  return 'none';
}

export function getActiveCompanions(state: CompanionPersistenceState): {
  aswin: boolean;
  sahishna: boolean;
} {
  const aswin =
    state.aswinGlobalUnlocked &&
    (state.activeGlobalCompanion === 'aswin' ||
      state.activeGlobalCompanion === 'both' ||
      Boolean(state.aswinActive));
  const sahishna =
    state.sahishnaUnlocked &&
    (state.activeGlobalCompanion === 'sahishna' ||
      state.activeGlobalCompanion === 'both' ||
      Boolean(state.sahishnaActive));
  return { aswin, sahishna };
}

export function hydrateCompanionPersistence(
  raw?: Partial<CompanionPersistenceState> | null
): CompanionPersistenceState {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_COMPANION_PERSISTENCE };
  }
  const sahishnaFirstMeetingDone = Boolean(raw.sahishnaFirstMeetingDone);
  const sahishnaUnlocked = Boolean(raw.sahishnaUnlocked) || sahishnaFirstMeetingDone;
  const aswinGlobalDecision: AswinGlobalDecision =
    raw.aswinGlobalDecision === 'yes' || raw.aswinGlobalDecision === 'no'
      ? raw.aswinGlobalDecision
      : 'undecided';
  const aswinGlobalUnlocked = Boolean(raw.aswinGlobalUnlocked) || aswinGlobalDecision === 'yes';

  let sahishnaActive =
    sahishnaUnlocked &&
    (raw.activeGlobalCompanion === 'sahishna' ||
      raw.activeGlobalCompanion === 'both' ||
      Boolean(raw.sahishnaActive));
  let aswinActive =
    aswinGlobalUnlocked &&
    (raw.activeGlobalCompanion === 'aswin' ||
      raw.activeGlobalCompanion === 'both' ||
      Boolean(raw.aswinActive));

  const activeGlobalCompanion = computeActiveCompanionId(aswinActive, sahishnaActive);
  const sahishnaTraveling = sahishnaActive;

  let sahishnaState: SahishnaUnlockState = 'NOT_MET';
  if (sahishnaUnlocked) {
    sahishnaState = sahishnaActive ? 'COMPANION_SELECTED' : 'STAYING_IN_MANSION';
  } else if (raw.sahishnaState === 'INTRODUCTION_STARTED') {
    sahishnaState = 'INTRODUCTION_STARTED';
  }

  return {
    sahishnaState,
    sahishnaFirstMeetingDone,
    sahishnaUnlocked,
    sahishnaTraveling,
    aswinSpecialSurpriseEntered: Boolean(raw.aswinSpecialSurpriseEntered),
    aswinExitQuestionAsked: Boolean(raw.aswinExitQuestionAsked) || aswinGlobalDecision !== 'undecided',
    aswinGlobalDecision,
    aswinGlobalUnlocked,
    activeGlobalCompanion,
    aswinActive,
    sahishnaActive,
  };
}

export interface CompanionPhoneEntry {
  id: SingleCompanionId;
  name: string;
  roleLabel: string;
  portraitPath: string;
  unlocked: boolean;
  active: boolean;
  lockHint: string;
  bio: string;
}

/**
 * Builds the Companion Phone roster.
 * Strictly includes ONLY Sahishna and Aswin — NEVER Swapna or Mohanan.
 */
export function buildCompanionPhoneRoster(state: CompanionPersistenceState): CompanionPhoneEntry[] {
  const active = getActiveCompanions(state);
  return [
    {
      id: 'sahishna',
      name: 'Sahishna',
      roleLabel: 'Little Sister · 15 yrs',
      portraitPath: 'assets/textures/portraits/sahishna_portrait.png',
      unlocked: state.sahishnaUnlocked,
      active: active.sahishna,
      lockHint: "Meet Sahishna inside Sishna's Mansion to unlock her as a companion.",
      bio: 'Cheerful 15-year-old younger sister who loves exploring Sishna-World with Chechi!',
    },
    {
      id: 'aswin',
      name: 'Aswin',
      roleLabel: 'Friend & Companion',
      portraitPath: 'assets/textures/portraits/aswin_portrait.png',
      unlocked: state.aswinGlobalUnlocked,
      active: active.aswin,
      lockHint: "Choose YES at the exit of Aswin's Special Surprise to unlock him globally.",
      bio: 'Thoughtful friend from Jyothi Engineering College ready to walk beside you across realms.',
    },
  ];
}

export function isCompanionAllowedGlobally(
  state: CompanionPersistenceState,
  id: GlobalCompanionId
): boolean {
  if (id === 'sahishna') return state.sahishnaUnlocked;
  if (id === 'aswin') return state.aswinGlobalUnlocked;
  if (id === 'both') return state.sahishnaUnlocked && state.aswinGlobalUnlocked;
  return false;
}
