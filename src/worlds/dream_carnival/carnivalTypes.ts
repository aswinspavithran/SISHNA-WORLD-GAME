import * as THREE from 'three';

export type CarnivalSpawnLocation =
  | 'grand_carnival_entrance'
  | 'ferris_wheel_plaza'
  | 'roller_coaster_zone'
  | 'carousel_garden'
  | 'fantasy_ride_street'
  | 'festival_stage'
  | 'food_and_refreshment_street'
  | 'carnival_shopping_lane'
  | 'fun_games_arena'
  | 'fireworks_viewpoint';

export interface CarnivalBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface CarnivalCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type CarnivalMiniGameId =
  | 'ring_toss'
  | 'balloon_dart'
  | 'basketball'
  | 'can_knockdown'
  | 'milk_bottle'
  | 'fishing_game'
  | 'lucky_wheel'
  | 'strength_tester';

export type CarnivalRideId =
  | 'ferris_wheel'
  | 'carousel'
  | 'coaster'
  | 'teacups'
  | 'flying_chairs';

export type CarnivalInteractionKind =
  | 'sit'
  | 'ticket_booth'
  | 'food_counter'
  | 'shopping_counter'
  | 'game_ring_toss'
  | 'game_balloon_dart'
  | 'game_basketball'
  | 'game_can_knockdown'
  | 'game_milk_bottle'
  | 'game_fishing_game'
  | 'game_lucky_wheel'
  | 'game_strength_tester'
  | 'game_prize_booth'
  | 'coaster_station'
  | 'fantasy_kiosk'
  | 'ride_ferris_wheel'
  | 'ride_carousel'
  | 'ride_coaster'
  | 'ride_teacups'
  | 'ride_flying_chairs'
  | 'stage_dance'
  | 'fireworks_view';

export type CarnivalModalKind =
  | null
  | 'ticket_booth'
  | 'food_counter'
  | 'shopping_counter'
  | 'game_ring_toss'
  | 'game_balloon_dart'
  | 'game_basketball'
  | 'game_can_knockdown'
  | 'game_milk_bottle'
  | 'game_fishing_game'
  | 'game_lucky_wheel'
  | 'game_strength_tester'
  | 'game_prize_booth'
  | 'coaster_station'
  | 'fantasy_kiosk';

export interface CarnivalInteractable {
  id: string;
  kind: CarnivalInteractionKind;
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

export interface CarnivalAerialMarker {
  id: CarnivalSpawnLocation;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface CarnivalHUDState {
  locationTitle: string;
  zoneName: string;
  nearestInteractable: {
    id: string;
    kind: CarnivalInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  activeRide: null | CarnivalRideId;
  isDancing: boolean;
  isViewingFireworks: boolean;
  activeModal: CarnivalModalKind;
  ticketsCollected: boolean;
  carnivalTokens: number;
  lastTreatLabel: string;
  lastSouvenirLabel: string;
  lastGameResult: string;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: CarnivalAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: CarnivalSpawnLocation | null;
}

export interface CarnivalTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
}

export interface CarnivalZoneDef {
  id: CarnivalSpawnLocation;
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
 * Spatial coordinates for all 10 Dream Carnival sublocations in the continuous 3D park.
 * Matches the Dream Carnival World Map geography scaled to walkable 1:1 avatar scale.
 */
export const CARNIVAL_ZONES: CarnivalZoneDef[] = [
  {
    id: 'grand_carnival_entrance',
    index: 1,
    label: 'Grand Carnival Entrance',
    title: 'GRAND CARNIVAL ENTRANCE',
    spawnX: 0,
    spawnZ: 68,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 8,
    aerialZ: 64,
    aerialFocusDist: 44,
    walkX: 0,
    walkZ: 62,
  },
  {
    id: 'ferris_wheel_plaza',
    index: 2,
    label: 'Ferris Wheel Plaza',
    title: 'FERRIS WHEEL PLAZA',
    spawnX: -46,
    spawnZ: -34,
    spawnRotY: Math.PI,
    camYaw: 0.15,
    aerialX: -48,
    aerialY: 16,
    aerialZ: -48,
    aerialFocusDist: 54,
    walkX: -46,
    walkZ: -36,
  },
  {
    id: 'roller_coaster_zone',
    index: 3,
    label: 'Roller Coaster Zone',
    title: 'ROLLER COASTER ZONE',
    spawnX: 54,
    spawnZ: -30,
    spawnRotY: Math.PI,
    camYaw: -0.2,
    aerialX: 58,
    aerialY: 14,
    aerialZ: -46,
    aerialFocusDist: 58,
    walkX: 54,
    walkZ: -32,
  },
  {
    id: 'carousel_garden',
    index: 4,
    label: 'Carousel Garden',
    title: 'CAROUSEL GARDEN',
    spawnX: 0,
    spawnZ: 27,
    spawnRotY: Math.PI,
    camYaw: 0.12,
    aerialX: 0,
    aerialY: 8,
    aerialZ: 12,
    aerialFocusDist: 44,
    walkX: 0,
    walkZ: 25,
  },
  {
    id: 'fantasy_ride_street',
    index: 5,
    label: 'Fantasy Ride Street',
    title: 'FANTASY RIDE STREET',
    spawnX: -36,
    spawnZ: 8,
    spawnRotY: -Math.PI / 2,
    camYaw: Math.PI / 2 - 0.15,
    aerialX: -44,
    aerialY: 7,
    aerialZ: 4,
    aerialFocusDist: 42,
    walkX: -40,
    walkZ: 6,
  },
  {
    id: 'festival_stage',
    index: 6,
    label: 'Festival Stage',
    title: 'FESTIVAL STAGE',
    spawnX: -70,
    spawnZ: 14,
    spawnRotY: -Math.PI / 2,
    camYaw: Math.PI / 2,
    aerialX: -82,
    aerialY: 10,
    aerialZ: 14,
    aerialFocusDist: 48,
    walkX: -72,
    walkZ: 14,
  },
  {
    id: 'food_and_refreshment_street',
    index: 7,
    label: 'Food & Refreshment Street',
    title: 'FOOD & REFRESHMENT STREET',
    spawnX: 38,
    spawnZ: -4,
    spawnRotY: Math.PI / 2,
    camYaw: -Math.PI / 2,
    aerialX: 48,
    aerialY: 6,
    aerialZ: -4,
    aerialFocusDist: 40,
    walkX: 46,
    walkZ: -4,
  },
  {
    id: 'carnival_shopping_lane',
    index: 8,
    label: 'Carnival Shopping Lane',
    title: 'CARNIVAL SHOPPING LANE',
    spawnX: 38,
    spawnZ: 36,
    spawnRotY: Math.PI / 2,
    camYaw: -Math.PI / 2,
    aerialX: 48,
    aerialY: 6,
    aerialZ: 36,
    aerialFocusDist: 40,
    walkX: 46,
    walkZ: 36,
  },
  {
    id: 'fun_games_arena',
    index: 9,
    label: 'Fun Games Arena',
    title: 'FUN GAMES ARENA',
    spawnX: 78,
    spawnZ: 34,
    spawnRotY: Math.PI / 2,
    camYaw: -Math.PI / 2,
    aerialX: 90,
    aerialY: 7,
    aerialZ: 32,
    aerialFocusDist: 44,
    walkX: 82,
    walkZ: 34,
  },
  {
    id: 'fireworks_viewpoint',
    index: 10,
    label: 'Fireworks Viewpoint',
    title: 'FIREWORKS VIEWPOINT',
    spawnX: -84,
    spawnZ: -36,
    spawnRotY: Math.PI / 2,
    camYaw: -Math.PI / 2 + 0.12,
    aerialX: -88,
    aerialY: 14,
    aerialZ: -36,
    aerialFocusDist: 50,
    walkX: -86,
    walkZ: -36,
  },
];

export const CARNIVAL_ZONE_BY_ID = new Map<CarnivalSpawnLocation, CarnivalZoneDef>(
  CARNIVAL_ZONES.map((z) => [z.id, z])
);
