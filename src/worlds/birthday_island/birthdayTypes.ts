import * as THREE from 'three';

export type BirthdayLightingMode = 'evening' | 'night' | 'daylight';

export type BirthdayCeremonyStage =
  | 'idle'
  | 'gathering'
  | 'candles_lit'
  | 'blowing'
  | 'ready_to_cut'
  | 'cutting'
  | 'special_sharing'
  | 'guest_distribution'
  | 'free_celebration';

export type SpecialCakeRecipientId = 'swapna' | 'mohanan' | 'sahishna' | 'aswin';

export interface SpecialCakeRecipientMeta {
  id: SpecialCakeRecipientId;
  name: string;
  roleLabel: string;
  accentColor: string;
  givenToThem: boolean;
  receivedFromThem: boolean;
}

export type BirthdayModalKind =
  | null
  | 'ceremony_wish'
  | 'cake_sharing'
  | 'photo_booth'
  | 'gift_area'
  | 'dance_area'
  | 'refreshments'
  | 'wishes_board'
  | 'npc_dialogue';

export interface BirthdayZoneInfo {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  icon: string;
}

export interface BirthdaySeatSpot {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  exitX: number;
  exitZ: number;
  occupiedBy: string | null;
}

export interface BirthdayBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export interface BirthdayCircleCollider {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface BirthdayInteractable {
  id: string;
  kind:
    | 'cake_table'
    | 'seat'
    | 'photo_area'
    | 'gift_box'
    | 'dance_floor'
    | 'refreshment_table'
    | 'wishes_board'
    | 'fireworks_control'
    | 'lantern_control'
    | 'garden_surprise'
    | 'guest_talk';
  label: string;
  actionVerb: string;
  position: THREE.Vector3;
  radius: number;
  seatId?: string;
  giftIndex?: number;
  guestId?: string;
}

export interface BirthdayGiftBoxState {
  id: string;
  index: number;
  title: string;
  fromLabel: string;
  description: string;
  colorHex: string;
  opened: boolean;
}

export interface BirthdayWishCard {
  id: string;
  author: string;
  text: string;
  color: string;
}

export interface BirthdayNpcDialogueState {
  id: string;
  name: string;
  roleLabel: string;
  text: string;
  accentColor: string;
}

export interface BirthdayHUDState {
  zoneName: string;
  zoneSubtitle: string;
  lightingMode: BirthdayLightingMode;
  ceremonyStage: BirthdayCeremonyStage;
  candlesLit: boolean;
  cakeCut: boolean;
  cakeSlicesRemaining: number;
  specialRecipients: SpecialCakeRecipientMeta[];
  guestsServedCake: boolean;
  activeSharingAction: string | null;
  fireworksActive: boolean;
  lanternsGlowing: boolean;
  isSeated: boolean;
  seatedLabel: string;
  isDancing: boolean;
  danceModeLabel: string;
  photoModeLabel: string | null;
  gifts: BirthdayGiftBoxState[];
  wishes: BirthdayWishCard[];
  discoveredSurprises: number;
  totalSurprises: number;
  nearestPrompt: { id: string; label: string; actionVerb: string } | null;
  activeModal: BirthdayModalKind;
  dialogue: BirthdayNpcDialogueState | null;
  bannerText: string | null;
  feedbackText: string | null;
  attendeeSummary: {
    compulsoryPresent: string[];
    friendsAndStaffCount: number;
  };
}

export const BIRTHDAY_ZONES: BirthdayZoneInfo[] = [
  {
    id: 'arrival_arch',
    name: 'Grand Floral Arrival Arch',
    subtitle: '27 December · Welcome to Sishna’s Birthday Surprise Island',
    x: 0,
    z: 62,
    radius: 16,
    icon: '🌺',
  },
  {
    id: 'central_cake_plaza',
    name: 'Central Birthday Celebration Plaza',
    subtitle: 'Sishna’s Grand Birthday Cake Pavilion & Family Gathering',
    x: 0,
    z: 0,
    radius: 22,
    icon: '🎂',
  },
  {
    id: 'photo_garden',
    name: 'Birthday Photo Garden',
    subtitle: 'Floral Backdrop · Family, Friends & Companion Portraits',
    x: -36,
    z: 14,
    radius: 15,
    icon: '📸',
  },
  {
    id: 'gift_pavilion',
    name: 'Royal Gift Pavilion',
    subtitle: 'Interactive Birthday Presents & Keepsakes',
    x: 36,
    z: 14,
    radius: 15,
    icon: '🎁',
  },
  {
    id: 'starlight_dance_floor',
    name: 'Starlight Dance Floor & Stage',
    subtitle: 'Solo, Companion & Group Celebration Dancing',
    x: 0,
    z: -42,
    radius: 18,
    icon: '💃',
  },
  {
    id: 'refreshment_terrace',
    name: 'Refreshment & Banquet Terrace',
    subtitle: 'Cake Serving Tables, Drinks, Snacks & Garden Seating',
    x: 36,
    z: 42,
    radius: 16,
    icon: '🧁',
  },
  {
    id: 'wishes_sanctuary',
    name: 'Magical Wishes Pavilion & Lantern Pond',
    subtitle: 'Glowing Wish Cards & Interactive Celebration Lanterns',
    x: -42,
    z: -32,
    radius: 16,
    icon: '✨',
  },
  {
    id: 'fireworks_overlook',
    name: 'Starlight Fireworks Overlook',
    subtitle: 'Safe Open-Lagoon Fireworks Display & Viewing Benches',
    x: 44,
    z: -44,
    radius: 16,
    icon: '🎆',
  },
  {
    id: 'floral_cascade_garden',
    name: 'Blossom Cascade & Secret Garden',
    subtitle: 'Scenic Waterfalls, Flower Arches & Hidden Surprises',
    x: -40,
    z: 46,
    radius: 18,
    icon: '🌸',
  },
];

export const INITIAL_BIRTHDAY_GIFTS: BirthdayGiftBoxState[] = [
  {
    id: 'gift_0',
    index: 0,
    title: 'Golden Jasmine Keepsake Locket',
    fromLabel: 'From Amma (Swapna) & Achan (Mohanan)',
    description: 'A warm handcrafted golden locket etched with a tiny lotus and "27 Dec" — blessed with love for the year ahead.',
    colorHex: '#e85d90',
    opened: false,
  },
  {
    id: 'gift_1',
    index: 1,
    title: 'Starlight Polaroid Memory Album',
    fromLabel: 'From Sahishna',
    description: 'A pastel lavender scrapbook filled with glittery stickers, doodle crowns, and space for tonight’s island photos!',
    colorHex: '#a97bf5',
    opened: false,
  },
  {
    id: 'gift_2',
    index: 2,
    title: 'Miniature Constellation Music Box',
    fromLabel: 'From Aswin',
    description: 'A thoughtful wind-up starlight music box that plays a gentle celebratory chime whenever you open its lid.',
    colorHex: '#4da8f0',
    opened: false,
  },
  {
    id: 'gift_3',
    index: 3,
    title: 'Glowing Origami Lantern Set',
    fromLabel: 'From Sneha, Niranjan & Antony',
    description: 'Three hand-folded rose-gold paper lanterns that float softly in the island breeze.',
    colorHex: '#f4b956',
    opened: false,
  },
  {
    id: 'gift_4',
    index: 4,
    title: 'Sparkling Floral Crown Tiara',
    fromLabel: 'From ECE Friends',
    description: 'A delicate bouquet-inspired tiara woven with luminous pearlescent blossoms.',
    colorHex: '#56c9a8',
    opened: false,
  },
  {
    id: 'gift_5',
    index: 5,
    title: 'Silver Bookmark & Calligraphy Set',
    fromLabel: 'From GECT Faculty & Staff',
    description: 'An elegant silver fountain pen and bookmark wishing Sishna brilliance and joy in every endeavour.',
    colorHex: '#e57c5e',
    opened: false,
  },
];

export const INITIAL_BIRTHDAY_WISHES: BirthdayWishCard[] = [
  {
    id: 'wish_1',
    author: 'Birthday Island',
    text: 'Happy Birthday, Sishna! May 27 December always shine with laughter, warmth, and magical adventures.',
    color: '#ffd4e8',
  },
  {
    id: 'wish_2',
    author: 'Family Corner',
    text: 'Wishing you endless happiness, good health, and bright dreams on your special day!',
    color: '#ffe8b8',
  },
  {
    id: 'wish_3',
    author: 'Friends Circle',
    text: 'Cheers to another wonderful year of memories, music, and celebrations together!',
    color: '#d8e6ff',
  },
  {
    id: 'wish_4',
    author: 'Starlight Garden',
    text: 'Tap below to hang your own personal birthday wish card on the glowing Wishes Tree.',
    color: '#e5d4ff',
  },
];
