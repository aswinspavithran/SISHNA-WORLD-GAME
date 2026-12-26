import * as THREE from 'three';

export type IceLandSpawnLocation =
  | 'snowfall_arrival_village'
  | 'ice_castle'
  | 'frozen_lake'
  | 'crystal_ice_palace'
  | 'snow_mountain_trail'
  | 'ice_sculpture_garden'
  | 'snow_village'
  | 'glacier_bridge'
  | 'frozen_waterfall'
  | 'northern_lights_viewpoint';

export interface IceBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface IceCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type IceInteractionKind =
  | 'sit'
  | 'info_sign'
  | 'ice_crystal'
  | 'viewpoint_vista'
  | 'sculpture_inspect';

export type IceModalKind = null | 'info_sign' | 'ice_crystal' | 'sculpture_inspect';

export interface IceInteractable {
  id: string;
  kind: IceInteractionKind;
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  viewOrigin?: THREE.Vector3;
  viewLookAt?: THREE.Vector3;
}

export interface IceAerialMarker {
  id: IceLandSpawnLocation;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface IceLandHUDState {
  locationTitle: string;
  zoneName: string;
  elevationMeters: number;
  nearestInteractable: {
    id: string;
    kind: IceInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  isViewingVista: boolean;
  activeModal: IceModalKind;
  crystalsDiscovered: number;
  totalCrystals: number;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: IceAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: IceLandSpawnLocation | null;
}

export interface IceLandPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface IceLandZoneDef {
  id: IceLandSpawnLocation;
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
 * Authoritative spatial coordinates for all 10 Ice Land locations
 * strictly preserving the original Ice Land Master Map geography.
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-105 .. +105]
 *   Z: North (-) to South (+) [-82 .. +82]
 *   Y: Vertical multi-level elevation (Glacier Chasm -6.5m -> Aurora Summit 21.0m)
 */
export const ICE_LAND_ZONES: IceLandZoneDef[] = [
  {
    id: 'snowfall_arrival_village',
    index: 1,
    label: 'Snowfall Arrival Village',
    title: '01 · SNOWFALL ARRIVAL VILLAGE',
    spawnX: -62,
    spawnZ: 56,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -62,
    aerialY: 8,
    aerialZ: 52,
    aerialFocusDist: 56,
    walkX: -62,
    walkZ: 52,
  },
  {
    id: 'ice_castle',
    index: 2,
    label: 'Ice Castle',
    title: '02 · ICE CASTLE',
    spawnX: 2,
    spawnZ: -38,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 2,
    aerialY: 22,
    aerialZ: -48,
    aerialFocusDist: 64,
    walkX: 2,
    walkZ: -39,
  },
  {
    id: 'frozen_lake',
    index: 3,
    label: 'Frozen Lake',
    title: '03 · FROZEN LAKE',
    spawnX: 14,
    spawnZ: -6,
    spawnRotY: -Math.PI * 0.5,
    camYaw: Math.PI * 0.5,
    aerialX: -2,
    aerialY: 9,
    aerialZ: -6,
    aerialFocusDist: 62,
    walkX: 6,
    walkZ: -8,
  },
  {
    id: 'crystal_ice_palace',
    index: 4,
    label: 'Crystal Ice Palace',
    title: '04 · CRYSTAL ICE PALACE',
    spawnX: 60,
    spawnZ: -29,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 60,
    aerialY: 22,
    aerialZ: -42,
    aerialFocusDist: 64,
    walkX: 60,
    walkZ: -31,
  },
  {
    id: 'snow_mountain_trail',
    index: 5,
    label: 'Snow Mountain Trail',
    title: '05 · SNOW MOUNTAIN TRAIL',
    spawnX: -58,
    spawnZ: -16,
    spawnRotY: Math.PI * 0.9,
    camYaw: 0.2,
    aerialX: -58,
    aerialY: 16,
    aerialZ: -20,
    aerialFocusDist: 56,
    walkX: -58,
    walkZ: -18,
  },
  {
    id: 'ice_sculpture_garden',
    index: 6,
    label: 'Ice Sculpture Garden',
    title: '06 · ICE SCULPTURE GARDEN',
    spawnX: 52,
    spawnZ: 4,
    spawnRotY: Math.PI * 0.65,
    camYaw: -0.65,
    aerialX: 62,
    aerialY: 12,
    aerialZ: -2,
    aerialFocusDist: 54,
    walkX: 54,
    walkZ: 2,
  },
  {
    id: 'snow_village',
    index: 7,
    label: 'Snow Village',
    title: '07 · SNOW VILLAGE',
    spawnX: 50,
    spawnZ: 36,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.45,
    aerialX: 58,
    aerialY: 11,
    aerialZ: 36,
    aerialFocusDist: 56,
    walkX: 54,
    walkZ: 36,
  },
  {
    id: 'glacier_bridge',
    index: 8,
    label: 'Glacier Bridge',
    title: '08 · GLACIER BRIDGE',
    spawnX: -22,
    spawnZ: 38,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 0,
    aerialY: 14,
    aerialZ: 38,
    aerialFocusDist: 58,
    walkX: 0,
    walkZ: 38,
  },
  {
    id: 'frozen_waterfall',
    index: 9,
    label: 'Frozen Waterfall',
    title: '09 · FROZEN WATERFALL',
    spawnX: -54,
    spawnZ: 22,
    spawnRotY: -Math.PI * 0.72,
    camYaw: 0.45,
    aerialX: -64,
    aerialY: 14,
    aerialZ: 14,
    aerialFocusDist: 56,
    walkX: -56,
    walkZ: 20,
  },
  {
    id: 'northern_lights_viewpoint',
    index: 10,
    label: 'Northern Lights Viewpoint',
    title: '10 · NORTHERN LIGHTS VIEWPOINT',
    spawnX: -48,
    spawnZ: -49,
    spawnRotY: Math.PI * 0.22,
    camYaw: -Math.PI * 0.78,
    aerialX: -48,
    aerialY: 27,
    aerialZ: -54,
    aerialFocusDist: 58,
    walkX: -48,
    walkZ: -51,
  },
];

export const ICE_LAND_ZONE_BY_ID = new Map<IceLandSpawnLocation, IceLandZoneDef>(
  ICE_LAND_ZONES.map((z) => [z.id, z])
);

export function resolveIceLandSpawnId(subId: string): IceLandSpawnLocation | null {
  if (ICE_LAND_ZONE_BY_ID.has(subId as IceLandSpawnLocation)) {
    return subId as IceLandSpawnLocation;
  }
  return null;
}
