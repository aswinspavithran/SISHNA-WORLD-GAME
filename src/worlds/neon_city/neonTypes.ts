import * as THREE from 'three';

export type NeonCitySpawnLocation =
  | 'neon_downtown'
  | 'shopping_district'
  | 'residential_tower_zone'
  | 'racing_circuit'
  | 'rooftop_lounge'
  | 'futuristic_park'
  | 'vehicle_garage'
  | 'night_street'
  | 'entertainment_plaza'
  | 'skybridge_district';

export interface NeonCityBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface NeonCityCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type NeonArcadeGameId = 'cyber_racer' | 'neon_rhythm' | 'vr_arena';

export type NeonInteractionKind =
  | 'sit'
  | 'info_kiosk'
  | 'shopping_mall'
  | 'rooftop_cafe'
  | 'night_street_cafe'
  | 'vehicle_garage_hub'
  | 'ev_charging'
  | 'arcade_cyber_racer'
  | 'arcade_neon_rhythm'
  | 'arcade_vr_arena'
  | 'arcade_prize'
  | 'stage_dance'
  | 'drive_race_car'
  | 'board_water_taxi'
  | 'sky_lift'
  | 'telescope_view';

export type NeonModalKind =
  | null
  | 'info_kiosk'
  | 'shopping_mall'
  | 'rooftop_cafe'
  | 'night_street_cafe'
  | 'vehicle_garage_hub'
  | 'ev_charging'
  | 'arcade_cyber_racer'
  | 'arcade_neon_rhythm'
  | 'arcade_vr_arena'
  | 'arcade_prize';

export interface NeonCityInteractable {
  id: string;
  kind: NeonInteractionKind;
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  targetPosition?: THREE.Vector3;
  viewOrigin?: THREE.Vector3;
  viewLookAt?: THREE.Vector3;
  vehicleIndex?: number;
}

export interface NeonCityAerialMarker {
  id: NeonCitySpawnLocation;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface NeonCityHUDState {
  locationTitle: string;
  zoneName: string;
  nearestInteractable: {
    id: string;
    kind: NeonInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  isDancing: boolean;
  isDrivingCar: boolean;
  carName: string;
  carSpeedKmh: number;
  lapTimeSec: number;
  bestLapSec: number | null;
  lapCount: number;
  isRidingBoat: boolean;
  boatSpeedKts: number;
  isViewingTelescope: boolean;
  activeModal: NeonModalKind;
  neonCredits: number;
  evChargeReady: boolean;
  lastPurchaseLabel: string;
  lastRefreshmentLabel: string;
  lastArcadeResult: string;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: NeonCityAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: NeonCitySpawnLocation | null;
}

export interface NeonCityPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  skyscraperTex: THREE.Texture;
  modernTex: THREE.Texture;
  palaceTex: THREE.Texture;
}

export interface NeonCityZoneDef {
  id: NeonCitySpawnLocation;
  index: number;
  label: string;
  title: string;
  spawnX: number;
  spawnZ: number;
  spawnY?: number;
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
 * Authoritative spatial coordinates for all 10 verified Neon City locations
 * matching the uploaded Neon City Master Map (assets/explore/neon_city_map_ref.png).
 */
export const NEON_CITY_ZONES: NeonCityZoneDef[] = [
  {
    id: 'neon_downtown',
    index: 1,
    label: 'Neon Downtown',
    title: 'NEON DOWNTOWN',
    spawnX: 0,
    spawnZ: 14,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 16,
    aerialZ: -8,
    aerialFocusDist: 64,
    walkX: 0,
    walkZ: 12,
  },
  {
    id: 'shopping_district',
    index: 2,
    label: 'Shopping District',
    title: 'SHOPPING DISTRICT',
    spawnX: -46,
    spawnZ: 16,
    spawnRotY: -Math.PI * 0.65,
    camYaw: 0.4,
    aerialX: -58,
    aerialY: 10,
    aerialZ: 7,
    aerialFocusDist: 56,
    walkX: -48,
    walkZ: 16,
  },
  {
    id: 'residential_tower_zone',
    index: 3,
    label: 'Residential Tower Zone',
    title: 'RESIDENTIAL TOWER ZONE',
    spawnX: -62,
    spawnZ: -36,
    spawnRotY: -Math.PI * 0.75,
    camYaw: 0.35,
    aerialX: -72,
    aerialY: 14,
    aerialZ: -46,
    aerialFocusDist: 60,
    walkX: -64,
    walkZ: -38,
  },
  {
    id: 'racing_circuit',
    index: 4,
    label: 'Racing Circuit',
    title: 'RACING CIRCUIT',
    spawnX: 44,
    spawnZ: -26,
    spawnRotY: Math.PI * 0.75,
    camYaw: -0.4,
    aerialX: 60,
    aerialY: 10,
    aerialZ: -40,
    aerialFocusDist: 72,
    walkX: 46,
    walkZ: -26,
  },
  {
    id: 'rooftop_lounge',
    index: 5,
    label: 'Rooftop Lounge',
    title: 'ROOFTOP LOUNGE',
    spawnX: -30,
    spawnZ: -54,
    spawnY: 8.0,
    spawnRotY: 0,
    camYaw: Math.PI,
    aerialX: -30,
    aerialY: 12,
    aerialZ: -56,
    aerialFocusDist: 48,
    walkX: -30,
    walkZ: -38,
  },
  {
    id: 'futuristic_park',
    index: 6,
    label: 'Futuristic Park',
    title: 'FUTURISTIC PARK',
    spawnX: 30,
    spawnZ: 8,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.45,
    aerialX: 44,
    aerialY: 8,
    aerialZ: 1,
    aerialFocusDist: 54,
    walkX: 32,
    walkZ: 8,
  },
  {
    id: 'vehicle_garage',
    index: 7,
    label: 'Vehicle Garage',
    title: 'VEHICLE GARAGE',
    spawnX: 74,
    spawnZ: 18,
    spawnRotY: Math.PI * 0.65,
    camYaw: -0.45,
    aerialX: 88,
    aerialY: 9,
    aerialZ: 12,
    aerialFocusDist: 54,
    walkX: 76,
    walkZ: 16,
  },
  {
    id: 'night_street',
    index: 8,
    label: 'Night Street',
    title: 'NIGHT STREET',
    spawnX: -58,
    spawnZ: 38,
    spawnRotY: -Math.PI * 0.25,
    camYaw: Math.PI * 0.85,
    aerialX: -72,
    aerialY: 8,
    aerialZ: 43,
    aerialFocusDist: 56,
    walkX: -60,
    walkZ: 40,
  },
  {
    id: 'entertainment_plaza',
    index: 9,
    label: 'Entertainment Plaza',
    title: 'ENTERTAINMENT PLAZA',
    spawnX: -11,
    spawnZ: 36,
    spawnRotY: 0,
    camYaw: Math.PI,
    aerialX: -11,
    aerialY: 10,
    aerialZ: 48,
    aerialFocusDist: 56,
    walkX: -11,
    walkZ: 38,
  },
  {
    id: 'skybridge_district',
    index: 10,
    label: 'Skybridge District',
    title: 'SKYBRIDGE DISTRICT',
    spawnX: 52,
    spawnZ: 38,
    spawnY: 9.0,
    spawnRotY: -Math.PI * 0.75,
    camYaw: 0.45,
    aerialX: 52,
    aerialY: 14,
    aerialZ: 38,
    aerialFocusDist: 56,
    walkX: 46,
    walkZ: 24,
  },
];

export const NEON_CITY_ZONE_BY_ID = new Map<NeonCitySpawnLocation, NeonCityZoneDef>(
  NEON_CITY_ZONES.map((z) => [z.id, z])
);

const LEGACY_ID_MAP: Record<string, NeonCitySpawnLocation> = {
  cyber_entertainment_district: 'entertainment_plaza',
  neon_harbour: 'night_street',
  skybridge_observation_deck: 'skybridge_district',
  underground_cyber_metro: 'vehicle_garage',
};

export function resolveNeonCitySpawnId(subId: string): NeonCitySpawnLocation | null {
  if (NEON_CITY_ZONE_BY_ID.has(subId as NeonCitySpawnLocation)) {
    return subId as NeonCitySpawnLocation;
  }
  return LEGACY_ID_MAP[subId] ?? null;
}
