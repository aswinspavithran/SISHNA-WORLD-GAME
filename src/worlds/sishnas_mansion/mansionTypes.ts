import * as THREE from 'three';

export type MansionSpawnLocation =
  | 'grand_mansion_entrance'
  | 'main_mansion'
  | 'front_garden'
  | 'swimming_pool'
  | 'poolside_lounge'
  | 'flower_garden'
  | 'outdoor_dining_area'
  | 'private_gazebo'
  | 'walking_garden'
  | 'backyard_recreation_area';

export type MansionLightingMood = 'twilight' | 'daylight' | 'sunset';

export interface MansionBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface MansionCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type MansionInteractionKind =
  | 'sit'
  | 'gate_toggle'
  | 'door_toggle'
  | 'mansion_interior'
  | 'wardrobe_open'
  | 'yacht_board'
  | 'car_drive'
  | 'dine'
  | 'firepit'
  | 'kick_ball'
  | 'pool_relax'
  | 'pool_swim'
  | 'tv_interact'
  | 'kitchen_action'
  | 'bathroom_use'
  | 'light_fan_toggle'
  | 'appliance_toggle'
  | 'floor_transition'
  | 'family_talk';

export type MansionModalKind = null | 'mansion_interior' | 'estate_guide';

export interface MansionInteractable {
  id: string;
  kind: MansionInteractionKind;
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  gateId?: string;
  familyMemberId?: 'swapna' | 'mohanan' | 'sahishna';
}

export interface MansionAerialMarker {
  id: MansionSpawnLocation;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface MansionHUDState {
  locationTitle: string;
  zoneName: string;
  zoneBannerText: string;
  zoneBannerVisible: boolean;
  elevationMeters: number;
  lightingMood: MansionLightingMood;
  nearestInteractable: {
    id: string;
    kind: MansionInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  isAboardYacht: boolean;
  yachtSpeedKnots: number;
  yachtNearDock: boolean;
  isDrivingCar: boolean;
  carSpeedKmh: number;
  harbourGateOpen: boolean;
  mainGateOpen: boolean;
  mansionDoorOpen: boolean;
  goalsScored: number;
  activeModal: MansionModalKind;
  activeInteriorRoomId: string;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: MansionAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: MansionSpawnLocation | null;
  familyDialogue?: {
    memberId: 'swapna' | 'mohanan' | 'sahishna';
    speaker: string;
    roleLabel: string;
    portraitPath: string;
    text: string;
    isFirstMeeting: boolean;
    firstMeetingStep?: number;
    topics: Array<{ label: string; isCompleteIntro?: boolean }>;
    activeTopicIndex: number;
  } | null;
  familyMembers?: Array<{
    id: 'swapna' | 'mohanan' | 'sahishna';
    loaded: boolean;
    anim: string;
    expression: string;
    pos: { x: number; y: number; z: number };
  }>;
}

export interface MansionPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface MansionZoneDef {
  id: MansionSpawnLocation;
  index: number;
  label: string;
  title: string;
  spawnX: number;
  spawnZ: number;
  spawnRotY: number;
  camYaw: number;
  aerialX: number;
  aerialY: number;
  aerialZ: number;
  aerialFocusDist: number;
  walkX: number;
  walkZ: number;
}

/**
 * Authoritative coordinates for all 10 Sishna's Mansion destinations
 * faithfully preserving the Original Sishna's Mansion Master Map geography.
 *
 * Coordinate frame (4x playable scale of the geographical overview):
 *   X: West (-) to East (+)   [-90 .. +90]
 *   Z: North (-) to South (+) [-72 .. +76]
 *   Y: Elevation above coastal ocean surface (0.0m = ocean)
 */
export const MANSION_ZONES: MansionZoneDef[] = [
  {
    id: 'grand_mansion_entrance',
    index: 1,
    label: 'Grand Mansion Entrance',
    title: '01 · GRAND MANSION ENTRANCE',
    spawnX: -2,
    spawnZ: 54,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -2,
    aerialY: 8,
    aerialZ: 48,
    aerialFocusDist: 44,
    walkX: -2,
    walkZ: 44,
  },
  {
    id: 'main_mansion',
    index: 2,
    label: 'Main Mansion',
    title: '02 · MAIN MANSION',
    spawnX: -2,
    spawnZ: 4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -2,
    aerialY: 16,
    aerialZ: -12,
    aerialFocusDist: 52,
    walkX: -2,
    walkZ: 2,
  },
  {
    id: 'front_garden',
    index: 3,
    label: 'Front Garden',
    title: '03 · FRONT GARDEN',
    spawnX: -2,
    spawnZ: 26,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -2,
    aerialY: 10,
    aerialZ: 16,
    aerialFocusDist: 44,
    walkX: -2,
    walkZ: 24,
  },
  {
    id: 'swimming_pool',
    index: 4,
    label: 'Swimming Pool',
    title: '04 · SWIMMING POOL',
    spawnX: 24,
    spawnZ: 14,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.45,
    aerialX: 36,
    aerialY: 10,
    aerialZ: 12,
    aerialFocusDist: 44,
    walkX: 25,
    walkZ: 12,
  },
  {
    id: 'poolside_lounge',
    index: 5,
    label: 'Poolside Lounge',
    title: '05 · POOLSIDE LOUNGE',
    spawnX: 36,
    spawnZ: -1,
    spawnRotY: Math.PI * 0.85,
    camYaw: -0.25,
    aerialX: 42,
    aerialY: 11,
    aerialZ: -6,
    aerialFocusDist: 40,
    walkX: 38,
    walkZ: -2,
  },
  {
    id: 'flower_garden',
    index: 6,
    label: 'Flower Garden',
    title: '06 · FLOWER GARDEN',
    spawnX: -32,
    spawnZ: 12,
    spawnRotY: -Math.PI * 0.5,
    camYaw: Math.PI * 0.45,
    aerialX: -42,
    aerialY: 10,
    aerialZ: 8,
    aerialFocusDist: 44,
    walkX: -36,
    walkZ: 12,
  },
  {
    id: 'outdoor_dining_area',
    index: 7,
    label: 'Outdoor Dining Area',
    title: '07 · OUTDOOR DINING AREA',
    spawnX: -34,
    spawnZ: -14,
    spawnRotY: -Math.PI * 0.65,
    camYaw: 0.45,
    aerialX: -44,
    aerialY: 12,
    aerialZ: -20,
    aerialFocusDist: 42,
    walkX: -38,
    walkZ: -16,
  },
  {
    id: 'private_gazebo',
    index: 8,
    label: 'Private Gazebo',
    title: '08 · PRIVATE GAZEBO',
    spawnX: 24,
    spawnZ: 36,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.42,
    aerialX: 32,
    aerialY: 10,
    aerialZ: 36,
    aerialFocusDist: 38,
    walkX: 26,
    walkZ: 36,
  },
  {
    id: 'walking_garden',
    index: 9,
    label: 'Walking Garden',
    title: '09 · WALKING GARDEN',
    spawnX: 26,
    spawnZ: -22,
    spawnRotY: Math.PI * 0.55,
    camYaw: -Math.PI * 0.4,
    aerialX: 36,
    aerialY: 12,
    aerialZ: -24,
    aerialFocusDist: 42,
    walkX: 34,
    walkZ: -24,
  },
  {
    id: 'backyard_recreation_area',
    index: 10,
    label: 'Backyard Recreation Area',
    title: '10 · BACKYARD RECREATION AREA',
    spawnX: 28,
    spawnZ: -44,
    spawnRotY: Math.PI * 0.42,
    camYaw: -Math.PI * 0.52,
    aerialX: 38,
    aerialY: 14,
    aerialZ: -46,
    aerialFocusDist: 48,
    walkX: 32,
    walkZ: -44,
  },
];

export const MANSION_ZONE_BY_ID = new Map<MansionSpawnLocation, MansionZoneDef>(
  MANSION_ZONES.map((z) => [z.id, z])
);

export function resolveMansionSpawnId(subId: string): MansionSpawnLocation | null {
  if (MANSION_ZONE_BY_ID.has(subId as MansionSpawnLocation)) {
    return subId as MansionSpawnLocation;
  }
  return null;
}
