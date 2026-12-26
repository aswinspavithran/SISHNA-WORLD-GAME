import * as THREE from 'three';
import type { EceStudentDialogueState } from './eceStudentsData';

export type CollegeCampusId =
  | 'jyothi_engineering_college'
  | 'gec_thrissur'
  | 'huggamug_cafe'
  | 'rapid_tech';

export interface CampusBoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  enabled?: boolean;
}

export interface CampusCircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export type CampusInteractionKind =
  | 'sit'
  | 'swing_sit'
  | 'door_toggle'
  | 'dept_inspect'
  | 'equipment_use'
  | 'lab_experiment'
  | 'room_toggle'
  | 'board_write'
  | 'cupboard_toggle'
  | 'wash_use'
  | 'water_drink'
  | 'library_read'
  | 'computer_use'
  | 'stage_event'
  | 'canteen_snack'
  | 'lemon_tea_order'
  | 'directory_open'
  | 'npc_talk';

export interface CampusInteractable {
  id: string;
  kind: CampusInteractionKind;
  label: string;
  actionVerb: string;
  detailText?: string;
  deptId?: string;
  position: THREE.Vector3;
  radius: number;
  seatPosition?: THREE.Vector3;
  seatRotationY?: number;
  exitPosition?: THREE.Vector3;
  swingSeatObject?: THREE.Object3D;
  doorId?: string;
  customActionId?: string;
  xpReward?: number;
}

export interface AnimatedCampusDoor {
  id: string;
  pivot: THREE.Object3D;
  colliderId: string;
  closedRotY: number;
  openRotY: number;
  isOpen: boolean;
  currentRotY: number;
}

export interface CampusZoneDef {
  id: string;
  index: number;
  label: string;
  shortLabel: string;
  title: string;
  category: string;
  description: string;
  equipmentHighlights: string[];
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
  insideMainBlock?: boolean;
}

export interface CampusAerialMarker {
  id: string;
  index: number;
  label: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  worldX: number;
  worldZ: number;
}

export type CompanionMode = 'off' | 'follow' | 'beside' | 'wait' | 'sit' | 'explore';

export type CompanionCommand =
  | 'call'
  | 'follow'
  | 'beside'
  | 'wait'
  | 'come'
  | 'sit'
  | 'stand'
  | 'explore'
  | 'talk'
  | 'dismiss';

export interface CompanionDialogueState {
  speaker: string;
  text: string;
  topics: string[];
  activeTopicIndex: number;
}

export interface CampusHUDState {
  campusId: CollegeCampusId;
  campusName: string;
  campusSubtitle: string;
  locationTitle: string;
  zoneName: string;
  zoneBannerText: string;
  zoneBannerVisible: boolean;
  nearestInteractable: {
    id: string;
    kind: CampusInteractionKind;
    label: string;
    actionVerb: string;
  } | null;
  isSeated: boolean;
  seatedLabel: string;
  companionMode: CompanionMode;
  companionStatusLabel: string;
  companionNote: string;
  companionDialogue: CompanionDialogueState | null;
  eceDialogue?: EceStudentDialogueState | null;
  facultyDialogue?: import('./gectFacultyData').GectFacultyDialogueState | null;
  npcLabelsEnabled?: boolean;
  discoveredCount: number;
  totalZones: number;
  xpEarnedSession: number;
  activeModal: null | 'directory';
  selectedDirectoryZoneId: string;
  playerPos: { x: number; y: number; z: number };
  isRunning: boolean;
  isAutoWalking: boolean;
  autoWalkLabel: string;
  navFeedback: string;
  cameraMode: 'follow' | 'aerial';
  aerialMarkers: CampusAerialMarker[];
  aerialPlayerPin: { screenX: number; screenY: number; visible: boolean };
  selectedAerialDest: string | null;
  lemonTeaOrdered?: boolean;
  lemonTeaBlend?: string;
  lemonTeaCupsEnjoyed?: number;
}

export interface CampusPlayableTextures {
  cliffTex: THREE.Texture;
  volcanicCliffTex: THREE.Texture;
  grassTex: THREE.Texture;
  sandTex: THREE.Texture;
  woodTex: THREE.Texture;
  palaceTex: THREE.Texture;
  modernTex: THREE.Texture;
  cloudTex: THREE.Texture;
}

export interface BuiltCampusWorld {
  group: THREE.Group;
  zones: CampusZoneDef[];
  walkTargets: THREE.Object3D[];
  doors: AnimatedCampusDoor[];
  sampleWalkableY: (x: number, z: number) => number | null;
  getZoneInfo: (x: number, z: number) => CampusZoneDef;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  defaultAerialTarget: THREE.Vector3;
  defaultAerialDist: number;
  maxAerialDist?: number;
  navCellSize?: number;
  defaultCamDist?: number;
  updateDynamic?: (dt: number, elapsed: number, playerPos?: THREE.Vector3) => void;
  onCustomAction?: (action: string, payload?: string) => string | void;
}

/**
 * Jyothi Engineering College, Cheruthuruthy — Authoritative Zones
 * Matched to WhatsApp_Image_2026-12-25_at_4.29.30_PM.jpeg (Aerial Map)
 * and Max_a_SISHNA-WORLD___JYOTH.png (11-Panel Architectural Collage).
 *
 * All 6 engineering departments (Mechanical, Civil, EEE, Mechatronics, CSE, AI)
 * are located INSIDE the unified Main Academic Block (Left & Right Wings + Central Bridge).
 */
export const JYOTHI_ZONES: CampusZoneDef[] = [
  {
    id: 'jec_main_block',
    index: 1,
    label: 'Central Academic Bridge',
    shortLabel: 'Central Bridge',
    title: '01 · CENTRAL ACADEMIC BRIDGE BUILDING',
    category: '1F–3F Connecting Bridges (Independent 4F)',
    description:
      'The signature bridge-like central academic building of Jyothi Engineering College linking the Left and Right 4-floor department blocks across Floors 1, 2, and 3 (with independent 4th floors) plus central staircases and campus directory.',
    equipmentHighlights: ['1F–3F Walkable Bridges', 'Independent 4th Floors', 'Central Staircases', 'Department Directory'],
    spawnX: 0,
    spawnZ: 24,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 16,
    aerialZ: 4,
    aerialFocusDist: 92,
    walkX: 0,
    walkZ: 20,
  },
  {
    id: 'jec_eee_dept',
    index: 2,
    label: 'EEE Dept (Left Block · 1F)',
    shortLabel: 'EEE (Left 1F)',
    title: '02 · ELECTRICAL & ELECTRONICS ENGG (LEFT 1F)',
    category: 'Left 4-Floor Block · Floor 1',
    description:
      'First floor of the Left 4-floor Academic Building housing 4 year-wise EEE classrooms, HOD room, faculty/staff room, notice boards, toilets, and independent left staircase.',
    equipmentHighlights: ['4 Year Classrooms', 'EEE HOD & Staff Room', 'Independent Staircase', 'Floor 1 Bridge Access'],
    spawnX: -28,
    spawnZ: 12,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -31,
    aerialY: 12,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: -28,
    walkZ: 12,
    insideMainBlock: true,
  },
  {
    id: 'jec_mech_dept',
    index: 3,
    label: 'Mechanical Dept (Left Block · 2F)',
    shortLabel: 'Mech (Left 2F)',
    title: '03 · MECHANICAL ENGINEERING (LEFT 2F)',
    category: 'Left 4-Floor Block · Floor 2',
    description:
      'Second floor of the Left Academic Building with 4 year-wise Mechanical classrooms, HOD room, faculty room, notice boards, toilets, and Floor 2 bridge connection.',
    equipmentHighlights: ['4 Year Classrooms', 'Mechanical HOD Room', 'Faculty Room & Toilets', 'Floor 2 Bridge Access'],
    spawnX: -28,
    spawnZ: 4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -31,
    aerialY: 16,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: -28,
    walkZ: 4,
    insideMainBlock: true,
  },
  {
    id: 'jec_mechatronics_dept',
    index: 4,
    label: 'Mechatronics Dept (Left Block · 3F)',
    shortLabel: 'Mechatronics (3F)',
    title: '04 · MECHATRONICS ENGINEERING (LEFT 3F)',
    category: 'Left 4-Floor Block · Floor 3',
    description:
      'Third floor of the Left Academic Building featuring 4 year-wise Mechatronics classrooms, HOD room, staff room, notice boards, toilets, and Floor 3 bridge access.',
    equipmentHighlights: ['4 Year Classrooms', 'Mechatronics HOD Room', 'Floor 3 Bridge Access', 'Independent Staircase'],
    spawnX: -28,
    spawnZ: -4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -31,
    aerialY: 20,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: -28,
    walkZ: -4,
    insideMainBlock: true,
  },
  {
    id: 'jec_ai_dept',
    index: 5,
    label: 'Robotics & AI Dept (Left Block · 4F)',
    shortLabel: 'Robotics & AI (4F)',
    title: '05 · ROBOTICS & ARTIFICIAL INTELLIGENCE (LEFT 4F)',
    category: 'Left 4-Floor Block · Independent Floor 4',
    description:
      'Independent fourth floor of the Left Academic Building (no connecting bridge) reached via the independent left staircase, housing 4 year-wise Robotics & AI classrooms, HOD room, and staff room.',
    equipmentHighlights: ['Independent 4th Floor', '4 Year Classrooms', 'Robotics & AI HOD Room', 'Left Staircase Access'],
    spawnX: -28,
    spawnZ: -10,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -31,
    aerialY: 24,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: -28,
    walkZ: -10,
    insideMainBlock: true,
  },
  {
    id: 'jec_cse_dept',
    index: 6,
    label: 'CSE Dept (Right Block · 1F & 2F)',
    shortLabel: 'CSE (Right 1F–2F)',
    title: '06 · COMPUTER SCIENCE & ENGG (RIGHT 1F & 2F)',
    category: 'Right 4-Floor Block · Floors 1 & 2',
    description:
      'First and Second floors of the Right Academic Building dedicated to CSE: 1st & 2nd Year classrooms + HOD room on 1F, and 3rd & 4th Year classrooms + labs on 2F.',
    equipmentHighlights: ['1F: 1st & 2nd Yr CSE + HOD', '2F: 3rd & 4th Yr CSE + Labs', 'Faculty Rooms & Toilets', '1F & 2F Bridge Access'],
    spawnX: 28,
    spawnZ: 12,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 31,
    aerialY: 14,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: 28,
    walkZ: 12,
    insideMainBlock: true,
  },
  {
    id: 'jec_ece_dept',
    index: 7,
    label: 'ECE Dept (Right Block · 3F)',
    shortLabel: 'ECE (Right 3F)',
    title: '07 · ELECTRONICS & COMMUNICATION ENGG (RIGHT 3F)',
    category: 'Right 4-Floor Block · Floor 3',
    description:
      'Third floor of the Right Academic Building housing 4 year-wise ECE classrooms, ECE HOD room, staff room, notice boards, toilets, and Floor 3 bridge connection.',
    equipmentHighlights: ['4 Year Classrooms', 'ECE HOD & Staff Room', 'Floor 3 Bridge Access', 'Independent Staircase'],
    spawnX: 28,
    spawnZ: -4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 31,
    aerialY: 20,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: 28,
    walkZ: -4,
    insideMainBlock: true,
  },
  {
    id: 'jec_civil_dept',
    index: 8,
    label: 'Civil Dept (Right Block · 4F)',
    shortLabel: 'Civil (Right 4F)',
    title: '08 · CIVIL ENGINEERING (RIGHT 4F)',
    category: 'Right 4-Floor Block · Independent Floor 4',
    description:
      'Independent fourth floor of the Right Academic Building (no connecting bridge) reached via the independent right staircase, with 4 year-wise Civil classrooms, HOD room, and staff room.',
    equipmentHighlights: ['Independent 4th Floor', '4 Year Classrooms', 'Civil HOD & Staff Room', 'Right Staircase Access'],
    spawnX: 28,
    spawnZ: -10,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 31,
    aerialY: 24,
    aerialZ: 0,
    aerialFocusDist: 56,
    walkX: 28,
    walkZ: -10,
    insideMainBlock: true,
  },
  {
    id: 'jec_canteen_gardens',
    index: 9,
    label: 'Admin Block & College Canteen',
    shortLabel: 'Admin & Canteen',
    title: '09 · ADMINISTRATIVE BLOCK & LARGE CANTEEN',
    category: 'South-West Academic Plaza',
    description:
      'Administrative offices on the upper floor with a spacious, interactive Kerala college canteen below featuring 8 dining tables, serving counter, menu board (Dosa, Idli, Puttu, Porotta, Meals, Biriyani, Puffs, Tea, Coffee, Juices), water cooler, and wash area.',
    equipmentHighlights: ['Admin Offices Above', 'Large Interactive Canteen', 'Kerala Food & Drinks Menu', '8 Dining Tables & Wash Area'],
    spawnX: -24,
    spawnZ: 42,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -24,
    aerialY: 14,
    aerialZ: 34,
    aerialFocusDist: 52,
    walkX: -24,
    walkZ: 36,
  },
  {
    id: 'jec_amphitheatre',
    index: 10,
    label: 'Stage & Amphitheatre',
    shortLabel: 'Stage & Amphi',
    title: '10 · CAMPUS STAGE & TIERED AMPHITHEATRE',
    category: 'Rear Event Arena (Behind 2F Bridge)',
    description:
      'Raised event performance stage behind the central academic bridge area, paired with a large 7-tier semi-circular open-air amphitheatre for arts programmes, speeches, and campus festivals.',
    equipmentHighlights: ['Raised Event Stage', 'Backdrop, Truss & Speakers', '7-Tier Amphitheatre Seating', 'Cultural Event Space'],
    spawnX: 0,
    spawnZ: -26,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 16,
    aerialZ: -36,
    aerialFocusDist: 64,
    walkX: 0,
    walkZ: -26,
  },
  {
    id: 'jec_main_gate',
    index: 11,
    label: 'Main Gate (Extreme Left)',
    shortLabel: 'Main Gate',
    title: '11 · MAIN COLLEGE ENTRANCE GATE',
    category: 'Extreme Left Campus Entry',
    description:
      'Grand arched main entrance gate of Jyothi Engineering College at the extreme left with college name board, security cabin, vehicle entry lane, and pedestrian walkway.',
    equipmentHighlights: ['Entrance Arch & Name Board', 'Security Cabin', 'Main Vehicle Road', 'Pedestrian Walkway'],
    spawnX: -98,
    spawnZ: 48,
    spawnRotY: Math.PI * 0.5,
    camYaw: 0,
    aerialX: -102,
    aerialY: 16,
    aerialZ: 48,
    aerialFocusDist: 58,
    walkX: -98,
    walkZ: 48,
  },
  {
    id: 'jec_ladies_hostel',
    index: 12,
    label: 'Ladies Hostel (Extreme Left)',
    shortLabel: 'Ladies Hostel',
    title: '12 · LADIES HOSTEL BLOCK',
    category: 'Extreme Left Residential Zone',
    description:
      'Multi-floor Ladies Hostel positioned on the extreme left near the main entrance, clearly separated from academic blocks, with reception/warden area, common sitting spaces, and residential privacy.',
    equipmentHighlights: ['Multi-Floor Residential Block', 'Warden & Reception Desk', 'Common Sitting Area', 'Courtyard Benches'],
    spawnX: -86,
    spawnZ: -2,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -86,
    aerialY: 16,
    aerialZ: -16,
    aerialFocusDist: 58,
    walkX: -86,
    walkZ: -4,
  },
  {
    id: 'jec_hostels',
    index: 13,
    label: 'Boys Hostel (Extreme Right)',
    shortLabel: 'Boys Hostel',
    title: '13 · BOYS HOSTEL BLOCK',
    category: 'Extreme Right Residential Zone',
    description:
      'Multi-floor Boys Hostel on the extreme right side of campus with reception/warden area, student rooms, common room, and courtyard benches next to the sports playground.',
    equipmentHighlights: ['Multi-Floor Residential Block', 'Reception & Common Room', 'Courtyard Seating', 'Playground Access'],
    spawnX: 86,
    spawnZ: -8,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 86,
    aerialY: 16,
    aerialZ: -22,
    aerialFocusDist: 58,
    walkX: 86,
    walkZ: -10,
  },
  {
    id: 'jec_playground',
    index: 14,
    label: 'Sports Playground (Extreme Right)',
    shortLabel: 'Playground',
    title: '14 · JYOTHI SPORTS PLAYGROUND',
    category: 'Extreme Right Athletics Ground',
    description:
      'Spacious outdoor sports playground beside the Boys Hostel with football/cricket field markings, goalposts, spectator bleachers, and shaded perimeter walking paths.',
    equipmentHighlights: ['Football & Cricket Ground', 'Goalposts & Pitch Lines', 'Spectator Bleachers', 'Walking Track'],
    spawnX: 74,
    spawnZ: 20,
    spawnRotY: Math.PI * 0.5,
    camYaw: 0,
    aerialX: 92,
    aerialY: 20,
    aerialZ: 20,
    aerialFocusDist: 72,
    walkX: 80,
    walkZ: 20,
  },
];

/**
 * Government Engineering College Thrissur (GECT), Ramavarmapuram — Authoritative Zones
 * Matched to Max_a_MASTER_PROMPT___GOVE.png (23-Index Aerial Map),
 * Max_a_MASTER_PROMPT___GEC_.png (18-Panel Architectural Collage),
 * and image.png (Iconic Red-and-Yellow Main Building Front Photo).
 */
export const GECT_ZONES: CampusZoneDef[] = [
  {
    id: 'gec_main_gate',
    index: 0,
    label: 'Main Gate & Entrance Road',
    shortLabel: 'Main Gate',
    title: 'GECT MAIN GATE · RAMAVARMAPURAM',
    category: 'South Entrance Avenue',
    description:
      'The welcoming main entrance arch of Government Engineering College Thrissur (ESTD. 1957) with its security cabin, heritage name board, and wide tree-lined campus avenue.',
    equipmentHighlights: ['Main Entrance Arch', 'Security Cabin', 'Heritage Name Board', 'Tree-Lined Avenue'],
    spawnX: 0,
    spawnZ: 208,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 18,
    aerialZ: 196,
    aerialFocusDist: 110,
    walkX: 0,
    walkZ: 190,
  },
  {
    id: 'gec_huggamug',
    index: 1,
    label: '1 · Hugga Mug Cafe',
    shortLabel: '1. Hugga Mug',
    title: '01 · HUGGA MUG CAFE',
    category: 'North-West Campus Corner',
    description:
      'Popular student hangout cafe at the northwest corner of GECT serving lemon tea, coffee, and snacks with shaded outdoor benches.',
    equipmentHighlights: ['Serving Kiosk', 'Outdoor Seating', 'Shaded Courtyard', 'Lemon Tea & Snacks'],
    spawnX: -422,
    spawnZ: -142,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -422,
    aerialY: 14,
    aerialZ: -162,
    aerialFocusDist: 90,
    walkX: -422,
    walkZ: -142,
  },
  {
    id: 'gec_canteen',
    index: 2,
    label: '2 · College Canteen',
    shortLabel: '2. Canteen',
    title: '02 · GECT COLLEGE CANTEEN',
    category: 'West Student Dining Area',
    description:
      'The lively GECT College Canteen with serving counter, spacious dining hall, and shaded outdoor hangout benches overlooking the western road.',
    equipmentHighlights: ['Serving Counter', 'Dining Hall Tables', 'Outdoor Hangout Benches', 'Fresh Kerala Snacks'],
    spawnX: -422,
    spawnZ: -52,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -422,
    aerialY: 14,
    aerialZ: -72,
    aerialFocusDist: 90,
    walkX: -422,
    walkZ: -52,
  },
  {
    id: 'gec_civil_workshop',
    index: 3,
    label: '3 · Civil Workshop',
    shortLabel: '3. Civil Workshop',
    title: '03 · CIVIL WORKSHOP',
    category: 'North-West Practical Facility',
    description:
      'Dedicated Civil Engineering Workshop featuring heavy material testing bays, masonry practice zones, and wide service doors.',
    equipmentHighlights: ['Material Testing Bays', 'Wide Workshop Doors', 'Structural Rigs', 'Service Yard'],
    spawnX: -322,
    spawnZ: -136,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -322,
    aerialY: 14,
    aerialZ: -158,
    aerialFocusDist: 95,
    walkX: -322,
    walkZ: -136,
  },
  {
    id: 'gec_mech_workshop',
    index: 4,
    label: '4 · Mechanical Workshop',
    shortLabel: '4. Mech Workshop',
    title: '04 · MECHANICAL WORKSHOP',
    category: 'North-West Engineering Workshop',
    description:
      'Central Mechanical Workshop housing fitting, welding, smithy, foundry, and carpentry bays with heavy workbenches and machine tools.',
    equipmentHighlights: ['Fitting & Welding Bays', 'Carpentry & Smithy', 'Heavy Workbenches', 'Large Bay Doors'],
    spawnX: -218,
    spawnZ: -136,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -218,
    aerialY: 14,
    aerialZ: -158,
    aerialFocusDist: 95,
    walkX: -218,
    walkZ: -136,
  },
  {
    id: 'gec_chemical_dept',
    index: 5,
    label: '5 · Chemical Engineering Dept',
    shortLabel: '5. Chemical',
    title: '05 · CHEMICAL ENGINEERING DEPARTMENT',
    category: 'Full Interactive Department',
    description:
      'Complete Chemical Engineering Department with 4 year-wise classrooms, HOD office, process control & fluid/heat-transfer laboratories, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Process & Fluid Labs', 'Tree Swing & Water Purifier'],
    spawnX: -120,
    spawnZ: -134,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -120,
    aerialY: 16,
    aerialZ: -158,
    aerialFocusDist: 105,
    walkX: -120,
    walkZ: -134,
  },
  {
    id: 'gec_production_dept',
    index: 6,
    label: '6 · Production Engineering Dept',
    shortLabel: '6. Production',
    title: '06 · PRODUCTION ENGINEERING DEPARTMENT',
    category: 'Full Interactive Department',
    description:
      'Complete Production Engineering Department with 4 year-wise classrooms, HOD office, CNC manufacturing & metrology/CAD laboratories, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'CNC & Metrology Labs', 'Tree Swing & Water Purifier'],
    spawnX: -40,
    spawnZ: -100,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -40,
    aerialY: 16,
    aerialZ: -124,
    aerialFocusDist: 105,
    walkX: -40,
    walkZ: -100,
  },
  {
    id: 'gec_cse_dept',
    index: 7,
    label: '7 · CSE Department',
    shortLabel: '7. CSE Dept',
    title: '07 · COMPUTER SCIENCE & ENGINEERING (CSE)',
    category: 'Full Interactive Department',
    description:
      'Complete Computer Science & Engineering Department with 4 year-wise classrooms, HOD office, programming & networking/server laboratories, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Programming & Server Labs', 'Tree Swing & Water Purifier'],
    spawnX: 38,
    spawnZ: -100,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 38,
    aerialY: 16,
    aerialZ: -124,
    aerialFocusDist: 105,
    walkX: 38,
    walkZ: -100,
  },
  {
    id: 'gec_ece_dept',
    index: 8,
    label: '8 · ECE Department',
    shortLabel: '8. ECE Dept',
    title: '08 · ELECTRONICS & COMMUNICATION ENGG (ECE)',
    category: 'Full Interactive Department',
    description:
      'Complete Electronics & Communication Engineering Department with 4 year-wise classrooms, HOD office, oscilloscopes/communication/microprocessor labs, 14 ECE students, 8 ECE faculty, wash facilities, purifier, and tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Oscilloscopes & Comm Labs', '14 ECE Students & Faculty'],
    spawnX: 116,
    spawnZ: -100,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 116,
    aerialY: 16,
    aerialZ: -124,
    aerialFocusDist: 105,
    walkX: 116,
    walkZ: -100,
  },
  {
    id: 'gec_civil_dept',
    index: 9,
    label: '9 · Civil Engineering Dept',
    shortLabel: '9. Civil Dept',
    title: '09 · CIVIL ENGINEERING DEPARTMENT',
    category: 'Full Interactive Department',
    description:
      'Complete Civil Engineering Department with 4 year-wise classrooms, HOD office, concrete testing & surveying/soil mechanics laboratories, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Concrete & Surveying Labs', 'Tree Swing & Water Purifier'],
    spawnX: -322,
    spawnZ: -42,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -322,
    aerialY: 16,
    aerialZ: -66,
    aerialFocusDist: 105,
    walkX: -322,
    walkZ: -42,
  },
  {
    id: 'gec_mech_dept',
    index: 10,
    label: '10 · Mechanical Engineering Dept',
    shortLabel: '10. Mech Dept',
    title: '10 · MECHANICAL ENGINEERING DEPARTMENT',
    category: 'Full Interactive Department',
    description:
      'Complete Mechanical Engineering Department with 4 year-wise classrooms, HOD office, thermal/fluid & machine-tools/material testing laboratories, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Lathe & Thermal Labs', 'Tree Swing & Water Purifier'],
    spawnX: -218,
    spawnZ: -42,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -218,
    aerialY: 16,
    aerialZ: -66,
    aerialFocusDist: 105,
    walkX: -218,
    walkZ: -42,
  },
  {
    id: 'gec_small_ground',
    index: 11,
    label: '11 · Small Ground',
    shortLabel: '11. Small Ground',
    title: '11 · GECT SMALL GROUND',
    category: 'South-West Open Field',
    description:
      'Lush rectangular open green ground in the southwest campus beside the Main Building and Canteen road, lined with shade trees and walking paths.',
    equipmentHighlights: ['Open Green Field', 'Walking Paths', 'Shaded Perimeter Trees', 'Student Benches'],
    spawnX: -396,
    spawnZ: 82,
    spawnRotY: -Math.PI * 0.5,
    camYaw: Math.PI * 0.5,
    aerialX: -416,
    aerialY: 14,
    aerialZ: 82,
    aerialFocusDist: 120,
    walkX: -396,
    walkZ: 82,
  },
  {
    id: 'gec_main_building',
    index: 12,
    label: '12 · Main Building',
    shortLabel: '12. Main Bldg',
    title: '12 · GECT MAIN ACADEMIC BUILDING',
    category: 'Heritage Red-and-Yellow Landmark',
    description:
      'The iconic 4-story red-and-yellow gridded Main Building of GEC Thrissur with its curved red-and-white parabolic entrance arch, flagpole, sculpted front hedge garden, Administrative & Principal Office, and East Wing ROS Robotics Lab.',
    equipmentHighlights: ['Red-and-Yellow Louver Grid', 'Curved Parabolic Arch', 'Admin & Principal Office', 'ROS Robotics Lab'],
    spawnX: -268,
    spawnZ: 108,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -268,
    aerialY: 22,
    aerialZ: 62,
    aerialFocusDist: 135,
    walkX: -268,
    walkZ: 102,
  },
  {
    id: 'gec_quarters_4',
    index: 13,
    label: '13 · Staff Quarters Area 4',
    shortLabel: '13. Quarters 4',
    title: '13 · STAFF QUARTERS AREA 4',
    category: 'North-East Residential Zone',
    description:
      'Quiet tree-lined residential cluster of staff quarters in the northeast sector of campus with terraced gardens and access lanes.',
    equipmentHighlights: ['Multi-Building Quarters', 'Terracotta Roofs', 'Landscaped Gardens', 'Shaded Access Lane'],
    spawnX: 292,
    spawnZ: -130,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 318,
    aerialY: 16,
    aerialZ: -150,
    aerialFocusDist: 110,
    walkX: 292,
    walkZ: -130,
  },
  {
    id: 'gec_main_ground',
    index: 14,
    label: '14 · GECT Main Ground & SFI Seating',
    shortLabel: '14. Main Ground',
    title: '14 · GECT MAIN GROUND & RED-STONE SFI SEATING',
    category: 'Central Sports Ground & Landmark',
    description:
      'The expansive oval green GECT Main Ground with athletics track, football field markings, volleyball & basketball courts, and the landmark red-stone SFI sofa-like seating structure on the right side of the road beside the Main Ground and Main Academic Block.',
    equipmentHighlights: ['Oval Athletics Track', 'Red-Stone SFI Seating', 'Volleyball & Basketball Courts', 'Shaded Spectator Benches'],
    spawnX: -156,
    spawnZ: 52,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: -80,
    aerialY: 22,
    aerialZ: 48,
    aerialFocusDist: 165,
    walkX: -154,
    walkZ: 52,
  },
  {
    id: 'gec_architecture',
    index: 15,
    label: '15 · Architecture Block',
    shortLabel: '15. Architecture',
    title: '15 · ARCHITECTURE BLOCK',
    category: 'East-Central Design Studio',
    description:
      'Distinctive terracotta-accented School of Architecture block featuring design studios, exhibition corridors, and landscaped courtyards.',
    equipmentHighlights: ['Design Studios', 'Drafting Tables', 'Terracotta Facade', 'Courtyard Walkway'],
    spawnX: 74,
    spawnZ: -6,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 74,
    aerialY: 16,
    aerialZ: -30,
    aerialFocusDist: 100,
    walkX: 74,
    walkZ: -6,
  },
  {
    id: 'gec_pg_block',
    index: 16,
    label: '16 · PG Block',
    shortLabel: '16. PG Block',
    title: '16 · POSTGRADUATE (PG) BLOCK',
    category: 'East-Central Research Wing',
    description:
      'Postgraduate academic and research block housing M.Tech seminar halls, research labs, and faculty offices beside the Architecture Block.',
    equipmentHighlights: ['M.Tech Seminar Halls', 'Research Labs', 'Entrance Portico', 'Campus Avenue'],
    spawnX: 188,
    spawnZ: -6,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 188,
    aerialY: 16,
    aerialZ: -30,
    aerialFocusDist: 100,
    walkX: 188,
    walkZ: -6,
  },
  {
    id: 'gec_mens_hostel',
    index: 17,
    label: "17 · Men's Hostel Area",
    shortLabel: "17. Men's Hostel",
    title: "17 · MEN'S HOSTEL AREA",
    category: 'Central-East Residential Complex',
    description:
      "Multi-building Men's Hostel residential precinct nestled in lush greenery east of the Main Ground, with courtyard pathways and outdoor benches.",
    equipmentHighlights: ['Multi-Block Hostels', 'Courtyard Paths', 'Student Hangout Benches', 'Lush Shade Trees'],
    spawnX: 72,
    spawnZ: 98,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 72,
    aerialY: 16,
    aerialZ: 66,
    aerialFocusDist: 110,
    walkX: 72,
    walkZ: 98,
  },
  {
    id: 'gec_mens_mess',
    index: 18,
    label: "18 · Men's Hostel Mess",
    shortLabel: "18. Men's Mess",
    title: "18 · MEN'S HOSTEL MESS",
    category: 'Hostel Dining Facility',
    description:
      "Spacious Men's Hostel Mess dining hall serving student residents right south of the Men's Hostel blocks.",
    equipmentHighlights: ['Dining Hall', 'Serving Counter', 'Covered Verandah', 'Hostel Walkway'],
    spawnX: 72,
    spawnZ: 168,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 72,
    aerialY: 14,
    aerialZ: 148,
    aerialFocusDist: 95,
    walkX: 72,
    walkZ: 168,
  },
  {
    id: 'gec_quarters_1',
    index: 19,
    label: '19 · Staff Quarters Area 1',
    shortLabel: '19. Quarters 1',
    title: '19 · STAFF QUARTERS AREA 1',
    category: 'East Residential Precinct',
    description:
      'Cluster of faculty and staff residential quarters surrounded by tropical gardens and flowering trees south of the PG Block.',
    equipmentHighlights: ['Residential Quarters', 'Tropical Gardens', 'Pedestrian Paths', 'Streetlights'],
    spawnX: 172,
    spawnZ: 66,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 198,
    aerialY: 14,
    aerialZ: 66,
    aerialFocusDist: 100,
    walkX: 172,
    walkZ: 66,
  },
  {
    id: 'gec_quarters_3',
    index: 20,
    label: '20 · Staff Quarters Area 3',
    shortLabel: '20. Quarters 3',
    title: '20 · STAFF QUARTERS AREA 3',
    category: 'East-Central Residential Precinct',
    description:
      'Peaceful residential staff quarters nestled between Staff Quarters Area 1 and the Ladies Hostel avenue.',
    equipmentHighlights: ['Residential Cluster', 'Flowering Gardens', 'Connected Road', 'Shaded Walkways'],
    spawnX: 288,
    spawnZ: 32,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 318,
    aerialY: 14,
    aerialZ: 32,
    aerialFocusDist: 100,
    walkX: 288,
    walkZ: 32,
  },
  {
    id: 'gec_quarters_2',
    index: 21,
    label: '21 · Staff Quarters Area 2',
    shortLabel: '21. Quarters 2',
    title: '21 · STAFF QUARTERS AREA 2',
    category: 'South-East Residential Precinct',
    description:
      'South-eastern residential quarters group along the curving avenue near the Government Dispensary.',
    equipmentHighlights: ['Residential Buildings', 'Curved Access Road', 'Lush Greenery', 'Street Lighting'],
    spawnX: 288,
    spawnZ: 144,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 318,
    aerialY: 14,
    aerialZ: 144,
    aerialFocusDist: 100,
    walkX: 288,
    walkZ: 144,
  },
  {
    id: 'gec_ladies_hostel',
    index: 22,
    label: '22 · Ladies Hostel Area & Mess',
    shortLabel: '22. Ladies Hostel',
    title: '22 · LADIES HOSTEL AREA & MESS',
    category: 'East Residential Complex',
    description:
      'Multi-wing Ladies Hostel and Mess complex along the eastern campus avenue with terracotta pitched roofs, landscaped courtyard, and secure walkways.',
    equipmentHighlights: ['Multi-Wing Hostel', 'Ladies Mess Hall', 'Landscaped Courtyard', 'Shaded Paths'],
    spawnX: 386,
    spawnZ: 10,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 422,
    aerialY: 16,
    aerialZ: 10,
    aerialFocusDist: 115,
    walkX: 386,
    walkZ: 10,
  },
  {
    id: 'gec_dispensary',
    index: 23,
    label: '23 · Government Dispensary',
    shortLabel: '23. Dispensary',
    title: '23 · GOVERNMENT DISPENSARY',
    category: 'South-East Campus Medical Centre',
    description:
      'Campus Government Dispensary at the southeastern corner providing medical consultation and first-aid care with clear signage and accessible entrance.',
    equipmentHighlights: ['Medical Consultation Room', 'Dispensary Signage', 'Accessible Entrance', 'Garden Surround'],
    spawnX: 392,
    spawnZ: 144,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.5,
    aerialX: 422,
    aerialY: 14,
    aerialZ: 144,
    aerialFocusDist: 95,
    walkX: 392,
    walkZ: 144,
  },
  {
    id: 'gec_eee_dept',
    index: 24,
    label: 'EEE Department',
    shortLabel: 'EEE Dept',
    title: 'ELECTRICAL & ELECTRONICS ENGINEERING (EEE)',
    category: 'Full Interactive Department',
    description:
      'Complete Electrical & Electronics Engineering Department with 4 year-wise classrooms, HOD office, electrical machines, transformers, power systems & control panel labs, wash facilities, drinking-water purifier, and outdoor tree swing.',
    equipmentHighlights: ['4 Year Classrooms', 'HOD Office', 'Electrical Machines & Control Labs', 'Tree Swing & Water Purifier'],
    spawnX: 194,
    spawnZ: -100,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 194,
    aerialY: 16,
    aerialZ: -124,
    aerialFocusDist: 105,
    walkX: 194,
    walkZ: -100,
  },
  {
    id: 'gec_library',
    index: 25,
    label: 'Central Library',
    shortLabel: 'Central Library',
    title: 'GECT CENTRAL LIBRARY',
    category: 'Knowledge & Digital Study Hub',
    description:
      'The GECT Central Library featuring tall wooden book stacks, sunlit reading hall tables, and a digital reference section.',
    equipmentHighlights: ['Tall Book Stacks', 'Reading Hall', 'Digital Library Terminals', 'Quiet Study Zone'],
    spawnX: 38,
    spawnZ: -156,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 38,
    aerialY: 16,
    aerialZ: -176,
    aerialFocusDist: 95,
    walkX: 38,
    walkZ: -156,
  },
  {
    id: 'gec_auditorium',
    index: 26,
    label: 'GECT Auditorium',
    shortLabel: 'Auditorium',
    title: 'GECT COLLEGE AUDITORIUM',
    category: 'Cultural & Event Hall',
    description:
      'The red-and-white GECT College Auditorium with a spacious performance stage, tiered red seating, and foyer for technical fests and cultural events.',
    equipmentHighlights: ['Performance Stage', 'Red Tiered Seating', 'Stage Lighting', 'Event Foyer'],
    spawnX: 118,
    spawnZ: -156,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 118,
    aerialY: 16,
    aerialZ: -176,
    aerialFocusDist: 95,
    walkX: 118,
    walkZ: -156,
  },
];

/**
 * Huggamug Cafe (HUGGA MUG Caffe) — Night-time Open-Air Courtyard Zones
 */
export const HUGGAMUG_ZONES: CampusZoneDef[] = [
  {
    id: 'hm_courtyard_entrance',
    index: 1,
    label: 'Courtyard Entrance',
    shortLabel: 'Entrance',
    title: '01 · HUGGA MUG CAFFE COURTYARD',
    category: 'Open-Air Night Courtyard',
    description:
      'Step onto the rectangular grey stone tiles with lush green grass-lined joints beneath a glowing canopy of crisscrossing golden-amber string lights.',
    equipmentHighlights: ['Grass-Jointed Stone Tiles', 'Golden String-Light Canopy', 'Evening Street Glow', 'Open-Air Kerala Vibe'],
    spawnX: -0.4,
    spawnZ: 12.2,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -0.4,
    aerialY: 5,
    aerialZ: 11.0,
    aerialFocusDist: 18,
    walkX: -0.4,
    walkZ: 11.4,
  },
  {
    id: 'hm_serving_counter',
    index: 2,
    label: 'Serving Counter & Menu',
    shortLabel: 'Serving Counter',
    title: '02 · HUGGA MUG SERVING COUNTER',
    category: 'Order Signature Lemon Tea',
    description:
      'The sleek white-fascia corner kiosk with warm linear LED eaves, dark grey stone lower counter, warm wood HUGGA MUG Caffe signboard, black-and-white back-wall menu board, and steaming stainless tea urns.',
    equipmentHighlights: ['Wood HUGGA MUG Caffe Sign', 'Black & White Menu Board', 'Stainless Tea/Coffee Urns', 'Glass Snack Display'],
    spawnX: -0.6,
    spawnZ: -2.2,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -0.2,
    aerialY: 5,
    aerialZ: -4.2,
    aerialFocusDist: 16,
    walkX: -0.6,
    walkZ: -2.4,
  },
  {
    id: 'hm_corner_window',
    index: 3,
    label: 'Corner Window & Mug Logo',
    shortLabel: 'Corner Logo',
    title: '03 · CORNER WINDOW & HUGGING MUG LOGO',
    category: 'Iconic Kiosk Corner',
    description:
      'The unmistakable left corner of HUGGA MUG Caffe featuring the white-framed glass window, lush potted hedges, and the warm wood panel displaying the white mug-with-hugging-hands emblem.',
    equipmentHighlights: ['White-Framed Glass Window', 'Hugging-Hands Mug Logo', 'Warm Linear LED Under-Eaves', 'Potted Green Hedges'],
    spawnX: -7.2,
    spawnZ: -1.4,
    spawnRotY: Math.PI * 0.72,
    camYaw: -0.5,
    aerialX: -6.4,
    aerialY: 5,
    aerialZ: -3.2,
    aerialFocusDist: 16,
    walkX: -7.2,
    walkZ: -1.4,
  },
  {
    id: 'hm_string_light_patio',
    index: 4,
    label: 'String-Light Bench Patio',
    shortLabel: 'Bench Patio',
    title: '04 · STRING-LIGHT BENCH PATIO',
    category: 'Open-Air Seating',
    description:
      'Black steel-frame wooden benches and dark-top tables arranged directly beneath the warm golden-amber fairy lights—the favourite spot to sit and sip steaming Kerala Lemon Tea.',
    equipmentHighlights: ['Black Steel & Wood Benches', 'Steaming Lemon Tea Service', 'Crisscrossing Fairy Lights', 'Grass-Lined Stone Paving'],
    spawnX: -0.4,
    spawnZ: 5.4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -0.4,
    aerialY: 5,
    aerialZ: 4.8,
    aerialFocusDist: 18,
    walkX: -0.4,
    walkZ: 5.4,
  },
  {
    id: 'hm_hedge_lounge',
    index: 5,
    label: 'Potted Hedge Lounge',
    shortLabel: 'Hedge Lounge',
    title: '05 · POTTED HEDGE COURTYARD SIDE',
    category: 'Lush Green Border',
    description:
      'A cozy seating table tucked beside the row of lush green potted hedges lining the left border of the HUGGA MUG courtyard.',
    equipmentHighlights: ['Lush Potted Hedges', 'Cozy Side Bench Table', 'Soft Warm String Lights', 'Aswin Companion Hangout'],
    spawnX: -5.4,
    spawnZ: 5.2,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -6.4,
    aerialY: 5,
    aerialZ: 4.0,
    aerialFocusDist: 18,
    walkX: -5.4,
    walkZ: 5.2,
  },
];

/**
 * Rapid Tech Robotics & Embedded Systems Project Centre — Playable 3D Zones
 */
export const RAPID_TECH_ZONES: CampusZoneDef[] = [
  {
    id: 'rt_forecourt',
    index: 1,
    label: 'Exterior Forecourt & Parking',
    shortLabel: 'Forecourt',
    title: '01 · RAPID TECH EXTERIOR FORECOURT',
    category: 'Modern Kerala Project Centre',
    description:
      'The crisp white and electric-blue two-story facade of Rapid Tech Robotics & Embedded Systems Project Centre with its illuminated signage, glass entrance, and parked car & commuter bikes.',
    equipmentHighlights: ['White & Electric-Blue Facade', 'RAPID TECH Illuminated Sign', 'Glass Double Entrance', 'Parked Car & Bikes'],
    spawnX: 0,
    spawnZ: 13.5,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 8,
    aerialZ: 9.5,
    aerialFocusDist: 28,
    walkX: 0,
    walkZ: 10.5,
  },
  {
    id: 'rt_reception',
    index: 2,
    label: 'Reception & Entrance',
    shortLabel: 'Reception',
    title: '02 · RECEPTION & PROJECT LOBBY',
    category: 'Ground Floor Entry',
    description:
      'Step through the glass entrance doors into the bright tiled reception lobby with the Rapid Tech welcome desk, visitor waiting bench, and project centre directory.',
    equipmentHighlights: ['White & Blue Reception Desk', 'Visitor Waiting Bench', 'Project Centre Guide', 'Bright LED Lighting'],
    spawnX: 0,
    spawnZ: 2.2,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 6,
    aerialZ: 2.2,
    aerialFocusDist: 22,
    walkX: 0,
    walkZ: 2.2,
  },
  {
    id: 'rt_robotics_area',
    index: 3,
    label: 'Robotics Work Area',
    shortLabel: 'Robotics Lab',
    title: '03 · ROBOTICS WORK AREA',
    category: 'West Lab Bay',
    description:
      'Hands-on robotics build and test zone featuring a 4-wheeled autonomous rover cruising its line-follower test mat and an articulated 6-DOF orange robotic arm prototype.',
    equipmentHighlights: ['Autonomous Rover Prototype', 'Line-Follower Test Mat', '6-DOF Robotic Arm Rig', 'Servo & Sensor Bench'],
    spawnX: -5.2,
    spawnZ: -1.8,
    spawnRotY: -Math.PI * 0.5,
    camYaw: Math.PI * 0.4,
    aerialX: -8.2,
    aerialY: 6,
    aerialZ: -2.6,
    aerialFocusDist: 20,
    walkX: -5.2,
    walkZ: -1.8,
  },
  {
    id: 'rt_embedded_benches',
    index: 4,
    label: 'Embedded Systems Workbenches',
    shortLabel: 'Embedded Lab',
    title: '04 · EMBEDDED SYSTEMS WORKBENCHES',
    category: 'East Electronics Bay',
    description:
      'Focused electronics benches outfitted with dual-channel oscilloscopes displaying live waveforms, soldering stations, Arduino/ESP32/STM32 microcontroller kits, and debugging laptops.',
    equipmentHighlights: ['Dual-Channel Oscilloscopes', 'Soldering Stations', 'Microcontroller Dev Kits', 'Firmware Debug Laptops'],
    spawnX: 5.2,
    spawnZ: -2.6,
    spawnRotY: Math.PI * 0.5,
    camYaw: -Math.PI * 0.4,
    aerialX: 8.6,
    aerialY: 6,
    aerialZ: -2.8,
    aerialFocusDist: 20,
    walkX: 5.2,
    walkZ: -2.6,
  },
  {
    id: 'rt_3d_printing',
    index: 5,
    label: '3D Printing & Prototyping',
    shortLabel: '3D Printing',
    title: '05 · 3D PRINTING & PROTOTYPING CORNER',
    category: 'North-West Fabrication Bay',
    description:
      'Rapid fabrication corner housing enclosed desktop FDM 3D printers actively printing robot brackets, alongside filament spools and precision prototyping tools.',
    equipmentHighlights: ['Enclosed FDM 3D Printers', 'Active Print Heads', 'PLA Filament Spools', 'Custom Robot Parts'],
    spawnX: -7.8,
    spawnZ: -9.4,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: -9.2,
    aerialY: 6,
    aerialZ: -11.4,
    aerialFocusDist: 20,
    walkX: -7.8,
    walkZ: -9.4,
  },
  {
    id: 'rt_component_storage',
    index: 6,
    label: 'Component Storage Racks',
    shortLabel: 'Components',
    title: '06 · COMPONENT STORAGE RACKS',
    category: 'North-East Parts Wall',
    description:
      'Industrial steel racks neatly organised with colour-coded bins of resistors, ICs, ultrasonic sensors, servo motors, Li-Po battery packs, and precision hand tools.',
    equipmentHighlights: ['Colour-Coded Part Bins', 'Sensors & Actuators', 'IC & Resistor Drawers', 'Precision Tools'],
    spawnX: 8.2,
    spawnZ: -9.8,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 9.6,
    aerialY: 6,
    aerialZ: -12.0,
    aerialFocusDist: 20,
    walkX: 8.2,
    walkZ: -9.8,
  },
  {
    id: 'rt_demo_space',
    index: 7,
    label: 'Project Demonstration Space',
    shortLabel: 'Project Demos',
    title: '07 · PROJECT DEMONSTRATION SPACE',
    category: 'North-Center Showcase',
    description:
      'Central student showcase bay featuring live IoT and drone hardware prototypes on the demo table, a glowing telemetry presentation screen, and spectator bench seating.',
    equipmentHighlights: ['Live Project Demo Table', 'IoT & Drone Prototypes', 'Telemetry Display Screen', 'Demo Bench Seating'],
    spawnX: 0,
    spawnZ: -7.0,
    spawnRotY: Math.PI,
    camYaw: 0,
    aerialX: 0,
    aerialY: 6,
    aerialZ: -11.4,
    aerialFocusDist: 22,
    walkX: 0,
    walkZ: -7.0,
  },
];

export function getCampusZones(campusId: CollegeCampusId): CampusZoneDef[] {
  if (campusId === 'jyothi_engineering_college') return JYOTHI_ZONES;
  if (campusId === 'gec_thrissur') return GECT_ZONES;
  if (campusId === 'huggamug_cafe') return HUGGAMUG_ZONES;
  return RAPID_TECH_ZONES;
}
