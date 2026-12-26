import * as THREE from 'three';

export type UnderwaterSpawnLocation =
  | 'submarine_station'
  | 'underwater_arrival_station'
  | 'coral_kingdom'
  | 'underwater_city'
  | 'pearl_palace'
  | 'marine_life_sanctuary'
  | 'deep_ocean_zone'
  | 'coral_garden'
  | 'sunken_ruins'
  | 'ocean_observatory';

export interface UnderwaterBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface UnderwaterCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type UnderwaterInteractionKind =
  | 'board_submarine'
  | 'board_pod'
  | 'sit'
  | 'info_sign'
  | 'statue_inspect'
  | 'pearl_relic'
  | 'observatory_vista';

export type UnderwaterModalKind = null | 'info_sign' | 'statue_inspect' | 'pearl_relic';

export interface UnderwaterInteractable {
  id: string;
  kind: UnderwaterInteractionKind;
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  vehicleId?: string;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  viewOrigin?: THREE.Vector3;
  viewLookAt?: THREE.Vector3;
}

export interface UnderwaterAerialMarker {
  id: UnderwaterSpawnLocation;
  index: number;
  label: string;
  isAboveWater: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface UnderwaterHUDState {
  locationTitle: string;
  zoneName: string;
  depthMeters: number; // Positive = above water (m), Negative = underwater depth (m)
  isAboveWater: boolean;
  inDeepOcean: boolean;
  nearestInteractable: {
    id: string;
    kind: UnderwaterInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  isPilotingSub: boolean;
  activeSubLabel: string;
  subSpeedKnots: number;
  isDivingAutopilot: boolean;
  isViewingVista: boolean;
  activeModal: UnderwaterModalKind;
  pearlsDiscovered: number;
  totalPearls: number;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: UnderwaterAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: UnderwaterSpawnLocation | null;
}

export interface UnderwaterPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface UnderwaterZoneDef {
  id: UnderwaterSpawnLocation;
  index: number;
  label: string;
  title: string;
  isAboveWater: boolean;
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
  subDockX: number;
  subDockY: number;
  subDockZ: number;
}

/**
 * Authoritative geographical layout matching the Original Underwater World Master Map.
 *
 * CRITICAL GEOGRAPHICAL RULE:
 *   y = 0.0 is the Ocean Surface.
 *   ONLY Location 07 (Submarine Station) is ABOVE WATER on a small natural island (y = +1.8m).
 *   ALL OTHER 9 LOCATIONS (01-06, 08-10) are BENEATH THE OCEAN SURFACE (y = -9.5m to -22.5m).
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-96 .. +96]
 *   Z: North (-) to South (+) [-68 .. +72]
 */
export const UNDERWATER_ZONES: UnderwaterZoneDef[] = [
  {
    id: 'underwater_arrival_station',
    index: 1,
    label: 'Underwater Arrival Station',
    title: '01 · UNDERWATER ARRIVAL STATION',
    isAboveWater: false,
    spawnX: -66,
    spawnZ: 31,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -66,
    aerialY: -8,
    aerialZ: 24,
    aerialFocusDist: 54,
    walkX: -66,
    walkZ: 30,
    subDockX: -62,
    subDockY: -10.5,
    subDockZ: 38,
  },
  {
    id: 'coral_kingdom',
    index: 2,
    label: 'Coral Kingdom',
    title: '02 · CORAL KINGDOM',
    isAboveWater: false,
    spawnX: -58,
    spawnZ: -33,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -58,
    aerialY: -5,
    aerialZ: -44,
    aerialFocusDist: 56,
    walkX: -58,
    walkZ: -34,
    subDockX: -48,
    subDockY: -8.5,
    subDockZ: -32,
  },
  {
    id: 'underwater_city',
    index: 3,
    label: 'Underwater City',
    title: '03 · UNDERWATER CITY',
    isAboveWater: false,
    spawnX: -28,
    spawnZ: 3,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -28,
    aerialY: -7,
    aerialZ: -8,
    aerialFocusDist: 58,
    walkX: -28,
    walkZ: 2,
    subDockX: -22,
    subDockY: -9.5,
    subDockZ: 8,
  },
  {
    id: 'pearl_palace',
    index: 4,
    label: 'Pearl Palace',
    title: '04 · PEARL PALACE',
    isAboveWater: false,
    spawnX: 2,
    spawnZ: -33,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 2,
    aerialY: -3,
    aerialZ: -46,
    aerialFocusDist: 62,
    walkX: 2,
    walkZ: -34,
    subDockX: 2,
    subDockY: -7.5,
    subDockZ: -26,
  },
  {
    id: 'marine_life_sanctuary',
    index: 5,
    label: 'Marine Life Sanctuary',
    title: '05 · MARINE LIFE SANCTUARY',
    isAboveWater: false,
    spawnX: 50,
    spawnZ: -26,
    spawnRotY: Math.PI * 0.85,
    camYaw: -0.25,
    aerialX: 54,
    aerialY: -7,
    aerialZ: -34,
    aerialFocusDist: 58,
    walkX: 52,
    walkZ: -28,
    subDockX: 44,
    subDockY: -8.5,
    subDockZ: -22,
  },
  {
    id: 'deep_ocean_zone',
    index: 6,
    label: 'Deep Ocean Zone',
    title: '06 · DEEP OCEAN ZONE',
    isAboveWater: false,
    spawnX: 72,
    spawnZ: 2,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.45,
    aerialX: 80,
    aerialY: -16,
    aerialZ: -2,
    aerialFocusDist: 56,
    walkX: 74,
    walkZ: 0,
    subDockX: 70,
    subDockY: -17.5,
    subDockZ: -8,
  },
  {
    id: 'submarine_station',
    index: 7,
    label: 'Submarine Station (Island)',
    title: '07 · SUBMARINE STATION · SURFACE ISLAND',
    isAboveWater: true,
    spawnX: -28,
    spawnZ: 58,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -28,
    aerialY: 5,
    aerialZ: 54,
    aerialFocusDist: 50,
    walkX: -28,
    walkZ: 57,
    subDockX: -39,
    subDockY: -0.35,
    subDockZ: 57,
  },
  {
    id: 'coral_garden',
    index: 8,
    label: 'Coral Garden',
    title: '08 · CORAL GARDEN',
    isAboveWater: false,
    spawnX: 6,
    spawnZ: 36,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 6,
    aerialY: -9,
    aerialZ: 26,
    aerialFocusDist: 54,
    walkX: 6,
    walkZ: 35,
    subDockX: -4,
    subDockY: -10.5,
    subDockZ: 36,
  },
  {
    id: 'sunken_ruins',
    index: 9,
    label: 'Sunken Ruins',
    title: '09 · SUNKEN RUINS',
    isAboveWater: false,
    spawnX: 40,
    spawnZ: 15,
    spawnRotY: Math.PI * 0.85,
    camYaw: -0.2,
    aerialX: 44,
    aerialY: -8,
    aerialZ: 6,
    aerialFocusDist: 54,
    walkX: 42,
    walkZ: 13,
    subDockX: 34,
    subDockY: -10.0,
    subDockZ: 14,
  },
  {
    id: 'ocean_observatory',
    index: 10,
    label: 'Ocean Observatory',
    title: '10 · OCEAN OBSERVATORY',
    isAboveWater: false,
    spawnX: 56,
    spawnZ: 42,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 66,
    aerialY: -7,
    aerialZ: 42,
    aerialFocusDist: 54,
    walkX: 58,
    walkZ: 42,
    subDockX: 54,
    subDockY: -8.5,
    subDockZ: 32,
  },
];

export const UNDERWATER_ZONE_BY_ID = new Map<UnderwaterSpawnLocation, UnderwaterZoneDef>(
  UNDERWATER_ZONES.map((z) => [z.id, z])
);

export function resolveUnderwaterSpawnId(subId: string): UnderwaterSpawnLocation | null {
  if (UNDERWATER_ZONE_BY_ID.has(subId as UnderwaterSpawnLocation)) {
    return subId as UnderwaterSpawnLocation;
  }
  return null;
}
