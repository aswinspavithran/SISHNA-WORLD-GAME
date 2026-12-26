import {
  DEFAULT_BEAUTY_STATE,
  cloneBeautyState,
  type BeautyState,
  type FacialExpression,
  type SavedBeautyLook,
} from './beautyCatalog';
import {
  DEFAULT_COMPANION_PERSISTENCE,
  type CompanionPersistenceState,
  type GlobalCompanionId,
} from './companionState';

export type AuthRole = 'none' | 'player' | 'developer';

export type GameScreen = 'login' | 'lobby';

export type LobbyModal = 'none' | 'profile' | 'wardrobe' | 'explore' | 'settings' | 'developer' | 'companion_phone';

export type AnimationMode =
  | 'sit'
  | 'sit_chair'
  | 'idle'
  | 'walk'
  | 'turn'
  | 'showcase'
  | 'dance'
  | 'wave'
  | 'ride_horse'
  | 'pet_horse'
  | 'drive_car'
  | 'ride_bike'
  | 'ride_moto'
  | 'swim';

export type GraphicsQuality = 'high' | 'balanced' | 'performance';

export type HairCameraPreset = 'front' | 'left' | 'right' | 'back' | 'three_quarter' | 'reset';

export type ProfileTabId = 'overview' | 'appearance' | 'settings';

export type ProfileLightingMood = 'royal_twilight' | 'rose_studio' | 'moonlit_palace';

export type ProfileCameraFraming = 'full_body' | 'portrait';

export interface ProfileDisplayPrefs {
  lightingMood: ProfileLightingMood;
  autoRotate: boolean;
  showBio: boolean;
  showRotationHint: boolean;
  cameraFraming: ProfileCameraFraming;
}

export interface WardrobeState {
  hair: string;
  hairColor: string;
  hairAccessories: string[];
  top: string;
  bottom: string;
  footwear: string;
  accessories: string[];
  lipTint: string;
  beauty?: BeautyState;
}

export interface SettingsState {
  graphics: GraphicsQuality;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  autoShowcase: boolean;
  showNpcNameLabels?: boolean;
}

export interface PlayerProfile {
  name: string;
  bio?: string;
  level: number;
  xp: number;
  xpToNext: number;
  outfitsTried: number;
  loginCount: number;
  achievements: Array<{
    id: string;
    title: string;
    desc: string;
    icon: string;
    unlocked: boolean;
  }>;
}

import {
  DEFAULT_ASWIN_WARDROBE,
  DEFAULT_SAHISHNA_WARDROBE,
  type AswinWardrobeState,
  type SahishnaWardrobeState,
  type WardrobeCharacterTab,
} from './companionWardrobeCatalog';

export interface SavedGameState {
  schemaVersion: number;
  profile: PlayerProfile;
  profilePrefs?: ProfileDisplayPrefs;
  wardrobe: WardrobeState;
  aswinWardrobe?: AswinWardrobeState;
  sahishnaWardrobe?: SahishnaWardrobeState;
  birthdayLetterShown?: boolean;
  savedBeautyLooks: SavedBeautyLook[];
  favouriteWorlds?: string[];
  companions?: CompanionPersistenceState;
  settings: SettingsState;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    sishnaScreen: GameScreen;
    role: AuthRole;
    activeModal: LobbyModal;
    devBypassUnlocks: boolean;
    animationMode: AnimationMode;
    expression: FacialExpression;
    score: number;
    lives: number;
    player: { x: number; y: number; z: number; rotY: number };
    fps: number;
    drawCalls: number;
    triangles: number;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  loginPlayer(code: string): boolean;
  loginDeveloper(code: string): boolean;
  openModal(modal: LobbyModal): void;
  setDevBypass(enabled: boolean): boolean;
  setAnimation(mode: AnimationMode): void;
  setScene(scene: 'login' | 'lobby'): void;
  setInspectCamera?(x: number, y: number, z: number, tx: number, ty: number, tz: number): void;
  setOutfit?(patch: Partial<WardrobeState>): void;
  openHairStudio?(): void;
  selectHairStudioStyle?(hairId: string, camPreset?: string): void;
  openAccessoryStudio?(): void;
  openBeautyStudio?(category?: string): void;
  openSareesTab?(): void;
  openPavadasTab?(): void;
  openHalfSareesTab?(): void;
  openLehengasTab?(): void;
  openAnarkalisTab?(): void;
  openKurtisTab?(): void;
  openSalwarSuitsTab?(): void;
  openFusionTab?(): void;
  openCasualTopsTab?(): void;
  openFashionTopsTab?(): void;
  openShirtsOuterwearTab?(): void;
  openJeansDenimTab?(): void;
  openTrousersTab?(): void;
  openWesternSkirtsTab?(): void;
  openCasualDressesTab?(): void;
  openModernFashionDressesTab?(): void;
  openEveningPartyDressesTab?(): void;
  openSpecialTravelTab?(): void;
  openSportsActivewearTab?(): void;
  openNightwearLoungewearTab?(): void;
  openTraditionalBlousesTab?(): void;
  openDesignerBlousesTab?(): void;
  openTraditionalFootwearTab?(): void;
  openModernFootwearTab?(): void;
  setBeautyState?(patch: Partial<BeautyState>): void;
  setExpression?(expr: FacialExpression): void;
  openProfileTab?(tab: ProfileTabId): void;
  selectExploreWorld?(worldId: string | null): void;
  openExploreWorldMap?(worldId: string): void;
  setExploreMapView?(enabled: boolean): void;
  selectWorldMapSublocation?(subId: string | null): void;
  enterWorldMapSublocation?(subId: string): void;
  selectMansionInteriorRoom?(roomId: string): void;
  selectAswinSecondaryLocation?(locId: string): void;
  closeWorldMap?(): void;
  harbourMoveTo?(x: number, z: number, rotY?: number): void;
  harbourWalkTo?(x: number, z: number): boolean;
  harbourTapInteract?(id: string): boolean;
  harbourInteract?(id?: string): boolean;
  harbourSetCameraMode?(mode: 'follow' | 'aerial'): void;
  harbourResetAerialView?(): void;
  harbourFocusAerialDest?(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier'): void;
  harbourWalkToDest?(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier'): boolean;
  harbourExitToMap?(): void;
  harbourHorseAction?(action: 'mount' | 'pet' | 'feed' | 'brush' | 'follow' | 'return_stable', horseId?: string): boolean;
  harbourSetGait?(gait: 'walk' | 'trot' | 'canter'): void;
  harbourDismount?(): boolean;
  getHarbourState?(): unknown;
  carnivalMoveTo?(x: number, z: number, rotY?: number): void;
  carnivalWalkTo?(x: number, z: number): boolean;
  carnivalInteract?(id?: string): boolean;
  carnivalSetCameraMode?(mode: 'follow' | 'aerial'): void;
  carnivalResetAerialView?(): void;
  carnivalFocusAerialDest?(destId: string): void;
  carnivalWalkToDest?(destId: string): boolean;
  carnivalExitToMap?(): void;
  getCarnivalState?(): unknown;
  neonCityMoveTo?(x: number, z: number, rotY?: number): void;
  neonCityWalkTo?(x: number, z: number): boolean;
  neonCityInteract?(id?: string): boolean;
  neonCitySetCameraMode?(mode: 'follow' | 'aerial'): void;
  neonCityResetAerialView?(): void;
  neonCityFocusAerialDest?(destId: string): void;
  neonCityWalkToDest?(destId: string): boolean;
  neonCityExitToMap?(): void;
  getNeonCityState?(): unknown;
  mysteryForestMoveTo?(x: number, z: number, rotY?: number): void;
  mysteryForestWalkTo?(x: number, z: number): boolean;
  mysteryForestInteract?(id?: string): boolean;
  mysteryForestSetCameraMode?(mode: 'follow' | 'aerial'): void;
  mysteryForestResetAerialView?(): void;
  mysteryForestFocusAerialDest?(destId: string): void;
  mysteryForestWalkToDest?(destId: string): boolean;
  mysteryForestExitToMap?(): void;
  getMysteryForestState?(): unknown;
  iceLandMoveTo?(x: number, z: number, rotY?: number): void;
  iceLandWalkTo?(x: number, z: number): boolean;
  iceLandInteract?(id?: string): boolean;
  iceLandSetCameraMode?(mode: 'follow' | 'aerial'): void;
  iceLandResetAerialView?(): void;
  iceLandFocusAerialDest?(destId: string): void;
  iceLandWalkToDest?(destId: string): boolean;
  iceLandExitToMap?(): void;
  getIceLandState?(): unknown;
  underwaterWorldMoveTo?(x: number, z: number, rotY?: number): void;
  underwaterWorldWalkTo?(x: number, z: number): boolean;
  underwaterWorldInteract?(id?: string): boolean;
  underwaterWorldSetCameraMode?(mode: 'follow' | 'aerial'): void;
  underwaterWorldResetAerialView?(): void;
  underwaterWorldFocusAerialDest?(destId: string): void;
  underwaterWorldWalkToDest?(destId: string): boolean;
  underwaterWorldSubmarineAutopilot?(destId: string): boolean;
  underwaterWorldDisembarkSubmarine?(): boolean;
  underwaterWorldExitToMap?(): void;
  getUnderwaterWorldState?(): unknown;
  galaxyEnterUniverse?(initialDestId?: string | null): void;
  galaxyOpenSpacecraft?(preselectDestId?: string): void;
  galaxyTravelTo?(destId: string): boolean;
  galaxyReturnToGalaxy?(): boolean;
  galaxySkipTravel?(): void;
  galaxyOpenLocalMap?(): void;
  galaxySelectLocalSubArea?(subAreaId: string): void;
  galaxyTravelToSubArea?(subAreaId: string): boolean;
  galaxyCloseModal?(): void;
  galaxyExitToMap?(): void;
  getGalaxyZoneState?(): unknown;
  mansionMoveTo?(x: number, z: number, rotY?: number): void;
  mansionWalkTo?(x: number, z: number): boolean;
  mansionInteract?(id?: string): boolean;
  mansionSetCameraMode?(mode: 'follow' | 'aerial'): void;
  mansionResetAerialView?(): void;
  mansionFocusAerialDest?(destId: string): void;
  mansionWalkToDest?(destId: string): boolean;
  mansionBoardYacht?(): boolean;
  mansionDisembarkYacht?(): boolean;
  mansionSetLighting?(mood: 'twilight' | 'daylight' | 'sunset'): void;
  mansionExitToMap?(): void;
  getMansionState?(): unknown;
  campusMoveTo?(x: number, z: number, rotY?: number): void;
  campusWalkTo?(x: number, z: number): boolean;
  campusInteract?(id?: string): boolean;
  campusSetCameraMode?(mode: 'follow' | 'aerial'): void;
  campusResetAerialView?(): void;
  campusFocusAerialDest?(zoneId: string): void;
  campusWalkToDest?(zoneId: string): boolean;
  campusToggleCompanion?(): string;
  campusCompanionCommand?(cmd: string): string;
  campusCompanionSelectTopic?(topicIndex: number): void;
  campusCompanionState?(): unknown;
  campusEceStudentsState?(): unknown;
  campusEceOpenDialogue?(studentId: string): boolean;
  campusEceSelectTopic?(topicIndex: number): void;
  campusEceCloseDialogue?(): void;
  campusFacultyState?(): unknown;
  campusFacultyOpenDialogue?(facultyId: string): boolean;
  campusFacultySelectTopic?(topicIndex: number): void;
  campusFacultyCloseDialogue?(): void;
  campusCrowdState?(): unknown;
  campusJyothiSpecialState?(): unknown;
  campusJyothiSpecialOpenDialogue?(npcId: string): boolean;
  campusJyothiPopulationState?(): unknown;
  campusNpcLabelsState?(): unknown;
  campusSetNpcLabelsEnabled?(enabled: boolean): boolean;
  campusExitToMap?(): void;
  getCampusState?(): unknown;
  finalRealmEnter?(worldId: 'starlight_beach' | 'moonlit_castle' | 'royal_garden' | 'grand_night_bazaar', subId?: string): boolean;
  finalRealmMoveTo?(x: number, z: number, rotY?: number): void;
  finalRealmWalkTo?(x: number, z: number): boolean;
  finalRealmInteract?(id?: string): boolean;
  finalRealmSetCameraMode?(mode: 'follow' | 'aerial'): void;
  finalRealmResetAerialView?(): void;
  finalRealmFocusAerialDest?(zoneId: string): void;
  finalRealmWalkToDest?(zoneId: string): boolean;
  finalRealmToggleCompanion?(): string;
  finalRealmCompanionCommand?(cmd: string): string;
  inspectAswinWithSishna?(view?: 'front' | 'side' | 'back' | 'face' | 'compare'): string | void;
  inspectFamilyWithSishna?(view?: 'lineup' | 'swapna' | 'mohanan' | 'sahishna'): string | void;
  getCompanionPersistence?(): CompanionPersistenceState;
  openCompanionPhone?(): void;
  selectGlobalCompanion?(id: GlobalCompanionId): boolean;
  getExpansionDebugState?(): Record<string, unknown>;
  openVehicleSelection?(vehicleId?: string): boolean;
  openSetVehiclesPanel?(): boolean;
  selectVehicleArrangement?(arrangementId: string): boolean;
  saveVehicleArrangement?(): boolean;
  cancelVehicleArrangement?(): boolean;
  confirmVehicleJourney?(): boolean;
  departVehicleJourney?(): boolean;
  exitVehicleJourney?(): void;
  callPersonalVehicle?(vehicleId: string): boolean;
  returnPersonalVehicles?(): void;
  setVehicleDriver?(driverId: 'sishna' | 'aswin'): boolean;
  assignCompanionFollowMyVehicle?(memberId: 'aswin' | 'sahishna', vehicleId?: string): boolean;
  assignCompanionToMainVehicle?(memberId: 'aswin' | 'sahishna'): boolean;
  selectTransitStation?(stationId: string): boolean;
  requestIntermediateStop?(): boolean;
  setTrainViewMode?(mode: 'interior' | 'exterior'): boolean;
  cycleTrainExteriorAngle?(): string;
  toggleTrainSitStand?(): boolean;
  interactTrainObject?(): string | null;
  getVehicleTransportState?(): Record<string, unknown>;
  getVehiclePreviewState?(): Record<string, unknown>;
  openFullWorldMap?(): boolean;
  closeFullWorldMap?(): void;
  tagMapDestination?(x: number, z: number, name?: string): Record<string, unknown>;
  tagGalaxyPlanetDestination?(destId: string, name?: string): Record<string, unknown>;
  clearMapDestination?(): void;
  toggleAutoMode?(): string;
  getNavigationState?(): Record<string, unknown>;
  getSmartCameraState?(): Record<string, unknown>;
  getVehicleCatalogAudit?(): Record<string, unknown>;
  mansionTalkFamily?(memberId: 'swapna' | 'mohanan' | 'sahishna'): boolean;
  mansionSelectFamilyTopic?(topicIndex: number): void;
  mansionCloseFamilyDialogue?(): void;
  answerExitChoice?(choice: 'yes' | 'no'): boolean;
  finalRealmExitToMap?(): void;
  getFinalRealmState?(): unknown;
  enterCookingGame?(): boolean;
  enterEngineeringGames?(): boolean;
  selectEngineeringActivity?(activityId: string): boolean;
  exitMiniGame?(): void;
  getMiniGameState?(): Record<string, unknown>;
  enterBirthdayIsland?(): boolean;
  setBirthdayDateOverride?(enabled: boolean): boolean;
  getBirthdayIslandState?(): unknown;
  birthdayStartCeremony?(): void;
  birthdayConfirmWishAndBlow?(): void;
  birthdayCutCake?(): void;
  birthdayGiveCakeTo?(recipientId: 'swapna' | 'mohanan' | 'sahishna' | 'aswin'): boolean;
  birthdayReceiveCakeFrom?(recipientId: 'swapna' | 'mohanan' | 'sahishna' | 'aswin'): boolean;
  birthdayServeAllGuests?(): void;
  birthdayTriggerFireworks?(): void;
  birthdayWalkToPoint?(x: number, z: number): boolean;
  getBirthdayCompanionPositions?(): {
    aswin: { x: number; y: number; z: number; rotY: number };
    sahishna: { x: number; y: number; z: number; rotY: number };
  } | null;
  openCompanionAnimationsHub?(mode?: string): boolean;
  closeCompanionAnimationsHub?(): void;
  playCompanionAnimation?(animationId: string): { ok: boolean; reason?: string };
  stopCompanionAnimation?(): void;
  getCompanionAnimationState?(): Record<string, unknown>;
  setImmersiveHudHidden?(hidden: boolean): boolean;
  isImmersiveHudHidden?(): boolean;
  openUniversalWardrobe?(tab?: WardrobeCharacterTab): boolean;
  closeUniversalWardrobe?(): void;
  setAswinOutfit?(outfitId: string, accessories?: string[]): boolean;
  setSahishnaOutfit?(outfitId: string, accessories?: string[]): boolean;
  getUniversalWardrobeState?(): Record<string, unknown>;
  openWalkTogetherPanel?(): boolean;
  startWalkTogether?(mode: 'sishna_sahishna' | 'sishna_aswin' | 'triple'): { ok: boolean; reason?: string };
  stopWalkTogether?(): void;
  getWalkTogetherState?(): Record<string, unknown>;
  getOrientationFullscreenState?(): Record<string, unknown>;
  openBirthdayLetter?(): void;
  closeBirthdayLetter?(): void;
  resetBirthdayLetterForDev?(): boolean;
  getBirthdayLetterState?(): Record<string, unknown>;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}

export const DEFAULT_PROFILE_PREFS: ProfileDisplayPrefs = {
  lightingMood: 'royal_twilight',
  autoRotate: false,
  showBio: true,
  showRotationHint: true,
  cameraFraming: 'full_body',
};

export const INNERWEAR_DEFAULT_ID = 'innerwear_default';

export const DEFAULT_LOBBY_RESET_PARTS = {
  top: 'top_pink_butterfly',
  bottom: 'bottom_blue_jeans',
  footwear: 'shoes_white_sneakers',
} as const;

export const LOGIN_OUTFIT: WardrobeState = {
  hair: 'hair_long_black',
  hairColor: 'natural_black',
  hairAccessories: [],
  top: 'top_pink_butterfly',
  bottom: 'bottom_blue_jeans',
  footwear: 'shoes_white_sneakers',
  accessories: ['ear_small_hoops', 'wrist_gold_bangles', 'neck_delicate_chain'],
  lipTint: 'natural_rose',
  beauty: cloneBeautyState(DEFAULT_BEAUTY_STATE),
};

export const LOBBY_DEFAULT_OUTFIT: WardrobeState = {
  hair: 'hair_long_black',
  hairColor: 'natural_black',
  hairAccessories: [],
  top: 'top_maroon_kurti',
  bottom: 'bottom_cream_trousers',
  footwear: 'shoes_white_sneakers',
  accessories: ['ear_kerala_gold', 'wrist_gold_bangles'],
  lipTint: 'natural_rose',
  beauty: cloneBeautyState(DEFAULT_BEAUTY_STATE),
};

export const DEFAULT_SAVE: SavedGameState = {
  schemaVersion: 2,
  profile: {
    name: 'SISHNA',
    bio: '',
    level: 1,
    xp: 150,
    xpToNext: 1000,
    outfitsTried: 2,
    loginCount: 1,
    achievements: [
      { id: 'welcome', title: 'Welcome to Sishna-World', desc: 'Entered the Royal Palace Lobby for the first time.', icon: '👑', unlocked: true },
      { id: 'style_icon', title: 'Royal Stylist', desc: 'Try a new outfit combination in the Wardrobe.', icon: '✨', unlocked: false },
      { id: 'explorer', title: 'Dream Explorer', desc: 'Preview the upcoming realms in Explore.', icon: '🧭', unlocked: false },
      { id: 'showcase', title: 'Spotlight Grace', desc: 'Inspect Sishna in 360° on the showcase pedestal.', icon: '💫', unlocked: false },
    ],
  },
  profilePrefs: { ...DEFAULT_PROFILE_PREFS },
  wardrobe: {
    ...LOBBY_DEFAULT_OUTFIT,
    accessories: [...LOBBY_DEFAULT_OUTFIT.accessories],
    beauty: cloneBeautyState(DEFAULT_BEAUTY_STATE),
  },
  aswinWardrobe: { ...DEFAULT_ASWIN_WARDROBE, accessories: [] },
  sahishnaWardrobe: { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] },
  birthdayLetterShown: false,
  savedBeautyLooks: [],
  companions: { ...DEFAULT_COMPANION_PERSISTENCE },
  settings: {
    graphics: 'high',
    bgmVolume: 0.55,
    sfxVolume: 0.75,
    muted: false,
    cameraSensitivity: 1.0,
    autoShowcase: true,
    showNpcNameLabels: true,
  },
};
