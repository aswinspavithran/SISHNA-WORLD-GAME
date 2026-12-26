import * as THREE from 'three';

export interface HarbourBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Optional dynamic flag (e.g. openable door) */
  enabled?: boolean;
}

export interface HarbourCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type HarbourInteractionKind =
  | 'sit'
  | 'door'
  | 'ticket_counter'
  | 'boarding_gate'
  | 'info_board'
  | 'boat_board'
  | 'office_desk'
  | 'cb_reception'
  | 'cb_restaurant'
  | 'cb_rental'
  | 'cb_lifeguard'
  | 'cb_shower'
  | 'ptr_reception'
  | 'ptr_pool_bar'
  | 'ptr_villa_info'
  | 'wf_info_sign'
  | 'tf_info_sign'
  | 'hrt_info_board'
  | 'iv_info_board'
  | 'iv_binoculars'
  | 'br_menu_stand'
  | 'br_reception'
  | 'br_kitchen_counter'
  | 'br_outdoor_bar'
  | 'hl_info_board'
  | 'hl_direction_sign'
  | 'hl_scenic_view'
  | 'sp_info_board'
  | 'sp_direction_sign'
  | 'sp_sunset_view'
  | 'horse';

export type RestaurantDishId =
  | 'tender_coconut'
  | 'seafood_platter'
  | 'fruit_bowl'
  | 'hibiscus_mocktail'
  | 'coastal_curry';

export interface HarbourInteractable {
  id: string;
  kind: HarbourInteractionKind;
  label: string;
  actionVerb: string;
  /** World-space position for proximity detection & tap approach */
  position: THREE.Vector3;
  radius: number;
  /** Optional seat transform when kind === 'sit' or 'boat_board' */
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  /** Optional stand-up / disembark safe position */
  exitPosition?: THREE.Vector3;
  /** Optional dynamic state for doors */
  isOpen?: boolean;
  /** Optional reference to door pivot(s) or boat object */
  onToggle?: (open: boolean) => void;
  /** Optional boat identifier for bobbing attachment */
  boatId?: string;
  /** Optional horse identifier */
  horseId?: string;
  /** Optional scenic binocular camera origin & default yaw */
  binocularPos?: THREE.Vector3;
  binocularYaw?: number;
  /** Optional restaurant dining table ID for Order & Dine interaction */
  tableId?: string;
}

export interface HarbourDoorController {
  id: string;
  pivotLeft: THREE.Object3D;
  pivotRight?: THREE.Object3D;
  isOpen: boolean;
  openProgress: number;
  collider: HarbourBoxCollider;
  maxAngle: number;
}

export type HarbourModalKind =
  | null
  | 'ticket_counter'
  | 'boarding_gate'
  | 'info_board'
  | 'office_desk'
  | 'cb_reception'
  | 'cb_restaurant'
  | 'cb_rental'
  | 'cb_lifeguard'
  | 'ptr_reception'
  | 'ptr_pool_bar'
  | 'ptr_villa_info'
  | 'wf_info_sign'
  | 'tf_info_sign'
  | 'hrt_info_board'
  | 'iv_info_board'
  | 'br_menu_stand'
  | 'br_reception'
  | 'br_kitchen_counter'
  | 'br_outdoor_bar'
  | 'hl_info_board'
  | 'hl_direction_sign'
  | 'sp_info_board'
  | 'sp_direction_sign';

export type ParadiseSpawnLocation =
  | 'harbour'
  | 'crystal_beach'
  | 'palm_tree_resort'
  | 'waterfall_valley'
  | 'tropical_forest'
  | 'horse_riding_trail'
  | 'island_viewpoint'
  | 'beachside_restaurant'
  | 'hidden_lagoon'
  | 'sunset_pier';

export type HorseGait = 'walk' | 'trot' | 'canter';

export type HorseCareAction = 'mount' | 'pet' | 'feed' | 'brush' | 'follow' | 'return_stable';

export interface AerialDestinationMarker {
  id: ParadiseSpawnLocation;
  index: number;
  label: string;
  screenX: number; // 0..1 normalized viewport X
  screenY: number; // 0..1 normalized viewport Y
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface HarbourHUDState {
  locationTitle: string;
  zoneName: string;
  nearestInteractable: {
    id: string;
    kind: HarbourInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  nearestHorse: {
    id: string;
    name: string;
    coatLabel: string;
    bondLevel: number;
    isFollowing: boolean;
  } | null;
  isMounted: boolean;
  mountedHorseName: string;
  mountedHorseCoat: string;
  ridingGait: HorseGait;
  isMountingTransition: boolean;
  isSeated: boolean;
  seatedLabel: string;
  seatedTableId: string;
  servedDishLabel: string;
  isOnBoat: boolean;
  boardedBoatName: string;
  isUsingBinoculars: boolean;
  binocularLabel: string;
  binocularZoom: string;
  binocularBearing: string;
  activeModal: HarbourModalKind;
  ticketIssued: boolean;
  selectedDestination: string;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: AerialDestinationMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: ParadiseSpawnLocation | null;
}

export interface HarbourTextures {
  cliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  thatchTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
}
