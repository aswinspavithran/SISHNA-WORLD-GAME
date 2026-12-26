import * as THREE from 'three';

export type MysteryForestSpawnLocation =
  | 'forest_entrance'
  | 'ancient_tree_sanctuary'
  | 'glowing_flower_garden'
  | 'hidden_waterfall'
  | 'wooden_cottage_village'
  | 'crystal_lake'
  | 'enchanted_bridge'
  | 'mushroom_valley'
  | 'secret_cave'
  | 'forest_viewpoint';

export interface ForestBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface ForestCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type ForestInteractionKind =
  | 'sit'
  | 'info_sign'
  | 'crystal_attune'
  | 'viewpoint_vista'
  | 'cave_crystal';

export type ForestModalKind = null | 'info_sign' | 'crystal_attune';

export interface ForestInteractable {
  id: string;
  kind: ForestInteractionKind;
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

export interface ForestAerialMarker {
  id: MysteryForestSpawnLocation;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface MysteryForestHUDState {
  locationTitle: string;
  zoneName: string;
  elevationMeters: number;
  nearestInteractable: {
    id: string;
    kind: ForestInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  isViewingVista: boolean;
  activeModal: ForestModalKind;
  crystalsDiscovered: number;
  totalCrystals: number;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: ForestAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: MysteryForestSpawnLocation | null;
}

export interface MysteryForestPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
}

export interface MysteryForestZoneDef {
  id: MysteryForestSpawnLocation;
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
 * Authoritative spatial coordinates for all 10 Mystery Forest locations
 * strictly preserving the uploaded Mystery Forest Master Map geography.
 *
 * Coordinate frame:
 *   X: West (-) to East (+)   [-105 .. +105]
 *   Z: North (-) to South (+) [-82 .. +82]
 *   Y: Vertical multi-level elevation (Gorge -2.2m -> Viewpoint Summit 17.8m)
 */
export const MYSTERY_FOREST_ZONES: MysteryForestZoneDef[] = [
  {
    id: 'forest_entrance',
    index: 1,
    label: 'Forest Entrance',
    title: '01 · FOREST ENTRANCE',
    spawnX: -56,
    spawnZ: 55,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -56,
    aerialY: 8,
    aerialZ: 48,
    aerialFocusDist: 52,
    walkX: -56,
    walkZ: 52,
  },
  {
    id: 'ancient_tree_sanctuary',
    index: 2,
    label: 'Ancient Tree Sanctuary',
    title: '02 · ANCIENT TREE SANCTUARY',
    spawnX: -4,
    spawnZ: -15.5,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -4,
    aerialY: 18,
    aerialZ: -26,
    aerialFocusDist: 64,
    walkX: -4,
    walkZ: -15.5,
  },
  {
    id: 'glowing_flower_garden',
    index: 3,
    label: 'Glowing Flower Garden',
    title: '03 · GLOWING FLOWER GARDEN',
    spawnX: -18,
    spawnZ: 12.5,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -18,
    aerialY: 9,
    aerialZ: 4,
    aerialFocusDist: 50,
    walkX: -18,
    walkZ: 11.5,
  },
  {
    id: 'hidden_waterfall',
    index: 4,
    label: 'Hidden Waterfall',
    title: '04 · HIDDEN WATERFALL',
    spawnX: -36,
    spawnZ: -35,
    spawnRotY: -Math.PI * 0.72,
    camYaw: 0.48,
    aerialX: -46,
    aerialY: 16,
    aerialZ: -44,
    aerialFocusDist: 58,
    walkX: -36,
    walkZ: -35,
  },
  {
    id: 'wooden_cottage_village',
    index: 5,
    label: 'Wooden Cottage Village',
    title: '05 · WOODEN COTTAGE VILLAGE',
    spawnX: -54,
    spawnZ: -2,
    spawnRotY: -Math.PI * 0.85,
    camYaw: 0.3,
    aerialX: -58,
    aerialY: 12,
    aerialZ: -10,
    aerialFocusDist: 54,
    walkX: -54,
    walkZ: -6,
  },
  {
    id: 'crystal_lake',
    index: 6,
    label: 'Crystal Lake',
    title: '06 · CRYSTAL LAKE',
    spawnX: 39,
    spawnZ: 6,
    spawnRotY: Math.PI * 0.78,
    camYaw: -0.45,
    aerialX: 48,
    aerialY: 9,
    aerialZ: -8,
    aerialFocusDist: 58,
    walkX: 40,
    walkZ: 4,
  },
  {
    id: 'enchanted_bridge',
    index: 7,
    label: 'Enchanted Bridge',
    title: '07 · ENCHANTED BRIDGE',
    spawnX: 11,
    spawnZ: 10,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 24,
    aerialY: 11,
    aerialZ: 10,
    aerialFocusDist: 50,
    walkX: 24,
    walkZ: 10,
  },
  {
    id: 'mushroom_valley',
    index: 8,
    label: 'Mushroom Valley',
    title: '08 · MUSHROOM VALLEY',
    spawnX: -8,
    spawnZ: 54,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -8,
    aerialY: 8,
    aerialZ: 46,
    aerialFocusDist: 52,
    walkX: -8,
    walkZ: 50,
  },
  {
    id: 'secret_cave',
    index: 9,
    label: 'Secret Cave',
    title: '09 · SECRET CAVE',
    spawnX: 36,
    spawnZ: 44,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 50,
    aerialY: 9,
    aerialZ: 44,
    aerialFocusDist: 52,
    walkX: 44,
    walkZ: 44,
  },
  {
    id: 'forest_viewpoint',
    index: 10,
    label: 'Forest Viewpoint',
    title: '10 · FOREST VIEWPOINT',
    spawnX: 52,
    spawnZ: -44,
    spawnRotY: -Math.PI * 0.25,
    camYaw: Math.PI * 0.78,
    aerialX: 56,
    aerialY: 22,
    aerialZ: -48,
    aerialFocusDist: 56,
    walkX: 54,
    walkZ: -46,
  },
];

export const MYSTERY_FOREST_ZONE_BY_ID = new Map<MysteryForestSpawnLocation, MysteryForestZoneDef>(
  MYSTERY_FOREST_ZONES.map((z) => [z.id, z])
);

export function resolveMysteryForestSpawnId(subId: string): MysteryForestSpawnLocation | null {
  if (MYSTERY_FOREST_ZONE_BY_ID.has(subId as MysteryForestSpawnLocation)) {
    return subId as MysteryForestSpawnLocation;
  }
  return null;
}
