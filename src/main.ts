import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadState, registerAutoSave, saveState } from '@pillowfort/web-kit/platform';

import { SishnaAudio } from './audioManager';
import {
  DEFAULT_BEAUTY_STATE,
  cloneBeautyState,
  hydrateBeautyState,
  type BeautyState,
  type FacialExpression,
  type SavedBeautyLook,
} from './beautyCatalog';
import { LockscreenAmbientFX } from './lockscreenFx';
import { SishnaAvatar } from './sishnaAvatar';
import { getSharedAswinAvatar, preloadAswinAvatar } from './aswinAvatar';
import {
  createMohananAvatar,
  createSwapnaAvatar,
  getSharedSahishnaAvatar,
  preloadSahishnaAvatar,
} from './familyAvatars';
import {
  DEFAULT_COMPANION_PERSISTENCE,
  getActiveCompanions,
  hydrateCompanionPersistence,
  isCompanionAllowedGlobally,
  type GlobalCompanionId,
} from './companionState';
import {
  createGlobalCompanionController,
  type CompanionWorldTheme,
} from './globalCompanion';
import { universalInteraction } from './interactionSystem';
import { createWorldNpcSystem } from './worldNpcSystem';
import { createWorldVehicleSystem, getRegisteredVehicleCatalogSummary } from './worldVehicleSystem';
import { SmartThirdPersonCamera } from './smartCamera';
import { AutoNavigationController } from './autoNavigationController';
import { WorldMapNavigationUI } from './worldMapNavigationUI';
import { CompanionAnimationsController } from './companionAnimationsController';
import { CompanionAnimationsUIController } from './companionAnimationsUI';
import type { ParticipantModeId } from './companionAnimationsCatalog';
import {
  DEFAULT_ASWIN_WARDROBE,
  DEFAULT_SAHISHNA_WARDROBE,
  hydrateAswinWardrobe,
  hydrateSahishnaWardrobe,
  type AswinWardrobeState,
  type SahishnaWardrobeState,
  type WardrobeCharacterTab,
} from './companionWardrobeCatalog';
import { UniversalWardrobeController } from './universalWardrobeUI';
import { WalkTogetherController } from './walkTogetherController';
import { OrientationFullscreenController } from './orientationFullscreen';
import { BirthdayLetterController } from './birthdayLetterUI';
import { createHuggaMugCookingGame } from './minigames/huggaMugCookingGame';
import { createRapidTechEngineeringHub, type EngineeringActivityId } from './minigames/rapidTechEngineeringHub';
import { buildLoginScene, type LoginSceneHandle } from './scenes/loginScene';
import { buildLobbyScene, type LobbySceneHandle } from './scenes/lobbyScene';
import { buildExploreScene, type ExploreSceneHandle } from './scenes/exploreScene';
import { buildParadiseIslandWorldMap } from './worlds/paradiseIslandScene';
import { buildDreamCarnivalWorldMap } from './worlds/dreamCarnivalScene';
import { buildNeonCityWorldMap } from './worlds/neonCityScene';
import { buildMysteryForestWorldMap } from './worlds/mysteryForestScene';
import { buildIceLandWorldMap } from './worlds/iceLandScene';
import { buildUnderwaterWorldMap } from './worlds/underwaterWorldScene';
import { buildGalaxyZoneWorldMap } from './worlds/galaxyZoneScene';
import { buildSishnasMansionWorldMap } from './worlds/sishnasMansionScene';
import { buildAswinsSpecialSurpriseWorldMap } from './worlds/aswinsSpecialSurpriseScene';
import { buildMoonlitCastleWorldMap } from './worlds/moonlitCastleScene';
import { buildRoyalGardenWorldMap } from './worlds/royalGardenScene';
import { buildStarlightBeachWorldMap } from './worlds/starlightBeachScene';
import { buildGrandNightBazaarWorldMap } from './worlds/grandNightBazaarScene';
import { decorateWorldMapHandle } from './worlds/worldBespokeProps';
import type { WorldMapSceneHandle } from './worlds/worldMapTypes';
import {
  buildIslandArrivalHarbourScene,
  sampleWalkableY as sampleParadiseWalkableY,
  type IslandArrivalHarbourHandle,
} from './worlds/paradise_island/harbourScene';
import { preloadHarbourPbrTextures } from './worlds/paradise_island/harbourMaterials';
import {
  buildDreamCarnivalPlayableScene,
  type DreamCarnivalPlayableHandle,
} from './worlds/dream_carnival/carnivalScene';
import {
  CARNIVAL_ZONE_BY_ID,
  type CarnivalMiniGameId,
  type CarnivalSpawnLocation,
} from './worlds/dream_carnival/carnivalTypes';
import {
  buildNeonCityPlayableScene,
  type NeonCityPlayableHandle,
} from './worlds/neon_city/neonScene';
import { sampleNeonCityWalkableY } from './worlds/neon_city/neonTerrain';
import {
  NEON_CITY_ZONE_BY_ID,
  resolveNeonCitySpawnId,
  type NeonArcadeGameId,
  type NeonCitySpawnLocation,
} from './worlds/neon_city/neonTypes';
import {
  buildMysteryForestPlayableScene,
  type MysteryForestPlayableHandle,
} from './worlds/mystery_forest/forestScene';
import {
  MYSTERY_FOREST_ZONE_BY_ID,
  resolveMysteryForestSpawnId,
  type MysteryForestSpawnLocation,
} from './worlds/mystery_forest/forestTypes';
import {
  buildIceLandPlayableScene,
  type IceLandPlayableHandle,
} from './worlds/ice_land/iceScene';
import { sampleIceWalkableY } from './worlds/ice_land/iceTerrain';
import {
  ICE_LAND_ZONE_BY_ID,
  resolveIceLandSpawnId,
  type IceLandSpawnLocation,
} from './worlds/ice_land/iceTypes';
import {
  buildSishnasMansionPlayableScene,
  type MansionPlayableHandle,
} from './worlds/sishnas_mansion/mansionScene';
import {
  MANSION_ZONE_BY_ID,
  resolveMansionSpawnId,
  type MansionLightingMood,
  type MansionSpawnLocation,
} from './worlds/sishnas_mansion/mansionTypes';
import {
  buildUnderwaterWorldPlayableScene,
  type UnderwaterWorldPlayableHandle,
} from './worlds/underwater_world/underwaterScene';
import { sampleUnderwaterWalkableY } from './worlds/underwater_world/underwaterTerrain';
import { UnderwaterOxygenController } from './worlds/underwater_world/underwaterOxygen';
import {
  UNDERWATER_ZONE_BY_ID,
  resolveUnderwaterSpawnId,
  type UnderwaterSpawnLocation,
} from './worlds/underwater_world/underwaterTypes';
import {
  buildGalaxyZonePlayableScene,
  type GalaxyZonePlayableHandle,
} from './worlds/galaxy_zone/galaxyScene';
import {
  GALAXY_DESTINATION_BY_ID,
  resolveGalaxyDestinationId,
  type GalaxyDestinationId,
} from './worlds/galaxy_zone/galaxyTypes';
import {
  buildCollegeCampusScene,
  type CollegeCampusPlayableHandle,
} from './worlds/aswins_surprise/campusSceneController';
import type { CollegeCampusId } from './worlds/aswins_surprise/campusTypes';
import {
  buildFinalRealmPlayableScene,
  type FinalRealmPlayableHandle,
} from './worlds/final_realms/realmController';
import {
  FINAL_REALMS_BY_ID,
  isFinalRealmId,
  type FinalRealmId,
} from './worlds/final_realms/realmTypes';
import {
  buildBirthdaySurpriseIslandScene,
  type BirthdayIslandPlayableHandle,
} from './worlds/birthday_island/birthdayScene';
import { sampleBirthdayWalkableY } from './worlds/birthday_island/birthdayTerrain';
import { ImmersiveHudController } from './immersiveHudMode';
import { DriveControlsController } from './driveControlsUI';
import { setHudLayoutContext } from './hudLayoutManager';
import { SishnaUI } from './ui';
import { verifyDeveloperLogin, verifyPlayerLogin } from './auth';
import {
  DEFAULT_PROFILE_PREFS,
  DEFAULT_SAVE,
  LOBBY_DEFAULT_OUTFIT,
  LOGIN_OUTFIT,
  type AnimationMode,
  type AuthRole,
  type GameHandle,
  type GameScreen,
  type LobbyModal,
  type ProfileDisplayPrefs,
  type ProfileTabId,
  type SavedGameState,
  type SettingsState,
  type WardrobeState,
} from './types';

const SAVE_KEY = 'sishna_world_save_v1';

async function loadSavedState(): Promise<SavedGameState> {
  try {
    const raw = await loadState<Partial<SavedGameState> | null>(SAVE_KEY, null);
    if (!raw || typeof raw !== 'object') {
      return structuredClone(DEFAULT_SAVE);
    }
    return {
      schemaVersion: 2,
      profile: {
        ...structuredClone(DEFAULT_SAVE.profile),
        ...(raw.profile ?? {}),
        bio: typeof raw.profile?.bio === 'string' ? raw.profile.bio.slice(0, 220) : '',
        achievements: Array.isArray(raw.profile?.achievements)
          ? raw.profile.achievements
          : structuredClone(DEFAULT_SAVE.profile.achievements),
      },
      profilePrefs: {
        ...DEFAULT_PROFILE_PREFS,
        ...(raw.profilePrefs ?? {}),
      },
      wardrobe: {
        ...structuredClone(LOBBY_DEFAULT_OUTFIT),
        ...(raw.wardrobe ?? {}),
        hairColor: typeof raw.wardrobe?.hairColor === 'string' ? raw.wardrobe.hairColor : LOBBY_DEFAULT_OUTFIT.hairColor,
        hairAccessories: Array.isArray(raw.wardrobe?.hairAccessories)
          ? [...raw.wardrobe.hairAccessories]
          : [...LOBBY_DEFAULT_OUTFIT.hairAccessories],
        accessories: Array.isArray(raw.wardrobe?.accessories)
          ? raw.wardrobe.accessories.filter((a) => a !== 'acc_tiara')
          : [...LOBBY_DEFAULT_OUTFIT.accessories],
        beauty: hydrateBeautyState(raw.wardrobe?.beauty),
      },
      aswinWardrobe: hydrateAswinWardrobe(raw.aswinWardrobe),
      sahishnaWardrobe: hydrateSahishnaWardrobe(raw.sahishnaWardrobe),
      birthdayLetterShown: Boolean(raw.birthdayLetterShown),
      savedBeautyLooks: Array.isArray(raw.savedBeautyLooks)
        ? raw.savedBeautyLooks.map((lk) => ({
            ...lk,
            state: hydrateBeautyState(lk.state),
          }))
        : [],
      favouriteWorlds: Array.isArray(raw.favouriteWorlds) ? [...raw.favouriteWorlds] : [],
      companions: hydrateCompanionPersistence(raw.companions),
      settings: {
        ...structuredClone(DEFAULT_SAVE.settings),
        ...(raw.settings ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;
  const loadingOverlay = document.getElementById('loading-overlay') as HTMLElement;
  const loadingStatus = document.getElementById('loading-status') as HTMLElement;
  const loadingBar = document.getElementById('loading-bar') as HTMLElement;
  const lockscreenStage = document.getElementById('lockscreen-stage') as HTMLElement;
  const lockscreenMotionWrap = document.getElementById('lockscreen-motion-wrap') as HTMLElement;
  const lockscreenFxCanvas = document.getElementById('lockscreen-fx-canvas') as HTMLCanvasElement;
  const lockscreenFx = new LockscreenAmbientFX(lockscreenStage, lockscreenMotionWrap, lockscreenFxCanvas);

  const setProgress = (pct: number, text: string) => {
    loadingBar.style.width = `${pct}%`;
    loadingStatus.textContent = text;
  };

  setProgress(15, 'Initialising 3D engine & lighting…');

  // 1. Renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // 2. Scene, Environment IBL, Camera, Lighting (Constant light count to prevent mid-game shader recompiles)
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1b1636, 0.015);

  // Subtle studio PMREM environment map for soft skin sheen, eye highlights, hair sheen & gold reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.26;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0.32, 1.38, 5.05);

  // Balanced cinematic lighting rig (rich shadows, warm skin tones, zero blown-out whitewash)
  const hemiLight = new THREE.HemisphereLight(0xa8b6f5, 0x382840, 0.62);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe8cc, 1.45);
  keyLight.position.set(3.5, 6.2, 5.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  const sc = 8;
  keyLight.shadow.camera.left = -sc;
  keyLight.shadow.camera.right = sc;
  keyLight.shadow.camera.top = sc;
  keyLight.shadow.camera.bottom = -sc;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.012;
  scene.add(keyLight);
  scene.add(keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x88a4ff, 0.72);
  rimLight.position.set(-4.5, 4.8, -5.0);
  scene.add(rimLight);

  const warmLanternFill = new THREE.PointLight(0xffbe70, 4.5, 14, 1.8);
  warmLanternFill.position.set(-2.2, 2.0, 2.6);
  scene.add(warmLanternFill);

  // Post-processing (version-matched RenderPass + selective UnrealBloomPass + OutputPass)
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5)),
    0.12,
    0.38,
    1.28
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // OrbitControls for Lobby 360-degree avatar inspection & zoom
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.15;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.maxPolarAngle = Math.PI * 0.52;
  controls.enabled = false;

  // 3. Load Save, Audio, Textures, Palace Props & Sishna 3D Avatar in parallel
  setProgress(35, 'Loading Sishna 3D avatar & palace realms…');
  const audio = new SishnaAudio();
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const avatar = new SishnaAvatar();

  const [
    savedState,
    marbleTex,
    stoneTex,
    loginSkyTex,
    lobbySkyTex,
    exploreSkyTex,
    exploreCliffTex,
    exploreVolcanicCliffTex,
    exploreGrassTex,
    exploreSandTex,
    exploreThatchTex,
    exploreWoodTex,
    exploreSkyscraperTex,
    explorePalaceTex,
    exploreModernTex,
    exploreCloudTex,
    propsGltf,
  ] = await Promise.all([
    loadSavedState(),
    texLoader.loadAsync('assets/textures/marble_floor.png'),
    texLoader.loadAsync('assets/textures/palace_stone.png'),
    texLoader.loadAsync('assets/textures/login_sky_vista.png'),
    texLoader.loadAsync('assets/textures/lobby_sky_vista.png'),
    texLoader.loadAsync('assets/explore/universe_sky_dome.png'),
    texLoader.loadAsync('assets/explore/tex_cliff_rock.png'),
    texLoader.loadAsync('assets/explore/tex_volcanic_cliff.png'),
    texLoader.loadAsync('assets/explore/tex_tropical_grass.png'),
    texLoader.loadAsync('assets/explore/tex_beach_sand.png'),
    texLoader.loadAsync('assets/explore/tex_roof_thatch.png'),
    texLoader.loadAsync('assets/explore/tex_wood_planks.png'),
    texLoader.loadAsync('assets/explore/tex_skyscraper_windows.png'),
    texLoader.loadAsync('assets/explore/tex_palace_facade.png'),
    texLoader.loadAsync('assets/explore/tex_modern_facade.png'),
    texLoader.loadAsync('assets/explore/tex_cloud_puff.png'),
    gltfLoader.loadAsync('assets/models/palace_props.glb'),
    avatar.load(),
    preloadAswinAvatar(),
    preloadSahishnaAvatar(),
    audio.preload(),
  ]);

  marbleTex.colorSpace = THREE.SRGBColorSpace;
  stoneTex.colorSpace = THREE.SRGBColorSpace;
  loginSkyTex.colorSpace = THREE.SRGBColorSpace;
  lobbySkyTex.colorSpace = THREE.SRGBColorSpace;
  exploreSkyTex.colorSpace = THREE.SRGBColorSpace;
  exploreCliffTex.colorSpace = THREE.SRGBColorSpace;
  exploreVolcanicCliffTex.colorSpace = THREE.SRGBColorSpace;
  exploreGrassTex.colorSpace = THREE.SRGBColorSpace;
  exploreSandTex.colorSpace = THREE.SRGBColorSpace;
  exploreThatchTex.colorSpace = THREE.SRGBColorSpace;
  exploreWoodTex.colorSpace = THREE.SRGBColorSpace;
  exploreSkyscraperTex.colorSpace = THREE.SRGBColorSpace;
  explorePalaceTex.colorSpace = THREE.SRGBColorSpace;
  exploreModernTex.colorSpace = THREE.SRGBColorSpace;
  exploreCloudTex.colorSpace = THREE.SRGBColorSpace;

  const propsLib = new Map<string, THREE.Object3D>();
  propsGltf.scene.traverse((obj) => {
    if (obj.name.startsWith('prop_')) {
      propsLib.set(obj.name, obj);
    }
  });

  setProgress(68, 'Constructing Login Castle, Royal Palace Lobby & Explore Universe…');

  const loginScene: LoginSceneHandle = buildLoginScene(propsLib, marbleTex, stoneTex, loginSkyTex);
  const lobbyScene: LobbySceneHandle = buildLobbyScene(propsLib, marbleTex, stoneTex, lobbySkyTex);
  const exploreScene: ExploreSceneHandle = buildExploreScene({
    skyTex: exploreSkyTex,
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    thatchTex: exploreThatchTex,
    woodTex: exploreWoodTex,
    skyscraperTex: exploreSkyscraperTex,
    palaceTex: explorePalaceTex,
    modernTex: exploreModernTex,
    cloudTex: exploreCloudTex,
  });

  // Modular 3D World Map registry (Batch 1: Paradise Island, Batch 2: Dream Carnival; Batches 3-13 plug in here)
  const worldMaps = new Map<string, WorldMapSceneHandle>();
  const paradiseIslandMap = buildParadiseIslandWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    thatchTex: exploreThatchTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(paradiseIslandMap.worldId, paradiseIslandMap);

  const dreamCarnivalMap = buildDreamCarnivalWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(dreamCarnivalMap.worldId, dreamCarnivalMap);

  const neonCityMap = buildNeonCityWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    skyscraperTex: exploreSkyscraperTex,
    modernTex: exploreModernTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(neonCityMap.worldId, neonCityMap);

  const mysteryForestMap = buildMysteryForestWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(mysteryForestMap.worldId, mysteryForestMap);

  const iceLandMap = buildIceLandWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(iceLandMap.worldId, iceLandMap);

  const underwaterWorldMap = buildUnderwaterWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    sandTex: exploreSandTex,
    palaceTex: explorePalaceTex,
    modernTex: exploreModernTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(underwaterWorldMap.worldId, underwaterWorldMap);

  const galaxyZoneMap = buildGalaxyZoneWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    modernTex: exploreModernTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(galaxyZoneMap.worldId, galaxyZoneMap);

  const sishnasMansionMap = buildSishnasMansionWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    modernTex: exploreModernTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(sishnasMansionMap.worldId, sishnasMansionMap);

  const aswinsSpecialSurpriseMap = buildAswinsSpecialSurpriseWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    modernTex: exploreModernTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(aswinsSpecialSurpriseMap.worldId, aswinsSpecialSurpriseMap);

  const moonlitCastleMap = buildMoonlitCastleWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(moonlitCastleMap.worldId, moonlitCastleMap);

  const royalGardenMap = buildRoyalGardenWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(royalGardenMap.worldId, royalGardenMap);

  const starlightBeachMap = buildStarlightBeachWorldMap({
    cliffTex: exploreCliffTex,
    volcanicCliffTex: exploreVolcanicCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    thatchTex: exploreThatchTex,
    woodTex: exploreWoodTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(starlightBeachMap.worldId, starlightBeachMap);

  const grandNightBazaarMap = buildGrandNightBazaarWorldMap({
    cliffTex: exploreCliffTex,
    grassTex: exploreGrassTex,
    sandTex: exploreSandTex,
    woodTex: exploreWoodTex,
    palaceTex: explorePalaceTex,
    cloudTex: exploreCloudTex,
  });
  worldMaps.set(grandNightBazaarMap.worldId, grandNightBazaarMap);

  // Enhance all 13 worlds with bespoke PBR textures, unique landmarks, and animated environmental life
  for (const [wid, wm] of worldMaps.entries()) {
    worldMaps.set(wid, decorateWorldMapHandle(wm));
  }

  scene.add(loginScene.group);
  scene.add(lobbyScene.group);
  scene.add(exploreScene.group);
  for (const wm of worldMaps.values()) {
    wm.group.visible = false;
    scene.add(wm.group);
  }
  scene.add(avatar.root);

  // Global Expansion Systems: Dual Companion Controller, World NPC Population & World-Specific Vehicles
  const globalDualCompanion = createGlobalCompanionController();
  scene.add(globalDualCompanion.root);
  const worldNpcSystem = createWorldNpcSystem();
  scene.add(worldNpcSystem.group);
  const worldVehicleSystem = createWorldVehicleSystem();
  scene.add(worldVehicleSystem.group);
  const companionAnimations = new CompanionAnimationsController();
  scene.add(companionAnimations.propsSystem.root);
  let companionAnimationsUI: CompanionAnimationsUIController | null = null;

  // Apply persisted independent Aswin & Sahishna wardrobes immediately on boot
  getSharedAswinAvatar().applyWardrobe(savedState.aswinWardrobe ?? { ...DEFAULT_ASWIN_WARDROBE, accessories: [] });
  getSharedSahishnaAvatar().applySahishnaWardrobe(savedState.sahishnaWardrobe ?? { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] });

  // Unified external-control dispatcher across ALL companion hosts (Global, Campus, Final Realms, Birthday Island)
  const setAllCompanionExternalControl = (id: 'aswin' | 'sahishna', controlled: boolean) => {
    globalDualCompanion.setExternalControl(id, controlled);
    activeCampusScene?.setCompanionExternalControl(id, controlled);
    activeFinalRealmScene?.setCompanionExternalControl(id, controlled);
    birthdayIslandScene?.setCompanionExternalControl(id, controlled);
  };

  // Dedicated Orientation (Landscape-Only) & Fullscreen Gameplay Controller
  const orientationFullscreen = new OrientationFullscreenController({
    onResize: () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      composer.setSize(window.innerWidth, window.innerHeight);
    },
  });

  // Birthday Introduction Letter System (first-tap Lobby trigger + persistent right-side button)
  const birthdayLetter = new BirthdayLetterController({
    isAlreadyShown: () => Boolean(savedState.birthdayLetterShown),
    markShown: () => {
      savedState.birthdayLetterShown = true;
      void saveState(SAVE_KEY, savedState);
    },
    isLobbyInteractive: () => currentScreen === 'lobby' && active3DScene === 'lobby' && activeModal === 'none',
  });

  // Dedicated Left-Side WALK TOGETHER Controller (3 Hand-Holding Modes)
  const walkTogether = new WalkTogetherController({
    onSetExternalCompanionControl: setAllCompanionExternalControl,
    onOpenCompanionPhone: () => {
      ui.openCompanionPhone({ aswinLocked: active3DScene === 'college_campus' });
    },
    onFeedback: (msg) => ui.showToast(msg),
  });
  scene.add(walkTogether.root);

  // Universal In-World Wardrobe Controller (SISHNA / ASWIN / SAHISHNA — preserves exact world/position/camera!)
  const universalWardrobe = new UniversalWardrobeController({
    getSishnaWardrobe: () => savedState.wardrobe,
    onUpdateSishnaWardrobe: (next) => {
      savedState.wardrobe = {
        ...next,
        hairColor: next.hairColor ?? 'natural_black',
        hairAccessories: [...(next.hairAccessories ?? [])],
        accessories: [...(next.accessories ?? [])],
        beauty: hydrateBeautyState(next.beauty ?? savedState.wardrobe.beauty),
      };
      savedState.profile.outfitsTried += 1;
      avatar.applyWardrobe(savedState.wardrobe);
      void saveState(SAVE_KEY, savedState);
    },
    getAswinWardrobe: () => savedState.aswinWardrobe ?? { ...DEFAULT_ASWIN_WARDROBE, accessories: [] },
    onUpdateAswinWardrobe: (next: AswinWardrobeState) => {
      savedState.aswinWardrobe = { outfitId: next.outfitId, accessories: [...next.accessories] };
      getSharedAswinAvatar().applyWardrobe(savedState.aswinWardrobe);
      void saveState(SAVE_KEY, savedState);
    },
    getSahishnaWardrobe: () => savedState.sahishnaWardrobe ?? { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] },
    onUpdateSahishnaWardrobe: (next: SahishnaWardrobeState) => {
      savedState.sahishnaWardrobe = { outfitId: next.outfitId, accessories: [...next.accessories] };
      getSharedSahishnaAvatar().applySahishnaWardrobe(savedState.sahishnaWardrobe);
      void saveState(SAVE_KEY, savedState);
    },
    onSetExternalCompanionControl: setAllCompanionExternalControl,
    onFeedback: (msg) => ui.showToast(msg),
  });
  scene.add(universalWardrobe.previewStageRoot);

  const smartCamera = new SmartThirdPersonCamera();
  const autoNavController = new AutoNavigationController();
  let worldMapNavUI: WorldMapNavigationUI | null = null;

  // Dedicated 3D Activity Mini-Game Hubs (Hugga Mug Cafe Cooking Game + Rapid Tech Engineering Hub)
  const huggaMugCookingGame = createHuggaMugCookingGame();
  scene.add(huggaMugCookingGame.group);
  const rapidTechEngineeringHub = createRapidTechEngineeringHub();
  scene.add(rapidTechEngineeringHub.group);

  let miniGameCtaRoot: HTMLDivElement | null = null;
  let lastMiniGameCtaHash = '';
  const syncMiniGameEntryButton = (worldKey: string | null) => {
    const miniActive = huggaMugCookingGame.isActive() || rapidTechEngineeringHub.isActive();
    const baseHud = document.getElementById('ui-root');
    if (baseHud) {
      baseHud.style.display = miniActive ? 'none' : '';
    }
    const anyOpen = miniActive || worldVehicleSystem.isTransportActive();
    const showKind = !anyOpen && worldKey === 'huggamug_cafe' ? 'cooking' : !anyOpen && worldKey === 'rapid_tech' ? 'engineering' : null;
    const hash = String(showKind);
    if (hash === lastMiniGameCtaHash) return;
    lastMiniGameCtaHash = hash;
    if (!showKind) {
      if (miniGameCtaRoot) miniGameCtaRoot.innerHTML = '';
      return;
    }
    if (!miniGameCtaRoot || !document.body.contains(miniGameCtaRoot)) {
      miniGameCtaRoot = document.createElement('div');
      miniGameCtaRoot.id = 'minigame-entry-cta-root';
      miniGameCtaRoot.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:53;';
      document.body.appendChild(miniGameCtaRoot);
    }
    const isCook = showKind === 'cooking';
    miniGameCtaRoot.innerHTML = `
      <button
        type="button"
        id="btn-enter-activity-hub"
        class="interactive"
        style="position:fixed;right:max(16px,env(safe-area-inset-right,16px));top:50%;transform:translateY(-50%);pointer-events:auto;min-height:54px;padding:10px 16px;border-radius:16px;border:2px solid ${isCook ? '#ffe08a' : '#7ae2ff'};background:${isCook ? 'linear-gradient(135deg,rgba(196,86,28,0.95),rgba(232,148,42,0.94))' : 'linear-gradient(135deg,rgba(16,96,196,0.95),rgba(32,158,236,0.94))'};color:#fff;font-size:12px;font-weight:900;letter-spacing:0.06em;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.55);display:flex;align-items:center;gap:8px;"
      >
        <span style="font-size:18px;">${isCook ? '🍳' : '🤖'}</span>
        <span>${isCook ? 'ENTER COOKING GAME' : 'ENTER ENGINEERING GAMES'}</span>
      </button>
    `;
    miniGameCtaRoot.querySelector('#btn-enter-activity-hub')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isCook) {
        huggaMugCookingGame.enter(camera, () => {
          ui.showToast('☕ Returned to Hugga Mug Cafe!');
        }, awardCampusXp);
      } else {
        rapidTechEngineeringHub.enter(camera, () => {
          ui.showToast('🤖 Returned to Rapid Tech Project Centre!');
        }, awardCampusXp);
      }
      syncMiniGameEntryButton(worldKey);
    });
  };

  // Runtime state
  let currentScreen: GameScreen = 'login';
  let currentRole: AuthRole = 'none';
  let active3DScene: 'login' | 'lobby' | 'explore' | 'world_map' | 'harbour' | 'carnival' | 'neon_city' | 'mystery_forest' | 'ice_land' | 'underwater_world' | 'galaxy_zone' | 'sishnas_mansion' | 'college_campus' | 'final_realm' | 'birthday_island' = 'login';
  let activeWorldMap: WorldMapSceneHandle | null = null;
  let harbourScene: IslandArrivalHarbourHandle | null = null;
  let carnivalScene: DreamCarnivalPlayableHandle | null = null;
  let neonCityScene: NeonCityPlayableHandle | null = null;
  let mysteryForestScene: MysteryForestPlayableHandle | null = null;
  let iceLandScene: IceLandPlayableHandle | null = null;
  let underwaterWorldScene: UnderwaterWorldPlayableHandle | null = null;
  let galaxyZoneScene: GalaxyZonePlayableHandle | null = null;
  let mansionScene: MansionPlayableHandle | null = null;
  const campusScenes = new Map<CollegeCampusId, CollegeCampusPlayableHandle>();
  let activeCampusScene: CollegeCampusPlayableHandle | null = null;
  const finalRealmScenes = new Map<FinalRealmId, FinalRealmPlayableHandle>();
  let activeFinalRealmScene: FinalRealmPlayableHandle | null = null;
  let birthdayIslandScene: BirthdayIslandPlayableHandle | null = null;
  let birthdayDateOverride = false;
  const getBirthdayAccessStatus = () => {
    const now = new Date();
    const isActualDate = now.getMonth() === 11 && now.getDate() === 27; // 27 December
    return {
      unlocked: isActualDate || birthdayDateOverride || (currentRole === 'developer' && devBypassUnlocks),
      isActualDate,
      devOverride: birthdayDateOverride,
    };
  };
  const immersiveHud = new ImmersiveHudController((hidden) => {
    birthdayIslandScene?.setLabelsVisible(!hidden && (savedState.settings.showNpcNameLabels ?? true));
    worldNpcSystem.setLabelsEnabled(!hidden && (savedState.settings.showNpcNameLabels ?? true));
    if (!hidden) {
      orientationFullscreen.syncFromBrowser();
    }
  });

  // On-screen drive pad (lower-left): appears automatically whenever Sishna
  // is driving or riding anything, across every world and vehicle system.
  const driveControls = new DriveControlsController(() => {
    const vehicleName = worldVehicleSystem.getActiveVehicleName();
    if (vehicleName) return vehicleName;
    if (harbourScene?.isRidingHorse()) return 'Horse';
    if (mansionScene?.isDrivingCar()) return 'Mansion Luxury Car';
    if (neonCityScene?.isDrivingVehicle()) return 'Neon Vehicle';
    return null;
  });
  driveControls.start();
  let activeModal: LobbyModal = 'none';
  let devBypassUnlocks = false;
  let paused = false;
  let elapsed = 0;
  let fps = 60;
  let fpsFrames = 0;
  let fpsAccum = 0;

  const getActivePlayableWorldKey = (): string | null => {
    if (active3DScene === 'harbour') return 'paradise_island';
    if (active3DScene === 'carnival') return 'dream_carnival';
    if (active3DScene === 'neon_city') return 'neon_city';
    if (active3DScene === 'mystery_forest') return 'mystery_forest';
    if (active3DScene === 'ice_land') return 'ice_land';
    if (active3DScene === 'underwater_world') return 'underwater_world';
    if (active3DScene === 'galaxy_zone') return 'galaxy_zone';
    if (active3DScene === 'sishnas_mansion') return 'sishnas_mansion';
    if (active3DScene === 'college_campus' && activeCampusScene) return activeCampusScene.campusId;
    if (active3DScene === 'final_realm' && activeFinalRealmScene) return activeFinalRealmScene.realmId;
    if (active3DScene === 'birthday_island') return 'birthday_surprise_island';
    return null;
  };

  const getCompanionWorldTheme = (worldKey: string | null): CompanionWorldTheme => {
    if (worldKey === 'sishnas_mansion') return 'sishnas_mansion';
    if (worldKey === 'paradise_island') return 'paradise_island';
    if (worldKey === 'neon_city') return 'neon_city';
    if (worldKey === 'ice_land') return 'ice_land';
    if (worldKey === 'underwater_world') return 'underwater_world';
    if (worldKey === 'galaxy_zone') return 'galaxy_zone';
    if (
      worldKey === 'gec_thrissur' ||
      worldKey === 'jyothi_engineering_college' ||
      worldKey === 'rapid_tech' ||
      worldKey === 'huggamug_cafe'
    ) {
      return 'college';
    }
    return 'default';
  };

  const underwaterOxygen = new UnderwaterOxygenController();

  const sampleWorldGroundY = (worldKey: string | null, x: number, z: number, fallbackY: number): number | null => {
    if (worldKey === 'paradise_island') return sampleParadiseWalkableY(x, z);
    if (worldKey === 'neon_city') return sampleNeonCityWalkableY(x, z);
    if (worldKey === 'ice_land') return sampleIceWalkableY(x, z);
    if (worldKey === 'underwater_world') return sampleUnderwaterWalkableY(x, z);
    if (worldKey === 'birthday_surprise_island') return sampleBirthdayWalkableY(x, z);
    return fallbackY;
  };

  let lastSyncedExpansionKey: string | null = null;
  const syncGlobalWorldExpansion = (forceCompanionSync = false) => {
    const worldKey = getActivePlayableWorldKey();
    const isPlayable = worldKey !== null;
    immersiveHud.setPlayableActive(isPlayable);
    setHudLayoutContext({ inPlayableWorld: isPlayable, minimapVisible: isPlayable });
    if (worldKey !== lastSyncedExpansionKey) {
      universalInteraction.clear();
      worldVehicleSystem.forceExit();
      companionAnimations.onWorldChanged(worldKey);
      walkTogether.onWorldChanged(worldKey, avatar);
      if (universalWardrobe.isOpen()) universalWardrobe.close();
      lastSyncedExpansionKey = worldKey;
      const baseY = avatar.root.position.y;
      const sampler = (x: number, z: number) => sampleWorldGroundY(worldKey, x, z, baseY);
      worldNpcSystem.setWorld(worldKey, sampler);
      worldVehicleSystem.setWorld(worldKey, sampler);
      worldNpcSystem.setLabelsEnabled(!immersiveHud.isHidden() && (savedState.settings.showNpcNameLabels ?? true));
      smartCamera.reset(camera, avatar.root.position);
      const galDest =
        worldKey === 'galaxy_zone' && galaxyZoneScene
          ? galaxyZoneScene.getHUDState().activeDestinationId
          : null;
      autoNavController.onWorldChanged(worldKey, galDest);
      if (!worldKey && worldMapNavUI) {
        worldMapNavUI.update(0, {
          visible: false,
          worldKey: null,
          activeGalaxyDestId: null,
          playerX: 0,
          playerZ: 0,
          playerYaw: 0,
          travelMode: 'foot',
          companions: [],
          vehicles: [],
          skyTrainPos: null,
          pointer: null,
          autoStatus: 'idle',
        });
      }
      if (!worldKey && companionAnimationsUI) {
        companionAnimationsUI.sync({
          visible: false,
          worldKey: null,
          availability: { aswin: false, sahishna: false },
          playback: companionAnimations.getState(),
        });
      }
      if (worldKey !== 'underwater_world' && worldKey !== 'galaxy_zone') {
        underwaterOxygen.update(0, {
          inUnderwaterWorld: false,
          inGalaxyZone: false,
          playerY: 0,
          inPressurisedSubmarine: false,
        });
        avatar.setDivingHelmetVisible(false);
        globalDualCompanion.setDivingHelmetVisible(false);
      }
    }

    if (!isPlayable) {
      globalDualCompanion.setActiveCompanion('none');
      return;
    }

    const comp = savedState.companions ?? DEFAULT_COMPANION_PERSISTENCE;
    const active = getActiveCompanions(comp);
    const desiredId: GlobalCompanionId =
      active.aswin && active.sahishna
        ? 'both'
        : active.aswin
          ? 'aswin'
          : active.sahishna
            ? 'sahishna'
            : 'none';

    globalDualCompanion.setWorldTheme(getCompanionWorldTheme(worldKey));
    const skipSahishnaAttach =
      active3DScene === 'sishnas_mansion' ||
      active3DScene === 'final_realm' ||
      active3DScene === 'birthday_island';
    const skipAswinAttach =
      active3DScene === 'college_campus' ||
      active3DScene === 'final_realm' ||
      active3DScene === 'birthday_island';

    if (forceCompanionSync || globalDualCompanion.getActiveId() !== desiredId) {
      globalDualCompanion.setActiveCompanion(
        desiredId,
        avatar.root.position,
        avatar.root.rotation.y,
        { skipSahishnaAttach, skipAswinAttach }
      );
    }
  };

  preloadHarbourPbrTextures();

  const awardCampusXp = (xp: number, _reason: string) => {
    savedState.profile.xp += xp;
    if (savedState.profile.xp >= savedState.profile.xpToNext) {
      savedState.profile.level += 1;
      savedState.profile.xp -= savedState.profile.xpToNext;
      ui.showToast(`Level Up! Sishna reached Level ${savedState.profile.level}!`);
    }
    void saveState(SAVE_KEY, savedState);
  };

  const ensureFinalRealmScene = (realmId: FinalRealmId): FinalRealmPlayableHandle => {
    let handle = finalRealmScenes.get(realmId);
    if (!handle) {
      handle = buildFinalRealmPlayableScene(realmId, {
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        thatchTex: exploreThatchTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        modernTex: exploreModernTex,
        cloudTex: exploreCloudTex,
      });
      handle.setFootstepHook((surface) => audio.playFootstep(surface));
      handle.group.visible = false;
      scene.add(handle.group);
      finalRealmScenes.set(realmId, handle);
    }
    return handle;
  };

  const ensureCollegeCampusScene = (campusId: CollegeCampusId): CollegeCampusPlayableHandle => {
    let handle = campusScenes.get(campusId);
    if (!handle) {
      handle = buildCollegeCampusScene(campusId, {
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        modernTex: exploreModernTex,
        cloudTex: exploreCloudTex,
      });
      handle.setFootstepHook((surface) => audio.playFootstep(surface));
      handle.setXpHook(awardCampusXp);
      handle.group.visible = false;
      scene.add(handle.group);
      campusScenes.set(campusId, handle);
    }
    return handle;
  };

  const ensureHarbourScene = (): IslandArrivalHarbourHandle => {
    if (!harbourScene) {
      harbourScene = buildIslandArrivalHarbourScene({
        cliffTex: exploreCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        thatchTex: exploreThatchTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
      });
      harbourScene.setHorseAudioHooks({
        onHoofbeat: (isWood, intensity) => audio.playHoofbeat(isWood ? 'wood' : 'dirt', intensity),
        onHorseSound: (kind) => audio.playHorseSound(kind),
        onFootstep: (surface) => audio.playFootstep(surface),
      });
      harbourScene.group.visible = false;
      scene.add(harbourScene.group);
    }
    return harbourScene;
  };

  const ensureCarnivalScene = (): DreamCarnivalPlayableHandle => {
    if (!carnivalScene) {
      carnivalScene = buildDreamCarnivalPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
      });
      carnivalScene.setFootstepHook((surface) => audio.playFootstep(surface));
      carnivalScene.group.visible = false;
      scene.add(carnivalScene.group);
    }
    return carnivalScene;
  };

  const ensureNeonCityScene = (): NeonCityPlayableHandle => {
    if (!neonCityScene) {
      neonCityScene = buildNeonCityPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        skyscraperTex: exploreSkyscraperTex,
        modernTex: exploreModernTex,
        palaceTex: explorePalaceTex,
      });
      neonCityScene.setFootstepHook((surface) => audio.playFootstep(surface));
      neonCityScene.group.visible = false;
      scene.add(neonCityScene.group);
    }
    return neonCityScene;
  };

  const ensureMysteryForestScene = (): MysteryForestPlayableHandle => {
    if (!mysteryForestScene) {
      mysteryForestScene = buildMysteryForestPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
      });
      mysteryForestScene.setFootstepHook((surface) => audio.playFootstep(surface));
      mysteryForestScene.group.visible = false;
      scene.add(mysteryForestScene.group);
    }
    return mysteryForestScene;
  };

  const ensureIceLandScene = (): IceLandPlayableHandle => {
    if (!iceLandScene) {
      iceLandScene = buildIceLandPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        cloudTex: exploreCloudTex,
      });
      iceLandScene.setFootstepHook((surface) => audio.playFootstep(surface));
      iceLandScene.group.visible = false;
      scene.add(iceLandScene.group);
    }
    return iceLandScene;
  };

  const ensureUnderwaterWorldScene = (): UnderwaterWorldPlayableHandle => {
    if (!underwaterWorldScene) {
      underwaterWorldScene = buildUnderwaterWorldPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        modernTex: exploreModernTex,
        cloudTex: exploreCloudTex,
      });
      underwaterWorldScene.setFootstepHook((surface) => audio.playFootstep(surface));
      underwaterWorldScene.group.visible = false;
      scene.add(underwaterWorldScene.group);
    }
    return underwaterWorldScene;
  };

  const ensureGalaxyZoneScene = (): GalaxyZonePlayableHandle => {
    if (!galaxyZoneScene) {
      galaxyZoneScene = buildGalaxyZonePlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        modernTex: exploreModernTex,
        cloudTex: exploreCloudTex,
      });
      galaxyZoneScene.setFootstepHook((surface) => audio.playFootstep(surface));
      galaxyZoneScene.group.visible = false;
      scene.add(galaxyZoneScene.group);
    }
    return galaxyZoneScene;
  };

  const getCompanions = () => {
    if (!savedState.companions) {
      savedState.companions = { ...DEFAULT_COMPANION_PERSISTENCE };
    }
    return savedState.companions;
  };

  const ensureMansionScene = (): MansionPlayableHandle => {
    if (!mansionScene) {
      mansionScene = buildSishnasMansionPlayableScene({
        cliffTex: exploreCliffTex,
        volcanicCliffTex: exploreVolcanicCliffTex,
        grassTex: exploreGrassTex,
        sandTex: exploreSandTex,
        woodTex: exploreWoodTex,
        palaceTex: explorePalaceTex,
        modernTex: exploreModernTex,
        cloudTex: exploreCloudTex,
      });
      mansionScene.setCompanionStateProvider(() => getCompanions());
      mansionScene.setSahishnaUnlockHook(() => {
        const c = getCompanions();
        c.sahishnaFirstMeetingDone = true;
        c.sahishnaUnlocked = true;
        if (c.sahishnaState === 'NOT_MET' || c.sahishnaState === 'INTRODUCTION_STARTED') {
          c.sahishnaState = 'UNLOCKED';
        }
        void saveState(SAVE_KEY, savedState);
        ui.showToast('✨ Sahishna unlocked as a Companion! Open Companion Phone or leave the Mansion to invite her.');
      });
      mansionScene.setFootstepHook((surface) => audio.playFootstep(surface));
      mansionScene.setWardrobeHook(() => {
        universalWardrobe.openInWorld(avatar, camera, 'sishnas_mansion', 'sishna');
      });
      mansionScene.group.visible = false;
      scene.add(mansionScene.group);
    }
    return mansionScene;
  };

  // Explore Universe & World Map smooth camera goal interpolation + zoom-in transition
  let exploreCamGoalPos: THREE.Vector3 | null = null;
  let exploreCamGoalTarget: THREE.Vector3 | null = null;
  let exploreAutoRotate = false;
  let pendingWorldMapId: string | null = null;
  let pendingWorldMapTimer = 0;

  // Apply settings helper
  const applySettings = (s: SettingsState) => {
    savedState.settings = { ...s };
    const maxDpr = s.graphics === 'high' ? 1.5 : s.graphics === 'balanced' ? 1.25 : 1.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    bloomPass.enabled = s.graphics !== 'performance';
    audio.setBgmVolume(s.bgmVolume);
    audio.setSfxVolume(s.sfxVolume);
    audio.setMuted(s.muted);
    controls.rotateSpeed = 0.75 * s.cameraSensitivity;
    avatar.setAutoShowcaseEnabled(s.autoShowcase);
    activeCampusScene?.setNpcNameLabelsEnabled(s.showNpcNameLabels !== false);
    void saveState(SAVE_KEY, savedState);
  };

  const unlockAchievement = (id: string, xpReward: number) => {
    const ach = savedState.profile.achievements.find((a) => a.id === id);
    if (ach && !ach.unlocked) {
      ach.unlocked = true;
      savedState.profile.xp += xpReward;
      if (savedState.profile.xp >= savedState.profile.xpToNext) {
        savedState.profile.level += 1;
        savedState.profile.xp -= savedState.profile.xpToNext;
      }
      ui.showToast(`Achievement Unlocked: ${ach.title} (+${xpReward} XP)`);
      void saveState(SAVE_KEY, savedState);
    }
  };

  let sunsetBlend = 0;

  // Switch between Login, Lobby, Explore Universe, interactive 3D World Map, and playable 3D open-world scenes
  const activate3DScene = (
    target: 'login' | 'lobby' | 'explore' | 'world_map' | 'harbour' | 'carnival' | 'neon_city' | 'mystery_forest' | 'ice_land' | 'underwater_world' | 'galaxy_zone' | 'sishnas_mansion' | 'college_campus' | 'final_realm' | 'birthday_island',
    worldMapId?: string,
    spawnLocation:
      | 'harbour'
      | 'crystal_beach'
      | 'palm_tree_resort'
      | 'waterfall_valley'
      | 'tropical_forest'
      | 'horse_riding_trail'
      | 'island_viewpoint'
      | 'beachside_restaurant'
      | 'hidden_lagoon'
      | 'sunset_pier' = 'harbour',
    carnivalSpawn: CarnivalSpawnLocation = 'grand_carnival_entrance',
    neonSpawn: NeonCitySpawnLocation = 'neon_downtown',
    forestSpawn: MysteryForestSpawnLocation = 'forest_entrance',
    iceSpawn: IceLandSpawnLocation = 'snowfall_arrival_village',
    underwaterSpawn: UnderwaterSpawnLocation = 'submarine_station',
    galaxyInitialDest: GalaxyDestinationId | null = null,
    mansionSpawn: MansionSpawnLocation = 'grand_mansion_entrance',
    campusId?: CollegeCampusId,
    finalRealmId?: FinalRealmId,
    finalRealmSubId?: string
  ) => {
    if (active3DScene === 'harbour' && target !== 'harbour') {
      harbourScene?.onExit();
      audio.setForestAmbience(false);
      audio.setViewpointAmbience(false);
      audio.setLagoonAmbience(false);
      audio.setSunsetPierAmbience(false);
    }
    if (active3DScene === 'carnival' && target !== 'carnival') {
      carnivalScene?.onExit();
    }
    if (active3DScene === 'neon_city' && target !== 'neon_city') {
      neonCityScene?.onExit();
    }
    if (active3DScene === 'mystery_forest' && target !== 'mystery_forest') {
      mysteryForestScene?.onExit();
    }
    if (active3DScene === 'ice_land' && target !== 'ice_land') {
      iceLandScene?.onExit();
    }
    if (active3DScene === 'underwater_world' && target !== 'underwater_world') {
      underwaterWorldScene?.onExit();
    }
    if (active3DScene === 'galaxy_zone' && target !== 'galaxy_zone') {
      galaxyZoneScene?.onExit();
    }
    if (active3DScene === 'sishnas_mansion' && target !== 'sishnas_mansion') {
      mansionScene?.onExit();
    }
    if (active3DScene === 'college_campus' && (target !== 'college_campus' || (campusId && activeCampusScene?.campusId !== campusId))) {
      activeCampusScene?.onExit();
      activeCampusScene = null;
    }
    if (active3DScene === 'final_realm' && (target !== 'final_realm' || (finalRealmId && activeFinalRealmScene?.realmId !== finalRealmId))) {
      activeFinalRealmScene?.onExit();
      activeFinalRealmScene = null;
    }
    if (active3DScene === 'birthday_island' && target !== 'birthday_island') {
      birthdayIslandScene?.onExit();
    }
    active3DScene = target;
    const isTargetPlayable =
      target !== 'login' &&
      target !== 'lobby' &&
      target !== 'explore' &&
      target !== 'world_map';
    setHudLayoutContext({
      inPlayableWorld: isTargetPlayable,
      minimapVisible: isTargetPlayable,
    });
    pendingWorldMapId = null;
    pendingWorldMapTimer = 0;
    keyLight.target.position.set(0, 0, 0);

    loginScene.group.visible = target === 'login';
    lobbyScene.group.visible = target === 'lobby';
    exploreScene.group.visible = target === 'explore';
    if (harbourScene) {
      harbourScene.group.visible = target === 'harbour';
    }
    if (carnivalScene) {
      carnivalScene.group.visible = target === 'carnival';
    }
    if (neonCityScene) {
      neonCityScene.group.visible = target === 'neon_city';
    }
    if (mysteryForestScene) {
      mysteryForestScene.group.visible = target === 'mystery_forest';
    }
    if (iceLandScene) {
      iceLandScene.group.visible = target === 'ice_land';
    }
    if (underwaterWorldScene) {
      underwaterWorldScene.group.visible = target === 'underwater_world';
    }
    if (galaxyZoneScene) {
      galaxyZoneScene.group.visible = target === 'galaxy_zone';
    }
    if (mansionScene) {
      mansionScene.group.visible = target === 'sishnas_mansion';
    }
    for (const [cid, cHandle] of campusScenes.entries()) {
      cHandle.group.visible = target === 'college_campus' && campusId === cid;
    }
    for (const [rid, rHandle] of finalRealmScenes.entries()) {
      rHandle.group.visible = target === 'final_realm' && finalRealmId === rid;
    }
    if (birthdayIslandScene) {
      birthdayIslandScene.group.visible = target === 'birthday_island';
    }
    avatar.root.visible =
      target === 'login' ||
      target === 'lobby' ||
      target === 'harbour' ||
      target === 'carnival' ||
      target === 'neon_city' ||
      target === 'mystery_forest' ||
      target === 'ice_land' ||
      target === 'underwater_world' ||
      target === 'galaxy_zone' ||
      target === 'sishnas_mansion' ||
      target === 'college_campus' ||
      target === 'final_realm' ||
      target === 'birthday_island';

    for (const wm of worldMaps.values()) {
      wm.group.visible = target === 'world_map' && wm.worldId === worldMapId;
    }
    activeWorldMap = target === 'world_map' && worldMapId ? worldMaps.get(worldMapId) ?? null : null;

    const setShadowBounds = (halfSize: number, far: number) => {
      keyLight.shadow.camera.left = -halfSize;
      keyLight.shadow.camera.right = halfSize;
      keyLight.shadow.camera.top = halfSize;
      keyLight.shadow.camera.bottom = -halfSize;
      keyLight.shadow.camera.far = far;
      keyLight.shadow.camera.updateProjectionMatrix();
    };

    if (target === 'login') {
      setShadowBounds(8, 26);
      renderer.toneMappingExposure = 0.92;
      camera.far = 160;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.12;
      bloomPass.threshold = 1.28;
      scene.fog = new THREE.FogExp2(0x1a1538, 0.014);
      scene.environmentIntensity = 0.16;
      hemiLight.color.setHex(0x96a8f5);
      hemiLight.groundColor.setHex(0x36243d);
      hemiLight.intensity = 0.62;
      keyLight.color.setHex(0xffe4c8);
      keyLight.intensity = 1.42;
      keyLight.position.set(3.2, 5.8, 6.2);
      warmLanternFill.position.set(-2.0, 1.85, 2.9);
      warmLanternFill.intensity = 4.5;

      avatar.root.position.copy(loginScene.avatarSeatPosition);
      avatar.root.rotation.set(0, loginScene.avatarSeatRotationY, 0);
      avatar.applyWardrobe(LOGIN_OUTFIT);
      avatar.setMode('sit');

      controls.enabled = false;
      controls.enablePan = false;
      controls.autoRotate = false;
      camera.position.copy(loginScene.cameraPosition);
      camera.lookAt(loginScene.cameraTarget);
    } else if (target === 'world_map' && activeWorldMap) {
      setShadowBounds(28, 105);
      const L = activeWorldMap.lighting;
      renderer.toneMappingExposure = L.exposure;
      camera.far = 360;
      camera.updateProjectionMatrix();
      bloomPass.strength = L.bloomStrength;
      bloomPass.threshold = L.bloomThreshold;
      scene.fog = new THREE.FogExp2(L.fogColor, L.fogDensity);
      scene.environmentIntensity = L.envIntensity;
      hemiLight.color.setHex(L.hemiSkyColor);
      hemiLight.groundColor.setHex(L.hemiGroundColor);
      hemiLight.intensity = L.hemiIntensity;
      keyLight.color.setHex(L.keyColor);
      keyLight.intensity = L.keyIntensity;
      keyLight.position.set(L.keyPosition[0], L.keyPosition[1], L.keyPosition[2]);
      rimLight.color.setHex(L.rimColor);
      rimLight.intensity = L.rimIntensity;
      rimLight.position.set(L.rimPosition[0], L.rimPosition[1], L.rimPosition[2]);
      warmLanternFill.intensity = 0;

      activeWorldMap.setSelectedSublocation(null);
      activeWorldMap.setHoveredSublocation(null);

      exploreCamGoalPos = null;
      exploreCamGoalTarget = null;
      exploreAutoRotate = false;

      controls.enabled = true;
      controls.enablePan = true;
      controls.autoRotate = false;
      controls.autoRotateSpeed = 0.45;
      controls.minDistance = activeWorldMap.minDistance;
      controls.maxDistance = activeWorldMap.maxDistance;
      controls.minPolarAngle = 0.16;
      controls.maxPolarAngle = Math.PI * 0.43;
      const isPortrait = window.innerHeight > window.innerWidth;
      controls.target.copy(activeWorldMap.defaultCameraTarget);
      // Start slightly elevated and swoop smoothly into the island overview
      const destPos = isPortrait ? activeWorldMap.portraitCameraPosition : activeWorldMap.defaultCameraPosition;
      camera.position.copy(destPos).add(new THREE.Vector3(0, 7.5, 9.0));
      exploreCamGoalPos = destPos.clone();
      exploreCamGoalTarget = activeWorldMap.defaultCameraTarget.clone();
      controls.update();
    } else if (target === 'harbour') {
      const hScene = ensureHarbourScene();
      hScene.group.visible = true;
      setShadowBounds(64, 195);
      renderer.toneMappingExposure = 1.06;
      camera.far = 1600;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.14;
      bloomPass.threshold = 1.14;
      scene.fog = new THREE.FogExp2(0x96daf6, 0.00042);
      scene.environmentIntensity = 0.46;
      hemiLight.color.setHex(0xd8f3ff);
      hemiLight.groundColor.setHex(0x6e5d46);
      hemiLight.intensity = 1.15;
      keyLight.color.setHex(0xfff4d8);
      keyLight.intensity = 2.22;
      keyLight.position.set(34, 54, -30);
      rimLight.color.setHex(0x68cfff);
      rimLight.intensity = 0.68;
      rimLight.position.set(-28, 24, 34);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      hScene.onEnter(avatar, camera, spawnLocation);
      const isSunsetSpawn = spawnLocation === 'sunset_pier';
      sunsetBlend = isSunsetSpawn ? 1 : 0;
      hScene.setSunsetAtmosphere(sunsetBlend);
      if (isSunsetSpawn) {
        scene.fog = new THREE.FogExp2(0xe69f72, 0.00086);
        hemiLight.color.setHex(0xffcca0);
        hemiLight.groundColor.setHex(0x5a404f);
        hemiLight.intensity = 1.05;
        keyLight.color.setHex(0xffb466);
        keyLight.intensity = 2.35;
        rimLight.color.setHex(0xff8e68);
        keyLight.target.position.set(avatar.root.position.x, 0, avatar.root.position.z);
        keyLight.position.set(avatar.root.position.x + 52, 16, avatar.root.position.z + 30);
      } else {
        keyLight.target.position.set(avatar.root.position.x, 0, avatar.root.position.z);
        keyLight.position.set(avatar.root.position.x + 28, 48, avatar.root.position.z - 32);
      }
    } else if (target === 'carnival') {
      const cScene = ensureCarnivalScene();
      cScene.group.visible = true;
      setShadowBounds(56, 175);
      renderer.toneMappingExposure = 1.04;
      camera.far = 1200;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.24;
      bloomPass.threshold = 1.04;
      scene.fog = new THREE.FogExp2(0x1f173c, 0.00145);
      scene.environmentIntensity = 0.42;
      hemiLight.color.setHex(0xc8b6ff);
      hemiLight.groundColor.setHex(0x4c3658);
      hemiLight.intensity = 1.12;
      keyLight.color.setHex(0xffe2bc);
      keyLight.intensity = 1.72;
      rimLight.color.setHex(0x98b4ff);
      rimLight.intensity = 0.82;
      rimLight.position.set(-34, 28, -32);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      cScene.onEnter(avatar, camera, carnivalSpawn);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 24, 46, avatar.root.position.z + 28);
    } else if (target === 'neon_city') {
      const nScene = ensureNeonCityScene();
      nScene.group.visible = true;
      setShadowBounds(62, 190);
      renderer.toneMappingExposure = 1.06;
      camera.far = 1800;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.18;
      bloomPass.threshold = 1.18;
      scene.fog = new THREE.FogExp2(0x131d40, 0.00115);
      scene.environmentIntensity = 0.44;
      hemiLight.color.setHex(0xb8d4ff);
      hemiLight.groundColor.setHex(0x2c2e54);
      hemiLight.intensity = 1.18;
      keyLight.color.setHex(0xdceeff);
      keyLight.intensity = 1.65;
      rimLight.color.setHex(0xff7ae2);
      rimLight.intensity = 0.78;
      rimLight.position.set(-36, 30, -34);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      nScene.onEnter(avatar, camera, neonSpawn);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 26, avatar.root.position.y + 48, avatar.root.position.z + 30);
    } else if (target === 'mystery_forest') {
      const fScene = ensureMysteryForestScene();
      fScene.group.visible = true;
      setShadowBounds(64, 195);
      renderer.toneMappingExposure = 1.05;
      camera.far = 1200;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.22;
      bloomPass.threshold = 1.12;
      scene.fog = new THREE.FogExp2(0x1b2442, 0.00145);
      scene.environmentIntensity = 0.42;
      hemiLight.color.setHex(0xbcd8ff);
      hemiLight.groundColor.setHex(0x284038);
      hemiLight.intensity = 1.15;
      keyLight.color.setHex(0xffd6a0);
      keyLight.intensity = 1.85;
      rimLight.color.setHex(0x66e6ff);
      rimLight.intensity = 0.72;
      rimLight.position.set(-40, 34, -36);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      fScene.onEnter(avatar, camera, forestSpawn);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 32, avatar.root.position.y + 42, avatar.root.position.z - 34);
    } else if (target === 'ice_land') {
      const iScene = ensureIceLandScene();
      iScene.group.visible = true;
      setShadowBounds(68, 210);
      renderer.toneMappingExposure = 0.88;
      camera.far = 1800;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.14;
      bloomPass.threshold = 1.38;
      scene.fog = new THREE.FogExp2(0x0f1f44, 0.00028);
      scene.environmentIntensity = 0.24;
      hemiLight.color.setHex(0x8cb8f0);
      hemiLight.groundColor.setHex(0x182a4c);
      hemiLight.intensity = 0.66;
      keyLight.color.setHex(0xd4e6ff);
      keyLight.intensity = 1.12;
      rimLight.color.setHex(0x52c8ff);
      rimLight.intensity = 0.52;
      rimLight.position.set(-44, 38, -38);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      iScene.onEnter(avatar, camera, iceSpawn);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 34, avatar.root.position.y + 46, avatar.root.position.z - 32);
    } else if (target === 'underwater_world') {
      const uScene = ensureUnderwaterWorldScene();
      uScene.group.visible = true;
      setShadowBounds(68, 210);
      renderer.toneMappingExposure = 0.98;
      camera.far = 1800;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.16;
      bloomPass.threshold = 1.24;
      scene.fog = new THREE.FogExp2(0x0a446e, 0.0028);
      scene.environmentIntensity = 0.36;
      hemiLight.color.setHex(0x88e6ff);
      hemiLight.groundColor.setHex(0x103652);
      hemiLight.intensity = 1.05;
      keyLight.color.setHex(0xd4f6ff);
      keyLight.intensity = 1.65;
      rimLight.color.setHex(0x46e8ff);
      rimLight.intensity = 0.65;
      rimLight.position.set(-40, 34, -36);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      uScene.onEnter(avatar, camera, underwaterSpawn);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 30, avatar.root.position.y + 46, avatar.root.position.z - 28);
    } else if (target === 'galaxy_zone') {
      const gScene = ensureGalaxyZoneScene();
      gScene.group.visible = true;
      setShadowBounds(68, 220);
      camera.far = 2200;
      camera.updateProjectionMatrix();
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      gScene.onEnter(avatar, camera, galaxyInitialDest);

      const atm = gScene.getActiveAtmosphere();
      renderer.toneMappingExposure = atm.exposure;
      bloomPass.strength = atm.bloomStrength;
      bloomPass.threshold = atm.bloomThreshold;
      scene.fog = new THREE.FogExp2(atm.fogColor, atm.fogDensity);
      scene.environmentIntensity = 0.34;
      hemiLight.color.setHex(atm.hemiSky);
      hemiLight.groundColor.setHex(atm.hemiGround);
      hemiLight.intensity = atm.hemiIntensity;
      keyLight.color.setHex(atm.keyColor);
      keyLight.intensity = atm.keyIntensity;
      rimLight.color.setHex(atm.rimColor);
      rimLight.intensity = atm.rimIntensity;
      rimLight.position.set(-42, 36, -38);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 28, avatar.root.position.y + 48, avatar.root.position.z + 28);
    } else if (target === 'sishnas_mansion') {
      const mScene = ensureMansionScene();
      mScene.group.visible = true;
      setShadowBounds(64, 210);
      camera.far = 1400;
      camera.updateProjectionMatrix();
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      mScene.onEnter(avatar, camera, mansionSpawn);

      const atm = mScene.getAtmosphereState();
      renderer.toneMappingExposure = atm.exposure;
      bloomPass.strength = 0.24;
      bloomPass.threshold = 0.92;
      scene.fog = new THREE.FogExp2(atm.fogHex, atm.fogDensity);
      scene.environmentIntensity = 0.42;
      hemiLight.color.setHex(atm.hemiSky);
      hemiLight.groundColor.setHex(atm.hemiGround);
      hemiLight.intensity = atm.hemiIntensity;
      keyLight.color.setHex(atm.keyHex);
      keyLight.intensity = atm.keyIntensity;
      rimLight.color.setHex(0xffb878);
      rimLight.intensity = 0.58;
      rimLight.position.set(-44, 34, -36);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 32, avatar.root.position.y + 44, avatar.root.position.z - 28);
    } else if (target === 'college_campus' && campusId) {
      const cScene = ensureCollegeCampusScene(campusId);
      activeCampusScene = cScene;
      cScene.group.visible = true;
      cScene.setNpcNameLabelsEnabled(savedState.settings.showNpcNameLabels !== false);
      setShadowBounds(campusId === 'huggamug_cafe' ? 28 : campusId === 'rapid_tech' ? 38 : 88, 260);
      camera.far = campusId === 'gec_thrissur' ? 2200 : 1400;
      camera.updateProjectionMatrix();

      if (campusId === 'huggamug_cafe') {
        renderer.toneMappingExposure = 1.05;
        bloomPass.strength = 0.24;
        bloomPass.threshold = 0.92;
        scene.fog = new THREE.FogExp2(0x0c1120, 0.0082);
        scene.environmentIntensity = 0.34;
        hemiLight.color.setHex(0x6e82b8);
        hemiLight.groundColor.setHex(0x5a4228);
        hemiLight.intensity = 0.95;
        keyLight.color.setHex(0xffdda8);
        keyLight.intensity = 1.05;
        rimLight.color.setHex(0x6684cc);
        rimLight.intensity = 0.45;
        rimLight.position.set(-22, 18, -20);
        warmLanternFill.color.setHex(0xffb656);
        warmLanternFill.position.set(-0.4, 3.6, 2.2);
        warmLanternFill.intensity = 5.2;
      } else if (campusId === 'rapid_tech') {
        renderer.toneMappingExposure = 0.88;
        bloomPass.strength = 0.12;
        bloomPass.threshold = 1.24;
        scene.fog = new THREE.FogExp2(0xc8daea, 0.00065);
        scene.environmentIntensity = 0.32;
        hemiLight.color.setHex(0xd4e8ff);
        hemiLight.groundColor.setHex(0x4a5c6e);
        hemiLight.intensity = 0.86;
        keyLight.color.setHex(0xfff4dc);
        keyLight.intensity = 1.55;
        rimLight.color.setHex(0x64b4ff);
        rimLight.intensity = 0.48;
        rimLight.position.set(-34, 28, -28);
        warmLanternFill.intensity = 0;
      } else {
        renderer.toneMappingExposure = 1.04;
        bloomPass.strength = 0.14;
        bloomPass.threshold = 1.18;
        scene.fog = new THREE.FogExp2(0xd8e6d8, campusId === 'gec_thrissur' ? 0.00046 : 0.0014);
        scene.environmentIntensity = 0.48;
        hemiLight.color.setHex(0xdff2ff);
        hemiLight.groundColor.setHex(0x526e46);
        hemiLight.intensity = 1.18;
        keyLight.color.setHex(0xfff4d6);
        keyLight.intensity = 2.18;
        rimLight.color.setHex(0x88c8ff);
        rimLight.intensity = 0.56;
        rimLight.position.set(-42, 34, -36);
        warmLanternFill.intensity = 0;
      }

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      cScene.onEnter(avatar, camera);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 36, avatar.root.position.y + 52, avatar.root.position.z + 32);
    } else if (target === 'final_realm' && finalRealmId) {
      const rScene = ensureFinalRealmScene(finalRealmId);
      activeFinalRealmScene = rScene;
      rScene.group.visible = true;
      const atm = FINAL_REALMS_BY_ID[finalRealmId].atmosphere;
      setShadowBounds(72, 220);
      renderer.toneMappingExposure = atm.exposure;
      camera.far = 1100;
      camera.updateProjectionMatrix();
      bloomPass.strength = atm.bloomStrength;
      bloomPass.threshold = atm.bloomThreshold;
      scene.fog = new THREE.FogExp2(atm.fogColor, atm.fogDensity);
      scene.environmentIntensity = atm.envIntensity;
      hemiLight.color.setHex(atm.hemiSky);
      hemiLight.groundColor.setHex(atm.hemiGround);
      hemiLight.intensity = atm.hemiIntensity;
      keyLight.color.setHex(atm.keyColor);
      keyLight.intensity = atm.keyIntensity;
      rimLight.color.setHex(atm.rimColor);
      rimLight.intensity = atm.rimIntensity;
      rimLight.position.set(-42, 34, -36);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      rScene.onEnter(avatar, camera, finalRealmSubId);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(
        avatar.root.position.x + atm.keyOffset[0],
        avatar.root.position.y + atm.keyOffset[1],
        avatar.root.position.z + atm.keyOffset[2]
      );
    } else if (target === 'birthday_island') {
      if (!birthdayIslandScene) {
        birthdayIslandScene = buildBirthdaySurpriseIslandScene({
          grassTex: exploreGrassTex,
          sandTex: exploreSandTex,
        });
        birthdayIslandScene.setAudioHooks({
          onFootstep: (surface) => audio.playFootstep(surface),
          onBirthdaySong: () => audio.playBirthdaySong(),
          onCandleBlow: () => audio.playCandleBlow(),
          onApplause: () => audio.playApplause(),
          onFireworkBurst: () => audio.playFireworkBurst(),
          onChime: () => audio.playChime(),
        });
        scene.add(birthdayIslandScene.group);
      }
      birthdayIslandScene.group.visible = true;
      birthdayIslandScene.setLabelsVisible(!immersiveHud.isHidden() && (savedState.settings.showNpcNameLabels ?? true));
      const atm = birthdayIslandScene.getAtmosphereState();
      setShadowBounds(64, 220);
      renderer.toneMappingExposure = atm.exposure;
      camera.far = 620;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.13;
      bloomPass.threshold = 1.26;
      scene.fog = new THREE.FogExp2(atm.fogHex, atm.fogDensity);
      scene.environmentIntensity = 0.34;
      hemiLight.color.setHex(atm.hemiSky);
      hemiLight.groundColor.setHex(atm.hemiGround);
      hemiLight.intensity = atm.hemiIntensity;
      keyLight.color.setHex(atm.keyHex);
      keyLight.intensity = atm.keyIntensity;
      rimLight.color.setHex(0xffb8dc);
      rimLight.intensity = 0.65;
      rimLight.position.set(-34, 28, -28);
      warmLanternFill.intensity = 0;

      controls.enabled = false;
      controls.autoRotate = false;
      avatar.applyWardrobe(savedState.wardrobe);
      birthdayIslandScene.onEnter(avatar, camera);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 28, avatar.root.position.y + 42, avatar.root.position.z + 24);
    } else if (target === 'explore') {
      setShadowBounds(42, 130);
      renderer.toneMappingExposure = 0.92;
      camera.far = 340;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.17;
      bloomPass.threshold = 1.18;
      scene.fog = new THREE.FogExp2(0x231b40, 0.002);
      scene.environmentIntensity = 0.36;
      hemiLight.color.setHex(0xb4c8ff);
      hemiLight.groundColor.setHex(0x223854);
      hemiLight.intensity = 0.92;
      keyLight.color.setHex(0xffd8a6);
      keyLight.intensity = 1.56;
      keyLight.position.set(28, 38, 32);
      rimLight.color.setHex(0x74c0ff);
      rimLight.intensity = 0.72;
      rimLight.position.set(-24, 22, -26);
      warmLanternFill.intensity = 0;

      exploreCamGoalPos = null;
      exploreCamGoalTarget = null;
      exploreAutoRotate = false;

      controls.enabled = true;
      controls.enablePan = true;
      controls.autoRotate = false;
      controls.autoRotateSpeed = 0.55;
      controls.minDistance = 12;
      controls.maxDistance = 78;
      controls.minPolarAngle = 0.14;
      controls.maxPolarAngle = Math.PI * 0.44;
      const isPortrait = window.innerHeight > window.innerWidth;
      controls.target.copy(exploreScene.defaultCameraTarget);
      camera.position.copy(exploreScene.defaultCameraPosition);
      if (isPortrait) {
        camera.position.set(0, 32, 62);
      }
      controls.update();
    } else {
      setShadowBounds(8, 26);
      renderer.toneMappingExposure = 0.92;
      camera.far = 160;
      camera.updateProjectionMatrix();
      bloomPass.strength = 0.12;
      bloomPass.threshold = 1.28;
      scene.fog = new THREE.FogExp2(0x352c4d, 0.012);
      scene.environmentIntensity = 0.34;
      hemiLight.color.setHex(0xfff2e6);
      hemiLight.groundColor.setHex(0xa8867c);
      hemiLight.intensity = 1.08;
      keyLight.color.setHex(0xfff4e6);
      keyLight.intensity = 1.24;
      // Flattering soft-studio beauty key angle (eliminates harsh downward chin/cheek/eye shadows)
      keyLight.position.set(1.8, 3.2, 6.2);
      warmLanternFill.color.setHex(0xffd6b0);
      warmLanternFill.position.set(-1.9, 1.58, 2.7);
      warmLanternFill.intensity = 4.2;

      avatar.root.position.copy(lobbyScene.avatarCenter);
      avatar.root.rotation.set(0, 0, 0);
      avatar.applyWardrobe(savedState.wardrobe);
      avatar.setMode('showcase');

      controls.enabled = true;
      controls.enablePan = false;
      controls.autoRotate = false;
      controls.minDistance = 1.15;
      controls.maxDistance = 5.4;
      controls.minPolarAngle = Math.PI * 0.24;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.target.copy(lobbyScene.cameraTarget);
      camera.position.copy(lobbyScene.cameraPosition);
      controls.update();
    }
  };

  // Apply Profile studio lighting mood & framing without changing light count
  const setProfileCameraView = (view: 'full_body' | 'portrait' | 'footwear') => {
    const isPortraitViewport = window.innerHeight > window.innerWidth;
    if (view === 'portrait') {
      controls.minDistance = 0.65;
      controls.maxDistance = 3.8;
      controls.minPolarAngle = Math.PI * 0.2;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.target.set(0, 1.44, 0);
      camera.position.set(0, 1.48, isPortraitViewport ? 1.85 : 1.52);
    } else if (view === 'footwear') {
      controls.minDistance = 0.65;
      controls.maxDistance = 3.8;
      controls.minPolarAngle = Math.PI * 0.22;
      controls.maxPolarAngle = Math.PI * 0.54;
      controls.target.set(0, 0.22, 0.02);
      camera.position.set(0.32, 0.42, isPortraitViewport ? 1.55 : 1.25);
    } else {
      controls.minDistance = 1.05;
      controls.maxDistance = 5.2;
      controls.minPolarAngle = Math.PI * 0.22;
      controls.maxPolarAngle = Math.PI * 0.52;
      // On tall mobile portrait viewports, frame full-body cleanly above the bottom info cards
      if (isPortraitViewport) {
        controls.target.set(0, 0.52, 0);
        camera.position.set(0, 1.24, 5.05);
      } else {
        controls.target.set(0, 0.94, 0);
        camera.position.set(0, 1.34, 3.68);
      }
    }
    controls.update();
  };

  const applyProfileShowcaseScene = (prefs: ProfileDisplayPrefs, resetCamera = true) => {
    if (prefs.lightingMood === 'rose_studio') {
      scene.fog = new THREE.FogExp2(0x3a203e, 0.014);
      scene.environmentIntensity = 0.36;
      hemiLight.color.setHex(0xffe9f2);
      hemiLight.groundColor.setHex(0x8e5c78);
      hemiLight.intensity = 1.12;
      keyLight.color.setHex(0xfff0e6);
      keyLight.intensity = 1.32;
      keyLight.position.set(2.0, 3.3, 6.0);
      rimLight.color.setHex(0xe8a0cc);
      rimLight.intensity = 0.92;
      warmLanternFill.color.setHex(0xffc9b8);
      warmLanternFill.position.set(-2.0, 1.62, 2.7);
      warmLanternFill.intensity = 4.4;
    } else if (prefs.lightingMood === 'moonlit_palace') {
      scene.fog = new THREE.FogExp2(0x161938, 0.014);
      scene.environmentIntensity = 0.32;
      hemiLight.color.setHex(0xd4e2ff);
      hemiLight.groundColor.setHex(0x3c3464);
      hemiLight.intensity = 1.04;
      keyLight.color.setHex(0xf2f4ff);
      keyLight.intensity = 1.28;
      keyLight.position.set(1.9, 3.6, 6.2);
      rimLight.color.setHex(0x96b2ff);
      rimLight.intensity = 1.05;
      warmLanternFill.color.setHex(0xd4b8ff);
      warmLanternFill.position.set(-1.9, 1.65, 2.8);
      warmLanternFill.intensity = 3.8;
    } else {
      // Royal Twilight (default — matches Profile reference aesthetic)
      scene.fog = new THREE.FogExp2(0x2a1c3d, 0.013);
      scene.environmentIntensity = 0.35;
      hemiLight.color.setHex(0xf6e6ff);
      hemiLight.groundColor.setHex(0x764c6c);
      hemiLight.intensity = 1.1;
      keyLight.color.setHex(0xfff2e0);
      keyLight.intensity = 1.3;
      keyLight.position.set(1.8, 3.2, 6.2);
      rimLight.color.setHex(0xc49cff);
      rimLight.intensity = 0.88;
      warmLanternFill.color.setHex(0xffd2a8);
      warmLanternFill.position.set(-1.9, 1.58, 2.7);
      warmLanternFill.intensity = 4.3;
    }

    avatar.root.position.copy(lobbyScene.avatarCenter);
    avatar.root.rotation.set(0, 0, 0);
    avatar.applyWardrobe(savedState.wardrobe);
    avatar.setMode('idle');

    controls.enabled = true;
    controls.autoRotate = Boolean(prefs.autoRotate);
    controls.autoRotateSpeed = 1.15;
    if (resetCamera) {
      setProfileCameraView(prefs.cameraFraming ?? 'full_body');
    }
  };

  const restoreLobbyLighting = () => {
    scene.fog = new THREE.FogExp2(0x352c4d, 0.012);
    scene.environmentIntensity = 0.34;
    hemiLight.color.setHex(0xfff2e6);
    hemiLight.groundColor.setHex(0xa8867c);
    hemiLight.intensity = 1.08;
    keyLight.color.setHex(0xfff4e6);
    keyLight.intensity = 1.24;
    keyLight.position.set(1.8, 3.2, 6.2);
    rimLight.color.setHex(0x88a4ff);
    rimLight.intensity = 0.72;
    warmLanternFill.color.setHex(0xffd6b0);
    warmLanternFill.position.set(-1.9, 1.58, 2.7);
    warmLanternFill.intensity = 4.2;
    controls.autoRotate = false;
    controls.minDistance = 1.15;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = Math.PI * 0.24;
    controls.maxPolarAngle = Math.PI * 0.52;
  };

  // Smooth magical transition overlay between Login and Lobby
  const runTransition = (statusMsg: string, onMidpoint: () => void) => {
    audio.playWhoosh();
    setProgress(40, statusMsg);
    loadingOverlay.classList.remove('fade-out');
    window.setTimeout(() => {
      setProgress(85, 'Entering Sishna-World…');
      onMidpoint();
      window.setTimeout(() => {
        setProgress(100, 'Welcome!');
        loadingOverlay.classList.add('fade-out');
      }, 320);
    }, 360);
  };

  // 4. Initialise UI
  const ui = new SishnaUI(uiRoot, audio, {
    onPlayerAuthenticated() {
      currentRole = 'player';
      currentScreen = 'lobby';
      activeModal = 'none';
      devBypassUnlocks = false;
      savedState.profile.loginCount += 1;
      void saveState(SAVE_KEY, savedState);
      runTransition('Opening Royal Palace Lobby…', () => {
        lockscreenFx.setActive(false);
        activate3DScene('lobby');
        ui.setScreen('lobby', 'player');
        orientationFullscreen.setScreen('lobby');
        birthdayLetter.onLoginSuccess();
      });
    },
    onDeveloperAuthenticated() {
      currentRole = 'developer';
      currentScreen = 'lobby';
      activeModal = 'none';
      devBypassUnlocks = false;
      runTransition('Opening Royal Palace Lobby (Developer Access)…', () => {
        lockscreenFx.setActive(false);
        activate3DScene('lobby');
        ui.setScreen('lobby', 'developer');
        orientationFullscreen.setScreen('lobby');
        birthdayLetter.onLoginSuccess();
      });
    },
    onLogout() {
      currentRole = 'none';
      currentScreen = 'login';
      activeModal = 'none';
      devBypassUnlocks = false;
      controls.autoRotate = false;
      birthdayLetter.onLogout();
      orientationFullscreen.setScreen('login');
      runTransition('Returning to Login Screen…', () => {
        activate3DScene('login');
        lockscreenFx.setActive(true);
        ui.setScreen('login', 'none');
      });
    },
    onModalChange(modal) {
      if (modal === 'developer' && currentRole !== 'developer') {
        activeModal = 'none';
        return;
      }
      const prevModal = activeModal;
      activeModal = modal;
      if (modal === 'explore') {
        unlockAchievement('explorer', 100);
        if (currentScreen === 'lobby') {
          activate3DScene('explore');
          const initialId = window.innerWidth >= 900 ? 'aswins_special_surprise' : null;
          exploreScene.setSelectedWorld(initialId);
        }
        return;
      }
      if (prevModal === 'explore' && currentScreen === 'lobby') {
        exploreScene.setSelectedWorld(null);
        exploreScene.setHoveredWorld(null);
        activate3DScene('lobby');
      }
      if (modal === 'profile' && currentScreen === 'lobby') {
        const prefs: ProfileDisplayPrefs = {
          ...DEFAULT_PROFILE_PREFS,
          ...(savedState.profilePrefs ?? {}),
        };
        applyProfileShowcaseScene(prefs, true);
        return;
      }
      if (prevModal === 'profile' && currentScreen === 'lobby') {
        restoreLobbyLighting();
        avatar.setMode(savedState.settings.autoShowcase ? 'showcase' : 'idle');
      }
      if (prevModal === 'wardrobe' && modal !== 'wardrobe' && currentScreen === 'lobby') {
        restoreLobbyLighting();
        avatar.setMode(savedState.settings.autoShowcase ? 'showcase' : 'idle');
      }
      if (modal === 'wardrobe' && currentScreen === 'lobby') {
        const isPortrait = window.innerHeight > window.innerWidth;
        avatar.setMode('idle');
        controls.autoRotate = false;
        controls.minDistance = 0.85;
        controls.maxDistance = 5.2;
        controls.minPolarAngle = Math.PI * 0.2;
        controls.maxPolarAngle = Math.PI * 0.54;
        if (isPortrait) {
          controls.target.set(0, 0.52, 0);
          camera.position.set(0, 1.24, 4.75);
        } else {
          // Offset target right so Sishna stands visually centered in the open stage between Left Sidebar and Right Panel
          controls.target.set(0.36, 0.94, 0);
          camera.position.set(0.36, 1.32, 3.65);
        }
        controls.update();
      } else if (modal === 'developer') {
        controls.target.set(0.38, 0.96, 0);
        camera.position.copy(lobbyScene.cameraPosition);
        controls.update();
      } else if (currentScreen === 'lobby') {
        controls.target.set(0, 0.96, 0);
        camera.position.copy(lobbyScene.cameraPosition);
        controls.update();
      }
    },
    onHairStudioModeChange(active: boolean) {
      if (currentScreen !== 'lobby') return;
      if (active) {
        avatar.setMode('idle');
        controls.minDistance = 0.56;
        controls.maxDistance = 3.6;
        controls.minPolarAngle = Math.PI * 0.16;
        controls.maxPolarAngle = Math.PI * 0.65;
        controls.target.set(0, 1.44, 0);
        camera.position.set(0, 1.50, 1.38);
        controls.update();
      } else {
        controls.minDistance = 1.15;
        controls.maxDistance = 5.4;
        controls.minPolarAngle = Math.PI * 0.24;
        controls.maxPolarAngle = Math.PI * 0.52;
        avatar.setMode(savedState.settings.autoShowcase ? 'showcase' : 'idle');
        controls.target.set(activeModal === 'wardrobe' ? 0.38 : 0, 0.96, 0);
        camera.position.copy(lobbyScene.cameraPosition);
        controls.update();
      }
    },
    onHairPreview(hairId: string, hairColor: string, hairAccessories: string[]) {
      avatar.previewHair(hairId, hairColor, hairAccessories);
    },
    onAccessoryPreview(hairAccessories: string[], accessories: string[]) {
      avatar.previewAccessories(
        savedState.wardrobe.hair,
        savedState.wardrobe.hairColor ?? 'natural_black',
        hairAccessories,
        accessories
      );
    },
    onBeautyPreview(beauty: BeautyState) {
      avatar.applyBeauty(beauty);
    },
    onExpressionChange(expr: FacialExpression) {
      avatar.setExpression(expr);
    },
    onSaveBeautyLooks(looks: SavedBeautyLook[]) {
      savedState.savedBeautyLooks = looks.map((lk) => ({ ...lk, state: cloneBeautyState(lk.state) }));
      void saveState(SAVE_KEY, savedState);
    },
    onHairStudioCamera(action: string) {
      const target = controls.target;
      const offset = camera.position.clone().sub(target);
      const dist = THREE.MathUtils.clamp(offset.length(), 0.42, 3.2);
      if (action === 'front' || action === 'reset') {
        target.set(0, 1.44, 0);
        camera.position.set(0, 1.50, 1.38);
      } else if (action === 'back') {
        target.set(0, 1.42, 0);
        camera.position.set(0, 1.48, -1.38);
      } else if (action === 'left') {
        target.set(0, 1.44, 0);
        camera.position.set(-1.38, 1.48, 0.05);
      } else if (action === 'right') {
        target.set(0, 1.44, 0);
        camera.position.set(1.38, 1.48, 0.05);
      } else if (action === 'three_quarter') {
        target.set(0, 1.44, 0);
        camera.position.set(0.96, 1.52, 1.02);
      } else if (action === 'closeup' || action === 'face') {
        target.set(0, 1.535, 0.02);
        camera.position.set(0, 1.545, 0.62);
      } else if (action === 'face_macro') {
        target.set(0, 1.535, 0.03);
        camera.position.set(0, 1.542, 0.46);
      } else if (action === 'face_left') {
        target.set(0, 1.535, 0.01);
        camera.position.set(-0.62, 1.545, 0.04);
      } else if (action === 'face_right') {
        target.set(0, 1.535, 0.01);
        camera.position.set(0.62, 1.545, 0.04);
      } else if (action === 'face_34') {
        target.set(0, 1.535, 0.02);
        camera.position.set(0.42, 1.552, 0.48);
      } else if (action === 'neck') {
        target.set(0, 1.32, 0);
        camera.position.set(0, 1.36, 0.78);
      } else if (action === 'wrists') {
        target.set(0, 0.84, 0);
        camera.position.set(0, 0.92, 1.12);
      } else if (action === 'ankles') {
        target.set(0, 0.16, 0);
        camera.position.set(0, 0.24, 0.95);
      } else if (action === 'full' || action === 'saree_front') {
        target.set(0.32, 0.90, 0);
        camera.position.set(0.32, 1.12, 3.15);
      } else if (action === 'saree_side') {
        target.set(0.0, 0.90, 0);
        camera.position.set(3.05, 1.12, 0.35);
      } else if (action === 'saree_back') {
        target.set(-0.32, 0.90, 0);
        camera.position.set(-0.32, 1.14, -3.15);
      } else if (action === 'saree_34') {
        target.set(0.24, 0.90, 0);
        camera.position.set(2.15, 1.16, 2.35);
      } else if (action === 'saree_detail') {
        target.set(0.18, 0.88, 0.04);
        camera.position.set(0.26, 0.96, 1.48);
      } else if (action === 'footwear_front') {
        target.set(0.10, 0.12, 0.03);
        camera.position.set(0.18, 0.30, 0.92);
      } else if (action === 'footwear_side') {
        target.set(0.0, 0.11, 0.03);
        camera.position.set(0.92, 0.22, 0.10);
      } else if (action === 'footwear_back') {
        target.set(-0.08, 0.12, 0.0);
        camera.position.set(-0.14, 0.28, -0.92);
      } else if (action === 'footwear_top') {
        target.set(0.04, 0.08, 0.05);
        camera.position.set(0.12, 0.78, 0.38);
      } else if (action === 'footwear_34') {
        target.set(0.08, 0.12, 0.03);
        camera.position.set(0.64, 0.30, 0.68);
      } else if (action === 'wd_front') {
        const isPortrait = window.innerHeight > window.innerWidth;
        if (isPortrait) {
          target.set(0, 0.52, 0);
          camera.position.set(0, 1.24, 4.75);
        } else {
          target.set(0.36, 0.94, 0);
          camera.position.set(0.36, 1.32, 3.65);
        }
      } else if (action === 'wd_34') {
        target.set(0.24, 0.94, 0);
        camera.position.set(2.15, 1.32, 2.75);
      } else if (action === 'wd_side') {
        target.set(0.0, 0.94, 0);
        camera.position.set(3.45, 1.28, 0.28);
      } else if (action === 'wd_back') {
        target.set(-0.28, 0.94, 0);
        camera.position.set(-0.28, 1.30, -3.55);
      } else if (action === 'wd_feet') {
        target.set(0.16, 0.14, 0.03);
        camera.position.set(0.34, 0.36, 1.18);
      } else if (action === 'wd_hair') {
        const isPortrait = window.innerHeight > window.innerWidth;
        if (isPortrait) {
          target.set(0, 1.38, 0);
          camera.position.set(0, 1.48, 1.85);
        } else {
          target.set(0.18, 1.45, 0);
          camera.position.set(0.18, 1.52, 1.52);
        }
      } else if (action === 'wd_face') {
        const isPortrait = window.innerHeight > window.innerWidth;
        if (isPortrait) {
          target.set(0, 1.48, 0.02);
          camera.position.set(0, 1.52, 0.98);
        } else {
          target.set(0.12, 1.53, 0.02);
          camera.position.set(0.12, 1.545, 0.78);
        }
      } else if (action === 'rot_left' || action === 'rot_right') {
        const ang = action === 'rot_left' ? -Math.PI / 6 : Math.PI / 6;
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
        camera.position.copy(target).add(offset);
      } else if (action === 'zoom_in') {
        const nextDist = Math.max(0.42, dist * 0.80);
        offset.setLength(nextDist);
        camera.position.copy(target).add(offset);
      } else if (action === 'zoom_out') {
        const nextDist = Math.min(4.8, dist * 1.25);
        offset.setLength(nextDist);
        camera.position.copy(target).add(offset);
      }
      controls.update();
    },
    onHairStudioPose(mode: AnimationMode) {
      avatar.setMode(mode);
    },
    onWardrobePreview(w: WardrobeState) {
      avatar.applyWardrobe(w);
    },
    onWardrobeChange(w: WardrobeState) {
      savedState.wardrobe = {
        ...w,
        hairColor: w.hairColor ?? 'natural_black',
        hairAccessories: [...(w.hairAccessories ?? [])],
        accessories: [...w.accessories],
        beauty: hydrateBeautyState(w.beauty ?? savedState.wardrobe.beauty),
      };
      savedState.profile.outfitsTried += 1;
      avatar.applyWardrobe(savedState.wardrobe);
      unlockAchievement('style_icon', 150);
      void saveState(SAVE_KEY, savedState);
    },
    onProfileBioChange(bio: string) {
      savedState.profile.bio = bio.trim().slice(0, 220);
      void saveState(SAVE_KEY, savedState);
    },
    onProfilePrefsChange(prefs: ProfileDisplayPrefs) {
      savedState.profilePrefs = { ...DEFAULT_PROFILE_PREFS, ...prefs };
      if (activeModal === 'profile' && currentScreen === 'lobby') {
        applyProfileShowcaseScene(savedState.profilePrefs, false);
      }
      void saveState(SAVE_KEY, savedState);
    },
    onProfileCameraView(view: 'full_body' | 'portrait' | 'footwear') {
      if (activeModal === 'profile' && currentScreen === 'lobby') {
        setProfileCameraView(view);
      }
    },
    onSettingsChange(s: SettingsState) {
      applySettings(s);
    },
    onExploreSelectWorld(worldId: string | null) {
      exploreScene.setSelectedWorld(worldId);
      if (worldId) {
        const focus = exploreScene.getWorldFocusCamera(worldId);
        if (focus) {
          exploreCamGoalPos = focus.position;
          exploreCamGoalTarget = focus.target;
          exploreAutoRotate = false;
          controls.autoRotate = false;
        }
      }
    },
    onExploreHoverWorld(worldId: string | null) {
      exploreScene.setHoveredWorld(worldId);
    },
    onExploreToggleMapView(enabled: boolean) {
      if (enabled) {
        exploreCamGoalPos = exploreScene.mapCameraPosition.clone();
        exploreCamGoalTarget = exploreScene.mapCameraTarget.clone();
      } else {
        exploreCamGoalPos = exploreScene.defaultCameraPosition.clone();
        exploreCamGoalTarget = exploreScene.defaultCameraTarget.clone();
      }
      exploreAutoRotate = false;
      controls.autoRotate = false;
    },
    onExploreCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset') {
      if (active3DScene !== 'explore') return;
      if (action === 'reset') {
        exploreAutoRotate = false;
        controls.autoRotate = false;
        const isPortrait = window.innerHeight > window.innerWidth;
        exploreCamGoalPos = isPortrait
          ? new THREE.Vector3(0, 36, 54)
          : exploreScene.defaultCameraPosition.clone();
        exploreCamGoalTarget = exploreScene.defaultCameraTarget.clone();
        return;
      }
      if (action === 'rotate') {
        exploreAutoRotate = !exploreAutoRotate;
        controls.autoRotate = exploreAutoRotate;
        exploreCamGoalPos = null;
        exploreCamGoalTarget = null;
        return;
      }
      const offset = camera.position.clone().sub(controls.target);
      const dist = offset.length();
      const nextDist =
        action === 'zoom_in'
          ? Math.max(controls.minDistance, dist * 0.78)
          : Math.min(controls.maxDistance, dist * 1.26);
      offset.setLength(nextDist);
      exploreCamGoalPos = controls.target.clone().add(offset);
      exploreCamGoalTarget = controls.target.clone();
    },
    onExploreToggleFavourite(worldId: string) {
      const favs = new Set(savedState.favouriteWorlds ?? []);
      if (favs.has(worldId)) {
        favs.delete(worldId);
        ui.showToast('Removed from Favourites');
      } else {
        favs.add(worldId);
        ui.showToast('Added to Favourites ♥');
      }
      savedState.favouriteWorlds = [...favs];
      void saveState(SAVE_KEY, savedState);
    },
    onExploreOpenInteractiveWorldMap(worldId: string): boolean {
      const wm = worldMaps.get(worldId);
      if (!wm) return false;
      // Smooth zoom-in dive into the island in Explore, then switch to live 3D World Map!
      const focus = exploreScene.getWorldFocusCamera(worldId);
      if (focus) {
        const divePos = focus.target.clone().add(new THREE.Vector3(0.5, 4.2, 6.0));
        exploreCamGoalPos = divePos;
        exploreCamGoalTarget = focus.target.clone();
        exploreAutoRotate = false;
        controls.autoRotate = false;
      }
      pendingWorldMapId = worldId;
      pendingWorldMapTimer = 0.42;
      return true;
    },
    onWorldMapClose() {
      if (currentScreen === 'lobby' && activeModal === 'explore') {
        const prevWorldId = activeWorldMap?.worldId ?? 'paradise_island';
        activate3DScene('explore');
        exploreScene.setSelectedWorld(prevWorldId);
      }
    },
    onWorldMapSelectSublocation(subId: string | null) {
      if (!activeWorldMap) return;
      activeWorldMap.setSelectedSublocation(subId);
      if (subId) {
        const focus = activeWorldMap.getSublocationFocusCamera(subId);
        if (focus) {
          exploreCamGoalPos = focus.position;
          exploreCamGoalTarget = focus.target;
          exploreAutoRotate = false;
          controls.autoRotate = false;
        }
      }
    },
    onWorldMapHoverSublocation(subId: string | null) {
      if (!activeWorldMap) return;
      activeWorldMap.setHoveredSublocation(subId);
    },
    onWorldMapCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset') {
      if (active3DScene !== 'world_map' || !activeWorldMap) return;
      if (action === 'reset') {
        exploreAutoRotate = false;
        controls.autoRotate = false;
        const isPortrait = window.innerHeight > window.innerWidth;
        exploreCamGoalPos = (
          isPortrait ? activeWorldMap.portraitCameraPosition : activeWorldMap.defaultCameraPosition
        ).clone();
        exploreCamGoalTarget = activeWorldMap.defaultCameraTarget.clone();
        return;
      }
      if (action === 'rotate') {
        exploreAutoRotate = !exploreAutoRotate;
        controls.autoRotate = exploreAutoRotate;
        exploreCamGoalPos = null;
        exploreCamGoalTarget = null;
        return;
      }
      const offset = camera.position.clone().sub(controls.target);
      const dist = offset.length();
      const nextDist =
        action === 'zoom_in'
          ? Math.max(controls.minDistance, dist * 0.78)
          : Math.min(controls.maxDistance, dist * 1.26);
      offset.setLength(nextDist);
      exploreCamGoalPos = controls.target.clone().add(offset);
      exploreCamGoalTarget = controls.target.clone();
    },
    getActiveWorldMapConfig() {
      return activeWorldMap?.config ?? null;
    },
    onEnterPlayableLocation(worldId: string, subId: string): boolean {
      if (worldId === 'paradise_island' && subId === 'island_arrival_harbour') {
        activate3DScene('harbour', undefined, 'harbour');
        ui.showToast('Welcome to Island Arrival Harbour — Walk north to Palm Tree Resort or west to Crystal Beach!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'crystal_beach') {
        activate3DScene('harbour', undefined, 'crystal_beach');
        ui.showToast('Welcome to Crystal Beach — Follow the garden path east to Palm Tree Resort or Harbour!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'palm_tree_resort') {
        activate3DScene('harbour', undefined, 'palm_tree_resort');
        ui.showToast('Welcome to Palm Tree Resort — Connected to Harbour, Crystal Beach & Waterfall Valley!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'waterfall_valley') {
        activate3DScene('harbour', undefined, 'waterfall_valley');
        ui.showToast('Welcome to Waterfall Valley — Explore the bridges, viewing decks, resting gazebo & cascades!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'tropical_forest') {
        activate3DScene('harbour', undefined, 'tropical_forest');
        audio.setForestAmbience(true);
        ui.showToast('Welcome to Tropical Forest — Walk through the entrance gate, cross the stream bridges & climb to the viewpoint!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'horse_riding_trail') {
        activate3DScene('harbour', undefined, 'horse_riding_trail');
        audio.setForestAmbience(true);
        ui.showToast('Welcome to Horse Riding Trail — Meet the 6 horses in the paddock, care for them, mount up & ride the coastal loops!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'island_viewpoint') {
        activate3DScene('harbour', undefined, 'island_viewpoint');
        audio.setViewpointAmbience(true);
        ui.showToast('Welcome to Island Viewpoint — Climb the lantern-lit stairs to the summit gazebo for 360° panoramic ocean views!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'beachside_restaurant') {
        activate3DScene('harbour', undefined, 'beachside_restaurant');
        ui.showToast('Welcome to Beachside Restaurant — Explore the thatched dining hall, ocean deck, kitchen & sandy cove!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'hidden_lagoon') {
        activate3DScene('harbour', undefined, 'hidden_lagoon');
        audio.setLagoonAmbience(true);
        ui.showToast('Welcome to Hidden Lagoon — Step through the timber gate to explore the waterfalls, boardwalk, sea arch & ocean pier!');
        return true;
      }
      if (worldId === 'paradise_island' && subId === 'sunset_pier') {
        activate3DScene('harbour', undefined, 'sunset_pier');
        audio.setSunsetPierAmbience(true);
        ui.showToast('Welcome to Sunset Pier — Walk through the timber arch, relax under the pergolas & watch the golden sunset!');
        return true;
      }
      if (worldId === 'dream_carnival') {
        const zDef = CARNIVAL_ZONE_BY_ID.get(subId as CarnivalSpawnLocation);
        if (zDef) {
          activate3DScene('carnival', undefined, 'harbour', zDef.id);
          ui.showToast(`Welcome to ${zDef.label} — Walk seamlessly across all 10 Dream Carnival zones or press V for Aerial View!`);
          return true;
        }
      }
      if (worldId === 'neon_city') {
        const resolved = resolveNeonCitySpawnId(subId);
        const zDef = resolved ? NEON_CITY_ZONE_BY_ID.get(resolved) : undefined;
        if (zDef) {
          activate3DScene('neon_city', undefined, 'harbour', 'grand_carnival_entrance', zDef.id);
          ui.showToast(`Welcome to ${zDef.label} — Explore all 10 connected Neon City districts or press V for Aerial View!`);
          return true;
        }
      }
      if (worldId === 'mystery_forest') {
        const resolved = resolveMysteryForestSpawnId(subId);
        const zDef = resolved ? MYSTERY_FOREST_ZONE_BY_ID.get(resolved) : undefined;
        if (zDef) {
          activate3DScene('mystery_forest', undefined, 'harbour', 'grand_carnival_entrance', 'neon_downtown', zDef.id);
          ui.showToast(`Welcome to ${zDef.label} — Explore all 10 connected Mystery Forest destinations or press V for Aerial View!`);
          return true;
        }
      }
      if (worldId === 'ice_land') {
        const resolved = resolveIceLandSpawnId(subId);
        const zDef = resolved ? ICE_LAND_ZONE_BY_ID.get(resolved) : undefined;
        if (zDef) {
          activate3DScene('ice_land', undefined, 'harbour', 'grand_carnival_entrance', 'neon_downtown', 'forest_entrance', zDef.id);
          ui.showToast(`Welcome to ${zDef.label} — Explore all 10 connected Ice Land destinations or press V for Aerial View!`);
          return true;
        }
      }
      if (worldId === 'underwater_world') {
        const resolved = resolveUnderwaterSpawnId(subId);
        const zDef = resolved ? UNDERWATER_ZONE_BY_ID.get(resolved) : undefined;
        if (zDef) {
          activate3DScene('underwater_world', undefined, 'harbour', 'grand_carnival_entrance', 'neon_downtown', 'forest_entrance', 'snowfall_arrival_village', zDef.id);
          ui.showToast(
            zDef.isAboveWater
              ? `Welcome to ${zDef.label} — Board a Submarine or walk down the glass tubes into Underwater World!`
              : `Welcome to ${zDef.label} — Explore all 10 Underwater World destinations or press V for Aerial View!`
          );
          return true;
        }
      }
      if (worldId === 'galaxy_zone') {
        const resolved = resolveGalaxyDestinationId(subId);
        activate3DScene(
          'galaxy_zone',
          undefined,
          'harbour',
          'grand_carnival_entrance',
          'neon_downtown',
          'forest_entrance',
          'snowfall_arrival_village',
          'submarine_station',
          resolved
        );
        if (resolved) {
          const def = GALAXY_DESTINATION_BY_ID.get(resolved);
          ui.showToast(`Welcome to ${def?.name ?? 'Galaxy Zone'} — Walk around, open EXPLORE THIS WORLD, or use Personal Spacecraft!`);
        } else {
          ui.showToast('Welcome to Galaxy Zone — Open PERSONAL SPACECRAFT to travel at light speed to all 10 worlds!');
        }
        return true;
      }
      if (worldId === 'sishnas_mansion') {
        const resolved = resolveMansionSpawnId(subId) ?? 'grand_mansion_entrance';
        const zDef = MANSION_ZONE_BY_ID.get(resolved);
        activate3DScene(
          'sishnas_mansion',
          undefined,
          'harbour',
          'grand_carnival_entrance',
          'neon_downtown',
          'forest_entrance',
          'snowfall_arrival_village',
          'submarine_station',
          null,
          resolved
        );
        ui.showToast(
          `Welcome to ${zDef?.label ?? "Sishna's Mansion"} — Explore all 10 locations, Harbour Gate & Personal Yacht, or press V for Aerial View!`
        );
        return true;
      }
      if (
        worldId === 'aswins_special_surprise' &&
        (subId === 'jyothi_engineering_college' ||
          subId === 'gec_thrissur' ||
          subId === 'huggamug_cafe' ||
          subId === 'rapid_tech')
      ) {
        const c = getCompanions();
        if (!c.aswinSpecialSurpriseEntered) {
          c.aswinSpecialSurpriseEntered = true;
          void saveState(SAVE_KEY, savedState);
        }
        activate3DScene(
          'college_campus',
          undefined,
          'harbour',
          'grand_carnival_entrance',
          'neon_downtown',
          'forest_entrance',
          'snowfall_arrival_village',
          'submarine_station',
          null,
          'grand_mansion_entrance',
          subId
        );
        const toastMsg =
          subId === 'jyothi_engineering_college'
            ? 'Welcome to Jyothi Engineering College, Cheruthuruthy — Aswin is walking beside you!'
            : subId === 'gec_thrissur'
              ? 'Welcome to Government Engineering College Thrissur (GECT) — Aswin is walking beside you!'
              : subId === 'huggamug_cafe'
                ? 'Welcome to HUGGA MUG Caffe — Order signature Lemon Tea or relax with Aswin!'
                : 'Welcome to Rapid Tech Robotics & Embedded Systems Project Centre — Explore the labs with Aswin!';
        ui.showToast(toastMsg);
        return true;
      }
      if (isFinalRealmId(worldId)) {
        const cfg = FINAL_REALMS_BY_ID[worldId];
        const zDef = cfg.zones.find((z) => z.id === subId) ?? cfg.zones[0];
        activate3DScene(
          'final_realm',
          undefined,
          'harbour',
          'grand_carnival_entrance',
          'neon_downtown',
          'forest_entrance',
          'snowfall_arrival_village',
          'submarine_station',
          null,
          'grand_mansion_entrance',
          undefined,
          worldId,
          zDef.id
        );
        const comp = getCompanions();
        if (activeFinalRealmScene) {
          if (isCompanionAllowedGlobally(comp, comp.activeGlobalCompanion)) {
            activeFinalRealmScene.setActiveGlobalCompanion(comp.activeGlobalCompanion);
          } else {
            activeFinalRealmScene.setActiveGlobalCompanion('none');
          }
        }
        ui.showToast(`Welcome to ${zDef.label} in ${cfg.name} — Tap to walk, press E to interact, or V for Aerial View!`);
        return true;
      }
      return false;
    },
    onExitPlayableLocation() {
      if (active3DScene === 'carnival') {
        activate3DScene('world_map', 'dream_carnival');
      } else if (active3DScene === 'neon_city') {
        activate3DScene('world_map', 'neon_city');
      } else if (active3DScene === 'mystery_forest') {
        activate3DScene('world_map', 'mystery_forest');
      } else if (active3DScene === 'ice_land') {
        activate3DScene('world_map', 'ice_land');
      } else if (active3DScene === 'underwater_world') {
        activate3DScene('world_map', 'underwater_world');
      } else if (active3DScene === 'galaxy_zone') {
        activate3DScene('world_map', 'galaxy_zone');
      } else if (active3DScene === 'sishnas_mansion') {
        activate3DScene('world_map', 'sishnas_mansion');
      } else if (active3DScene === 'college_campus') {
        activate3DScene('world_map', 'aswins_special_surprise');
      } else if (active3DScene === 'final_realm') {
        activate3DScene('world_map', activeFinalRealmScene?.realmId ?? 'starlight_beach');
      } else {
        activate3DScene('world_map', 'paradise_island');
      }
    },
    getHarbourHUDState() {
      return harbourScene ? harbourScene.getHUDState() : null;
    },
    onHarbourInteract() {
      harbourScene?.triggerInteract();
      if (harbourScene) {
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourCloseModal() {
      harbourScene?.setActiveModal(null);
      if (harbourScene) {
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourIssueTicket(destination: string) {
      harbourScene?.issueTicket(destination);
      ui.showToast(`Boarding Pass issued: ${destination}`);
    },
    onHarbourTouchMove(x: number, z: number, run: boolean) {
      harbourScene?.setMoveInput(x, z, run);
    },
    onHarbourToggleCameraMode() {
      if (harbourScene) {
        harbourScene.toggleCameraMode();
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourAerialZoom(delta: number) {
      if (harbourScene) {
        harbourScene.adjustCameraZoom(delta);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourAerialReset() {
      if (harbourScene) {
        harbourScene.resetAerialView();
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourAerialFocusDest(destId) {
      if (harbourScene) {
        harbourScene.focusAerialDestination(destId);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourAerialWalkToDest(destId) {
      if (harbourScene) {
        harbourScene.walkToDestination(destId);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourHorseAction(action: 'mount' | 'pet' | 'feed' | 'brush' | 'follow' | 'return_stable', horseId?: string) {
      if (harbourScene) {
        harbourScene.performHorseAction(action, horseId);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourSetHorseGait(gait: 'walk' | 'trot' | 'canter') {
      if (harbourScene) {
        harbourScene.setHorseGait(gait);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourDismountHorse() {
      if (harbourScene) {
        harbourScene.dismountHorse();
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourExitBinoculars() {
      if (harbourScene) {
        harbourScene.exitBinoculars();
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourOrderDish(dishId: 'tender_coconut' | 'seafood_platter' | 'fruit_bowl' | 'hibiscus_mocktail' | 'coastal_curry') {
      if (harbourScene) {
        harbourScene.orderRestaurantDish(dishId);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    onHarbourOpenRestaurantMenu() {
      if (harbourScene) {
        harbourScene.setActiveModal('br_menu_stand');
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
    },
    getCarnivalHUDState() {
      return carnivalScene ? carnivalScene.getHUDState() : null;
    },
    onCarnivalInteract() {
      carnivalScene?.triggerInteract();
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalCloseModal() {
      carnivalScene?.setActiveModal(null);
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalCollectTicketPass() {
      carnivalScene?.collectTicketPass();
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalOrderTreat(treatName: string) {
      carnivalScene?.orderTreat(treatName);
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalPickSouvenir(itemName: string) {
      carnivalScene?.pickSouvenir(itemName);
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalPlayGame(game: CarnivalMiniGameId) {
      carnivalScene?.playCarnivalGame(game);
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalRedeemPrize(prizeName: string, cost: number) {
      carnivalScene?.redeemPrize(prizeName, cost);
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalExitRideOrView() {
      carnivalScene?.exitRideOrView();
      if (carnivalScene) ui.syncCarnivalHUD(carnivalScene.getHUDState());
    },
    onCarnivalToggleCameraMode() {
      if (carnivalScene) {
        carnivalScene.toggleCameraMode();
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
    },
    onCarnivalAerialZoom(delta: number) {
      if (carnivalScene) {
        carnivalScene.adjustCameraZoom(delta);
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
    },
    onCarnivalAerialReset() {
      if (carnivalScene) {
        carnivalScene.resetAerialView();
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
    },
    onCarnivalAerialFocusDest(destId: CarnivalSpawnLocation) {
      if (carnivalScene) {
        carnivalScene.focusAerialDestination(destId);
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
    },
    onCarnivalAerialWalkToDest(destId: CarnivalSpawnLocation) {
      if (carnivalScene) {
        carnivalScene.walkToDestination(destId);
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
    },
    getNeonCityHUDState() {
      return neonCityScene ? neonCityScene.getHUDState() : null;
    },
    onNeonCityInteract() {
      neonCityScene?.triggerInteract();
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityCloseModal() {
      neonCityScene?.setActiveModal(null);
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityBuyShopItem(itemName: string) {
      neonCityScene?.buyShopItem(itemName);
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityOrderRefreshment(itemName: string) {
      neonCityScene?.orderRefreshment(itemName);
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityPlayArcade(game: NeonArcadeGameId) {
      neonCityScene?.playArcadeGame(game);
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityRedeemArcadePrize(prizeName: string, cost: number) {
      neonCityScene?.redeemArcadePrize(prizeName, cost);
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityActivateMetroPass() {
      neonCityScene?.activateMetroPass();
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityExitVehicleOrView() {
      neonCityScene?.exitVehicleOrView();
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityResetRaceCar() {
      neonCityScene?.resetActiveRaceCar();
      if (neonCityScene) ui.syncNeonCityHUD(neonCityScene.getHUDState());
    },
    onNeonCityToggleCameraMode() {
      if (neonCityScene) {
        neonCityScene.toggleCameraMode();
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
    },
    onNeonCityAerialZoom(delta: number) {
      if (neonCityScene) {
        neonCityScene.adjustCameraZoom(delta);
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
    },
    onNeonCityAerialReset() {
      if (neonCityScene) {
        neonCityScene.resetAerialView();
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
    },
    onNeonCityAerialFocusDest(destId: NeonCitySpawnLocation) {
      if (neonCityScene) {
        neonCityScene.focusAerialDestination(destId);
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
    },
    onNeonCityAerialWalkToDest(destId: NeonCitySpawnLocation) {
      if (neonCityScene) {
        neonCityScene.walkToDestination(destId);
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
    },
    getMysteryForestHUDState() {
      return mysteryForestScene ? mysteryForestScene.getHUDState() : null;
    },
    onMysteryForestInteract() {
      mysteryForestScene?.triggerInteract();
      if (mysteryForestScene) ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
    },
    onMysteryForestCloseModal() {
      mysteryForestScene?.setActiveModal(null);
      if (mysteryForestScene) ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
    },
    onMysteryForestExitVista() {
      mysteryForestScene?.exitVista();
      if (mysteryForestScene) ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
    },
    onMysteryForestToggleCameraMode() {
      if (mysteryForestScene) {
        mysteryForestScene.toggleCameraMode();
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
    },
    onMysteryForestAerialZoom(delta: number) {
      if (mysteryForestScene) {
        mysteryForestScene.adjustCameraZoom(delta);
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
    },
    onMysteryForestAerialReset() {
      if (mysteryForestScene) {
        mysteryForestScene.resetAerialView();
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
    },
    onMysteryForestAerialFocusDest(destId: MysteryForestSpawnLocation) {
      if (mysteryForestScene) {
        mysteryForestScene.focusAerialDestination(destId);
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
    },
    onMysteryForestAerialWalkToDest(destId: MysteryForestSpawnLocation) {
      if (mysteryForestScene) {
        mysteryForestScene.walkToDestination(destId);
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
    },
    getIceLandHUDState() {
      return iceLandScene ? iceLandScene.getHUDState() : null;
    },
    onIceLandInteract() {
      iceLandScene?.triggerInteract();
      if (iceLandScene) ui.syncIceLandHUD(iceLandScene.getHUDState());
    },
    onIceLandCloseModal() {
      iceLandScene?.setActiveModal(null);
      if (iceLandScene) ui.syncIceLandHUD(iceLandScene.getHUDState());
    },
    onIceLandExitVista() {
      iceLandScene?.exitVista();
      if (iceLandScene) ui.syncIceLandHUD(iceLandScene.getHUDState());
    },
    onIceLandToggleCameraMode() {
      if (iceLandScene) {
        iceLandScene.toggleCameraMode();
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
    },
    onIceLandAerialZoom(delta: number) {
      if (iceLandScene) {
        iceLandScene.adjustCameraZoom(delta);
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
    },
    onIceLandAerialReset() {
      if (iceLandScene) {
        iceLandScene.resetAerialView();
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
    },
    onIceLandAerialFocusDest(destId: IceLandSpawnLocation) {
      if (iceLandScene) {
        iceLandScene.focusAerialDestination(destId);
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
    },
    onIceLandAerialWalkToDest(destId: IceLandSpawnLocation) {
      if (iceLandScene) {
        iceLandScene.walkToDestination(destId);
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
    },
    getUnderwaterWorldHUDState() {
      return underwaterWorldScene ? underwaterWorldScene.getHUDState() : null;
    },
    onUnderwaterWorldInteract() {
      underwaterWorldScene?.triggerInteract();
      if (underwaterWorldScene) ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
    },
    onUnderwaterWorldCloseModal() {
      underwaterWorldScene?.setActiveModal(null);
      if (underwaterWorldScene) ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
    },
    onUnderwaterWorldExitVista() {
      underwaterWorldScene?.exitVista();
      if (underwaterWorldScene) ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
    },
    onUnderwaterWorldDisembarkSubmarine() {
      underwaterWorldScene?.disembarkSubmarine();
      if (underwaterWorldScene) ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
    },
    onUnderwaterWorldSubmarineAutopilot(destId: UnderwaterSpawnLocation) {
      underwaterWorldScene?.startSubmarineAutopilot(destId);
      if (underwaterWorldScene) ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
    },
    onUnderwaterWorldToggleCameraMode() {
      if (underwaterWorldScene) {
        underwaterWorldScene.toggleCameraMode();
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
    },
    onUnderwaterWorldAerialZoom(delta: number) {
      if (underwaterWorldScene) {
        underwaterWorldScene.adjustCameraZoom(delta);
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
    },
    onUnderwaterWorldAerialReset() {
      if (underwaterWorldScene) {
        underwaterWorldScene.resetAerialView();
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
    },
    onUnderwaterWorldAerialFocusDest(destId: UnderwaterSpawnLocation) {
      if (underwaterWorldScene) {
        underwaterWorldScene.focusAerialDestination(destId);
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
    },
    onUnderwaterWorldAerialWalkToDest(destId: UnderwaterSpawnLocation) {
      if (underwaterWorldScene) {
        underwaterWorldScene.walkToDestination(destId);
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
    },
    getGalaxyZoneHUDState() {
      return galaxyZoneScene ? galaxyZoneScene.getHUDState() : null;
    },
    onGalaxyOpenSpacecraftConsole() {
      if (galaxyZoneScene) {
        galaxyZoneScene.openSpacecraftConsole();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxySelectSpacecraftDest(destId: GalaxyDestinationId) {
      if (galaxyZoneScene) {
        galaxyZoneScene.selectSpacecraftDestination(destId);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyStartSpacecraftTravel(destId: GalaxyDestinationId) {
      if (galaxyZoneScene) {
        galaxyZoneScene.startSpacecraftTravel(destId);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyReturnToGalaxyZone() {
      if (galaxyZoneScene) {
        galaxyZoneScene.returnToGalaxyZone();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxySkipTravel() {
      if (galaxyZoneScene) {
        galaxyZoneScene.skipTravelAnimation();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyOpenLocalWorldMap() {
      if (galaxyZoneScene) {
        galaxyZoneScene.openLocalWorldMap();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxySelectLocalSubArea(subAreaId: string) {
      if (galaxyZoneScene) {
        galaxyZoneScene.selectLocalSubArea(subAreaId);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyTravelToLocalSubArea(subAreaId: string) {
      if (galaxyZoneScene) {
        galaxyZoneScene.travelToLocalSubArea(subAreaId);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyCloseModal() {
      if (galaxyZoneScene) {
        galaxyZoneScene.closeModal();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyInteract() {
      if (galaxyZoneScene) {
        galaxyZoneScene.triggerInteract();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyExitVista() {
      if (galaxyZoneScene) {
        galaxyZoneScene.exitVista();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyToggleCameraMode() {
      if (galaxyZoneScene) {
        galaxyZoneScene.toggleCameraMode();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyAerialZoom(delta: number) {
      if (galaxyZoneScene) {
        galaxyZoneScene.adjustCameraZoom(delta);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyAerialReset() {
      if (galaxyZoneScene) {
        galaxyZoneScene.resetAerialView();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    onGalaxyAerialFocusDest(id: string) {
      if (galaxyZoneScene) {
        galaxyZoneScene.focusAerialDestination(id);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
    },
    getMansionHUDState() {
      return mansionScene ? mansionScene.getHUDState() : null;
    },
    onMansionInteract() {
      mansionScene?.triggerInteract();
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionCloseModal() {
      mansionScene?.setActiveModal(null);
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionSelectInteriorRoom(roomId: string) {
      mansionScene?.selectInteriorRoom(roomId);
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionOpenWardrobe() {
      universalWardrobe.openInWorld(avatar, camera, 'sishnas_mansion', 'sishna');
    },
    onMansionDisembarkYacht() {
      mansionScene?.disembarkYacht();
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionReturnYachtToDock() {
      mansionScene?.returnYachtToDock();
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionSetLightingMood(mood: MansionLightingMood) {
      mansionScene?.setLightingMood(mood);
      if (mansionScene) ui.syncMansionHUD(mansionScene.getHUDState());
    },
    onMansionToggleCameraMode() {
      if (mansionScene) {
        mansionScene.toggleCameraMode();
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionAerialZoom(delta: number) {
      if (mansionScene) {
        mansionScene.adjustCameraZoom(delta);
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionAerialReset() {
      if (mansionScene) {
        mansionScene.resetAerialView();
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionAerialFocusDest(destId) {
      if (mansionScene) {
        mansionScene.focusAerialDestination(destId);
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionAerialWalkToDest(destId) {
      if (mansionScene) {
        mansionScene.walkToDestination(destId);
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionSelectFamilyTopic(topicIndex: number) {
      if (mansionScene) {
        mansionScene.selectFamilyTopic(topicIndex);
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onMansionCloseFamilyDialogue() {
      if (mansionScene) {
        mansionScene.closeFamilyDialogue();
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
    },
    onSelectGlobalCompanion(id: GlobalCompanionId) {
      const c = getCompanions();
      if (id !== 'none' && !isCompanionAllowedGlobally(c, id)) {
        ui.showToast('🔒 That companion is not unlocked yet.');
        return;
      }
      c.activeGlobalCompanion = id;
      c.aswinActive = id === 'aswin' || id === 'both';
      c.sahishnaActive = id === 'sahishna' || id === 'both';
      if (c.sahishnaUnlocked) {
        c.sahishnaTraveling = c.sahishnaActive;
        c.sahishnaState = c.sahishnaActive ? 'COMPANION_SELECTED' : 'STAYING_IN_MANSION';
      }
      void saveState(SAVE_KEY, savedState);
      if (activeFinalRealmScene && active3DScene === 'final_realm') {
        activeFinalRealmScene.setActiveGlobalCompanion(id);
        ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      }
      syncGlobalWorldExpansion(true);
      ui.showToast(
        id === 'both'
          ? '✨ Aswin & Sahishna are both accompanying you across Sishna-World!'
          : id === 'sahishna'
            ? '✨ Sahishna will accompany you across Sishna-World!'
            : id === 'aswin'
              ? '✨ Aswin will accompany you across Sishna-World!'
              : '👋 Companions dismissed — exploring solo.'
      );
    },
    onMansionExitSahishnaChoice(takeAlong: boolean) {
      const c = getCompanions();
      if (takeAlong && c.sahishnaUnlocked) {
        c.activeGlobalCompanion = 'sahishna';
        c.sahishnaTraveling = true;
        c.sahishnaState = 'COMPANION_SELECTED';
        ui.showToast('✨ Sahishna is coming along with you!');
      } else {
        if (c.activeGlobalCompanion === 'sahishna') {
          c.activeGlobalCompanion = 'none';
        }
        c.sahishnaTraveling = false;
        if (c.sahishnaUnlocked) {
          c.sahishnaState = 'STAYING_IN_MANSION';
        }
        ui.showToast("🏡 Sahishna will stay safely at Sishna's Mansion with Amma and Achan.");
      }
      void saveState(SAVE_KEY, savedState);
    },
    onSurpriseExitAswinChoice(takeAlong: boolean) {
      const c = getCompanions();
      c.aswinExitQuestionAsked = true;
      c.aswinGlobalDecision = takeAlong ? 'yes' : 'no';
      c.aswinGlobalUnlocked = takeAlong;
      if (takeAlong) {
        c.activeGlobalCompanion = 'aswin';
        ui.showToast('✨ Aswin unlocked as a Global Companion! Available anytime in Companion Phone.');
      } else {
        if (c.activeGlobalCompanion === 'aswin') {
          c.activeGlobalCompanion = 'none';
        }
        ui.showToast("🏛️ Aswin stays in his Special Surprise — he'll still join you whenever you visit!");
      }
      void saveState(SAVE_KEY, savedState);
    },
    getCampusHUDState() {
      return activeCampusScene ? activeCampusScene.getHUDState() : null;
    },
    onCampusInteract() {
      activeCampusScene?.triggerInteract();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusToggleCompanion() {
      activeCampusScene?.cycleCompanionMode();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusCompanionCommand(cmd) {
      activeCampusScene?.issueCompanionCommand(cmd);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusCompanionDialogueTopic(idx) {
      activeCampusScene?.selectCompanionDialogueTopic(idx);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusCompanionDialogueClose() {
      activeCampusScene?.closeCompanionDialogue();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusEceDialogueTopic(idx) {
      activeCampusScene?.selectEceDialogueTopic(idx);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusEceDialogueClose() {
      activeCampusScene?.closeEceDialogue();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusFacultyDialogueTopic(idx) {
      activeCampusScene?.selectFacultyDialogueTopic(idx);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusFacultyDialogueClose() {
      activeCampusScene?.closeFacultyDialogue();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusToggleNpcLabels() {
      if (!activeCampusScene) return;
      const next = activeCampusScene.toggleNpcNameLabels();
      savedState.settings = { ...savedState.settings, showNpcNameLabels: next };
      void saveState(SAVE_KEY, savedState);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusOpenDirectory() {
      activeCampusScene?.setActiveModal('directory');
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusCloseModal() {
      activeCampusScene?.setActiveModal(null);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusSelectDirectoryZone(zoneId: string) {
      activeCampusScene?.setActiveModal('directory', zoneId);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusWalkToZone(zoneId: string) {
      activeCampusScene?.walkToDestination(zoneId);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusToggleCameraMode() {
      activeCampusScene?.toggleCameraMode();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusAerialZoom(delta: number) {
      activeCampusScene?.adjustCameraZoom(delta);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusAerialReset() {
      activeCampusScene?.resetAerialView();
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusAerialFocusDest(zoneId: string) {
      activeCampusScene?.focusAerialDestination(zoneId);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    onCampusAerialWalkToDest(zoneId: string) {
      activeCampusScene?.walkToDestination(zoneId);
      if (activeCampusScene) ui.syncCampusHUD(activeCampusScene.getHUDState());
    },
    getFinalRealmHUDState() {
      return activeFinalRealmScene ? activeFinalRealmScene.getHUDState() : null;
    },
    onFinalRealmInteract() {
      activeFinalRealmScene?.triggerInteract();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmCloseModal() {
      activeFinalRealmScene?.setActiveModal(null);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmOrderDish(dishName: string) {
      activeFinalRealmScene?.orderDish(dishName);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmInspectMarketItem(itemName: string) {
      activeFinalRealmScene?.inspectMarketItem(itemName);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmExitSpecialActivity() {
      activeFinalRealmScene?.exitSpecialActivity();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmToggleCompanion() {
      activeFinalRealmScene?.cycleCompanionMode();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmCompanionCommand(cmd) {
      activeFinalRealmScene?.issueCompanionCommand(cmd);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmCompanionDialogueTopic(idx) {
      activeFinalRealmScene?.selectCompanionDialogueTopic(idx);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmCompanionDialogueClose() {
      activeFinalRealmScene?.closeCompanionDialogue();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmToggleCameraMode() {
      activeFinalRealmScene?.toggleCameraMode();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmAerialZoom(delta: number) {
      activeFinalRealmScene?.adjustCameraZoom(delta);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmAerialReset() {
      activeFinalRealmScene?.resetAerialView();
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmAerialFocusDest(destId: string) {
      activeFinalRealmScene?.focusAerialDestination(destId);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onFinalRealmAerialWalkToDest(destId: string) {
      activeFinalRealmScene?.walkToDestination(destId);
      if (activeFinalRealmScene) ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
    },
    onDevToggleBypass(enabled: boolean) {
      if (currentRole !== 'developer') return;
      devBypassUnlocks = enabled;
      ui.setDevBypassUnlocks(enabled);
      ui.showToast(
        enabled
          ? 'Developer Bypass ON — All Wardrobe, Explore & Profile unlocks enabled'
          : 'Developer Bypass OFF — Standard progression restored'
      );
    },
    onDevSetAnimation(mode: AnimationMode) {
      if (currentRole !== 'developer') return;
      avatar.setMode(mode);
    },
    onDevSetScene(target: 'login' | 'lobby') {
      if (currentRole !== 'developer') return;
      activate3DScene(target);
      // Allow orbit inspection in developer mode even on login scene
      controls.enabled = true;
      controls.target.copy(target === 'login' ? new THREE.Vector3(-1.35, 1.15, 1.45) : lobbyScene.cameraTarget);
      controls.update();
    },
    onDevResetSave() {
      if (currentRole !== 'developer') return;
      const fresh = structuredClone(DEFAULT_SAVE);
      savedState.profile = fresh.profile;
      savedState.wardrobe = fresh.wardrobe;
      savedState.settings = fresh.settings;
      applySettings(savedState.settings);
      avatar.applyWardrobe(savedState.wardrobe);
      void saveState(SAVE_KEY, savedState);
      ui.showToast('Save state reset to Phase 1 defaults');
    },
    getBirthdayAccessStatus() {
      return getBirthdayAccessStatus();
    },
    onBirthdayDateOverrideToggle(enabled: boolean) {
      birthdayDateOverride = enabled;
      ui.showToast(
        enabled
          ? '🎂 Birthday Event Override ON — 27 December Island unlocked for testing'
          : '🎂 Birthday Event Override OFF — Scheduled for 27 December'
      );
    },
    onEnterBirthdaySurpriseIsland() {
      loadingOverlay.classList.remove('fade-out');
      setProgress(100, "✨ Entering Sishna's Birthday Surprise Island (27 December)…");
      window.setTimeout(() => {
        activate3DScene('birthday_island');
        ui.enterPlayableBirthdayIsland();
        loadingOverlay.classList.add('fade-out');
      }, 280);
    },
    onExitBirthdayIsland() {
      immersiveHud.setHidden(false);
      activate3DScene('lobby');
    },
    getBirthdayIslandHUDState() {
      return birthdayIslandScene ? birthdayIslandScene.getHUDState() : null;
    },
    onBirthdayInteract() {
      birthdayIslandScene?.triggerInteract();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayStartCeremony() {
      birthdayIslandScene?.startBirthdayCeremony();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayConfirmWishAndBlow() {
      birthdayIslandScene?.confirmWishAndBlowCandles();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayCutCake() {
      birthdayIslandScene?.cutBirthdayCake();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayGiveCakeTo(id) {
      birthdayIslandScene?.giveCakeToSpecial(id);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayReceiveCakeFrom(id) {
      birthdayIslandScene?.receiveCakeFromSpecial(id);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayServeGuests() {
      birthdayIslandScene?.serveCakeToAllGuests();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayOpenGift(idx) {
      birthdayIslandScene?.openGiftBox(idx);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayStartPhoto(kind) {
      birthdayIslandScene?.startPhotoMode(kind);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayExitPhoto() {
      birthdayIslandScene?.exitPhotoMode();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayStartDance(kind) {
      birthdayIslandScene?.startDanceMode(kind);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayStopDance() {
      birthdayIslandScene?.stopDanceMode();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayAddWish(text) {
      birthdayIslandScene?.addBirthdayWish(text);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayToggleFireworks() {
      birthdayIslandScene?.toggleFireworks();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayLaunchFireworkSalvo() {
      birthdayIslandScene?.triggerFireworkSalvo();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayToggleLanterns() {
      birthdayIslandScene?.toggleLanterns();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdaySetLighting(mode) {
      birthdayIslandScene?.setLightingMode(mode);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayStandUp() {
      birthdayIslandScene?.standUpFromSeat();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayCloseModal() {
      birthdayIslandScene?.closeModal();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    onBirthdayWalkToZone(zoneId) {
      birthdayIslandScene?.walkToZone(zoneId);
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    getPerfStats() {
      return {
        fps,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
    getAvatarInfo() {
      return { bones: avatar.getBoneNames(), mode: avatar.getMode() };
    },
    getSaveState() {
      return savedState;
    },
  });

  // Pause auto-showcase during active drag rotation & unlock 360 achievement
  controls.addEventListener('start', () => {
    if (active3DScene === 'explore' || active3DScene === 'world_map') {
      exploreCamGoalPos = null;
      exploreCamGoalTarget = null;
      return;
    }
    avatar.setPausedForDrag(true);
    ui.setDragCueFaded(true);
    if (currentScreen === 'lobby') {
      unlockAchievement('showcase', 100);
    }
  });
  controls.addEventListener('end', () => {
    if (active3DScene === 'explore' || active3DScene === 'world_map') return;
    window.setTimeout(() => {
      avatar.setPausedForDrag(false);
    }, 900);
  });

  // 3D Raycasting for hovering and clicking islands (Explore) or sublocations (World Map)
  const exploreRaycaster = new THREE.Raycaster();
  const explorePointerNdc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;

  const pickExploreTarget = (
    clientX: number,
    clientY: number
  ): { worldId?: string; isCrystal?: boolean; subId?: string } | null => {
    if (active3DScene !== 'explore' && active3DScene !== 'world_map') return null;
    const rect = canvas.getBoundingClientRect();
    explorePointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    explorePointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    exploreRaycaster.setFromCamera(explorePointerNdc, camera);
    const targets =
      active3DScene === 'world_map' && activeWorldMap ? activeWorldMap.hitTargets : exploreScene.hitTargets;
    const hits = exploreRaycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    return hits[0].object.userData as { worldId?: string; isCrystal?: boolean; subId?: string };
  };

  let harbourDragging = false;
  let harbourLastX = 0;
  let harbourLastY = 0;

  canvas.addEventListener('pointerdown', (e) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    if (
      active3DScene === 'harbour' ||
      active3DScene === 'carnival' ||
      active3DScene === 'neon_city' ||
      active3DScene === 'mystery_forest' ||
      active3DScene === 'ice_land' ||
      active3DScene === 'underwater_world' ||
      active3DScene === 'galaxy_zone' ||
      active3DScene === 'sishnas_mansion' ||
      active3DScene === 'college_campus' ||
      active3DScene === 'final_realm' ||
      active3DScene === 'birthday_island'
    ) {
      harbourDragging = true;
      harbourLastX = e.clientX;
      harbourLastY = e.clientY;
      canvas.style.cursor = 'grabbing';
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (active3DScene === 'birthday_island' && birthdayIslandScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        birthdayIslandScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'harbour' && harbourScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        harbourScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'carnival' && carnivalScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        carnivalScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'neon_city' && neonCityScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        neonCityScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'mystery_forest' && mysteryForestScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        mysteryForestScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'ice_land' && iceLandScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        iceLandScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'underwater_world' && underwaterWorldScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        underwaterWorldScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'galaxy_zone' && galaxyZoneScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        galaxyZoneScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'sishnas_mansion' && mansionScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        mansionScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'college_campus' && activeCampusScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        activeCampusScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'final_realm' && activeFinalRealmScene) {
      if (harbourDragging) {
        const dx = e.clientX - harbourLastX;
        const dy = e.clientY - harbourLastY;
        harbourLastX = e.clientX;
        harbourLastY = e.clientY;
        activeFinalRealmScene.adjustCameraOrbit(dx, dy);
      }
      return;
    }
    if (active3DScene === 'world_map' && activeWorldMap) {
      const hit = pickExploreTarget(e.clientX, e.clientY);
      if (hit?.subId) {
        canvas.style.cursor = 'pointer';
        activeWorldMap.setHoveredSublocation(hit.subId);
        ui.hoverWorldMapSublocationFrom3D(hit.subId);
      } else {
        canvas.style.cursor = 'grab';
        activeWorldMap.setHoveredSublocation(null);
        ui.hoverWorldMapSublocationFrom3D(null);
      }
      return;
    }
    if (active3DScene !== 'explore') return;
    const hit = pickExploreTarget(e.clientX, e.clientY);
    if (hit?.worldId) {
      canvas.style.cursor = 'pointer';
      exploreScene.setHoveredWorld(hit.worldId);
      ui.hoverExploreWorldFrom3D(hit.worldId);
    } else if (hit?.isCrystal) {
      canvas.style.cursor = 'pointer';
      exploreScene.setHoveredWorld(null);
      ui.hoverExploreWorldFrom3D(null);
    } else {
      canvas.style.cursor = 'grab';
      exploreScene.setHoveredWorld(null);
      ui.hoverExploreWorldFrom3D(null);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    const movedGlobal = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (movedGlobal <= 8 && !immersiveHud.isHidden() && getActivePlayableWorldKey() !== null) {
      const rect = canvas.getBoundingClientRect();
      if (
        worldNpcSystem.handleTap(e.clientX, e.clientY, camera, rect, (msg) => ui.showToast(msg)) ||
        worldVehicleSystem.handleTap(e.clientX, e.clientY, camera, rect, (msg) => ui.showToast(msg))
      ) {
        harbourDragging = false;
        canvas.style.cursor = 'pointer';
        audio.playClick();
        return;
      }
    }
    if (active3DScene === 'birthday_island') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && birthdayIslandScene) {
        const ok = birthdayIslandScene.handleTap(
          e.clientX,
          e.clientY,
          camera,
          canvas.getBoundingClientRect(),
          immersiveHud.isHidden()
        );
        if (ok) audio.playClick();
        ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'harbour') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && harbourScene) {
        const ok = harbourScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'carnival') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && carnivalScene) {
        const ok = carnivalScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'neon_city') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && neonCityScene) {
        const ok = neonCityScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'mystery_forest') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && mysteryForestScene) {
        const ok = mysteryForestScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'ice_land') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && iceLandScene) {
        const ok = iceLandScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'underwater_world') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && underwaterWorldScene) {
        const ok = underwaterWorldScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'galaxy_zone') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && galaxyZoneScene) {
        const ok = galaxyZoneScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'sishnas_mansion') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && mansionScene) {
        const ok = mansionScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'college_campus') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && activeCampusScene) {
        const ok = activeCampusScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncCampusHUD(activeCampusScene.getHUDState());
      }
      return;
    }
    if (active3DScene === 'final_realm') {
      harbourDragging = false;
      canvas.style.cursor = 'pointer';
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      if (moved <= 8 && activeFinalRealmScene) {
        const ok = activeFinalRealmScene.handleTap(e.clientX, e.clientY, camera, canvas.getBoundingClientRect());
        if (ok) audio.playClick();
        ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      }
      return;
    }
    if (active3DScene !== 'explore' && active3DScene !== 'world_map') return;
    const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (moved > 7) return; // User was orbiting/panning
    const hit = pickExploreTarget(e.clientX, e.clientY);
    if (active3DScene === 'world_map') {
      if (hit?.subId) {
        audio.playChime();
        ui.selectWorldMapSublocationFrom3D(hit.subId);
      }
      return;
    }
    if (hit?.worldId) {
      audio.playChime();
      ui.selectExploreWorldFrom3D(hit.worldId);
    } else if (hit?.isCrystal) {
      audio.playChime();
      ui.openExploreCrystalOverview();
    }
  });

  canvas.addEventListener('pointerleave', () => {
    harbourDragging = false;
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (active3DScene === 'harbour' && harbourScene) {
        harbourScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'carnival' && carnivalScene) {
        carnivalScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'neon_city' && neonCityScene) {
        neonCityScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'mystery_forest' && mysteryForestScene) {
        mysteryForestScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'ice_land' && iceLandScene) {
        iceLandScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'underwater_world' && underwaterWorldScene) {
        underwaterWorldScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'galaxy_zone' && galaxyZoneScene) {
        galaxyZoneScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'sishnas_mansion' && mansionScene) {
        mansionScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'college_campus' && activeCampusScene) {
        activeCampusScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'final_realm' && activeFinalRealmScene) {
        activeFinalRealmScene.adjustCameraZoom(e.deltaY);
      } else if (active3DScene === 'birthday_island' && birthdayIslandScene) {
        birthdayIslandScene.adjustCameraZoom(e.deltaY);
      }
    },
    { passive: true }
  );

  // First gesture unlocks audio cleanly
  const onFirstGesture = () => {
    audio.unlockAndStartBgm();
  };
  window.addEventListener('pointerdown', onFirstGesture, { once: true });

  // Register auto-save
  registerAutoSave(() => ({ [SAVE_KEY]: savedState }), { intervalMs: 15000 });

  // Apply initial settings & animated Lockscreen
  applySettings(savedState.settings);
  activate3DScene('login');
  lockscreenFx.setActive(true);

  // Shader warm-up (all scenes visible for one compileAsync pass, then restore)
  setProgress(90, 'Warming up WebGL shaders…');
  loginScene.group.visible = true;
  lobbyScene.group.visible = true;
  exploreScene.group.visible = true;
  for (const wm of worldMaps.values()) wm.group.visible = true;
  await renderer.compileAsync(scene, camera);
  composer.render();
  activate3DScene('login');

  // Responsive viewport resize
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(Math.floor(w * 0.5), Math.floor(h * 0.5));
    lockscreenFx.resize(w, h);
    ui.handleResize();
  };
  window.addEventListener('resize', handleResize);

  const dayFogCol = new THREE.Color(0x88d2f4);
  const sunsetFogCol = new THREE.Color(0xe69f72);
  const dayHemiSky = new THREE.Color(0xdcf4ff);
  const sunsetHemiSky = new THREE.Color(0xffcca0);
  const dayHemiGround = new THREE.Color(0x826d52);
  const sunsetHemiGround = new THREE.Color(0x5a404f);
  const dayKeyCol = new THREE.Color(0xfff5dc);
  const sunsetKeyCol = new THREE.Color(0xffb466);
  const dayRimCol = new THREE.Color(0x74d4ff);
  const sunsetRimCol = new THREE.Color(0xff8e68);

  // Simulation step helper (also used by window.game.sim)
  const stepSim = (dt: number) => {
    elapsed += dt;
    if (orientationFullscreen.isInPortrait()) {
      return;
    }
    if (currentScreen === 'login') {
      lockscreenFx.update(dt);
      return;
    }
    syncGlobalWorldExpansion(false);
    const activeWorldKey = getActivePlayableWorldKey();
    syncMiniGameEntryButton(activeWorldKey);

    const miniActive = huggaMugCookingGame.isActive() || rapidTechEngineeringHub.isActive();
    birthdayLetter.setContext({
      loggedIn: currentScreen === 'lobby',
      inPlayableWorld: activeWorldKey !== null,
      hideShortcut: miniActive || universalWardrobe.isOpen() || activeModal === 'wardrobe' || activeModal === 'explore',
    });

    // When Universal In-World Wardrobe is open, keep the world 100% loaded in the background,
    // animate the previewed character in-place, and freeze gameplay movement/camera until closed!
    if (universalWardrobe.isOpen()) {
      universalWardrobe.update(dt, false, activeWorldKey);
      return;
    }
    if (activeWorldKey === null) {
      universalWardrobe.update(dt, false, null);
      walkTogether.update(dt, avatar, () => 0, {
        visible: false,
        worldKey: null,
        availability: { aswin: false, sahishna: false },
      });
    }

    if (huggaMugCookingGame.isActive()) {
      huggaMugCookingGame.update(dt, elapsed, camera);
      return;
    }
    if (rapidTechEngineeringHub.isActive()) {
      rapidTechEngineeringHub.update(dt, elapsed, camera);
      return;
    }
    const getActiveCollisionRoots = (): THREE.Object3D[] => {
      if (active3DScene === 'harbour' && harbourScene) return [harbourScene.group];
      if (active3DScene === 'carnival' && carnivalScene) return [carnivalScene.group];
      if (active3DScene === 'neon_city' && neonCityScene) return [neonCityScene.group];
      if (active3DScene === 'mystery_forest' && mysteryForestScene) return [mysteryForestScene.group];
      if (active3DScene === 'ice_land' && iceLandScene) return [iceLandScene.group];
      if (active3DScene === 'underwater_world' && underwaterWorldScene) return [underwaterWorldScene.group];
      if (active3DScene === 'galaxy_zone' && galaxyZoneScene) return [galaxyZoneScene.group];
      if (active3DScene === 'sishnas_mansion' && mansionScene) return [mansionScene.group];
      if (active3DScene === 'college_campus' && activeCampusScene) return [activeCampusScene.group];
      if (active3DScene === 'final_realm' && activeFinalRealmScene) return [activeFinalRealmScene.group];
      return [];
    };

    const isActiveWorldInFollowCamera = (): boolean => {
      const checkFollow = (h: { cameraMode?: string; isViewingVista?: boolean; travelStage?: string }): boolean => {
        if (h.cameraMode && h.cameraMode !== 'follow') return false;
        if (h.isViewingVista) return false;
        if (h.travelStage && h.travelStage !== 'idle') return false;
        return true;
      };
      if (active3DScene === 'harbour' && harbourScene) return checkFollow(harbourScene.getHUDState() as { cameraMode?: string; isViewingVista?: boolean });
      if (active3DScene === 'carnival' && carnivalScene) return checkFollow(carnivalScene.getHUDState());
      if (active3DScene === 'neon_city' && neonCityScene) return checkFollow(neonCityScene.getHUDState());
      if (active3DScene === 'mystery_forest' && mysteryForestScene) return checkFollow(mysteryForestScene.getHUDState());
      if (active3DScene === 'ice_land' && iceLandScene) return checkFollow(iceLandScene.getHUDState());
      if (active3DScene === 'underwater_world' && underwaterWorldScene) return checkFollow(underwaterWorldScene.getHUDState());
      if (active3DScene === 'galaxy_zone' && galaxyZoneScene) return checkFollow(galaxyZoneScene.getHUDState());
      if (active3DScene === 'sishnas_mansion' && mansionScene) return checkFollow(mansionScene.getHUDState());
      if (active3DScene === 'college_campus' && activeCampusScene) return checkFollow(activeCampusScene.getHUDState());
      if (active3DScene === 'final_realm' && activeFinalRealmScene) return checkFollow(activeFinalRealmScene.getHUDState());
      return false;
    };

    const runGlobalWorldExpansion = () => {
      if (activeWorldKey === null) return;
      const baseY = avatar.root.position.y;
      const isAswinSpecialSurprise = active3DScene === 'college_campus';
      const isBirthdayIsland = active3DScene === 'birthday_island';
      const isMansion = active3DScene === 'sishnas_mansion';
      const compMembersRaw = globalDualCompanion.getActiveMembers();
      const compMembers = {
        aswin: isAswinSpecialSurprise || isBirthdayIsland ? true : compMembersRaw.aswin,
        sahishna: isBirthdayIsland || isMansion ? true : compMembersRaw.sahishna,
      };
      const phoneBadge =
        compMembers.aswin && compMembers.sahishna
          ? 'Both ✨'
          : compMembers.aswin
            ? 'Aswin ✨'
            : compMembers.sahishna
              ? 'Sahishna ✨'
              : 'Invite';
      worldVehicleSystem.setCompanionPhoneHook(
        () => ui.openCompanionPhone({ aswinLocked: isAswinSpecialSurprise }),
        phoneBadge
      );
      worldVehicleSystem.setActiveCompanions(compMembers);

      const globalPositions = globalDualCompanion.getPositions();
      const bdayCompPos = isBirthdayIsland && birthdayIslandScene ? birthdayIslandScene.getCompanionPositions() : null;
      const mergedPositions = {
        aswin: bdayCompPos
          ? bdayCompPos.aswin
          : isAswinSpecialSurprise && activeCampusScene
            ? activeCampusScene.getCompanionDebugState().pos
            : globalPositions.aswin,
        sahishna: bdayCompPos ? bdayCompPos.sahishna : globalPositions.sahishna,
      };

      const sampler = (x: number, z: number) => sampleWorldGroundY(activeWorldKey, x, z, baseY);
      const syncPlayerExitToScene = (pos: THREE.Vector3, rotY: number) => {
        avatar.root.visible = true;
        avatar.root.position.copy(pos);
        avatar.root.rotation.set(0, rotY, 0);
        avatar.setMode('idle');
        if (active3DScene === 'harbour' && harbourScene) {
          harbourScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'neon_city' && neonCityScene) {
          neonCityScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'ice_land' && iceLandScene) {
          iceLandScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'underwater_world' && underwaterWorldScene) {
          underwaterWorldScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'galaxy_zone' && galaxyZoneScene) {
          galaxyZoneScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'sishnas_mansion' && mansionScene) {
          mansionScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'college_campus' && activeCampusScene) {
          activeCampusScene.teleportPlayer(pos.x, pos.z, rotY);
        } else if (active3DScene === 'birthday_island' && birthdayIslandScene) {
          birthdayIslandScene.teleportPlayer(pos.x, pos.z, rotY);
        }
      };

      const getLiveCompanionAvailability = () => {
        const raw = globalDualCompanion.getActiveMembers();
        const savedComp = savedState.companions ?? DEFAULT_COMPANION_PERSISTENCE;
        const activeSaved = getActiveCompanions(savedComp);
        return {
          aswin:
            active3DScene === 'college_campus' || active3DScene === 'birthday_island'
              ? true
              : active3DScene === 'final_realm'
                ? activeSaved.aswin || raw.aswin
                : raw.aswin,
          sahishna:
            active3DScene === 'birthday_island' || active3DScene === 'sishnas_mansion'
              ? true
              : active3DScene === 'final_realm'
                ? activeSaved.sahishna || raw.sahishna
                : raw.sahishna,
        };
      };

      const startCompanionAnimById = (animationId: string) => {
        const currentWk = getActivePlayableWorldKey();
        const curSampler = (x: number, z: number) => sampleWorldGroundY(currentWk, x, z, avatar.root.position.y);
        if (walkTogether.isActive()) {
          walkTogether.stop(avatar, false);
        }
        return companionAnimations.startAnimation(animationId, {
          worldKey: currentWk,
          avatar,
          camera,
          availability: getLiveCompanionAvailability(),
          sampleY: curSampler,
          onSyncSishnaTransform: (pos, rotY) => {
            if (active3DScene === 'harbour' && harbourScene) harbourScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'carnival' && carnivalScene) carnivalScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'neon_city' && neonCityScene) neonCityScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'mystery_forest' && mysteryForestScene) mysteryForestScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'ice_land' && iceLandScene) iceLandScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'underwater_world' && underwaterWorldScene) underwaterWorldScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'galaxy_zone' && galaxyZoneScene) galaxyZoneScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'sishnas_mansion' && mansionScene) mansionScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'college_campus' && activeCampusScene) activeCampusScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'final_realm' && activeFinalRealmScene) activeFinalRealmScene.teleportPlayer(pos.x, pos.z, rotY);
            else if (active3DScene === 'birthday_island' && birthdayIslandScene) birthdayIslandScene.teleportPlayer(pos.x, pos.z, rotY);
          },
          onSetExternalCompanionControl: setAllCompanionExternalControl,
          onFeedback: (msg) => ui.showToast(msg),
        });
      };

      if (!companionAnimationsUI) {
        companionAnimationsUI = new CompanionAnimationsUIController({
          onPlayAnimation: (animId) => {
            startCompanionAnimById(animId);
          },
          onStopAnimation: () => {
            companionAnimations.stopAnimation((msg) => ui.showToast(msg));
          },
          onOpenCompanionPhone: () => {
            ui.openCompanionPhone({ aswinLocked: active3DScene === 'college_campus' });
          },
          checkCanPlay: (def) =>
            companionAnimations.checkCanPlay(def, getActivePlayableWorldKey(), getLiveCompanionAvailability()),
        });
      }

      const collisionRoots = getActiveCollisionRoots();
      const transportActive = worldVehicleSystem.update(
        dt,
        elapsed,
        avatar.root.position,
        (pos, rotY, anim, moveSpeed) => {
          avatar.root.visible = true;
          avatar.root.position.copy(pos);
          avatar.root.rotation.set(0, rotY, 0);
          if (moveSpeed !== undefined) avatar.setMoveSpeed(moveSpeed);
          avatar.setMode(anim ?? 'sit_chair');
        },
        sampler,
        camera,
        mergedPositions,
        (memberId, exitPos, exitRotY, regroupAround) => {
          if (memberId === 'aswin' && isAswinSpecialSurprise && activeCampusScene) {
            activeCampusScene.disembarkAswinTo(exitPos, exitRotY);
          } else {
            globalDualCompanion.disembarkCompanionTo(memberId, exitPos, exitRotY, regroupAround);
          }
        },
        syncPlayerExitToScene,
        smartCamera,
        collisionRoots
      );
      // Prevent Sishna on foot from walking through parked vehicles (horses, cars, shuttles, submarines)
      if (!transportActive && !companionAnimations.isPlaying() && worldVehicleSystem.resolveOnFootVehicleCollision(avatar.root.position, 0.42)) {
        syncPlayerExitToScene(avatar.root.position, avatar.root.rotation.y);
      }
      const oxState = underwaterOxygen.update(dt, {
        inUnderwaterWorld: active3DScene === 'underwater_world',
        inGalaxyZone: active3DScene === 'galaxy_zone',
        playerY: avatar.root.position.y,
        inPressurisedSubmarine: worldVehicleSystem.isInPressurisedSubmarine(),
        onRefillFeedback: (msg) => ui.showToast(msg),
      });
      avatar.setDivingHelmetVisible(oxState.helmetRequired);
      globalDualCompanion.setDivingHelmetVisible(oxState.helmetRequired);
      const overrides = worldVehicleSystem.getCompanionTransportOverrides();
      if (isAswinSpecialSurprise && activeCampusScene) {
        activeCampusScene.setAswinVehicleOverride(overrides?.aswin ?? null);
      }
      globalDualCompanion.setVehicleTransportOverrides(overrides);
      globalDualCompanion.setVehiclePassengerSeats(
        !overrides && transportActive ? worldVehicleSystem.getPassengerSeats() : null
      );
      const vehicleColliders = worldVehicleSystem.getVehicleColliders();
      if (!companionAnimations.isPlaying()) {
        globalDualCompanion.update(
          dt,
          elapsed,
          avatar.root.position,
          avatar.root.rotation.y,
          worldVehicleSystem.isDriving(),
          sampler,
          vehicleColliders.length > 0
            ? {
                locationId: activeWorldKey,
                locationName: activeWorldKey,
                circleColliders: vehicleColliders,
              }
            : undefined
        );
      }
      worldNpcSystem.update(dt, elapsed, avatar.root.position, camera, sampler, false);

      // Update Universal Companion Animations & Automatic Temporary Interaction Props
      const companionAnimActive = companionAnimations.update(
        dt,
        elapsed,
        avatar,
        camera,
        (msg) => ui.showToast(msg)
      );
      const liveAvailability = getLiveCompanionAvailability();
      const hudButtonsVisible =
        !huggaMugCookingGame.isActive() &&
        !rapidTechEngineeringHub.isActive() &&
        !transportActive;
      companionAnimationsUI.sync({
        visible: hudButtonsVisible,
        worldKey: activeWorldKey,
        availability: liveAvailability,
        playback: companionAnimations.getState(),
      });

      // Update Dedicated Left-Side WALK TOGETHER Controller (3 Hand-Holding Modes)
      walkTogether.setOnSelectMode((wtMode) => {
        if (companionAnimations.isPlaying()) {
          companionAnimations.stopAnimation();
        }
        walkTogether.start(wtMode, avatar, getLiveCompanionAvailability(), sampler);
      });
      walkTogether.update(dt, avatar, sampler, {
        visible: hudButtonsVisible,
        worldKey: activeWorldKey,
        availability: liveAvailability,
        pausedByOtherSystem: transportActive || companionAnimActive,
      });

      // Update Permanent Left-Side In-World WARDROBE Button (preserves exact world & location!)
      universalWardrobe.setOnOpenRequested(() => {
        if (companionAnimations.isPlaying()) companionAnimations.stopAnimation();
        if (walkTogether.isActive()) walkTogether.stop(avatar, false);
        universalWardrobe.openInWorld(avatar, camera, getActivePlayableWorldKey(), 'sishna');
      });
      universalWardrobe.update(dt, hudButtonsVisible, activeWorldKey);

      // Unified Minimap, Full-Screen Interactive World Map, Visit Pointer & Intelligent Auto Mode
      const activeGalaxyDestId =
        active3DScene === 'galaxy_zone' && galaxyZoneScene
          ? galaxyZoneScene.getHUDState().activeDestinationId
          : null;
      autoNavController.onWorldChanged(activeWorldKey, activeGalaxyDestId);

      if (!worldMapNavUI) {
        worldMapNavUI = new WorldMapNavigationUI({
          onTagPoint: (wx, wz, explicitName) => {
            const wk = getActivePlayableWorldKey();
            if (!wk) return { ok: false, reason: 'Not in an explorable world.' };
            const activeVeh = worldVehicleSystem.getActiveVehicleInfo();
            const mode = autoNavController.getTravelMode(worldVehicleSystem.isDriving(), activeVeh);
            const gDest =
              active3DScene === 'galaxy_zone' && galaxyZoneScene
                ? galaxyZoneScene.getHUDState().activeDestinationId
                : null;
            const px = activeVeh ? activeVeh.x : avatar.root.position.x;
            const pz = activeVeh ? activeVeh.z : avatar.root.position.z;
            return autoNavController.tagDestination(wk, wx, wz, px, pz, mode, gDest, explicitName);
          },
          onTagGalaxyPlanet: (destId, planetName) => {
            const gDest = galaxyZoneScene ? galaxyZoneScene.getHUDState().activeDestinationId : null;
            return autoNavController.tagGalaxyInterplanetaryDestination(
              gDest,
              destId,
              planetName,
              avatar.root.position.x,
              avatar.root.position.z
            );
          },
          onClearPointer: () => {
            worldVehicleSystem.setAutoPilotInput(null);
            autoNavController.clearDestination((msg) => ui.showToast(msg));
          },
          onToggleAutoMode: () => {
            autoNavController.toggleAutoMode((msg) => ui.showToast(msg));
          },
          onFeedback: (msg) => ui.showToast(msg),
        });
      }

      const walkActiveWorldToPoint = (wx: number, wz: number): boolean => {
        if (active3DScene === 'harbour' && harbourScene) return harbourScene.walkToPoint(wx, wz);
        if (active3DScene === 'carnival' && carnivalScene) return carnivalScene.walkToPoint(wx, wz);
        if (active3DScene === 'neon_city' && neonCityScene) return neonCityScene.walkToPoint(wx, wz);
        if (active3DScene === 'mystery_forest' && mysteryForestScene) return mysteryForestScene.walkToPoint(wx, wz);
        if (active3DScene === 'ice_land' && iceLandScene) return iceLandScene.walkToPoint(wx, wz);
        if (active3DScene === 'underwater_world' && underwaterWorldScene) return underwaterWorldScene.walkToPoint(wx, wz);
        if (active3DScene === 'galaxy_zone' && galaxyZoneScene) {
          const dx = wx - avatar.root.position.x;
          const dz = wz - avatar.root.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.25) {
            const step = Math.min(d, 2.1);
            const nx = avatar.root.position.x + (dx / d) * step;
            const nz = avatar.root.position.z + (dz / d) * step;
            const yaw = Math.atan2(dx, dz);
            avatar.setMode('walk');
            galaxyZoneScene.teleportPlayer(nx, nz, yaw);
          }
          return true;
        }
        if (active3DScene === 'sishnas_mansion' && mansionScene) return mansionScene.walkToPoint(wx, wz);
        if (active3DScene === 'college_campus' && activeCampusScene) return activeCampusScene.walkToPoint(wx, wz);
        if (active3DScene === 'final_realm' && activeFinalRealmScene) return activeFinalRealmScene.walkToPoint(wx, wz);
        if (active3DScene === 'birthday_island' && birthdayIslandScene) return birthdayIslandScene.walkToPoint(wx, wz);
        return false;
      };

      const activeVehicleInfo = worldVehicleSystem.getActiveVehicleInfo();
      autoNavController.update({
        dt,
        worldKey: activeWorldKey,
        activeGalaxyDestId,
        playerPos: avatar.root.position,
        playerRotY: avatar.root.rotation.y,
        isDrivingVehicle: worldVehicleSystem.isDriving(),
        activeVehicle: activeVehicleInfo,
        hasManualInput: worldVehicleSystem.hasManualDriveInput(),
        vehicleColliders,
        onWalkToPoint: walkActiveWorldToPoint,
        onSetVehicleAutoPilot: (cmd) => worldVehicleSystem.setAutoPilotInput(cmd),
        onSelectSkyTrainStation: (stId) => {
          worldVehicleSystem.selectTransitStation(stId);
        },
        onTriggerGalaxyPlanetTravel: (destId) => {
          if (galaxyZoneScene) {
            return galaxyZoneScene.startSpacecraftTravel(destId);
          }
          return false;
        },
        onFeedback: (msg) => ui.showToast(msg),
      });

      const miniCompanions: Array<{ id: 'aswin' | 'sahishna'; x: number; z: number }> = [];
      if (mergedPositions.aswin) miniCompanions.push({ id: 'aswin', x: mergedPositions.aswin.x, z: mergedPositions.aswin.z });
      if (mergedPositions.sahishna) miniCompanions.push({ id: 'sahishna', x: mergedPositions.sahishna.x, z: mergedPositions.sahishna.z });

      const miniVisible = !huggaMugCookingGame.isActive() && !rapidTechEngineeringHub.isActive();
      worldMapNavUI.update(dt, {
        visible: miniVisible,
        worldKey: activeWorldKey,
        activeGalaxyDestId,
        playerX: activeVehicleInfo ? activeVehicleInfo.x : avatar.root.position.x,
        playerZ: activeVehicleInfo ? activeVehicleInfo.z : avatar.root.position.z,
        playerYaw: activeVehicleInfo ? activeVehicleInfo.yaw : avatar.root.rotation.y,
        travelMode: autoNavController.getTravelMode(worldVehicleSystem.isDriving(), activeVehicleInfo),
        companions: miniCompanions,
        vehicles: worldVehicleSystem.getParkedVehiclePositions(),
        skyTrainPos: activeWorldKey === 'neon_city' ? worldVehicleSystem.getSkyTrainPosition() : null,
        pointer: autoNavController.getPointer(),
        autoStatus: autoNavController.getStatus(),
      });

      // Master Third-Person Smart Camera refinement when walking/standing/sitting on foot
      if (!transportActive && !companionAnimActive) {
        if (isActiveWorldInFollowCamera()) {
          const nearbyCompanions: Array<{ x: number; y: number; z: number }> = [];
          if (mergedPositions.aswin) nearbyCompanions.push(mergedPositions.aswin);
          if (mergedPositions.sahishna) nearbyCompanions.push(mergedPositions.sahishna);
          smartCamera.refineCharacterFollowCamera(camera, dt, {
            sishnaPos: avatar.root.position,
            sishnaRotY: avatar.root.rotation.y,
            companionPositions: nearbyCompanions,
            collisionRoots,
            excludeObjects: [avatar.root, globalDualCompanion.root, worldNpcSystem.group, companionAnimations.propsSystem.root],
            sampleFloorY: sampler,
            isUnderwater: active3DScene === 'underwater_world' && avatar.root.position.y < -0.35,
            isSeated: avatar.getMode() === 'sit_chair' || avatar.getMode() === 'sit',
          });
        } else {
          smartCamera.setAerialMode();
        }
      }
    };
    if (active3DScene === 'harbour' && harbourScene) {
      harbourScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const hudState = harbourScene.getHUDState();
      const isAtSunsetPier = hudState.locationTitle === 'SUNSET PIER';
      const targetSunset = isAtSunsetPier ? 1 : 0;
      sunsetBlend = THREE.MathUtils.lerp(sunsetBlend, targetSunset, Math.min(1, dt * 2.2));
      harbourScene.setSunsetAtmosphere(sunsetBlend);

      // Smoothly transition directional sunlight, hemisphere fill & fog to warm golden-hour sunset!
      keyLight.target.position.set(avatar.root.position.x, 0, avatar.root.position.z);
      const sunOffX = THREE.MathUtils.lerp(28, 52, sunsetBlend);
      const sunOffY = THREE.MathUtils.lerp(48, 16, sunsetBlend);
      const sunOffZ = THREE.MathUtils.lerp(-32, 30, sunsetBlend);
      keyLight.position.set(
        avatar.root.position.x + sunOffX,
        sunOffY,
        avatar.root.position.z + sunOffZ
      );
      keyLight.color.copy(dayKeyCol).lerp(sunsetKeyCol, sunsetBlend);
      keyLight.intensity = THREE.MathUtils.lerp(2.05, 2.35, sunsetBlend);
      hemiLight.color.copy(dayHemiSky).lerp(sunsetHemiSky, sunsetBlend);
      hemiLight.groundColor.copy(dayHemiGround).lerp(sunsetHemiGround, sunsetBlend);
      hemiLight.intensity = THREE.MathUtils.lerp(1.18, 1.05, sunsetBlend);
      rimLight.color.copy(dayRimCol).lerp(sunsetRimCol, sunsetBlend);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(dayFogCol).lerp(sunsetFogCol, sunsetBlend);
        scene.fog.density = THREE.MathUtils.lerp(0.00072, 0.00086, sunsetBlend);
      }

      audio.setViewpointAmbience(hudState.locationTitle === 'ISLAND VIEWPOINT');
      audio.setLagoonAmbience(hudState.locationTitle === 'HIDDEN LAGOON');
      audio.setSunsetPierAmbience(isAtSunsetPier);
      audio.setForestAmbience(
        hudState.locationTitle === 'TROPICAL FOREST' || hudState.locationTitle === 'HORSE RIDING TRAIL'
      );
      ui.syncHarbourHUD(hudState);
      return;
    }
    if (active3DScene === 'carnival' && carnivalScene) {
      carnivalScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 24, avatar.root.position.y + 46, avatar.root.position.z + 28);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      return;
    }
    if (active3DScene === 'neon_city' && neonCityScene) {
      neonCityScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 26, avatar.root.position.y + 48, avatar.root.position.z + 30);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      return;
    }
    if (active3DScene === 'mystery_forest' && mysteryForestScene) {
      mysteryForestScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 32, avatar.root.position.y + 42, avatar.root.position.z - 34);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      return;
    }
    if (active3DScene === 'ice_land' && iceLandScene) {
      iceLandScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 34, avatar.root.position.y + 46, avatar.root.position.z - 32);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      return;
    }
    if (active3DScene === 'underwater_world' && underwaterWorldScene) {
      underwaterWorldScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const atm = underwaterWorldScene.getAtmosphereState();
      if (scene.fog instanceof THREE.FogExp2) {
        const targetFogCol = atm.isAboveWater
          ? 0x8cd8f6
          : atm.deepBlend > 0.35
            ? 0x040b24
            : 0x0a446e;
        const targetDensity = atm.isAboveWater
          ? 0.00055
          : THREE.MathUtils.lerp(0.0032, 0.0095, atm.deepBlend);
        scene.fog.color.lerp(new THREE.Color(targetFogCol), Math.min(1, dt * 3.5));
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, Math.min(1, dt * 3.5));
      }
      const targetKeyInt = atm.isAboveWater ? 2.15 : THREE.MathUtils.lerp(1.55, 0.52, atm.deepBlend);
      const targetHemiInt = atm.isAboveWater ? 1.18 : THREE.MathUtils.lerp(0.96, 0.42, atm.deepBlend);
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, targetKeyInt, Math.min(1, dt * 3.5));
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, targetHemiInt, Math.min(1, dt * 3.5));
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 30, avatar.root.position.y + 46, avatar.root.position.z - 28);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      return;
    }
    if (active3DScene === 'galaxy_zone' && galaxyZoneScene) {
      galaxyZoneScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const atm = galaxyZoneScene.getActiveAtmosphere();
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(new THREE.Color(atm.fogColor), Math.min(1, dt * 4.0));
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, atm.fogDensity, Math.min(1, dt * 4.0));
      }
      hemiLight.color.lerp(new THREE.Color(atm.hemiSky), Math.min(1, dt * 4.0));
      hemiLight.groundColor.lerp(new THREE.Color(atm.hemiGround), Math.min(1, dt * 4.0));
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, atm.hemiIntensity, Math.min(1, dt * 4.0));
      keyLight.color.lerp(new THREE.Color(atm.keyColor), Math.min(1, dt * 4.0));
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, atm.keyIntensity, Math.min(1, dt * 4.0));
      rimLight.color.lerp(new THREE.Color(atm.rimColor), Math.min(1, dt * 4.0));
      rimLight.intensity = THREE.MathUtils.lerp(rimLight.intensity, atm.rimIntensity, Math.min(1, dt * 4.0));
      renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, atm.exposure, Math.min(1, dt * 4.0));
      bloomPass.strength = THREE.MathUtils.lerp(bloomPass.strength, atm.bloomStrength, Math.min(1, dt * 4.0));
      bloomPass.threshold = THREE.MathUtils.lerp(bloomPass.threshold, atm.bloomThreshold, Math.min(1, dt * 4.0));
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 28, avatar.root.position.y + 48, avatar.root.position.z + 28);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      return;
    }
    if (active3DScene === 'sishnas_mansion' && mansionScene) {
      mansionScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const atm = mansionScene.getAtmosphereState();
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(new THREE.Color(atm.fogHex), Math.min(1, dt * 3.5));
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, atm.fogDensity, Math.min(1, dt * 3.5));
      }
      hemiLight.color.lerp(new THREE.Color(atm.hemiSky), Math.min(1, dt * 3.5));
      hemiLight.groundColor.lerp(new THREE.Color(atm.hemiGround), Math.min(1, dt * 3.5));
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, atm.hemiIntensity, Math.min(1, dt * 3.5));
      keyLight.color.lerp(new THREE.Color(atm.keyHex), Math.min(1, dt * 3.5));
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, atm.keyIntensity, Math.min(1, dt * 3.5));
      renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, atm.exposure, Math.min(1, dt * 3.5));
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 32, avatar.root.position.y + 44, avatar.root.position.z - 28);
      ui.syncMansionHUD(mansionScene.getHUDState());
      return;
    }
    if (active3DScene === 'college_campus' && activeCampusScene) {
      activeCampusScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 36, avatar.root.position.y + 52, avatar.root.position.z + 32);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      return;
    }
    if (active3DScene === 'final_realm' && activeFinalRealmScene) {
      activeFinalRealmScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const atm = FINAL_REALMS_BY_ID[activeFinalRealmScene.realmId].atmosphere;
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(
        avatar.root.position.x + atm.keyOffset[0],
        avatar.root.position.y + atm.keyOffset[1],
        avatar.root.position.z + atm.keyOffset[2]
      );
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      return;
    }
    if (active3DScene === 'birthday_island' && birthdayIslandScene) {
      birthdayIslandScene.update(dt, elapsed, avatar, camera);
      runGlobalWorldExpansion();
      avatar.update(dt);
      const atm = birthdayIslandScene.getAtmosphereState();
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(new THREE.Color(atm.fogHex), Math.min(1, dt * 3.5));
        scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, atm.fogDensity, Math.min(1, dt * 3.5));
      }
      hemiLight.color.lerp(new THREE.Color(atm.hemiSky), Math.min(1, dt * 3.5));
      hemiLight.groundColor.lerp(new THREE.Color(atm.hemiGround), Math.min(1, dt * 3.5));
      hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, atm.hemiIntensity, Math.min(1, dt * 3.5));
      keyLight.color.lerp(new THREE.Color(atm.keyHex), Math.min(1, dt * 3.5));
      keyLight.intensity = THREE.MathUtils.lerp(keyLight.intensity, atm.keyIntensity, Math.min(1, dt * 3.5));
      renderer.toneMappingExposure = THREE.MathUtils.lerp(renderer.toneMappingExposure, atm.exposure, Math.min(1, dt * 3.5));
      keyLight.target.position.set(avatar.root.position.x, avatar.root.position.y, avatar.root.position.z);
      keyLight.position.set(avatar.root.position.x + 28, avatar.root.position.y + 42, avatar.root.position.z + 24);
      ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
      return;
    }
    if (active3DScene === 'world_map' && activeWorldMap) {
      activeWorldMap.update(dt, elapsed);
      if (exploreCamGoalPos && exploreCamGoalTarget) {
        const lerpAlpha = Math.min(1, dt * 4.8);
        camera.position.lerp(exploreCamGoalPos, lerpAlpha);
        controls.target.lerp(exploreCamGoalTarget, lerpAlpha);
        if (
          camera.position.distanceTo(exploreCamGoalPos) < 0.08 &&
          controls.target.distanceTo(exploreCamGoalTarget) < 0.08
        ) {
          camera.position.copy(exploreCamGoalPos);
          controls.target.copy(exploreCamGoalTarget);
          exploreCamGoalPos = null;
          exploreCamGoalTarget = null;
        }
      }
      const b = activeWorldMap.panBounds;
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -b.x, b.x);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, b.minY, b.maxY);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -b.z, b.z);
      controls.update();
      ui.syncWorldMapProjectedLabels(
        activeWorldMap.getProjectedLabels(camera, window.innerWidth, window.innerHeight)
      );
      return;
    }
    if (active3DScene === 'explore') {
      exploreScene.update(dt, elapsed);
      if (pendingWorldMapId) {
        pendingWorldMapTimer -= dt;
        if (pendingWorldMapTimer <= 0) {
          const targetId = pendingWorldMapId;
          pendingWorldMapId = null;
          pendingWorldMapTimer = 0;
          activate3DScene('world_map', targetId);
          ui.enterInteractiveWorldMapView(targetId);
          return;
        }
      }
      if (exploreCamGoalPos && exploreCamGoalTarget) {
        const lerpAlpha = Math.min(1, dt * (pendingWorldMapId ? 6.5 : 4.5));
        camera.position.lerp(exploreCamGoalPos, lerpAlpha);
        controls.target.lerp(exploreCamGoalTarget, lerpAlpha);
        if (
          camera.position.distanceTo(exploreCamGoalPos) < 0.08 &&
          controls.target.distanceTo(exploreCamGoalTarget) < 0.08
        ) {
          camera.position.copy(exploreCamGoalPos);
          controls.target.copy(exploreCamGoalTarget);
          exploreCamGoalPos = null;
          exploreCamGoalTarget = null;
        }
      }
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -30, 30);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -1, 10);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -24, 24);
      controls.update();
      ui.syncExploreProjectedLabels(
        exploreScene.getProjectedLabels(camera, window.innerWidth, window.innerHeight)
      );
      return;
    }
    avatar.update(dt);
    if (active3DScene === 'login') {
      loginScene.update(dt, elapsed);
      if (!controls.enabled) {
        camera.position.x = loginScene.cameraPosition.x + Math.sin(elapsed * 0.35) * 0.12;
        camera.position.y = loginScene.cameraPosition.y + Math.sin(elapsed * 0.5) * 0.05;
        camera.lookAt(loginScene.cameraTarget);
      }
    } else {
      lobbyScene.update(dt, elapsed);
    }
    if (controls.enabled) {
      controls.update();
    }
  };

  // Expose typed window.game handle
  const gameHandle: GameHandle = {
    state: {
      screen: 'playing',
      sishnaScreen: currentScreen,
      role: currentRole,
      activeModal,
      devBypassUnlocks,
      animationMode: avatar.getMode(),
      expression: avatar.getExpression(),
      score: savedState.profile.xp,
      lives: savedState.profile.level,
      player: { x: 0, y: 0, z: 0, rotY: 0 },
      fps: 60,
      drawCalls: 0,
      triangles: 0,
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) stepSim(dt);
      syncPublicState();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    loginPlayer(code: string): boolean {
      const res = verifyPlayerLogin(code);
      if (!res.ok) return false;
      currentRole = 'player';
      currentScreen = 'lobby';
      activeModal = 'none';
      devBypassUnlocks = false;
      lockscreenFx.setActive(false);
      activate3DScene('lobby');
      ui.setScreen('lobby', 'player');
      orientationFullscreen.setScreen('lobby');
      birthdayLetter.onLoginSuccess();
      syncPublicState();
      return true;
    },
    loginDeveloper(code: string): boolean {
      const res = verifyDeveloperLogin(code);
      if (!res.ok) return false;
      currentRole = 'developer';
      currentScreen = 'lobby';
      activeModal = 'none';
      devBypassUnlocks = false;
      lockscreenFx.setActive(false);
      activate3DScene('lobby');
      ui.setScreen('lobby', 'developer');
      orientationFullscreen.setScreen('lobby');
      birthdayLetter.onLoginSuccess();
      syncPublicState();
      return true;
    },
    openModal(modal: LobbyModal) {
      if (modal === 'developer' && currentRole !== 'developer') return;
      ui.setActiveModal(modal);
      syncPublicState();
    },
    setDevBypass(enabled: boolean): boolean {
      if (currentRole !== 'developer') return false;
      devBypassUnlocks = enabled;
      ui.setDevBypassUnlocks(enabled);
      syncPublicState();
      return true;
    },
    setAnimation(mode: AnimationMode) {
      avatar.setMode(mode);
      syncPublicState();
    },
    setScene(target: 'login' | 'lobby') {
      activate3DScene(target);
      syncPublicState();
    },
    setInspectCamera(x: number, y: number, z: number, tx: number, ty: number, tz: number) {
      camera.position.set(x, y, z);
      controls.target.set(tx, ty, tz);
      camera.lookAt(tx, ty, tz);
      controls.update();
    },
    setOutfit(patch: Partial<WardrobeState>) {
      savedState.wardrobe = {
        ...savedState.wardrobe,
        ...patch,
        hairAccessories: patch.hairAccessories
          ? [...patch.hairAccessories]
          : [...savedState.wardrobe.hairAccessories],
        accessories: patch.accessories ? [...patch.accessories] : [...savedState.wardrobe.accessories],
        beauty: hydrateBeautyState(patch.beauty ?? savedState.wardrobe.beauty),
      };
      avatar.applyWardrobe(savedState.wardrobe);
      syncPublicState();
    },
    openHairStudio() {
      ui.openHairStudio();
      syncPublicState();
    },
    selectHairStudioStyle(hairId: string, camPreset?: string) {
      ui.selectHairStudioStyle(hairId, camPreset);
      syncPublicState();
    },
    openAccessoryStudio() {
      ui.openAccessoryStudio();
      syncPublicState();
    },
    openBeautyStudio(category?: string) {
      ui.openBeautyStudio(category as never);
      syncPublicState();
    },
    openSareesTab() {
      ui.openSareesTab();
      syncPublicState();
    },
    openPavadasTab() {
      ui.openPavadasTab();
      syncPublicState();
    },
    openHalfSareesTab() {
      ui.openHalfSareesTab();
      syncPublicState();
    },
    openLehengasTab() {
      ui.openLehengasTab();
      syncPublicState();
    },
    openAnarkalisTab() {
      ui.openAnarkalisTab();
      syncPublicState();
    },
    openKurtisTab() {
      ui.openKurtisTab();
      syncPublicState();
    },
    openSalwarSuitsTab() {
      ui.openSalwarSuitsTab();
      syncPublicState();
    },
    openFusionTab() {
      ui.openFusionTab();
      syncPublicState();
    },
    openCasualTopsTab() {
      ui.openCasualTopsTab();
      syncPublicState();
    },
    openFashionTopsTab() {
      ui.openFashionTopsTab();
      syncPublicState();
    },
    openShirtsOuterwearTab() {
      ui.openShirtsOuterwearTab();
      syncPublicState();
    },
    openJeansDenimTab() {
      ui.openJeansDenimTab();
      syncPublicState();
    },
    openTrousersTab() {
      ui.openTrousersTab();
      syncPublicState();
    },
    openWesternSkirtsTab() {
      ui.openWesternSkirtsTab();
      syncPublicState();
    },
    openCasualDressesTab() {
      ui.openCasualDressesTab();
      syncPublicState();
    },
    openModernFashionDressesTab() {
      ui.openModernFashionDressesTab();
      syncPublicState();
    },
    openEveningPartyDressesTab() {
      ui.openEveningPartyDressesTab();
      syncPublicState();
    },
    openSpecialTravelTab() {
      ui.openSpecialTravelTab();
      syncPublicState();
    },
    openSportsActivewearTab() {
      ui.openSportsActivewearTab();
      syncPublicState();
    },
    openNightwearLoungewearTab() {
      ui.openNightwearLoungewearTab();
      syncPublicState();
    },
    openTraditionalBlousesTab() {
      ui.openTraditionalBlousesTab();
      syncPublicState();
    },
    openDesignerBlousesTab() {
      ui.openDesignerBlousesTab();
      syncPublicState();
    },
    openTraditionalFootwearTab() {
      ui.openTraditionalFootwearTab();
      syncPublicState();
    },
    openModernFootwearTab() {
      ui.openModernFootwearTab();
      syncPublicState();
    },
    setBeautyState(patch: Partial<BeautyState>) {
      const next = { ...hydrateBeautyState(savedState.wardrobe.beauty), ...patch };
      savedState.wardrobe.beauty = next;
      avatar.applyBeauty(next);
      syncPublicState();
    },
    setExpression(expr: FacialExpression) {
      avatar.setExpression(expr);
      syncPublicState();
    },
    openProfileTab(tab: ProfileTabId) {
      ui.openProfileTab(tab);
      syncPublicState();
    },
    selectExploreWorld(worldId: string | null) {
      ui.selectExploreWorldFrom3D(worldId);
      syncPublicState();
    },
    openExploreWorldMap(worldId: string) {
      ui.openExploreWorldMap(worldId);
      syncPublicState();
    },
    setExploreMapView(enabled: boolean) {
      ui.setExploreMapView(enabled);
      syncPublicState();
    },
    selectWorldMapSublocation(subId: string | null) {
      ui.selectWorldMapSublocationFrom3D(subId);
      syncPublicState();
    },
    enterWorldMapSublocation(subId: string) {
      ui.enterWorldMapSublocation(subId);
      syncPublicState();
    },
    selectMansionInteriorRoom(roomId: string) {
      ui.selectMansionInteriorRoom(roomId);
      syncPublicState();
    },
    selectAswinSecondaryLocation(locId: string) {
      ui.selectAswinSecondaryLocation(locId);
      syncPublicState();
    },
    closeWorldMap() {
      ui.closeInteractiveWorldMapView();
      syncPublicState();
    },
    harbourMoveTo(x: number, z: number, rotY?: number) {
      harbourScene?.teleportPlayer(x, z, rotY);
      if (harbourScene) {
        harbourScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncHarbourHUD(harbourScene.getHUDState());
      }
      syncPublicState();
    },
    harbourWalkTo(x: number, z: number): boolean {
      if (!harbourScene) return false;
      const ok = harbourScene.walkToPoint(x, z);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    harbourTapInteract(id: string): boolean {
      if (!harbourScene) return false;
      const ok = harbourScene.walkToInteractable(id);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    harbourInteract(id?: string): boolean {
      if (!harbourScene) return false;
      const ok = id ? harbourScene.interactWithId(id) : harbourScene.triggerInteract();
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    harbourSetCameraMode(mode: 'follow' | 'aerial') {
      if (!harbourScene) return;
      harbourScene.setCameraMode(mode);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
    },
    harbourResetAerialView() {
      if (!harbourScene) return;
      harbourScene.resetAerialView();
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
    },
    harbourFocusAerialDest(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier') {
      if (!harbourScene) return;
      harbourScene.focusAerialDestination(destId);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
    },
    harbourWalkToDest(destId: 'harbour' | 'crystal_beach' | 'palm_tree_resort' | 'waterfall_valley' | 'tropical_forest' | 'horse_riding_trail' | 'island_viewpoint' | 'beachside_restaurant' | 'hidden_lagoon' | 'sunset_pier'): boolean {
      if (!harbourScene) return false;
      const ok = harbourScene.walkToDestination(destId);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    harbourExitToMap() {
      ui.exitPlayableHarbourToMap();
      syncPublicState();
    },
    harbourHorseAction(action: 'mount' | 'pet' | 'feed' | 'brush' | 'follow' | 'return_stable', horseId?: string): boolean {
      if (!harbourScene) return false;
      const ok = harbourScene.performHorseAction(action, horseId);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    harbourSetGait(gait: 'walk' | 'trot' | 'canter') {
      if (!harbourScene) return;
      harbourScene.setHorseGait(gait);
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
    },
    harbourDismount(): boolean {
      if (!harbourScene) return false;
      const ok = harbourScene.dismountHorse();
      harbourScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncHarbourHUD(harbourScene.getHUDState());
      syncPublicState();
      return ok;
    },
    getHarbourState() {
      return harbourScene ? harbourScene.getHUDState() : null;
    },
    carnivalMoveTo(x: number, z: number, rotY?: number) {
      carnivalScene?.teleportPlayer(x, z, rotY);
      if (carnivalScene) {
        carnivalScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncCarnivalHUD(carnivalScene.getHUDState());
      }
      syncPublicState();
    },
    carnivalWalkTo(x: number, z: number): boolean {
      if (!carnivalScene) return false;
      const ok = carnivalScene.walkToPoint(x, z);
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
      return ok;
    },
    carnivalInteract(id?: string): boolean {
      if (!carnivalScene) return false;
      const ok = id ? carnivalScene.interactWithId(id) : carnivalScene.triggerInteract();
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
      return ok;
    },
    carnivalSetCameraMode(mode: 'follow' | 'aerial') {
      if (!carnivalScene) return;
      carnivalScene.setCameraMode(mode);
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
    },
    carnivalResetAerialView() {
      if (!carnivalScene) return;
      carnivalScene.resetAerialView();
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
    },
    carnivalFocusAerialDest(destId: string) {
      if (!carnivalScene) return;
      carnivalScene.focusAerialDestination(destId as CarnivalSpawnLocation);
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
    },
    carnivalWalkToDest(destId: string): boolean {
      if (!carnivalScene) return false;
      const ok = carnivalScene.walkToDestination(destId as CarnivalSpawnLocation);
      carnivalScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCarnivalHUD(carnivalScene.getHUDState());
      syncPublicState();
      return ok;
    },
    carnivalExitToMap() {
      ui.exitPlayableCarnivalToMap();
      syncPublicState();
    },
    getCarnivalState() {
      return carnivalScene ? carnivalScene.getHUDState() : null;
    },
    neonCityMoveTo(x: number, z: number, rotY?: number) {
      neonCityScene?.teleportPlayer(x, z, rotY);
      if (neonCityScene) {
        neonCityScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncNeonCityHUD(neonCityScene.getHUDState());
      }
      syncPublicState();
    },
    neonCityWalkTo(x: number, z: number): boolean {
      if (!neonCityScene) return false;
      const ok = neonCityScene.walkToPoint(x, z);
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
      return ok;
    },
    neonCityInteract(id?: string): boolean {
      if (!neonCityScene) return false;
      const ok = id ? neonCityScene.interactWithId(id) : neonCityScene.triggerInteract();
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
      return ok;
    },
    neonCitySetCameraMode(mode: 'follow' | 'aerial') {
      if (!neonCityScene) return;
      neonCityScene.setCameraMode(mode);
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
    },
    neonCityResetAerialView() {
      if (!neonCityScene) return;
      neonCityScene.resetAerialView();
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
    },
    neonCityFocusAerialDest(destId: string) {
      if (!neonCityScene) return;
      neonCityScene.focusAerialDestination(destId as NeonCitySpawnLocation);
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
    },
    neonCityWalkToDest(destId: string): boolean {
      if (!neonCityScene) return false;
      const ok = neonCityScene.walkToDestination(destId as NeonCitySpawnLocation);
      neonCityScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncNeonCityHUD(neonCityScene.getHUDState());
      syncPublicState();
      return ok;
    },
    neonCityExitToMap() {
      ui.exitPlayableNeonCityToMap();
      syncPublicState();
    },
    getNeonCityState() {
      return neonCityScene ? neonCityScene.getHUDState() : null;
    },
    mysteryForestMoveTo(x: number, z: number, rotY?: number) {
      mysteryForestScene?.teleportPlayer(x, z, rotY);
      if (mysteryForestScene) {
        mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      }
      syncPublicState();
    },
    mysteryForestWalkTo(x: number, z: number): boolean {
      if (!mysteryForestScene) return false;
      const ok = mysteryForestScene.walkToPoint(x, z);
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mysteryForestInteract(id?: string): boolean {
      if (!mysteryForestScene) return false;
      const ok = id ? mysteryForestScene.interactWithId(id) : mysteryForestScene.triggerInteract();
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mysteryForestSetCameraMode(mode: 'follow' | 'aerial') {
      if (!mysteryForestScene) return;
      mysteryForestScene.setCameraMode(mode);
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
    },
    mysteryForestResetAerialView() {
      if (!mysteryForestScene) return;
      mysteryForestScene.resetAerialView();
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
    },
    mysteryForestFocusAerialDest(destId: string) {
      if (!mysteryForestScene) return;
      mysteryForestScene.focusAerialDestination(destId as MysteryForestSpawnLocation);
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
    },
    mysteryForestWalkToDest(destId: string): boolean {
      if (!mysteryForestScene) return false;
      const ok = mysteryForestScene.walkToDestination(destId as MysteryForestSpawnLocation);
      mysteryForestScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMysteryForestHUD(mysteryForestScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mysteryForestExitToMap() {
      ui.exitPlayableMysteryForestToMap();
      syncPublicState();
    },
    getMysteryForestState() {
      return mysteryForestScene ? mysteryForestScene.getHUDState() : null;
    },
    iceLandMoveTo(x: number, z: number, rotY?: number) {
      iceLandScene?.teleportPlayer(x, z, rotY);
      if (iceLandScene) {
        iceLandScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncIceLandHUD(iceLandScene.getHUDState());
      }
      syncPublicState();
    },
    iceLandWalkTo(x: number, z: number): boolean {
      if (!iceLandScene) return false;
      const ok = iceLandScene.walkToPoint(x, z);
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
      return ok;
    },
    iceLandInteract(id?: string): boolean {
      if (!iceLandScene) return false;
      const ok = id ? iceLandScene.interactWithId(id) : iceLandScene.triggerInteract();
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
      return ok;
    },
    iceLandSetCameraMode(mode: 'follow' | 'aerial') {
      if (!iceLandScene) return;
      iceLandScene.setCameraMode(mode);
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
    },
    iceLandResetAerialView() {
      if (!iceLandScene) return;
      iceLandScene.resetAerialView();
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
    },
    iceLandFocusAerialDest(destId: string) {
      if (!iceLandScene) return;
      iceLandScene.focusAerialDestination(destId as IceLandSpawnLocation);
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
    },
    iceLandWalkToDest(destId: string): boolean {
      if (!iceLandScene) return false;
      const ok = iceLandScene.walkToDestination(destId as IceLandSpawnLocation);
      iceLandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncIceLandHUD(iceLandScene.getHUDState());
      syncPublicState();
      return ok;
    },
    iceLandExitToMap() {
      ui.exitPlayableIceLandToMap();
      syncPublicState();
    },
    getIceLandState() {
      return iceLandScene ? iceLandScene.getHUDState() : null;
    },
    underwaterWorldMoveTo(x: number, z: number, rotY?: number) {
      underwaterWorldScene?.teleportPlayer(x, z, rotY);
      if (underwaterWorldScene) {
        underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      }
      syncPublicState();
    },
    underwaterWorldWalkTo(x: number, z: number): boolean {
      if (!underwaterWorldScene) return false;
      const ok = underwaterWorldScene.walkToPoint(x, z);
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
      return ok;
    },
    underwaterWorldInteract(id?: string): boolean {
      if (!underwaterWorldScene) return false;
      const ok = id ? underwaterWorldScene.interactWithId(id) : underwaterWorldScene.triggerInteract();
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
      return ok;
    },
    underwaterWorldSetCameraMode(mode: 'follow' | 'aerial') {
      if (!underwaterWorldScene) return;
      underwaterWorldScene.setCameraMode(mode);
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
    },
    underwaterWorldResetAerialView() {
      if (!underwaterWorldScene) return;
      underwaterWorldScene.resetAerialView();
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
    },
    underwaterWorldFocusAerialDest(destId: string) {
      if (!underwaterWorldScene) return;
      underwaterWorldScene.focusAerialDestination(destId as UnderwaterSpawnLocation);
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
    },
    underwaterWorldWalkToDest(destId: string): boolean {
      if (!underwaterWorldScene) return false;
      const ok = underwaterWorldScene.walkToDestination(destId as UnderwaterSpawnLocation);
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
      return ok;
    },
    underwaterWorldSubmarineAutopilot(destId: string): boolean {
      if (!underwaterWorldScene) return false;
      const ok = underwaterWorldScene.startSubmarineAutopilot(destId as UnderwaterSpawnLocation);
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
      return ok;
    },
    underwaterWorldDisembarkSubmarine(): boolean {
      if (!underwaterWorldScene) return false;
      const ok = underwaterWorldScene.disembarkSubmarine();
      underwaterWorldScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncUnderwaterWorldHUD(underwaterWorldScene.getHUDState());
      syncPublicState();
      return ok;
    },
    underwaterWorldExitToMap() {
      ui.exitPlayableUnderwaterWorldToMap();
      syncPublicState();
    },
    getUnderwaterWorldState() {
      return underwaterWorldScene ? underwaterWorldScene.getHUDState() : null;
    },
    galaxyEnterUniverse(initialDestId?: string | null) {
      const resolved = initialDestId ? resolveGalaxyDestinationId(initialDestId) : null;
      currentScreen = 'lobby';
      activeModal = 'explore';
      lockscreenFx.setActive(false);
      activate3DScene(
        'galaxy_zone',
        undefined,
        'harbour',
        'grand_carnival_entrance',
        'neon_downtown',
        'forest_entrance',
        'snowfall_arrival_village',
        'submarine_station',
        resolved
      );
      ui.enterPlayableGalaxyZoneDirect();
      if (galaxyZoneScene) {
        galaxyZoneScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      }
      syncPublicState();
    },
    galaxyOpenSpacecraft(preselectDestId?: string) {
      if (!galaxyZoneScene) return;
      const resolved = preselectDestId ? resolveGalaxyDestinationId(preselectDestId) ?? undefined : undefined;
      galaxyZoneScene.openSpacecraftConsole(resolved);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
    },
    galaxyTravelTo(destId: string): boolean {
      if (!galaxyZoneScene) return false;
      const resolved = resolveGalaxyDestinationId(destId);
      if (!resolved) return false;
      const ok = galaxyZoneScene.startSpacecraftTravel(resolved);
      galaxyZoneScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
      return ok;
    },
    galaxyReturnToGalaxy(): boolean {
      if (!galaxyZoneScene) return false;
      const ok = galaxyZoneScene.returnToGalaxyZone();
      galaxyZoneScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
      return ok;
    },
    galaxySkipTravel() {
      if (!galaxyZoneScene) return;
      galaxyZoneScene.skipTravelAnimation();
      galaxyZoneScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
    },
    galaxyOpenLocalMap() {
      if (!galaxyZoneScene) return;
      galaxyZoneScene.openLocalWorldMap();
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
    },
    galaxySelectLocalSubArea(subAreaId: string) {
      if (!galaxyZoneScene) return;
      galaxyZoneScene.selectLocalSubArea(subAreaId);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
    },
    galaxyTravelToSubArea(subAreaId: string): boolean {
      if (!galaxyZoneScene) return false;
      const ok = galaxyZoneScene.travelToLocalSubArea(subAreaId);
      galaxyZoneScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
      return ok;
    },
    galaxyCloseModal() {
      if (!galaxyZoneScene) return;
      galaxyZoneScene.closeModal();
      ui.syncGalaxyZoneHUD(galaxyZoneScene.getHUDState());
      syncPublicState();
    },
    galaxyExitToMap() {
      ui.exitPlayableGalaxyZoneToMap();
      syncPublicState();
    },
    getGalaxyZoneState() {
      return galaxyZoneScene ? galaxyZoneScene.getHUDState() : null;
    },
    mansionMoveTo(x: number, z: number, rotY?: number) {
      mansionScene?.teleportPlayer(x, z, rotY);
      if (mansionScene) {
        mansionScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncMansionHUD(mansionScene.getHUDState());
      }
      syncPublicState();
    },
    mansionWalkTo(x: number, z: number): boolean {
      if (!mansionScene) return false;
      const ok = mansionScene.walkToPoint(x, z);
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mansionInteract(id?: string): boolean {
      if (!mansionScene) return false;
      const ok = id ? mansionScene.interactWithId(id) : mansionScene.triggerInteract();
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mansionSetCameraMode(mode: 'follow' | 'aerial') {
      if (!mansionScene) return;
      mansionScene.setCameraMode(mode);
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
    },
    mansionResetAerialView() {
      if (!mansionScene) return;
      mansionScene.resetAerialView();
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
    },
    mansionFocusAerialDest(destId: string) {
      if (!mansionScene) return;
      const resolved = resolveMansionSpawnId(destId);
      if (resolved) mansionScene.focusAerialDestination(resolved);
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
    },
    mansionWalkToDest(destId: string): boolean {
      if (!mansionScene) return false;
      const resolved = resolveMansionSpawnId(destId);
      if (!resolved) return false;
      const ok = mansionScene.walkToDestination(resolved);
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mansionBoardYacht(): boolean {
      if (!mansionScene) return false;
      const ok = mansionScene.boardYacht();
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mansionDisembarkYacht(): boolean {
      if (!mansionScene) return false;
      const ok = mansionScene.disembarkYacht();
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
      return ok;
    },
    mansionSetLighting(mood: 'twilight' | 'daylight' | 'sunset') {
      if (!mansionScene) return;
      mansionScene.setLightingMood(mood);
      mansionScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncMansionHUD(mansionScene.getHUDState());
      syncPublicState();
    },
    mansionExitToMap() {
      ui.exitPlayableMansionToMap();
      syncPublicState();
    },
    getMansionState() {
      return mansionScene ? mansionScene.getHUDState() : null;
    },
    campusMoveTo(x: number, z: number, rotY?: number) {
      activeCampusScene?.teleportPlayer(x, z, rotY);
      if (activeCampusScene) {
        activeCampusScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncCampusHUD(activeCampusScene.getHUDState());
      }
      syncPublicState();
    },
    campusWalkTo(x: number, z: number): boolean {
      if (!activeCampusScene) return false;
      const ok = activeCampusScene.walkToPoint(x, z);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusInteract(id?: string): boolean {
      if (!activeCampusScene) return false;
      const ok = id ? activeCampusScene.interactWithId(id) : activeCampusScene.triggerInteract();
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusSetCameraMode(mode: 'follow' | 'aerial') {
      if (!activeCampusScene) return;
      activeCampusScene.setCameraMode(mode);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusResetAerialView() {
      if (!activeCampusScene) return;
      activeCampusScene.resetAerialView();
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusFocusAerialDest(zoneId: string) {
      if (!activeCampusScene) return;
      activeCampusScene.focusAerialDestination(zoneId);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusWalkToDest(zoneId: string): boolean {
      if (!activeCampusScene) return false;
      const ok = activeCampusScene.walkToDestination(zoneId);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusToggleCompanion(): string {
      if (!activeCampusScene) return 'off';
      const mode = activeCampusScene.cycleCompanionMode();
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return mode;
    },
    campusCompanionCommand(cmd: string): string {
      if (!activeCampusScene) return 'off';
      const mode = activeCampusScene.issueCompanionCommand(
        cmd as import('./worlds/aswins_surprise/campusTypes').CompanionCommand
      );
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return mode;
    },
    campusCompanionSelectTopic(topicIndex: number) {
      if (!activeCampusScene) return;
      activeCampusScene.selectCompanionDialogueTopic(topicIndex);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusCompanionState() {
      return activeCampusScene ? activeCampusScene.getCompanionDebugState() : null;
    },
    campusEceStudentsState() {
      return activeCampusScene ? activeCampusScene.getEceStudentsDebugState() : null;
    },
    campusEceOpenDialogue(studentId: string) {
      if (!activeCampusScene) return false;
      const ok = activeCampusScene.openEceStudentDialogue(
        studentId as import('./worlds/aswins_surprise/eceStudentsData').EceStudentId
      );
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusEceSelectTopic(topicIndex: number) {
      if (!activeCampusScene) return;
      activeCampusScene.selectEceDialogueTopic(topicIndex);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusEceCloseDialogue() {
      if (!activeCampusScene) return;
      activeCampusScene.closeEceDialogue();
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusFacultyState() {
      return activeCampusScene ? activeCampusScene.getFacultyDebugState() : null;
    },
    campusFacultyOpenDialogue(facultyId: string) {
      if (!activeCampusScene) return false;
      const ok = activeCampusScene.openFacultyDialogue(
        facultyId as import('./worlds/aswins_surprise/gectFacultyData').GectFacultyId
      );
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusFacultySelectTopic(topicIndex: number) {
      if (!activeCampusScene) return;
      activeCampusScene.selectFacultyDialogueTopic(topicIndex);
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusFacultyCloseDialogue() {
      if (!activeCampusScene) return;
      activeCampusScene.closeFacultyDialogue();
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
    },
    campusCrowdState() {
      return activeCampusScene ? activeCampusScene.getCampusCrowdDebugState() : null;
    },
    campusJyothiSpecialState() {
      return activeCampusScene ? activeCampusScene.getJyothiSpecialDebugState() : null;
    },
    campusJyothiSpecialOpenDialogue(npcId: string) {
      if (!activeCampusScene) return false;
      const ok = activeCampusScene.openJyothiSpecialDialogue(
        npcId as import('./worlds/aswins_surprise/jyothiSpecialNpcsData').JyothiSpecialNpcId
      );
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return ok;
    },
    campusJyothiPopulationState() {
      return activeCampusScene ? activeCampusScene.getJyothiPopulationDebugState() : null;
    },
    campusNpcLabelsState() {
      return activeCampusScene ? activeCampusScene.getNpcLabelsDebugState() : null;
    },
    campusSetNpcLabelsEnabled(enabled: boolean) {
      if (!activeCampusScene) return false;
      activeCampusScene.setNpcNameLabelsEnabled(enabled);
      savedState.settings = { ...savedState.settings, showNpcNameLabels: enabled };
      activeCampusScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncCampusHUD(activeCampusScene.getHUDState());
      syncPublicState();
      return enabled;
    },
    campusExitToMap() {
      ui.exitPlayableCampusToMap();
      syncPublicState();
    },
    getCampusState() {
      return activeCampusScene ? activeCampusScene.getHUDState() : null;
    },
    finalRealmEnter(worldId, subId) {
      if (!isFinalRealmId(worldId)) return false;
      currentScreen = 'lobby';
      activeModal = 'explore';
      lockscreenFx.setActive(false);
      const cfg = FINAL_REALMS_BY_ID[worldId];
      const zDef = cfg.zones.find((z) => z.id === subId) ?? cfg.zones[0];
      activate3DScene(
        'final_realm',
        undefined,
        'harbour',
        'grand_carnival_entrance',
        'neon_downtown',
        'forest_entrance',
        'snowfall_arrival_village',
        'submarine_station',
        null,
        'grand_mansion_entrance',
        undefined,
        worldId,
        zDef.id
      );
      ui.enterPlayableFinalRealmDirect(worldId);
      if (activeFinalRealmScene) {
        activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      }
      syncPublicState();
      return true;
    },
    finalRealmMoveTo(x: number, z: number, rotY?: number) {
      activeFinalRealmScene?.teleportPlayer(x, z, rotY);
      if (activeFinalRealmScene) {
        activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
        ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      }
      syncPublicState();
    },
    finalRealmWalkTo(x: number, z: number): boolean {
      if (!activeFinalRealmScene) return false;
      const ok = activeFinalRealmScene.walkToPoint(x, z);
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
      return ok;
    },
    finalRealmInteract(id?: string): boolean {
      if (!activeFinalRealmScene) return false;
      const ok = id ? activeFinalRealmScene.interactWithId(id) : activeFinalRealmScene.triggerInteract();
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
      return ok;
    },
    finalRealmSetCameraMode(mode: 'follow' | 'aerial') {
      if (!activeFinalRealmScene) return;
      activeFinalRealmScene.setCameraMode(mode);
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
    },
    finalRealmResetAerialView() {
      if (!activeFinalRealmScene) return;
      activeFinalRealmScene.resetAerialView();
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
    },
    finalRealmFocusAerialDest(zoneId: string) {
      if (!activeFinalRealmScene) return;
      activeFinalRealmScene.focusAerialDestination(zoneId);
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
    },
    finalRealmWalkToDest(zoneId: string): boolean {
      if (!activeFinalRealmScene) return false;
      const ok = activeFinalRealmScene.walkToDestination(zoneId);
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
      return ok;
    },
    finalRealmToggleCompanion(): string {
      if (!activeFinalRealmScene) return 'off';
      const mode = activeFinalRealmScene.cycleCompanionMode();
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
      return mode;
    },
    finalRealmCompanionCommand(cmd: string): string {
      if (!activeFinalRealmScene) return 'off';
      const mode = activeFinalRealmScene.issueCompanionCommand(
        cmd as import('./worlds/aswins_surprise/campusTypes').CompanionCommand
      );
      activeFinalRealmScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      syncPublicState();
      return mode;
    },
    inspectAswinWithSishna(view = 'compare') {
      // Place Aswin directly beside Sishna in the active Lobby lighting for identical quality comparison
      const aswin = getSharedAswinAvatar();
      if (aswin.root.parent !== scene) {
        scene.add(aswin.root);
      }
      aswin.root.visible = true;
      avatar.setAutoShowcaseEnabled(false);
      avatar.setMode('idle');
      avatar.root.position.set(-0.46, 0, 0);
      avatar.root.rotation.set(0, 0.14, 0);
      aswin.setMode('idle');
      aswin.setExpression('smile');
      aswin.root.position.set(0.46, 0, 0);
      aswin.root.rotation.set(0, -0.14, 0);
      aswin.update(1 / 60);
      avatar.update(1 / 60);
      if (view === 'front') {
        aswin.root.position.set(0, 0, 0);
        aswin.root.rotation.set(0, 0, 0);
        avatar.root.visible = false;
        camera.position.set(0, 1.02, 2.75);
        controls.target.set(0, 0.96, 0);
      } else if (view === 'side') {
        aswin.root.position.set(0, 0, 0);
        aswin.root.rotation.set(0, Math.PI * 0.5, 0);
        avatar.root.visible = false;
        camera.position.set(0, 1.02, 2.75);
        controls.target.set(0, 0.96, 0);
      } else if (view === 'back') {
        aswin.root.position.set(0, 0, 0);
        aswin.root.rotation.set(0, Math.PI, 0);
        avatar.root.visible = false;
        camera.position.set(0, 1.02, 2.75);
        controls.target.set(0, 0.96, 0);
      } else if (view === 'face') {
        aswin.root.position.set(0, 0, 0);
        aswin.root.rotation.set(0, 0, 0);
        avatar.root.visible = false;
        camera.position.set(0, 1.60, 0.92);
        controls.target.set(0, 1.58, 0);
      } else {
        avatar.root.visible = true;
        camera.position.set(0, 1.12, 2.85);
        controls.target.set(0, 1.05, 0);
      }
      camera.lookAt(controls.target);
      controls.update();
      aswin.root.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(aswin.root);
      return JSON.stringify({
        loaded: aswin.isLoaded(),
        bones: aswin.getBoneNames().length,
        children: aswin.root.children.length,
        minY: Number(b.min.y.toFixed(3)),
        maxY: Number(b.max.y.toFixed(3)),
        pos: aswin.root.position.toArray(),
      });
    },
    inspectFamilyWithSishna(view = 'lineup') {
      // Visual quality benchmark comparison: Sishna, Swapna, Mohanan, Sahishna, Aswin side-by-side
      const aswin = getSharedAswinAvatar();
      const sahishna = getSharedSahishnaAvatar();
      const swapna = createSwapnaAvatar();
      const mohanan = createMohananAvatar();
      void swapna.load();
      void mohanan.load();
      for (const av of [aswin, sahishna, swapna, mohanan]) {
        if (av.root.parent !== scene) scene.add(av.root);
        av.root.visible = true;
        av.setMode('idle');
        av.setExpression('smile');
      }
      avatar.setAutoShowcaseEnabled(false);
      avatar.setMode('idle');
      avatar.root.visible = true;
      avatar.root.position.set(0.0, 0, 0);
      avatar.root.rotation.set(0, 0, 0);
      swapna.root.position.set(-0.76, 0, 0);
      swapna.root.rotation.set(0, 0.08, 0);
      mohanan.root.position.set(-1.52, 0, 0);
      mohanan.root.rotation.set(0, 0.14, 0);
      sahishna.root.position.set(0.74, 0, 0);
      sahishna.root.rotation.set(0, -0.08, 0);
      aswin.root.position.set(1.50, 0, 0);
      aswin.root.rotation.set(0, -0.14, 0);
      for (const av of [aswin, sahishna, swapna, mohanan]) av.update(1 / 60);
      avatar.update(1 / 60);

      if (view === 'swapna') {
        camera.position.set(-0.76, 1.32, 1.55);
        controls.target.set(-0.76, 1.15, 0);
      } else if (view === 'mohanan') {
        camera.position.set(-1.52, 1.42, 1.60);
        controls.target.set(-1.52, 1.25, 0);
      } else if (view === 'sahishna') {
        camera.position.set(0.74, 1.25, 1.50);
        controls.target.set(0.74, 1.08, 0);
      } else {
        camera.position.set(0, 1.25, 4.45);
        controls.target.set(0, 0.98, 0);
      }
      camera.lookAt(controls.target);
      controls.update();
      return JSON.stringify({
        sahishnaLoaded: sahishna.isLoaded(),
        aswinLoaded: aswin.isLoaded(),
      });
    },
    getCompanionPersistence() {
      return { ...getCompanions() };
    },
    openCompanionPhone() {
      ui.openCompanionPhone({ aswinLocked: active3DScene === 'college_campus' });
    },
    selectGlobalCompanion(id: GlobalCompanionId) {
      const c = getCompanions();
      const devTesting = currentRole === 'developer' && devBypassUnlocks;
      if (devTesting && id !== 'none') {
        if (id === 'aswin' || id === 'both') {
          c.aswinGlobalUnlocked = true;
          c.aswinGlobalDecision = 'yes';
        }
        if (id === 'sahishna' || id === 'both') {
          c.sahishnaUnlocked = true;
          c.sahishnaFirstMeetingDone = true;
        }
      }
      if (id !== 'none' && !isCompanionAllowedGlobally(c, id)) return false;
      c.activeGlobalCompanion = id;
      c.aswinActive = id === 'aswin' || id === 'both';
      c.sahishnaActive = id === 'sahishna' || id === 'both';
      if (c.sahishnaUnlocked) {
        c.sahishnaTraveling = c.sahishnaActive;
        c.sahishnaState = c.sahishnaActive ? 'COMPANION_SELECTED' : 'STAYING_IN_MANSION';
      }
      void saveState(SAVE_KEY, savedState);
      if (activeFinalRealmScene && active3DScene === 'final_realm') {
        activeFinalRealmScene.setActiveGlobalCompanion(id);
        ui.syncFinalRealmHUD(activeFinalRealmScene.getHUDState());
      }
      syncGlobalWorldExpansion(true);
      return true;
    },
    getExpansionDebugState() {
      return {
        worldKey: getActivePlayableWorldKey(),
        npcCount: worldNpcSystem.getCount(),
        vehicleCount: worldVehicleSystem.getVehicleCount(),
        drivingVehicle: worldVehicleSystem.getActiveVehicleName(),
        transportPhase: worldVehicleSystem.getPhase(),
        companionActiveId: globalDualCompanion.getActiveId(),
        companionMembers: globalDualCompanion.getActiveMembers(),
        companionPositions: globalDualCompanion.getPositions(),
        twoStepOpen: universalInteraction.isOpen(),
        twoStepTargetId: universalInteraction.getActiveTarget()?.id ?? null,
      };
    },
    openVehicleSelection(vehicleId?: string) {
      const compMembers = globalDualCompanion.getActiveMembers();
      worldVehicleSystem.setActiveCompanions(compMembers);
      return worldVehicleSystem.openVehicleSelection(vehicleId, (msg) => ui.showToast(msg));
    },
    openSetVehiclesPanel() {
      return worldVehicleSystem.openSetVehiclesPanel();
    },
    selectVehicleArrangement(arrangementId: string) {
      return worldVehicleSystem.selectDraftArrangement(arrangementId as any);
    },
    saveVehicleArrangement() {
      return worldVehicleSystem.saveSetVehiclesArrangement();
    },
    cancelVehicleArrangement() {
      return worldVehicleSystem.cancelSetVehiclesArrangement();
    },
    confirmVehicleJourney() {
      return worldVehicleSystem.confirmPlannedJourney();
    },
    departVehicleJourney() {
      return worldVehicleSystem.departNow();
    },
    exitVehicleJourney() {
      worldVehicleSystem.cancelOrExitJourney((memberId, exitPos, exitRotY, regroupAround) => {
        globalDualCompanion.disembarkCompanionTo(memberId, exitPos, exitRotY, regroupAround);
      });
    },
    callPersonalVehicle(vehicleId: string) {
      return worldVehicleSystem.callVehicleToPlayer(vehicleId);
    },
    returnPersonalVehicles() {
      worldVehicleSystem.returnAllVehiclesToParking();
    },
    setVehicleDriver(driverId: 'sishna' | 'aswin') {
      return worldVehicleSystem.setPrimaryVehicleDriver(driverId);
    },
    assignCompanionFollowMyVehicle(memberId: 'aswin' | 'sahishna', vehicleId?: string) {
      return worldVehicleSystem.assignCompanionFollowMyVehicle(memberId, vehicleId);
    },
    assignCompanionToMainVehicle(memberId: 'aswin' | 'sahishna') {
      return worldVehicleSystem.assignCompanionToMainVehicle(memberId);
    },
    selectTransitStation(stationId: string) {
      return worldVehicleSystem.selectTransitStation(stationId);
    },
    requestIntermediateStop() {
      return worldVehicleSystem.requestIntermediateStop();
    },
    setTrainViewMode(mode: 'interior' | 'exterior') {
      return worldVehicleSystem.setTrainViewMode(mode);
    },
    cycleTrainExteriorAngle() {
      return worldVehicleSystem.cycleTrainExteriorAngle();
    },
    toggleTrainSitStand() {
      return worldVehicleSystem.toggleTrainSitStand();
    },
    interactTrainObject() {
      return worldVehicleSystem.interactTrainObject();
    },
    getVehicleTransportState() {
      return worldVehicleSystem.getTransportDebugState();
    },
    getSmartCameraState() {
      return smartCamera.getDebugState() as unknown as Record<string, unknown>;
    },
    getVehicleCatalogAudit() {
      return getRegisteredVehicleCatalogSummary() as unknown as Record<string, unknown>;
    },
    enterCookingGame() {
      rapidTechEngineeringHub.exit();
      huggaMugCookingGame.enter(camera, () => {
        ui.showToast('☕ Returned to Hugga Mug Cafe!');
      }, awardCampusXp);
      syncMiniGameEntryButton(getActivePlayableWorldKey());
      return true;
    },
    enterEngineeringGames() {
      huggaMugCookingGame.exit();
      rapidTechEngineeringHub.enter(camera, () => {
        ui.showToast('🤖 Returned to Rapid Tech Project Centre!');
      }, awardCampusXp);
      syncMiniGameEntryButton(getActivePlayableWorldKey());
      return true;
    },
    selectEngineeringActivity(activityId: string) {
      if (!rapidTechEngineeringHub.isActive()) return false;
      rapidTechEngineeringHub.selectActivity(activityId as EngineeringActivityId);
      return true;
    },
    exitMiniGame() {
      huggaMugCookingGame.exit();
      rapidTechEngineeringHub.exit();
      syncMiniGameEntryButton(getActivePlayableWorldKey());
    },
    getMiniGameState() {
      return {
        cooking: huggaMugCookingGame.getDebugState(),
        engineering: rapidTechEngineeringHub.getDebugState(),
      };
    },
    mansionTalkFamily(memberId: 'swapna' | 'mohanan' | 'sahishna') {
      if (!mansionScene) return false;
      const ok = mansionScene.talkToFamilyMember(memberId);
      ui.syncMansionHUD(mansionScene.getHUDState());
      return ok;
    },
    mansionSelectFamilyTopic(topicIndex: number) {
      if (!mansionScene) return;
      mansionScene.selectFamilyTopic(topicIndex);
      ui.syncMansionHUD(mansionScene.getHUDState());
    },
    mansionCloseFamilyDialogue() {
      if (!mansionScene) return;
      mansionScene.closeFamilyDialogue();
      ui.syncMansionHUD(mansionScene.getHUDState());
    },
    answerExitChoice(choice: 'yes' | 'no') {
      return ui.answerActiveExitChoice(choice);
    },
    finalRealmExitToMap() {
      ui.exitPlayableFinalRealmToMap();
      syncPublicState();
    },
    getFinalRealmState() {
      return activeFinalRealmScene ? activeFinalRealmScene.getHUDState() : null;
    },
    setBirthdayDateOverride(enabled: boolean) {
      birthdayDateOverride = enabled;
      return birthdayDateOverride;
    },
    enterBirthdayIsland() {
      const status = getBirthdayAccessStatus();
      if (!status.unlocked) birthdayDateOverride = true;
      activate3DScene('birthday_island');
      ui.enterPlayableBirthdayIsland();
      syncPublicState();
      return true;
    },
    getBirthdayIslandState() {
      return birthdayIslandScene ? birthdayIslandScene.getHUDState() : null;
    },
    birthdayStartCeremony() {
      birthdayIslandScene?.startBirthdayCeremony();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    birthdayConfirmWishAndBlow() {
      birthdayIslandScene?.confirmWishAndBlowCandles();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    birthdayCutCake() {
      birthdayIslandScene?.cutBirthdayCake();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    birthdayGiveCakeTo(recipientId: 'swapna' | 'mohanan' | 'sahishna' | 'aswin') {
      const ok = birthdayIslandScene?.giveCakeToSpecial(recipientId) ?? false;
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
      return ok;
    },
    birthdayReceiveCakeFrom(recipientId: 'swapna' | 'mohanan' | 'sahishna' | 'aswin') {
      const ok = birthdayIslandScene?.receiveCakeFromSpecial(recipientId) ?? false;
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
      return ok;
    },
    birthdayServeAllGuests() {
      birthdayIslandScene?.serveCakeToAllGuests();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    birthdayTriggerFireworks() {
      birthdayIslandScene?.triggerFireworkSalvo();
      if (birthdayIslandScene) ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
    },
    birthdayWalkToPoint(x: number, z: number) {
      if (!birthdayIslandScene) return false;
      const ok = birthdayIslandScene.walkToPoint(x, z);
      birthdayIslandScene.update(1 / 60, elapsed, avatar, camera);
      ui.syncBirthdayIslandHUD(birthdayIslandScene.getHUDState());
      syncPublicState();
      return ok;
    },
    getBirthdayCompanionPositions() {
      return birthdayIslandScene ? birthdayIslandScene.getCompanionPositions() : null;
    },
    openCompanionAnimationsHub(mode?: string) {
      if (!companionAnimationsUI || !getActivePlayableWorldKey()) return false;
      companionAnimationsUI.openPanel(mode as ParticipantModeId | undefined);
      return true;
    },
    closeCompanionAnimationsHub() {
      companionAnimationsUI?.closePanel();
    },
    playCompanionAnimation(animationId: string) {
      const wk = getActivePlayableWorldKey();
      const raw = globalDualCompanion.getActiveMembers();
      const savedComp = savedState.companions ?? DEFAULT_COMPANION_PERSISTENCE;
      const activeSaved = getActiveCompanions(savedComp);
      const availability = {
        aswin:
          active3DScene === 'college_campus' || active3DScene === 'birthday_island'
            ? true
            : active3DScene === 'final_realm'
              ? activeSaved.aswin || raw.aswin
              : raw.aswin,
        sahishna:
          active3DScene === 'birthday_island' || active3DScene === 'sishnas_mansion'
            ? true
            : active3DScene === 'final_realm'
              ? activeSaved.sahishna || raw.sahishna
              : raw.sahishna,
      };
      const sampler = (x: number, z: number) => sampleWorldGroundY(wk, x, z, avatar.root.position.y);
      if (walkTogether.isActive()) walkTogether.stop(avatar, false);
      return companionAnimations.startAnimation(animationId, {
        worldKey: wk,
        avatar,
        camera,
        availability,
        sampleY: sampler,
        onSyncSishnaTransform: (pos, rotY) => {
          if (active3DScene === 'harbour' && harbourScene) harbourScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'carnival' && carnivalScene) carnivalScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'neon_city' && neonCityScene) neonCityScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'mystery_forest' && mysteryForestScene) mysteryForestScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'ice_land' && iceLandScene) iceLandScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'underwater_world' && underwaterWorldScene) underwaterWorldScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'galaxy_zone' && galaxyZoneScene) galaxyZoneScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'sishnas_mansion' && mansionScene) mansionScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'college_campus' && activeCampusScene) activeCampusScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'final_realm' && activeFinalRealmScene) activeFinalRealmScene.teleportPlayer(pos.x, pos.z, rotY);
          else if (active3DScene === 'birthday_island' && birthdayIslandScene) birthdayIslandScene.teleportPlayer(pos.x, pos.z, rotY);
        },
        onSetExternalCompanionControl: setAllCompanionExternalControl,
        onFeedback: (msg) => ui.showToast(msg),
      });
    },
    stopCompanionAnimation() {
      companionAnimations.stopAnimation((msg) => ui.showToast(msg));
    },
    getCompanionAnimationState() {
      const aswin = getSharedAswinAvatar();
      const sahishna = getSharedSahishnaAvatar();
      const aswinWorld = new THREE.Vector3();
      const sahishnaWorld = new THREE.Vector3();
      aswin.root.getWorldPosition(aswinWorld);
      sahishna.root.getWorldPosition(sahishnaWorld);
      return {
        ...companionAnimations.getState(),
        panelOpen: companionAnimationsUI?.isPanelOpen() ?? false,
        buttonVisible: Boolean(document.getElementById('btn-companion-animations-hud')),
        aswinVisible: aswin.root.visible,
        aswinWorldPos: { x: Number(aswinWorld.x.toFixed(2)), y: Number(aswinWorld.y.toFixed(2)), z: Number(aswinWorld.z.toFixed(2)) },
        aswinMode: aswin.getMode(),
        sahishnaVisible: sahishna.root.visible,
        sahishnaWorldPos: { x: Number(sahishnaWorld.x.toFixed(2)), y: Number(sahishnaWorld.y.toFixed(2)), z: Number(sahishnaWorld.z.toFixed(2)) },
        sahishnaMode: sahishna.getMode(),
      };
    },
    setImmersiveHudHidden(hidden: boolean) {
      immersiveHud.setHidden(hidden);
      return immersiveHud.isHidden();
    },
    isImmersiveHudHidden() {
      return immersiveHud.isHidden();
    },
    openUniversalWardrobe(tab?: WardrobeCharacterTab) {
      const wk = getActivePlayableWorldKey();
      if (companionAnimations.isPlaying()) companionAnimations.stopAnimation();
      if (walkTogether.isActive()) walkTogether.stop(avatar, false);
      return universalWardrobe.openInWorld(avatar, camera, wk, tab ?? 'sishna');
    },
    closeUniversalWardrobe() {
      universalWardrobe.close();
    },
    setAswinOutfit(outfitId: string, accessories?: string[]) {
      const cur = savedState.aswinWardrobe ?? { ...DEFAULT_ASWIN_WARDROBE, accessories: [] };
      savedState.aswinWardrobe = {
        outfitId,
        accessories: accessories ? [...accessories] : [...cur.accessories],
      };
      getSharedAswinAvatar().applyWardrobe(savedState.aswinWardrobe);
      void saveState(SAVE_KEY, savedState);
      return true;
    },
    setSahishnaOutfit(outfitId: string, accessories?: string[]) {
      const cur = savedState.sahishnaWardrobe ?? { ...DEFAULT_SAHISHNA_WARDROBE, accessories: [] };
      savedState.sahishnaWardrobe = {
        outfitId,
        accessories: accessories ? [...accessories] : [...cur.accessories],
      };
      getSharedSahishnaAvatar().applySahishnaWardrobe(savedState.sahishnaWardrobe);
      void saveState(SAVE_KEY, savedState);
      return true;
    },
    getUniversalWardrobeState() {
      return {
        open: universalWardrobe.isOpen(),
        activeTab: universalWardrobe.getActiveTab(),
        activeWorldKey: getActivePlayableWorldKey(),
        active3DScene,
        sishnaWardrobe: savedState.wardrobe,
        aswinWardrobe: savedState.aswinWardrobe ?? DEFAULT_ASWIN_WARDROBE,
        sahishnaWardrobe: savedState.sahishnaWardrobe ?? DEFAULT_SAHISHNA_WARDROBE,
        buttonVisible: Boolean(document.getElementById('btn-universal-wardrobe-hud')),
      };
    },
    openWalkTogetherPanel() {
      if (!getActivePlayableWorldKey()) return false;
      walkTogether.openPanel();
      return true;
    },
    startWalkTogether(mode: 'sishna_sahishna' | 'sishna_aswin' | 'triple') {
      const wk = getActivePlayableWorldKey();
      const raw = globalDualCompanion.getActiveMembers();
      const savedComp = savedState.companions ?? DEFAULT_COMPANION_PERSISTENCE;
      const activeSaved = getActiveCompanions(savedComp);
      const availability = {
        aswin:
          active3DScene === 'college_campus' || active3DScene === 'birthday_island'
            ? true
            : active3DScene === 'final_realm'
              ? activeSaved.aswin || raw.aswin
              : raw.aswin,
        sahishna:
          active3DScene === 'birthday_island' || active3DScene === 'sishnas_mansion'
            ? true
            : active3DScene === 'final_realm'
              ? activeSaved.sahishna || raw.sahishna
              : raw.sahishna,
      };
      const sampler = (x: number, z: number) => sampleWorldGroundY(wk, x, z, avatar.root.position.y);
      if (companionAnimations.isPlaying()) companionAnimations.stopAnimation();
      return walkTogether.start(mode, avatar, availability, sampler);
    },
    stopWalkTogether() {
      walkTogether.stop(avatar, true);
    },
    getWalkTogetherState() {
      return {
        ...walkTogether.getState(),
        panelOpen: walkTogether.isPanelOpen(),
        buttonVisible: Boolean(document.getElementById('btn-walk-together-hud')),
      };
    },
    getOrientationFullscreenState() {
      return { ...orientationFullscreen.getState() };
    },
    openBirthdayLetter() {
      birthdayLetter.openLetter(false);
    },
    closeBirthdayLetter() {
      birthdayLetter.closeLetter();
    },
    resetBirthdayLetterForDev() {
      if (currentRole !== 'developer') return false;
      savedState.birthdayLetterShown = false;
      void saveState(SAVE_KEY, savedState);
      birthdayLetter.resetFirstDisplayForDev();
      return true;
    },
    getBirthdayLetterState() {
      return {
        open: birthdayLetter.isOpen(),
        armed: birthdayLetter.isArmed(),
        shownPersisted: Boolean(savedState.birthdayLetterShown),
        buttonVisible: Boolean(document.getElementById('btn-birthday-letter-hud')),
      };
    },
    getVehiclePreviewState() {
      return worldVehicleSystem.getPreviewStudioState();
    },
    openFullWorldMap() {
      if (!worldMapNavUI || !getActivePlayableWorldKey()) return false;
      worldMapNavUI.openFullMap();
      return true;
    },
    closeFullWorldMap() {
      worldMapNavUI?.closeFullMap();
    },
    tagMapDestination(x: number, z: number, name?: string) {
      const wk = getActivePlayableWorldKey();
      if (!wk) return { ok: false, reason: 'Not in a playable world.' };
      const activeVeh = worldVehicleSystem.getActiveVehicleInfo();
      const mode = autoNavController.getTravelMode(worldVehicleSystem.isDriving(), activeVeh);
      const gDest =
        active3DScene === 'galaxy_zone' && galaxyZoneScene
          ? galaxyZoneScene.getHUDState().activeDestinationId
          : null;
      const px = activeVeh ? activeVeh.x : avatar.root.position.x;
      const pz = activeVeh ? activeVeh.z : avatar.root.position.z;
      const res = autoNavController.tagDestination(wk, x, z, px, pz, mode, gDest, name);
      return { ok: res.ok, reason: res.reason ?? null, targetName: res.route?.targetName ?? null, distanceM: res.route?.totalDistanceM ?? 0 };
    },
    tagGalaxyPlanetDestination(destId: string, name?: string) {
      const gDest = galaxyZoneScene ? galaxyZoneScene.getHUDState().activeDestinationId : null;
      return autoNavController.tagGalaxyInterplanetaryDestination(
        gDest,
        destId as GalaxyDestinationId,
        name ?? destId,
        avatar.root.position.x,
        avatar.root.position.z
      );
    },
    clearMapDestination() {
      worldVehicleSystem.setAutoPilotInput(null);
      autoNavController.clearDestination();
    },
    toggleAutoMode() {
      return autoNavController.toggleAutoMode((msg) => ui.showToast(msg));
    },
    getNavigationState() {
      return {
        worldKey: getActivePlayableWorldKey(),
        fullMapOpen: worldMapNavUI?.isFullMapOpen() ?? false,
        ...autoNavController.getDebugState(),
      };
    },
  };

  const syncPublicState = () => {
    const sh = avatar.getShowcaseTransform();
    gameHandle.state.screen = 'playing';
    gameHandle.state.sishnaScreen = currentScreen;
    gameHandle.state.role = currentRole;
    gameHandle.state.activeModal = activeModal;
    gameHandle.state.devBypassUnlocks = currentRole === 'developer' && devBypassUnlocks;
    gameHandle.state.animationMode = avatar.getMode();
    gameHandle.state.expression = avatar.getExpression();
    gameHandle.state.score = savedState.profile.xp;
    gameHandle.state.lives = savedState.profile.level;
    gameHandle.state.player = {
      x: Number(avatar.root.position.x.toFixed(3)),
      y: Number(avatar.root.position.y.toFixed(3)),
      z: Number((avatar.root.position.z + sh.z).toFixed(3)),
      rotY: Number((avatar.root.rotation.y + sh.rotY).toFixed(3)),
    };
    gameHandle.state.fps = fps;
    gameHandle.state.drawCalls = renderer.info.render.calls;
    gameHandle.state.triangles = renderer.info.render.triangles;
  };

  window.game = gameHandle;

  // Reveal game!
  setProgress(100, 'Ready');
  loadingOverlay.dataset.gate = 'ready';
  loadingOverlay.classList.add('fade-out');

  // Background tab optimisation: pause simulation & rendering when tab is hidden
  let tabHidden = document.hidden;
  document.addEventListener('visibilitychange', () => {
    tabHidden = document.hidden;
  });

  // Main render loop using THREE.Timer
  const timer = new THREE.Timer();
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    if (tabHidden) return;
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);

    if (!paused) {
      stepSim(dt);
    }

    if (currentScreen !== 'login') {
      composer.render();
    }

    fpsFrames += 1;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      fps = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
    }
    syncPublicState();
  };
  requestAnimationFrame(animate);
}

bootstrap().catch((err) => {
  console.error('Sishna-World bootstrap failed:', err);
  const st = document.getElementById('loading-status');
  if (st) st.textContent = `Startup error: ${String(err)}`;
});
