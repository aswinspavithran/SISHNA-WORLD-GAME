import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';

/**
 * Secondary internal location record strictly nested inside one of the 4 approved
 * main destinations of Aswin's Special Surprise.
 */
export interface AswinSecondaryLocationDef {
  id: string;
  index: number;
  parentDestinationId: AswinDestinationId;
  name: string;
  zoneLabel: string;
  icon: string;
  tagline: string;
  description: string;
  previewImage: string;
  accentHex: string;
  highlights: string[];
  preparedActivities: string[];
  isPriorityArea?: boolean;
  supportsLemonTea?: boolean;
  placeholderNote: string;
  sceneRoute: string;
  mapPin?: { xPct: number; yPct: number };
}

export type AswinDestinationId =
  | 'jyothi_engineering_college'
  | 'gec_thrissur'
  | 'rapid_tech'
  | 'huggamug_cafe';

export interface AswinDestinationPrecinctDef {
  id: AswinDestinationId;
  name: string;
  realLocation: string;
  icon: string;
  accentHex: string;
  referencePhotos: string[];
  internalMapImage: string;
  overviewNote: string;
  secondaryLocations: AswinSecondaryLocationDef[];
}

export interface LemonTeaOrderState {
  stage: 'idle' | 'selected' | 'ordered' | 'seated' | 'enjoying';
  blend: 'Classic Kerala Lemon Tea' | 'Ginger-Mint Lemon Tea' | 'Honey-Spiced Lemon Tea';
  seating: 'String-Light Stone Patio' | 'Corner Counter Bench';
  cupsEnjoyed: number;
}

export const DEFAULT_LEMON_TEA_STATE: LemonTeaOrderState = {
  stage: 'idle',
  blend: 'Classic Kerala Lemon Tea',
  seating: 'String-Light Stone Patio',
  cupsEnjoyed: 0,
};

/**
 * Future-ready gameplay & companion hooks for Batch 9.
 * Preserves the Sishna-controlled companion rule (never auto-spawn companions).
 */
export const ASWIN_GAMEPLAY_HOOKS = {
  companionInteractions: {
    rule: 'sishna_controlled' as const,
    autoSpawnCompanions: false as const,
    supportedDestinations: [
      'jyothi_engineering_college',
      'gec_thrissur',
      'rapid_tech',
      'huggamug_cafe',
    ] as const,
  },
  preparedExperiences: {
    jyothi_engineering_college: [
      'Campus walking',
      'Department visits',
      'Laboratory exploration',
      'Library visits',
      'Amphitheatre seating',
    ],
    gec_thrissur: [
      'Campus walking',
      'ECE department exploration',
      'Department visits',
      'Laboratory exploration',
      'Common-area interactions',
    ],
    rapid_tech: [
      'Robotics project exploration',
      'Electronic workbench interactions',
      'Project demonstrations',
    ],
    huggamug_cafe: [
      'Ordering drinks',
      'Lemon tea experience',
      'Table seating',
      'Cafe conversations',
    ],
  },
};

const ASSET_BASE = 'assets/explore/aswins_special_surprise';

/**
 * EXACTLY FOUR APPROVED MAIN SUBLOCATIONS for Aswin's Special Surprise.
 * Coordinates match the 4 distinct precincts in assets/explore/aswins_special_surprise_map_ref.png:
 *   - Top-Left:     Jyothi Engineering College (Cheruthuruthy, Kerala)
 *   - Top-Right:    GEC Thrissur (Government Engineering College, Thrissur, Kerala)
 *   - Bottom-Left:  Rapid Tech Robotics & Embedded Systems Project Centre
 *   - Bottom-Right: Huggamug Cafe
 */
export const ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS: WorldSublocationDef[] = [
  {
    id: 'jyothi_engineering_college',
    index: 1,
    name: 'Jyothi Engineering College',
    category: 'Cheruthuruthy, Kerala · Playable 3D Campus',
    tagline: 'Colonnaded Main Block (6 Internal Depts), Amphitheatre, Library & Data Centre',
    description:
      'Set amidst the lush hills of Cheruthuruthy, Kerala — explore the full 3D campus featuring the curved white colonnaded Main Academic Block housing all 6 engineering departments inside, plus the terraced Amphitheatre, Central Library, Data Centre, Hostels, and JEC Canteen.',
    accentHex: '#ff9b54',
    accentColor: 0xff9b54,
    position: [-12.2, 3.1, -7.8],
    markerOffset: [0.0, 5.2, 0.8],
    cameraOffset: [-2.8, 11.4, 15.6],
    highlightRadius: 7.4,
    previewImage: `${ASSET_BASE}/jyothi_aerial_map_ref.jpg`,
    sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college',
  },
  {
    id: 'gec_thrissur',
    index: 2,
    name: 'Government Engineering College Thrissur (GECT)',
    category: 'Ramavarmapuram, Thrissur · Playable 3D Campus',
    tagline: 'Iconic Red-and-Yellow Main Building, Parabolic Arch, Depts & Main Ground',
    description:
      'Explore Government Engineering College Thrissur in full 3D — featuring the Main Entrance Arch, iconic red-and-yellow Main Academic Building with curved entrance arch, GECT Main Ground, ECE/CSE/Production/Chemical/EEE/Mechanical/Civil departments, Central Library, Auditorium, Workshops, Canteen, and Hostels.',
    accentHex: '#ff6b57',
    accentColor: 0xff6b57,
    position: [12.4, 3.1, -7.8],
    markerOffset: [0.0, 5.2, 0.8],
    cameraOffset: [2.8, 11.4, 15.6],
    highlightRadius: 7.4,
    previewImage: `${ASSET_BASE}/gec_main_front_ref.png`,
    sceneRoute: 'playable:aswins_special_surprise:gec_thrissur',
  },
  {
    id: 'rapid_tech',
    index: 3,
    name: 'Rapid Tech Robotics & Embedded Systems Project Centre',
    category: 'Rapid Tech, Thrissur, Kerala · Playable 3D Destination',
    tagline: 'Walkable Robotics Lab, Embedded Workbenches, 3D Printing & Live Demos',
    description:
      'A realistic, practical engineering project centre in Thrissur — step through the glass entrance to explore the Reception, Robotics Work Area (rover & robotic arm), Embedded Systems Workbenches, 3D Printing Corner, Component Storage Racks, and Project Demonstration Space.',
    accentHex: '#5ce1ff',
    accentColor: 0x5ce1ff,
    position: [-11.8, 2.3, 8.6],
    markerOffset: [0.0, 4.4, 0.8],
    cameraOffset: [-3.2, 9.8, 13.8],
    highlightRadius: 6.4,
    previewImage: `${ASSET_BASE}/rapid_tech_main.png`,
    sceneRoute: 'playable:aswins_special_surprise:rapid_tech',
  },
  {
    id: 'huggamug_cafe',
    index: 4,
    name: 'Huggamug Cafe',
    category: 'HUGGA MUG Caffe, Kerala · Playable 3D Destination',
    tagline: 'Evening String-Light Courtyard, Corner Kiosk & Interactive Lemon Tea',
    description:
      'Step into the real-life HUGGA MUG Caffe night-time open-air courtyard featuring the sleek white fascia with warm LED eaves, dark stone counter with wood HUGGA MUG Caffe sign & hugging-mug logo, crisscrossing golden string lights, grass-jointed stone paving, and interactive Lemon Tea.',
    accentHex: '#f6d27a',
    accentColor: 0xf6d27a,
    position: [11.6, 2.3, 8.6],
    markerOffset: [0.0, 4.4, 0.8],
    cameraOffset: [3.2, 9.8, 13.8],
    highlightRadius: 6.4,
    previewImage: `${ASSET_BASE}/huggamug_front_ref.png`,
    sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe',
  },
];

export const ASWINS_SPECIAL_SURPRISE_SUBLOCATION_BY_ID = new Map<string, WorldSublocationDef>(
  ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS.map((s) => [s.id, s])
);

/**
 * Detailed internal precinct maps & secondary locations for each of the 4 main destinations.
 * Strictly preserves parent-child hierarchy — no secondary locations are flattened to the world level.
 */
export const ASWIN_DESTINATION_PRECINCTS: Record<AswinDestinationId, AswinDestinationPrecinctDef> = {
  jyothi_engineering_college: {
    id: 'jyothi_engineering_college',
    name: 'Jyothi Engineering College',
    realLocation: 'Cheruthuruthy, Kerala',
    icon: '🏛️',
    accentHex: '#ff9b54',
    referencePhotos: [
      `${ASSET_BASE}/jyothi_college_front.png`,
      `${ASSET_BASE}/jyothi_college_top.png`,
    ],
    internalMapImage: `${ASSET_BASE}/jyothi_college_top.png`,
    overviewNote:
      'Modelled from the supplied Cheruthuruthy campus front and aerial photographs: curved white colonnaded main block, red-roofed department wings, rear amphitheatre, library, data centre, and hostels.',
    secondaryLocations: [
      {
        id: 'jec_main_entrance',
        index: 1,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Main College Entrance',
        zoneLabel: 'Campus Approach',
        icon: '🚪',
        tagline: 'Curved Colonnaded Facade, Red Entrance Steps & Forecourt',
        description:
          'The iconic front approach of Jyothi Engineering College featuring the white colonnaded curved facade, central pediment emblem, orange college signboard, granite steps, and landscaped green lawn.',
        previewImage: `${ASSET_BASE}/jyothi_college_front.png`,
        accentHex: '#ff9b54',
        highlights: ['White colonnaded curved facade', 'Central pediment & emblem', 'Steps & landscaped forecourt'],
        preparedActivities: ['Campus walking', 'Welcome photo spot', 'Pathway to main block'],
        placeholderNote: 'Exterior architectural reference established; full walkable 3D courtyard ready for future expansion.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_main_entrance',
      },
      {
        id: 'jec_mechanical_dept',
        index: 2,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Mechanical Engineering Department',
        zoneLabel: 'West Academic Wing',
        icon: '⚙️',
        tagline: 'Workshops, Thermal Labs & Mechanical Engineering Wing',
        description:
          'Dedicated campus building housing Mechanical Engineering classrooms, fabrication workshops, and applied engineering laboratories.',
        previewImage: `${ASSET_BASE}/jyothi_college_top.png`,
        accentHex: '#f4a862',
        highlights: ['Red-roofed west wing', 'Workshop & lab bays', 'Department corridor'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College until interior references are added.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_mechanical_dept',
      },
      {
        id: 'jec_mechatronics_dept',
        index: 3,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Mechatronics Department',
        zoneLabel: 'East Academic Wing',
        icon: '🤖',
        tagline: 'Automation, Control Systems & Mechatronics Laboratories',
        description:
          'Interdisciplinary department blending mechanical design, sensors, automation, and embedded control engineering.',
        previewImage: `${ASSET_BASE}/jyothi_campus_map.png`,
        accentHex: '#66d9ff',
        highlights: ['Bridge-connected wing', 'Automation & robotics labs', 'Project benches'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_mechatronics_dept',
      },
      {
        id: 'jec_eee_dept',
        index: 4,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Electrical and Electronics Engineering Department (EEE)',
        zoneLabel: 'South-West Wing',
        icon: '⚡',
        tagline: 'Power Systems, Electrical Machines & Circuit Labs',
        description:
          'Home to electrical machines laboratories, power electronics benches, and EEE lecture halls along the southern campus wing.',
        previewImage: `${ASSET_BASE}/jyothi_college_top.png`,
        accentHex: '#ffd166',
        highlights: ['Electrical machines lab', 'Circuit testing benches', 'Faculty & seminar spaces'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_eee_dept',
      },
      {
        id: 'jec_cse_dept',
        index: 5,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Computer Science and Engineering Department (CSE)',
        zoneLabel: 'East Academic Block',
        icon: '💻',
        tagline: 'Computing Labs, Software Studios & Lecture Rooms',
        description:
          'Computer Science and Engineering wing equipped for software development, programming labs, and student technical discussions.',
        previewImage: `${ASSET_BASE}/jyothi_campus_map.png`,
        accentHex: '#7ce4ff',
        highlights: ['Programming laboratories', 'Seminar hall', 'Student project bays'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_cse_dept',
      },
      {
        id: 'jec_ai_dept',
        index: 6,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Artificial Intelligence Department',
        zoneLabel: 'East Innovation Wing',
        icon: '🧠',
        tagline: 'AI Research, Machine Learning Labs & Data Studios',
        description:
          'Dedicated Artificial Intelligence department area supporting modern computing, machine learning coursework, and collaborative projects.',
        previewImage: `${ASSET_BASE}/jyothi_campus_map.png`,
        accentHex: '#b983ff',
        highlights: ['AI computing lab', 'Collaborative study pods', 'Project showcase space'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_ai_dept',
      },
      {
        id: 'jec_civil_dept',
        index: 7,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Civil Engineering Department',
        zoneLabel: 'West Hillside Wing',
        icon: '🏗️',
        tagline: 'Structural Engineering, Surveying & Materials Labs',
        description:
          'Civil Engineering wing overlooking the green Cheruthuruthy slopes, prepared for structural testing labs and drafting studios.',
        previewImage: `${ASSET_BASE}/jyothi_college_top.png`,
        accentHex: '#e0a96d',
        highlights: ['Drafting & CAD studio', 'Materials testing lab', 'Hillside campus views'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Placeholder department interior prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_civil_dept',
      },
      {
        id: 'jec_library',
        index: 8,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'College Library',
        zoneLabel: 'Central Knowledge Facility',
        icon: '📚',
        tagline: 'Quiet Reading Halls, Engineering Volumes & Study Tables',
        description:
          'A distinct campus facility dedicated to engineering reference books, journals, digital reading desks, and peaceful study sessions.',
        previewImage: `${ASSET_BASE}/jyothi_campus_map.png`,
        accentHex: '#f6d27a',
        highlights: ['Book stacks & reference aisles', 'Quiet reading tables', 'Digital journal access'],
        preparedActivities: ['Library visits', 'Quiet study & reading'],
        placeholderNote: 'Placeholder library interior ready for future detailed reading hall furniture.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_library',
      },
      {
        id: 'jec_data_centre',
        index: 9,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Data Centre',
        zoneLabel: 'North-East Technical Facility',
        icon: '🖥️',
        tagline: 'Campus Server Infrastructure & Network Operations',
        description:
          'Distinct technical facility supporting campus networking, computing servers, and academic IT infrastructure.',
        previewImage: `${ASSET_BASE}/jyothi_campus_map.png`,
        accentHex: '#5ce1ff',
        highlights: ['Server & network facility', 'Dedicated cooling & monitoring', 'Technical operations hub'],
        preparedActivities: ['Facility observation', 'Technical tour'],
        placeholderNote: 'Placeholder technical facility ready for future interior expansion.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_data_centre',
      },
      {
        id: 'jec_hostels',
        index: 10,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Hostels',
        zoneLabel: 'Upper-West Residential Zone',
        icon: '🏠',
        tagline: 'Student Residential Blocks Amidst Cheruthuruthy Greenery',
        description:
          'Campus hostel buildings nestled along the tree-lined upper slopes, capturing everyday college life and friendships.',
        previewImage: `${ASSET_BASE}/jyothi_college_top.png`,
        accentHex: '#9be58b',
        highlights: ['Residential blocks', 'Evening courtyard', 'Green hillside backdrop'],
        preparedActivities: ['Campus walking', 'Common-area visits'],
        placeholderNote: 'Placeholder residential campus zone prepared under Jyothi Engineering College.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_hostels',
      },
      {
        id: 'jec_amphitheatre',
        index: 11,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Amphitheatre',
        zoneLabel: 'Central Open-Air Courtyard',
        icon: '🎭',
        tagline: 'Curved Terraced Seating Behind the Main Academic Block',
        description:
          'Recognisable semi-circular open-air terraced amphitheatre framed by the curved academic wings, ideal for campus gatherings, cultural events, and sitting with friends.',
        previewImage: `${ASSET_BASE}/jyothi_college_top.png`,
        accentHex: '#7ef2a8',
        highlights: ['Semi-circular stepped tiers', 'Open-air stage', 'Framed by academic wings'],
        preparedActivities: ['Amphitheatre seating', 'Campus gatherings', 'Relaxing outdoors'],
        placeholderNote: 'Matches aerial campus reference layout; interactive seating ready for Stage 4.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_amphitheatre',
      },
      {
        id: 'jec_common_areas',
        index: 12,
        parentDestinationId: 'jyothi_engineering_college',
        name: 'Main Campus Roads and Common Areas',
        zoneLabel: 'Campus Pathways & Gardens',
        icon: '🌴',
        tagline: 'Tree-Lined Campus Roads, Roundabout & Student Hangout Spots',
        description:
          'Connecting paved roads, shaded walkways, garden benches, and green hillside common areas linking every department across Jyothi Engineering College.',
        previewImage: `${ASSET_BASE}/jyothi_college_front.png`,
        accentHex: '#a4f27a',
        highlights: ['Connecting campus roads', 'Shaded benches & lawns', 'Scenic Cheruthuruthy greenery'],
        preparedActivities: ['Campus walking', 'Exploring common areas'],
        placeholderNote: 'Campus road network established in 3D overview; walkable path interactions ready for Stage 4.',
        sceneRoute: 'playable:aswins_special_surprise:jyothi_engineering_college:jec_common_areas',
      },
    ],
  },

  gec_thrissur: {
    id: 'gec_thrissur',
    name: 'GEC Thrissur',
    realLocation: 'Government Engineering College, Thrissur, Kerala',
    icon: '🎓',
    accentHex: '#ff6b57',
    referencePhotos: [
      `${ASSET_BASE}/gec_thrissur_front.png`,
      `${ASSET_BASE}/gec_campus_map.png`,
      `${ASSET_BASE}/gec_thrissur_top.png`,
    ],
    internalMapImage: `${ASSET_BASE}/gec_campus_map.png`,
    overviewNote:
      'Modelled from the GEC Thrissur campus map sketch and heritage photos: terracotta-roofed Main Building beside GECT Main Ground & Small Ground, Civil/Mechanical/Chemical/Production/CSE/ECE/Architecture/PG blocks, Men’s & Ladies Hostels, Staff Quarters Areas 1–4, Government Dispensary, and College Canteen.',
    secondaryLocations: [
      {
        id: 'gec_main_entrance_arch',
        index: 1,
        parentDestinationId: 'gec_thrissur',
        name: 'Main Entrance Arch',
        zoneLabel: 'Heritage College Frontage',
        icon: '🏛️',
        tagline: 'Iconic Red-and-White Parabolic Arch & Manicured Front Gardens',
        description:
          'The unmistakable entrance of Government Engineering College, Thrissur — with its bold red-and-white parabolic arch, yellow heritage title fascia, flagpole, stone side walls, and sculpted green hedges leading into the Main Building.',
        previewImage: `${ASSET_BASE}/gec_thrissur_front.png`,
        accentHex: '#ff6b57',
        highlights: ['Iconic red-and-white entrance arch', 'Heritage yellow title wall', 'Sculpted front gardens'],
        preparedActivities: ['Campus walking', 'Heritage entrance arrival'],
        placeholderNote: 'Directly matched to supplied GEC Thrissur front photograph and campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_main_entrance_arch',
        mapPin: { xPct: 26, yPct: 65 },
      },
      {
        id: 'gec_ece_dept',
        index: 2,
        parentDestinationId: 'gec_thrissur',
        name: 'Electronics and Communication Engineering Department (ECE)',
        zoneLabel: 'North-Central Row',
        icon: '📡',
        tagline: 'ECE Entrance, Classrooms, Labs, Staff Areas & Corridors',
        description:
          'Priority department at GEC Thrissur positioned along the central campus road beside the CSE and Production departments, north of GECT Main Ground and Men’s Hostel Area — structured across classrooms, electronics & communication laboratories, staff areas, and corridors.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#ff8a5b',
        isPriorityArea: true,
        highlights: [
          'North-central row beside CSE & Production',
          'Classrooms & lecture spaces',
          'ECE laboratories (circuits & comms)',
          'Staff areas & student common spaces',
        ],
        preparedActivities: ['ECE department exploration', 'Laboratory visits', 'Corridor & classroom walk'],
        placeholderNote: 'Priority internal structure aligned to GEC Thrissur campus map sketch; exact room layout awaits interior references.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_ece_dept',
        mapPin: { xPct: 52, yPct: 35 },
      },
      {
        id: 'gec_cse_dept',
        index: 3,
        parentDestinationId: 'gec_thrissur',
        name: 'Computer Science and Engineering Department (CSE)',
        zoneLabel: 'North-Central Academic Row',
        icon: '💻',
        tagline: 'Computing Laboratories, Seminar Halls & Academic Wing',
        description:
          'Distinct GEC Thrissur academic wing nestled directly between the Production Dept and ECE Dept along the north-central campus road overlooking GECT Main Ground.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#5ce1ff',
        highlights: ['Between Production & ECE Depts', 'Computing labs', 'Department courtyard'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_cse_dept',
        mapPin: { xPct: 48, yPct: 35 },
      },
      {
        id: 'gec_production_dept',
        index: 4,
        parentDestinationId: 'gec_thrissur',
        name: 'Production Engineering Department',
        zoneLabel: 'North-Central Academic Row',
        icon: '🏭',
        tagline: 'Manufacturing Systems, Industrial Lab & Engineering Wing',
        description:
          'Identifiable campus department located just north of GECT Main Ground beside Chemical Engineering and the CSE Department.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#f4b962',
        highlights: ['North of GECT Main Ground', 'Manufacturing & tooling labs', 'Campus road access'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_production_dept',
        mapPin: { xPct: 43, yPct: 35 },
      },
      {
        id: 'gec_chemical_dept',
        index: 5,
        parentDestinationId: 'gec_thrissur',
        name: 'Chemical Engineering Department',
        zoneLabel: 'North Campus Road Block',
        icon: '🧪',
        tagline: 'Process Engineering, Chemistry Labs & Research Spaces',
        description:
          'Dedicated Chemical Engineering campus facility positioned along the northern campus road between the Mechanical Workshop and the Production/CSE/ECE row.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#6ee8c6',
        highlights: ['North road academic block', 'Process & chemistry labs', 'Shaded tree courtyard'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_chemical_dept',
        mapPin: { xPct: 36, yPct: 28 },
      },
      {
        id: 'gec_eee_dept',
        index: 6,
        parentDestinationId: 'gec_thrissur',
        name: 'Electrical and Electronics Engineering Department (EEE)',
        zoneLabel: 'Architecture & PG Academic Corridor',
        icon: '⚡',
        tagline: 'Electrical Engineering Labs, High-Voltage & Control Bays',
        description:
          'Recognisable EEE academic wing connected along the east-central academic corridor near the Architecture Block, PG Block, and central heritage academic zone.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#ffd166',
        highlights: ['Near Architecture & PG Blocks', 'Electrical lab bays', 'Connecting veranda corridors'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_eee_dept',
        mapPin: { xPct: 60, yPct: 42 },
      },
      {
        id: 'gec_mechanical_dept',
        index: 7,
        parentDestinationId: 'gec_thrissur',
        name: 'Mechanical Engineering Department',
        zoneLabel: 'North-West Workshop & Academic Zone',
        icon: '⚙️',
        tagline: 'Mechanical Workshop, Fluid Mechanics & Thermal Labs',
        description:
          'Heritage Mechanical Engineering block and adjacent Mechanical Workshop positioned north of the Main Building and west of GECT Main Ground.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#ff9b54',
        highlights: ['Mechanical Workshop & Dept blocks', 'Thermal & fluids labs', 'North of Main Building'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_mechanical_dept',
        mapPin: { xPct: 28, yPct: 39 },
      },
      {
        id: 'gec_civil_dept',
        index: 8,
        parentDestinationId: 'gec_thrissur',
        name: 'Civil Engineering Department',
        zoneLabel: 'West Academic & Workshop Zone',
        icon: '📐',
        tagline: 'Civil Workshop, Structural Testing & Hydraulics Wing',
        description:
          'Civil Engineering department and Civil Workshop positioned along the western campus roads beside the College Canteen and north of the Small Ground.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#d8a47f',
        highlights: ['Civil Workshop & Dept blocks', 'Materials & hydraulics labs', 'Near College Canteen'],
        preparedActivities: ['Department visits', 'Laboratory exploration'],
        placeholderNote: 'Positioned from the GEC Thrissur full campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_civil_dept',
        mapPin: { xPct: 16, yPct: 39 },
      },
      {
        id: 'gec_central_academic',
        index: 9,
        parentDestinationId: 'gec_thrissur',
        name: 'Central Academic Areas',
        zoneLabel: 'Terracotta-Roofed Main Building',
        icon: '🏫',
        tagline: 'Main Building with Terracotta Roofs Beside GECT Main Ground',
        description:
          'The historic terracotta-roofed Main Building of GEC Thrissur standing prominently between the Small Ground and the oval GECT Main Ground, featuring its signature red-and-yellow facade grid and breezy corridors.',
        previewImage: `${ASSET_BASE}/gec_thrissur_front.png`,
        accentHex: '#f6d27a',
        highlights: ['Terracotta-roofed Main Building', 'Beside GECT Main Ground', 'Iconic red-and-yellow facade'],
        preparedActivities: ['Campus walking', 'Heritage corridor stroll'],
        placeholderNote: 'Exterior architecture matched to supplied photos and campus map sketch.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_central_academic',
        mapPin: { xPct: 26, yPct: 55 },
      },
      {
        id: 'gec_common_areas',
        index: 10,
        parentDestinationId: 'gec_thrissur',
        name: 'Campus Common Areas',
        zoneLabel: 'Main Ground, Small Ground, Hostels, Canteen & Quarters',
        icon: '🌳',
        tagline: 'GECT Main Ground, Small Ground, Hostels, Dispensary & Canteen',
        description:
          'The lush green heart of GEC Thrissur linking the oval GECT Main Ground, Small Ground, College Canteen, Men’s Hostel Area & Mess, Staff Quarters Areas 1–4, Ladies Hostel Area & Mess, and Government Dispensary.',
        previewImage: `${ASSET_BASE}/gec_campus_map.png`,
        accentHex: '#7ef2a8',
        highlights: [
          'GECT Main Ground & Small Ground',
          'Men’s & Ladies Hostel Areas',
          'Staff Quarters Areas 1–4',
          'College Canteen & Govt. Dispensary',
        ],
        preparedActivities: ['Campus walking', 'Common-area interactions'],
        placeholderNote: 'Full campus layout represented in 3D overview and interactive campus map above.',
        sceneRoute: 'playable:aswins_special_surprise:gec_thrissur:gec_common_areas',
        mapPin: { xPct: 38, yPct: 55 },
      },
    ],
  },

  rapid_tech: {
    id: 'rapid_tech',
    name: 'Rapid Tech Robotics & Embedded Systems Project Centre',
    realLocation: 'Rapid Tech, Thrissur, Kerala',
    icon: '🤖',
    accentHex: '#5ce1ff',
    referencePhotos: [`${ASSET_BASE}/rapid_tech_main.png`],
    internalMapImage: `${ASSET_BASE}/rapid_tech_main.png`,
    overviewNote:
      'Appropriately scaled 2-story practical engineering project centre in Thrissur — dedicated to robotics builds, embedded systems workbenches, electronics prototyping, and project demos.',
    secondaryLocations: [
      {
        id: 'rt_entrance',
        index: 1,
        parentDestinationId: 'rapid_tech',
        name: 'Project Centre Entrance',
        zoneLabel: 'Front Glass Lobby',
        icon: '🚪',
        tagline: 'Modern 2-Story Facade, Rapid Tech Signage & Courtyard Parking',
        description:
          'The welcoming street-front entrance to Rapid Tech Robotics & Embedded Systems Project Centre, featuring clean concrete-and-glass architecture, crisp blue signage, and neat front parking.',
        previewImage: `${ASSET_BASE}/rapid_tech_main.png`,
        accentHex: '#5ce1ff',
        highlights: ['RAPID TECH signage', 'Glass reception lobby', 'Practical 2-story scale'],
        preparedActivities: ['Arrival & check-in', 'Viewing project showcase board'],
        placeholderNote: 'Matches approved world map exterior; interior reception prepared as placeholder.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_entrance',
      },
      {
        id: 'rt_robotics_work_area',
        index: 2,
        parentDestinationId: 'rapid_tech',
        name: 'Robotics Work Area',
        zoneLabel: 'Ground Floor Lab',
        icon: '🦾',
        tagline: 'Robot Chassis Assembly, Actuators & Testing Floor',
        description:
          'Practical robotics build zone equipped for assembling mobile robots, robotic arms, motor drivers, and sensor-guided student prototypes.',
        previewImage: `${ASSET_BASE}/rapid_tech_lab.png`,
        accentHex: '#66e0ff',
        highlights: ['Robotics assembly tables', 'Autonomous rover test mat', 'Servo & sensor rigs'],
        preparedActivities: ['Viewing robotics projects', 'Future robotics mini-activities'],
        placeholderNote: 'Placeholder interior workspace ready for future interactive robotics bench assets.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_robotics_work_area',
      },
      {
        id: 'rt_embedded_workbench',
        index: 3,
        parentDestinationId: 'rapid_tech',
        name: 'Embedded Systems Workbench',
        zoneLabel: 'Microcontroller Station',
        icon: '🔌',
        tagline: 'Microcontrollers, Firmware Debugging & Oscilloscopes',
        description:
          'Focused engineering workbench lined with microcontroller boards, USB programmers, multimeters, power supplies, and firmware testing setups.',
        previewImage: `${ASSET_BASE}/rapid_tech_lab.png`,
        accentHex: '#7ef2a8',
        highlights: ['Microcontroller dev kits', 'Oscilloscopes & power supplies', 'Firmware test laptops'],
        preparedActivities: ['Exploring workbenches', 'Observing electronic components'],
        placeholderNote: 'Placeholder interior workbench ready for future interactive diagnostics.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_embedded_workbench',
      },
      {
        id: 'rt_electronics_prototyping',
        index: 4,
        parentDestinationId: 'rapid_tech',
        name: 'Electronics and Prototyping Area',
        zoneLabel: 'Soldering & PCB Zone',
        icon: '🔬',
        tagline: 'Breadboards, Soldering Stations & Custom PCB Prototyping',
        description:
          'Hands-on electronics bench area for breadboard circuit testing, neat soldering, wiring harnesses, and sensor module calibration.',
        previewImage: `${ASSET_BASE}/rapid_tech_prototype.png`,
        accentHex: '#ffd166',
        highlights: ['Soldering & rework stations', 'Breadboard test rigs', 'Circuit inspection lamps'],
        preparedActivities: ['Exploring workbenches', 'Observing electronic components'],
        placeholderNote: 'Placeholder prototyping area prepared under Rapid Tech.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_electronics_prototyping',
      },
      {
        id: 'rt_project_demo_space',
        index: 5,
        parentDestinationId: 'rapid_tech',
        name: 'Project Demonstration Space',
        zoneLabel: 'Showcase Bay',
        icon: '📽️',
        tagline: 'Working Student Prototypes & Live Hardware Demos',
        description:
          'Dedicated demonstration zone where completed robotics and embedded systems projects are displayed, tested, and presented.',
        previewImage: `${ASSET_BASE}/rapid_tech_prototype.png`,
        accentHex: '#ff9b54',
        highlights: ['Demo display tables', 'Working prototype showcase', 'Presentation screen'],
        preparedActivities: ['Interacting with project demonstration displays', 'Viewing robotics projects'],
        placeholderNote: 'Placeholder demo bay ready for future interactive hardware demos.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_project_demo_space',
      },
      {
        id: 'rt_component_storage',
        index: 6,
        parentDestinationId: 'rapid_tech',
        name: 'Equipment and Component Storage',
        zoneLabel: 'Parts & Tools Wall',
        icon: '🧰',
        tagline: 'Organised Component Bins, Sensors, Motors & Tools',
        description:
          'Neatly labelled storage racks containing resistors, IC trays, ultrasonic sensors, Li-Po packs, jumper wires, and precision hand tools.',
        previewImage: `${ASSET_BASE}/rapid_tech_lab.png`,
        accentHex: '#b4a6ff',
        highlights: ['Labelled component drawers', 'Sensor & actuator kits', 'Precision tool rack'],
        preparedActivities: ['Observing electronic components'],
        placeholderNote: 'Placeholder storage area prepared under Rapid Tech.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_component_storage',
      },
      {
        id: 'rt_common_working_area',
        index: 7,
        parentDestinationId: 'rapid_tech',
        name: 'Common Working Area',
        zoneLabel: 'Collaborative Tables',
        icon: '💡',
        tagline: 'Team Tables, Whiteboards & Engineering Brainstorming',
        description:
          'Shared collaborative workspace where students sketch circuit diagrams, debug code together, and plan their engineering builds.',
        previewImage: `${ASSET_BASE}/rapid_tech_main.png`,
        accentHex: '#a4f27a',
        highlights: ['Shared project tables', 'Circuit whiteboards', 'Mentor discussion corner'],
        preparedActivities: ['Team collaboration', 'Project planning'],
        placeholderNote: 'Placeholder common workspace prepared under Rapid Tech.',
        sceneRoute: 'playable:aswins_special_surprise:rapid_tech:rt_common_working_area',
      },
    ],
  },

  huggamug_cafe: {
    id: 'huggamug_cafe',
    name: 'Huggamug Cafe',
    realLocation: 'Huggamug Cafe, Kerala',
    icon: '🍋',
    accentHex: '#f6d27a',
    referencePhotos: [
      `${ASSET_BASE}/huggamug_cafe_main.png`,
      `${ASSET_BASE}/huggamug_corner.png`,
    ],
    internalMapImage: `${ASSET_BASE}/huggamug_cafe_main.png`,
    overviewNote:
      'Modelled from the real-life front and corner evening photographs: corner kiosk with white canopy overhang, dark grey stone lower counter, warm wood HUGGA MUG Caffe sign & hand-holding-mug icon, white-framed glass serving windows, golden overhead fairy lights, dark-frame wooden benches on grass-jointed stone tiles, and signature Lemon Tea.',
    secondaryLocations: [
      {
        id: 'hm_cafe_entrance',
        index: 1,
        parentDestinationId: 'huggamug_cafe',
        name: 'Cafe Entrance',
        zoneLabel: 'Corner Kiosk & Wood Signboard',
        icon: '🚪',
        tagline: 'White Canopy Overhang, "HUGGA MUG Caffe" Wood Sign & Mug Icon',
        description:
          'The unmistakable corner approach to Huggamug Cafe with its bright white canopy overhang, warm LED under-eaves lighting, subtle festive red-and-gold accents, dark grey stone counter, and warm wood-panelled "HUGGA MUG Caffe" sign with the hand-holding-mug icon.',
        previewImage: `${ASSET_BASE}/huggamug_corner.png`,
        accentHex: '#f6d27a',
        highlights: ['White canopy overhang & LED eaves', 'Warm wood HUGGA MUG Caffe sign', 'Hand-holding-mug corner icon'],
        preparedActivities: ['Cafe arrival', 'Entering seating or counter'],
        placeholderNote: 'Directly matched to the real-life Huggamug Cafe front and corner photos.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_cafe_entrance',
      },
      {
        id: 'hm_main_seating',
        index: 2,
        parentDestinationId: 'huggamug_cafe',
        name: 'Main Seating Area',
        zoneLabel: 'Open-Air String-Light Courtyard',
        icon: '🪑',
        tagline: 'Dark-Frame Wooden Benches, Tables & Warm Fairy Light Canopy',
        description:
          'Atmospheric open-air evening seating right in front of the serving counter, furnished with dark-frame wooden benches and tables set on paved grey stone tiles with lush green grass joints.',
        previewImage: `${ASSET_BASE}/huggamug_cafe_main.png`,
        accentHex: '#ffd894',
        supportsLemonTea: true,
        highlights: ['Dark-frame wooden benches & tables', 'Criss-crossing golden string lights', 'Stone tiles with grass joints'],
        preparedActivities: ['Table seating', 'Enjoying lemon tea', 'Cafe conversations'],
        placeholderNote: 'Functional Lemon Tea ordering & seating experience is active here.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_main_seating',
      },
      {
        id: 'hm_table_seating',
        index: 3,
        parentDestinationId: 'huggamug_cafe',
        name: 'Table Seating',
        zoneLabel: 'Wooden Bench & Conversation Tables',
        icon: '🍋',
        tagline: 'Relaxed Wooden Bench Tables for Sipping Fresh Lemon Tea',
        description:
          'Comfortable dark-frame wooden bench tables arranged beneath the glowing golden fairy lights for unhurried evening conversations, light snacks, and freshly brewed Huggamug lemon tea.',
        previewImage: `${ASSET_BASE}/huggamug_cafe_main.png`,
        accentHex: '#ffe066',
        supportsLemonTea: true,
        highlights: ['Warm wood bench seating', 'Fresh lemon tea service', 'Evening open-air vibe'],
        preparedActivities: ['Lemon tea experience', 'Table seating', 'Cafe conversations'],
        placeholderNote: 'Functional Lemon Tea experience is active directly in this panel.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_table_seating',
      },
      {
        id: 'hm_counter_ordering',
        index: 4,
        parentDestinationId: 'huggamug_cafe',
        name: 'Counter and Ordering Area',
        zoneLabel: 'Dark Stone Front Counter & Menu Board',
        icon: '🧾',
        tagline: 'Order Signature Lemon Tea at the Open Stone Counter',
        description:
          'The dark grey stone-textured serving counter topped with sleek black granite, featuring the warm wood HUGGA MUG Caffe fascia, black menu board on the back wall, white-framed corner glass windows, and friendly evening service.',
        previewImage: `${ASSET_BASE}/huggamug_corner.png`,
        accentHex: '#ffba6a',
        supportsLemonTea: true,
        highlights: ['Dark grey stone lower counter', 'Interior black menu board', 'White-framed glass serving windows'],
        preparedActivities: ['Selecting & ordering lemon tea', 'Ordering drinks'],
        placeholderNote: 'Interactive Lemon Tea ordering workflow is live below.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_counter_ordering',
      },
      {
        id: 'hm_beverage_prep',
        index: 5,
        parentDestinationId: 'huggamug_cafe',
        name: 'Beverage Preparation Area',
        zoneLabel: 'Bright White Kiosk Brew Bar',
        icon: '🫖',
        tagline: 'Freshly Steeped Tea, Zesty Lemons & Stainless Brew Station',
        description:
          'Visible through the open serving counter and white-framed corner windows — a bright white-tiled preparation bay where aromatic Kerala tea, fresh lemon, ginger, and mint are brewed steaming hot to order.',
        previewImage: `${ASSET_BASE}/huggamug_corner.png`,
        accentHex: '#9be58b',
        highlights: ['Stainless tea brewing urn', 'White-framed serving window', 'Bright open-counter prep'],
        preparedActivities: ['Watching lemon tea preparation', 'Beverage aroma ambience'],
        placeholderNote: 'Matched to the real-life Huggamug Cafe corner kiosk interior.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_beverage_prep',
      },
      {
        id: 'hm_outdoor_seating',
        index: 6,
        parentDestinationId: 'huggamug_cafe',
        name: 'Outdoor Seating',
        zoneLabel: 'Fairy-Light Stone Patio Terrace',
        icon: '✨',
        tagline: 'Warm Golden String Lights, Festive Accents & Grass-Jointed Stone Tiles',
        description:
          'The signature Huggamug open-air evening patio beneath a glowing canopy of criss-crossing golden fairy lights and subtle red-and-gold festive awning accents — the favourite spot for evening lemon tea with friends.',
        previewImage: `${ASSET_BASE}/huggamug_patio.png`,
        accentHex: '#7ef2a8',
        supportsLemonTea: true,
        highlights: ['Overhead golden string lights', 'Festive red & gold awning accents', 'Stone tiles with grass joints'],
        preparedActivities: ['Outdoor table seating', 'Lemon tea experience', 'Evening conversations'],
        placeholderNote: 'Patio architecture built in 3D overview and functional Lemon Tea experience is active here.',
        sceneRoute: 'playable:aswins_special_surprise:huggamug_cafe:hm_outdoor_seating',
      },
    ],
  },
};

export function getAswinPrecinctById(id: string): AswinDestinationPrecinctDef | null {
  return (ASWIN_DESTINATION_PRECINCTS as Record<string, AswinDestinationPrecinctDef | undefined>)[id] ?? null;
}

export const ASWINS_SPECIAL_SURPRISE_CONFIG: WorldMapConfig = {
  worldId: 'aswins_special_surprise',
  name: "Aswin's Special Surprise",
  subtitle: 'A CHERISHED ISLAND, ONE MEMORABLE WORLD',
  poeticQuote: '“Real Places · Real Memories · A Brighter You”',
  approvedMapImage: 'assets/explore/aswins_special_surprise_map_ref.png',
  accentHex: '#f5c76b',
  sublocations: ASWINS_SPECIAL_SURPRISE_SUBLOCATIONS,
};
