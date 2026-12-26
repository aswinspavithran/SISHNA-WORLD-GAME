import * as THREE from 'three';

export type FinalRealmId =
  | 'starlight_beach'
  | 'moonlit_castle'
  | 'royal_garden'
  | 'grand_night_bazaar';

export interface RealmBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface RealmCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type RealmInteractionKind =
  | 'sit'
  | 'dine'
  | 'ferris_ride'
  | 'boat_ride'
  | 'lantern_release'
  | 'dance_stage'
  | 'market_browse'
  | 'viewpoint_vista'
  | 'info_sign';

export type RealmModalKind = null | 'dine' | 'market_browse' | 'info_sign';

export interface RealmInteractable {
  id: string;
  kind: RealmInteractionKind;
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  viewOrigin?: THREE.Vector3;
  viewLookAt?: THREE.Vector3;
  marketCategory?: string;
}

export interface RealmZoneDef {
  id: string;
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

export interface RealmAerialMarker {
  id: string;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export interface RealmAtmosphereConfig {
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  fogColor: number;
  fogDensity: number;
  envIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyOffset: [number, number, number];
  rimColor: number;
  rimIntensity: number;
}

export interface RealmConfig {
  id: FinalRealmId;
  name: string;
  shortName: string;
  accentHex: string;
  accentRgba: string;
  icon: string;
  tagline: string;
  aerialTarget: [number, number, number];
  aerialDist: number;
  aerialPitch: number;
  aerialYaw: number;
  atmosphere: RealmAtmosphereConfig;
  zones: RealmZoneDef[];
  diningMenu?: Array<{ id: string; name: string; desc: string; icon: string }>;
  marketItems?: Record<string, Array<{ id: string; name: string; desc: string; icon: string }>>;
}

export interface FinalRealmHUDState {
  realmId: FinalRealmId;
  realmName: string;
  accentHex: string;
  accentRgba: string;
  icon: string;
  locationTitle: string;
  zoneName: string;
  elevationMeters: number;
  nearestInteractable: {
    id: string;
    kind: RealmInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  activeRide: null | 'ferris_ride' | 'boat_ride';
  rideLabel: string;
  isDancing: boolean;
  isViewingVista: boolean;
  vistaLabel: string;
  activeModal: RealmModalKind;
  activeMarketCategory: string;
  lanternsReleased: number;
  lastOrderLabel: string;
  companionMode: import('../aswins_surprise/campusTypes').CompanionMode;
  companionStatusLabel: string;
  companionDialogue: import('../aswins_surprise/campusTypes').CompanionDialogueState | null;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: RealmAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: string | null;
}

export interface FinalRealmTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  thatchTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface BuiltRealmWorld {
  group: THREE.Group;
  navBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  sampleWalkableY: (x: number, z: number) => number | null;
  getZoneInfo: (x: number, z: number) => { locationTitle: string; zoneName: string };
  getSurfaceType: (x: number, z: number) => 'stone' | 'wood' | 'grass' | 'sand';
  getRideTransform?: (
    ride: 'ferris_ride' | 'boat_ride',
    elapsed: number,
    outPos: THREE.Vector3
  ) => { rotY: number };
  releaseLantern?: (x: number, y: number, z: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

// ============================================================================
// AUTHORITATIVE CONFIGS FOR ALL 4 FINAL REALMS (40 SUBLOCATIONS TOTAL)
// ============================================================================

export const STARLIGHT_BEACH_REALM: RealmConfig = {
  id: 'starlight_beach',
  name: 'Starlight Beach',
  shortName: 'Starlight Beach Map',
  accentHex: '#46f0e4',
  accentRgba: '70, 240, 228',
  icon: '✨',
  tagline: 'Moonlit Waves · Glowing Shores · Tropical Serenity',
  aerialTarget: [2, 2, 4],
  aerialDist: 205,
  aerialPitch: 0.9,
  aerialYaw: 0.04,
  atmosphere: {
    exposure: 0.98,
    bloomStrength: 0.18,
    bloomThreshold: 1.18,
    fogColor: 0x101c3a,
    fogDensity: 0.0012,
    envIntensity: 0.36,
    hemiSky: 0x7ea8f5,
    hemiGround: 0x203048,
    hemiIntensity: 0.95,
    keyColor: 0xcfe2ff,
    keyIntensity: 1.28,
    keyOffset: [34, 46, -32],
    rimColor: 0x4ef4ff,
    rimIntensity: 0.72,
  },
  diningMenu: [
    { id: 'seafood', name: 'Starlight Grilled Seafood Platter', desc: 'Char-grilled coastal catch with garlic herb butter & lime', icon: '🦐' },
    { id: 'curry', name: 'Moonlit Coconut Coastal Curry', desc: 'Aromatic Kerala-style spiced coconut gravy with steamed rice', icon: '🍛' },
    { id: 'mojito', name: 'Bioluminescent Mint Cooler', desc: 'Sparkling blue-lagoon citrus refresher with fresh mint', icon: '🍹' },
    { id: 'sorbet', name: 'Tropical Mango & Passionfruit Sorbet', desc: 'Chilled island fruit sorbet served in a coconut shell', icon: '🍨' },
  ],
  zones: [
    { id: 'beach_arrival_point', index: 1, label: 'Beach Arrival Point', title: '01 · BEACH ARRIVAL POINT', spawnX: -62, spawnZ: 52, spawnRotY: Math.PI * 0.78, camYaw: -0.65, aerialX: -62, aerialY: 6, aerialZ: 52, aerialFocusDist: 48, walkX: -60, walkZ: 50 },
    { id: 'moonlit_shore', index: 2, label: 'Moonlit Shore', title: '02 · MOONLIT SHORE', spawnX: -6, spawnZ: 18, spawnRotY: Math.PI * 0.15, camYaw: 0.2, aerialX: -6, aerialY: 4, aerialZ: 18, aerialFocusDist: 52, walkX: -6, walkZ: 16 },
    { id: 'luxury_beach_cabanas', index: 3, label: 'Luxury Beach Cabanas', title: '03 · LUXURY BEACH CABANAS', spawnX: -16, spawnZ: -26, spawnRotY: 0, camYaw: 0.1, aerialX: -16, aerialY: 7, aerialZ: -28, aerialFocusDist: 52, walkX: -16, walkZ: -24 },
    { id: 'lantern_pier', index: 4, label: 'Lantern Pier', title: '04 · LANTERN PIER', spawnX: 74, spawnZ: -14, spawnRotY: Math.PI * 0.5, camYaw: -1.4, aerialX: 80, aerialY: 6, aerialZ: -14, aerialFocusDist: 52, walkX: 74, walkZ: -14 },
    { id: 'ocean_boardwalk', index: 5, label: 'Ocean Boardwalk', title: '05 · OCEAN BOARDWALK', spawnX: 4, spawnZ: -10, spawnRotY: Math.PI * 0.5, camYaw: -0.4, aerialX: 4, aerialY: 6, aerialZ: -10, aerialFocusDist: 48, walkX: 4, walkZ: -10 },
    { id: 'palm_tree_lounge', index: 6, label: 'Palm Tree Lounge', title: '06 · PALM TREE LOUNGE', spawnX: -62, spawnZ: 14, spawnRotY: Math.PI * 0.5, camYaw: -1.1, aerialX: -64, aerialY: 7, aerialZ: 14, aerialFocusDist: 48, walkX: -60, walkZ: 14 },
    { id: 'hammock_garden', index: 7, label: 'Hammock Garden', title: '07 · HAMMOCK GARDEN', spawnX: -56, spawnZ: -14, spawnRotY: Math.PI * 0.4, camYaw: -1.0, aerialX: -58, aerialY: 8, aerialZ: -14, aerialFocusDist: 48, walkX: -54, walkZ: -14 },
    { id: 'beachside_restaurant', index: 8, label: 'Beachside Restaurant', title: '08 · BEACHSIDE RESTAURANT', spawnX: 40, spawnZ: -8, spawnRotY: Math.PI, camYaw: 0.25, aerialX: 40, aerialY: 9, aerialZ: -10, aerialFocusDist: 52, walkX: 40, walkZ: -6 },
    { id: 'sunset_viewing_deck', index: 9, label: 'Sunset Viewing Deck', title: '09 · SUNSET VIEWING DECK', spawnX: -66, spawnZ: -46, spawnRotY: Math.PI * 0.25, camYaw: -0.78, aerialX: -68, aerialY: 16, aerialZ: -48, aerialFocusDist: 54, walkX: -66, walkZ: -46 },
    { id: 'bioluminescent_lagoon', index: 10, label: 'Bioluminescent Lagoon', title: '10 · BIOLUMINESCENT LAGOON', spawnX: 48, spawnZ: 34, spawnRotY: Math.PI * 0.6, camYaw: -0.8, aerialX: 52, aerialY: 5, aerialZ: 36, aerialFocusDist: 54, walkX: 46, walkZ: 34 },
  ],
};

export const MOONLIT_CASTLE_REALM: RealmConfig = {
  id: 'moonlit_castle',
  name: 'Moonlit Castle',
  shortName: 'Moonlit Castle Map',
  accentHex: '#9cb8ff',
  accentRgba: '156, 184, 255',
  icon: '🏰',
  tagline: 'A Kingdom Where Dreams Shine Brighter At Night',
  aerialTarget: [0, 4, 2],
  aerialDist: 215,
  aerialPitch: 0.9,
  aerialYaw: 0.03,
  atmosphere: {
    exposure: 1.08,
    bloomStrength: 0.24,
    bloomThreshold: 0.96,
    fogColor: 0x151a3c,
    fogDensity: 0.0011,
    envIntensity: 0.44,
    hemiSky: 0xaec6ff,
    hemiGround: 0x352b54,
    hemiIntensity: 1.18,
    keyColor: 0xe6e8ff,
    keyIntensity: 1.82,
    keyOffset: [32, 52, -34],
    rimColor: 0xff8ed6,
    rimIntensity: 0.72,
  },
  zones: [
    { id: 'royal_castle_entrance', index: 1, label: 'Royal Castle Entrance', title: '01 · ROYAL CASTLE ENTRANCE', spawnX: -4, spawnZ: 54, spawnRotY: Math.PI, camYaw: 0, aerialX: -4, aerialY: 8, aerialZ: 52, aerialFocusDist: 50, walkX: -4, walkZ: 50 },
    { id: 'grand_moonlit_castle', index: 2, label: 'Grand Moonlit Castle', title: '02 · GRAND MOONLIT CASTLE', spawnX: 2, spawnZ: -38, spawnRotY: Math.PI, camYaw: 0, aerialX: 2, aerialY: 22, aerialZ: -48, aerialFocusDist: 66, walkX: 2, walkZ: -38 },
    { id: 'royal_courtyard', index: 3, label: 'Royal Courtyard', title: '03 · ROYAL COURTYARD', spawnX: 2, spawnZ: -12, spawnRotY: Math.PI, camYaw: 0.1, aerialX: 2, aerialY: 12, aerialZ: -18, aerialFocusDist: 52, walkX: 2, walkZ: -12 },
    { id: 'waterfall_bridge', index: 4, label: 'Waterfall Bridge', title: '04 · WATERFALL BRIDGE', spawnX: 50, spawnZ: -10, spawnRotY: Math.PI * 0.5, camYaw: -1.2, aerialX: 52, aerialY: 11, aerialZ: -10, aerialFocusDist: 54, walkX: 50, walkZ: -10 },
    { id: 'moonlight_festival_plaza', index: 5, label: 'Moonlight Festival Plaza', title: '05 · MOONLIGHT FESTIVAL PLAZA', spawnX: -62, spawnZ: -24, spawnRotY: Math.PI, camYaw: 0.25, aerialX: -64, aerialY: 10, aerialZ: -28, aerialFocusDist: 54, walkX: -62, walkZ: -24 },
    { id: 'ferris_wheel_promenade', index: 6, label: 'Ferris Wheel Promenade', title: '06 · FERRIS WHEEL PROMENADE', spawnX: -68, spawnZ: 14, spawnRotY: -Math.PI * 0.5, camYaw: 1.35, aerialX: -74, aerialY: 16, aerialZ: 14, aerialFocusDist: 58, walkX: -68, walkZ: 14 },
    { id: 'lantern_garden', index: 7, label: 'Lantern Garden', title: '07 · LANTERN GARDEN', spawnX: -34, spawnZ: 8, spawnRotY: Math.PI, camYaw: 0.2, aerialX: -36, aerialY: 8, aerialZ: 8, aerialFocusDist: 48, walkX: -34, walkZ: 8 },
    { id: 'castle_tower_viewpoint', index: 8, label: 'Castle Tower Viewpoint', title: '08 · CASTLE TOWER VIEWPOINT', spawnX: 48, spawnZ: -50, spawnRotY: -Math.PI * 0.25, camYaw: 2.35, aerialX: 48, aerialY: 20, aerialZ: -52, aerialFocusDist: 56, walkX: 48, walkZ: -50 },
    { id: 'riverside_walk', index: 9, label: 'Riverside Walk', title: '09 · RIVERSIDE WALK', spawnX: 74, spawnZ: 14, spawnRotY: -Math.PI * 0.5, camYaw: 1.4, aerialX: 76, aerialY: 7, aerialZ: 14, aerialFocusDist: 50, walkX: 74, walkZ: 14 },
    { id: 'royal_boat_harbour', index: 10, label: 'Royal Boat Harbour', title: '10 · ROYAL BOAT HARBOUR', spawnX: 38, spawnZ: 44, spawnRotY: Math.PI * 0.25, camYaw: -0.6, aerialX: 38, aerialY: 6, aerialZ: 44, aerialFocusDist: 50, walkX: 38, walkZ: 44 },
  ],
};

export const ROYAL_GARDEN_REALM: RealmConfig = {
  id: 'royal_garden',
  name: 'Royal Garden',
  shortName: 'Royal Garden Map',
  accentHex: '#ff96d2',
  accentRgba: '255, 150, 210',
  icon: '🌸',
  tagline: 'A Kingdom Of Nature And Elegance',
  aerialTarget: [0, 3, 4],
  aerialDist: 215,
  aerialPitch: 0.9,
  aerialYaw: 0.02,
  atmosphere: {
    exposure: 1.06,
    bloomStrength: 0.18,
    bloomThreshold: 1.06,
    fogColor: 0xc98ea6,
    fogDensity: 0.00095,
    envIntensity: 0.5,
    hemiSky: 0xffdfcc,
    hemiGround: 0x546848,
    hemiIntensity: 1.24,
    keyColor: 0xffd092,
    keyIntensity: 2.25,
    keyOffset: [46, 28, -36],
    rimColor: 0xff9ad8,
    rimIntensity: 0.7,
  },
  zones: [
    { id: 'royal_garden_entrance', index: 1, label: 'Royal Garden Entrance', title: '01 · ROYAL GARDEN ENTRANCE', spawnX: -4, spawnZ: 58, spawnRotY: Math.PI, camYaw: 0, aerialX: -4, aerialY: 8, aerialZ: 56, aerialFocusDist: 50, walkX: -4, walkZ: 54 },
    { id: 'grand_royal_palace', index: 2, label: 'Grand Royal Palace', title: '02 · GRAND ROYAL PALACE', spawnX: 12, spawnZ: -38, spawnRotY: Math.PI, camYaw: 0, aerialX: 12, aerialY: 20, aerialZ: -48, aerialFocusDist: 66, walkX: 12, walkZ: -38 },
    { id: 'flower_promenade', index: 3, label: 'Flower Promenade', title: '03 · FLOWER PROMENADE', spawnX: -2, spawnZ: 32, spawnRotY: Math.PI, camYaw: 0, aerialX: -2, aerialY: 7, aerialZ: 32, aerialFocusDist: 48, walkX: -2, walkZ: 32 },
    { id: 'royal_fountain_plaza', index: 4, label: 'Royal Fountain Plaza', title: '04 · ROYAL FOUNTAIN PLAZA', spawnX: -4, spawnZ: 14, spawnRotY: Math.PI, camYaw: 0.15, aerialX: -4, aerialY: 10, aerialZ: 4, aerialFocusDist: 52, walkX: -4, walkZ: 14 },
    { id: 'rose_garden', index: 5, label: 'Rose Garden', title: '05 · ROSE GARDEN', spawnX: -56, spawnZ: 26, spawnRotY: -Math.PI * 0.5, camYaw: 1.35, aerialX: -64, aerialY: 8, aerialZ: 26, aerialFocusDist: 52, walkX: -56, walkZ: 26 },
    { id: 'palace_courtyard', index: 6, label: 'Palace Courtyard', title: '06 · PALACE COURTYARD', spawnX: 12, spawnZ: -18, spawnRotY: Math.PI, camYaw: 0.1, aerialX: 12, aerialY: 12, aerialZ: -20, aerialFocusDist: 52, walkX: 12, walkZ: -18 },
    { id: 'floral_archway', index: 7, label: 'Floral Archway', title: '07 · FLORAL ARCHWAY', spawnX: -48, spawnZ: -8, spawnRotY: Math.PI, camYaw: 0.25, aerialX: -48, aerialY: 10, aerialZ: -10, aerialFocusDist: 50, walkX: -48, walkZ: -8 },
    { id: 'royal_lake', index: 8, label: 'Royal Lake', title: '08 · ROYAL LAKE', spawnX: 40, spawnZ: 24, spawnRotY: Math.PI * 0.5, camYaw: -1.35, aerialX: 48, aerialY: 6, aerialZ: 24, aerialFocusDist: 54, walkX: 40, walkZ: 24 },
    { id: 'garden_pavilion', index: 9, label: 'Garden Pavilion', title: '09 · GARDEN PAVILION', spawnX: 64, spawnZ: -2, spawnRotY: Math.PI * 0.5, camYaw: -1.2, aerialX: 68, aerialY: 10, aerialZ: -2, aerialFocusDist: 50, walkX: 64, walkZ: -2 },
    { id: 'sunset_viewpoint', index: 10, label: 'Sunset Viewpoint', title: '10 · SUNSET VIEWPOINT', spawnX: -60, spawnZ: -44, spawnRotY: Math.PI * 0.25, camYaw: -0.78, aerialX: -62, aerialY: 18, aerialZ: -46, aerialFocusDist: 56, walkX: -60, walkZ: -44 },
  ],
};

export const GRAND_NIGHT_BAZAAR_REALM: RealmConfig = {
  id: 'grand_night_bazaar',
  name: 'Grand Night Bazaar',
  shortName: 'Grand Night Bazaar Map',
  accentHex: '#ffae4c',
  accentRgba: '255, 174, 76',
  icon: '🏮',
  tagline: 'Shop · Explore · Experience · Together',
  aerialTarget: [0, 3, 2],
  aerialDist: 215,
  aerialPitch: 0.9,
  aerialYaw: 0.02,
  atmosphere: {
    exposure: 1.08,
    bloomStrength: 0.24,
    bloomThreshold: 0.96,
    fogColor: 0x1c1428,
    fogDensity: 0.00115,
    envIntensity: 0.45,
    hemiSky: 0xffd6a0,
    hemiGround: 0x483226,
    hemiIntensity: 1.18,
    keyColor: 0xffd99c,
    keyIntensity: 1.85,
    keyOffset: [30, 48, 30],
    rimColor: 0xd07cff,
    rimIntensity: 0.72,
  },
  diningMenu: [
    { id: 'biryani', name: 'Royal Saffron Dum Biryani', desc: 'Fragrant basmati rice layered with spiced saffron & caramelized onions', icon: '🍲' },
    { id: 'chai', name: 'Cardamom Kulhad Masala Chai', desc: 'Slow-brewed spiced tea served steaming in a traditional clay cup', icon: '☕' },
    { id: 'baklava', name: 'Rosewater Pistachio Baklava', desc: 'Crisp honey-glazed pastry dusted with crushed green pistachios', icon: '🍯' },
    { id: 'kebab', name: 'Bazaar Charcoal Tandoor Platter', desc: 'Smoky artisan skewers with mint chutney & warm flatbread', icon: '🍢' },
  ],
  marketItems: {
    jewellery: [
      { id: 'j1', name: 'Kundan Emerald Bridal Choker', desc: '22K antique gold setting with uncut polki stones & emerald drops', icon: '💎' },
      { id: 'j2', name: 'Kerala Temple Kasumala', desc: 'Hand-engraved coin necklace gleaming under bazaar lantern light', icon: '👑' },
      { id: 'j3', name: 'Moonlit Pearl Jhumka Pair', desc: 'Delicate bell earrings fringed with ivory freshwater pearls', icon: '✨' },
    ],
    textiles: [
      { id: 't1', name: 'Banarasi Crimson & Gold Brocade Saree', desc: 'Handwoven mulberry silk with intricate zari floral motifs', icon: '🥻' },
      { id: 't2', name: 'Royal Peacock Blue Kanchipuram Silk', desc: 'Lustrous temple-border silk woven by master artisans', icon: '🦚' },
      { id: 't3', name: 'Kasavu Tissue Organza Dupatta', desc: 'Featherlight ivory weave bordered in spun gold thread', icon: '🌟' },
    ],
    carpets: [
      { id: 'c1', name: 'Kashmiri Silk Medallion Carpet', desc: 'Hand-knotted crimson, indigo & saffron geometric tapestry', icon: '🧶' },
      { id: 'c2', name: 'Starlight Courtyard Kilim', desc: 'Artisan flatweave adorned with celestial diamond borders', icon: '🕌' },
      { id: 'c3', name: 'Royal Jaipur Lotus Runner', desc: 'Rich wool-and-silk weave dyed with natural marigold & madder', icon: '🌺' },
    ],
    arcade: [
      { id: 'a1', name: 'Sandalwood & Oud Royal Attar', desc: 'Hand-blown gilded crystal flacon of warm evening perfume', icon: '🏺' },
      { id: 'a2', name: 'Brass Filigree Mosaic Lantern', desc: 'Pierced amber-glass lamp casting star patterns across marble', icon: '🏮' },
      { id: 'a3', name: 'Ivory & Gold Embroidered Clutch', desc: 'Evening zardozi clutch crafted in the Royal Shopping Arcade', icon: '👜' },
    ],
  },
  zones: [
    { id: 'grand_bazaar_entrance', index: 1, label: 'Grand Bazaar Entrance', title: '01 · GRAND BAZAAR ENTRANCE', spawnX: 0, spawnZ: 54, spawnRotY: Math.PI, camYaw: 0, aerialX: 0, aerialY: 8, aerialZ: 52, aerialFocusDist: 52, walkX: 0, walkZ: 50 },
    { id: 'royal_fountain_plaza', index: 2, label: 'Royal Fountain Plaza', title: '02 · ROYAL FOUNTAIN PLAZA', spawnX: 0, spawnZ: 16, spawnRotY: Math.PI, camYaw: 0.1, aerialX: 0, aerialY: 9, aerialZ: 4, aerialFocusDist: 52, walkX: 0, walkZ: 16 },
    { id: 'jewellery_market', index: 3, label: 'Jewellery Market', title: '03 · JEWELLERY MARKET', spawnX: 48, spawnZ: 24, spawnRotY: Math.PI * 0.5, camYaw: -1.3, aerialX: 50, aerialY: 9, aerialZ: 24, aerialFocusDist: 50, walkX: 48, walkZ: 24 },
    { id: 'traditional_textile_market', index: 4, label: 'Traditional Textile Market', title: '04 · TRADITIONAL TEXTILE MARKET', spawnX: -44, spawnZ: 20, spawnRotY: -Math.PI * 0.5, camYaw: 1.3, aerialX: -44, aerialY: 8, aerialZ: 20, aerialFocusDist: 50, walkX: -44, walkZ: 20 },
    { id: 'carpet_street', index: 5, label: 'Carpet Street', title: '05 · CARPET STREET', spawnX: -42, spawnZ: -10, spawnRotY: -Math.PI * 0.5, camYaw: 1.25, aerialX: -42, aerialY: 9, aerialZ: -10, aerialFocusDist: 50, walkX: -42, walkZ: -10 },
    { id: 'lantern_market', index: 6, label: 'Lantern Market', title: '06 · LANTERN MARKET', spawnX: -72, spawnZ: -2, spawnRotY: -Math.PI * 0.5, camYaw: 1.4, aerialX: -76, aerialY: 9, aerialZ: -2, aerialFocusDist: 50, walkX: -72, walkZ: -2 },
    { id: 'food_street', index: 7, label: 'Food Street', title: '07 · FOOD STREET', spawnX: 68, spawnZ: -2, spawnRotY: Math.PI * 0.5, camYaw: -1.35, aerialX: 70, aerialY: 8, aerialZ: -2, aerialFocusDist: 50, walkX: 68, walkZ: -2 },
    { id: 'royal_shopping_arcade', index: 8, label: 'Royal Shopping Arcade', title: '08 · ROYAL SHOPPING ARCADE', spawnX: 56, spawnZ: -32, spawnRotY: Math.PI, camYaw: -0.3, aerialX: 58, aerialY: 12, aerialZ: -34, aerialFocusDist: 54, walkX: 56, walkZ: -32 },
    { id: 'festival_courtyard', index: 9, label: 'Festival Courtyard', title: '09 · FESTIVAL COURTYARD', spawnX: 2, spawnZ: -28, spawnRotY: Math.PI, camYaw: 0, aerialX: 2, aerialY: 11, aerialZ: -36, aerialFocusDist: 54, walkX: 2, walkZ: -28 },
    { id: 'palace_balcony_viewpoint', index: 10, label: 'Palace Balcony Viewpoint', title: '10 · PALACE BALCONY VIEWPOINT', spawnX: -56, spawnZ: -46, spawnRotY: Math.PI * 0.25, camYaw: -0.78, aerialX: -58, aerialY: 18, aerialZ: -48, aerialFocusDist: 56, walkX: -56, walkZ: -46 },
  ],
};

export const FINAL_REALMS_BY_ID: Record<FinalRealmId, RealmConfig> = {
  starlight_beach: STARLIGHT_BEACH_REALM,
  moonlit_castle: MOONLIT_CASTLE_REALM,
  royal_garden: ROYAL_GARDEN_REALM,
  grand_night_bazaar: GRAND_NIGHT_BAZAAR_REALM,
};

export function isFinalRealmId(worldId: string): worldId is FinalRealmId {
  return (
    worldId === 'starlight_beach' ||
    worldId === 'moonlit_castle' ||
    worldId === 'royal_garden' ||
    worldId === 'grand_night_bazaar'
  );
}
