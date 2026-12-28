import * as THREE from 'three';
import { universalInteraction } from '../../interactionSystem';
import type { SishnaAvatar } from '../../sishnaAvatar';
import { buildOpenWorldExpansion } from '../openWorldExpansion';
import {
  createPassengerTransportBoat,
  createSmallHarbourBoat,
  type MooredBoatHandle,
} from './harbourBoats';
import {
  buildHarbourDocksAndPlaza,
  DOCK_Y,
  DOCK_Z_OFFSET,
  PLAZA_Y,
} from './harbourDocks';
import {
  createHarbourMaterialPalette,
  tagHarbourInteractable,
} from './harbourMaterials';
import {
  createDestinationMarker,
  HarbourNavGrid,
  type NavWaypoint,
} from './harbourNav';
import {
  buildOutdoorHarbourEnvironment,
  getOutdoorZoneName,
  sampleOutdoorWalkableY,
} from './harbourOutdoor';
import {
  buildHarbourTerminal,
  TERMINAL_FLOOR_Y,
  TERMINAL_Z_OFFSET,
} from './harbourTerminal';
import {
  CRYSTAL_BEACH_SPAWN,
} from './crystalBeach';
import {
  PALM_TREE_RESORT_SPAWN,
} from './palmTreeResort';
import {
  WATERFALL_VALLEY_SPAWN,
} from './waterfallValley';
import {
  TROPICAL_FOREST_SPAWN,
} from './tropicalForest';
import {
  HORSE_RIDING_TRAIL_SPAWN,
  isOnHorseTrailBridge,
} from './horseRidingTrail';
import {
  ISLAND_VIEWPOINT_SPAWN,
  IV_MAIN_CENTER_X,
  IV_MAIN_CENTER_Z,
  sampleIslandViewpointSurface,
} from './islandViewpoint';
import {
  BEACHSIDE_RESTAURANT_SPAWN,
  BR_CENTER_X,
  BR_CENTER_Z,
  sampleBeachsideRestaurantSurface,
} from './beachsideRestaurant';
import {
  HIDDEN_LAGOON_SPAWN,
  HL_CENTER_X,
  HL_CENTER_Z,
  sampleHiddenLagoonSurface,
} from './hiddenLagoon';
import {
  SUNSET_PIER_SPAWN,
  SP_CENTER_X,
  SP_CENTER_Z,
  sampleSunsetPierSurface,
} from './sunsetPier';
import type { InteractiveHorseHandle } from './horseModels';
import type {
  AerialDestinationMarker,
  HarbourBoxCollider,
  HarbourCircleCollider,
  HarbourDoorController,
  HarbourHUDState,
  HarbourInteractable,
  HarbourModalKind,
  HarbourTextures,
  HorseCareAction,
  HorseGait,
  ParadiseSpawnLocation,
  RestaurantDishId,
} from './harbourTypes';

export interface HorseAudioHooks {
  onHoofbeat?: (isWood: boolean, intensity: number) => void;
  onHorseSound?: (kind: 'neigh' | 'snort' | 'brush' | 'feed') => void;
  onFootstep?: (surface: 'stone' | 'wood' | 'grass' | 'sand') => void;
}

export interface IslandArrivalHarbourHandle {
  group: THREE.Group;
  onEnter(
    avatar: SishnaAvatar,
    camera: THREE.PerspectiveCamera,
    spawnLocation?: ParadiseSpawnLocation
  ): void;
  onExit(): void;
  update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera): void;
  getHUDState(): HarbourHUDState;
  triggerInteract(): boolean;
  setActiveModal(modal: HarbourModalKind): void;
  issueTicket(destination: string): void;
  setMoveInput(x: number, z: number, run?: boolean): void;
  adjustCameraOrbit(dx: number, dy: number): void;
  adjustCameraZoom(delta: number): void;
  setCameraMode(mode: 'follow' | 'aerial'): void;
  toggleCameraMode(): 'follow' | 'aerial';
  resetAerialView(): void;
  focusAerialDestination(destId: ParadiseSpawnLocation): void;
  walkToDestination(destId: ParadiseSpawnLocation): boolean;
  handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean;
  walkToPoint(x: number, z: number): boolean;
  walkToInteractable(id: string): boolean;
  teleportPlayer(x: number, z: number, rotY?: number): void;
  interactWithId(id: string): boolean;
  performHorseAction(action: HorseCareAction, horseId?: string): boolean;
  setHorseGait(gait: HorseGait): void;
  dismountHorse(): boolean;
  /** True while Sishna is mounted on (or transitioning onto) a harbour horse. */
  isRidingHorse(): boolean;
  exitBinoculars(): boolean;
  orderRestaurantDish(dishId: RestaurantDishId): boolean;
  setHorseAudioHooks(hooks: HorseAudioHooks): void;
  setSunsetAtmosphere(blend: number): void;
  dispose(): void;
}

/**
 * Unified walkable-elevation query across the COMPLETE Island Arrival Harbour:
 * Main Terminal interior, front & rear stone steps, Central Armillary Plaza,
 * Star-Shaped Wooden Piers & Thatched Gazebos, East-West Arched Lagoon Bridge,
 * Right-Side Timber Pier, all 13 curved stone pathways, and sandy beaches.
 */
export function sampleWalkableY(x: number, z: number): number | null {
  const tz = z - TERMINAL_Z_OFFSET;
  const dz = z - DOCK_Z_OFFSET;

  // 1. Main Arrival Terminal Interior Floor (X: -14.4 .. +14.4, local Z: -17.3 .. -7.3)
  if (Math.abs(x) <= 14.4 && tz >= -17.3 && tz <= -7.3) {
    return TERMINAL_FLOOR_Y;
  }

  // 2. Front Entrance Broad Steps (Plaza Y=1.15 -> Terminal Y=1.45)
  if (Math.abs(x) <= 4.7 && tz > -7.3 && tz <= -6.1) {
    const t = THREE.MathUtils.clamp((tz - -7.3) / 1.2, 0, 1);
    return THREE.MathUtils.lerp(TERMINAL_FLOOR_Y, PLAZA_Y, t);
  }

  // 3. Rear North Steps (Terminal Y=1.45 -> South Lagoon Promenade Arc Y=1.36)
  if (Math.abs(x) <= 3.1 && tz >= -18.3 && tz < -17.3) {
    const t = THREE.MathUtils.clamp((-17.3 - tz) / 1.0, 0, 1);
    return THREE.MathUtils.lerp(TERMINAL_FLOOR_Y, 1.36, t);
  }

  // 4. Stone-Paved Central Harbour Promenade Plaza (X: -23.8 .. +23.8, local Z: -8.0 .. +8.45)
  if (Math.abs(x) <= 23.8 && dz >= -8.0 && dz <= 8.45) {
    return PLAZA_Y;
  }

  // 5. Waterfront Timber Promenade Apron (X: -21.8 .. +21.8, local Z: 8.2 .. 11.5)
  if (Math.abs(x) <= 21.8 && dz >= 8.2 && dz <= 11.5) {
    return DOCK_Y;
  }

  // 6. Twin Central Boarding Piers (X = -5.5 and +5.5, local Z: 10.7 .. 25.8)
  if ((Math.abs(x + 5.5) <= 1.55 || Math.abs(x - 5.5) <= 1.55) && dz >= 10.7 && dz <= 25.8) {
    return DOCK_Y;
  }

  // 7. Seaward Boarding Tip Platforms (X = -5.5 and +5.5, local Z: 24.3 .. 26.9)
  if ((Math.abs(x + 5.5) <= 2.25 || Math.abs(x - 5.5) <= 2.25) && dz >= 24.3 && dz <= 26.9) {
    return DOCK_Y;
  }

  // 8. Symmetrical Pier Cross-Arms (|X| in [6.8, 9.85], local Z: 17.05 .. 19.35)
  if (Math.abs(x) >= 6.8 && Math.abs(x) <= 9.85 && dz >= 17.05 && dz <= 19.35) {
    return DOCK_Y;
  }

  // 9. West & East Thatched Dockside Gazebos (X = ±15.5, local Z: 10.7 .. 16.9)
  if ((Math.abs(x + 15.5) <= 3.25 || Math.abs(x - 15.5) <= 3.25) && dz >= 10.7 && dz <= 16.9) {
    return DOCK_Y;
  }

  // 10. Outer Finger Piers past the Gazebos (|X| in [18.4, 24.5], local Z: 12.5 .. 15.1)
  if (Math.abs(x) >= 18.4 && Math.abs(x) <= 24.5 && dz >= 12.5 && dz <= 15.1) {
    return DOCK_Y;
  }

  // 11. East Beach Dock Shelter & Connecting Walkway
  if (x >= 21.6 && x <= 27.4 && dz >= 8.5 && dz <= 10.7) {
    return DOCK_Y;
  }
  if (x >= 24.7 && x <= 32.1 && dz >= 4.9 && dz <= 11.5) {
    return DOCK_Y;
  }

  // 12. Outdoor Foundation: Arched Lagoon Bridge, Right Timber Pier, 13 Curved Stone Paths & Beaches
  return sampleOutdoorWalkableY(x, z);
}

function getHarbourZoneName(x: number, z: number): string {
  const tz = z - TERMINAL_Z_OFFSET;
  const dz = z - DOCK_Z_OFFSET;

  if (Math.abs(x) <= 14.6 && tz >= -17.4 && tz <= -7.2) {
    if (x < -7.4) return 'Passenger Waiting Lounge';
    if (x > 7.4) return 'Harbour Master Office';
    return 'Main Arrival Terminal';
  }
  if (Math.abs(x) <= 34.0 && dz >= 11.4) {
    if (Math.abs(x + 5.5) <= 2.8) return 'Pier A · Paradise Express';
    if (Math.abs(x - 5.5) <= 2.8) return 'Pier B · Island Voyager';
    if (x < -11.5) return 'West Dockside Gazebo & Pier';
    if (x > 11.5) return 'East Dockside Gazebo & Pier';
    return 'Waterfront Timber Promenade';
  }
  if (x >= 24.5 && x <= 32.5 && dz >= 4.5 && dz <= 11.8) {
    return 'East Beach Dock Shelter';
  }
  if (Math.abs(x) <= 23.8 && dz >= -8.0 && dz <= 11.4) {
    if (Math.hypot(x, dz - 1.4) <= 7.8) return 'Central Armillary Plaza';
    if (x < -15.5 && tz <= -6.8) return 'Island Refreshments Pavilion';
    if (x > 15.5 && tz <= -6.8) return 'Harbour Concierge Pavilion';
    return 'Harbour Promenade Plaza';
  }
  return getOutdoorZoneName(x, z);
}

/**
 * Grounded soft radial contact shadow decal beneath Sishna.
 */
function createAvatarContactShadow(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(0.95, 0.95);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    uniforms: { uOpacity: { value: 0.42 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float alpha = (1.0 - smoothstep(0.15, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.05, 0.04, 0.06, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Builds the COMPLETE, high-quality 3D Island Arrival Harbour combining:
 * 1. Expanded outdoor foundation (13 curved stone pathways, central turquoise lagoon,
 *    traversable East-West arched wooden bridge, right-side waterfall & timber pier,
 *    granite headlands, sea-stack island, and lush PBR palms & hibiscus/bougainvillea).
 * 2. Grand thatched-roof Main Arrival Terminal with openable doors, reception/ticket counter,
 *    sittable Passenger Waiting Lounge, Harbour Master Office, and flanking Service Pavilions.
 * 3. Radial stone-tiled Central Plaza with Bronze & Gold Armillary Sphere sculpture & furniture.
 * 4. Star/cross-shaped weathered wooden piers, thatched dock shelters, and 3 interactive moored boats.
 */
export function buildIslandArrivalHarbourScene(
  textures: HarbourTextures
): IslandArrivalHarbourHandle {
  const group = new THREE.Group();
  group.name = 'Playable_IslandArrivalHarbour';

  const mats = createHarbourMaterialPalette(textures);

  // 1. Outdoor Coastal Foundation, Lagoon, Arched Bridge, Curved Paths, Waterfall & PBR Foliage
  const outdoor = buildOutdoorHarbourEnvironment(mats);
  group.add(outdoor.group);

  // 2. Main Arrival Terminal, Accessible Interior & Left/Right Service Pavilions
  const terminal = buildHarbourTerminal(mats);
  group.add(terminal.group);

  // 3. Central Radial Stone Plaza, Bronze/Gold Armillary Globe & Star-Shaped Wooden Piers
  const docks = buildHarbourDocksAndPlaza(mats);
  group.add(docks.group);

  // 4. Three Moored Interactive Boats (2 large "PARADISE ISLAND" passenger ferries + 1 utility boat)
  const boatsGroup = new THREE.Group();
  boatsGroup.name = 'HarbourMooredBoats';

  const boatExpress = createPassengerTransportBoat('boat_express', 'Paradise Express', mats, 0);
  boatExpress.group.position.set(0, 0, 19.2 + DOCK_Z_OFFSET);
  boatExpress.group.rotation.y = 0;
  tagHarbourInteractable(boatExpress.group, 'boat_express');
  boatsGroup.add(boatExpress.group);

  const boatVoyager = createPassengerTransportBoat('boat_voyager', 'Island Voyager', mats, 2.1);
  boatVoyager.group.position.set(12.1, 0, 21.0 + DOCK_Z_OFFSET);
  boatVoyager.group.rotation.y = 0.04;
  tagHarbourInteractable(boatVoyager.group, 'boat_voyager');
  boatsGroup.add(boatVoyager.group);

  const boatRunabout = createSmallHarbourBoat('boat_runabout', 'Coral Runabout', mats, 4.2);
  boatRunabout.group.position.set(-15.5, 0, 20.4 + DOCK_Z_OFFSET);
  boatRunabout.group.rotation.y = -0.22;
  tagHarbourInteractable(boatRunabout.group, 'boat_runabout');
  boatsGroup.add(boatRunabout.group);

  const boats: MooredBoatHandle[] = [
    boatExpress,
    boatVoyager,
    boatRunabout,
    ...outdoor.sunsetPierBoats,
  ];
  group.add(boatsGroup);

  // Combine all colliders & interactables into unified harbour lists
  const boxColliders: HarbourBoxCollider[] = [
    ...outdoor.boxColliders,
    ...terminal.colliders,
    ...docks.boxColliders,
  ];
  const circleColliders: HarbourCircleCollider[] = [
    ...outdoor.circleColliders,
    ...docks.circleColliders,
  ];
  const interactables: HarbourInteractable[] = [
    ...outdoor.interactables,
    ...terminal.interactables,
    ...docks.interactables,
    {
      id: 'boat_express',
      kind: 'boat_board',
      label: 'Paradise Express Ferry',
      actionVerb: 'Board Paradise Express',
      position: new THREE.Vector3(-4.2, DOCK_Y, 14.8 + DOCK_Z_OFFSET),
      radius: 2.8,
      exitPosition: new THREE.Vector3(-4.8, DOCK_Y, 14.8 + DOCK_Z_OFFSET),
      boatId: 'boat_express',
    },
    {
      id: 'boat_voyager',
      kind: 'boat_board',
      label: 'Island Voyager Ferry',
      actionVerb: 'Board Island Voyager',
      position: new THREE.Vector3(9.2, DOCK_Y, 18.2 + DOCK_Z_OFFSET),
      radius: 2.8,
      exitPosition: new THREE.Vector3(8.8, DOCK_Y, 18.2 + DOCK_Z_OFFSET),
      boatId: 'boat_voyager',
    },
    {
      id: 'boat_runabout',
      kind: 'boat_board',
      label: 'Coral Runabout',
      actionVerb: 'Board Coral Runabout',
      position: new THREE.Vector3(-15.5, DOCK_Y, 16.4 + DOCK_Z_OFFSET),
      radius: 2.8,
      exitPosition: new THREE.Vector3(-15.5, DOCK_Y, 15.8 + DOCK_Z_OFFSET),
      boatId: 'boat_runabout',
    },
  ];

  const {
    oceanMesh,
    waterfallMat,
    poolWaterMat,
    valleyWaterfallMat,
    valleyWaterMat,
    lagoonWaterMat,
    lagoonWaterfallMat,
    riverWaterMat,
    mistClouds,
    horses,
    restaurantCeilingFans,
    serveDishAtTable,
    updateCoastline,
  } = outdoor;
  const doors: HarbourDoorController[] = [...terminal.doors, ...outdoor.doors];
  const ceilingFans: THREE.Object3D[] = [...terminal.ceilingFans, ...restaurantCeilingFans];
  const { armillarySphere } = docks;

  // =========================================================================
  // UNIFIED A* NAVIGATION GRID, RAYCAST TARGETS & DESTINATION MARKER
  // =========================================================================
  const PLAYER_RADIUS = 0.36;
  const navGrid = new HarbourNavGrid({
    minX: -138,
    maxX: 172,
    minZ: -168,
    maxZ: 54,
    cellSize: 0.65,
    agentRadius: PLAYER_RADIUS,
    sampleWalkableY,
    boxColliders,
    circleColliders,
  });

  // Collect raycast targets once for fast tap picking
  const walkTargets: THREE.Object3D[] = [];
  const interactTargets: THREE.Object3D[] = [];
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      if (obj.userData.harbourInteractId) interactTargets.push(obj);
      if (obj.userData.harbourWalkable) walkTargets.push(obj);
    }
  });

  const destMarker = createDestinationMarker();
  group.add(destMarker.group);

  const contactShadow = createAvatarContactShadow();
  group.add(contactShadow);

  const tapRaycaster = new THREE.Raycaster();
  const tapNdc = new THREE.Vector2();

  // =========================================================================
  // 10 PARADISE ISLAND AERIAL DESTINATION ANCHORS
  // =========================================================================
  const AERIAL_DESTINATIONS: {
    id: ParadiseSpawnLocation;
    index: number;
    label: string;
    x: number;
    y: number;
    z: number;
    walkX: number;
    walkZ: number;
    focusDist: number;
  }[] = [
    { id: 'harbour', index: 1, label: 'Island Arrival Harbour', x: 0.0, y: 5.5, z: 2.0, walkX: -2.4, walkZ: 7.4, focusDist: 66 },
    { id: 'crystal_beach', index: 2, label: 'Crystal Beach', x: -82.0, y: 4.5, z: -31.5, walkX: CRYSTAL_BEACH_SPAWN.x, walkZ: CRYSTAL_BEACH_SPAWN.z, focusDist: 78 },
    { id: 'palm_tree_resort', index: 3, label: 'Palm Tree Resort', x: 0.0, y: 5.5, z: -64.5, walkX: PALM_TREE_RESORT_SPAWN.x, walkZ: PALM_TREE_RESORT_SPAWN.z, focusDist: 78 },
    { id: 'waterfall_valley', index: 4, label: 'Waterfall Valley', x: 0.0, y: 11.5, z: -124.0, walkX: WATERFALL_VALLEY_SPAWN.x, walkZ: WATERFALL_VALLEY_SPAWN.z, focusDist: 82 },
    { id: 'tropical_forest', index: 5, label: 'Tropical Forest', x: 56.0, y: 9.0, z: -116.0, walkX: TROPICAL_FOREST_SPAWN.x, walkZ: TROPICAL_FOREST_SPAWN.z, focusDist: 78 },
    { id: 'horse_riding_trail', index: 6, label: 'Horse Riding Trail', x: 122.0, y: 7.5, z: -86.0, walkX: HORSE_RIDING_TRAIL_SPAWN.x, walkZ: HORSE_RIDING_TRAIL_SPAWN.z, focusDist: 76 },
    { id: 'island_viewpoint', index: 7, label: 'Island Viewpoint', x: IV_MAIN_CENTER_X, y: 17.0, z: IV_MAIN_CENTER_Z, walkX: ISLAND_VIEWPOINT_SPAWN.x, walkZ: ISLAND_VIEWPOINT_SPAWN.z, focusDist: 72 },
    { id: 'beachside_restaurant', index: 8, label: 'Beachside Restaurant', x: BR_CENTER_X, y: 6.5, z: BR_CENTER_Z, walkX: BEACHSIDE_RESTAURANT_SPAWN.x, walkZ: BEACHSIDE_RESTAURANT_SPAWN.z, focusDist: 62 },
    { id: 'hidden_lagoon', index: 9, label: 'Hidden Lagoon', x: HL_CENTER_X, y: 5.5, z: HL_CENTER_Z, walkX: HIDDEN_LAGOON_SPAWN.x, walkZ: HIDDEN_LAGOON_SPAWN.z, focusDist: 64 },
    { id: 'sunset_pier', index: 10, label: 'Sunset Pier', x: SP_CENTER_X, y: 5.0, z: SP_CENTER_Z, walkX: SUNSET_PIER_SPAWN.x, walkZ: SUNSET_PIER_SPAWN.z, focusDist: 64 },
  ];

  // Streamed Outer Tropical Atolls, Lighthouse Isle, Ancient Ruins & Open-Ocean Yacht Channel
  const openWorldExp = buildOpenWorldExpansion('paradise_island');
  group.add(openWorldExp.group);

  // =========================================================================
  // THIRD-PERSON CHARACTER CONTROLLER, AERIAL VIEW & INTERACTION STATE
  // =========================================================================
  const SPAWN_X = -2.4;
  const SPAWN_Z = 7.4; // Open radial plaza clear of Pier A gate, framing Armillary Globe & Main Terminal!
  const playerPos = new THREE.Vector3(SPAWN_X, PLAZA_Y, SPAWN_Z);
  let playerRotY = Math.PI - 0.14;

  let cameraMode: 'follow' | 'aerial' = 'follow';
  let camYaw = -0.15;
  let camPitch = 0.22;
  let camDist = 5.4;
  const FULL_ISLAND_TARGET = new THREE.Vector3(10.0, 4.0, -68.0);
  const FULL_ISLAND_DIST = 266;
  const FULL_ISLAND_PITCH = 0.78;
  const FULL_ISLAND_YAW = 0.04;
  let aerialYaw = FULL_ISLAND_YAW;
  let aerialPitch = FULL_ISLAND_PITCH;
  let aerialDist = FULL_ISLAND_DIST;
  const aerialTarget = FULL_ISLAND_TARGET.clone();
  let selectedAerialDest: ParadiseSpawnLocation | null = null;
  const aerialMarkers: AerialDestinationMarker[] = AERIAL_DESTINATIONS.map((d) => ({
    id: d.id,
    index: d.index,
    label: d.label,
    screenX: 0.5,
    screenY: 0.5,
    visible: false,
    worldX: d.x,
    worldZ: d.z,
  }));
  const aerialPlayerPin = { screenX: 0.5, screenY: 0.5, visible: false };
  const tmpProjVec = new THREE.Vector3();

  const camCurrentPos = new THREE.Vector3(0, 3.6, 16.0);
  const camCurrentLook = new THREE.Vector3(0, 2.4, -2.0);

  // Input & Pathfinding state
  const keys = new Set<string>();
  let touchMoveX = 0;
  let touchMoveZ = 0;
  let touchRun = false;
  let isActive = false;

  let activePath: NavWaypoint[] = [];
  let activeGoalX = 0;
  let activeGoalZ = 0;
  let stuckTimer = 0;
  let stuckAnchorX = SPAWN_X;
  let stuckAnchorZ = SPAWN_Z;
  let stuckRecalcCount = 0;
  let pendingInteractable: HarbourInteractable | null = null;
  let autoWalkLabel = '';
  let navFeedback = '';
  let navFeedbackTimer = 0;

  // Seating, Boating, Binoculars, Horse Riding & Modal state
  let isSeated = false;
  let seatedLabel = '';
  let seatedTableId = '';
  let servedDishLabel = '';
  let seatedExitPos = new THREE.Vector3();
  let boardedBoat: MooredBoatHandle | null = null;
  let boatExitPos = new THREE.Vector3();
  let binocularView: {
    label: string;
    origin: THREE.Vector3;
    yaw: number;
    baseYaw: number;
    pitch: number;
    fov: number;
  } | null = null;
  let footstepTimer = 0;
  let activeModal: HarbourModalKind = null;
  let ticketIssued = false;
  let selectedDestination = 'Crystal Beach Express';
  let nearestInteractable: HarbourInteractable | null = null;
  let activeAvatar: SishnaAvatar | null = null;
  let smoothMoveSpeed = 0;

  // Horse Riding & Care State
  let nearestHorse: InteractiveHorseHandle | null = null;
  let mountedHorse: InteractiveHorseHandle | null = null;
  let ridingGait: HorseGait = 'trot';
  let mountTransition: {
    kind: 'mounting' | 'dismounting';
    horse: InteractiveHorseHandle;
    progress: number;
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startRotY: number;
    endRotY: number;
  } | null = null;
  let careAnimTimer = 0;
  let horseAudioHooks: HorseAudioHooks = {};
  const tmpHorseSaddlePos = new THREE.Vector3();
  const tmpHorseSidePos = new THREE.Vector3();

  const showNavFeedback = (msg: string) => {
    navFeedback = msg;
    navFeedbackTimer = 2.2;
  };

  const clearAutoWalk = () => {
    activePath = [];
    pendingInteractable = null;
    autoWalkLabel = '';
    stuckTimer = 0;
    stuckRecalcCount = 0;
    destMarker.hide();
  };

  const isEntityBlocked = (x: number, z: number, radius: number): boolean => {
    if (sampleWalkableY(x, z) === null) return true;

    for (const b of boxColliders) {
      if (b.enabled === false) continue;
      if (
        x + radius > b.minX &&
        x - radius < b.maxX &&
        z + radius > b.minZ &&
        z - radius < b.maxZ
      ) {
        return true;
      }
    }

    for (const c of circleColliders) {
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + radius;
      if (dx * dx + dz * dz < minD * minD) {
        return true;
      }
    }

    return false;
  };

  const isPositionBlocked = (x: number, z: number): boolean => isEntityBlocked(x, z, PLAYER_RADIUS);

  const startMountHorse = (horse: InteractiveHorseHandle): boolean => {
    if (mountedHorse || mountTransition) return false;
    clearAutoWalk();
    if (isSeated || boardedBoat) standUp();
    horse.setFollowing(false);
    horse.setMountedMotion(0, 0, ridingGait);
    const saddleRotY = horse.getSaddleWorldTransform(tmpHorseSaddlePos);
    mountTransition = {
      kind: 'mounting',
      horse,
      progress: 0,
      duration: 0.65,
      startPos: playerPos.clone(),
      endPos: tmpHorseSaddlePos.clone(),
      startRotY: playerRotY,
      endRotY: saddleRotY,
    };
    horseAudioHooks.onHorseSound?.('snort');
    showNavFeedback(`Mounting ${horse.name}...`);
    return true;
  };

  const startDismountHorse = (): boolean => {
    if (!mountedHorse || mountTransition) return false;
    const horse = mountedHorse;
    clearAutoWalk();
    horse.setMountedMotion(0, 0, ridingGait);
    horse.getMountSidePosition(tmpHorseSidePos);
    if (isPositionBlocked(tmpHorseSidePos.x, tmpHorseSidePos.z)) {
      // Fallback to right side or right behind
      tmpHorseSidePos.set(
        horse.position.x - Math.cos(horse.rotationY) * 1.15,
        horse.position.y,
        horse.position.z + Math.sin(horse.rotationY) * 1.15
      );
      if (isPositionBlocked(tmpHorseSidePos.x, tmpHorseSidePos.z)) {
        tmpHorseSidePos.copy(horse.position);
      }
    }
    const groundY = sampleWalkableY(tmpHorseSidePos.x, tmpHorseSidePos.z) ?? horse.position.y;
    tmpHorseSidePos.y = groundY;

    mountedHorse = null;
    horse.isMounted = false;

    mountTransition = {
      kind: 'dismounting',
      horse,
      progress: 0,
      duration: 0.55,
      startPos: playerPos.clone(),
      endPos: tmpHorseSidePos.clone(),
      startRotY: playerRotY,
      endRotY: horse.rotationY,
    };
    showNavFeedback(`Dismounting ${horse.name}...`);
    return true;
  };

  const performHorseAction = (action: HorseCareAction, horseId?: string): boolean => {
    if (mountTransition) return false;
    const horse =
      (horseId ? horses.find((h) => h.id === horseId) : null) ??
      mountedHorse ??
      nearestHorse;
    if (!horse) return false;

    if (action === 'mount') {
      return startMountHorse(horse);
    }
    if (mountedHorse) return false;

    // Turn Sishna gently toward the horse for care interactions
    playerRotY = Math.atan2(horse.position.x - playerPos.x, horse.position.z - playerPos.z);

    if (action === 'pet') {
      careAnimTimer = 1.8;
      activeAvatar?.setMode('pet_horse');
      horse.triggerReaction('pet');
      horseAudioHooks.onHorseSound?.('neigh');
      showNavFeedback(`You gently petted ${horse.name} · Bond ♥ ${horse.bondLevel}/5`);
      return true;
    }
    if (action === 'feed') {
      careAnimTimer = 1.8;
      activeAvatar?.setMode('pet_horse');
      horse.triggerReaction('feed');
      horseAudioHooks.onHorseSound?.('feed');
      showNavFeedback(`Fed ${horse.name} a sweet tropical treat · Bond ♥ ${horse.bondLevel}/5`);
      return true;
    }
    if (action === 'brush') {
      careAnimTimer = 2.0;
      activeAvatar?.setMode('pet_horse');
      horse.triggerReaction('brush');
      horseAudioHooks.onHorseSound?.('brush');
      showNavFeedback(`Brushed ${horse.name}'s ${horse.coatLabel.toLowerCase()} coat · Bond ♥ ${horse.bondLevel}/5`);
      return true;
    }
    if (action === 'follow') {
      const nextFollow = !horse.isFollowing;
      for (const h of horses) h.setFollowing(false);
      horse.setFollowing(nextFollow);
      horseAudioHooks.onHorseSound?.('snort');
      showNavFeedback(
        nextFollow ? `${horse.name} is now following you` : `${horse.name} will stay nearby`
      );
      return true;
    }
    if (action === 'return_stable') {
      horse.sendHome();
      horseAudioHooks.onHorseSound?.('snort');
      showNavFeedback(`${horse.name} is trotting calmly back to the stables`);
      return true;
    }
    return false;
  };

  const standUp = (): void => {
    if (!isSeated && !boardedBoat) return;
    const exit = boardedBoat ? boatExitPos : seatedExitPos;
    isSeated = false;
    seatedLabel = '';
    seatedTableId = '';
    servedDishLabel = '';
    boardedBoat = null;
    playerPos.copy(exit);
    const fy = sampleWalkableY(playerPos.x, playerPos.z);
    if (fy !== null) playerPos.y = fy;
    activeAvatar?.setMode('idle');
  };

  const executeInteraction = (item: HarbourInteractable): boolean => {
    clearAutoWalk();

    if (item.kind === 'horse' && item.horseId) {
      const horse = horses.find((h) => h.id === item.horseId);
      if (horse) {
        nearestHorse = horse;
        return startMountHorse(horse);
      }
      return false;
    }

    if (item.kind === 'sit' && item.seatPosition) {
      isSeated = true;
      seatedLabel = item.label;
      seatedTableId = item.tableId ?? '';
      servedDishLabel = '';
      seatedExitPos.copy(item.exitPosition ?? playerPos);
      playerPos.copy(item.seatPosition);
      playerRotY = item.seatRotationY ?? 0;
      activeAvatar?.setMode('sit_chair');
      if (seatedTableId) {
        showNavFeedback(`Seated at ${item.label} · Tap "Order Tropical Dish" to dine!`);
      }
      return true;
    }

    if (item.kind === 'boat_board' && item.boatId) {
      const boat = boats.find((b) => b.id === item.boatId);
      if (boat) {
        boardedBoat = boat;
        isSeated = true;
        seatedLabel = boat.name;
        seatedTableId = '';
        servedDishLabel = '';
        boatExitPos.copy(item.exitPosition ?? playerPos);
        activeAvatar?.setMode('sit_chair');
        showNavFeedback(`Boarded ${boat.name} · Press E or Tap to disembark`);
        return true;
      }
    }

    if (item.kind === 'door' && item.onToggle) {
      const nextOpen = !item.isOpen;
      item.isOpen = nextOpen;
      item.actionVerb = nextOpen ? `Close ${item.label.replace(' Door', '')}` : `Open ${item.label}`;
      item.onToggle(nextOpen);
      const ctrl = doors.find((d) => d.id === item.id);
      if (ctrl) {
        navGrid.rebuildRegion(
          ctrl.collider.minX,
          ctrl.collider.maxX,
          ctrl.collider.minZ,
          ctrl.collider.maxZ
        );
      }
      showNavFeedback(`${item.label} ${nextOpen ? 'Opened' : 'Closed'}`);
      return true;
    }

    if (item.kind === 'cb_shower') {
      showNavFeedback('Refreshed under the cool freshwater beach shower!');
      return true;
    }

    if ((item.kind === 'iv_binoculars' || item.kind === 'hl_scenic_view' || item.kind === 'sp_sunset_view') && item.binocularPos) {
      const bYaw = item.binocularYaw ?? 0;
      playerRotY = bYaw;
      binocularView = {
        label: item.label,
        origin: item.binocularPos.clone(),
        yaw: bYaw,
        baseYaw: bYaw,
        pitch: item.kind === 'sp_sunset_view' ? -0.02 : item.kind === 'hl_scenic_view' ? -0.10 : -0.06,
        fov: item.kind === 'sp_sunset_view' ? 46 : item.kind === 'hl_scenic_view' ? 44 : 32,
      };
      activeAvatar?.setMode('idle');
      showNavFeedback(`Viewing ${item.label} · Drag to pan · Scroll to zoom · E/Esc to exit`);
      return true;
    }

    if (
      item.kind === 'ticket_counter' ||
      item.kind === 'boarding_gate' ||
      item.kind === 'info_board' ||
      item.kind === 'office_desk' ||
      item.kind === 'cb_reception' ||
      item.kind === 'cb_restaurant' ||
      item.kind === 'cb_rental' ||
      item.kind === 'cb_lifeguard' ||
      item.kind === 'ptr_reception' ||
      item.kind === 'ptr_pool_bar' ||
      item.kind === 'ptr_villa_info' ||
      item.kind === 'wf_info_sign' ||
      item.kind === 'tf_info_sign' ||
      item.kind === 'hrt_info_board' ||
      item.kind === 'iv_info_board' ||
      item.kind === 'br_menu_stand' ||
      item.kind === 'br_reception' ||
      item.kind === 'br_kitchen_counter' ||
      item.kind === 'br_outdoor_bar' ||
      item.kind === 'hl_info_board' ||
      item.kind === 'hl_direction_sign' ||
      item.kind === 'sp_info_board' ||
      item.kind === 'sp_direction_sign'
    ) {
      activeModal = item.kind;
      return true;
    }

    return false;
  };

  const exitBinoculars = (): boolean => {
    if (!binocularView) return false;
    binocularView = null;
    showNavFeedback('Returned to Third-Person View');
    return true;
  };

  const startWalkTo = (
    goalX: number,
    goalZ: number,
    interactTarget: HarbourInteractable | null = null
  ): boolean => {
    if (activeModal || mountTransition || binocularView) return false;
    if (isSeated || boardedBoat) standUp();

    if (interactTarget) {
      const dist = Math.hypot(
        playerPos.x - interactTarget.position.x,
        playerPos.z - interactTarget.position.z
      );
      const triggerRange = interactTarget.kind === 'horse' ? 2.6 : 1.45;
      if (dist <= triggerRange) {
        return executeInteraction(interactTarget);
      }
    }

    const startX = mountedHorse ? mountedHorse.position.x : playerPos.x;
    const startZ = mountedHorse ? mountedHorse.position.z : playerPos.z;
    const path = navGrid.findPath(
      startX,
      startZ,
      goalX,
      goalZ,
      interactTarget ? 2.8 : 1.8
    );
    if (!path || path.length === 0) {
      const fallbackY = sampleWalkableY(goalX, goalZ) ?? 0.15;
      destMarker.show(goalX, fallbackY, goalZ, 'blocked');
      showNavFeedback("Can't reach that spot");
      return false;
    }

    activePath = path;
    activeGoalX = goalX;
    activeGoalZ = goalZ;
    stuckTimer = 0;
    stuckRecalcCount = 0;
    stuckAnchorX = startX;
    stuckAnchorZ = startZ;
    pendingInteractable = mountedHorse ? null : interactTarget;
    autoWalkLabel = interactTarget ? interactTarget.label : '';
    const last = path[path.length - 1];
    const destY = sampleWalkableY(last.x, last.z) ?? playerPos.y;
    destMarker.show(last.x, destY, last.z, interactTarget ? 'interact' : 'move');
    return true;
  };

  /**
   * Attempts to move an entity along (dirX, dirZ) by step, testing smooth tangent
   * sliding angles (±35°, ±65°) when brushing against obstacles so Sishna never snags.
   */
  const tryMoveWithSlide = (
    curX: number,
    curZ: number,
    dirX: number,
    dirZ: number,
    step: number,
    radius = PLAYER_RADIUS
  ): { x: number; z: number; moved: boolean } => {
    const tryX = curX + dirX * step;
    const tryZ = curZ + dirZ * step;
    if (!isEntityBlocked(tryX, tryZ, radius)) {
      return { x: tryX, z: tryZ, moved: true };
    }
    // Try axis-aligned slides first
    if (!isEntityBlocked(tryX, curZ, radius)) {
      return { x: tryX, z: curZ, moved: true };
    }
    if (!isEntityBlocked(curX, tryZ, radius)) {
      return { x: curX, z: tryZ, moved: true };
    }
    // Try angled tangent deflection (±35°, ±65°) to glide smoothly around curved rocks/trees/benches
    const angles = [0.61, -0.61, 1.13, -1.13];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const rx = dirX * ca - dirZ * sa;
      const rz = dirX * sa + dirZ * ca;
      const sx = curX + rx * step * 0.88;
      const sz = curZ + rz * step * 0.88;
      if (!isEntityBlocked(sx, sz, radius)) {
        return { x: sx, z: sz, moved: true };
      }
    }
    return { x: curX, z: curZ, moved: false };
  };

  /**
   * Safe local stuck recovery: moves Sishna to the nearest valid walkable cell
   * within a short radius without teleporting her across the island.
   */
  const recoverToNearestWalkable = (maxRadiusMeters = 3.5): boolean => {
    const safe = navGrid.findNearestWalkableWorld(playerPos.x, playerPos.z, maxRadiusMeters);
    if (!safe) return false;
    const sy = sampleWalkableY(safe.x, safe.z);
    if (sy === null) return false;
    playerPos.set(safe.x, sy, safe.z);
    stuckAnchorX = safe.x;
    stuckAnchorZ = safe.z;
    stuckTimer = 0;
    return true;
  };

  const handleTriggerInteract = (): boolean => {
    if (binocularView) {
      return exitBinoculars();
    }
    if (activeModal) {
      activeModal = null;
      return true;
    }
    if (mountedHorse) {
      return startDismountHorse();
    }
    if (isSeated || boardedBoat) {
      standUp();
      return true;
    }
    if (nearestHorse) {
      return startMountHorse(nearestHorse);
    }
    if (nearestInteractable) {
      return executeInteraction(nearestInteractable);
    }
    return false;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!isActive) return;
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      keys.add(code);
    } else if (mountedHorse && code === 'Digit1') {
      ridingGait = 'walk';
      showNavFeedback('Riding Gait: Walk');
    } else if (mountedHorse && code === 'Digit2') {
      ridingGait = 'trot';
      showNavFeedback('Riding Gait: Trot');
    } else if (mountedHorse && code === 'Digit3') {
      ridingGait = 'canter';
      showNavFeedback('Riding Gait: Canter');
    } else if (code === 'KeyE' || code === 'Space') {
      if (binocularView) {
        e.preventDefault();
        exitBinoculars();
        return;
      }
      if (activeModal) {
        activeModal = null;
        return;
      }
      e.preventDefault();
      handleTriggerInteract();
    } else if (code === 'KeyV') {
      if (binocularView) exitBinoculars();
      if (cameraMode === 'follow') {
        cameraMode = 'aerial';
        selectedAerialDest = null;
        aerialTarget.copy(FULL_ISLAND_TARGET);
        aerialDist = FULL_ISLAND_DIST;
        aerialPitch = FULL_ISLAND_PITCH;
        aerialYaw = FULL_ISLAND_YAW;
        showNavFeedback('Complete Paradise Island Aerial View · Drag to Orbit · WASD to Pan · Scroll to Zoom');
      } else {
        cameraMode = 'follow';
        selectedAerialDest = null;
        showNavFeedback('Third-Person Follow View');
      }
    } else if (code === 'Escape') {
      if (binocularView) exitBinoculars();
      else if (activeModal) activeModal = null;
      else if (cameraMode === 'aerial') {
        cameraMode = 'follow';
        selectedAerialDest = null;
        showNavFeedback('Third-Person Follow View');
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const tmpDesiredCam = new THREE.Vector3();
  const tmpDesiredLook = new THREE.Vector3();
  const tmpBoatSeatWorld = new THREE.Vector3();

  return {
    group,

    onEnter(
      avatar: SishnaAvatar,
      camera: THREE.PerspectiveCamera,
      spawnLocation: ParadiseSpawnLocation = 'harbour'
    ) {
      isActive = true;
      activeAvatar = avatar;
      keys.clear();
      touchMoveX = 0;
      touchMoveZ = 0;
      touchRun = false;
      clearAutoWalk();
      isSeated = false;
      seatedLabel = '';
      boardedBoat = null;
      binocularView = null;
      if (camera.fov !== 50) {
        camera.fov = 50;
        camera.updateProjectionMatrix();
      }
      if (mountedHorse) {
        mountedHorse.isMounted = false;
        mountedHorse = null;
      }
      mountTransition = null;
      careAnimTimer = 0;
      activeModal = null;
      navFeedback = '';
      navFeedbackTimer = 0;
      smoothMoveSpeed = 0;
      cameraMode = 'follow';

      if (spawnLocation === 'crystal_beach') {
        const sy = sampleWalkableY(CRYSTAL_BEACH_SPAWN.x, CRYSTAL_BEACH_SPAWN.z) ?? 0.85;
        playerPos.set(CRYSTAL_BEACH_SPAWN.x, sy, CRYSTAL_BEACH_SPAWN.z);
        playerRotY = CRYSTAL_BEACH_SPAWN.rotY;
        camYaw = Math.PI * 0.44;
        camPitch = 0.24;
        camDist = 6.2;
      } else if (spawnLocation === 'palm_tree_resort') {
        const sy = sampleWalkableY(PALM_TREE_RESORT_SPAWN.x, PALM_TREE_RESORT_SPAWN.z) ?? 2.15;
        playerPos.set(PALM_TREE_RESORT_SPAWN.x, sy, PALM_TREE_RESORT_SPAWN.z);
        playerRotY = PALM_TREE_RESORT_SPAWN.rotY;
        camYaw = 0.08;
        camPitch = 0.24;
        camDist = 6.4;
      } else if (spawnLocation === 'waterfall_valley') {
        const sy = sampleWalkableY(WATERFALL_VALLEY_SPAWN.x, WATERFALL_VALLEY_SPAWN.z) ?? 3.35;
        playerPos.set(WATERFALL_VALLEY_SPAWN.x, sy, WATERFALL_VALLEY_SPAWN.z);
        playerRotY = WATERFALL_VALLEY_SPAWN.rotY;
        camYaw = -0.35;
        camPitch = 0.22;
        camDist = 6.6;
      } else if (spawnLocation === 'tropical_forest') {
        const sy = sampleWalkableY(TROPICAL_FOREST_SPAWN.x, TROPICAL_FOREST_SPAWN.z) ?? 3.55;
        playerPos.set(TROPICAL_FOREST_SPAWN.x, sy, TROPICAL_FOREST_SPAWN.z);
        playerRotY = TROPICAL_FOREST_SPAWN.rotY;
        camYaw = -Math.PI * 0.44;
        camPitch = 0.22;
        camDist = 6.4;
      } else if (spawnLocation === 'horse_riding_trail') {
        const sy = sampleWalkableY(HORSE_RIDING_TRAIL_SPAWN.x, HORSE_RIDING_TRAIL_SPAWN.z) ?? 4.20;
        playerPos.set(HORSE_RIDING_TRAIL_SPAWN.x, sy, HORSE_RIDING_TRAIL_SPAWN.z);
        playerRotY = HORSE_RIDING_TRAIL_SPAWN.rotY;
        camYaw = -Math.PI * 0.44;
        camPitch = 0.22;
        camDist = 5.4;
      } else if (spawnLocation === 'island_viewpoint') {
        const sy = sampleWalkableY(ISLAND_VIEWPOINT_SPAWN.x, ISLAND_VIEWPOINT_SPAWN.z) ?? 3.10;
        playerPos.set(ISLAND_VIEWPOINT_SPAWN.x, sy, ISLAND_VIEWPOINT_SPAWN.z);
        playerRotY = ISLAND_VIEWPOINT_SPAWN.rotY;
        camYaw = Math.PI * 0.24;
        camPitch = 0.20;
        camDist = 5.8;
      } else if (spawnLocation === 'beachside_restaurant') {
        const sy = sampleWalkableY(BEACHSIDE_RESTAURANT_SPAWN.x, BEACHSIDE_RESTAURANT_SPAWN.z) ?? 3.10;
        playerPos.set(BEACHSIDE_RESTAURANT_SPAWN.x, sy, BEACHSIDE_RESTAURANT_SPAWN.z);
        playerRotY = BEACHSIDE_RESTAURANT_SPAWN.rotY;
        camYaw = -Math.PI * 0.5;
        camPitch = 0.20;
        camDist = 5.6;
      } else if (spawnLocation === 'hidden_lagoon') {
        const sy = sampleWalkableY(HIDDEN_LAGOON_SPAWN.x, HIDDEN_LAGOON_SPAWN.z) ?? 3.65;
        playerPos.set(HIDDEN_LAGOON_SPAWN.x, sy, HIDDEN_LAGOON_SPAWN.z);
        playerRotY = HIDDEN_LAGOON_SPAWN.rotY;
        camYaw = -Math.PI * 0.46;
        camPitch = 0.20;
        camDist = 5.6;
      } else if (spawnLocation === 'sunset_pier') {
        const sy = sampleWalkableY(SUNSET_PIER_SPAWN.x, SUNSET_PIER_SPAWN.z) ?? 2.05;
        playerPos.set(SUNSET_PIER_SPAWN.x, sy, SUNSET_PIER_SPAWN.z);
        playerRotY = SUNSET_PIER_SPAWN.rotY;
        camYaw = SUNSET_PIER_SPAWN.rotY - Math.PI;
        camPitch = 0.20;
        camDist = 5.8;
      } else {
        // Spawn Sishna on the Central Promenade Plaza framing the Armillary Globe & Main Arrival Terminal!
        playerPos.set(SPAWN_X, PLAZA_Y, SPAWN_Z);
        playerRotY = Math.PI - 0.14;
        camYaw = -0.15;
        camPitch = 0.22;
        camDist = 5.4;
      }

      avatar.root.visible = true;
      avatar.root.position.copy(playerPos);
      avatar.root.rotation.set(0, playerRotY, 0);
      avatar.setMoveSpeed(0);
      avatar.setMode('idle');

      contactShadow.position.set(playerPos.x, playerPos.y + 0.025, playerPos.z);

      camCurrentPos.set(
        playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist,
        playerPos.y + 1.55 + Math.sin(camPitch) * camDist,
        playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist
      );
      if (spawnLocation === 'crystal_beach') {
        camCurrentLook.set(playerPos.x - 14.0, playerPos.y + 1.2, playerPos.z + 2.0);
      } else if (spawnLocation === 'palm_tree_resort') {
        camCurrentLook.set(0.0, playerPos.y + 1.8, -64.5);
      } else if (spawnLocation === 'waterfall_valley') {
        camCurrentLook.set(0.0, playerPos.y + 3.2, -130.0);
      } else if (spawnLocation === 'tropical_forest') {
        camCurrentLook.set(47.0, playerPos.y + 2.2, -114.0);
      } else if (spawnLocation === 'horse_riding_trail') {
        camCurrentLook.set(116.0, playerPos.y + 1.8, -89.0);
      } else if (spawnLocation === 'island_viewpoint') {
        camCurrentLook.set(IV_MAIN_CENTER_X, 14.2, IV_MAIN_CENTER_Z);
      } else if (spawnLocation === 'beachside_restaurant') {
        camCurrentLook.set(BR_CENTER_X, 4.4, BR_CENTER_Z - 2.0);
      } else if (spawnLocation === 'hidden_lagoon') {
        camCurrentLook.set(HL_CENTER_X - 8.0, 3.2, HL_CENTER_Z);
      } else if (spawnLocation === 'sunset_pier') {
        camCurrentLook.set(SP_CENTER_X, 2.8, SP_CENTER_Z);
      } else {
        camCurrentLook.set(0, playerPos.y + 1.6, 2.0);
      }
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);
    },

    onExit() {
      isActive = false;
      keys.clear();
      touchMoveX = 0;
      touchMoveZ = 0;
      clearAutoWalk();
      isSeated = false;
      seatedTableId = '';
      servedDishLabel = '';
      boardedBoat = null;
      binocularView = null;
      if (mountedHorse) {
        mountedHorse.isMounted = false;
        mountedHorse = null;
      }
      mountTransition = null;
      activeModal = null;
    },

    setCameraMode(mode: 'follow' | 'aerial') {
      if (binocularView) binocularView = null;
      cameraMode = mode;
      selectedAerialDest = null;
      if (mode === 'aerial') {
        aerialTarget.copy(FULL_ISLAND_TARGET);
        aerialDist = FULL_ISLAND_DIST;
        aerialPitch = FULL_ISLAND_PITCH;
        aerialYaw = FULL_ISLAND_YAW;
        showNavFeedback(
          'Complete Paradise Island Aerial View · All 10 Destinations & River · Drag to Orbit · WASD to Pan · Scroll to Zoom'
        );
      } else {
        showNavFeedback('Third-Person Follow View');
      }
    },

    toggleCameraMode(): 'follow' | 'aerial' {
      const next = cameraMode === 'follow' ? 'aerial' : 'follow';
      this.setCameraMode(next);
      return next;
    },

    resetAerialView() {
      if (cameraMode !== 'aerial') cameraMode = 'aerial';
      selectedAerialDest = null;
      aerialTarget.copy(FULL_ISLAND_TARGET);
      aerialDist = FULL_ISLAND_DIST;
      aerialPitch = FULL_ISLAND_PITCH;
      aerialYaw = FULL_ISLAND_YAW;
      showNavFeedback('Reset to Complete Paradise Island Overview');
    },

    focusAerialDestination(destId: ParadiseSpawnLocation) {
      const dest = AERIAL_DESTINATIONS.find((d) => d.id === destId);
      if (!dest) return;
      if (cameraMode !== 'aerial') cameraMode = 'aerial';
      selectedAerialDest = destId;
      aerialTarget.set(dest.x, Math.max(1.5, dest.y - 2.0), dest.z);
      aerialDist = dest.focusDist;
      aerialPitch = 0.78;
      showNavFeedback(`Aerial Focus: ${dest.index}. ${dest.label}`);
    },

    walkToDestination(destId: ParadiseSpawnLocation): boolean {
      const dest = AERIAL_DESTINATIONS.find((d) => d.id === destId);
      if (!dest) return false;
      cameraMode = 'follow';
      selectedAerialDest = null;
      const ok = startWalkTo(dest.walkX, dest.walkZ, null);
      if (ok) {
        autoWalkLabel = dest.label;
        showNavFeedback(`Walking to ${dest.label} along Paradise Island trails...`);
      }
      return ok;
    },

    handleTap(clientX: number, clientY: number, camera: THREE.PerspectiveCamera, rect: DOMRect): boolean {
      if (!isActive || activeModal) return false;
      tapNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      tapNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      tapRaycaster.setFromCamera(tapNdc, camera);

      // 1. Interactive objects first (boats, benches, sofas, ticket counter, doors, map kiosk, loungers)
      const interactHits = tapRaycaster.intersectObjects(interactTargets, false);
      if (interactHits.length > 0) {
        const hitId = interactHits[0].object.userData.harbourInteractId as string | undefined;
        const target = interactables.find((it) => it.id === hitId);
        if (target) {
          universalInteraction.open({
            id: target.id,
            title: target.label,
            subtitle: 'Paradise Island · Confirm to walk over and interact',
            categoryIcon: '🏝️',
            options: [
              {
                id: 'confirm',
                label: target.actionVerb || 'Interact',
                icon: '✨',
                primary: true,
                onConfirm: () => {
                  startWalkTo(target.position.x, target.position.z, target);
                },
              },
            ],
          });
          return true;
        }
      }

      // 2. Walkable ground surfaces (terminal interior, plaza, piers, gazebos, curved paths, bridge, beaches)
      universalInteraction.clear();
      const walkHits = tapRaycaster.intersectObjects(walkTargets, false);
      if (walkHits.length > 0) {
        const pt = walkHits[0].point;
        return startWalkTo(pt.x, pt.z, null);
      }

      // 3. Ocean / lagoon tap feedback
      const oceanHits = tapRaycaster.intersectObject(oceanMesh, false);
      if (oceanHits.length > 0) {
        const pt = oceanHits[0].point;
        destMarker.show(pt.x, 0.08, pt.z, 'blocked');
        showNavFeedback("Can't walk into the water");
        return false;
      }

      return false;
    },

    walkToPoint(x: number, z: number): boolean {
      return startWalkTo(x, z, null);
    },

    walkToInteractable(id: string): boolean {
      const target = interactables.find((it) => it.id === id);
      if (!target) return false;
      return startWalkTo(target.position.x, target.position.z, target);
    },

    update(dt: number, elapsed: number, avatar: SishnaAvatar, camera: THREE.PerspectiveCamera) {
      activeAvatar = avatar;

      // 1. Animate ocean waves, waterfall, pool water, continuous river, mist, boats, armillary globe, ceiling fans, doors & marker
      mats.oceanMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      poolWaterMat.uniforms.uTime.value = elapsed;
      valleyWaterfallMat.uniforms.uTime.value = elapsed;
      valleyWaterMat.uniforms.uTime.value = elapsed;
      lagoonWaterMat.uniforms.uTime.value = elapsed;
      lagoonWaterfallMat.uniforms.uTime.value = elapsed;
      riverWaterMat.uniforms.uTime.value = elapsed;
      destMarker.update(dt, elapsed);

      armillarySphere.rotation.y = elapsed * 0.22;
      for (const fan of ceilingFans) {
        fan.rotation.y += dt * 2.4;
      }
      for (const boat of boats) {
        boat.update(elapsed);
      }

      // Update all interactive horses (idle grazing, paddock wandering, following, or mounted gait)
      const horseCtx = {
        dt,
        elapsed,
        sampleGroundY: sampleWalkableY,
        isBlocked: isEntityBlocked,
        playerPos,
        onHoofbeat: horseAudioHooks.onHoofbeat,
        isOnWoodBridge: isOnHorseTrailBridge,
      };
      for (const horse of horses) {
        horse.update(horseCtx);
      }

      if (careAnimTimer > 0) {
        careAnimTimer = Math.max(0, careAnimTimer - dt);
      }

      for (const door of doors) {
        const targetProg = door.isOpen ? 1 : 0;
        door.openProgress = THREE.MathUtils.lerp(door.openProgress, targetProg, Math.min(1, dt * 6));
        const ang = door.openProgress * door.maxAngle;
        if (door.pivotRight) {
          door.pivotLeft.rotation.y = -ang;
          door.pivotRight.rotation.y = ang;
        } else {
          door.pivotLeft.rotation.y = ang;
        }
      }

      for (let i = 0; i < mistClouds.length; i++) {
        const m = mistClouds[i];
        const ph = (m.userData.phase as number) || 0;
        const baseY = (m.userData.baseY as number) || 0.65;
        m.position.y = baseY + Math.sin(elapsed * 1.5 + ph) * 0.24;
      }

      if (navFeedbackTimer > 0) {
        navFeedbackTimer = Math.max(0, navFeedbackTimer - dt);
        if (navFeedbackTimer === 0) navFeedback = '';
      }

      // 2. Movement input (keyboard / touch)
      let inX = touchMoveX;
      let inZ = touchMoveZ;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) inX -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) inX += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) inZ -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) inZ += 1;

      const isRunning = touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight');
      const inputLen = Math.hypot(inX, inZ);

      // In Aerial View, WASD/Arrow keys smoothly pan across Paradise Island WITHOUT moving Sishna!
      if (cameraMode === 'aerial' && !activeModal && inputLen > 0.05) {
        const panSpeed = Math.max(24, aerialDist * 0.42);
        const nx = inX / Math.max(1, inputLen);
        const nz = inZ / Math.max(1, inputLen);
        const sinY = Math.sin(aerialYaw);
        const cosY = Math.cos(aerialYaw);
        const panX = (nx * cosY + nz * sinY) * panSpeed * dt;
        const panZ = (-nx * sinY + nz * cosY) * panSpeed * dt;
        aerialTarget.x = THREE.MathUtils.clamp(aerialTarget.x + panX, -115, 145);
        aerialTarget.z = THREE.MathUtils.clamp(aerialTarget.z + panZ, -145, 25);
        inX = 0;
        inZ = 0;
      }
      const effInputLen = Math.hypot(inX, inZ);

      if (effInputLen > 0.12 && activePath.length > 0) {
        clearAutoWalk();
      }
      if (effInputLen > 0.15 && !activeModal && (isSeated || boardedBoat)) {
        standUp();
      }

      if (mountTransition) {
        // Smooth mounting / dismounting arc between ground beside horse & saddle!
        mountTransition.progress = Math.min(1, mountTransition.progress + dt / mountTransition.duration);
        const t = mountTransition.progress;
        const smoothT = t * t * (3 - 2 * t);
        const arcY = Math.sin(t * Math.PI) * 0.42;
        playerPos.lerpVectors(mountTransition.startPos, mountTransition.endPos, smoothT);
        playerPos.y += arcY;

        let dRot = mountTransition.endRotY - mountTransition.startRotY;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        playerRotY = mountTransition.startRotY + dRot * smoothT;

        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        avatar.setMoveSpeed(0);
        avatar.setMode(mountTransition.kind === 'mounting' ? 'ride_horse' : 'idle');
        contactShadow.visible = false;

        if (mountTransition.progress >= 1) {
          const finished = mountTransition;
          mountTransition = null;
          if (finished.kind === 'mounting') {
            mountedHorse = finished.horse;
            mountedHorse.isMounted = true;
            showNavFeedback(`Riding ${mountedHorse.name} · WASD / Tap Trails · 1/2/3 Gait · E Dismount`);
          } else {
            playerPos.copy(finished.endPos);
            avatar.root.position.copy(playerPos);
            avatar.setMode('idle');
            showNavFeedback(`Dismounted ${finished.horse.name}`);
          }
        }
      } else if (mountedHorse) {
        // Mounted Horseback Riding Controller (Walk / Trot / Canter + Tap-to-Ride + WASD/Arrows)
        const horse = mountedHorse;
        const activeGait: HorseGait = isRunning ? 'canter' : ridingGait;
        const gaitSpeed = activeGait === 'canter' ? 6.6 : activeGait === 'trot' ? 4.2 : 2.25;
        let actualHorseSpeed = 0;
        let turnVisual = 0;

        if (activePath.length > 0 && !activeModal) {
          // Tap-to-Ride A* navigation along riding trails!
          const wp = activePath[0];
          const dx = wp.x - horse.position.x;
          const dz = wp.z - horse.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.55) {
            activePath.shift();
            if (activePath.length === 0) {
              clearAutoWalk();
            }
          } else {
            const targetRot = Math.atan2(dx, dz);
            let diff = targetRot - horse.rotationY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            horse.rotationY += diff * Math.min(1, dt * 5.2);
            turnVisual = THREE.MathUtils.clamp(diff, -1, 1);

            const step = Math.min(dist, gaitSpeed * dt);
            const moved = tryMoveWithSlide(
              horse.position.x,
              horse.position.z,
              Math.sin(horse.rotationY),
              Math.cos(horse.rotationY),
              step,
              0.72
            );
            if (moved.moved) {
              horse.position.x = moved.x;
              horse.position.z = moved.z;
              actualHorseSpeed = gaitSpeed;
            } else {
              clearAutoWalk();
            }
          }
        } else if (effInputLen > 0.05 && !activeModal) {
          // Direct WASD / Arrow / Touch D-Pad riding steering
          const nx = inX / Math.max(1, effInputLen);
          const nz = inZ / Math.max(1, effInputLen);

          // Camera-relative steering so controls feel super intuitive and match walking
          const yawRef = cameraMode === 'aerial' ? aerialYaw : camYaw;
          const sinY = Math.sin(yawRef);
          const cosY = Math.cos(yawRef);
          const worldDirX = nx * cosY + nz * sinY;
          const worldDirZ = -nx * sinY + nz * cosY;

          const targetRot = Math.atan2(worldDirX, worldDirZ);
          let diff = targetRot - horse.rotationY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          horse.rotationY += diff * Math.min(1, dt * 5.0);
          turnVisual = THREE.MathUtils.clamp(diff, -1, 1);

          const prevHX = horse.position.x;
          const prevHZ = horse.position.z;
          const moved = tryMoveWithSlide(
            horse.position.x,
            horse.position.z,
            Math.sin(horse.rotationY),
            Math.cos(horse.rotationY),
            gaitSpeed * dt,
            0.72
          );
          if (moved.moved) {
            horse.position.x = moved.x;
            horse.position.z = moved.z;
          }
          const movedDist = Math.hypot(horse.position.x - prevHX, horse.position.z - prevHZ);
          actualHorseSpeed = movedDist / Math.max(0.001, dt);
        }

        horse.setMountedMotion(actualHorseSpeed, turnVisual, activeGait);
        const hGroundY = sampleWalkableY(horse.position.x, horse.position.z);
        if (hGroundY !== null) {
          horse.position.y = THREE.MathUtils.lerp(horse.position.y, hGroundY, Math.min(1, dt * 14));
        }
        horse.group.position.copy(horse.position);
        horse.group.rotation.y = horse.rotationY;

        // Lock Sishna smoothly to the horse's live saddle anchor!
        playerRotY = horse.getSaddleWorldTransform(tmpHorseSaddlePos);
        playerPos.copy(tmpHorseSaddlePos);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, horse.currentSpeed, Math.min(1, dt * 10));
        avatar.setMoveSpeed(smoothMoveSpeed);
        if (avatar.getMode() !== 'ride_horse') avatar.setMode('ride_horse');
        contactShadow.visible = false;
      } else if (boardedBoat) {
        // Ride the bobbing boat smoothly
        boardedBoat.group.updateMatrixWorld();
        tmpBoatSeatWorld.copy(boardedBoat.boardSeatLocal).applyMatrix4(boardedBoat.group.matrixWorld);
        playerPos.copy(tmpBoatSeatWorld);
        playerRotY = boardedBoat.group.rotation.y + boardedBoat.boardSeatRotY;
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        smoothMoveSpeed = 0;
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (isSeated) {
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        smoothMoveSpeed = 0;
        avatar.setMoveSpeed(0);
        if (avatar.getMode() !== 'sit_chair') avatar.setMode('sit_chair');
        contactShadow.visible = false;
      } else if (activePath.length > 0 && !activeModal) {
        const wp = activePath[0];
        const dx = wp.x - playerPos.x;
        const dz = wp.z - playerPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 0.28) {
          activePath.shift();
          stuckTimer = 0;
          stuckAnchorX = playerPos.x;
          stuckAnchorZ = playerPos.z;
          if (activePath.length === 0) {
            const target = pendingInteractable;
            clearAutoWalk();
            smoothMoveSpeed = 0;
            avatar.setMoveSpeed(0);
            if (target) {
              executeInteraction(target);
            } else if (avatar.getMode() !== 'idle') {
              avatar.setMode('idle');
            }
          }
        } else {
          const prevX = playerPos.x;
          const prevZ = playerPos.z;
          const walkSpeed = 2.05;
          const step = Math.min(dist, walkSpeed * dt);
          const dirX = dx / dist;
          const dirZ = dz / dist;

          const slide = tryMoveWithSlide(playerPos.x, playerPos.z, dirX, dirZ, step, PLAYER_RADIUS);
          if (slide.moved) {
            playerPos.x = slide.x;
            playerPos.z = slide.z;
          }

          // Stuck-detection monitor: track actual displacement over 0.65s windows
          const movedFromAnchor = Math.hypot(playerPos.x - stuckAnchorX, playerPos.z - stuckAnchorZ);
          if (movedFromAnchor >= 0.14) {
            stuckAnchorX = playerPos.x;
            stuckAnchorZ = playerPos.z;
            stuckTimer = 0;
          } else {
            stuckTimer += dt;
            if (stuckTimer >= 0.65) {
              stuckTimer = 0;
              stuckRecalcCount++;
              if (stuckRecalcCount <= 2) {
                // Attempt local recovery if standing on a blocked cell, then recalculate A* path
                if (isPositionBlocked(playerPos.x, playerPos.z)) {
                  recoverToNearestWalkable(3.5);
                }
                const newPath = navGrid.findPath(
                  playerPos.x,
                  playerPos.z,
                  activeGoalX,
                  activeGoalZ,
                  pendingInteractable ? 2.8 : 2.2
                );
                if (newPath && newPath.length > 0) {
                  activePath = newPath;
                  stuckAnchorX = playerPos.x;
                  stuckAnchorZ = playerPos.z;
                } else {
                  clearAutoWalk();
                  showNavFeedback('Route obstructed — stopped safely');
                }
              } else {
                // Safe local recovery & clean stop without teleporting across the island
                if (isPositionBlocked(playerPos.x, playerPos.z)) {
                  recoverToNearestWalkable(3.5);
                }
                clearAutoWalk();
                showNavFeedback('Stopped safely near obstacle');
              }
            }
          }

          const floorY = sampleWalkableY(playerPos.x, playerPos.z);
          if (floorY !== null) {
            playerPos.y = THREE.MathUtils.lerp(playerPos.y, floorY, Math.min(1, dt * 14));
          }

          const targetRot = Math.atan2(dirX, dirZ);
          let diff = targetRot - playerRotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          playerRotY += diff * Math.min(1, dt * 11);

          const safeDt = Math.max(0.001, dt);
          const actualSpeed = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / safeDt;
          smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, actualSpeed, Math.min(1, dt * 12));
          avatar.setMoveSpeed(smoothMoveSpeed);

          avatar.root.position.copy(playerPos);
          avatar.root.rotation.set(0, playerRotY, 0);
          if (smoothMoveSpeed > 0.12) {
            if (avatar.getMode() !== 'walk') avatar.setMode('walk');
          } else if (avatar.getMode() !== 'idle') {
            avatar.setMode('idle');
          }
        }
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.025, playerPos.z);
      } else if (effInputLen > 0.05 && !activeModal) {
        careAnimTimer = 0;
        const prevX = playerPos.x;
        const prevZ = playerPos.z;
        const nx = inX / Math.max(1, effInputLen);
        const nz = inZ / Math.max(1, effInputLen);

        const yawRef = camYaw;
        const sinY = Math.sin(yawRef);
        const cosY = Math.cos(yawRef);
        const worldDirX = nx * cosY + nz * sinY;
        const worldDirZ = -nx * sinY + nz * cosY;

        const speed = isRunning ? 3.35 : 1.95;
        const slide = tryMoveWithSlide(playerPos.x, playerPos.z, worldDirX, worldDirZ, speed * dt, PLAYER_RADIUS);
        if (slide.moved) {
          playerPos.x = slide.x;
          playerPos.z = slide.z;
        } else if (isPositionBlocked(playerPos.x, playerPos.z)) {
          // Gently unstick Sishna to the nearest valid walkable tile if ever wedged
          recoverToNearestWalkable(2.5);
        }

        const floorY = sampleWalkableY(playerPos.x, playerPos.z);
        if (floorY !== null) {
          playerPos.y = THREE.MathUtils.lerp(playerPos.y, floorY, Math.min(1, dt * 14));
        }

        const targetRot = Math.atan2(worldDirX, worldDirZ);
        let diff = targetRot - playerRotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        playerRotY += diff * Math.min(1, dt * 10);

        const safeDt = Math.max(0.001, dt);
        const actualSpeed = Math.hypot(playerPos.x - prevX, playerPos.z - prevZ) / safeDt;
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, actualSpeed, Math.min(1, dt * 12));
        avatar.setMoveSpeed(smoothMoveSpeed);

        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        if (smoothMoveSpeed > 0.12) {
          if (avatar.getMode() !== 'walk') avatar.setMode('walk');
        } else if (avatar.getMode() !== 'idle') {
          avatar.setMode('idle');
        }
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.025, playerPos.z);
      } else {
        smoothMoveSpeed = THREE.MathUtils.lerp(smoothMoveSpeed, 0, Math.min(1, dt * 14));
        avatar.setMoveSpeed(0);
        avatar.root.position.copy(playerPos);
        avatar.root.rotation.set(0, playerRotY, 0);
        if (careAnimTimer > 0) {
          if (avatar.getMode() !== 'pet_horse') avatar.setMode('pet_horse');
        } else if (avatar.getMode() !== 'idle') {
          avatar.setMode('idle');
        }
        contactShadow.visible = true;
        contactShadow.position.set(playerPos.x, playerPos.y + 0.025, playerPos.z);
      }

      // 2B. Surface-aware footsteps when Sishna walks on foot
      if (!mountedHorse && !isSeated && !boardedBoat && !binocularView && smoothMoveSpeed > 0.45) {
        footstepTimer -= dt;
        if (footstepTimer <= 0) {
          const spSurf = sampleSunsetPierSurface(playerPos.x, playerPos.z);
          const hlSurf = sampleHiddenLagoonSurface(playerPos.x, playerPos.z);
          const brSurf = sampleBeachsideRestaurantSurface(playerPos.x, playerPos.z);
          const vpSurf = sampleIslandViewpointSurface(playerPos.x, playerPos.z);
          const surf: 'stone' | 'wood' | 'grass' | 'sand' =
            spSurf ??
            hlSurf ??
            brSurf ??
            vpSurf ??
            (playerPos.x < -56 && playerPos.z > -54
              ? 'sand'
              : playerPos.z > 8 || Math.abs(playerPos.z + 20.8) < 2.2
                ? 'wood'
                : 'stone');
          horseAudioHooks.onFootstep?.(surf);
          footstepTimer = smoothMoveSpeed > 2.4 ? 0.34 : 0.48;
        }
      } else {
        footstepTimer = 0.14;
      }

      // 3. Find nearest interactable & nearest horse
      let best: HarbourInteractable | null = null;
      let bestDist = Infinity;
      let bestHorse: InteractiveHorseHandle | null = null;
      let bestHorseDist = Infinity;
      if (!isSeated && !boardedBoat && !mountedHorse && !mountTransition && !activeModal && !binocularView) {
        for (const h of horses) {
          const hd = Math.hypot(playerPos.x - h.position.x, playerPos.z - h.position.z);
          if (hd <= 3.3 && hd < bestHorseDist) {
            bestHorse = h;
            bestHorseDist = hd;
          }
        }
        for (const item of interactables) {
          if (item.kind === 'horse') continue;
          const d = Math.hypot(playerPos.x - item.position.x, playerPos.z - item.position.z);
          if (d <= item.radius && d < bestDist) {
            best = item;
            bestDist = d;
          }
        }
      }
      nearestHorse = bestHorse;
      nearestInteractable = best;

      // 4. Smooth Camera Update (Binocular Scenic Look, Third-Person Follow, OR Aerial Overview)
      const targetFov = binocularView ? binocularView.fov : 50;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 8));
        camera.updateProjectionMatrix();
      }

      if (binocularView) {
        // Optional WASD / Arrow panning while looking through binoculars
        if (Math.abs(inX) > 0.05) {
          binocularView.yaw = THREE.MathUtils.clamp(
            binocularView.yaw - inX * dt * 0.95,
            binocularView.baseYaw - 1.35,
            binocularView.baseYaw + 1.35
          );
        }
        if (Math.abs(inZ) > 0.05) {
          binocularView.pitch = THREE.MathUtils.clamp(
            binocularView.pitch - inZ * dt * 0.65,
            -0.38,
            0.22
          );
        }
        tmpDesiredCam.copy(binocularView.origin);
        const dirX = Math.sin(binocularView.yaw) * Math.cos(binocularView.pitch);
        const dirY = Math.sin(binocularView.pitch);
        const dirZ = Math.cos(binocularView.yaw) * Math.cos(binocularView.pitch);
        tmpDesiredLook.set(
          binocularView.origin.x + dirX * 40,
          binocularView.origin.y + dirY * 40,
          binocularView.origin.z + dirZ * 40
        );
        avatar.root.visible = false;
      } else {
        if (isActive && !avatar.root.visible) avatar.root.visible = true;
        if (cameraMode === 'aerial') {
          tmpDesiredCam.set(
            aerialTarget.x + Math.sin(aerialYaw) * Math.cos(aerialPitch) * aerialDist,
            aerialTarget.y + Math.sin(aerialPitch) * aerialDist,
            aerialTarget.z + Math.cos(aerialYaw) * Math.cos(aerialPitch) * aerialDist
          );
          tmpDesiredLook.copy(aerialTarget);
        } else {
          const effDist = mountedHorse ? Math.max(camDist, 6.2) : camDist;
          const lookY = playerPos.y + (mountedHorse ? 1.55 : isSeated ? 0.95 : 1.42);
          tmpDesiredCam.set(
            playerPos.x + Math.sin(camYaw) * Math.cos(camPitch) * effDist,
            Math.max(1.5, lookY + Math.sin(camPitch) * effDist + 0.35),
            playerPos.z + Math.cos(camYaw) * Math.cos(camPitch) * effDist
          );
          tmpDesiredLook.set(playerPos.x, lookY, playerPos.z);
        }
      }

      const camLerp = Math.min(1, dt * (binocularView ? 11.0 : 7.5));
      camCurrentPos.lerp(tmpDesiredCam, camLerp);
      camCurrentLook.lerp(tmpDesiredLook, camLerp);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLook);

      // 5. Project all 10 Destination Markers + Sishna's live pin when in Aerial View
      if (cameraMode === 'aerial') {
        camera.updateMatrixWorld();
        for (let i = 0; i < AERIAL_DESTINATIONS.length; i++) {
          const d = AERIAL_DESTINATIONS[i];
          tmpProjVec.set(d.x, d.y, d.z).project(camera);
          const inFront = tmpProjVec.z >= -1 && tmpProjVec.z <= 1;
          const sx = (tmpProjVec.x + 1) * 0.5;
          const sy = (1 - tmpProjVec.y) * 0.5;
          aerialMarkers[i].screenX = sx;
          aerialMarkers[i].screenY = sy;
          aerialMarkers[i].visible = inFront && sx >= 0.04 && sx <= 0.96 && sy >= 0.08 && sy <= 0.92;
        }
        tmpProjVec.set(playerPos.x, playerPos.y + 2.2, playerPos.z).project(camera);
        const pInFront = tmpProjVec.z >= -1 && tmpProjVec.z <= 1;
        aerialPlayerPin.screenX = (tmpProjVec.x + 1) * 0.5;
        aerialPlayerPin.screenY = (1 - tmpProjVec.y) * 0.5;
        aerialPlayerPin.visible =
          pInFront &&
          aerialPlayerPin.screenX >= 0.03 &&
          aerialPlayerPin.screenX <= 0.97 &&
          aerialPlayerPin.screenY >= 0.07 &&
          aerialPlayerPin.screenY <= 0.93;
      } else {
        aerialPlayerPin.visible = false;
        for (let i = 0; i < aerialMarkers.length; i++) {
          aerialMarkers[i].visible = false;
        }
      }
    },

    getHUDState(): HarbourHUDState {
      const locationTitle =
        playerPos.x > 94.5 && playerPos.z > 3.5
          ? 'SUNSET PIER'
          : playerPos.x > 74.0 && playerPos.z <= -22.5 && playerPos.z >= -61.5
            ? 'HIDDEN LAGOON'
            : playerPos.x > 52.0 && playerPos.z > -30.0
              ? 'BEACHSIDE RESTAURANT'
              : playerPos.x < -51.5 && playerPos.z < -56.0
                ? 'ISLAND VIEWPOINT'
                : playerPos.x > 88.5 && playerPos.z < -52.0 && playerPos.z > -126.0
                  ? 'HORSE RIDING TRAIL'
                  : playerPos.x > 26.5 && playerPos.z < -84.0
                    ? 'TROPICAL FOREST'
                    : playerPos.z < -93.5 && Math.abs(playerPos.x) < 42
                      ? 'WATERFALL VALLEY'
                      : playerPos.z < -36 && playerPos.x > -34
                        ? 'PALM TREE RESORT'
                        : playerPos.x < -56
                          ? 'CRYSTAL BEACH'
                          : playerPos.x < -28 && playerPos.z < -12
                            ? 'RESORT–BEACH WALKWAY'
                            : 'ISLAND ARRIVAL HARBOUR';

      let binocularBearing = '';
      let binocularZoom = '';
      if (binocularView) {
        const deg = (((Math.atan2(Math.sin(binocularView.yaw), -Math.cos(binocularView.yaw)) * 180) / Math.PI) + 360) % 360;
        if (binocularView.label.includes('Sunset')) {
          binocularBearing = 'ESE · Golden Sunset Horizon';
        } else if (deg >= 200 && deg < 260) binocularBearing = 'SW · Crystal Beach & Sea Stacks';
        else if (deg >= 260 && deg < 310) binocularBearing = 'W · Turquoise Ocean Horizon';
        else if (deg >= 310 || deg < 25) binocularBearing = 'NW · Offshore Rock Islets';
        else if (deg >= 25 && deg < 115) binocularBearing = 'NE · Waterfall Valley Peaks';
        else binocularBearing = 'SE · Palm Tree Resort & Harbour';
        binocularZoom = `${(50 / Math.max(16, binocularView.fov)).toFixed(1)}×`;
      }

      return {
        locationTitle,
        zoneName: getHarbourZoneName(playerPos.x, playerPos.z),
        nearestInteractable: nearestInteractable
          ? {
              id: nearestInteractable.id,
              kind: nearestInteractable.kind,
              label: nearestInteractable.label,
              actionVerb: nearestInteractable.actionVerb,
            }
          : null,
        nearestHorse: nearestHorse
          ? {
              id: nearestHorse.id,
              name: nearestHorse.name,
              coatLabel: nearestHorse.coatLabel,
              bondLevel: nearestHorse.bondLevel,
              isFollowing: nearestHorse.isFollowing,
            }
          : null,
        isMounted: mountedHorse !== null,
        mountedHorseName: mountedHorse ? mountedHorse.name : '',
        mountedHorseCoat: mountedHorse ? mountedHorse.coatLabel : '',
        ridingGait,
        isMountingTransition: mountTransition !== null,
        isSeated,
        seatedLabel,
        seatedTableId,
        servedDishLabel,
        isOnBoat: boardedBoat !== null,
        boardedBoatName: boardedBoat ? boardedBoat.name : '',
        isUsingBinoculars: binocularView !== null,
        binocularLabel: binocularView ? binocularView.label : '',
        binocularZoom,
        binocularBearing,
        activeModal,
        ticketIssued,
        selectedDestination,
        playerPos: {
          x: Number(playerPos.x.toFixed(2)),
          y: Number(playerPos.y.toFixed(2)),
          z: Number(playerPos.z.toFixed(2)),
        },
        isRunning: touchRun || keys.has('ShiftLeft') || keys.has('ShiftRight'),
        isAutoWalking: activePath.length > 0,
        autoWalkLabel,
        navFeedback,
        cameraMode,
        aerialMarkers,
        aerialPlayerPin,
        selectedAerialDest,
      };
    },

    triggerInteract: handleTriggerInteract,

    setActiveModal(modal: HarbourModalKind) {
      activeModal = modal;
    },

    issueTicket(destination: string) {
      selectedDestination = destination;
      ticketIssued = true;
    },

    setMoveInput(x: number, z: number, run = false) {
      touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
      touchMoveZ = THREE.MathUtils.clamp(z, -1, 1);
      touchRun = run;
    },

    adjustCameraOrbit(dx: number, dy: number) {
      if (binocularView) {
        binocularView.yaw = THREE.MathUtils.clamp(
          binocularView.yaw - dx * 0.0032,
          binocularView.baseYaw - 1.35,
          binocularView.baseYaw + 1.35
        );
        binocularView.pitch = THREE.MathUtils.clamp(
          binocularView.pitch - dy * 0.0026,
          -0.38,
          0.22
        );
      } else if (cameraMode === 'aerial') {
        aerialYaw -= dx * 0.004;
        aerialPitch = THREE.MathUtils.clamp(aerialPitch + dy * 0.004, 0.38, 1.42);
      } else {
        camYaw -= dx * 0.0055;
        camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.0045, 0.08, 0.92);
      }
    },

    adjustCameraZoom(delta: number) {
      if (binocularView) {
        binocularView.fov = THREE.MathUtils.clamp(binocularView.fov + delta * 0.015, 22, 46);
      } else if (cameraMode === 'aerial') {
        aerialDist = THREE.MathUtils.clamp(aerialDist + delta * 0.035, 45, 340);
      } else {
        camDist = THREE.MathUtils.clamp(camDist + delta * 0.005, 2.6, 16.0);
      }
    },

    teleportPlayer(x: number, z: number, rotY?: number) {
      clearAutoWalk();
      isSeated = false;
      seatedLabel = '';
      seatedTableId = '';
      servedDishLabel = '';
      boardedBoat = null;
      binocularView = null;
      if (mountedHorse) {
        mountedHorse.isMounted = false;
        mountedHorse = null;
      }
      mountTransition = null;
      activeModal = null;
      const fy = sampleWalkableY(x, z);
      playerPos.set(x, fy ?? PLAZA_Y, z);
      if (typeof rotY === 'number') playerRotY = rotY;
      if (activeAvatar) {
        activeAvatar.root.visible = true;
        activeAvatar.root.position.copy(playerPos);
        activeAvatar.root.rotation.set(0, playerRotY, 0);
        activeAvatar.setMode('idle');
      }
      contactShadow.visible = true;
      contactShadow.position.set(playerPos.x, playerPos.y + 0.025, playerPos.z);
    },

    interactWithId(id: string): boolean {
      const target = interactables.find((it) => it.id === id);
      if (!target) return false;
      return executeInteraction(target);
    },

    performHorseAction,

    setHorseGait(gait: HorseGait) {
      ridingGait = gait;
      showNavFeedback(`Riding Gait: ${gait.charAt(0).toUpperCase() + gait.slice(1)}`);
    },

    dismountHorse: startDismountHorse,

    isRidingHorse: () => Boolean(mountedHorse || mountTransition),

    exitBinoculars,

    orderRestaurantDish(dishId: RestaurantDishId): boolean {
      const dishNames: Record<RestaurantDishId, string> = {
        tender_coconut: 'Chilled Tender Coconut',
        seafood_platter: 'Grilled Island Seafood Platter',
        fruit_bowl: 'Tropical Fruit & Mango Bowl',
        hibiscus_mocktail: 'Sunset Hibiscus Mocktail',
        coastal_curry: 'Kerala Coastal Curry & Rice',
      };
      const name = dishNames[dishId];
      const targetTable = seatedTableId || 'br_in_4s_center';
      serveDishAtTable(targetTable, dishId);
      servedDishLabel = name;
      activeModal = null;
      showNavFeedback(`🍽️ Serving ${name} — Enjoy your oceanfront meal!`);
      return true;
    },

    setHorseAudioHooks(hooks: HorseAudioHooks) {
      horseAudioHooks = hooks;
    },

    setSunsetAtmosphere(blend: number) {
      const b = THREE.MathUtils.clamp(blend, 0, 1);
      // Sky dome gradient: bright tropical day <-> golden-hour tropical sunset!
      mats.skyMat.uniforms.uZenith.value
        .setHex(0x1464bd)
        .lerp(new THREE.Color(0x2d2c5e), b);
      mats.skyMat.uniforms.uMidSky.value
        .setHex(0x4eb0ec)
        .lerp(new THREE.Color(0xd86b68), b);
      mats.skyMat.uniforms.uHorizon.value
        .setHex(0xbce8fa)
        .lerp(new THREE.Color(0xff9c42), b);
      mats.skyMat.uniforms.uSunDir.value
        .set(0.45, 0.56, -0.68)
        .lerp(new THREE.Vector3(0.84, 0.14, 0.52), b)
        .normalize();

      // Ocean shader horizon & sun reflection direction
      mats.oceanMat.uniforms.uHorizonColor.value
        .setHex(0x82cff2)
        .lerp(new THREE.Color(0xf09c5a), b);
      mats.oceanMat.uniforms.uSunDir.value
        .set(-0.48, 0.64, -0.58)
        .lerp(new THREE.Vector3(0.84, 0.18, 0.52), b)
        .normalize();
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      for (const h of horses) h.dispose();
      destMarker.dispose();
      contactShadow.geometry.dispose();
      (contactShadow.material as THREE.Material).dispose();
      mats.dispose();
      waterfallMat.dispose();
      poolWaterMat.dispose();
      valleyWaterfallMat.dispose();
      valleyWaterMat.dispose();
      lagoonWaterMat.dispose();
      lagoonWaterfallMat.dispose();
      riverWaterMat.dispose();
    },
  };
}
