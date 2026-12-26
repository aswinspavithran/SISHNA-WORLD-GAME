import { getAuthDiagnostics, verifyDeveloperLogin, verifyPlayerLogin } from './auth';
import {
  DEFAULT_BEAUTY_STATE,
  cloneBeautyState,
  hydrateBeautyState,
  type BeautyCategory,
  type BeautyState,
  type FacialExpression,
  type SavedBeautyLook,
} from './beautyCatalog';
import {
  bindBeautyStudioEvents,
  buildBeautyStudioHtml,
  resetBeautyCategoryPatch,
} from './beautyStudioUI';
import { clearHudSlot, getHudSlot } from './hudLayoutManager';
import {
  bindCompanionPhoneEvents,
  bindExitChoiceEvents,
  buildCompanionPhoneModalHtml,
  buildExitChoiceModalHtml,
  type ExitChoiceKind,
} from './companionPhoneUI';
import {
  DEFAULT_COMPANION_PERSISTENCE,
  type GlobalCompanionId,
} from './companionState';
import {
  HAIR_ACC_BY_ID,
  HAIR_ACCESSORIES,
  HAIR_CATEGORIES,
  HAIR_COLORS,
  HAIRSTYLE_BY_ID,
  HAIRSTYLE_CATALOG,
  resolveHairId,
  type HairCategory,
} from './hairCatalog';
import {
  ACCESSORY_STUDIO_CATEGORIES,
  JEWELLERY_BY_ID,
  JEWELLERY_CATALOG,
  JEWELLERY_LOOK_PRESETS,
  type AccessoryStudioCategory,
} from './jewelleryCatalog';
import {
  JEWELLERY_ATLAS_COLS,
  JEWELLERY_ATLAS_ROWS,
  JEWELLERY_THUMB_COORDS,
} from './jewelleryThumbMap';
import { computeCoverImageRect } from './lockscreenFx';
import {
  BATCH_01_KERALA_SAREES,
  BATCH_02_SOUTH_INDIAN_SILK_SAREES,
  BATCH_03_CONTEMPORARY_DESIGNER_SAREES,
  BATCH_04_KERALA_PAVADAS,
  BATCH_05_HALF_SAREES,
  BATCH_06_LEHENGAS,
  BATCH_07_ANARKALIS,
  BATCH_08_KURTIS,
  BATCH_09_SALWAR_SUITS,
  BATCH_10_INDIAN_FUSION,
  BATCH_11_CASUAL_TOPS,
  BATCH_12_FASHION_TOPS,
  BATCH_13_SHIRTS_OUTERWEAR,
  BATCH_14_JEANS_DENIM,
  BATCH_14_JEANS_IDS,
  BATCH_15_TROUSERS_BOTTOMS,
  BATCH_15_TROUSERS_IDS,
  BATCH_16_WESTERN_SKIRTS,
  BATCH_16_SKIRTS_IDS,
  BATCH_17_CASUAL_DRESSES,
  BATCH_18_MODERN_FASHION_DRESSES,
  BATCH_19_EVENING_PARTY_DRESSES,
  BATCH_20_SPECIAL_TRAVEL,
  BATCH_21_SPORTS_ACTIVEWEAR,
  BATCH_22_NIGHTWEAR_LOUNGEWEAR,
  ALL_BLOUSE_IDS,
  BATCH_23_TRADITIONAL_BLOUSES,
  BATCH_23_BLOUSE_IDS,
  BATCH_24_DESIGNER_BLOUSES,
  BATCH_24_BLOUSE_IDS,
  BATCH_BOTTOM_IDS,
  CLOTHING_BATCH_BY_ID,
  CLOTHING_BATCH_IDS,
  COMPATIBLE_BLOUSE_PAIR_IDS,
  type ClothingBatchItem,
} from './clothingCatalog';
import {
  FOOTWEAR_BATCH_A_TRADITIONAL,
  FOOTWEAR_BATCH_B_MODERN,
  FOOTWEAR_BATCH_BY_ID,
  FOOTWEAR_BATCH_IDS,
} from './footwearCatalog';
import { WARDROBE_CATALOG } from './sishnaAvatar';
import { bindProfileScreenEvents, buildProfileScreenHtml } from './profileUI';
import {
  ALL_SEPARATE_BOTTOM_IDS,
  TEMP_PREVIEW_BOTTOM_ID,
  UNIFIED_WARDROBE_BY_ID,
  getSubcategoriesForMain,
  getWardrobeItemLabel,
  isCompleteOutfitId,
  isSeparateTopId,
  type UnifiedWardrobeItem,
  type WardrobeMainCategoryId,
} from './wardrobeCatalog';
import { bindWardrobeScreenEvents, buildWardrobeScreenHtml, type WearingRemoveSlot } from './wardrobeUI';
import {
  EXPLORE_WORLDS,
  type ExploreWorldCategory,
} from './exploreCatalog';
import {
  bindExploreScreenEvents,
  buildExploreScreenHtml,
  getFilteredExploreWorlds,
} from './exploreUI';
import type { ProjectedWorldLabel } from './scenes/exploreScene';
import { bindWorldMapScreenEvents, buildWorldMapScreenHtml } from './worlds/worldMapUI';
import type { ProjectedSublocationLabel, WorldMapConfig } from './worlds/worldMapTypes';
import {
  bindHarbourHUDEvents,
  buildHarbourHUDHtml,
  updateHarbourHUDLive,
} from './worlds/paradise_island/harbourUI';
import type { HarbourHUDState, HarbourModalKind } from './worlds/paradise_island/harbourTypes';
import {
  bindCarnivalHUDEvents,
  buildCarnivalHUDHtml,
  updateCarnivalHUDLive,
} from './worlds/dream_carnival/carnivalUI';
import type {
  CarnivalHUDState,
  CarnivalMiniGameId,
  CarnivalModalKind,
  CarnivalSpawnLocation,
} from './worlds/dream_carnival/carnivalTypes';
import {
  bindNeonCityHUDEvents,
  buildNeonCityHUDHtml,
  updateNeonCityHUDLive,
} from './worlds/neon_city/neonUI';
import type {
  NeonArcadeGameId,
  NeonCityHUDState,
  NeonCitySpawnLocation,
  NeonModalKind,
} from './worlds/neon_city/neonTypes';
import {
  bindMysteryForestHUDEvents,
  buildMysteryForestHUDHtml,
  updateMysteryForestHUDLive,
} from './worlds/mystery_forest/forestUI';
import type {
  ForestModalKind,
  MysteryForestHUDState,
  MysteryForestSpawnLocation,
} from './worlds/mystery_forest/forestTypes';
import {
  bindIceLandHUDEvents,
  buildIceLandHUDHtml,
  updateIceLandHUDLive,
} from './worlds/ice_land/iceUI';
import type {
  IceLandHUDState,
  IceLandSpawnLocation,
  IceModalKind,
} from './worlds/ice_land/iceTypes';
import {
  bindUnderwaterWorldHUDEvents,
  buildUnderwaterWorldHUDHtml,
  updateUnderwaterWorldHUDLive,
} from './worlds/underwater_world/underwaterUI';
import type {
  UnderwaterHUDState,
  UnderwaterModalKind,
  UnderwaterSpawnLocation,
} from './worlds/underwater_world/underwaterTypes';
import {
  bindGalaxyZoneHUDEvents,
  buildGalaxyZoneHUDHtml,
  updateGalaxyZoneHUDLive,
} from './worlds/galaxy_zone/galaxyUI';
import type {
  GalaxyDestinationId,
  GalaxyHUDState,
  GalaxyModalKind,
} from './worlds/galaxy_zone/galaxyTypes';
import {
  bindMansionHUDEvents,
  buildMansionHUDHtml,
  updateMansionHUDLive,
} from './worlds/sishnas_mansion/mansionUI';
import type {
  MansionHUDState,
  MansionLightingMood,
  MansionModalKind,
  MansionSpawnLocation,
} from './worlds/sishnas_mansion/mansionTypes';
import {
  bindCampusHUDEvents,
  buildCampusHUDHtml,
  updateCampusHUDLive,
} from './worlds/aswins_surprise/campusUI';
import type {
  CampusHUDState,
  CollegeCampusId,
} from './worlds/aswins_surprise/campusTypes';
import {
  bindFinalRealmHUDEvents,
  buildFinalRealmHUDHtml,
  updateFinalRealmHUDLive,
} from './worlds/final_realms/realmUI';
import {
  isFinalRealmId,
  type FinalRealmHUDState,
  type FinalRealmId,
  type RealmModalKind,
} from './worlds/final_realms/realmTypes';
import {
  DEFAULT_LEMON_TEA_STATE,
  getAswinPrecinctById,
  type LemonTeaOrderState,
} from './worlds/aswinsSpecialSurpriseData';
import {
  bindBirthdayHUDEvents,
  buildBirthdayHUDHtml,
} from './worlds/birthday_island/birthdayUI';
import type {
  BirthdayHUDState,
  BirthdayLightingMode,
  SpecialCakeRecipientId,
} from './worlds/birthday_island/birthdayTypes';
import type { SishnaAudio } from './audioManager';
import {
  DEFAULT_LOBBY_RESET_PARTS,
  DEFAULT_PROFILE_PREFS,
  INNERWEAR_DEFAULT_ID,
  LOBBY_DEFAULT_OUTFIT,
  type AnimationMode,
  type AuthRole,
  type GameScreen,
  type GraphicsQuality,
  type LobbyModal,
  type ProfileDisplayPrefs,
  type ProfileTabId,
  type SavedGameState,
  type SettingsState,
  type WardrobeState,
} from './types';

export interface UIAppCallbacks {
  onPlayerAuthenticated(): void;
  onDeveloperAuthenticated(): void;
  onLogout(): void;
  onModalChange(modal: LobbyModal): void;
  onWardrobePreview(wardrobe: WardrobeState): void;
  onWardrobeChange(wardrobe: WardrobeState): void;
  onHairStudioModeChange(active: boolean): void;
  onHairPreview(hairId: string, hairColor: string, hairAccessories: string[]): void;
  onAccessoryPreview(hairAccessories: string[], accessories: string[]): void;
  onBeautyPreview(beauty: BeautyState): void;
  onExpressionChange(expr: FacialExpression): void;
  onSaveBeautyLooks(looks: SavedBeautyLook[]): void;
  onHairStudioCamera(action: string): void;
  onHairStudioPose(mode: AnimationMode): void;
  onProfileBioChange(bio: string): void;
  onProfilePrefsChange(prefs: ProfileDisplayPrefs): void;
  onProfileCameraView(view: 'full_body' | 'portrait' | 'footwear'): void;
  onSettingsChange(settings: SettingsState): void;
  onExploreSelectWorld(worldId: string | null): void;
  onExploreHoverWorld(worldId: string | null): void;
  onExploreToggleMapView(enabled: boolean): void;
  onExploreCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset'): void;
  onExploreToggleFavourite(worldId: string): void;
  onExploreOpenInteractiveWorldMap(worldId: string): boolean;
  onWorldMapClose(): void;
  onWorldMapSelectSublocation(subId: string | null): void;
  onWorldMapHoverSublocation(subId: string | null): void;
  onWorldMapCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset'): void;
  getActiveWorldMapConfig(): WorldMapConfig | null;
  onEnterPlayableLocation?(worldId: string, subId: string): boolean;
  onExitPlayableLocation?(): void;
  getHarbourHUDState?(): HarbourHUDState | null;
  onHarbourInteract?(): void;
  onHarbourCloseModal?(): void;
  onHarbourIssueTicket?(destination: string): void;
  onHarbourTouchMove?(x: number, z: number, run: boolean): void;
  onHarbourToggleCameraMode?(): void;
  onHarbourAerialZoom?(delta: number): void;
  onHarbourAerialReset?(): void;
  onHarbourAerialFocusDest?(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier'): void;
  onHarbourAerialWalkToDest?(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier'): void;
  onHarbourHorseAction?(action: 'mount' | 'pet' | 'feed' | 'brush' | 'follow' | 'return_stable', horseId?: string): void;
  onHarbourSetHorseGait?(gait: 'walk' | 'trot' | 'canter'): void;
  onHarbourDismountHorse?(): void;
  onHarbourExitBinoculars?(): void;
  onHarbourOrderDish?(dishId: 'tender_coconut' | 'seafood_platter' | 'fruit_bowl' | 'hibiscus_mocktail' | 'coastal_curry'): void;
  onHarbourOpenRestaurantMenu?(): void;
  getCarnivalHUDState?(): CarnivalHUDState | null;
  onCarnivalInteract?(): void;
  onCarnivalCloseModal?(): void;
  onCarnivalCollectTicketPass?(): void;
  onCarnivalOrderTreat?(treatName: string): void;
  onCarnivalPickSouvenir?(souvenirName: string): void;
  onCarnivalPlayGame?(game: CarnivalMiniGameId): void;
  onCarnivalRedeemPrize?(prizeName: string, cost: number): void;
  onCarnivalExitRideOrView?(): void;
  onCarnivalToggleCameraMode?(): void;
  onCarnivalAerialZoom?(delta: number): void;
  onCarnivalAerialReset?(): void;
  onCarnivalAerialFocusDest?(destId: CarnivalSpawnLocation): void;
  onCarnivalAerialWalkToDest?(destId: CarnivalSpawnLocation): void;
  getNeonCityHUDState?(): NeonCityHUDState | null;
  onNeonCityInteract?(): void;
  onNeonCityCloseModal?(): void;
  onNeonCityBuyShopItem?(itemName: string): void;
  onNeonCityOrderRefreshment?(itemName: string): void;
  onNeonCityPlayArcade?(game: NeonArcadeGameId): void;
  onNeonCityRedeemArcadePrize?(prizeName: string, cost: number): void;
  onNeonCityActivateMetroPass?(): void;
  onNeonCityExitVehicleOrView?(): void;
  onNeonCityResetRaceCar?(): void;
  onNeonCityToggleCameraMode?(): void;
  onNeonCityAerialZoom?(delta: number): void;
  onNeonCityAerialReset?(): void;
  onNeonCityAerialFocusDest?(destId: NeonCitySpawnLocation): void;
  onNeonCityAerialWalkToDest?(destId: NeonCitySpawnLocation): void;
  getMysteryForestHUDState?(): MysteryForestHUDState | null;
  onMysteryForestInteract?(): void;
  onMysteryForestCloseModal?(): void;
  onMysteryForestExitVista?(): void;
  onMysteryForestToggleCameraMode?(): void;
  onMysteryForestAerialZoom?(delta: number): void;
  onMysteryForestAerialReset?(): void;
  onMysteryForestAerialFocusDest?(destId: MysteryForestSpawnLocation): void;
  onMysteryForestAerialWalkToDest?(destId: MysteryForestSpawnLocation): void;
  getIceLandHUDState?(): IceLandHUDState | null;
  onIceLandInteract?(): void;
  onIceLandCloseModal?(): void;
  onIceLandExitVista?(): void;
  onIceLandToggleCameraMode?(): void;
  onIceLandAerialZoom?(delta: number): void;
  onIceLandAerialReset?(): void;
  onIceLandAerialFocusDest?(destId: IceLandSpawnLocation): void;
  onIceLandAerialWalkToDest?(destId: IceLandSpawnLocation): void;
  getUnderwaterWorldHUDState?(): UnderwaterHUDState | null;
  onUnderwaterWorldInteract?(): void;
  onUnderwaterWorldCloseModal?(): void;
  onUnderwaterWorldExitVista?(): void;
  onUnderwaterWorldDisembarkSubmarine?(): void;
  onUnderwaterWorldSubmarineAutopilot?(destId: UnderwaterSpawnLocation): void;
  onUnderwaterWorldToggleCameraMode?(): void;
  onUnderwaterWorldAerialZoom?(delta: number): void;
  onUnderwaterWorldAerialReset?(): void;
  onUnderwaterWorldAerialFocusDest?(destId: UnderwaterSpawnLocation): void;
  onUnderwaterWorldAerialWalkToDest?(destId: UnderwaterSpawnLocation): void;
  getGalaxyZoneHUDState?(): GalaxyHUDState | null;
  onGalaxyOpenSpacecraftConsole?(): void;
  onGalaxySelectSpacecraftDest?(destId: GalaxyDestinationId): void;
  onGalaxyStartSpacecraftTravel?(destId: GalaxyDestinationId): void;
  onGalaxyReturnToGalaxyZone?(): void;
  onGalaxySkipTravel?(): void;
  onGalaxyOpenLocalWorldMap?(): void;
  onGalaxySelectLocalSubArea?(subAreaId: string): void;
  onGalaxyTravelToLocalSubArea?(subAreaId: string): void;
  onGalaxyCloseModal?(): void;
  onGalaxyInteract?(): void;
  onGalaxyExitVista?(): void;
  onGalaxyToggleCameraMode?(): void;
  onGalaxyAerialZoom?(delta: number): void;
  onGalaxyAerialReset?(): void;
  onGalaxyAerialFocusDest?(id: string): void;
  getMansionHUDState?(): MansionHUDState | null;
  onMansionInteract?(): void;
  onMansionCloseModal?(): void;
  onMansionSelectInteriorRoom?(roomId: string): void;
  onMansionOpenWardrobe?(): void;
  onMansionDisembarkYacht?(): void;
  onMansionReturnYachtToDock?(): void;
  onMansionSetLightingMood?(mood: MansionLightingMood): void;
  onMansionToggleCameraMode?(): void;
  onMansionAerialZoom?(delta: number): void;
  onMansionAerialReset?(): void;
  onMansionAerialFocusDest?(destId: MansionSpawnLocation): void;
  onMansionAerialWalkToDest?(destId: MansionSpawnLocation): void;
  onMansionSelectFamilyTopic?(topicIndex: number): void;
  onMansionCloseFamilyDialogue?(): void;
  onSelectGlobalCompanion?(id: GlobalCompanionId): void;
  onMansionExitSahishnaChoice?(takeAlong: boolean): void;
  onSurpriseExitAswinChoice?(takeAlong: boolean): void;
  getCampusHUDState?(): CampusHUDState | null;
  onCampusInteract?(): void;
  onCampusToggleCompanion?(): void;
  onCampusCompanionCommand?(cmd: import('./worlds/aswins_surprise/campusTypes').CompanionCommand): void;
  onCampusCompanionDialogueTopic?(topicIndex: number): void;
  onCampusCompanionDialogueClose?(): void;
  onCampusEceDialogueTopic?(topicIndex: number): void;
  onCampusEceDialogueClose?(): void;
  onCampusFacultyDialogueTopic?(topicIndex: number): void;
  onCampusFacultyDialogueClose?(): void;
  onCampusToggleNpcLabels?(): void;
  onCampusOpenDirectory?(): void;
  onCampusCloseModal?(): void;
  onCampusSelectDirectoryZone?(zoneId: string): void;
  onCampusWalkToZone?(zoneId: string): void;
  onCampusToggleCameraMode?(): void;
  onCampusAerialZoom?(delta: number): void;
  onCampusAerialReset?(): void;
  onCampusAerialFocusDest?(zoneId: string): void;
  onCampusAerialWalkToDest?(zoneId: string): void;
  getFinalRealmHUDState?(): FinalRealmHUDState | null;
  onFinalRealmInteract?(): void;
  onFinalRealmCloseModal?(): void;
  onFinalRealmOrderDish?(dishName: string): void;
  onFinalRealmInspectMarketItem?(itemName: string): void;
  onFinalRealmExitSpecialActivity?(): void;
  onFinalRealmToggleCompanion?(): void;
  onFinalRealmCompanionCommand?(cmd: import('./worlds/aswins_surprise/campusTypes').CompanionCommand): void;
  onFinalRealmCompanionDialogueTopic?(topicIndex: number): void;
  onFinalRealmCompanionDialogueClose?(): void;
  onFinalRealmToggleCameraMode?(): void;
  onFinalRealmAerialZoom?(delta: number): void;
  onFinalRealmAerialReset?(): void;
  onFinalRealmAerialFocusDest?(destId: string): void;
  onFinalRealmAerialWalkToDest?(destId: string): void;
  onDevToggleBypass(enabled: boolean): void;
  onDevSetAnimation(mode: AnimationMode): void;
  onDevSetScene(scene: 'login' | 'lobby'): void;
  onDevResetSave(): void;
  onEnterBirthdaySurpriseIsland?(): void;
  onBirthdayDateOverrideToggle?(enabled: boolean): void;
  getBirthdayAccessStatus?(): { unlocked: boolean; isActualDate: boolean; devOverride: boolean };
  onExitBirthdayIsland?(): void;
  getBirthdayIslandHUDState?(): BirthdayHUDState | null;
  onBirthdayInteract?(): void;
  onBirthdayStartCeremony?(): void;
  onBirthdayConfirmWishAndBlow?(): void;
  onBirthdayCutCake?(): void;
  onBirthdayGiveCakeTo?(id: SpecialCakeRecipientId): void;
  onBirthdayReceiveCakeFrom?(id: SpecialCakeRecipientId): void;
  onBirthdayServeGuests?(): void;
  onBirthdayOpenGift?(index: number): void;
  onBirthdayStartPhoto?(kind: 'solo' | 'family' | 'friends' | 'companions'): void;
  onBirthdayExitPhoto?(): void;
  onBirthdayStartDance?(kind: 'solo' | 'companion' | 'group'): void;
  onBirthdayStopDance?(): void;
  onBirthdayAddWish?(text: string): void;
  onBirthdayToggleFireworks?(): void;
  onBirthdayLaunchFireworkSalvo?(): void;
  onBirthdayToggleLanterns?(): void;
  onBirthdaySetLighting?(mode: BirthdayLightingMode): void;
  onBirthdayStandUp?(): void;
  onBirthdayCloseModal?(): void;
  onBirthdayWalkToZone?(zoneId: string): void;
  getPerfStats(): { fps: number; drawCalls: number; triangles: number; geometries: number; textures: number };
  getAvatarInfo(): { bones: string[]; mode: AnimationMode };
  getSaveState(): SavedGameState;
}

const BIRTHDAY_CAKE_SVG = `<svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M14 3.5C14.8 4.8 15.2 5.6 15.2 6.3C15.2 7.1 14.7 7.6 14 7.6C13.3 7.6 12.8 7.1 12.8 6.3C12.8 5.6 13.2 4.8 14 3.5Z" fill="#FFF3A8"/>
  <rect x="13.2" y="7.6" width="1.6" height="3.6" rx="0.8" fill="#FFE082"/>
  <path d="M7.5 11.4H20.5C21.3 11.4 22 12.1 22 12.9V16.2H6V12.9C6 12.1 6.7 11.4 7.5 11.4Z" fill="#FFD3E6" stroke="#7A214B" stroke-width="1.1"/>
  <path d="M6 15.2C7.4 16.5 8.8 16.5 10.2 15.2C11.6 16.5 13 16.5 14 15.2C15 16.5 16.4 16.5 17.8 15.2C19.2 16.5 20.6 16.5 22 15.2" stroke="#FFF9FB" stroke-width="1.5" stroke-linecap="round"/>
  <rect x="4.8" y="16.2" width="18.4" height="6.2" rx="1.8" fill="#F48BB9" stroke="#7A214B" stroke-width="1.1"/>
  <rect x="3.5" y="22.4" width="21" height="2.2" rx="1.1" fill="#F6CA6A"/>
</svg>`;

const CROWN_SVG = `<svg viewBox="0 0 80 34" fill="none" xmlns="http://www.w3.org/2000/svg" class="logo-crown">
  <path d="M12 28L6 10L24 19L40 4L56 19L74 10L68 28H12Z" fill="url(#crownGrad)" stroke="#FFF5CF" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="40" cy="4" r="3" fill="#FFF7D6"/>
  <circle cx="6" cy="10" r="2.5" fill="#FFF7D6"/>
  <circle cx="74" cy="10" r="2.5" fill="#FFF7D6"/>
  <defs>
    <linearGradient id="crownGrad" x1="40" y1="4" x2="40" y2="28" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFF4C2"/>
      <stop offset="0.55" stop-color="#F2C464"/>
      <stop offset="1" stop-color="#B07622"/>
    </linearGradient>
  </defs>
</svg>`;

const SMALL_CROWN_SVG = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none">
  <path d="M4 18L2.5 8L8 12.5L12 5L16 12.5L21.5 8L20 18H4Z" fill="#FFF6D1" stroke="#6E4612" stroke-width="1.2" stroke-linejoin="round"/>
</svg>`;

const EYE_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;

const EYE_OFF_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

type WardrobeTab =
  | 'hair'
  | 'tops'
  | 'trousers'
  | 'skirts'
  | 'traditional'
  | 'pavadas'
  | 'half_sarees'
  | 'lehengas'
  | 'anarkalis'
  | 'kurtis'
  | 'salwar_suits'
  | 'fusion'
  | 'casual_tops'
  | 'fashion_tops'
  | 'shirts_outerwear'
  | 'jeans_denim'
  | 'sarees'
  | 'dresses'
  | 'special_travel'
  | 'sports_activewear'
  | 'nightwear_loungewear'
  | 'traditional_blouses'
  | 'designer_blouses'
  | 'traditional_footwear'
  | 'modern_footwear'
  | 'footwear'
  | 'accessories'
  | 'makeup';

type DevTab = 'overview' | 'character' | 'environment' | 'animation' | 'ui_auth' | 'perf' | 'save';

export class SishnaUI {
  private root: HTMLElement;
  private audio: SishnaAudio;
  private cb: UIAppCallbacks;

  private screen: GameScreen = 'login';
  private role: AuthRole = 'none';
  private activeModal: LobbyModal = 'none';
  private devBypassUnlocks = false;

  // Login keypad state
  private playerPin = '';
  private showPlayerPin = false;
  private playerError = '';

  // Developer modal keypad state
  private devModalOpen = false;
  private devPin = '';
  private showDevPin = false;
  private devError = '';

  // Sub-panel tabs
  private wardrobeTab: WardrobeTab = 'tops';
  private devTab: DevTab = 'overview';
  private dragCueFaded = false;

  // Profile Phase 1 state
  private profileTab: ProfileTabId = 'overview';
  private profileEditingBio = false;
  private profileBioDraft = '';
  private profileCamView: 'full_body' | 'portrait' | 'footwear' = 'full_body';

  // Live 3D Hair Studio state (draft preview until player clicks Apply & Save)
  private hairStudioActive = false;
  private hsCategory: 'all' | HairCategory = 'all';
  private hsSearch = '';
  private hsDraftHair = 'hair_01_long_straight_center';
  private hsDraftColor = 'natural_black';
  private hsDraftAcc: string[] = [];
  private hsPose: AnimationMode = 'idle';
  private hsCamPreset = 'front';
  private hsRefZoom = false;

  // Live 3D Jewellery & Accessories Studio state (draft preview until Apply & Save)
  private accessoryStudioActive = false;
  private accCategory: AccessoryStudioCategory = 'earrings';
  private accSearch = '';
  private accDraftHairAcc: string[] = [];
  private accDraftJewellery: string[] = [];
  private accCamPreset = 'face';
  private accPose: AnimationMode = 'idle';

  // Live 3D Face, Makeup & Beauty Studio state (draft preview until Apply & Save)
  private beautyStudioActive = false;
  private bsCategory: BeautyCategory = 'makeup_presets';
  private bsDraft: BeautyState = cloneBeautyState(DEFAULT_BEAUTY_STATE);
  private bsCamPreset = 'closeup';
  private bsExpression: FacialExpression = 'neutral';
  private bsComparingOriginal = false;
  private bsLookNameInput = '';

  // Main Wardrobe draft preview state (only saved when player clicks KEEP; reverts on Discard)
  private wardrobeDraft: WardrobeState | null = null;
  private wardrobeDirty = false;
  private wdMainCat: WardrobeMainCategoryId = 'outfits';
  private wdSubCat = 'sarees';
  private wdSearch = '';
  private wdFocusedItemId: string | null = null;
  private wdTempBottomActive = false;
  private wdExitConfirmOpen = false;
  private wdWearingBoxOpen = false;
  private wdKeepFlash = false;
  private wdKeepFlashTimer: number | null = null;
  private wdCamPreset = 'wd_front';
  private wdMakeupComparing = false;
  private wdMakeupExpression: FacialExpression = 'neutral';
  private wdMakeupLookNameInput = '';

  // Explore Menu Page 1 state
  private exploreSelectedWorldId: string | null = null;
  private exploreHoveredWorldId: string | null = null;
  private exploreSearch = '';
  private exploreFavOnly = false;
  private exploreCategory: ExploreWorldCategory = 'all';
  private exploreMapView = false;
  private exploreAutoRotate = false;
  private exploreCrystalOpen = false;
  private explorePlaceholderWorldId: string | null = null;

  // Interactive 3D World Map state (Batch 1: Paradise Island & future Batches 2-13)
  private activeWorldMapId: string | null = null;
  private worldMapSelectedSubId: string | null = null;
  private worldMapHoveredSubId: string | null = null;
  private worldMapEnteredSubId: string | null = null;
  private mansionInteriorRoomId = 'living_room';
  private aswinSecondaryLocId = '';
  private aswinEnteredSecondaryId: string | null = null;
  private lemonTeaState: LemonTeaOrderState = { ...DEFAULT_LEMON_TEA_STATE };
  private worldMapAutoRotate = false;
  private activePlayableHarbour = false;
  private lastHarbourModal: HarbourModalKind = null;
  private activePlayableCarnival = false;
  private lastCarnivalModal: CarnivalModalKind = null;
  private activePlayableNeonCity = false;
  private lastNeonCityModal: NeonModalKind = null;
  private activePlayableMysteryForest = false;
  private lastMysteryForestModal: ForestModalKind = null;
  private activePlayableIceLand = false;
  private lastIceLandModal: IceModalKind = null;
  private activePlayableUnderwaterWorld = false;
  private lastUnderwaterModal: UnderwaterModalKind = null;
  private activePlayableGalaxyZone = false;
  private lastGalaxyModal: GalaxyModalKind = null;
  private activePlayableMansion = false;
  private lastMansionModal: MansionModalKind = null;
  private lastMansionInteriorRoomId = 'living_room';
  private activePlayableCampus: CollegeCampusId | null = null;
  private lastCampusModal: null | 'directory' = null;
  private lastCampusDirectoryZoneId = '';
  private activePlayableFinalRealm: FinalRealmId | null = null;
  private lastFinalRealmModal: RealmModalKind = null;
  private activePlayableBirthdayIsland = false;
  private lastBirthdayHudHash = '';
  private birthdayDateLockedModalOpen = false;
  private lastGalaxyMode: 'universe' | 'destination' = 'universe';
  private lastGalaxySelectedDestId: GalaxyDestinationId = 'central_space_station';
  private lastGalaxySelectedSubAreaId: string | null = null;

  private perfTimer: number | null = null;
  private toastTimer: number | null = null;

  constructor(root: HTMLElement, audio: SishnaAudio, cb: UIAppCallbacks) {
    this.root = root;
    this.audio = audio;
    this.cb = cb;

    // Support physical keyboard input on Login / Dev modal
    window.addEventListener('keydown', (e) => {
      if (this.screen !== 'login') return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        this.pushDigit(this.devModalOpen ? 'dev' : 'player', e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.deleteDigit(this.devModalOpen ? 'dev' : 'player');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.submitAuth(this.devModalOpen ? 'dev' : 'player');
      } else if (e.key === 'Escape' && this.devModalOpen) {
        this.devModalOpen = false;
        this.devPin = '';
        this.devError = '';
        this.render();
      }
    });

    this.render();
  }

  private cloneWardrobe(w: WardrobeState): WardrobeState {
    return {
      ...w,
      hairColor: w.hairColor ?? 'natural_black',
      hairAccessories: [...(w.hairAccessories ?? [])],
      accessories: [...(w.accessories ?? [])],
      beauty: hydrateBeautyState(w.beauty),
    };
  }

  private beginWardrobeDraft(): void {
    if (!this.wardrobeDraft) {
      this.wardrobeDraft = this.cloneWardrobe(this.cb.getSaveState().wardrobe);
      this.wardrobeDirty = false;
      this.wdTempBottomActive = false;
      this.wdExitConfirmOpen = false;
      this.wdWearingBoxOpen = false;
      this.wdMakeupComparing = false;
      this.wdMakeupExpression = 'neutral';
      this.wdCamPreset = 'wd_front';
    }
  }

  private isWardrobeDraftDirty(draft: WardrobeState, saved: WardrobeState): boolean {
    const bottomChanged = this.wdTempBottomActive ? false : draft.bottom !== saved.bottom;
    return (
      resolveHairId(draft.hair) !== resolveHairId(saved.hair) ||
      (draft.hairColor ?? 'natural_black') !== (saved.hairColor ?? 'natural_black') ||
      draft.top !== saved.top ||
      bottomChanged ||
      draft.footwear !== saved.footwear ||
      draft.lipTint !== saved.lipTint ||
      JSON.stringify(hydrateBeautyState(draft.beauty)) !== JSON.stringify(hydrateBeautyState(saved.beauty)) ||
      JSON.stringify([...draft.accessories].sort()) !== JSON.stringify([...saved.accessories].sort()) ||
      JSON.stringify([...(draft.hairAccessories ?? [])].sort()) !==
        JSON.stringify([...(saved.hairAccessories ?? [])].sort())
    );
  }

  private revertWardrobeDraft(silent = false): void {
    if (!this.wardrobeDraft) return;
    const wasDirty = this.wardrobeDirty;
    this.wardrobeDraft = null;
    this.wardrobeDirty = false;
    this.wdTempBottomActive = false;
    this.wdExitConfirmOpen = false;
    this.wdWearingBoxOpen = false;
    this.wdMakeupComparing = false;
    this.wdMakeupExpression = 'neutral';
    this.cb.onExpressionChange('neutral');
    const saved = this.cb.getSaveState().wardrobe;
    this.cb.onWardrobePreview(saved);
    if (wasDirty && !silent) {
      this.showToast('Unsaved preview discarded — reverted to saved appearance');
    }
  }

  private openWardrobeAt(mainCat: WardrobeMainCategoryId, subCat: string): void {
    if (this.screen !== 'lobby') return;
    if (this.hairStudioActive) this.exitHairStudio(true);
    if (this.accessoryStudioActive) this.exitAccessoryStudio(true);
    if (this.beautyStudioActive) this.exitBeautyStudio(true);
    this.activeModal = 'wardrobe';
    this.wdMainCat = mainCat;
    this.wdSubCat = subCat;
    this.wdSearch = '';
    this.beginWardrobeDraft();
    this.cb.onModalChange('wardrobe');
    const cam =
      mainCat === 'hair'
        ? 'wd_hair'
        : mainCat === 'makeup'
          ? 'wd_face'
          : mainCat === 'footwear'
            ? 'wd_feet'
            : 'wd_front';
    this.wdCamPreset = cam;
    this.cb.onHairStudioCamera(cam);
    this.render();
  }

  private isBypassActive(): boolean {
    return this.role === 'developer' && this.devBypassUnlocks;
  }

  setDevBypassUnlocks(enabled: boolean): void {
    this.devBypassUnlocks = this.role === 'developer' && enabled;
    this.render();
  }

  setScreen(screen: GameScreen, role: AuthRole): void {
    this.screen = screen;
    this.role = role;
    if (role !== 'developer') {
      this.devBypassUnlocks = false;
    }
    this.hairStudioActive = false;
    this.accessoryStudioActive = false;
    this.beautyStudioActive = false;
    this.bsComparingOriginal = false;
    this.wardrobeDraft = null;
    this.wardrobeDirty = false;
    this.wdWearingBoxOpen = false;
    this.wdMakeupComparing = false;
    this.activeModal = 'none';
    this.activePlayableHarbour = false;
    this.lastHarbourModal = null;
    this.activePlayableCarnival = false;
    this.lastCarnivalModal = null;
    this.activePlayableNeonCity = false;
    this.lastNeonCityModal = null;
    this.activePlayableMysteryForest = false;
    this.lastMysteryForestModal = null;
    this.activePlayableIceLand = false;
    this.lastIceLandModal = null;
    this.activePlayableUnderwaterWorld = false;
    this.activePlayableGalaxyZone = false;
    this.activePlayableMansion = false;
    this.lastMansionModal = null;
    this.activePlayableCampus = null;
    this.lastCampusModal = null;
    this.activePlayableFinalRealm = null;
    this.lastFinalRealmModal = null;
    this.activePlayableBirthdayIsland = false;
    this.lastUnderwaterModal = null;
    if (screen === 'login') {
      this.playerPin = '';
      this.playerError = '';
      this.devModalOpen = false;
      this.devPin = '';
      this.devError = '';
    }
    this.stopPerfTicker();
    this.render();
  }

  openHairStudio(): void {
    this.openWardrobeAt('hair', 'open');
  }

  openAccessoryStudio(initialCategory: AccessoryStudioCategory = 'earrings'): void {
    const subMap: Partial<Record<AccessoryStudioCategory, string>> = {
      hair_acc: 'head_hair',
      earrings: 'earrings',
      necklaces: 'necklaces',
      bangles: 'hand_jewellery',
      rings: 'hand_jewellery',
      anklets: 'other_jewellery',
    };
    this.openWardrobeAt('jewellery', subMap[initialCategory] ?? 'earrings');
  }

  openBeautyStudio(initialCategory: BeautyCategory = 'makeup_presets'): void {
    this.openWardrobeAt('makeup', initialCategory ?? 'makeup_presets');
  }

  openSareesTab(): void {
    this.openWardrobeAt('outfits', 'sarees');
  }

  openPavadasTab(): void {
    this.openWardrobeAt('bottoms', 'kerala_pavadas');
  }

  openHalfSareesTab(): void {
    this.openWardrobeAt('outfits', 'half_sarees');
  }

  openLehengasTab(): void {
    this.openWardrobeAt('outfits', 'lehenga');
  }

  openAnarkalisTab(): void {
    this.openWardrobeAt('outfits', 'anarkali');
  }

  openKurtisTab(): void {
    this.openWardrobeAt('outfits', 'kurtis_sets');
  }

  openSalwarSuitsTab(): void {
    this.openWardrobeAt('outfits', 'salwar');
  }

  openFusionTab(): void {
    this.openWardrobeAt('outfits', 'traditional_indian');
  }

  openCasualTopsTab(): void {
    this.openWardrobeAt('tops', 'casual_tops');
  }

  openFashionTopsTab(): void {
    this.openWardrobeAt('tops', 'fashion_tops');
  }

  openShirtsOuterwearTab(): void {
    this.openWardrobeAt('tops', 'shirts');
  }

  openJeansDenimTab(): void {
    this.openWardrobeAt('bottoms', 'jeans');
  }

  openTrousersTab(): void {
    this.openWardrobeAt('bottoms', 'trousers');
  }

  openWesternSkirtsTab(): void {
    this.openWardrobeAt('bottoms', 'western_skirts');
  }

  openCasualDressesTab(): void {
    this.openWardrobeAt('outfits', 'casual_dresses');
  }

  openModernFashionDressesTab(): void {
    this.openWardrobeAt('outfits', 'western_dresses');
  }

  openEveningPartyDressesTab(): void {
    this.openWardrobeAt('outfits', 'party_dresses');
  }

  openSpecialTravelTab(): void {
    this.openWardrobeAt('outfits', 'special_occasion');
  }

  openSportsActivewearTab(): void {
    this.openWardrobeAt('outfits', 'sportswear');
  }

  openNightwearLoungewearTab(): void {
    this.openWardrobeAt('outfits', 'nightwear');
  }

  openTraditionalBlousesTab(): void {
    this.openWardrobeAt('tops', 'traditional_blouses');
  }

  openDesignerBlousesTab(): void {
    this.openWardrobeAt('tops', 'designer_blouses');
  }

  openTraditionalFootwearTab(): void {
    this.openWardrobeAt('footwear', 'traditional_footwear');
  }

  openModernFootwearTab(): void {
    this.openWardrobeAt('footwear', 'sneakers');
  }

  selectHairStudioStyle(hairId: string, camPreset?: string): void {
    if (!this.hairStudioActive) this.openHairStudio();
    const resolved = resolveHairId(hairId);
    const entry = HAIRSTYLE_BY_ID.get(resolved);
    if (!entry) return;
    this.hsDraftHair = entry.id;
    this.hsDraftAcc = entry.defaultAccessories.length > 0 ? [...entry.defaultAccessories] : [];
    this.cb.onHairPreview(this.hsDraftHair, this.hsDraftColor, this.hsDraftAcc);
    if (camPreset) {
      this.hsCamPreset = camPreset;
      this.cb.onHairStudioCamera(camPreset);
    }
    this.render();
  }

  private exitHairStudio(restoreSaved: boolean): void {
    if (!this.hairStudioActive) return;
    this.hairStudioActive = false;
    if (restoreSaved) {
      const save = this.cb.getSaveState();
      this.cb.onHairPreview(
        save.wardrobe.hair,
        save.wardrobe.hairColor ?? 'natural_black',
        save.wardrobe.hairAccessories ?? []
      );
    }
    this.cb.onHairStudioModeChange(false);
  }

  private exitAccessoryStudio(restoreSaved: boolean): void {
    if (!this.accessoryStudioActive) return;
    this.accessoryStudioActive = false;
    if (restoreSaved) {
      const save = this.cb.getSaveState();
      this.cb.onAccessoryPreview(
        save.wardrobe.hairAccessories ?? [],
        save.wardrobe.accessories ?? []
      );
    }
    this.cb.onHairStudioModeChange(false);
  }

  private exitBeautyStudio(restoreSaved: boolean): void {
    if (!this.beautyStudioActive) return;
    this.beautyStudioActive = false;
    this.bsComparingOriginal = false;
    this.bsExpression = 'neutral';
    this.cb.onExpressionChange('neutral');
    if (restoreSaved) {
      const save = this.cb.getSaveState();
      this.cb.onBeautyPreview(hydrateBeautyState(save.wardrobe.beauty));
    }
    this.cb.onHairStudioModeChange(false);
  }

  openProfileTab(tab: ProfileTabId): void {
    if (this.screen !== 'lobby') return;
    this.profileTab = tab;
    this.profileEditingBio = false;
    if (this.activeModal !== 'profile') {
      this.setActiveModal('profile');
    } else {
      this.render();
    }
  }

  setActiveModal(modal: LobbyModal): void {
    if (this.screen !== 'lobby') return;
    if (modal === 'developer' && this.role !== 'developer') return;
    if (this.hairStudioActive && modal !== 'wardrobe') {
      this.exitHairStudio(true);
    }
    if (this.accessoryStudioActive && modal !== 'wardrobe') {
      this.exitAccessoryStudio(true);
    }
    if (this.beautyStudioActive && modal !== 'wardrobe') {
      this.exitBeautyStudio(true);
    }
    if (this.activeModal === 'wardrobe' && modal !== 'wardrobe') {
      this.revertWardrobeDraft();
    }
    if (modal === 'wardrobe' && !this.hairStudioActive && !this.accessoryStudioActive && !this.beautyStudioActive) {
      this.beginWardrobeDraft();
    }
    if (modal === 'profile') {
      this.profileEditingBio = false;
      this.dragCueFaded = false;
      const prefs = { ...DEFAULT_PROFILE_PREFS, ...(this.cb.getSaveState().profilePrefs ?? {}) };
      this.profileCamView = prefs.cameraFraming;
    } else if (this.activeModal === 'profile') {
      this.profileEditingBio = false;
    }
    if (modal === 'explore') {
      this.exploreSearch = '';
      this.exploreFavOnly = false;
      this.exploreCategory = 'all';
      this.exploreMapView = false;
      this.exploreAutoRotate = false;
      this.exploreCrystalOpen = false;
      this.explorePlaceholderWorldId = null;
      this.exploreHoveredWorldId = null;
      this.activeWorldMapId = null;
      this.worldMapSelectedSubId = null;
      this.worldMapHoveredSubId = null;
      this.worldMapEnteredSubId = null;
      this.worldMapAutoRotate = false;
      // Show Aswin's Special Surprise selected by default on desktop (like reference), keep clean vista on small phones
      this.exploreSelectedWorldId = window.innerWidth >= 900 ? 'aswins_special_surprise' : null;
    } else if (this.activeModal === 'explore') {
      this.explorePlaceholderWorldId = null;
      this.exploreCrystalOpen = false;
      this.activeWorldMapId = null;
      this.worldMapSelectedSubId = null;
      this.worldMapEnteredSubId = null;
    }
    this.activeModal = modal;
    this.cb.onModalChange(modal);
    this.stopPerfTicker();
    this.render();
    if (modal === 'developer' && this.role === 'developer') {
      this.startPerfTicker();
    }
  }

  syncExploreProjectedLabels(labels: ProjectedWorldLabel[]): void {
    if (this.activeModal !== 'explore' || this.activeWorldMapId) return;
    const layer = this.root.querySelector('#exp-pills-layer');
    if (!layer) return;
    for (const lbl of labels) {
      const btn = layer.querySelector<HTMLElement>(`[data-world-pill="${lbl.id}"]`);
      if (!btn) continue;
      if (!lbl.visible || lbl.x < -80 || lbl.x > window.innerWidth + 80 || lbl.y < 52 || lbl.y > window.innerHeight - 48) {
        btn.style.display = 'none';
      } else {
        btn.style.display = 'inline-flex';
        btn.style.transform = `translate(-50%, -50%) translate3d(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px, 0) scale(${lbl.scale.toFixed(2)})`;
      }
    }
  }

  syncWorldMapProjectedLabels(labels: ProjectedSublocationLabel[]): void {
    if (this.activeModal !== 'explore' || !this.activeWorldMapId) return;
    const layer = this.root.querySelector('#wm-markers-layer');
    if (!layer) return;
    for (const lbl of labels) {
      const btn = layer.querySelector<HTMLElement>(`[data-wm-marker="${lbl.id}"]`);
      if (!btn) continue;
      if (!lbl.visible || lbl.x < -90 || lbl.x > window.innerWidth + 90 || lbl.y < 54 || lbl.y > window.innerHeight - 46) {
        btn.style.display = 'none';
      } else {
        btn.style.display = 'inline-flex';
        btn.style.transform = `translate(-50%, -50%) translate3d(${lbl.x.toFixed(1)}px, ${lbl.y.toFixed(1)}px, 0) scale(${lbl.scale.toFixed(2)})`;
      }
    }
  }

  selectExploreWorldFrom3D(worldId: string | null): void {
    if (this.activeModal !== 'explore') return;
    this.exploreCrystalOpen = false;
    this.exploreSelectedWorldId = worldId;
    this.cb.onExploreSelectWorld(worldId);
    this.render();
  }

  hoverExploreWorldFrom3D(worldId: string | null): void {
    if (this.activeModal !== 'explore') return;
    if (this.exploreHoveredWorldId === worldId) return;
    this.exploreHoveredWorldId = worldId;
    const layer = this.root.querySelector('#exp-pills-layer');
    if (!layer) return;
    layer.querySelectorAll<HTMLElement>('[data-world-pill]').forEach((el) => {
      el.classList.toggle('hovered', el.dataset.worldPill === worldId);
    });
  }

  selectWorldMapSublocationFrom3D(subId: string | null): void {
    if (this.activeModal !== 'explore' || !this.activeWorldMapId) return;
    this.worldMapSelectedSubId = subId;
    this.cb.onWorldMapSelectSublocation(subId);
    this.render();
  }

  enterWorldMapSublocation(subId: string): void {
    if (this.activeModal !== 'explore' || !this.activeWorldMapId) return;
    if (this.cb.onEnterPlayableLocation?.(this.activeWorldMapId, subId)) {
      this.worldMapSelectedSubId = subId;
      this.worldMapEnteredSubId = null;
      if (this.activeWorldMapId === 'dream_carnival') {
        this.activePlayableCarnival = true;
        this.lastCarnivalModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
      } else if (this.activeWorldMapId === 'neon_city') {
        this.activePlayableNeonCity = true;
        this.lastNeonCityModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
      } else if (this.activeWorldMapId === 'mystery_forest') {
        this.activePlayableMysteryForest = true;
        this.lastMysteryForestModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
      } else if (this.activeWorldMapId === 'ice_land') {
        this.activePlayableIceLand = true;
        this.lastIceLandModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableUnderwaterWorld = false;
      } else if (this.activeWorldMapId === 'underwater_world') {
        this.activePlayableUnderwaterWorld = true;
        this.lastUnderwaterModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableGalaxyZone = false;
      } else if (this.activeWorldMapId === 'galaxy_zone') {
        this.activePlayableGalaxyZone = true;
        this.lastGalaxyModal = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
        this.activePlayableMansion = false;
      } else if (this.activeWorldMapId === 'sishnas_mansion') {
        this.activePlayableMansion = true;
        this.lastMansionModal = null;
        this.activePlayableCampus = null;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
        this.activePlayableGalaxyZone = false;
      } else if (
        this.activeWorldMapId === 'aswins_special_surprise' &&
        (subId === 'jyothi_engineering_college' ||
          subId === 'gec_thrissur' ||
          subId === 'huggamug_cafe' ||
          subId === 'rapid_tech')
      ) {
        this.activePlayableCampus = subId;
        this.lastCampusModal = null;
        this.activePlayableMansion = false;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
        this.activePlayableGalaxyZone = false;
      } else if (isFinalRealmId(this.activeWorldMapId)) {
        this.activePlayableFinalRealm = this.activeWorldMapId;
        this.lastFinalRealmModal = null;
        this.activePlayableCampus = null;
        this.activePlayableMansion = false;
        this.activePlayableHarbour = false;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
        this.activePlayableGalaxyZone = false;
      } else {
        this.activePlayableHarbour = true;
        this.lastHarbourModal = null;
        this.activePlayableCarnival = false;
        this.activePlayableNeonCity = false;
        this.activePlayableMysteryForest = false;
        this.activePlayableIceLand = false;
        this.activePlayableUnderwaterWorld = false;
        this.activePlayableGalaxyZone = false;
        this.activePlayableMansion = false;
        this.activePlayableCampus = null;
        this.activePlayableFinalRealm = null;
      }
      this.render();
      return;
    }
    this.worldMapSelectedSubId = subId;
    this.worldMapEnteredSubId = subId;
    if (this.activeWorldMapId === 'sishnas_mansion' && subId === 'main_mansion') {
      this.mansionInteriorRoomId = 'living_room';
    }
    if (this.activeWorldMapId === 'aswins_special_surprise') {
      const precinct = getAswinPrecinctById(subId);
      this.aswinSecondaryLocId = precinct?.secondaryLocations[0]?.id ?? '';
      this.aswinEnteredSecondaryId = null;
    }
    this.render();
  }

  enterPlayableFinalRealmDirect(realmId: FinalRealmId): void {
    this.activeModal = 'explore';
    this.activeWorldMapId = realmId;
    this.activePlayableFinalRealm = realmId;
    this.lastFinalRealmModal = null;
    this.activePlayableCampus = null;
    this.activePlayableMansion = false;
    this.activePlayableHarbour = false;
    this.activePlayableCarnival = false;
    this.activePlayableNeonCity = false;
    this.activePlayableMysteryForest = false;
    this.activePlayableIceLand = false;
    this.activePlayableUnderwaterWorld = false;
    this.activePlayableGalaxyZone = false;
    this.render();
  }

  exitPlayableFinalRealmToMap(): void {
    if (!this.activePlayableFinalRealm) return;
    this.activePlayableFinalRealm = null;
    this.lastFinalRealmModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  enterPlayableBirthdayIsland(): void {
    this.activeModal = 'none';
    this.birthdayDateLockedModalOpen = false;
    this.activePlayableBirthdayIsland = true;
    this.lastBirthdayHudHash = '';
    this.activePlayableFinalRealm = null;
    this.activePlayableCampus = null;
    this.activePlayableMansion = false;
    this.activePlayableHarbour = false;
    this.activePlayableCarnival = false;
    this.activePlayableNeonCity = false;
    this.activePlayableMysteryForest = false;
    this.activePlayableIceLand = false;
    this.activePlayableUnderwaterWorld = false;
    this.activePlayableGalaxyZone = false;
    this.render();
  }

  exitPlayableBirthdayIsland(): void {
    if (!this.activePlayableBirthdayIsland) return;
    this.activePlayableBirthdayIsland = false;
    this.lastBirthdayHudHash = '';
    this.cb.onExitBirthdayIsland?.();
    this.render();
  }

  syncBirthdayIslandHUD(state: BirthdayHUDState): void {
    if (!this.activePlayableBirthdayIsland) return;
    const hash = [
      state.zoneName,
      state.lightingMode,
      state.ceremonyStage,
      state.candlesLit,
      state.cakeCut,
      state.guestsServedCake,
      state.fireworksActive,
      state.lanternsGlowing,
      state.isSeated,
      state.isDancing,
      state.photoModeLabel ?? '',
      state.activeModal ?? '',
      state.nearestPrompt?.id ?? '',
      state.nearestPrompt?.actionVerb ?? '',
      state.bannerText ?? '',
      state.feedbackText ?? '',
      state.gifts.map((g) => (g.opened ? '1' : '0')).join(''),
      state.specialRecipients.map((r) => `${r.givenToThem ? 1 : 0}${r.receivedFromThem ? 1 : 0}`).join(''),
      state.wishes.length,
      state.dialogue?.id ?? '',
    ].join('|');
    if (hash === this.lastBirthdayHudHash) return;
    this.lastBirthdayHudHash = hash;
    this.render();
  }

  private lastRealmCompanionKey = '';
  private lastCampusCompanionKey = '';
  private lastMansionFamilyKey = '';
  private companionOverlayEl: HTMLDivElement | null = null;
  private activeExitChoiceKind: ExitChoiceKind | null = null;
  private activeExitChoiceResolver: ((yes: boolean) => void) | null = null;

  private ensureCompanionOverlay(): HTMLDivElement {
    if (!this.companionOverlayEl) {
      const el = document.createElement('div');
      el.id = 'sishna-companion-overlay';
      el.style.position = 'fixed';
      el.style.inset = '0';
      el.style.pointerEvents = 'none';
      el.style.zIndex = '65';
      document.body.appendChild(el);
      this.companionOverlayEl = el;
    }
    return this.companionOverlayEl;
  }

  openCompanionPhone(options?: { aswinLocked?: boolean }): void {
    const aswinLocked = Boolean(options?.aswinLocked);
    const overlay = this.ensureCompanionOverlay();
    const save = this.cb.getSaveState();
    const compState = save.companions ?? DEFAULT_COMPANION_PERSISTENCE;
    overlay.innerHTML = buildCompanionPhoneModalHtml(compState, { aswinLocked });
    bindCompanionPhoneEvents(overlay, {
      onInvite: (id) => {
        this.audio.playChime();
        const cur = this.cb.getSaveState().companions ?? DEFAULT_COMPANION_PERSISTENCE;
        const aswinNow = aswinLocked || cur.activeGlobalCompanion === 'aswin' || cur.activeGlobalCompanion === 'both';
        const sahishnaNow = cur.activeGlobalCompanion === 'sahishna' || cur.activeGlobalCompanion === 'both';
        const nextAswin = id === 'aswin' ? true : aswinNow;
        const nextSahishna = id === 'sahishna' ? true : sahishnaNow;
        const nextId: GlobalCompanionId =
          nextAswin && nextSahishna ? 'both' : nextAswin ? 'aswin' : nextSahishna ? 'sahishna' : 'none';
        this.cb.onSelectGlobalCompanion?.(nextId);
        this.openCompanionPhone({ aswinLocked });
      },
      onDismiss: (id) => {
        this.audio.playClick();
        if (aswinLocked && id === 'aswin') {
          this.showToast("✨ Aswin always accompanies Sishna in Aswin's Special Surprise!");
          return;
        }
        if (!id) {
          this.cb.onSelectGlobalCompanion?.(aswinLocked ? 'aswin' : 'none');
        } else {
          const cur = this.cb.getSaveState().companions ?? DEFAULT_COMPANION_PERSISTENCE;
          const aswinNow = aswinLocked || cur.activeGlobalCompanion === 'aswin' || cur.activeGlobalCompanion === 'both';
          const sahishnaNow = cur.activeGlobalCompanion === 'sahishna' || cur.activeGlobalCompanion === 'both';
          const nextAswin = id === 'aswin' ? (aswinLocked ? true : false) : aswinNow;
          const nextSahishna = id === 'sahishna' ? false : sahishnaNow;
          const nextId: GlobalCompanionId =
            nextAswin && nextSahishna ? 'both' : nextAswin ? 'aswin' : nextSahishna ? 'sahishna' : 'none';
          this.cb.onSelectGlobalCompanion?.(nextId);
        }
        this.openCompanionPhone({ aswinLocked });
      },
      onInviteBoth: () => {
        this.audio.playChime();
        this.cb.onSelectGlobalCompanion?.('both');
        this.openCompanionPhone({ aswinLocked });
      },
      onDismissAll: () => {
        this.audio.playClick();
        this.cb.onSelectGlobalCompanion?.(aswinLocked ? 'aswin' : 'none');
        this.openCompanionPhone({ aswinLocked });
      },
      onClose: () => {
        this.audio.playClick();
        this.closeCompanionOverlay();
      },
    });
  }

  closeCompanionOverlay(): void {
    if (this.companionOverlayEl) {
      this.companionOverlayEl.innerHTML = '';
    }
    this.activeExitChoiceKind = null;
    this.activeExitChoiceResolver = null;
  }

  private showExitChoiceModal(kind: ExitChoiceKind, onChoice: (yes: boolean) => void): void {
    const overlay = this.ensureCompanionOverlay();
    this.activeExitChoiceKind = kind;
    this.activeExitChoiceResolver = (yes: boolean) => {
      this.closeCompanionOverlay();
      onChoice(yes);
    };
    overlay.innerHTML = buildExitChoiceModalHtml(kind);
    bindExitChoiceEvents(overlay, {
      onConfirmYes: () => {
        this.audio.playChime();
        this.activeExitChoiceResolver?.(true);
      },
      onConfirmNo: () => {
        this.audio.playClick();
        this.activeExitChoiceResolver?.(false);
      },
    });
  }

  answerActiveExitChoice(choice: 'yes' | 'no'): boolean {
    if (!this.activeExitChoiceResolver) return false;
    this.activeExitChoiceResolver(choice === 'yes');
    return true;
  }

  getActiveExitChoiceKind(): ExitChoiceKind | null {
    return this.activeExitChoiceKind;
  }

  syncFinalRealmHUD(state: FinalRealmHUDState): void {
    if (!this.activePlayableFinalRealm) return;
    const compKey = `${state.companionMode}|${state.companionDialogue ? state.companionDialogue.text : ''}`;
    if (state.activeModal !== this.lastFinalRealmModal || compKey !== this.lastRealmCompanionKey) {
      this.lastFinalRealmModal = state.activeModal;
      this.lastRealmCompanionKey = compKey;
      this.render();
      return;
    }
    updateFinalRealmHUDLive(this.root, state);
  }

  private completeExitPlayableMansionToMap(): void {
    if (!this.activePlayableMansion) return;
    this.activePlayableMansion = false;
    this.lastMansionModal = null;
    this.lastMansionFamilyKey = '';
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableMansionToMap(skipPrompt = false): void {
    if (!this.activePlayableMansion) return;
    const comp = this.cb.getSaveState().companions;
    if (!skipPrompt && comp?.sahishnaUnlocked) {
      this.showExitChoiceModal('mansion_sahishna', (takeAlong) => {
        this.cb.onMansionExitSahishnaChoice?.(takeAlong);
        this.completeExitPlayableMansionToMap();
      });
      return;
    }
    this.completeExitPlayableMansionToMap();
  }

  syncMansionHUD(state: MansionHUDState): void {
    if (!this.activePlayableMansion) return;
    const famKey = state.familyDialogue
      ? `${state.familyDialogue.memberId}|${state.familyDialogue.firstMeetingStep ?? 0}|${state.familyDialogue.text}`
      : '';
    if (
      state.activeModal !== this.lastMansionModal ||
      state.activeInteriorRoomId !== this.lastMansionInteriorRoomId ||
      famKey !== this.lastMansionFamilyKey
    ) {
      this.lastMansionModal = state.activeModal;
      this.lastMansionInteriorRoomId = state.activeInteriorRoomId;
      this.lastMansionFamilyKey = famKey;
      this.render();
      return;
    }
    updateMansionHUDLive(this.root, state);
  }

  private completeExitPlayableCampusToMap(): void {
    if (!this.activePlayableCampus) return;
    this.activePlayableCampus = null;
    this.lastCampusModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableCampusToMap(skipPrompt = false): void {
    if (!this.activePlayableCampus) return;
    const comp = this.cb.getSaveState().companions;
    if (!skipPrompt && (!comp || !comp.aswinExitQuestionAsked)) {
      this.showExitChoiceModal('surprise_aswin', (takeAlong) => {
        this.cb.onSurpriseExitAswinChoice?.(takeAlong);
        this.completeExitPlayableCampusToMap();
      });
      return;
    }
    this.completeExitPlayableCampusToMap();
  }

  syncCampusHUD(state: CampusHUDState): void {
    if (!this.activePlayableCampus) return;
    const eceKey = state.eceDialogue
      ? `${state.eceDialogue.studentId}:${state.eceDialogue.activeTopicIndex}:${state.eceDialogue.text}`
      : '';
    const facKey = state.facultyDialogue
      ? `${state.facultyDialogue.npcId}:${state.facultyDialogue.activeTopicIndex}:${state.facultyDialogue.text}`
      : '';
    const compKey = `${state.companionMode}|${state.companionDialogue ? state.companionDialogue.text : ''}|${eceKey}|${facKey}|${state.npcLabelsEnabled !== false ? '1' : '0'}`;
    if (
      state.activeModal !== this.lastCampusModal ||
      state.selectedDirectoryZoneId !== this.lastCampusDirectoryZoneId ||
      compKey !== this.lastCampusCompanionKey
    ) {
      this.lastCampusModal = state.activeModal;
      this.lastCampusDirectoryZoneId = state.selectedDirectoryZoneId;
      this.lastCampusCompanionKey = compKey;
      this.render();
      return;
    }
    updateCampusHUDLive(this.root, state);
  }

  exitPlayableHarbourToMap(): void {
    if (!this.activePlayableHarbour) return;
    this.activePlayableHarbour = false;
    this.lastHarbourModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableCarnivalToMap(): void {
    if (!this.activePlayableCarnival) return;
    this.activePlayableCarnival = false;
    this.lastCarnivalModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableNeonCityToMap(): void {
    if (!this.activePlayableNeonCity) return;
    this.activePlayableNeonCity = false;
    this.lastNeonCityModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableMysteryForestToMap(): void {
    if (!this.activePlayableMysteryForest) return;
    this.activePlayableMysteryForest = false;
    this.lastMysteryForestModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableIceLandToMap(): void {
    if (!this.activePlayableIceLand) return;
    this.activePlayableIceLand = false;
    this.lastIceLandModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  exitPlayableUnderwaterWorldToMap(): void {
    if (!this.activePlayableUnderwaterWorld) return;
    this.activePlayableUnderwaterWorld = false;
    this.lastUnderwaterModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  enterPlayableGalaxyZoneDirect(): void {
    this.screen = 'lobby';
    this.activeModal = 'explore';
    this.activeWorldMapId = 'galaxy_zone';
    this.activePlayableGalaxyZone = true;
    this.lastGalaxyModal = null;
    this.activePlayableHarbour = false;
    this.activePlayableCarnival = false;
    this.activePlayableNeonCity = false;
    this.activePlayableMysteryForest = false;
    this.activePlayableIceLand = false;
    this.activePlayableUnderwaterWorld = false;
    this.render();
  }

  exitPlayableGalaxyZoneToMap(): void {
    if (!this.activePlayableGalaxyZone) return;
    this.activePlayableGalaxyZone = false;
    this.lastGalaxyModal = null;
    this.cb.onExitPlayableLocation?.();
    this.render();
  }

  syncHarbourHUD(state: HarbourHUDState): void {
    if (!this.activePlayableHarbour) return;
    if (state.activeModal !== this.lastHarbourModal) {
      this.lastHarbourModal = state.activeModal;
      this.render();
      return;
    }
    updateHarbourHUDLive(this.root, state);
  }

  syncCarnivalHUD(state: CarnivalHUDState): void {
    if (!this.activePlayableCarnival) return;
    if (state.activeModal !== this.lastCarnivalModal) {
      this.lastCarnivalModal = state.activeModal;
      this.render();
      return;
    }
    updateCarnivalHUDLive(this.root, state);
  }

  syncNeonCityHUD(state: NeonCityHUDState): void {
    if (!this.activePlayableNeonCity) return;
    if (state.activeModal !== this.lastNeonCityModal) {
      this.lastNeonCityModal = state.activeModal;
      this.render();
      return;
    }
    updateNeonCityHUDLive(this.root, state);
  }

  syncMysteryForestHUD(state: MysteryForestHUDState): void {
    if (!this.activePlayableMysteryForest) return;
    if (state.activeModal !== this.lastMysteryForestModal) {
      this.lastMysteryForestModal = state.activeModal;
      this.render();
      return;
    }
    updateMysteryForestHUDLive(this.root, state);
  }

  syncIceLandHUD(state: IceLandHUDState): void {
    if (!this.activePlayableIceLand) return;
    if (state.activeModal !== this.lastIceLandModal) {
      this.lastIceLandModal = state.activeModal;
      this.render();
      return;
    }
    updateIceLandHUDLive(this.root, state);
  }

  syncUnderwaterWorldHUD(state: UnderwaterHUDState): void {
    if (!this.activePlayableUnderwaterWorld) return;
    if (state.activeModal !== this.lastUnderwaterModal) {
      this.lastUnderwaterModal = state.activeModal;
      this.render();
      return;
    }
    updateUnderwaterWorldHUDLive(this.root, state);
  }

  syncGalaxyZoneHUD(state: GalaxyHUDState): void {
    if (!this.activePlayableGalaxyZone) return;
    const needsFullRerender =
      state.activeModal !== this.lastGalaxyModal ||
      state.mode !== this.lastGalaxyMode ||
      state.selectedSpacecraftDestId !== this.lastGalaxySelectedDestId ||
      state.selectedLocalSubAreaId !== this.lastGalaxySelectedSubAreaId;
    if (needsFullRerender) {
      this.lastGalaxyModal = state.activeModal;
      this.lastGalaxyMode = state.mode;
      this.lastGalaxySelectedDestId = state.selectedSpacecraftDestId;
      this.lastGalaxySelectedSubAreaId = state.selectedLocalSubAreaId;
      this.render();
      return;
    }
    updateGalaxyZoneHUDLive(this.root, state);
  }

  selectMansionInteriorRoom(roomId: string): void {
    if (this.activeModal !== 'explore' || this.activeWorldMapId !== 'sishnas_mansion') return;
    this.mansionInteriorRoomId = roomId;
    this.render();
  }

  selectAswinSecondaryLocation(locId: string): void {
    if (this.activeModal !== 'explore' || this.activeWorldMapId !== 'aswins_special_surprise') return;
    this.aswinSecondaryLocId = locId;
    this.aswinEnteredSecondaryId = null;
    this.render();
  }

  hoverWorldMapSublocationFrom3D(subId: string | null): void {
    if (this.activeModal !== 'explore' || !this.activeWorldMapId) return;
    if (this.worldMapHoveredSubId === subId) return;
    this.worldMapHoveredSubId = subId;
    const layer = this.root.querySelector('#wm-markers-layer');
    if (!layer) return;
    layer.querySelectorAll<HTMLElement>('[data-wm-marker]').forEach((el) => {
      el.classList.toggle('hovered', el.dataset.wmMarker === subId);
    });
  }

  enterInteractiveWorldMapView(worldId: string): void {
    if (this.activeModal !== 'explore') return;
    this.activeWorldMapId = worldId;
    this.explorePlaceholderWorldId = null;
    this.worldMapSelectedSubId = null;
    this.worldMapHoveredSubId = null;
    this.worldMapEnteredSubId = null;
    this.aswinSecondaryLocId = '';
    this.aswinEnteredSecondaryId = null;
    this.worldMapAutoRotate = false;
    this.render();
  }

  closeInteractiveWorldMapView(): void {
    if (!this.activeWorldMapId) return;
    this.activeWorldMapId = null;
    this.worldMapSelectedSubId = null;
    this.worldMapHoveredSubId = null;
    this.worldMapEnteredSubId = null;
    this.worldMapAutoRotate = false;
    this.cb.onWorldMapClose();
    this.render();
  }

  openExploreCrystalOverview(): void {
    if (this.activeModal !== 'explore') return;
    this.exploreSelectedWorldId = null;
    this.exploreCrystalOpen = true;
    this.cb.onExploreSelectWorld(null);
    this.render();
  }

  openExploreWorldMap(worldId: string): void {
    if (this.activeModal !== 'explore') return;
    this.exploreSelectedWorldId = worldId;
    if (this.cb.onExploreOpenInteractiveWorldMap(worldId)) {
      return;
    }
    this.explorePlaceholderWorldId = worldId;
    this.render();
  }

  setExploreMapView(enabled: boolean): void {
    if (this.activeModal !== 'explore') return;
    this.exploreMapView = enabled;
    this.cb.onExploreToggleMapView(enabled);
    this.render();
  }

  setDragCueFaded(faded: boolean): void {
    if (this.dragCueFaded === faded) return;
    this.dragCueFaded = faded;
    const el = this.root.querySelector('.drag-cue');
    if (el) el.classList.toggle('faded', faded);
    const pfHint = this.root.querySelector('.pf-rotate-hint');
    if (pfHint) pfHint.classList.toggle('faded', faded);
    const wdHint = this.root.querySelector('.wd-drag-cue');
    if (wdHint) wdHint.classList.toggle('faded', faded);
  }

  showToast(msg: string): void {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.classList.remove('show');
    }, 2400);
  }

  private pushDigit(target: 'player' | 'dev', digit: string): void {
    this.audio.playKey();
    if (target === 'player') {
      if (this.playerPin.length < 5) {
        this.playerPin += digit;
        this.playerError = '';
        this.render();
      }
    } else {
      if (this.devPin.length < 5) {
        this.devPin += digit;
        this.devError = '';
        this.render();
      }
    }
  }

  private deleteDigit(target: 'player' | 'dev'): void {
    this.audio.playClick();
    if (target === 'player') {
      this.playerPin = this.playerPin.slice(0, -1);
      this.playerError = '';
    } else {
      this.devPin = this.devPin.slice(0, -1);
      this.devError = '';
    }
    this.render();
  }

  private clearDigits(target: 'player' | 'dev'): void {
    this.audio.playClick();
    if (target === 'player') {
      this.playerPin = '';
      this.playerError = '';
    } else {
      this.devPin = '';
      this.devError = '';
    }
    this.render();
  }

  submitAuth(target: 'player' | 'dev'): boolean {
    if (target === 'player') {
      const res = verifyPlayerLogin(this.playerPin);
      if (res.ok) {
        this.audio.playSuccess();
        this.playerError = '';
        this.cb.onPlayerAuthenticated();
        return true;
      }
      this.audio.playError();
      this.playerError = res.error ?? 'Incorrect player access code.';
      this.playerPin = '';
      this.render();
      return false;
    } else {
      const res = verifyDeveloperLogin(this.devPin);
      if (res.ok) {
        this.audio.playSuccess();
        this.devError = '';
        this.devModalOpen = false;
        this.cb.onDeveloperAuthenticated();
        return true;
      }
      this.audio.playError();
      this.devError = res.error ?? 'Invalid developer credentials.';
      this.devPin = '';
      this.render();
      return false;
    }
  }

  private renderPinIndicator(pin: string, show: boolean, toggleId: string): string {
    let inner = '';
    if (show && pin.length > 0) {
      inner = `<div class="pin-digits-text">${pin.padEnd(5, '•')}</div>`;
    } else {
      const dots = Array.from({ length: 5 }, (_, i) =>
        `<span class="pin-dot ${i < pin.length ? 'filled' : ''}"></span>`
      ).join('');
      inner = `<div class="pin-dots">${dots}</div>`;
    }
    return `
      <div class="pin-display-row">
        ${inner}
        <button class="pin-toggle-btn interactive" id="${toggleId}" title="${show ? 'Hide code' : 'Show code'}" aria-label="Toggle passcode visibility">
          ${show ? EYE_OFF_SVG : EYE_SVG}
        </button>
      </div>
    `;
  }

  private renderKeypad(prefix: string): string {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'DEL', '0', 'ENTER'];
    return `
      <div class="keypad-grid">
        ${keys
          .map((k) => {
            const isFn = k === 'DEL' || k === 'ENTER';
            return `<button class="key-btn ${isFn ? 'key-fn' : ''} interactive" data-key="${k}" data-pad="${prefix}">${k}</button>`;
          })
          .join('')}
      </div>
    `;
  }

  private isAnyPlayableWorldActive(): boolean {
    return (
      this.activePlayableHarbour ||
      this.activePlayableCarnival ||
      this.activePlayableNeonCity ||
      this.activePlayableMysteryForest ||
      this.activePlayableIceLand ||
      this.activePlayableUnderwaterWorld ||
      this.activePlayableGalaxyZone ||
      this.activePlayableMansion ||
      this.activePlayableCampus !== null ||
      this.activePlayableFinalRealm !== null ||
      this.activePlayableBirthdayIsland
    );
  }

  private canShowLobbyBirthdayRail(): boolean {
    return (
      this.screen === 'lobby' &&
      this.activeModal === 'none' &&
      !this.isAnyPlayableWorldActive() &&
      !this.hairStudioActive &&
      !this.accessoryStudioActive &&
      !this.beautyStudioActive
    );
  }

  private clearLobbyBirthdayRail(): void {
    clearHudSlot('hud-slot-birthday-celebration');
    clearHudSlot('hud-slot-birthday-surprise');
  }

  render(): void {
    if (this.screen === 'login') {
      this.clearLobbyBirthdayRail();
      this.renderLoginScreen();
    } else if (this.screen === 'lobby') {
      this.renderLobbyScreen();
    }
  }

  private triggerShake(selector: string): void {
    const el = this.root.querySelector(selector);
    if (!el) return;
    el.classList.remove('shake');
    void (el as HTMLElement).offsetWidth;
    el.classList.add('shake');
  }

  handleResize(): void {
    if (this.screen === 'login') {
      const rect = computeCoverImageRect(window.innerWidth, window.innerHeight);
      const loginEl = this.root.querySelector('#login-screen');
      const wasPortrait = loginEl?.classList.contains('lockscreen-portrait') ?? false;
      if (wasPortrait !== rect.isPortrait) {
        this.render();
      } else {
        this.syncLoginOverlayLayout();
      }
    }
  }

  private syncLoginOverlayLayout(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = computeCoverImageRect(vw, vh);
    const loginEl = this.root.querySelector<HTMLElement>('#login-screen');
    if (loginEl) {
      loginEl.classList.toggle('lockscreen-portrait', rect.isPortrait);
      loginEl.classList.toggle('lockscreen-aligned', !rect.isPortrait);
    }
  }

  private renderLoginScreen(): void {
    const rect = computeCoverImageRect(window.innerWidth, window.innerHeight);
    const isPortrait = rect.isPortrait;

    const devModalHtml = this.devModalOpen
      ? `
      <div class="modal-backdrop interactive" id="dev-auth-backdrop">
        <div class="login-card interactive" id="dev-login-card" style="border-color: rgba(242, 196, 100, 0.55); background: linear-gradient(165deg, rgba(22, 20, 42, 0.95), rgba(12, 12, 26, 0.98));">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="dev-badge">DEVELOPER ACCESS — ASWIN</span>
            <button class="close-btn interactive" id="close-dev-auth" aria-label="Close">✕</button>
          </div>
          <div class="login-card-head" style="margin-top:4px;">
            <h2 class="login-card-title" style="font-size:20px;">Developer Authentication</h2>
            <p class="login-card-sub">Enter your 5-digit developer access code</p>
          </div>
          ${this.renderPinIndicator(this.devPin, this.showDevPin, 'toggle-dev-pin')}
          ${this.renderKeypad('dev')}
          <div class="auth-error" id="dev-auth-error">${this.devError}</div>
          <div style="display:flex;gap:8px;">
            <button class="action-btn interactive" id="dev-clear-btn" style="flex:0 0 auto;">CLR</button>
            <button class="login-submit-btn interactive" id="dev-login-submit" style="flex:1;background:linear-gradient(90deg,#c99638,#f4d078);">DEVELOPER LOGIN</button>
          </div>
        </div>
      </div>`
      : '';

    this.root.innerHTML = `
      <div id="login-screen" class="${isPortrait ? 'lockscreen-portrait' : 'lockscreen-aligned'}">
        <header class="login-header">
          <div class="logo-block">
            ${CROWN_SVG}
            <h1 class="logo-title">SISHNA-WORLD</h1>
            <p class="logo-tagline">A World of Endless Little Adventures</p>
          </div>
          <button class="dev-access-btn interactive" id="open-dev-access" title="Developer Access" aria-label="Developer Access">
            <div class="dev-crown-circle">${SMALL_CROWN_SVG}</div>
            <span class="dev-access-label">Developer<br/>Access</span>
          </button>
        </header>

        <div class="login-body">
          <section class="login-card interactive" id="player-login-card" aria-label="Player Login">
            <div class="login-card-head">
              <h2 class="login-card-title">Welcome Back!</h2>
              <p class="login-card-sub">Step into your Sishna-World</p>
            </div>
            ${this.renderPinIndicator(this.playerPin, this.showPlayerPin, 'toggle-player-pin')}
            ${this.renderKeypad('player')}
            ${this.playerError ? `<div class="auth-error" id="player-auth-error">${this.playerError}</div>` : '<div class="auth-error" id="player-auth-error" style="display:none;"></div>'}
            <button class="login-submit-btn interactive" id="player-login-submit">LOGIN</button>
          </section>
        </div>
      </div>
      ${devModalHtml}
    `;

    this.syncLoginOverlayLayout();

    // Bind events
    this.root.querySelector('#open-dev-access')?.addEventListener('click', () => {
      this.audio.playClick();
      this.devModalOpen = true;
      this.devPin = '';
      this.devError = '';
      this.render();
    });

    this.root.querySelector('#toggle-player-pin')?.addEventListener('click', () => {
      this.audio.playClick();
      this.showPlayerPin = !this.showPlayerPin;
      this.render();
    });

    this.root.querySelector('#player-login-submit')?.addEventListener('click', () => {
      if (!this.submitAuth('player')) {
        this.triggerShake('#player-login-card');
      }
    });

    this.root.querySelector('#close-dev-auth')?.addEventListener('click', () => {
      this.audio.playClick();
      this.devModalOpen = false;
      this.render();
    });
    this.root.querySelector('#dev-auth-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.audio.playClick();
        this.devModalOpen = false;
        this.render();
      }
    });
    this.root.querySelector('#toggle-dev-pin')?.addEventListener('click', () => {
      this.audio.playClick();
      this.showDevPin = !this.showDevPin;
      this.render();
    });
    this.root.querySelector('#dev-clear-btn')?.addEventListener('click', () => this.clearDigits('dev'));
    this.root.querySelector('#dev-login-submit')?.addEventListener('click', () => {
      if (!this.submitAuth('dev')) {
        this.triggerShake('#dev-login-card');
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>('.key-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key!;
        const pad = btn.dataset.pad as 'player' | 'dev';
        if (key === 'DEL') this.deleteDigit(pad);
        else if (key === 'ENTER') {
          if (!this.submitAuth(pad)) {
            this.triggerShake(pad === 'player' ? '#player-login-card' : '#dev-login-card');
          }
        } else this.pushDigit(pad, key);
      });
    });
  }

  private renderLobbyScreen(): void {
    const save = this.cb.getSaveState();
    const xpPct = Math.min(100, Math.round((save.profile.xp / save.profile.xpToNext) * 100));
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    const isDeveloper = this.role === 'developer';
    const bypassActive = this.isBypassActive();

    // Ensure lobby-only Birthday Celebration & Birthday Surprise Island buttons
    // are cleared before any modal, explore map, or 3D world HUD early-returns.
    if (!this.canShowLobbyBirthdayRail()) {
      this.clearLobbyBirthdayRail();
    }

    if (this.activeModal === 'profile') {
      const scrollSnapshots = new Map<string, number>();
      this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
        const key = el.dataset.scrollKey;
        if (key) scrollSnapshots.set(key, el.scrollTop);
      });

      this.root.innerHTML = buildProfileScreenHtml({
        save,
        activeTab: this.profileTab,
        editingBio: this.profileEditingBio,
        bioDraft: this.profileBioDraft,
        dragCueFaded: this.dragCueFaded,
        isCoarsePointer: isCoarse,
        activeCamView: this.profileCamView,
      });

      if (scrollSnapshots.size > 0) {
        this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
          const key = el.dataset.scrollKey;
          if (key && scrollSnapshots.has(key)) {
            el.scrollTop = scrollSnapshots.get(key)!;
          }
        });
      }

      bindProfileScreenEvents(this.root, {
        onBackToLobby: () => {
          this.audio.playClick();
          this.setActiveModal('none');
        },
        onSelectTab: (tab) => {
          this.audio.playClick();
          if (this.profileTab !== tab) {
            this.profileTab = tab;
            this.profileEditingBio = false;
            this.render();
          }
        },
        onStartEditBio: () => {
          this.audio.playClick();
          this.profileBioDraft = save.profile.bio ?? '';
          this.profileEditingBio = true;
          this.render();
        },
        onCancelEditBio: () => {
          this.audio.playClick();
          this.profileEditingBio = false;
          this.render();
        },
        onSaveBio: (bio) => {
          this.audio.playSuccess();
          this.profileEditingBio = false;
          this.cb.onProfileBioChange(bio);
          this.showToast('Profile introduction saved');
          this.render();
        },
        onOpenWardrobe: () => {
          this.audio.playClick();
          this.setActiveModal('wardrobe');
        },
        onUpdatePrefs: (patch) => {
          this.audio.playClick();
          const currentPrefs: ProfileDisplayPrefs = {
            ...DEFAULT_PROFILE_PREFS,
            ...(save.profilePrefs ?? {}),
          };
          const nextPrefs: ProfileDisplayPrefs = { ...currentPrefs, ...patch };
          this.cb.onProfilePrefsChange(nextPrefs);
          this.showToast('Profile preference saved');
          this.render();
        },
        onResetPrefs: () => {
          this.audio.playClick();
          const resetPrefs: ProfileDisplayPrefs = { ...DEFAULT_PROFILE_PREFS };
          this.profileCamView = resetPrefs.cameraFraming;
          this.cb.onProfilePrefsChange(resetPrefs);
          this.cb.onProfileCameraView(resetPrefs.cameraFraming);
          this.showToast('Profile preferences reset');
          this.render();
        },
        onCameraView: (view) => {
          this.audio.playClick();
          this.profileCamView = view;
          this.cb.onProfileCameraView(view);
          this.render();
        },
      });
      return;
    }

    if (
      this.activeModal === 'wardrobe' &&
      !this.hairStudioActive &&
      !this.accessoryStudioActive &&
      !this.beautyStudioActive
    ) {
      this.beginWardrobeDraft();
      const draft = this.wardrobeDraft!;
      const savedW = save.wardrobe;
      this.wardrobeDirty = this.isWardrobeDraftDirty(draft, savedW);

      const scrollSnapshots = new Map<string, { top: number; left: number }>();
      this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
        const key = el.dataset.scrollKey;
        if (key) scrollSnapshots.set(key, { top: el.scrollTop, left: el.scrollLeft });
      });

      this.root.innerHTML = buildWardrobeScreenHtml({
        save,
        draft,
        saved: savedW,
        mainCategory: this.wdMainCat,
        subCategory: this.wdSubCat,
        searchQuery: this.wdSearch,
        focusedItemId: this.wdFocusedItemId,
        tempBottomActive: this.wdTempBottomActive,
        isDirty: this.wardrobeDirty,
        showExitConfirm: this.wdExitConfirmOpen,
        showWearingBox: this.wdWearingBoxOpen,
        keepSuccessFlash: this.wdKeepFlash,
        camPreset: this.wdCamPreset,
        dragCueFaded: this.dragCueFaded,
        isCoarsePointer: isCoarse,
        devBypass: bypassActive,
        makeupComparingOriginal: this.wdMakeupComparing,
        makeupExpression: this.wdMakeupExpression,
        makeupLookNameInput: this.wdMakeupLookNameInput,
      });

      if (scrollSnapshots.size > 0) {
        this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
          const key = el.dataset.scrollKey;
          if (!key) return;
          const snap = scrollSnapshots.get(key);
          if (snap) {
            el.scrollTop = snap.top;
            el.scrollLeft = snap.left;
          }
        });
      }

      const commitKeep = (closeAfter: boolean) => {
        if (!this.wardrobeDraft) return;
        const currentSaved = this.cb.getSaveState().wardrobe;
        const toSave = this.cloneWardrobe(this.wardrobeDraft);
        // Never save a temporary preview bottom permanently!
        if (this.wdTempBottomActive) {
          toSave.bottom = currentSaved.bottom;
        }
        this.wdTempBottomActive = false;
        this.wdExitConfirmOpen = false;
        this.wdWearingBoxOpen = false;
        this.wdMakeupComparing = false;
        this.audio.playSuccess();
        this.cb.onWardrobeChange(toSave);
        this.wardrobeDraft = this.cloneWardrobe(toSave);
        this.wardrobeDirty = false;

        if (closeAfter) {
          this.wardrobeDraft = null;
          this.wdMakeupExpression = 'neutral';
          this.cb.onExpressionChange('neutral');
          this.setActiveModal('none');
          this.showToast('Appearance saved to Sishna!');
          return;
        }

        this.wdKeepFlash = true;
        if (this.wdKeepFlashTimer !== null) window.clearTimeout(this.wdKeepFlashTimer);
        this.wdKeepFlashTimer = window.setTimeout(() => {
          this.wdKeepFlash = false;
          if (this.activeModal === 'wardrobe') this.render();
        }, 2200);
        this.showToast('Appearance saved to Sishna!');
        this.render();
      };

      bindWardrobeScreenEvents(this.root, {
        onSelectMainCategory: (cat) => {
          this.audio.playClick();
          if (this.wdMainCat !== cat) {
            this.wdMainCat = cat;
            const subs = getSubcategoriesForMain(cat);
            this.wdSubCat = subs[0]?.id ?? 'all';
            this.wdSearch = '';
            if (cat !== 'makeup' && this.wdMakeupComparing) {
              this.wdMakeupComparing = false;
              if (this.wardrobeDraft) this.cb.onBeautyPreview(hydrateBeautyState(this.wardrobeDraft.beauty));
            }
            const nextCam =
              cat === 'footwear'
                ? 'wd_feet'
                : cat === 'hair'
                  ? 'wd_hair'
                  : cat === 'makeup'
                    ? 'wd_face'
                    : 'wd_front';
            if (this.wdCamPreset !== nextCam) {
              this.wdCamPreset = nextCam;
              this.cb.onHairStudioCamera(nextCam);
            }
            this.render();
          }
        },
        onSelectSubCategory: (sub) => {
          this.audio.playClick();
          if (this.wdSubCat !== sub) {
            this.wdSubCat = sub;
            this.render();
          }
        },
        onSearchChange: (q) => {
          this.wdSearch = q;
          this.render();
        },
        onSelectItem: (item: UnifiedWardrobeItem) => {
          const locked = Boolean(item.unlockLevel && save.profile.level < item.unlockLevel && !bypassActive);
          if (locked) {
            this.audio.playError();
            this.showToast(`Unlocks at Level ${item.unlockLevel}`);
            return;
          }
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          const d = this.wardrobeDraft!;
          this.wdFocusedItemId = item.id;

          if (item.kind === 'outfit') {
            this.audio.playChime();
            d.top = item.id;
            this.wdTempBottomActive = false;
          } else if (item.kind === 'top') {
            this.audio.playChime();
            const hadCompleteOutfit = isCompleteOutfitId(d.top);
            const hasValidBottom = ALL_SEPARATE_BOTTOM_IDS.has(d.bottom) || d.bottom === INNERWEAR_DEFAULT_ID;
            d.top = item.id;
            // Temporary-bottom system: if switching from a full outfit to a top, preview with jeans (unless already on modest innerwear)
            if (hadCompleteOutfit || !hasValidBottom || this.wdTempBottomActive) {
              d.bottom = TEMP_PREVIEW_BOTTOM_ID;
              this.wdTempBottomActive = true;
            }
          } else if (item.kind === 'bottom') {
            this.audio.playChime();
            // Replace any temporary bottom with Sishna's chosen bottom
            this.wdTempBottomActive = false;
            if (isCompleteOutfitId(d.top)) {
              const savedTop = this.cb.getSaveState().wardrobe.top;
              if (item.subCategory === 'kerala_pavadas') {
                d.top = 'blouse_23_01_kerala_classic';
              } else if (isSeparateTopId(savedTop)) {
                d.top = savedTop;
              } else {
                d.top = 'casual_01_fitted_tshirt';
              }
            }
            d.bottom = item.id;
          } else if (item.kind === 'hairstyle') {
            this.audio.playChime();
            const entry = HAIRSTYLE_BY_ID.get(item.id);
            d.hair = item.id;
            if (entry) {
              if (entry.defaultAccessories.length > 0) {
                d.hairAccessories = [...entry.defaultAccessories];
              } else {
                d.hairAccessories = (d.hairAccessories ?? []).filter((a) =>
                  entry.compatibleAccessories.includes(a)
                );
              }
            }
          } else if (item.kind === 'hair_color') {
            this.audio.playClick();
            d.hairColor = item.hairColorId ?? 'natural_black';
          } else if (item.kind === 'jewellery_hair') {
            this.audio.playChime();
            const cur = d.hairAccessories ?? [];
            if (cur.includes(item.id)) {
              d.hairAccessories = cur.filter((id) => id !== item.id);
            } else {
              d.hairAccessories = [...cur, item.id];
            }
          } else if (item.kind === 'jewellery_body' || item.kind === 'other_acc') {
            this.audio.playChime();
            const cur = d.accessories ?? [];
            if (cur.includes(item.id)) {
              // Toggle off individually
              d.accessories = cur.filter((id) => id !== item.id);
            } else {
              // Replace only within exclusive single-slot categories; allow simultaneous layering across all other slots!
              const exclusiveSlots = new Set(['necklace', 'earrings', 'waist', 'armlet', 'hat', 'backpack', 'handbag', 'scarf']);
              let next = [...cur];
              if (item.jewellerySlot && exclusiveSlots.has(item.jewellerySlot)) {
                next = next.filter((existingId) => {
                  const existingMeta = UNIFIED_WARDROBE_BY_ID.get(existingId);
                  return existingMeta?.jewellerySlot !== item.jewellerySlot;
                });
              }
              next.push(item.id);
              d.accessories = next;
            }
          } else if (item.kind === 'footwear') {
            this.audio.playChime();
            d.footwear = item.id;
          }

          this.wardrobeDirty = this.isWardrobeDraftDirty(d, this.cb.getSaveState().wardrobe);
          this.cb.onWardrobePreview(d);
          this.render();
        },
        onSelectHairColor: (colorId) => {
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          this.audio.playClick();
          this.wardrobeDraft!.hairColor = colorId;
          this.wardrobeDirty = this.isWardrobeDraftDirty(this.wardrobeDraft!, this.cb.getSaveState().wardrobe);
          this.cb.onWardrobePreview(this.wardrobeDraft!);
          this.render();
        },
        onRemoveAccessory: (id, kind) => {
          if (!this.wardrobeDraft) return;
          this.audio.playClick();
          if (kind === 'jewellery_hair') {
            this.wardrobeDraft.hairAccessories = (this.wardrobeDraft.hairAccessories ?? []).filter((x) => x !== id);
          } else {
            this.wardrobeDraft.accessories = (this.wardrobeDraft.accessories ?? []).filter((x) => x !== id);
          }
          this.wardrobeDirty = this.isWardrobeDraftDirty(this.wardrobeDraft, this.cb.getSaveState().wardrobe);
          this.cb.onWardrobePreview(this.wardrobeDraft);
          this.showToast(`Removed ${getWardrobeItemLabel(id)}`);
          this.render();
        },
        onRemoveSlot: (slot: WearingRemoveSlot) => {
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          const d = this.wardrobeDraft!;
          this.audio.playClick();
          if (slot === 'outfit' || slot === 'all_clothes') {
            d.top = INNERWEAR_DEFAULT_ID;
            d.bottom = INNERWEAR_DEFAULT_ID;
            this.wdTempBottomActive = false;
            this.showToast('Outer clothes removed — Default Modest Innerwear equipped');
          } else if (slot === 'top') {
            d.top = INNERWEAR_DEFAULT_ID;
            this.showToast('Top removed — Default Innerwear Camisole equipped');
          } else if (slot === 'bottom') {
            d.bottom = INNERWEAR_DEFAULT_ID;
            this.wdTempBottomActive = false;
            this.showToast('Bottom removed — Default Innerwear Shorts equipped');
          } else if (slot === 'footwear') {
            d.footwear = 'barefoot';
            this.showToast('Footwear removed — Barefoot');
          } else if (slot === 'hair') {
            d.hair = 'hair_01_long_straight_center';
            d.hairColor = 'natural_black';
            this.showToast('Hair reset to Default Long Black');
          } else if (slot === 'makeup') {
            d.beauty = cloneBeautyState(DEFAULT_BEAUTY_STATE);
            d.lipTint = 'natural_rose';
            this.wdMakeupComparing = false;
            this.showToast('Makeup removed — Natural Sishna Look');
          }
          this.wardrobeDirty = this.isWardrobeDraftDirty(d, this.cb.getSaveState().wardrobe);
          this.cb.onWardrobePreview(d);
          this.render();
        },
        onEquipDefaultOutfit: () => {
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          const d = this.wardrobeDraft!;
          this.audio.playChime();
          d.top = DEFAULT_LOBBY_RESET_PARTS.top;
          d.bottom = DEFAULT_LOBBY_RESET_PARTS.bottom;
          d.footwear = DEFAULT_LOBBY_RESET_PARTS.footwear;
          this.wdTempBottomActive = false;
          this.wdFocusedItemId = DEFAULT_LOBBY_RESET_PARTS.top;
          this.wardrobeDirty = this.isWardrobeDraftDirty(d, this.cb.getSaveState().wardrobe);
          this.cb.onWardrobePreview(d);
          this.showToast('Default Lobby Outfit equipped — tap KEEP to save!');
          this.render();
        },
        onToggleWearingBox: (open: boolean) => {
          this.audio.playClick();
          this.wdWearingBoxOpen = open;
          this.render();
        },
        onKeep: () => {
          commitKeep(false);
        },
        onUndo: () => {
          this.audio.playClick();
          const currentSaved = this.cb.getSaveState().wardrobe;
          this.wardrobeDraft = this.cloneWardrobe(currentSaved);
          this.wardrobeDirty = false;
          this.wdTempBottomActive = false;
          this.wdMakeupComparing = false;
          this.wdFocusedItemId = currentSaved.top;
          this.cb.onWardrobePreview(currentSaved);
          this.showToast('Reverted to saved appearance');
          this.render();
        },
        onRequestExit: () => {
          this.audio.playClick();
          if (this.wardrobeDirty) {
            this.wdExitConfirmOpen = true;
            this.render();
          } else {
            this.setActiveModal('none');
          }
        },
        onExitKeep: () => {
          commitKeep(true);
        },
        onExitDiscard: () => {
          this.audio.playClick();
          this.wdExitConfirmOpen = false;
          this.revertWardrobeDraft(false);
          this.setActiveModal('none');
        },
        onExitCancel: () => {
          this.audio.playClick();
          this.wdExitConfirmOpen = false;
          this.render();
        },
        onCameraAction: (action) => {
          this.audio.playClick();
          if (['wd_front', 'wd_34', 'wd_side', 'wd_back', 'wd_feet', 'wd_hair', 'wd_face'].includes(action)) {
            this.wdCamPreset = action;
            this.render();
          }
          this.cb.onHairStudioCamera(action);
        },
        onGoToBottoms: () => {
          this.audio.playClick();
          this.wdMainCat = 'bottoms';
          const subs = getSubcategoriesForMain('bottoms');
          this.wdSubCat = subs[0]?.id ?? 'all';
          this.wdSearch = '';
          this.render();
        },
        onPatchBeauty: (patch, rerender = true) => {
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          const d = this.wardrobeDraft!;
          this.wdMakeupComparing = false;
          d.beauty = { ...hydrateBeautyState(d.beauty), ...patch };
          this.wardrobeDirty = this.isWardrobeDraftDirty(d, this.cb.getSaveState().wardrobe);
          this.cb.onBeautyPreview(d.beauty);
          if (rerender) {
            this.audio.playClick();
            this.render();
          } else {
            // Keep KEEP button dirty glow in sync during 60fps slider drag without full DOM teardown
            const keepBtn = this.root.querySelector('#wd-keep-btn');
            if (keepBtn) keepBtn.classList.toggle('is-dirty', this.wardrobeDirty);
          }
        },
        onResetBeautyCategory: () => {
          if (!this.wardrobeDraft) return;
          this.audio.playClick();
          this.wdMakeupComparing = false;
          const patch = resetBeautyCategoryPatch(this.wdSubCat as BeautyCategory);
          this.wardrobeDraft.beauty = { ...hydrateBeautyState(this.wardrobeDraft.beauty), ...patch };
          this.wardrobeDirty = this.isWardrobeDraftDirty(this.wardrobeDraft, this.cb.getSaveState().wardrobe);
          this.cb.onBeautyPreview(this.wardrobeDraft.beauty);
          this.showToast('Reset current makeup category');
          this.render();
        },
        onResetBeautyAll: () => {
          if (!this.wardrobeDraft) return;
          this.audio.playClick();
          this.wdMakeupComparing = false;
          this.wardrobeDraft.beauty = cloneBeautyState(DEFAULT_BEAUTY_STATE);
          this.wardrobeDirty = this.isWardrobeDraftDirty(this.wardrobeDraft, this.cb.getSaveState().wardrobe);
          this.cb.onBeautyPreview(this.wardrobeDraft.beauty);
          this.showToast('Restored Original Natural Sishna');
          this.render();
        },
        onToggleBeautyCompare: () => {
          if (!this.wardrobeDraft) return;
          this.audio.playClick();
          this.wdMakeupComparing = !this.wdMakeupComparing;
          this.cb.onBeautyPreview(
            this.wdMakeupComparing ? DEFAULT_BEAUTY_STATE : hydrateBeautyState(this.wardrobeDraft.beauty)
          );
          this.render();
        },
        onSetExpression: (expr) => {
          this.audio.playClick();
          this.wdMakeupExpression = expr;
          this.cb.onExpressionChange(expr);
          this.render();
        },
        onSaveBeautyLook: (name) => {
          if (!this.wardrobeDraft) return;
          this.audio.playSuccess();
          const curLooks = save.savedBeautyLooks ?? [];
          const newLook: SavedBeautyLook = {
            id: `look_${Date.now()}`,
            name: name.slice(0, 26),
            createdAt: Date.now(),
            state: cloneBeautyState(hydrateBeautyState(this.wardrobeDraft.beauty)),
          };
          this.cb.onSaveBeautyLooks([newLook, ...curLooks].slice(0, 12));
          this.wdMakeupLookNameInput = '';
          this.showToast(`Saved Beauty Look: ${newLook.name}`);
          this.render();
        },
        onLoadBeautyLook: (lookId) => {
          if (!this.wardrobeDraft) this.beginWardrobeDraft();
          const lk = (save.savedBeautyLooks ?? []).find((x) => x.id === lookId);
          if (!lk) return;
          this.audio.playChime();
          this.wdMakeupComparing = false;
          this.wardrobeDraft!.beauty = cloneBeautyState(lk.state);
          this.wardrobeDirty = this.isWardrobeDraftDirty(this.wardrobeDraft!, this.cb.getSaveState().wardrobe);
          this.cb.onBeautyPreview(this.wardrobeDraft!.beauty);
          this.showToast(`Loaded Look: ${lk.name}`);
          this.render();
        },
        onDeleteBeautyLook: (lookId) => {
          this.audio.playClick();
          const nextLooks = (save.savedBeautyLooks ?? []).filter((x) => x.id !== lookId);
          this.cb.onSaveBeautyLooks(nextLooks);
          this.render();
        },
        onUpdateLookName: (val) => {
          this.wdMakeupLookNameInput = val;
        },
      });
      return;
    }

    if (this.activeModal === 'explore') {
      if (this.activePlayableGalaxyZone) {
        const gState = this.cb.getGalaxyZoneHUDState?.();
        if (gState) {
          this.lastGalaxyModal = gState.activeModal;
          this.lastGalaxyMode = gState.mode;
          this.lastGalaxySelectedDestId = gState.selectedSpacecraftDestId;
          this.lastGalaxySelectedSubAreaId = gState.selectedLocalSubAreaId;
          this.root.innerHTML = buildGalaxyZoneHUDHtml(gState);
          bindGalaxyZoneHUDEvents(this.root, {
            onReturnToUniverseMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableGalaxyZoneToMap();
            },
            onOpenSpacecraftConsole: () => {
              this.audio.playClick();
              this.cb.onGalaxyOpenSpacecraftConsole?.();
            },
            onSelectSpacecraftDest: (destId) => {
              this.audio.playClick();
              this.cb.onGalaxySelectSpacecraftDest?.(destId);
            },
            onStartSpacecraftTravel: (destId) => {
              this.audio.playWhoosh();
              this.cb.onGalaxyStartSpacecraftTravel?.(destId);
            },
            onReturnToGalaxyZone: () => {
              this.audio.playWhoosh();
              this.cb.onGalaxyReturnToGalaxyZone?.();
            },
            onSkipTravel: () => {
              this.audio.playClick();
              this.cb.onGalaxySkipTravel?.();
            },
            onOpenLocalWorldMap: () => {
              this.audio.playClick();
              this.cb.onGalaxyOpenLocalWorldMap?.();
            },
            onSelectLocalSubArea: (subAreaId) => {
              this.audio.playClick();
              this.cb.onGalaxySelectLocalSubArea?.(subAreaId);
            },
            onTravelToLocalSubArea: (subAreaId) => {
              this.audio.playChime();
              this.cb.onGalaxyTravelToLocalSubArea?.(subAreaId);
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onGalaxyCloseModal?.();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onGalaxyInteract?.();
            },
            onExitVista: () => {
              this.audio.playClick();
              this.cb.onGalaxyExitVista?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onGalaxyToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onGalaxyAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onGalaxyAerialReset?.();
            },
            onAerialFocusDest: (id) => {
              this.audio.playClick();
              this.cb.onGalaxyAerialFocusDest?.(id);
            },
          });
          return;
        }
      }

      if (this.activePlayableUnderwaterWorld) {
        const uState = this.cb.getUnderwaterWorldHUDState?.();
        if (uState) {
          this.lastUnderwaterModal = uState.activeModal;
          this.root.innerHTML = buildUnderwaterWorldHUDHtml(uState);
          bindUnderwaterWorldHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableUnderwaterWorldToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onUnderwaterWorldInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldCloseModal?.();
            },
            onExitVista: () => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldExitVista?.();
            },
            onDisembarkSubmarine: () => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldDisembarkSubmarine?.();
            },
            onSubmarineAutopilot: (destId) => {
              this.audio.playChime();
              this.cb.onUnderwaterWorldSubmarineAutopilot?.(destId);
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onUnderwaterWorldAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onUnderwaterWorldAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onUnderwaterWorldAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableMansion) {
        const mState = this.cb.getMansionHUDState?.();
        if (mState) {
          this.lastMansionModal = mState.activeModal;
          this.lastMansionInteriorRoomId = mState.activeInteriorRoomId;
          this.root.innerHTML = buildMansionHUDHtml(mState);
          bindMansionHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableMansionToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onMansionInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onMansionCloseModal?.();
            },
            onSelectInteriorRoom: (roomId) => {
              this.audio.playClick();
              this.cb.onMansionSelectInteriorRoom?.(roomId);
            },
            onOpenWardrobe: () => {
              this.audio.playChime();
              this.activePlayableMansion = false;
              this.cb.onMansionOpenWardrobe?.();
            },
            onDisembarkYacht: () => {
              this.audio.playWhoosh();
              this.cb.onMansionDisembarkYacht?.();
            },
            onReturnYachtToDock: () => {
              this.audio.playWhoosh();
              this.cb.onMansionReturnYachtToDock?.();
            },
            onSetLightingMood: (mood) => {
              this.audio.playClick();
              this.cb.onMansionSetLightingMood?.(mood);
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onMansionToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onMansionAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onMansionAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onMansionAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onMansionAerialWalkToDest?.(destId);
            },
            onSelectFamilyTopic: (topicIndex) => {
              this.audio.playClick();
              this.cb.onMansionSelectFamilyTopic?.(topicIndex);
            },
            onCloseFamilyDialogue: () => {
              this.audio.playClick();
              this.cb.onMansionCloseFamilyDialogue?.();
            },
            onOpenCompanionPhone: () => {
              this.audio.playClick();
              this.openCompanionPhone();
            },
          });
          return;
        }
      }

      if (this.activePlayableCampus) {
        const cState = this.cb.getCampusHUDState?.();
        if (cState) {
          this.lastCampusModal = cState.activeModal;
          this.lastCampusDirectoryZoneId = cState.selectedDirectoryZoneId;
          this.root.innerHTML = buildCampusHUDHtml(cState);
          bindCampusHUDEvents(this.root, {
            onReturnToSurpriseMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableCampusToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onCampusInteract?.();
            },
            onToggleCompanion: () => {
              this.audio.playChime();
              this.cb.onCampusToggleCompanion?.();
            },
            onCompanionCommand: (cmd) => {
              this.audio.playChime();
              this.cb.onCampusCompanionCommand?.(cmd);
            },
            onCompanionDialogueTopic: (idx) => {
              this.audio.playClick();
              this.cb.onCampusCompanionDialogueTopic?.(idx);
            },
            onCompanionDialogueClose: () => {
              this.audio.playClick();
              this.cb.onCampusCompanionDialogueClose?.();
            },
            onEceDialogueTopic: (idx) => {
              this.audio.playClick();
              this.cb.onCampusEceDialogueTopic?.(idx);
            },
            onEceDialogueClose: () => {
              this.audio.playClick();
              this.cb.onCampusEceDialogueClose?.();
            },
            onFacultyDialogueTopic: (idx) => {
              this.audio.playClick();
              this.cb.onCampusFacultyDialogueTopic?.(idx);
            },
            onFacultyDialogueClose: () => {
              this.audio.playClick();
              this.cb.onCampusFacultyDialogueClose?.();
            },
            onToggleNpcLabels: () => {
              this.audio.playClick();
              this.cb.onCampusToggleNpcLabels?.();
            },
            onOpenDirectory: () => {
              this.audio.playClick();
              this.cb.onCampusOpenDirectory?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onCampusCloseModal?.();
            },
            onSelectDirectoryZone: (zoneId) => {
              this.audio.playClick();
              this.cb.onCampusSelectDirectoryZone?.(zoneId);
            },
            onWalkToZone: (zoneId) => {
              this.audio.playChime();
              this.cb.onCampusWalkToZone?.(zoneId);
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onCampusToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onCampusAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onCampusAerialReset?.();
            },
            onAerialFocusDest: (zoneId) => {
              this.audio.playClick();
              this.cb.onCampusAerialFocusDest?.(zoneId);
            },
            onAerialWalkToDest: (zoneId) => {
              this.audio.playChime();
              this.cb.onCampusAerialWalkToDest?.(zoneId);
            },
          });
          return;
        }
      }

      if (this.activePlayableFinalRealm) {
        const rState = this.cb.getFinalRealmHUDState?.();
        if (rState) {
          this.lastFinalRealmModal = rState.activeModal;
          this.root.innerHTML = buildFinalRealmHUDHtml(rState);
          bindFinalRealmHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableFinalRealmToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onFinalRealmInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onFinalRealmCloseModal?.();
            },
            onOrderDish: (dishName) => {
              this.audio.playChime();
              this.cb.onFinalRealmOrderDish?.(dishName);
            },
            onInspectMarketItem: (itemName) => {
              this.audio.playChime();
              this.cb.onFinalRealmInspectMarketItem?.(itemName);
            },
            onExitSpecialActivity: () => {
              this.audio.playClick();
              this.cb.onFinalRealmExitSpecialActivity?.();
            },
            onToggleCompanion: () => {
              this.audio.playChime();
              this.cb.onFinalRealmToggleCompanion?.();
            },
            onCompanionCommand: (cmd) => {
              this.audio.playChime();
              this.cb.onFinalRealmCompanionCommand?.(cmd);
            },
            onCompanionDialogueTopic: (idx) => {
              this.audio.playClick();
              this.cb.onFinalRealmCompanionDialogueTopic?.(idx);
            },
            onCompanionDialogueClose: () => {
              this.audio.playClick();
              this.cb.onFinalRealmCompanionDialogueClose?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onFinalRealmToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onFinalRealmAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onFinalRealmAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onFinalRealmAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onFinalRealmAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableIceLand) {
        const iState = this.cb.getIceLandHUDState?.();
        if (iState) {
          this.lastIceLandModal = iState.activeModal;
          this.root.innerHTML = buildIceLandHUDHtml(iState);
          bindIceLandHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableIceLandToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onIceLandInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onIceLandCloseModal?.();
            },
            onExitVista: () => {
              this.audio.playClick();
              this.cb.onIceLandExitVista?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onIceLandToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onIceLandAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onIceLandAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onIceLandAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onIceLandAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableMysteryForest) {
        const fState = this.cb.getMysteryForestHUDState?.();
        if (fState) {
          this.lastMysteryForestModal = fState.activeModal;
          this.root.innerHTML = buildMysteryForestHUDHtml(fState);
          bindMysteryForestHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableMysteryForestToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onMysteryForestInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onMysteryForestCloseModal?.();
            },
            onExitVista: () => {
              this.audio.playClick();
              this.cb.onMysteryForestExitVista?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onMysteryForestToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onMysteryForestAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onMysteryForestAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onMysteryForestAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onMysteryForestAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableNeonCity) {
        const nState = this.cb.getNeonCityHUDState?.();
        if (nState) {
          this.lastNeonCityModal = nState.activeModal;
          this.root.innerHTML = buildNeonCityHUDHtml(nState);
          bindNeonCityHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableNeonCityToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onNeonCityInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onNeonCityCloseModal?.();
            },
            onBuyShopItem: (itemName) => {
              this.audio.playSuccess();
              this.cb.onNeonCityBuyShopItem?.(itemName);
              this.render();
            },
            onOrderRefreshment: (itemName) => {
              this.audio.playSuccess();
              this.cb.onNeonCityOrderRefreshment?.(itemName);
              this.render();
            },
            onPlayArcade: (game) => {
              this.audio.playChime();
              this.cb.onNeonCityPlayArcade?.(game);
              this.render();
            },
            onRedeemArcadePrize: (prizeName, cost) => {
              this.audio.playSuccess();
              this.cb.onNeonCityRedeemArcadePrize?.(prizeName, cost);
              this.render();
            },
            onActivateMetroPass: () => {
              this.audio.playSuccess();
              this.cb.onNeonCityActivateMetroPass?.();
              this.render();
            },
            onExitVehicleOrView: () => {
              this.audio.playClick();
              this.cb.onNeonCityExitVehicleOrView?.();
            },
            onResetRaceCar: () => {
              this.audio.playClick();
              this.cb.onNeonCityResetRaceCar?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onNeonCityToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onNeonCityAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onNeonCityAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onNeonCityAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onNeonCityAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableCarnival) {
        const cState = this.cb.getCarnivalHUDState?.();
        if (cState) {
          this.lastCarnivalModal = cState.activeModal;
          this.root.innerHTML = buildCarnivalHUDHtml(cState);
          bindCarnivalHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableCarnivalToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onCarnivalInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onCarnivalCloseModal?.();
            },
            onCollectTicketPass: () => {
              this.audio.playSuccess();
              this.cb.onCarnivalCollectTicketPass?.();
              this.render();
            },
            onOrderTreat: (treatName) => {
              this.audio.playSuccess();
              this.cb.onCarnivalOrderTreat?.(treatName);
              this.render();
            },
            onPickSouvenir: (itemName) => {
              this.audio.playSuccess();
              this.cb.onCarnivalPickSouvenir?.(itemName);
              this.render();
            },
            onPlayGame: (game) => {
              this.audio.playChime();
              this.cb.onCarnivalPlayGame?.(game);
              this.render();
            },
            onRedeemPrize: (prizeName, cost) => {
              this.audio.playSuccess();
              this.cb.onCarnivalRedeemPrize?.(prizeName, cost);
              this.render();
            },
            onExitRideOrView: () => {
              this.audio.playClick();
              this.cb.onCarnivalExitRideOrView?.();
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onCarnivalToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onCarnivalAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onCarnivalAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onCarnivalAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onCarnivalAerialWalkToDest?.(destId);
            },
          });
          return;
        }
      }

      if (this.activePlayableHarbour) {
        const hState = this.cb.getHarbourHUDState?.();
        if (hState) {
          this.lastHarbourModal = hState.activeModal;
          this.root.innerHTML = buildHarbourHUDHtml(hState);
          bindHarbourHUDEvents(this.root, {
            onReturnToWorldMap: () => {
              this.audio.playWhoosh();
              this.exitPlayableHarbourToMap();
            },
            onTriggerInteract: () => {
              this.audio.playChime();
              this.cb.onHarbourInteract?.();
            },
            onCloseModal: () => {
              this.audio.playClick();
              this.cb.onHarbourCloseModal?.();
            },
            onIssueTicket: (dest) => {
              this.audio.playSuccess();
              this.cb.onHarbourIssueTicket?.(dest);
              this.render();
            },
            onTouchMove: (x, z, run) => {
              this.cb.onHarbourTouchMove?.(x, z, run);
            },
            onToggleCameraMode: () => {
              this.audio.playClick();
              this.cb.onHarbourToggleCameraMode?.();
            },
            onAerialZoom: (delta) => {
              this.cb.onHarbourAerialZoom?.(delta);
            },
            onAerialReset: () => {
              this.audio.playClick();
              this.cb.onHarbourAerialReset?.();
            },
            onAerialFocusDest: (destId) => {
              this.audio.playClick();
              this.cb.onHarbourAerialFocusDest?.(destId);
            },
            onAerialWalkToDest: (destId) => {
              this.audio.playChime();
              this.cb.onHarbourAerialWalkToDest?.(destId);
            },
            onHorseAction: (action, horseId) => {
              this.audio.playClick();
              this.cb.onHarbourHorseAction?.(action, horseId);
            },
            onSetHorseGait: (gait) => {
              this.audio.playClick();
              this.cb.onHarbourSetHorseGait?.(gait);
            },
            onDismountHorse: () => {
              this.audio.playClick();
              this.cb.onHarbourDismountHorse?.();
            },
            onExitBinoculars: () => {
              this.audio.playClick();
              this.cb.onHarbourExitBinoculars?.();
            },
            onOrderDish: (dishId) => {
              this.audio.playSuccess();
              this.cb.onHarbourOrderDish?.(dishId);
              this.render();
            },
            onOpenRestaurantMenu: () => {
              this.audio.playClick();
              this.cb.onHarbourOpenRestaurantMenu?.();
              this.render();
            },
          });
          return;
        }
      }

      const activeWmConfig = this.activeWorldMapId ? this.cb.getActiveWorldMapConfig() : null;
      if (this.activeWorldMapId && activeWmConfig) {
        const favs = save.favouriteWorlds ?? [];
        this.root.innerHTML = buildWorldMapScreenHtml({
          config: activeWmConfig,
          selectedSubId: this.worldMapSelectedSubId,
          hoveredSubId: this.worldMapHoveredSubId,
          enteredSubId: this.worldMapEnteredSubId,
          mansionInteriorRoomId: this.mansionInteriorRoomId,
          aswinSecondaryLocId: this.aswinSecondaryLocId,
          aswinEnteredSecondaryId: this.aswinEnteredSecondaryId,
          lemonTeaState: this.lemonTeaState,
          isFavourite: favs.includes(activeWmConfig.worldId),
          autoRotate: this.worldMapAutoRotate,
        });
        bindWorldMapScreenEvents(this.root, {
          onBackToExplore: () => {
            this.audio.playWhoosh();
            this.closeInteractiveWorldMapView();
          },
          onBackToLobby: () => {
            this.audio.playClick();
            this.setActiveModal('none');
          },
          onToggleFavourite: () => {
            this.audio.playChime();
            this.cb.onExploreToggleFavourite(activeWmConfig.worldId);
            this.render();
          },
          onSelectSublocation: (subId) => {
            this.audio.playChime();
            this.worldMapSelectedSubId = subId;
            this.worldMapAutoRotate = false;
            this.cb.onWorldMapSelectSublocation(subId);
            this.render();
          },
          onHoverSublocation: (subId) => {
            this.worldMapHoveredSubId = subId;
            this.cb.onWorldMapHoverSublocation(subId);
          },
          onEnterSublocation: (subId) => {
            this.audio.playWhoosh();
            if (this.cb.onEnterPlayableLocation?.(activeWmConfig.worldId, subId)) {
              this.worldMapSelectedSubId = subId;
              this.worldMapEnteredSubId = null;
              if (activeWmConfig.worldId === 'dream_carnival') {
                this.activePlayableCarnival = true;
                this.lastCarnivalModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
              } else if (activeWmConfig.worldId === 'neon_city') {
                this.activePlayableNeonCity = true;
                this.lastNeonCityModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
              } else if (activeWmConfig.worldId === 'mystery_forest') {
                this.activePlayableMysteryForest = true;
                this.lastMysteryForestModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableIceLand = false;
              } else if (activeWmConfig.worldId === 'ice_land') {
                this.activePlayableIceLand = true;
                this.lastIceLandModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableUnderwaterWorld = false;
              } else if (activeWmConfig.worldId === 'underwater_world') {
                this.activePlayableUnderwaterWorld = true;
                this.lastUnderwaterModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableGalaxyZone = false;
              } else if (activeWmConfig.worldId === 'galaxy_zone') {
                this.activePlayableGalaxyZone = true;
                this.lastGalaxyModal = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableUnderwaterWorld = false;
                this.activePlayableMansion = false;
                this.activePlayableCampus = null;
              } else if (activeWmConfig.worldId === 'sishnas_mansion') {
                this.activePlayableMansion = true;
                this.lastMansionModal = null;
                this.activePlayableCampus = null;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableUnderwaterWorld = false;
                this.activePlayableGalaxyZone = false;
              } else if (
                activeWmConfig.worldId === 'aswins_special_surprise' &&
                (subId === 'jyothi_engineering_college' ||
                  subId === 'gec_thrissur' ||
                  subId === 'huggamug_cafe' ||
                  subId === 'rapid_tech')
              ) {
                this.activePlayableCampus = subId;
                this.lastCampusModal = null;
                this.activePlayableMansion = false;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableUnderwaterWorld = false;
                this.activePlayableGalaxyZone = false;
              } else if (isFinalRealmId(activeWmConfig.worldId)) {
                this.activePlayableFinalRealm = activeWmConfig.worldId;
                this.lastFinalRealmModal = null;
                this.activePlayableCampus = null;
                this.activePlayableMansion = false;
                this.activePlayableHarbour = false;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableUnderwaterWorld = false;
                this.activePlayableGalaxyZone = false;
              } else {
                this.activePlayableHarbour = true;
                this.lastHarbourModal = null;
                this.activePlayableCarnival = false;
                this.activePlayableNeonCity = false;
                this.activePlayableMysteryForest = false;
                this.activePlayableIceLand = false;
                this.activePlayableUnderwaterWorld = false;
                this.activePlayableGalaxyZone = false;
                this.activePlayableMansion = false;
                this.activePlayableCampus = null;
                this.activePlayableFinalRealm = null;
              }
              this.render();
              return;
            }
            this.worldMapEnteredSubId = subId;
            if (activeWmConfig.worldId === 'sishnas_mansion' && subId === 'main_mansion') {
              this.mansionInteriorRoomId = 'living_room';
            }
            if (activeWmConfig.worldId === 'aswins_special_surprise') {
              const precinct = getAswinPrecinctById(subId);
              this.aswinSecondaryLocId = precinct?.secondaryLocations[0]?.id ?? '';
              this.aswinEnteredSecondaryId = null;
            }
            this.render();
          },
          onCloseEnteredSublocation: () => {
            this.audio.playClick();
            this.worldMapEnteredSubId = null;
            this.aswinEnteredSecondaryId = null;
            this.render();
          },
          onSelectMansionRoom: (roomId) => {
            this.audio.playClick();
            this.mansionInteriorRoomId = roomId;
            this.render();
          },
          onOpenWardrobeFromMansion: () => {
            this.audio.playChime();
            this.worldMapEnteredSubId = null;
            this.setActiveModal('wardrobe');
            this.showToast("Opened Sishna's Wardrobe from Mansion Dressing Room");
          },
          onSelectAswinSecondary: (locId) => {
            this.audio.playClick();
            this.aswinSecondaryLocId = locId;
            this.aswinEnteredSecondaryId = null;
            this.render();
          },
          onEnterAswinSecondary: (locId) => {
            this.audio.playWhoosh();
            this.aswinEnteredSecondaryId = locId;
            if (locId) this.aswinSecondaryLocId = locId;
            this.render();
          },
          onLemonTeaAction: (action, value) => {
            if (action === 'select_blend' && value) {
              this.audio.playClick();
              this.lemonTeaState = {
                ...this.lemonTeaState,
                blend: value as LemonTeaOrderState['blend'],
                stage: 'selected',
              };
            } else if (action === 'order') {
              this.audio.playChime();
              this.lemonTeaState = { ...this.lemonTeaState, stage: 'ordered' };
              this.showToast(`Ordered ${this.lemonTeaState.blend} at Huggamug Cafe!`);
            } else if (action === 'sit' && value) {
              this.audio.playClick();
              this.lemonTeaState = {
                ...this.lemonTeaState,
                seating: value as LemonTeaOrderState['seating'],
                stage: 'seated',
              };
            } else if (action === 'enjoy') {
              this.audio.playSuccess();
              this.lemonTeaState = {
                ...this.lemonTeaState,
                stage: 'enjoying',
                cupsEnjoyed: this.lemonTeaState.cupsEnjoyed + 1,
              };
              this.showToast(`🍋 Sishna enjoyed ${this.lemonTeaState.blend} at Huggamug Cafe!`);
            } else if (action === 'reset') {
              this.audio.playClick();
              this.lemonTeaState = {
                ...this.lemonTeaState,
                stage: 'selected',
              };
            }
            this.render();
          },
          onCameraAction: (action) => {
            this.audio.playClick();
            if (action === 'rotate') {
              this.worldMapAutoRotate = !this.worldMapAutoRotate;
            } else if (action === 'reset') {
              this.worldMapAutoRotate = false;
            }
            this.cb.onWorldMapCameraAction(action);
            this.render();
          },
          onStepSublocation: (dir) => {
            this.audio.playChime();
            const subs = activeWmConfig.sublocations;
            if (subs.length === 0) return;
            const idx = subs.findIndex((s) => s.id === this.worldMapSelectedSubId);
            const nextIdx = idx === -1 ? (dir > 0 ? 0 : subs.length - 1) : (idx + dir + subs.length) % subs.length;
            const next = subs[nextIdx];
            if (next) {
              this.worldMapSelectedSubId = next.id;
              this.worldMapAutoRotate = false;
              this.cb.onWorldMapSelectSublocation(next.id);
              this.render();
            }
          },
        });
        return;
      }

      const activeSearch = document.activeElement?.id === 'exp-search-input';
      const searchSelStart = activeSearch
        ? (document.activeElement as HTMLInputElement).selectionStart ?? this.exploreSearch.length
        : 0;

      this.root.innerHTML = buildExploreScreenHtml({
        selectedWorldId: this.exploreSelectedWorldId,
        hoveredWorldId: this.exploreHoveredWorldId,
        searchQuery: this.exploreSearch,
        favouritesOnly: this.exploreFavOnly,
        favouriteWorldIds: save.favouriteWorlds ?? [],
        activeCategory: this.exploreCategory,
        mapViewMode: this.exploreMapView,
        autoRotate: this.exploreAutoRotate,
        crystalOverviewOpen: this.exploreCrystalOpen,
        openPlaceholderWorldId: this.explorePlaceholderWorldId,
        isDeveloper,
      });

      if (activeSearch) {
        const inp = this.root.querySelector<HTMLInputElement>('#exp-search-input');
        if (inp) {
          inp.focus();
          inp.setSelectionRange(searchSelStart, searchSelStart);
        }
      }

      bindExploreScreenEvents(this.root, {
        onBackToLobby: () => {
          this.audio.playClick();
          this.setActiveModal('none');
        },
        onNavigateSection: (section) => {
          this.audio.playClick();
          this.setActiveModal(section);
        },
        onSelectWorld: (worldId) => {
          this.audio.playChime();
          this.exploreCrystalOpen = false;
          this.exploreSelectedWorldId = worldId;
          this.cb.onExploreSelectWorld(worldId);
          this.render();
        },
        onHoverWorld: (worldId) => {
          this.exploreHoveredWorldId = worldId;
          this.cb.onExploreHoverWorld(worldId);
        },
        onSearchChange: (q) => {
          this.exploreSearch = q;
          this.render();
        },
        onToggleFavouritesOnly: () => {
          this.audio.playClick();
          this.exploreFavOnly = !this.exploreFavOnly;
          if (this.exploreFavOnly && (save.favouriteWorlds ?? []).length === 0) {
            this.showToast('Tap ♡ on any world preview to add it to Favourites');
          }
          this.render();
        },
        onToggleFavouriteWorld: (worldId) => {
          this.audio.playChime();
          this.cb.onExploreToggleFavourite(worldId);
          this.render();
        },
        onSelectCategory: (cat) => {
          this.audio.playClick();
          this.exploreCategory = cat;
          this.render();
        },
        onToggleMapView: () => {
          this.audio.playWhoosh();
          this.exploreMapView = !this.exploreMapView;
          this.cb.onExploreToggleMapView(this.exploreMapView);
          this.render();
        },
        onCameraAction: (action) => {
          this.audio.playClick();
          if (action === 'rotate') {
            this.exploreAutoRotate = !this.exploreAutoRotate;
          } else if (action === 'reset') {
            this.exploreAutoRotate = false;
            this.exploreMapView = false;
          }
          this.cb.onExploreCameraAction(action);
          this.render();
        },
        onOpenWorldMap: (worldId) => {
          this.audio.playWhoosh();
          if (this.cb.onExploreOpenInteractiveWorldMap(worldId)) {
            return;
          }
          this.explorePlaceholderWorldId = worldId;
          this.render();
        },
        onCloseWorldMap: () => {
          this.audio.playClick();
          this.explorePlaceholderWorldId = null;
          this.render();
        },
        onToggleCrystalOverview: (open) => {
          this.audio.playClick();
          this.exploreCrystalOpen = open;
          this.render();
        },
        onStepWorld: (dir) => {
          this.audio.playChime();
          const list = getFilteredExploreWorlds({
            selectedWorldId: this.exploreSelectedWorldId,
            hoveredWorldId: this.exploreHoveredWorldId,
            searchQuery: this.exploreSearch,
            favouritesOnly: this.exploreFavOnly,
            favouriteWorldIds: save.favouriteWorlds ?? [],
            activeCategory: this.exploreCategory,
            mapViewMode: this.exploreMapView,
            autoRotate: this.exploreAutoRotate,
            crystalOverviewOpen: this.exploreCrystalOpen,
            openPlaceholderWorldId: this.explorePlaceholderWorldId,
            isDeveloper,
          });
          const pool = list.length > 0 ? list : EXPLORE_WORLDS;
          const idx = pool.findIndex((w) => w.id === this.exploreSelectedWorldId);
          const nextIdx = idx === -1 ? (dir > 0 ? 0 : pool.length - 1) : (idx + dir + pool.length) % pool.length;
          const next = pool[nextIdx];
          if (next) {
            this.exploreCrystalOpen = false;
            this.exploreSelectedWorldId = next.id;
            this.cb.onExploreSelectWorld(next.id);
            this.render();
          }
        },
      });
      return;
    }

    if (this.activePlayableBirthdayIsland) {
      const bState = this.cb.getBirthdayIslandHUDState?.();
      if (bState) {
        this.root.innerHTML = buildBirthdayHUDHtml(bState);
        bindBirthdayHUDEvents(this.root, {
          onExitToLobby: () => {
            this.audio.playWhoosh();
            this.exitPlayableBirthdayIsland();
          },
          onInteract: () => {
            this.audio.playClick();
            this.cb.onBirthdayInteract?.();
          },
          onStartCeremony: () => {
            this.audio.playChime();
            this.cb.onBirthdayStartCeremony?.();
          },
          onConfirmWishAndBlow: () => {
            this.cb.onBirthdayConfirmWishAndBlow?.();
          },
          onCutCake: () => {
            this.cb.onBirthdayCutCake?.();
          },
          onGiveCakeTo: (id) => {
            this.cb.onBirthdayGiveCakeTo?.(id);
          },
          onReceiveCakeFrom: (id) => {
            this.cb.onBirthdayReceiveCakeFrom?.(id);
          },
          onServeGuests: () => {
            this.cb.onBirthdayServeGuests?.();
          },
          onOpenGift: (idx) => {
            this.cb.onBirthdayOpenGift?.(idx);
          },
          onStartPhoto: (kind) => {
            this.cb.onBirthdayStartPhoto?.(kind);
          },
          onExitPhoto: () => {
            this.cb.onBirthdayExitPhoto?.();
          },
          onStartDance: (kind) => {
            this.cb.onBirthdayStartDance?.(kind);
          },
          onStopDance: () => {
            this.cb.onBirthdayStopDance?.();
          },
          onAddWish: (text) => {
            this.cb.onBirthdayAddWish?.(text);
          },
          onToggleFireworks: () => {
            this.cb.onBirthdayToggleFireworks?.();
          },
          onLaunchFireworkSalvo: () => {
            this.cb.onBirthdayLaunchFireworkSalvo?.();
          },
          onToggleLanterns: () => {
            this.cb.onBirthdayToggleLanterns?.();
          },
          onSetLighting: (mode) => {
            this.audio.playClick();
            this.cb.onBirthdaySetLighting?.(mode);
          },
          onStandUp: () => {
            this.audio.playClick();
            this.cb.onBirthdayStandUp?.();
          },
          onCloseModal: () => {
            this.audio.playClick();
            this.cb.onBirthdayCloseModal?.();
          },
          onWalkToZone: (zoneId) => {
            this.audio.playClick();
            this.cb.onBirthdayWalkToZone?.(zoneId);
          },
        });
        return;
      }
    }

    const bdayAccess = this.cb.getBirthdayAccessStatus?.() ?? { unlocked: false, isActualDate: false, devOverride: false };
    let modalHtml = '';
    if (this.activeModal === 'wardrobe') modalHtml = this.buildWardrobeDrawer(save);
    else if (this.activeModal === 'settings') modalHtml = this.buildSettingsModal(save.settings);
    else if (this.activeModal === 'developer' && isDeveloper) modalHtml = this.buildDeveloperDrawer();
    else if (this.birthdayDateLockedModalOpen) {
      modalHtml = `
        <div class="bday-modal-backdrop interactive" id="bday-locked-backdrop">
          <div class="bday-modal-card">
            <div class="bday-modal-header">
              <div>
                <div class="bday-modal-badge">🎂 SPECIAL BIRTHDAY EVENT · 27 DECEMBER</div>
                <h2 class="bday-modal-title">Sishna's Birthday Surprise Island</h2>
              </div>
              <button class="bday-close-btn interactive" id="bday-locked-close">✕</button>
            </div>
            <p class="bday-modal-desc">
              This magical 200m × 200m birthday island opens automatically on <strong>27 December</strong> for Sishna’s Birthday celebration with Mother (Swapna), Father (Mohanan), Sahishna, Aswin, Niranjan, Antony, Sneha, and friends!
            </p>
            <div class="bday-modal-actions" style="flex-wrap:wrap;">
              <button class="bday-primary-cta interactive" id="bday-dev-test-enter">
                ✨ ${isDeveloper ? 'Developer Override: Enter & Test Now' : 'Preview / Test Event Now (Dev Override)'}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const devNavButtonHtml = isDeveloper
      ? `
        <div class="nav-sep"></div>
        <button class="nav-btn dev-nav-btn ${this.activeModal === 'developer' ? 'active' : ''}" data-nav="developer" id="lobby-dev-btn" title="Open Developer Tools & Bypass">
          <span>🛠️</span><span>DEVELOPER</span>${bypassActive ? '<span class="dev-bypass-dot" title="Bypass All Unlocks Active"></span>' : ''}
        </button>`
      : '';

    const scrollSnapshots = new Map<string, { top: number; left: number; anchorContentY?: number }>();
    this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
      const key = el.dataset.scrollKey;
      if (!key) return;
      const top = el.scrollTop;
      const left = el.scrollLeft;
      let anchorContentY: number | undefined;
      if (top > 0) {
        const anchor = el.querySelector<HTMLElement>('[data-scroll-anchor]');
        if (anchor) {
          const contentY = anchor.getBoundingClientRect().top - el.getBoundingClientRect().top + top;
          if (top >= contentY - 40) {
            anchorContentY = contentY;
          }
        }
      }
      scrollSnapshots.set(key, { top, left, anchorContentY });
    });

    const showLeftBirthdayRail = this.canShowLobbyBirthdayRail();

    this.root.innerHTML = `
      <div id="lobby-hud">
        <div class="lobby-nav-wrap">
          <nav class="lobby-nav-bar interactive" aria-label="Lobby Navigation">
            <button class="nav-btn" data-nav="profile">
              <span>👤</span><span>PROFILE</span>
            </button>
            <div class="nav-sep"></div>
            <button class="nav-btn ${this.activeModal === 'wardrobe' ? 'active' : ''}" data-nav="wardrobe">
              <span>👗</span><span>WARDROBE</span>
            </button>
            <div class="nav-sep"></div>
            <button class="nav-btn" data-nav="explore">
              <span>🧭</span><span>EXPLORE</span>
            </button>
            <div class="nav-sep"></div>
            <button class="nav-btn" id="btn-lobby-companion-phone" title="Open Companion Phone">
              <span>📱</span><span>PHONE</span>
            </button>
            <div class="nav-sep"></div>
            <button class="nav-btn ${this.activeModal === 'settings' ? 'active' : ''}" data-nav="settings">
              <span>⚙️</span><span>SETTINGS</span>
            </button>
            ${devNavButtonHtml}
          </nav>
        </div>

        ${
          this.hairStudioActive || this.accessoryStudioActive || this.beautyStudioActive
            ? ''
            : `<div class="lobby-bottom-row">
          <div class="profile-mini-card interactive" id="mini-profile-card" title="Open Sishna's Profile">
            <div class="profile-avatar-ring">
              <img src="assets/ui/sishna_portrait.png" alt="Sishna" />
            </div>
            <div class="profile-mini-info">
              <div class="profile-mini-name">${save.profile.name}</div>
              <div class="profile-mini-lvl">Level ${String(save.profile.level).padStart(2, '0')}</div>
              <div class="xp-track"><div class="xp-fill" style="width:${xpPct}%"></div></div>
              <div class="profile-mini-xp">XP ${save.profile.xp} / ${save.profile.xpToNext}</div>
            </div>
          </div>

          <div class="drag-cue ${this.dragCueFaded || this.activeModal !== 'none' ? 'faded' : ''}">
            <span>⟲</span>
            <span>${isCoarse ? 'SWIPE TO ROTATE · PINCH TO ZOOM' : 'DRAG TO ROTATE · SCROLL TO ZOOM'}</span>
          </div>
        </div>`
        }
      </div>
      ${modalHtml}
    `;

    // Mount Lobby Left-Side Birthday Controls into Shared Left Rail (Slots 5 & 6)
    if (showLeftBirthdayRail) {
      const celSlot = getHudSlot('hud-slot-birthday-celebration');
      celSlot.innerHTML = `
        <button
          type="button"
          class="hud-rail-btn interactive"
          id="btn-lobby-birthday-celebration"
          title="Birthday Celebration — 27 December"
          aria-label="Birthday Celebration — 27 December"
        >
          <span class="hud-rail-icon" aria-hidden="true">🎉</span>
          <span class="hud-rail-copy">
            <span class="hud-rail-label">BIRTHDAY CELEBRATION</span>
            <span class="hud-rail-sub">27 Dec · Special Day</span>
          </span>
        </button>
      `;
      celSlot.querySelector('#btn-lobby-birthday-celebration')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.playChime();
        this.showToast("🎉 Sishna's Birthday Celebration is on 27 December! Tap Birthday Surprise Island below to enter.");
      });

      const surpSlot = getHudSlot('hud-slot-birthday-surprise');
      surpSlot.innerHTML = `
        <button
          type="button"
          class="hud-rail-btn hud-rail-btn--accent interactive"
          id="btn-lobby-birthday-surprise"
          title="Birthday Surprise Island — Enter Birthday Island"
          aria-label="Enter Birthday Surprise Island"
        >
          <span class="hud-rail-icon" aria-hidden="true">${BIRTHDAY_CAKE_SVG}</span>
          <span class="hud-rail-copy">
            <span class="hud-rail-label">BIRTHDAY SURPRISE ISLAND</span>
            <span class="hud-rail-sub">${bdayAccess.unlocked ? '✨ Tap to Enter' : '🎂 Opens 27 Dec'}</span>
          </span>
        </button>
      `;
      surpSlot.querySelector('#btn-lobby-birthday-surprise')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.audio.playChime();
        const status = this.cb.getBirthdayAccessStatus?.() ?? { unlocked: true, isActualDate: false, devOverride: true };
        if (status.unlocked) {
          this.cb.onEnterBirthdaySurpriseIsland?.();
        } else {
          this.birthdayDateLockedModalOpen = true;
          this.render();
        }
      });
    } else {
      clearHudSlot('hud-slot-birthday-celebration');
      clearHudSlot('hud-slot-birthday-surprise');
    }

    if (scrollSnapshots.size > 0) {
      this.root.querySelectorAll<HTMLElement>('[data-scroll-key]').forEach((el) => {
        const key = el.dataset.scrollKey;
        if (!key) return;
        const saved = scrollSnapshots.get(key);
        if (!saved) return;
        let nextTop = saved.top;
        if (saved.anchorContentY !== undefined) {
          const anchor = el.querySelector<HTMLElement>('[data-scroll-anchor]');
          if (anchor) {
            const newAnchorContentY = anchor.getBoundingClientRect().top - el.getBoundingClientRect().top;
            nextTop = Math.max(0, saved.top + (newAnchorContentY - saved.anchorContentY));
          }
        }
        el.scrollTop = nextTop;
        el.scrollLeft = saved.left;
      });
    }

    // Nav button handlers
    this.root.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const target = btn.dataset.nav as LobbyModal;
        this.setActiveModal(this.activeModal === target ? 'none' : target);
      });
    });

    this.root.querySelector('#btn-lobby-companion-phone')?.addEventListener('click', () => {
      this.audio.playClick();
      this.openCompanionPhone();
    });

    this.root.querySelector('#bday-locked-close')?.addEventListener('click', () => {
      this.audio.playClick();
      this.birthdayDateLockedModalOpen = false;
      this.render();
    });

    this.root.querySelector('#bday-dev-test-enter')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onBirthdayDateOverrideToggle?.(true);
      this.birthdayDateLockedModalOpen = false;
      this.cb.onEnterBirthdaySurpriseIsland?.();
    });

    this.root.querySelector('#mini-profile-card')?.addEventListener('click', () => {
      this.audio.playClick();
      this.setActiveModal(this.activeModal === 'profile' ? 'none' : 'profile');
    });

    this.root.querySelector('#close-modal-btn')?.addEventListener('click', () => {
      this.audio.playClick();
      this.setActiveModal('none');
    });

    this.root.querySelector('.modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.audio.playClick();
        this.setActiveModal('none');
      }
    });

    // Bind modal-specific interactions
    if (this.activeModal === 'wardrobe') this.bindWardrobeEvents(save);
    if (this.activeModal === 'settings') this.bindSettingsEvents(save.settings);
    if (this.activeModal === 'developer' && isDeveloper) this.bindDeveloperEvents();
  }

  private buildWardrobeDrawer(save: SavedGameState): string {
    if (this.hairStudioActive) {
      return this.buildHairStudioView(save);
    }
    if (this.accessoryStudioActive) {
      return this.buildAccessoryStudioView(save);
    }
    if (this.beautyStudioActive) {
      return buildBeautyStudioHtml({
        category: this.bsCategory,
        draft: this.bsDraft,
        savedLooks: save.savedBeautyLooks ?? [],
        camPreset: this.bsCamPreset,
        expression: this.bsExpression,
        comparingOriginal: this.bsComparingOriginal,
        lookNameInput: this.bsLookNameInput,
      });
    }

    this.beginWardrobeDraft();
    const savedW = save.wardrobe;
    const w = this.wardrobeDraft ?? savedW;
    const playerLevel = save.profile.level;
    const bypass = this.isBypassActive();

    const tabs: Array<{ id: WardrobeTab; label: string }> = [
      { id: 'makeup', label: '💄 Beauty Studio' },
      { id: 'hair', label: '✨ Hair Studio (56)' },
      { id: 'accessories', label: '💎 Accessories (66)' },
      { id: 'special_travel', label: '✈️ Special & Travel (6)' },
      { id: 'sports_activewear', label: '🏃 Sports & Activewear (6)' },
      { id: 'nightwear_loungewear', label: '🌙 Nightwear & Loungewear (6)' },
      { id: 'traditional_blouses', label: '👚 Traditional Blouses (6)' },
      { id: 'designer_blouses', label: '✨ Designer Blouses (6)' },
      { id: 'traditional_footwear', label: '👡 Traditional Footwear (6)' },
      { id: 'modern_footwear', label: '👟 Modern Footwear (6)' },
      { id: 'tops', label: 'Tops' },
      { id: 'trousers', label: '👖 Trousers & Bottoms (8)' },
      { id: 'skirts', label: '👗 Western Skirts (6)' },
      { id: 'traditional', label: 'Traditional' },
      { id: 'pavadas', label: '🪷 Pavadas (6)' },
      { id: 'half_sarees', label: '🌸 Half Sarees (6)' },
      { id: 'lehengas', label: '👑 Lehengas (6)' },
      { id: 'anarkalis', label: '✨ Anarkalis (6)' },
      { id: 'kurtis', label: '🌿 Kurtis (6)' },
      { id: 'salwar_suits', label: '✨ Salwar Suits (6)' },
      { id: 'fusion', label: '✨ Fusion (6)' },
      { id: 'casual_tops', label: '👚 Casual Tops (6)' },
      { id: 'fashion_tops', label: '✨ Fashion Tops (6)' },
      { id: 'shirts_outerwear', label: '🧥 Shirts & Outerwear (6)' },
      { id: 'jeans_denim', label: '👖 Jeans & Denim (6)' },
      { id: 'sarees', label: '🥻 Sarees (19)' },
      { id: 'dresses', label: '👗 Western Dresses (19)' },
      { id: 'footwear', label: 'Footwear' },
    ];

    let itemsHtml = '';
    let customBodyHtml = '';
    const renderCards = (
      list: Array<{ id: string; name: string; tag: string; color: string; unlockLevel?: number }>,
      slot: string,
      isSelected: (id: string) => boolean,
      isSaved: (id: string) => boolean
    ) =>
      list
        .map((item) => {
          const reqLevel = item.unlockLevel ?? 1;
          const lockedByLevel = reqLevel > playerLevel;
          const isLocked = lockedByLevel && !bypass;
          const bypassed = lockedByLevel && bypass;
          const selectedNow = isSelected(item.id);
          const savedNow = isSaved(item.id);
          let statusHtml = '';
          if (selectedNow && savedNow) {
            statusHtml = '<span style="font-size:11px;color:#f6d58e;">Worn ✓</span>';
          } else if (selectedNow) {
            statusHtml = '<span style="font-size:10.5px;color:#ffcf7a;font-weight:700;">Preview</span>';
          } else if (savedNow) {
            statusHtml = '<span style="font-size:10px;color:rgba(246,213,142,0.72);">Saved</span>';
          } else if (isLocked) {
            statusHtml = `<span class="lock-pill">🔒 Lv ${reqLevel}</span>`;
          } else if (bypassed) {
            statusHtml = '<span class="dev-unlock-pill">DEV UNLOCKED</span>';
          }
          return `
        <button class="wardrobe-item interactive ${selectedNow ? 'selected' : ''} ${isLocked ? 'locked' : ''}" data-slot="${slot}" data-id="${item.id}" data-locked="${isLocked ? '1' : '0'}" data-req-level="${reqLevel}" data-item-name="${item.name}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="swatch-dot" style="background:${item.color};"></span>
            ${statusHtml}
          </div>
          <div class="item-name">${item.name}</div>
          <div class="item-tag">${item.tag}</div>
        </button>`;
        })
        .join('');

    const renderBatchCards = (items: ClothingBatchItem[]) =>
      items
        .map((s) => {
          const isSelected = w.top === s.id;
          const isSaved = savedW.top === s.id;
          const bgX = (s.thumbCol / 2) * 100;
          const bgY = s.thumbRow * 100;
          const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
          const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
          return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="top" data-id="${s.id}" data-locked="0" data-req-level="1" data-item-name="${s.name}">
          <div class="saree-thumb ${s.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">0${s.num}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${s.name}</div>
          <div class="item-tag">${s.subtitle} · ${s.fabricLabel}</div>
        </button>`;
        })
        .join('');

    const renderInspectBox = (activeItem: ClothingBatchItem | undefined) => `
      <div class="saree-inspect-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span class="batch-section-title" style="font-size:12px;">3D Inspection &amp; Cloth Physics</span>
          <span class="batch-section-sub">${activeItem ? activeItem.fabricLabel : 'Drag 360°'}</span>
        </div>
        ${activeItem ? `<div style="font-size:11px;color:#eadfcd;line-height:1.35;">${activeItem.description}</div>` : ''}
        <div class="saree-inspect-row">
          <button class="saree-mini-btn interactive" data-saree-cam="saree_front">Front</button>
          <button class="saree-mini-btn interactive" data-saree-cam="saree_side">Side</button>
          <button class="saree-mini-btn interactive" data-saree-cam="saree_back">Back</button>
          <button class="saree-mini-btn interactive" data-saree-cam="saree_34">3/4</button>
          <button class="saree-mini-btn interactive" data-saree-cam="saree_detail">Detail Zoom</button>
          <button class="saree-mini-btn interactive" data-saree-cam="rot_left">⟲</button>
          <button class="saree-mini-btn interactive" data-saree-cam="rot_right">⟳</button>
        </div>
        <div class="saree-inspect-row">
          <button class="saree-mini-btn interactive" data-saree-pose="idle">Idle</button>
          <button class="saree-mini-btn interactive" data-saree-pose="walk">Walk</button>
          <button class="saree-mini-btn interactive" data-saree-pose="turn">360° Turn</button>
          <button class="saree-mini-btn interactive" data-saree-pose="dance">Dance</button>
        </div>
      </div>`;

    if (this.wardrobeTab === 'hair') {
      itemsHtml = renderCards(WARDROBE_CATALOG.hair, 'hair', (id) => w.hair === id, (id) => savedW.hair === id);
    } else if (this.wardrobeTab === 'tops') {
      itemsHtml = renderCards(WARDROBE_CATALOG.tops, 'top', (id) => w.top === id, (id) => savedW.top === id);
    } else if (this.wardrobeTab === 'trousers') {
      const activeTrouserId = BATCH_15_TROUSERS_IDS.has(w.top)
        ? w.top
        : BATCH_15_TROUSERS_IDS.has(w.bottom)
          ? w.bottom
          : '';
      const activeBatchItem = activeTrouserId ? CLOTHING_BATCH_BY_ID.get(activeTrouserId) : undefined;
      const isAnyBatchWorn = Boolean(activeBatchItem) || CLOTHING_BATCH_IDS.has(w.top) || w.top === 'saree_royal_gold';
      const batch15Cards = BATCH_15_TROUSERS_BOTTOMS.map((s) => {
        const isSelected = activeTrouserId === s.id;
        const isSaved = savedW.top === s.id || savedW.bottom === s.id;
        const bgX = (s.thumbCol / 2) * 100;
        const bgY = s.thumbRow * 100;
        const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
        const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
        return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="top" data-id="${s.id}" data-locked="0" data-req-level="1" data-item-name="${s.name}">
          <div class="saree-thumb ${s.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">0${s.num}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${s.name}</div>
          <div class="item-tag">${s.subtitle} · ${s.fabricLabel}</div>
        </button>`;
      }).join('');

      const pairTopRow = activeTrouserId
        ? `
        <div class="saree-inspect-box" style="margin-top:2px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Pair Bottom With Existing Top</span>
            <span class="batch-section-sub">${BATCH_15_TROUSERS_IDS.has(w.top) ? 'Reference Top' : 'Paired Top'}</span>
          </div>
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-jeans-pair="ref_tank">Ref Top</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_pink_butterfly">Pink Knit</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_lavender_blouse">Lavender Blouse</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_maroon_kurti">Maroon Kurti</button>
          </div>
        </div>`
        : '';

      const classicTrousers = renderCards(
        WARDROBE_CATALOG.bottoms.filter((b) => b.category === 'trousers'),
        'bottom',
        (id) => w.bottom === id && !activeTrouserId,
        (id) => savedW.bottom === id && !BATCH_15_TROUSERS_IDS.has(savedW.top)
      );

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">TROUSERS &amp; CASUAL BOTTOMS</span>
          <span class="batch-section-sub">Batch 15 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch15Cards}</div>
        ${pairTopRow}
        ${renderInspectBox(activeBatchItem)}
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Classic Collection</span>
        </div>
        <div class="wardrobe-grid">${classicTrousers}</div>
      `;
    } else if (this.wardrobeTab === 'skirts') {
      const activeSkirtId = BATCH_16_SKIRTS_IDS.has(w.top)
        ? w.top
        : BATCH_16_SKIRTS_IDS.has(w.bottom)
          ? w.bottom
          : '';
      const activeBatchItem = activeSkirtId ? CLOTHING_BATCH_BY_ID.get(activeSkirtId) : undefined;
      const isAnyBatchWorn = Boolean(activeBatchItem) || CLOTHING_BATCH_IDS.has(w.top) || w.top === 'saree_royal_gold';
      const batch16Cards = BATCH_16_WESTERN_SKIRTS.map((s) => {
        const isSelected = activeSkirtId === s.id;
        const isSaved = savedW.top === s.id || savedW.bottom === s.id;
        const bgX = (s.thumbCol / 2) * 100;
        const bgY = s.thumbRow * 100;
        const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
        const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
        return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="top" data-id="${s.id}" data-locked="0" data-req-level="1" data-item-name="${s.name}">
          <div class="saree-thumb ${s.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">0${s.num}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${s.name}</div>
          <div class="item-tag">${s.subtitle} · ${s.fabricLabel}</div>
        </button>`;
      }).join('');

      const pairTopRow = activeSkirtId
        ? `
        <div class="saree-inspect-box" style="margin-top:2px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Pair Skirt With Existing Top</span>
            <span class="batch-section-sub">${BATCH_16_SKIRTS_IDS.has(w.top) ? 'Reference Top' : 'Paired Top'}</span>
          </div>
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-jeans-pair="ref_tank">Ref Top</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_pink_butterfly">Pink Knit</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_lavender_blouse">Lavender Blouse</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_maroon_kurti">Maroon Kurti</button>
          </div>
        </div>`
        : '';

      const classicSkirts = renderCards(
        WARDROBE_CATALOG.bottoms.filter((b) => b.category === 'skirt'),
        'bottom',
        (id) => w.bottom === id && !activeSkirtId,
        (id) => savedW.bottom === id && !BATCH_16_SKIRTS_IDS.has(savedW.top)
      );

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">WESTERN SKIRTS</span>
          <span class="batch-section-sub">Batch 16 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch16Cards}</div>
        ${pairTopRow}
        ${renderInspectBox(activeBatchItem)}
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Classic Collection</span>
        </div>
        <div class="wardrobe-grid">${classicSkirts}</div>
      `;
    } else if (this.wardrobeTab === 'traditional') {
      itemsHtml = renderCards(
        WARDROBE_CATALOG.bottoms.filter((b) => b.category === 'traditional'),
        'bottom',
        (id) => w.bottom === id,
        (id) => savedW.bottom === id
      );
    } else if (this.wardrobeTab === 'pavadas') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch04Cards = renderBatchCards(BATCH_04_KERALA_PAVADAS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">KERALA TRADITIONAL SKIRTS &amp; PAVADAS</span>
          <span class="batch-section-sub">Batch 04 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch04Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'half_sarees') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch05Cards = renderBatchCards(BATCH_05_HALF_SAREES);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">HALF SAREES &amp; LANGA VONI</span>
          <span class="batch-section-sub">Batch 05 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch05Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'lehengas') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch06Cards = renderBatchCards(BATCH_06_LEHENGAS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">LEHENGA &amp; GHAGRA</span>
          <span class="batch-section-sub">Batch 06 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch06Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'anarkalis') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch07Cards = renderBatchCards(BATCH_07_ANARKALIS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">ANARKALI &amp; LONG INDIAN DRESSES</span>
          <span class="batch-section-sub">Batch 07 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch07Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'kurtis') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch08Cards = renderBatchCards(BATCH_08_KURTIS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">KURTIS &amp; INDIAN TUNICS</span>
          <span class="batch-section-sub">Batch 08 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch08Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'salwar_suits') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch09Cards = renderBatchCards(BATCH_09_SALWAR_SUITS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">SALWAR &amp; INDIAN SUIT SETS</span>
          <span class="batch-section-sub">Batch 09 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch09Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'fusion') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch10Cards = renderBatchCards(BATCH_10_INDIAN_FUSION);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">INDIAN FUSION CLOTHING</span>
          <span class="batch-section-sub">Batch 10 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch10Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'casual_tops') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch11Cards = renderBatchCards(BATCH_11_CASUAL_TOPS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">CASUAL TOPS</span>
          <span class="batch-section-sub">Batch 11 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch11Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'fashion_tops') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch12Cards = renderBatchCards(BATCH_12_FASHION_TOPS);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">FASHION TOPS</span>
          <span class="batch-section-sub">Batch 12 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch12Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'shirts_outerwear') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch13Cards = renderBatchCards(BATCH_13_SHIRTS_OUTERWEAR);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">SHIRTS &amp; OUTERWEAR</span>
          <span class="batch-section-sub">Batch 13 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch13Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'jeans_denim') {
      const activeJeansId = BATCH_14_JEANS_IDS.has(w.top)
        ? w.top
        : BATCH_14_JEANS_IDS.has(w.bottom)
          ? w.bottom
          : '';
      const activeBatchItem = activeJeansId ? CLOTHING_BATCH_BY_ID.get(activeJeansId) : undefined;
      const isAnyBatchWorn = Boolean(activeBatchItem) || CLOTHING_BATCH_IDS.has(w.top) || w.top === 'saree_royal_gold';
      const batch14Cards = BATCH_14_JEANS_DENIM.map((s) => {
        const isSelected = activeJeansId === s.id;
        const isSaved = savedW.top === s.id || savedW.bottom === s.id;
        const bgX = (s.thumbCol / 2) * 100;
        const bgY = s.thumbRow * 100;
        const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
        const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
        return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="top" data-id="${s.id}" data-locked="0" data-req-level="1" data-item-name="${s.name}">
          <div class="saree-thumb ${s.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">0${s.num}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${s.name}</div>
          <div class="item-tag">${s.subtitle} · ${s.fabricLabel}</div>
        </button>`;
      }).join('');

      const pairTopRow = activeJeansId
        ? `
        <div class="saree-inspect-box" style="margin-top:2px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Pair Denim With Existing Top</span>
            <span class="batch-section-sub">${BATCH_14_JEANS_IDS.has(w.top) ? 'White Crop Tank' : 'Paired Top'}</span>
          </div>
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-jeans-pair="ref_tank">White Tank</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_pink_butterfly">Pink Knit</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_lavender_blouse">Lavender Blouse</button>
            <button class="saree-mini-btn interactive" data-jeans-pair="top_maroon_kurti">Maroon Kurti</button>
          </div>
        </div>`
        : '';

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">JEANS &amp; DENIM BOTTOMS</span>
          <span class="batch-section-sub">Batch 14 · 6 Unique Cuts</span>
        </div>
        <div class="saree-batch-grid">${batch14Cards}</div>
        ${pairTopRow}
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'sarees') {
      const activeBatchSaree = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnySareeWorn = Boolean(activeBatchSaree) || w.top === 'saree_royal_gold';

      const batch03Cards = renderBatchCards(BATCH_03_CONTEMPORARY_DESIGNER_SAREES);
      const batch02Cards = renderBatchCards(BATCH_02_SOUTH_INDIAN_SILK_SAREES);
      const batch01Cards = renderBatchCards(BATCH_01_KERALA_SAREES);

      const classicSarees = renderCards(
        WARDROBE_CATALOG.dresses.filter((d) => d.category === 'saree'),
        'top',
        (id) => w.top === id,
        (id) => savedW.top === id
      );

      customBodyHtml = `
        ${
          isAnySareeWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">CONTEMPORARY &amp; DESIGNER SAREES</span>
          <span class="batch-section-sub">Batch 03 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch03Cards}</div>
        ${renderInspectBox(activeBatchSaree)}
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Batch 02: South Indian Silks</span>
          <span class="batch-section-sub">6 Royal Silk Sarees</span>
        </div>
        <div class="saree-batch-grid">${batch02Cards}</div>
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Batch 01: Kerala Sarees</span>
          <span class="batch-section-sub">6 Authentic 3D Drapes</span>
        </div>
        <div class="saree-batch-grid">${batch01Cards}</div>
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Classic Collection</span>
        </div>
        <div class="wardrobe-grid">${classicSarees}</div>
      `;
    } else if (this.wardrobeTab === 'dresses') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch19Cards = renderBatchCards(BATCH_19_EVENING_PARTY_DRESSES);
      const batch18Cards = renderBatchCards(BATCH_18_MODERN_FASHION_DRESSES);
      const batch17Cards = renderBatchCards(BATCH_17_CASUAL_DRESSES);
      const classicDresses = renderCards(
        WARDROBE_CATALOG.dresses.filter((d) => d.category === 'dress'),
        'top',
        (id) => w.top === id,
        (id) => savedW.top === id
      );

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">WESTERN DRESSES → EVENING &amp; PARTY DRESSES</span>
          <span class="batch-section-sub">Batch 19 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch19Cards}</div>
        ${renderInspectBox(activeBatchItem)}
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">WESTERN DRESSES → MODERN FASHION DRESSES</span>
          <span class="batch-section-sub">Batch 18 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch18Cards}</div>
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">WESTERN DRESSES → CASUAL DRESSES</span>
          <span class="batch-section-sub">Batch 17 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch17Cards}</div>
        <div class="batch-section-head" style="margin-top:4px;">
          <span class="batch-section-title">Classic Collection</span>
        </div>
        <div class="wardrobe-grid">${classicDresses}</div>
      `;
    } else if (this.wardrobeTab === 'special_travel') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch20Cards = renderBatchCards(BATCH_20_SPECIAL_TRAVEL);
      const universalAccs = [
        { id: 'acc_straw_sun_hat', label: '👒 Straw Hat' },
        { id: 'acc_black_backpack', label: '🎒 Backpack' },
        { id: 'acc_black_handbag', label: '👜 Handbag' },
        { id: 'acc_plaid_scarf', label: '🧣 Plaid Scarf' },
      ];
      const accButtonsHtml = universalAccs
        .map((a) => {
          const on = w.accessories.includes(a.id);
          return `<button class="saree-mini-btn interactive ${on ? 'active' : ''}" data-slot="accessory" data-id="${a.id}" data-locked="0" data-req-level="1" data-item-name="${a.label}" style="${on ? 'background:rgba(242,196,100,0.34);border-color:#f6d58e;color:#fff8e6;' : ''}">${a.label}${on ? ' ✓' : ''}</button>`;
        })
        .join('');

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">SPECIAL &amp; TRAVEL OUTFITS</span>
          <span class="batch-section-sub">Batch 20 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch20Cards}</div>
        <div class="saree-inspect-box" style="margin-top:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Universal Accessories (All 56 Hairstyles)</span>
            <span class="batch-section-sub">Toggle Anytime</span>
          </div>
          <div class="saree-inspect-row" style="flex-wrap:wrap;gap:6px;">${accButtonsHtml}</div>
        </div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'sports_activewear') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch21Cards = renderBatchCards(BATCH_21_SPORTS_ACTIVEWEAR);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">SPORTS &amp; ACTIVEWEAR</span>
          <span class="batch-section-sub">Batch 21 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch21Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'nightwear_loungewear') {
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const batch22Cards = renderBatchCards(BATCH_22_NIGHTWEAR_LOUNGEWEAR);

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">NIGHTWEAR &amp; LOUNGEWEAR</span>
          <span class="batch-section-sub">Batch 22 · 6 Unique Designs</span>
        </div>
        <div class="saree-batch-grid">${batch22Cards}</div>
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'traditional_blouses' || this.wardrobeTab === 'designer_blouses') {
      const isDesignerTab = this.wardrobeTab === 'designer_blouses';
      const activeBatchItem = CLOTHING_BATCH_BY_ID.get(w.top);
      const isBlouseActive = isDesignerTab ? BATCH_24_BLOUSE_IDS.has(w.top) : BATCH_23_BLOUSE_IDS.has(w.top);
      const isAnyBatchWorn = Boolean(activeBatchItem) || w.top === 'saree_royal_gold';
      const blouseCards = renderBatchCards(isDesignerTab ? BATCH_24_DESIGNER_BLOUSES : BATCH_23_TRADITIONAL_BLOUSES);
      const pairedId = ALL_BLOUSE_IDS.has(w.top) && COMPATIBLE_BLOUSE_PAIR_IDS.has(w.bottom) ? w.bottom : '';
      const pairedMeta = pairedId ? CLOTHING_BATCH_BY_ID.get(pairedId) : undefined;

      const pairPresets = [
        { id: 'ref_skirt', label: 'Cream Drape (Solo)' },
        { id: 'saree_kerala_01_kasavu', label: 'Kerala Kasavu' },
        { id: 'saree_kerala_02_set', label: 'Kerala Set Saree' },
        { id: 'saree_silk_01_kanchipuram', label: 'Kanchipuram Silk' },
        { id: 'saree_silk_02_mysore', label: 'Mysore Silk' },
        { id: 'saree_silk_04_temple_border', label: 'Temple Silk' },
        { id: 'pavada_kerala_01_traditional', label: 'Kerala Pavada' },
        { id: 'halfsaree_02_kerala_kasavu', label: 'Half Saree' },
        { id: 'lehenga_01_circular', label: 'Circular Lehenga' },
      ];

      const pairRowHtml = isBlouseActive
        ? `
        <div class="saree-inspect-box" style="margin-top:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Pair With Traditional Outfit</span>
            <span class="batch-section-sub">${pairedMeta ? pairedMeta.name : 'Cream Drape'}</span>
          </div>
          <div class="saree-inspect-row">
            ${pairPresets
              .map((p) => {
                const isOn = (p.id === 'ref_skirt' && !pairedId) || pairedId === p.id;
                return `<button class="saree-mini-btn interactive ${isOn ? 'active' : ''}" data-blouse-pair="${p.id}" style="${isOn ? 'background:rgba(242,196,100,0.34);border-color:#f6d58e;color:#fff8e6;' : ''}">${p.label}${isOn ? ' ✓' : ''}</button>`;
              })
              .join('')}
          </div>
        </div>`
        : '';

      const sectionTitle = isDesignerTab
        ? 'TRADITIONAL CLOTHING → DESIGNER &amp; SPECIAL BLOUSES'
        : 'TRADITIONAL CLOTHING → TRADITIONAL BLOUSES';
      const sectionSub = isDesignerTab ? 'Batch 24 · 6 Unique Designs' : 'Batch 23 · 6 Unique Designs';

      customBodyHtml = `
        ${
          isAnyBatchWorn
            ? `<button class="saree-restore-btn interactive" id="wardrobe-restore-default">↺ Preview Default Outfit</button>`
            : ''
        }
        <div class="batch-section-head">
          <span class="batch-section-title">${sectionTitle}</span>
          <span class="batch-section-sub">${sectionSub}</span>
        </div>
        <div class="saree-batch-grid">${blouseCards}</div>
        ${pairRowHtml}
        ${renderInspectBox(activeBatchItem)}
      `;
    } else if (this.wardrobeTab === 'traditional_footwear') {
      const activeFwItem = FOOTWEAR_BATCH_BY_ID.get(w.footwear);
      const isBarefoot = w.footwear === 'barefoot';
      const isDefaultSneakers = w.footwear === LOBBY_DEFAULT_OUTFIT.footwear;

      const fwCards = FOOTWEAR_BATCH_A_TRADITIONAL.map((fw) => {
        const isSelected = w.footwear === fw.id;
        const isSaved = savedW.footwear === fw.id;
        const bgX = (fw.thumbCol / 2) * 100;
        const bgY = fw.thumbRow * 100;
        const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
        const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
        return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="footwear" data-id="${fw.id}" data-locked="0" data-req-level="1" data-item-name="${fw.name}">
          <div class="saree-thumb ${fw.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">${fw.code}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${fw.name}</div>
          <div class="item-tag">${fw.subtitle} · ${fw.materialLabel}</div>
        </button>`;
      }).join('');

      const fwInspectBox = `
        <div class="saree-inspect-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:12px;">3D Footwear Inspection &amp; Motion</span>
            <span class="batch-section-sub">${activeFwItem ? activeFwItem.materialLabel : isBarefoot ? 'Barefoot' : 'Drag 360°'}</span>
          </div>
          ${activeFwItem ? `<div style="font-size:11px;color:#eadfcd;line-height:1.35;">${activeFwItem.description}</div>` : ''}
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_front">Front</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_side">Side</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_back">Back</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_top">Top</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_34">3/4 Close-Up</button>
            <button class="saree-mini-btn interactive" data-saree-cam="saree_front">Full Body</button>
            <button class="saree-mini-btn interactive" data-saree-cam="rot_left">⟲</button>
            <button class="saree-mini-btn interactive" data-saree-cam="rot_right">⟳</button>
          </div>
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-saree-pose="idle">Idle</button>
            <button class="saree-mini-btn interactive" data-saree-pose="walk">Walk</button>
            <button class="saree-mini-btn interactive" data-saree-pose="turn">360° Turn</button>
            <button class="saree-mini-btn interactive" data-saree-pose="dance">Dance</button>
            <button class="saree-mini-btn interactive" data-saree-pose="sit">Sit</button>
          </div>
        </div>`;

      const outfitPairPresets = [
        { id: 'saree_kerala_01_kasavu', label: 'Kerala Kasavu' },
        { id: 'saree_silk_01_kanchipuram', label: 'Kanchipuram Silk' },
        { id: 'halfsaree_02_kerala_kasavu', label: 'Half Saree' },
        { id: 'pavada_kerala_01_traditional', label: 'Kerala Pavada' },
        { id: 'lehenga_06_bridal', label: 'Bridal Lehenga' },
        { id: 'anarkali_01_classic_flared', label: 'Anarkali' },
        { id: 'kurti_01_straight_cut', label: 'Kurti' },
      ];

      const outfitPairBox = `
        <div class="saree-inspect-box" style="margin-top:2px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Try With Traditional Outfit (Optional)</span>
            <span class="batch-section-sub">Mix &amp; Match</span>
          </div>
          <div class="saree-inspect-row">
            ${outfitPairPresets
              .map((p) => {
                const isOn = w.top === p.id;
                return `<button class="saree-mini-btn interactive ${isOn ? 'active' : ''}" data-fw-outfit="${p.id}" style="${isOn ? 'background:rgba(242,196,100,0.34);border-color:#f6d58e;color:#fff8e6;' : ''}">${p.label}${isOn ? ' ✓' : ''}</button>`;
              })
              .join('')}
          </div>
        </div>`;

      customBodyHtml = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button class="saree-restore-btn interactive" id="wardrobe-footwear-barefoot" style="${isBarefoot ? 'background:rgba(242,196,100,0.28);border-color:#f6d58e;' : ''}">
            ${isBarefoot ? '✓ Barefoot' : '✕ Remove Footwear'}
          </button>
          <button class="saree-restore-btn interactive" id="wardrobe-footwear-default" style="${isDefaultSneakers ? 'background:rgba(242,196,100,0.28);border-color:#f6d58e;' : ''}">
            ${isDefaultSneakers ? '✓ Default Sneakers' : '↺ White Sneakers'}
          </button>
        </div>
        <div class="batch-section-head">
          <span class="batch-section-title">TRADITIONAL INDIAN FOOTWEAR</span>
          <span class="batch-section-sub">Batch A · 6 Unique Pairs</span>
        </div>
        <div class="saree-batch-grid">${fwCards}</div>
        ${fwInspectBox}
        ${outfitPairBox}
      `;
    } else if (this.wardrobeTab === 'modern_footwear') {
      const activeFwItem = FOOTWEAR_BATCH_BY_ID.get(w.footwear);
      const isBarefoot = w.footwear === 'barefoot';
      const isDefaultSneakers = w.footwear === LOBBY_DEFAULT_OUTFIT.footwear;

      const fwCards = FOOTWEAR_BATCH_B_MODERN.map((fw) => {
        const isSelected = w.footwear === fw.id;
        const isSaved = savedW.footwear === fw.id;
        const bgX = (fw.thumbCol / 2) * 100;
        const bgY = fw.thumbRow * 100;
        const badgeClass = isSelected && isSaved ? 'worn' : isSelected ? 'preview' : '';
        const badgeLabel = isSelected && isSaved ? 'SAVED ✓' : isSelected ? 'PREVIEW' : isSaved ? 'SAVED' : 'TRY ON';
        return `
        <button class="saree-card interactive ${isSelected ? 'selected' : ''}" data-slot="footwear" data-id="${fw.id}" data-locked="0" data-req-level="1" data-item-name="${fw.name}">
          <div class="saree-thumb ${fw.thumbClass}" style="background-position:${bgX.toFixed(1)}% ${bgY.toFixed(1)}%;">
            <span class="saree-num-pill">${fw.code}</span>
            <span class="saree-thumb-badge ${badgeClass}">${badgeLabel}</span>
          </div>
          <div class="item-name">${fw.name}</div>
          <div class="item-tag">${fw.subtitle} · ${fw.materialLabel}</div>
        </button>`;
      }).join('');

      const fwInspectBox = `
        <div class="saree-inspect-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:12px;">3D Footwear Inspection &amp; Motion</span>
            <span class="batch-section-sub">${activeFwItem ? activeFwItem.materialLabel : isBarefoot ? 'Barefoot' : 'Drag 360°'}</span>
          </div>
          ${activeFwItem ? `<div style="font-size:11px;color:#eadfcd;line-height:1.35;">${activeFwItem.description}</div>` : ''}
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_front">Front</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_side">Side</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_back">Back</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_top">Top</button>
            <button class="saree-mini-btn interactive" data-saree-cam="footwear_34">3/4 Close-Up</button>
            <button class="saree-mini-btn interactive" data-saree-cam="saree_front">Full Body</button>
            <button class="saree-mini-btn interactive" data-saree-cam="rot_left">⟲</button>
            <button class="saree-mini-btn interactive" data-saree-cam="rot_right">⟳</button>
          </div>
          <div class="saree-inspect-row">
            <button class="saree-mini-btn interactive" data-saree-pose="idle">Idle</button>
            <button class="saree-mini-btn interactive" data-saree-pose="walk">Walk</button>
            <button class="saree-mini-btn interactive" data-saree-pose="turn">360° Turn</button>
            <button class="saree-mini-btn interactive" data-saree-pose="dance">Dance</button>
            <button class="saree-mini-btn interactive" data-saree-pose="sit">Sit</button>
          </div>
        </div>`;

      const modernPairPresets: Array<{ top: string; bottom?: string; label: string }> = [
        { top: 'casual_01_fitted_tshirt', bottom: 'jeans_01_skinny', label: 'Tee & Jeans' },
        { top: 'casual_04_crop_top', bottom: 'skirt_01_pleated_mini', label: 'Pleated Skirt' },
        { top: 'dress_17_04_sundress', label: 'Sundress' },
        { top: 'dress_18_01_bodycon', label: 'Bodycon Dress' },
        { top: 'dress_19_04_cocktail', label: 'Cocktail Dress' },
        { top: 'special_20_04_travel_comfort', label: 'Travel Outfit' },
        { top: 'sports_21_01_tshirt_trackpants', label: 'Activewear' },
      ];

      const modernPairBox = `
        <div class="saree-inspect-box" style="margin-top:2px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span class="batch-section-title" style="font-size:11.5px;">Try With Modern &amp; Western Outfit (Optional)</span>
            <span class="batch-section-sub">Mix &amp; Match</span>
          </div>
          <div class="saree-inspect-row">
            ${modernPairPresets
              .map((p) => {
                const isOn = w.top === p.top && (!p.bottom || w.bottom === p.bottom);
                return `<button class="saree-mini-btn interactive ${isOn ? 'active' : ''}" data-fw-outfit="${p.top}" ${p.bottom ? `data-fw-bottom="${p.bottom}"` : ''} style="${isOn ? 'background:rgba(242,196,100,0.34);border-color:#f6d58e;color:#fff8e6;' : ''}">${p.label}${isOn ? ' ✓' : ''}</button>`;
              })
              .join('')}
          </div>
        </div>`;

      customBodyHtml = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button class="saree-restore-btn interactive" id="wardrobe-footwear-barefoot" style="${isBarefoot ? 'background:rgba(242,196,100,0.28);border-color:#f6d58e;' : ''}">
            ${isBarefoot ? '✓ Barefoot' : '✕ Remove Footwear'}
          </button>
          <button class="saree-restore-btn interactive" id="wardrobe-footwear-default" style="${isDefaultSneakers ? 'background:rgba(242,196,100,0.28);border-color:#f6d58e;' : ''}">
            ${isDefaultSneakers ? '✓ Default Sneakers' : '↺ White Sneakers'}
          </button>
        </div>
        <div class="batch-section-head">
          <span class="batch-section-title">MODERN &amp; WESTERN FOOTWEAR</span>
          <span class="batch-section-sub">Batch B · 6 Unique Pairs</span>
        </div>
        <div class="saree-batch-grid">${fwCards}</div>
        ${fwInspectBox}
        ${modernPairBox}
      `;
    } else if (this.wardrobeTab === 'footwear') {
      itemsHtml = renderCards(WARDROBE_CATALOG.footwear, 'footwear', (id) => w.footwear === id, (id) => savedW.footwear === id);
    } else if (this.wardrobeTab === 'accessories') {
      itemsHtml = renderCards(
        WARDROBE_CATALOG.accessories,
        'accessory',
        (id) => w.accessories.includes(id),
        (id) => savedW.accessories.includes(id)
      );
    } else if (this.wardrobeTab === 'makeup') {
      itemsHtml = renderCards(WARDROBE_CATALOG.makeup, 'lipTint', (id) => w.lipTint === id, (id) => savedW.lipTint === id);
    }

    const bypassBanner = bypass
      ? `<div class="dev-bypass-banner"><span>🔓</span><span><strong>Bypass Active:</strong> All level-locked wardrobe items are unlocked.</span></div>`
      : '';

    const unsavedBanner = this.wardrobeDirty
      ? `<div class="wardrobe-preview-banner"><span>✨</span><span><strong>Previewing unsaved costume</strong> — click <strong>Save Costume</strong> below to keep it, or close to revert.</span></div>`
      : '';

    return `
      <aside class="wardrobe-drawer interactive" aria-label="Wardrobe Customisation">
        <div class="panel-header">
          <h2 class="panel-title">WARDROBE</h2>
          <button class="close-btn interactive" id="close-modal-btn" title="${this.wardrobeDirty ? 'Close & revert unsaved costume' : 'Close Wardrobe'}">✕</button>
        </div>
        <div class="panel-body" data-scroll-key="wardrobe:${this.wardrobeTab}">
          ${bypassBanner}
          ${unsavedBanner}
          <button class="hs-apply-btn interactive" id="open-beauty-studio-cta" style="display:flex;align-items:center;justify-content:center;gap:7px;font-size:13px;padding:11px 10px;background:linear-gradient(90deg,#d8488c,#f2a65a,#f6d58e);color:#1d0d1c;">
            <span>💄</span><span>FACE &amp; BEAUTY STUDIO</span>
          </button>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button class="hs-apply-btn interactive" id="open-hair-studio-cta" style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;padding:10px 8px;">
              <span>✨</span><span>HAIR STUDIO (56)</span>
            </button>
            <button class="hs-apply-btn interactive" id="open-acc-studio-cta" style="display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;padding:10px 8px;background:linear-gradient(90deg,#c99638,#f4d078);color:#201406;">
              <span>💎</span><span>JEWELLERY (62)</span>
            </button>
          </div>
          <div style="font-size:12px;color:var(--text-muted);">Tap any costume to preview on Sishna. Changes are only kept after you click <strong>Save Costume</strong>.</div>
          <div class="tab-strip">
            ${tabs
              .map(
                (t) => `<button class="tab-pill interactive ${this.wardrobeTab === t.id ? 'active' : ''}" data-wtab="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          ${customBodyHtml || `<div class="wardrobe-grid">${itemsHtml}</div>`}
        </div>
        <div class="hs-footer-actions">
          <button class="hs-cancel-btn interactive" id="wardrobe-cancel-btn">${this.wardrobeDirty ? 'Cancel' : 'Close'}</button>
          <button class="hs-apply-btn interactive" id="wardrobe-save-btn">${this.wardrobeDirty ? 'Save Costume ✓' : 'Save Costume'}</button>
        </div>
      </aside>
    `;
  }

  private buildHairStudioView(save: SavedGameState): string {
    const savedHairResolved = resolveHairId(save.wardrobe.hair);
    const activeEntry = HAIRSTYLE_BY_ID.get(this.hsDraftHair) ?? HAIRSTYLE_CATALOG[0];
    const query = this.hsSearch.trim().toLowerCase();

    const filtered = HAIRSTYLE_CATALOG.filter((h) => {
      if (this.hsCategory !== 'all' && h.category !== this.hsCategory) return false;
      if (query && !h.name.toLowerCase().includes(query) && !h.category.includes(query) && !String(h.num).includes(query)) {
        return false;
      }
      return true;
    });

    const compatAccList = activeEntry.compatibleAccessories
      .map((id) => HAIR_ACC_BY_ID.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const physicsLabel: Record<string, string> = {
      open: 'Flowing Open Hair',
      ponytail: 'Swinging Ponytail',
      braid: 'Weighted Pendulum Braid',
      bun: 'Stable Updo + Soft Wisps',
      short: 'Layered Short Swing',
    };

    const cardsHtml = filtered
      .map((h) => {
        const isPreview = h.id === this.hsDraftHair;
        const isWorn = h.id === savedHairResolved;
        const bgX = (h.thumbCol / 7) * 100;
        const bgY = (h.thumbRow / 6) * 100;
        const badge = isWorn ? 'WORN' : isPreview ? 'LIVE' : h.defaultAccessories.length > 0 ? '✿' : `#${h.num}`;
        return `
          <button class="hs-card interactive ${isPreview ? 'previewing' : ''}" data-hs-pick="${h.id}">
            <div class="hs-thumb" style="background-position:${bgX.toFixed(2)}% ${bgY.toFixed(2)}%;">
              <span class="hs-thumb-badge">${badge}</span>
            </div>
            <div class="hs-card-name">${h.name}</div>
            <div class="hs-card-sub">#${h.num} · ${h.batch}</div>
          </button>`;
      })
      .join('');

    const refLightboxHtml = this.hsRefZoom
      ? `
      <div class="hs-ref-lightbox interactive" id="hs-ref-lightbox">
        <div class="hs-ref-lightbox-card interactive">
          <div class="hs-head">
            <h2 class="hs-title">EXACT REFERENCE — #${activeEntry.num} ${activeEntry.name}</h2>
            <button class="close-btn interactive" id="hs-ref-lightbox-close" aria-label="Close Reference">✕</button>
          </div>
          <div style="padding:14px;background:#f4f2ef;display:flex;justify-content:center;">
            <img src="${activeEntry.refImageUrl}" alt="${activeEntry.name} Reference" style="max-width:100%;max-height:72dvh;object-fit:contain;border-radius:8px;" />
          </div>
        </div>
      </div>`
      : '';

    return `
      <div class="hair-studio-shell" aria-label="Sishna 3D Hair Studio">
        <div class="hair-studio-main">
          <!-- LEFT PANEL: Exact Reference Sheet, Style Spec, Search & Category Filter -->
          <aside class="hs-panel hs-left interactive">
            <div class="hs-head">
              <h2 class="hs-title">EXACT REFERENCE</h2>
              <button class="hs-cancel-btn interactive" id="hs-back-wardrobe" style="padding:5px 9px;font-size:11px;">← Wardrobe</button>
            </div>
            <div class="hs-body" data-scroll-key="hs:left">
              <div class="hs-ref-box interactive" id="hs-ref-zoom-btn" title="Click to enlarge 5-angle reference sheet">
                <div class="hs-ref-head">
                  <span class="hs-section-lbl">Original 5-View Reference</span>
                  <span class="hs-ref-zoom-pill">🔍 Enlarge</span>
                </div>
                <img class="hs-ref-img" src="${activeEntry.refImageUrl}" alt="Reference for ${activeEntry.name}" />
              </div>

              <div class="hs-info-box">
                <div class="hs-info-name">#${activeEntry.num} · ${activeEntry.name}</div>
                <div class="hs-info-meta">${activeEntry.batch} · ${activeEntry.category.toUpperCase()}</div>
                <div class="hs-info-meta">Physics: ${physicsLabel[activeEntry.physicsProfile] ?? 'Flowing Hair'}</div>
                <div class="hs-info-meta">Compatible Ornaments: ${compatAccList.map((a) => a.name).slice(0, 3).join(', ')}${compatAccList.length > 3 ? ` +${compatAccList.length - 3}` : ''}</div>
              </div>

              <input type="search" id="hs-search-input" class="hs-search interactive" placeholder="Search 56 hairstyles…" value="${this.hsSearch.replace(/"/g, '&quot;')}" />

              <div>
                <div class="hs-section-lbl" style="margin-bottom:5px;">Categories</div>
                <div class="hs-cat-list">
                  ${HAIR_CATEGORIES.map(
                    (c) => `<button class="hs-cat-btn interactive ${this.hsCategory === c.id ? 'active' : ''}" data-hs-cat="${c.id}">${c.label}</button>`
                  ).join('')}
                </div>
              </div>
            </div>
          </aside>

          <!-- RIGHT PANEL: Available Hairstyles, Accessories, Hair Colour & Apply/Cancel -->
          <aside class="hs-panel hs-right interactive">
            <div class="hs-head">
              <h2 class="hs-title">STYLES (${filtered.length}/56)</h2>
              <button class="close-btn interactive" id="hs-close-btn" aria-label="Close Hair Studio">✕</button>
            </div>
            <div class="hs-body" data-scroll-key="hs:right:${this.hsCategory}:${encodeURIComponent(this.hsSearch)}">
              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
                  <span class="hs-section-lbl">Hair Colour</span>
                  <span class="hs-info-meta">${HAIR_COLORS.find((c) => c.id === this.hsDraftColor)?.name ?? 'Natural Black'}</span>
                </div>
                <div class="hs-color-row">
                  ${HAIR_COLORS.map(
                    (col) => `<button class="hs-color-btn interactive ${this.hsDraftColor === col.id ? 'active' : ''}" data-hs-color="${col.id}" style="background:${col.swatch};" title="${col.name}" aria-label="${col.name}"></button>`
                  ).join('')}
                </div>
              </div>

              <div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
                  <span class="hs-section-lbl">Traditional Accessories</span>
                  ${this.hsDraftAcc.length > 0 ? '<button class="hs-cat-btn interactive" id="hs-clear-acc" style="padding:2px 7px;font-size:10px;">Clear All</button>' : ''}
                </div>
                <div class="hs-acc-grid">
                  ${compatAccList
                    .map((acc) => {
                      const on = this.hsDraftAcc.includes(acc.id);
                      const coord = JEWELLERY_THUMB_COORDS[acc.id];
                      const iconHtml = coord
                        ? `<span class="hs-acc-thumb" style="background-position:${((coord[0] / (JEWELLERY_ATLAS_COLS - 1)) * 100).toFixed(2)}% ${((coord[1] / (JEWELLERY_ATLAS_ROWS - 1)) * 100).toFixed(2)}%;"></span>`
                        : `<span class="hs-acc-dot" style="background:${acc.swatch};"></span>`;
                      return `<button class="hs-acc-chip interactive ${on ? 'active' : ''}" data-hs-acc="${acc.id}" title="${acc.tag}">
                        ${iconHtml}
                        <span>${acc.name}</span>
                      </button>`;
                    })
                    .join('')}
                </div>
              </div>

              <div class="hs-section-lbl">Select Live 3D Hairstyle</div>
              <div class="hs-cards-grid" data-scroll-anchor="1">${cardsHtml || '<div style="grid-column:1/-1;font-size:12px;color:var(--text-muted);padding:12px 0;">No hairstyles match your search.</div>'}</div>
            </div>
            <div class="hs-footer-actions">
              <button class="hs-cancel-btn interactive" id="hs-cancel-btn">Cancel</button>
              <button class="hs-apply-btn interactive" id="hs-apply-btn">Apply &amp; Save</button>
            </div>
          </aside>
        </div>

        <!-- BOTTOM BAR: Reference-Matched Camera Angles, Close-Up Zoom & Hair Physics Test -->
        <div class="hs-cam-bar interactive">
          <button class="hs-cam-btn interactive" data-hs-cam="rot_left">⟲</button>
          <button class="hs-cam-btn interactive" data-hs-cam="rot_right">⟳</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'front' ? 'active' : ''}" data-hs-cam="front">Front</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'left' ? 'active' : ''}" data-hs-cam="left">Left Side</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'right' ? 'active' : ''}" data-hs-cam="right">Right Side</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'back' ? 'active' : ''}" data-hs-cam="back">Back</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'three_quarter' ? 'active' : ''}" data-hs-cam="three_quarter">3/4 View</button>
          <button class="hs-cam-btn interactive ${this.hsCamPreset === 'closeup' ? 'active' : ''}" data-hs-cam="closeup">Close-Up</button>
          <button class="hs-cam-btn interactive" data-hs-cam="zoom_in">+</button>
          <button class="hs-cam-btn interactive" data-hs-cam="zoom_out">−</button>
          <button class="hs-cam-btn interactive ${this.hsPose === 'idle' ? 'active' : ''}" data-hs-pose="idle">Idle</button>
          <button class="hs-cam-btn interactive ${this.hsPose === 'walk' ? 'active' : ''}" data-hs-pose="walk">Walk</button>
          <button class="hs-cam-btn interactive ${this.hsPose === 'turn' ? 'active' : ''}" data-hs-pose="turn">Turn</button>
          <button class="hs-cam-btn interactive ${this.hsPose === 'dance' ? 'active' : ''}" data-hs-pose="dance">Dance</button>
        </div>
      </div>
      ${refLightboxHtml}
    `;
  }

  private jewelBgPos(id: string): string | null {
    const coord = JEWELLERY_THUMB_COORDS[id];
    if (!coord) return null;
    const x = (coord[0] / (JEWELLERY_ATLAS_COLS - 1)) * 100;
    const y = (coord[1] / (JEWELLERY_ATLAS_ROWS - 1)) * 100;
    return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
  }

  private buildAccessoryStudioView(save: SavedGameState): string {
    const query = this.accSearch.trim().toLowerCase();
    const activeHair = HAIRSTYLE_BY_ID.get(resolveHairId(save.wardrobe.hair));
    const compatHairAcc = new Set(activeHair?.compatibleAccessories ?? []);

    type AccDisplayItem = {
      id: string;
      name: string;
      tag: string;
      swatch: string;
      kind: 'hair' | 'jewel';
      slot?: string;
      compatible?: boolean;
      focusCam: string;
      customThumb?: { atlasUrl: string; col: number; row: number };
    };

    const allItems: AccDisplayItem[] = [];
    const addHairItems = (filterStyle?: 'traditional' | 'modern') => {
      const modernHairIds = new Set(['acc_decorative_pins', 'acc_decorative_hairpins', 'acc_crystal_hair_clip', 'acc_floral_hair_pins']);
      for (const h of HAIR_ACCESSORIES) {
        const isModern = modernHairIds.has(h.id);
        if (filterStyle === 'traditional' && isModern) continue;
        if (filterStyle === 'modern' && !isModern) continue;
        allItems.push({
          id: h.id,
          name: h.name,
          tag: compatHairAcc.has(h.id) ? h.tag : `${h.tag} · Other Hairstyle`,
          swatch: h.swatch,
          kind: 'hair',
          compatible: compatHairAcc.has(h.id),
          focusCam: 'front',
        });
      }
    };

    const addJewelItems = (pred: (j: (typeof JEWELLERY_CATALOG)[number]) => boolean) => {
      for (const j of JEWELLERY_CATALOG) {
        if (!pred(j)) continue;
        allItems.push({
          id: j.id,
          name: j.name,
          tag: j.tag,
          swatch: j.swatch,
          kind: 'jewel',
          slot: j.slot,
          compatible: true,
          focusCam: j.focusCam,
          customThumb: j.customThumb,
        });
      }
    };

    if (this.accCategory === 'hats_bags') {
      addJewelItems((j) => j.slot === 'hat' || j.slot === 'backpack' || j.slot === 'handbag' || j.slot === 'scarf');
    } else if (this.accCategory === 'hair_acc') addHairItems();
    else if (this.accCategory === 'necklaces') addJewelItems((j) => j.slot === 'necklace');
    else if (this.accCategory === 'earrings') addJewelItems((j) => j.slot === 'earrings');
    else if (this.accCategory === 'bangles') addJewelItems((j) => j.slot === 'wrist' || j.slot === 'armlet');
    else if (this.accCategory === 'rings') addJewelItems((j) => j.slot === 'ring');
    else if (this.accCategory === 'anklets') addJewelItems((j) => j.slot === 'anklet' || j.slot === 'waist');
    else if (this.accCategory === 'traditional') {
      addJewelItems((j) => j.style === 'traditional');
      addHairItems('traditional');
    } else if (this.accCategory === 'modern') {
      addJewelItems((j) => j.style === 'modern');
      addHairItems('modern');
    }

    const filtered = allItems.filter(
      (it) => !query || it.name.toLowerCase().includes(query) || it.tag.toLowerCase().includes(query)
    );

    const activeCount = this.accDraftHairAcc.length + this.accDraftJewellery.length;

    const cardsHtml = filtered
      .map((item) => {
        const isOn =
          item.kind === 'hair'
            ? this.accDraftHairAcc.includes(item.id)
            : this.accDraftJewellery.includes(item.id);
        const dimStyle = item.compatible === false ? 'opacity:0.58;' : '';
        const bgPos = this.jewelBgPos(item.id);
        const previewHtml = item.customThumb
          ? `<div class="jw-thumb" style="background-image:url('${item.customThumb.atlasUrl}');background-size:200% 200%;background-position:${item.customThumb.col * 100}% ${item.customThumb.row * 100}%;">
               <span class="jw-badge ${isOn ? 'worn' : ''}">${isOn ? 'WORN ✓' : '3D'}</span>
             </div>`
          : bgPos
            ? `<div class="jw-thumb" style="background-position:${bgPos};">
                 <span class="jw-badge ${isOn ? 'worn' : ''}">${isOn ? 'WORN ✓' : '3D'}</span>
               </div>`
            : `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                 <span class="swatch-dot" style="background:${item.swatch};width:22px;height:22px;"></span>
                 <span class="jw-badge ${isOn ? 'worn' : ''}" style="position:static;">${isOn ? 'WORN ✓' : '3D'}</span>
               </div>`;
        return `
          <button class="hs-card interactive ${isOn ? 'previewing' : ''}" data-acc-pick="${item.id}" data-acc-kind="${item.kind}" data-acc-cam="${item.focusCam}" style="${dimStyle}">
            ${previewHtml}
            <div class="hs-card-name">${item.name}</div>
            <div class="hs-card-sub">${item.tag}</div>
          </button>`;
      })
      .join('');

    return `
      <div class="hair-studio-shell" aria-label="Sishna 3D Jewellery & Accessories Studio">
        <div class="hair-studio-main">
          <!-- LEFT PANEL: 9 Categories, Search & Curated Look Combinations -->
          <aside class="hs-panel hs-left interactive">
            <div class="hs-head">
              <h2 class="hs-title">JEWELLERY &amp; ACC.</h2>
              <button class="hs-cancel-btn interactive" id="acc-back-wardrobe" style="padding:5px 9px;font-size:11px;">← Wardrobe</button>
            </div>
            <div class="hs-body" data-scroll-key="acc:left">
              <input type="search" id="acc-search-input" class="hs-search interactive" placeholder="Search 66 3D accessories…" value="${this.accSearch.replace(/"/g, '&quot;')}" />

              <div>
                <div class="hs-section-lbl" style="margin-bottom:6px;">9 Accessory Categories</div>
                <div class="hs-cat-list">
                  ${ACCESSORY_STUDIO_CATEGORIES.map(
                    (c) => `<button class="hs-cat-btn interactive ${this.accCategory === c.id ? 'active' : ''}" data-acc-cat="${c.id}">${c.label}</button>`
                  ).join('')}
                </div>
              </div>

              <div>
                <div class="hs-section-lbl" style="margin-bottom:6px;">Complete Look Combinations</div>
                <div style="display:flex;flex-direction:column;gap:7px;">
                  ${JEWELLERY_LOOK_PRESETS.map((p) => {
                    const previewIds = [...p.jewellery.slice(0, 4), ...p.hairAccessories.slice(0, 2)].slice(0, 5);
                    const thumbsHtml = previewIds
                      .map((id) => {
                        const pos = this.jewelBgPos(id);
                        return pos ? `<span class="jw-mini-thumb" style="background-position:${pos};"></span>` : '';
                      })
                      .join('');
                    return `
                    <button class="hs-info-box interactive bs-preset-card" data-acc-preset="${p.id}">
                      <div class="hs-info-name" style="font-size:12px;">✨ ${p.name}</div>
                      <div class="jw-preset-thumbs">${thumbsHtml}</div>
                      <div class="hs-info-meta" style="font-size:10.5px;">${p.desc}</div>
                    </button>`;
                  }).join('')}
                </div>
              </div>
            </div>
          </aside>

          <!-- RIGHT PANEL: Live 3D Selectable Jewellery Items + Apply/Cancel -->
          <aside class="hs-panel hs-right interactive">
            <div class="hs-head">
              <h2 class="hs-title">${ACCESSORY_STUDIO_CATEGORIES.find((c) => c.id === this.accCategory)?.label.toUpperCase() ?? 'ACCESSORIES'} (${filtered.length})</h2>
              <button class="close-btn interactive" id="acc-close-btn" aria-label="Close Jewellery Studio">✕</button>
            </div>
            <div class="hs-body" data-scroll-key="acc:right:${this.accCategory}:${encodeURIComponent(this.accSearch)}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <span class="hs-section-lbl">Worn on Sishna: ${activeCount} item${activeCount === 1 ? '' : 's'}</span>
                ${activeCount > 0 ? '<button class="hs-cat-btn interactive" id="acc-clear-all" style="padding:3px 8px;font-size:10.5px;">Remove All</button>' : ''}
              </div>
              <div class="hs-cards-grid">${cardsHtml || '<div style="grid-column:1/-1;font-size:12px;color:var(--text-muted);padding:12px 0;">No accessories match your search.</div>'}</div>
            </div>
            <div class="hs-footer-actions">
              <button class="hs-cancel-btn interactive" id="acc-cancel-btn">Cancel</button>
              <button class="hs-apply-btn interactive" id="acc-apply-btn">Apply &amp; Save</button>
            </div>
          </aside>
        </div>

        <!-- BOTTOM BAR: Close-Up Body Focus Cameras, 360° Rotation & Animation Verification -->
        <div class="hs-cam-bar interactive">
          <button class="hs-cam-btn interactive" data-acc-cam-btn="rot_left">⟲</button>
          <button class="hs-cam-btn interactive" data-acc-cam-btn="rot_right">⟳</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'face' ? 'active' : ''}" data-acc-cam-btn="face">Face &amp; Ears</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'neck' ? 'active' : ''}" data-acc-cam-btn="neck">Neck</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'front' ? 'active' : ''}" data-acc-cam-btn="front">Hair</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'wrists' ? 'active' : ''}" data-acc-cam-btn="wrists">Wrists</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'ankles' ? 'active' : ''}" data-acc-cam-btn="ankles">Ankles</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'full' ? 'active' : ''}" data-acc-cam-btn="full">Full Body</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'left' ? 'active' : ''}" data-acc-cam-btn="left">Side</button>
          <button class="hs-cam-btn interactive ${this.accCamPreset === 'back' ? 'active' : ''}" data-acc-cam-btn="back">Back</button>
          <button class="hs-cam-btn interactive" data-acc-cam-btn="zoom_in">+</button>
          <button class="hs-cam-btn interactive" data-acc-cam-btn="zoom_out">−</button>
          <button class="hs-cam-btn interactive ${this.accPose === 'idle' ? 'active' : ''}" data-acc-pose="idle">Idle</button>
          <button class="hs-cam-btn interactive ${this.accPose === 'walk' ? 'active' : ''}" data-acc-pose="walk">Walk</button>
          <button class="hs-cam-btn interactive ${this.accPose === 'dance' ? 'active' : ''}" data-acc-pose="dance">Dance</button>
        </div>
      </div>
    `;
  }

  private bindWardrobeEvents(save: SavedGameState): void {
    if (this.hairStudioActive) {
      this.bindHairStudioEvents(save);
      return;
    }
    if (this.accessoryStudioActive) {
      this.bindAccessoryStudioEvents(save);
      return;
    }
    if (this.beautyStudioActive) {
      bindBeautyStudioEvents(this.root, {
        onSelectCategory: (cat) => {
          this.audio.playClick();
          this.bsCategory = cat;
          this.render();
        },
        onPatchDraft: (patch, rerender = true) => {
          if (rerender) this.audio.playClick();
          this.bsComparingOriginal = false;
          this.bsDraft = { ...this.bsDraft, ...patch };
          this.cb.onBeautyPreview(this.bsDraft);
          if (rerender) this.render();
        },
        onResetCategory: () => {
          this.audio.playClick();
          this.bsComparingOriginal = false;
          this.bsDraft = { ...this.bsDraft, ...resetBeautyCategoryPatch(this.bsCategory) };
          this.cb.onBeautyPreview(this.bsDraft);
          this.showToast('Category reset to Default Sishna');
          this.render();
        },
        onResetDefaultSishna: () => {
          this.audio.playChime();
          this.bsComparingOriginal = false;
          this.bsDraft = cloneBeautyState(DEFAULT_BEAUTY_STATE);
          this.cb.onBeautyPreview(this.bsDraft);
          this.showToast('Restored Original Approved Sishna Face');
          this.render();
        },
        onToggleCompare: () => {
          this.audio.playClick();
          this.bsComparingOriginal = !this.bsComparingOriginal;
          this.cb.onBeautyPreview(this.bsComparingOriginal ? DEFAULT_BEAUTY_STATE : this.bsDraft);
          this.render();
        },
        onCamera: (action) => {
          this.audio.playClick();
          if (['closeup', 'face_left', 'face_right', 'face_34', 'face_macro'].includes(action)) {
            this.bsCamPreset = action;
            this.render();
          }
          this.cb.onHairStudioCamera(action);
        },
        onExpression: (expr) => {
          this.audio.playClick();
          this.bsExpression = expr;
          this.cb.onExpressionChange(expr);
          this.render();
        },
        onUpdateLookName: (val) => {
          this.bsLookNameInput = val;
        },
        onSaveLook: (name) => {
          this.audio.playSuccess();
          const nextLook: SavedBeautyLook = {
            id: `look_${Date.now()}`,
            name,
            createdAt: Date.now(),
            state: cloneBeautyState(this.bsDraft),
          };
          const looks = [nextLook, ...(save.savedBeautyLooks ?? [])].slice(0, 12);
          this.cb.onSaveBeautyLooks(looks);
          this.bsLookNameInput = '';
          this.showToast(`Saved look "${name}"`);
          this.render();
        },
        onLoadLook: (lookId) => {
          const found = (save.savedBeautyLooks ?? []).find((l) => l.id === lookId);
          if (!found) return;
          this.audio.playChime();
          this.bsComparingOriginal = false;
          this.bsDraft = hydrateBeautyState(found.state);
          this.cb.onBeautyPreview(this.bsDraft);
          this.showToast(`Loaded "${found.name}"`);
          this.render();
        },
        onDeleteLook: (lookId) => {
          this.audio.playClick();
          const looks = (save.savedBeautyLooks ?? []).filter((l) => l.id !== lookId);
          this.cb.onSaveBeautyLooks(looks);
          this.render();
        },
        onJumpHairStudio: () => {
          this.audio.playChime();
          this.openHairStudio();
        },
        onJumpAccessoryStudio: () => {
          this.audio.playChime();
          this.openAccessoryStudio('earrings');
        },
        onApply: () => {
          this.audio.playSuccess();
          const next: WardrobeState = {
            ...save.wardrobe,
            hairAccessories: [...(save.wardrobe.hairAccessories ?? [])],
            accessories: [...save.wardrobe.accessories],
            beauty: cloneBeautyState(this.bsDraft),
          };
          this.cb.onWardrobeChange(next);
          this.exitBeautyStudio(false);
          this.activeModal = 'none';
          this.cb.onModalChange('none');
          this.showToast('Face & beauty styling saved to Sishna!');
          this.render();
        },
        onCancel: () => {
          this.audio.playClick();
          this.exitBeautyStudio(true);
          this.wardrobeTab = 'tops';
          this.render();
        },
        onClose: () => {
          this.audio.playClick();
          this.exitBeautyStudio(true);
          this.activeModal = 'none';
          this.cb.onModalChange('none');
          this.render();
        },
      });
      return;
    }

    this.beginWardrobeDraft();
    const current = this.wardrobeDraft ?? this.cloneWardrobe(save.wardrobe);
    this.root.querySelector('#open-beauty-studio-cta')?.addEventListener('click', () => {
      this.audio.playChime();
      this.openBeautyStudio('makeup_presets');
    });
    this.root.querySelector('#open-hair-studio-cta')?.addEventListener('click', () => {
      this.audio.playChime();
      this.openHairStudio();
    });
    this.root.querySelector('#open-acc-studio-cta')?.addEventListener('click', () => {
      this.audio.playChime();
      this.openAccessoryStudio('earrings');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-wtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const nextTab = btn.dataset.wtab as WardrobeTab;
        if (nextTab === 'makeup') {
          this.openBeautyStudio('makeup_presets');
          return;
        }
        if (nextTab === 'hair') {
          this.openHairStudio();
          return;
        }
        if (nextTab === 'accessories') {
          this.openAccessoryStudio('earrings');
          return;
        }
        this.wardrobeTab = nextTab;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.locked === '1') {
          this.audio.playError();
          const reqLevel = btn.dataset.reqLevel ?? '2';
          const itemName = btn.dataset.itemName ?? 'This item';
          this.showToast(`${itemName} unlocks at Level ${reqLevel}`);
          return;
        }

        const slot = btn.dataset.slot!;
        const id = btn.dataset.id!;
        const next: WardrobeState = this.cloneWardrobe(this.wardrobeDraft ?? current);

        if (slot === 'hair') next.hair = id;
        else if (slot === 'top') {
          if (BATCH_BOTTOM_IDS.has(next.top) && id.startsWith('top_')) {
            next.bottom = next.top;
          } else if (ALL_BLOUSE_IDS.has(id) && COMPATIBLE_BLOUSE_PAIR_IDS.has(next.top)) {
            // Preserve the currently worn saree/pavada/half-saree/lehenga underneath the newly chosen Batch 23/24 blouse!
            next.bottom = next.top;
          }
          next.top = id;
          const batchMeta = CLOTHING_BATCH_BY_ID.get(id);
          if (batchMeta?.batchId === 'batch_20_special_travel') {
            const b20AccPool = new Set(['acc_straw_sun_hat', 'acc_black_backpack', 'acc_black_handbag', 'acc_plaid_scarf']);
            next.accessories = next.accessories.filter((a) => !b20AccPool.has(a));
            if (batchMeta.recommendedAccessories) {
              for (const accId of batchMeta.recommendedAccessories) {
                if (!next.accessories.includes(accId)) next.accessories.push(accId);
              }
            }
          }
        } else if (slot === 'bottom') {
          next.bottom = id;
          if (
            next.top === 'dress_starlight_gown' ||
            next.top === 'saree_royal_gold' ||
            CLOTHING_BATCH_IDS.has(next.top)
          ) {
            next.top = 'top_maroon_kurti';
          }
        } else if (slot === 'footwear') next.footwear = id;
        else if (slot === 'lipTint') next.lipTint = id;
        else if (slot === 'accessory') {
          if (next.accessories.includes(id)) {
            next.accessories = next.accessories.filter((a) => a !== id);
          } else {
            next.accessories.push(id);
          }
        }

        this.wardrobeDraft = next;
        this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
        this.audio.playChime();
        this.cb.onWardrobePreview(next);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-blouse-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pairId = btn.dataset.blousePair!;
        const next: WardrobeState = this.cloneWardrobe(this.wardrobeDraft ?? current);
        if (!ALL_BLOUSE_IDS.has(next.top)) return;
        next.bottom = pairId === 'ref_skirt' ? LOBBY_DEFAULT_OUTFIT.bottom : pairId;
        this.wardrobeDraft = next;
        this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
        this.audio.playChime();
        this.cb.onWardrobePreview(next);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-jeans-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pairTop = btn.dataset.jeansPair!;
        const next: WardrobeState = this.cloneWardrobe(this.wardrobeDraft ?? current);
        const activeBottom = BATCH_BOTTOM_IDS.has(next.top)
          ? next.top
          : BATCH_BOTTOM_IDS.has(next.bottom)
            ? next.bottom
            : '';
        if (!activeBottom) return;
        if (pairTop === 'ref_tank') {
          next.top = activeBottom;
        } else {
          next.top = pairTop;
          next.bottom = activeBottom;
        }
        this.wardrobeDraft = next;
        this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
        this.audio.playChime();
        this.cb.onWardrobePreview(next);
        this.render();
      });
    });

    this.root.querySelector('#wardrobe-restore-default')?.addEventListener('click', () => {
      this.audio.playChime();
      const base = this.wardrobeDraft ?? current;
      const next: WardrobeState = {
        ...this.cloneWardrobe(base),
        top: LOBBY_DEFAULT_OUTFIT.top,
        bottom: LOBBY_DEFAULT_OUTFIT.bottom,
      };
      this.wardrobeDraft = next;
      this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
      this.cb.onWardrobePreview(next);
      this.showToast('Previewing default outfit — click Save Costume to keep');
      this.render();
    });

    this.root.querySelector('#wardrobe-footwear-barefoot')?.addEventListener('click', () => {
      this.audio.playClick();
      const next: WardrobeState = {
        ...this.cloneWardrobe(this.wardrobeDraft ?? current),
        footwear: 'barefoot',
      };
      this.wardrobeDraft = next;
      this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
      this.cb.onWardrobePreview(next);
      this.showToast('Footwear removed (Barefoot) — click Save Costume to keep');
      this.render();
    });

    this.root.querySelector('#wardrobe-footwear-default')?.addEventListener('click', () => {
      this.audio.playChime();
      const next: WardrobeState = {
        ...this.cloneWardrobe(this.wardrobeDraft ?? current),
        footwear: LOBBY_DEFAULT_OUTFIT.footwear,
      };
      this.wardrobeDraft = next;
      this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
      this.cb.onWardrobePreview(next);
      this.showToast('Previewing Classic White Sneakers — click Save Costume to keep');
      this.render();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-fw-outfit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const outfitId = btn.dataset.fwOutfit!;
        const bottomId = btn.dataset.fwBottom;
        const base = this.cloneWardrobe(this.wardrobeDraft ?? current);
        const next: WardrobeState = {
          ...base,
          top: outfitId,
          ...(bottomId ? { bottom: bottomId } : {}),
        };
        this.wardrobeDraft = next;
        this.wardrobeDirty = this.isWardrobeDraftDirty(next, save.wardrobe);
        this.audio.playChime();
        this.cb.onWardrobePreview(next);
        this.render();
      });
    });

    this.root.querySelector('#wardrobe-save-btn')?.addEventListener('click', () => {
      const committed = this.cloneWardrobe(this.wardrobeDraft ?? save.wardrobe);
      const changed = this.isWardrobeDraftDirty(committed, save.wardrobe);
      this.wardrobeDraft = null;
      this.wardrobeDirty = false;
      this.audio.playSuccess();
      if (changed) {
        this.cb.onWardrobeChange(committed);
        this.showToast('Costume saved to Sishna!');
      } else {
        this.showToast('Current costume is already saved');
      }
      this.activeModal = 'none';
      this.cb.onModalChange('none');
      this.render();
    });

    this.root.querySelector('#wardrobe-cancel-btn')?.addEventListener('click', () => {
      this.audio.playClick();
      this.setActiveModal('none');
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-saree-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const cam = btn.dataset.sareeCam!;
        this.cb.onHairStudioCamera(cam);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-saree-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const pose = btn.dataset.sareePose as AnimationMode;
        this.cb.onHairStudioPose(pose);
      });
    });
  }

  private bindHairStudioEvents(save: SavedGameState): void {
    const searchEl = this.root.querySelector<HTMLInputElement>('#hs-search-input');
    searchEl?.addEventListener('input', () => {
      this.hsSearch = searchEl.value;
      const pos = searchEl.selectionStart ?? this.hsSearch.length;
      this.render();
      const nextInput = this.root.querySelector<HTMLInputElement>('#hs-search-input');
      if (nextInput) {
        nextInput.focus({ preventScroll: true });
        nextInput.setSelectionRange(pos, pos);
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.hsCategory = btn.dataset.hsCat as 'all' | HairCategory;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.hsDraftColor = btn.dataset.hsColor!;
        this.cb.onHairPreview(this.hsDraftHair, this.hsDraftColor, this.hsDraftAcc);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playChime();
        const nextId = btn.dataset.hsPick!;
        const entry = HAIRSTYLE_BY_ID.get(nextId);
        this.hsDraftHair = nextId;
        if (entry) {
          // If the chosen style has signature traditional ornaments (e.g. Mullappoo/Rakodi/Roses), preview them automatically!
          if (entry.defaultAccessories.length > 0) {
            this.hsDraftAcc = [...entry.defaultAccessories];
          } else {
            // Keep only accessories compatible with the newly selected hairstyle structure
            this.hsDraftAcc = this.hsDraftAcc.filter((a) => entry.compatibleAccessories.includes(a));
          }
        }
        this.cb.onHairPreview(this.hsDraftHair, this.hsDraftColor, this.hsDraftAcc);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-acc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const accId = btn.dataset.hsAcc!;
        if (this.hsDraftAcc.includes(accId)) {
          this.hsDraftAcc = this.hsDraftAcc.filter((a) => a !== accId);
        } else {
          this.hsDraftAcc = [...this.hsDraftAcc, accId];
        }
        this.cb.onHairPreview(this.hsDraftHair, this.hsDraftColor, this.hsDraftAcc);
        this.render();
      });
    });

    this.root.querySelector('#hs-clear-acc')?.addEventListener('click', () => {
      this.audio.playClick();
      this.hsDraftAcc = [];
      this.cb.onHairPreview(this.hsDraftHair, this.hsDraftColor, this.hsDraftAcc);
      this.render();
    });

    this.root.querySelector('#hs-ref-zoom-btn')?.addEventListener('click', () => {
      this.audio.playClick();
      this.hsRefZoom = true;
      this.render();
    });
    this.root.querySelector('#hs-ref-lightbox-close')?.addEventListener('click', () => {
      this.audio.playClick();
      this.hsRefZoom = false;
      this.render();
    });
    this.root.querySelector('#hs-ref-lightbox')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.audio.playClick();
        this.hsRefZoom = false;
        this.render();
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const act = btn.dataset.hsCam!;
        if (['front', 'left', 'right', 'back', 'three_quarter', 'closeup'].includes(act)) {
          this.hsCamPreset = act;
          this.render();
        }
        this.cb.onHairStudioCamera(act);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-hs-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.hsPose = btn.dataset.hsPose as AnimationMode;
        this.cb.onHairStudioPose(this.hsPose);
        this.render();
      });
    });

    this.root.querySelector('#hs-apply-btn')?.addEventListener('click', () => {
      this.audio.playSuccess();
      const next: WardrobeState = {
        ...save.wardrobe,
        hair: this.hsDraftHair,
        hairColor: this.hsDraftColor,
        hairAccessories: [...this.hsDraftAcc],
        accessories: [...save.wardrobe.accessories],
      };
      this.cb.onWardrobeChange(next);
      this.exitHairStudio(false);
      this.activeModal = 'none';
      this.cb.onModalChange('none');
      this.showToast('Hairstyle & accessories saved to Sishna!');
      this.render();
    });

    const cancelHandler = () => {
      this.audio.playClick();
      this.exitHairStudio(true);
      this.wardrobeTab = 'tops';
      this.render();
    };
    this.root.querySelector('#hs-cancel-btn')?.addEventListener('click', cancelHandler);
    this.root.querySelector('#hs-back-wardrobe')?.addEventListener('click', cancelHandler);
    this.root.querySelector('#hs-close-btn')?.addEventListener('click', () => {
      this.audio.playClick();
      this.exitHairStudio(true);
      this.activeModal = 'none';
      this.cb.onModalChange('none');
      this.render();
    });
  }

  private bindAccessoryStudioEvents(save: SavedGameState): void {
    const searchEl = this.root.querySelector<HTMLInputElement>('#acc-search-input');
    searchEl?.addEventListener('input', () => {
      this.accSearch = searchEl.value;
      const pos = searchEl.selectionStart ?? this.accSearch.length;
      this.render();
      const nextInput = this.root.querySelector<HTMLInputElement>('#acc-search-input');
      if (nextInput) {
        nextInput.focus({ preventScroll: true });
        nextInput.setSelectionRange(pos, pos);
      }
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-acc-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const cat = btn.dataset.accCat as AccessoryStudioCategory;
        this.accCategory = cat;
        const autoCam =
          cat === 'necklaces'
            ? 'neck'
            : cat === 'earrings'
              ? 'face'
              : cat === 'hair_acc'
                ? 'front'
                : cat === 'bangles' || cat === 'rings'
                  ? 'wrists'
                  : cat === 'anklets'
                    ? 'ankles'
                    : 'full';
        this.accCamPreset = autoCam;
        this.cb.onHairStudioCamera(autoCam);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-acc-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = JEWELLERY_LOOK_PRESETS.find((p) => p.id === btn.dataset.accPreset);
        if (!preset) return;
        this.audio.playChime();
        this.accDraftHairAcc = [...preset.hairAccessories];
        this.accDraftJewellery = [...preset.jewellery];
        this.cb.onAccessoryPreview(this.accDraftHairAcc, this.accDraftJewellery);
        this.showToast(`Previewing ${preset.name} Look — Mix & Match freely!`);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-acc-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playChime();
        const id = btn.dataset.accPick!;
        const kind = btn.dataset.accKind as 'hair' | 'jewel';
        const focusCam = btn.dataset.accCam;

        if (kind === 'hair') {
          if (this.accDraftHairAcc.includes(id)) {
            this.accDraftHairAcc = this.accDraftHairAcc.filter((a) => a !== id);
          } else {
            this.accDraftHairAcc = [...this.accDraftHairAcc, id];
          }
        } else {
          const meta = JEWELLERY_BY_ID.get(id);
          if (this.accDraftJewellery.includes(id)) {
            this.accDraftJewellery = this.accDraftJewellery.filter((a) => a !== id);
          } else {
            // Single-slot replacement for necklaces, earrings, waist, armlet; free stacking for wrist/ring/anklet
            const exclusiveSlots = new Set(['necklace', 'earrings', 'waist', 'armlet']);
            if (meta && exclusiveSlots.has(meta.slot)) {
              this.accDraftJewellery = this.accDraftJewellery.filter(
                (existing) => JEWELLERY_BY_ID.get(existing)?.slot !== meta.slot
              );
            }
            this.accDraftJewellery = [...this.accDraftJewellery, id];
          }
        }

        this.cb.onAccessoryPreview(this.accDraftHairAcc, this.accDraftJewellery);
        if (focusCam) {
          this.accCamPreset = focusCam;
          this.cb.onHairStudioCamera(focusCam);
        }
        this.render();
      });
    });

    this.root.querySelector('#acc-clear-all')?.addEventListener('click', () => {
      this.audio.playClick();
      this.accDraftHairAcc = [];
      this.accDraftJewellery = [];
      this.cb.onAccessoryPreview(this.accDraftHairAcc, this.accDraftJewellery);
      this.render();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-acc-cam-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        const act = btn.dataset.accCamBtn!;
        if (['face', 'neck', 'front', 'wrists', 'ankles', 'full', 'left', 'back'].includes(act)) {
          this.accCamPreset = act;
          this.render();
        }
        this.cb.onHairStudioCamera(act);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-acc-pose]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.accPose = btn.dataset.accPose as AnimationMode;
        this.cb.onHairStudioPose(this.accPose);
        this.render();
      });
    });

    this.root.querySelector('#acc-apply-btn')?.addEventListener('click', () => {
      this.audio.playSuccess();
      const next: WardrobeState = {
        ...save.wardrobe,
        hairAccessories: [...this.accDraftHairAcc],
        accessories: [...this.accDraftJewellery],
      };
      this.cb.onWardrobeChange(next);
      this.exitAccessoryStudio(false);
      this.activeModal = 'none';
      this.cb.onModalChange('none');
      this.showToast('Jewellery & accessories saved to Sishna!');
      this.render();
    });

    const cancelHandler = () => {
      this.audio.playClick();
      this.exitAccessoryStudio(true);
      this.wardrobeTab = 'tops';
      this.render();
    };
    this.root.querySelector('#acc-cancel-btn')?.addEventListener('click', cancelHandler);
    this.root.querySelector('#acc-back-wardrobe')?.addEventListener('click', cancelHandler);
    this.root.querySelector('#acc-close-btn')?.addEventListener('click', () => {
      this.audio.playClick();
      this.exitAccessoryStudio(true);
      this.activeModal = 'none';
      this.cb.onModalChange('none');
      this.render();
    });
  }

  private buildSettingsModal(s: SettingsState): string {
    return `
      <div class="modal-backdrop interactive">
        <div class="glass-modal interactive" style="width:min(540px, 94vw);">
          <div class="panel-header">
            <h2 class="panel-title">SETTINGS</h2>
            <button class="close-btn interactive" id="close-modal-btn">✕</button>
          </div>
          <div class="panel-body" data-scroll-key="settings">
            <div class="setting-row">
              <div><div class="setting-label">Graphics Quality</div><div class="setting-sub">Resolution scaling & lighting detail</div></div>
              <div class="seg-group">
                ${(['high', 'balanced', 'performance'] as GraphicsQuality[])
                  .map(
                    (q) => `<button class="seg-btn interactive ${s.graphics === q ? 'active' : ''}" data-gfx="${q}">${q[0].toUpperCase() + q.slice(1)}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="setting-row">
              <div><div class="setting-label">Background Music</div><div class="setting-sub" id="set-bgm-val">${Math.round(s.bgmVolume * 100)}%</div></div>
              <input type="range" id="set-bgm" min="0" max="100" value="${Math.round(s.bgmVolume * 100)}" class="interactive" />
            </div>

            <div class="setting-row">
              <div><div class="setting-label">Sound Effects</div><div class="setting-sub" id="set-sfx-val">${Math.round(s.sfxVolume * 100)}%</div></div>
              <input type="range" id="set-sfx" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}" class="interactive" />
            </div>

            <div class="setting-row">
              <div><div class="setting-label">Audio Mute</div><div class="setting-sub">Silence all game audio</div></div>
              <button class="seg-btn interactive ${s.muted ? 'active' : ''}" id="set-mute">${s.muted ? 'Muted' : 'Sound On'}</button>
            </div>

            <div class="setting-row">
              <div><div class="setting-label">Camera Sensitivity</div><div class="setting-sub" id="set-cam-val">${s.cameraSensitivity.toFixed(1)}× orbit speed</div></div>
              <input type="range" id="set-cam" min="5" max="20" value="${Math.round(s.cameraSensitivity * 10)}" class="interactive" />
            </div>

            <div class="setting-row">
              <div><div class="setting-label">Avatar Auto-Showcase</div><div class="setting-sub">Automatic walk & turn cycle on pedestal</div></div>
              <button class="seg-btn interactive ${s.autoShowcase ? 'active' : ''}" id="set-showcase">${s.autoShowcase ? 'Enabled' : 'Paused'}</button>
            </div>

            <div class="setting-row">
              <div><div class="setting-label">NPC Name Labels</div><div class="setting-sub">Display floating character names above nearby NPCs</div></div>
              <button class="seg-btn interactive ${s.showNpcNameLabels !== false ? 'active' : ''}" id="set-npc-labels">${s.showNpcNameLabels !== false ? 'ON' : 'OFF'}</button>
            </div>

            <div style="display:flex;justify-content:flex-end;margin-top:6px;">
              <button class="action-btn danger interactive" id="btn-return-login">Sign Out to Login Screen</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private bindSettingsEvents(s: SettingsState): void {
    const emit = (patch: Partial<SettingsState>) => {
      const next = { ...s, ...patch };
      this.cb.onSettingsChange(next);
      this.render();
    };

    this.root.querySelectorAll<HTMLButtonElement>('[data-gfx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        emit({ graphics: btn.dataset.gfx as GraphicsQuality });
      });
    });

    this.root.querySelector<HTMLInputElement>('#set-bgm')?.addEventListener('input', (e) => {
      const pct = Number((e.target as HTMLInputElement).value);
      const lbl = this.root.querySelector('#set-bgm-val');
      if (lbl) lbl.textContent = `${pct}%`;
      this.cb.onSettingsChange({ ...s, bgmVolume: pct / 100 });
    });

    this.root.querySelector<HTMLInputElement>('#set-sfx')?.addEventListener('input', (e) => {
      const pct = Number((e.target as HTMLInputElement).value);
      const lbl = this.root.querySelector('#set-sfx-val');
      if (lbl) lbl.textContent = `${pct}%`;
      this.cb.onSettingsChange({ ...s, sfxVolume: pct / 100 });
    });

    this.root.querySelector('#set-mute')?.addEventListener('click', () => {
      emit({ muted: !s.muted });
    });

    this.root.querySelector<HTMLInputElement>('#set-cam')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 10;
      const lbl = this.root.querySelector('#set-cam-val');
      if (lbl) lbl.textContent = `${val.toFixed(1)}× orbit speed`;
      this.cb.onSettingsChange({ ...s, cameraSensitivity: val });
    });

    this.root.querySelector('#set-showcase')?.addEventListener('click', () => {
      this.audio.playClick();
      emit({ autoShowcase: !s.autoShowcase });
    });

    this.root.querySelector('#set-npc-labels')?.addEventListener('click', () => {
      this.audio.playClick();
      emit({ showNpcNameLabels: s.showNpcNameLabels === false });
    });

    this.root.querySelector('#btn-return-login')?.addEventListener('click', () => {
      this.audio.playWhoosh();
      this.cb.onLogout();
    });
  }

  // ==================== DEVELOPER OVERLAY (ASWIN — ONLY FOR ROLE === 'developer') ====================
  private buildDeveloperDrawer(): string {
    if (this.role !== 'developer') return '';

    const perf = this.cb.getPerfStats();
    const avatar = this.cb.getAvatarInfo();
    const save = this.cb.getSaveState();
    const authDiag = getAuthDiagnostics();
    const bypass = this.isBypassActive();

    const tabs: Array<{ id: DevTab; label: string }> = [
      { id: 'overview', label: 'Overview' },
      { id: 'character', label: 'Character' },
      { id: 'environment', label: 'Environment' },
      { id: 'animation', label: 'Animations' },
      { id: 'ui_auth', label: 'UI & Auth' },
      { id: 'perf', label: 'Performance' },
      { id: 'save', label: 'Save Data' },
    ];

    let bodyHtml = '';
    if (this.devTab === 'overview') {
      bodyHtml = `
        <div class="stat-grid">
          <div class="stat-box"><div class="stat-label">Active Role</div><div class="stat-val">ASWIN (DEV)</div></div>
          <div class="stat-box"><div class="stat-label">Milestone</div><div class="stat-val">Phase 1</div></div>
          <div class="stat-box"><div class="stat-label">Rig Bones</div><div class="stat-val">${avatar.bones.length}</div></div>
          <div class="stat-box"><div class="stat-label">Live FPS</div><div class="stat-val" id="dev-fps-val">${perf.fps}</div></div>
        </div>
        <div style="font-size:12.5px;color:var(--text-muted);line-height:1.5;">
          Live Developer Overlay over <strong>SISHNA-WORLD</strong>. Use the lobby normally as Sishna sees it, toggle <strong>Bypass All Unlocks</strong> above to test every Wardrobe item, Explore realm, and Profile milestone immediately, or drag the 3D viewport on the left to inspect Sishna in real time.
        </div>
      `;
    } else if (this.devTab === 'character') {
      bodyHtml = `
        <div style="font-size:13px;color:#f6d58e;">Skinned Rig Bones (${avatar.bones.length})</div>
        <pre class="dev-pre">${avatar.bones.join(', ')}</pre>
        <div style="font-size:13px;color:#f6d58e;">Quick Outfit Inspection</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="action-btn interactive" id="dev-outfit-login">Login Outfit (Ref B)</button>
          <button class="action-btn interactive" id="dev-outfit-lobby">Lobby Outfit (Ref C)</button>
          <button class="action-btn interactive" id="dev-outfit-saree">Emerald Saree</button>
          <button class="action-btn interactive" id="dev-outfit-gown">Starlight Gown</button>
        </div>
      `;
    } else if (this.devTab === 'environment') {
      bodyHtml = `
        <div style="font-size:13px;color:#f6d58e;">Live 3D Scene Switcher</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="action-btn interactive" id="dev-scene-login">Inspect Login Scene (Ref B)</button>
          <button class="action-btn interactive" id="dev-scene-lobby">Inspect Lobby Scene (Ref C)</button>
        </div>
        <div style="font-size:12px;color:var(--text-muted);">
          Assets loaded: <code>sishna.glb</code>, <code>palace_props.glb</code>, PBR marble &amp; stone maps, 4 Explore realm cards, palace BGM + 6 WAV SFX.
        </div>
      `;
    } else if (this.devTab === 'animation') {
      const modes: AnimationMode[] = ['showcase', 'idle', 'walk', 'turn', 'sit', 'dance', 'wave'];
      bodyHtml = `
        <div style="font-size:13px;color:#f6d58e;">Animation Testing Suite (Active: ${avatar.mode.toUpperCase()})</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${modes
            .map(
              (m) => `<button class="seg-btn interactive ${avatar.mode === m ? 'active' : ''}" data-anim="${m}">${m.toUpperCase()}</button>`
            )
            .join('')}
        </div>
        <div style="font-size:12px;color:var(--text-muted);">
          Procedural skeletal solver includes natural breathing, periodic blinking, head micro-motion, and secondary hair sway.
        </div>
      `;
    } else if (this.devTab === 'ui_auth') {
      bodyHtml = `
        <div style="font-size:13px;color:#f6d58e;">Strict Access Separation Diagnostics</div>
        <pre class="dev-pre">${JSON.stringify({ ...authDiag, activeRole: this.role, bypassAllUnlocks: bypass }, null, 2)}</pre>
        <div style="font-size:12px;color:var(--text-muted);">
          Player route (Sishna) and Developer route (Aswin) use isolated salted digests. Developer HUD button &amp; bypass controls are strictly hidden from Player sessions.
        </div>
      `;
    } else if (this.devTab === 'perf') {
      bodyHtml = `
        <div class="stat-grid">
          <div class="stat-box"><div class="stat-label">FPS</div><div class="stat-val" id="dev-fps-val">${perf.fps}</div></div>
          <div class="stat-box"><div class="stat-label">Draw Calls</div><div class="stat-val" id="dev-calls-val">${perf.drawCalls}</div></div>
          <div class="stat-box"><div class="stat-label">Triangles</div><div class="stat-val" id="dev-tris-val">${perf.triangles}</div></div>
          <div class="stat-box"><div class="stat-label">Textures</div><div class="stat-val" id="dev-tex-val">${perf.textures}</div></div>
        </div>
      `;
    } else if (this.devTab === 'save') {
      bodyHtml = `
        <div style="font-size:13px;color:#f6d58e;">Persistent Save State Snapshot</div>
        <pre class="dev-pre">${JSON.stringify(save, null, 2)}</pre>
        <button class="action-btn danger interactive" id="dev-reset-save">Reset Save to Defaults</button>
      `;
    }

    return `
      <aside class="dev-drawer interactive" id="dev-overlay-panel" aria-label="Developer Overlay Tools">
        <div class="panel-header">
          <div>
            <span class="dev-badge">DEVELOPER OVERLAY — ASWIN</span>
            <h2 class="panel-title" style="margin-top:6px;">DEVELOPER TOOLS</h2>
          </div>
          <button class="close-btn interactive" id="close-modal-btn" aria-label="Close Developer Tools">✕</button>
        </div>
        <div class="panel-body" data-scroll-key="dev:${this.devTab}">
          <div class="dev-bypass-card ${bypass ? 'active' : ''}">
            <div>
              <div class="setting-label" style="font-weight:700;">Bypass All Unlocks</div>
              <div class="setting-sub">Unlock all Wardrobe items, Explore realms &amp; Profile milestones</div>
            </div>
            <button class="seg-btn interactive ${bypass ? 'active' : ''}" id="dev-bypass-toggle" aria-pressed="${bypass ? 'true' : 'false'}">
              ${bypass ? 'ON ✓' : 'OFF'}
            </button>
          </div>
          ${(() => {
            const bStatus = this.cb.getBirthdayAccessStatus?.() ?? { unlocked: false, isActualDate: false, devOverride: false };
            return `
              <div class="dev-bypass-card ${bStatus.devOverride ? 'active' : ''}" style="margin-top:8px;">
                <div>
                  <div class="setting-label" style="font-weight:700;">🎂 Birthday Island Date Override (27 Dec)</div>
                  <div class="setting-sub">Test Sishna's Birthday Surprise Island on any date without changing 27 December</div>
                </div>
                <button class="seg-btn interactive ${bStatus.devOverride ? 'active' : ''}" id="dev-bday-override-toggle" aria-pressed="${bStatus.devOverride ? 'true' : 'false'}">
                  ${bStatus.devOverride ? 'ON ✓' : 'OFF'}
                </button>
              </div>
            `;
          })()}

          <div class="tab-strip">
            ${tabs
              .map(
                (t) => `<button class="tab-pill interactive ${this.devTab === t.id ? 'active' : ''}" data-dtab="${t.id}">${t.label}</button>`
              )
              .join('')}
          </div>
          ${bodyHtml}
        </div>
      </aside>
    `;
  }

  private bindDeveloperEvents(): void {
    if (this.role !== 'developer') return;

    this.root.querySelector('#dev-bypass-toggle')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onDevToggleBypass(!this.devBypassUnlocks);
    });

    this.root.querySelector('#dev-bday-override-toggle')?.addEventListener('click', () => {
      this.audio.playChime();
      const cur = this.cb.getBirthdayAccessStatus?.().devOverride ?? false;
      this.cb.onBirthdayDateOverrideToggle?.(!cur);
      this.render();
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-dtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.devTab = btn.dataset.dtab as DevTab;
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playClick();
        this.cb.onDevSetAnimation(btn.dataset.anim as AnimationMode);
        this.render();
      });
    });

    this.root.querySelector('#dev-scene-login')?.addEventListener('click', () => {
      this.audio.playWhoosh();
      this.cb.onDevSetScene('login');
    });
    this.root.querySelector('#dev-scene-lobby')?.addEventListener('click', () => {
      this.audio.playWhoosh();
      this.cb.onDevSetScene('lobby');
    });

    this.root.querySelector('#dev-outfit-login')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onWardrobeChange({
        hair: 'hair_long_black',
        hairColor: 'natural_black',
        hairAccessories: [],
        top: 'top_pink_butterfly',
        bottom: 'bottom_blue_jeans',
        footwear: 'shoes_white_sneakers',
        accessories: ['acc_hoop_earrings', 'acc_gold_bracelet', 'acc_butterfly_necklace'],
        lipTint: 'natural_rose',
      });
    });
    this.root.querySelector('#dev-outfit-lobby')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onWardrobeChange({
        hair: 'hair_long_black',
        hairColor: 'natural_black',
        hairAccessories: [],
        top: 'top_maroon_kurti',
        bottom: 'bottom_cream_trousers',
        footwear: 'shoes_white_sneakers',
        accessories: ['acc_hoop_earrings', 'acc_gold_bracelet'],
        lipTint: 'natural_rose',
      });
    });
    this.root.querySelector('#dev-outfit-saree')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onWardrobeChange({
        hair: 'hair_43_kerala_bridal_bun_gold',
        hairColor: 'natural_black',
        hairAccessories: ['acc_mullappoo_bun', 'acc_gold_rakodi', 'acc_maang_tikka'],
        top: 'saree_royal_gold',
        bottom: 'bottom_cream_trousers',
        footwear: 'shoes_gold_juttis',
        accessories: ['acc_hoop_earrings', 'acc_gold_bracelet'],
        lipTint: 'ruby_royal',
      });
    });
    this.root.querySelector('#dev-outfit-gown')?.addEventListener('click', () => {
      this.audio.playChime();
      this.cb.onWardrobeChange({
        hair: 'hair_04_long_soft_waves',
        hairColor: 'natural_black',
        hairAccessories: ['acc_decorative_pins'],
        top: 'dress_starlight_gown',
        bottom: 'bottom_cream_trousers',
        footwear: 'shoes_pearl_heels',
        accessories: ['acc_hoop_earrings', 'acc_butterfly_necklace'],
        lipTint: 'berry_velvet',
      });
    });
    this.root.querySelector('#dev-reset-save')?.addEventListener('click', () => {
      this.audio.playClick();
      this.cb.onDevResetSave();
      this.render();
    });
  }

  private startPerfTicker(): void {
    this.stopPerfTicker();
    this.perfTimer = window.setInterval(() => {
      if (this.screen !== 'lobby' || this.role !== 'developer' || this.activeModal !== 'developer') return;
      const p = this.cb.getPerfStats();
      const f = this.root.querySelector('#dev-fps-val');
      const c = this.root.querySelector('#dev-calls-val');
      const t = this.root.querySelector('#dev-tris-val');
      const tx = this.root.querySelector('#dev-tex-val');
      if (f) f.textContent = String(p.fps);
      if (c) c.textContent = String(p.drawCalls);
      if (t) t.textContent = String(p.triangles);
      if (tx) tx.textContent = String(p.textures);
    }, 500);
  }

  private stopPerfTicker(): void {
    if (this.perfTimer !== null) {
      window.clearInterval(this.perfTimer);
      this.perfTimer = null;
    }
  }
}
