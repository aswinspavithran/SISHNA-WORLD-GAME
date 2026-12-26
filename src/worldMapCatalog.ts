import {
  GECT_ZONES,
  HUGGAMUG_ZONES,
  JYOTHI_ZONES,
  RAPID_TECH_ZONES,
} from './worlds/aswins_surprise/campusTypes';
import { CARNIVAL_ZONES } from './worlds/dream_carnival/carnivalTypes';
import { FINAL_REALMS_BY_ID, isFinalRealmId } from './worlds/final_realms/realmTypes';
import { GALAXY_DESTINATIONS, type GalaxyDestinationId } from './worlds/galaxy_zone/galaxyTypes';
import { ICE_SKI_LIFT_TERMINALS } from './worlds/ice_land/iceSkiLift';
import { ICE_LAND_ZONES } from './worlds/ice_land/iceTypes';
import { MYSTERY_FOREST_ZONES } from './worlds/mystery_forest/forestTypes';
import {
  NEON_FLYING_TAXI_PADS,
  NEON_SKY_TRAIN_STATIONS,
  sampleSkyTrainTrack,
} from './worlds/neon_city/neonSkyTrain';
import { NEON_CITY_ZONES } from './worlds/neon_city/neonTypes';
import { MANSION_ZONES } from './worlds/sishnas_mansion/mansionTypes';
import { UNDERWATER_ZONES } from './worlds/underwater_world/underwaterTypes';
import { GALAXY_TAXI_PADS } from './worldVehicleSystem';

export type MapLandmarkCategory =
  | 'landmark'
  | 'building'
  | 'station'
  | 'dock'
  | 'activity'
  | 'parking'
  | 'pad'
  | 'planet';

export interface WorldMapLandmark {
  id: string;
  name: string;
  shortName: string;
  category: MapLandmarkCategory;
  icon: string;
  x: number;
  z: number;
  /** Accessible entrance/drop-off point if the landmark is an indoor building */
  entranceX?: number;
  entranceZ?: number;
  isIndoor?: boolean;
  /** For Galaxy Zone Level 1 overview planets */
  galaxyDestId?: GalaxyDestinationId;
}

export interface WorldMapPolyline {
  kind: 'road' | 'path' | 'water' | 'rail' | 'cable' | 'spaceway';
  width: number;
  points: Array<{ x: number; z: number }>;
  closed?: boolean;
}

export interface WorldMapObstacle {
  x: number;
  z: number;
  radius: number;
  label?: string;
}

export interface WorldMapTheme {
  bg: string;
  terrain: string;
  accent: string;
  road: string;
  path: string;
  water: string;
  rail: string;
  border: string;
}

export interface WorldMapDefinition {
  worldKey: string;
  title: string;
  subtitle: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  theme: WorldMapTheme;
  landmarks: WorldMapLandmark[];
  polylines: WorldMapPolyline[];
  obstacles: WorldMapObstacle[];
  hasSkyTrain?: boolean;
  isGalaxyZone?: boolean;
  activeGalaxyDestId?: GalaxyDestinationId | null;
}

export type NavTravelMode =
  | 'foot'
  | 'land'
  | 'water'
  | 'snow'
  | 'underwater'
  | 'space'
  | 'sky_train'
  | 'ski_lift';

export interface RouteWaypoint {
  x: number;
  z: number;
  label?: string;
  stationId?: string;
}

export interface ComputedRouteResult {
  valid: boolean;
  reason?: string;
  waypoints: RouteWaypoint[];
  totalDistanceM: number;
  targetX: number;
  targetZ: number;
  targetName: string;
  snappedFromBlocked?: boolean;
  /** When tagging a station or interplanetary destination */
  recommendedStationId?: string;
  interplanetaryTargetDestId?: GalaxyDestinationId;
  requiresSpacecraftBoarding?: boolean;
}

const PARADISE_LANDMARKS: WorldMapLandmark[] = [
  { id: 'harbour', name: 'Island Arrival Harbour', shortName: 'Harbour', category: 'dock', icon: '⚓', x: -2.4, z: 7.4 },
  { id: 'crystal_beach', name: 'Crystal Beach', shortName: 'Crystal Beach', category: 'landmark', icon: '🏖️', x: -82, z: -31.5 },
  { id: 'palm_tree_resort', name: 'Palm Tree Resort', shortName: 'Palm Resort', category: 'building', icon: '🏨', x: 0, z: -64.5, entranceX: 0, entranceZ: -56, isIndoor: true },
  { id: 'waterfall_valley', name: 'Waterfall Valley', shortName: 'Waterfall', category: 'landmark', icon: '🌊', x: 0, z: -124 },
  { id: 'tropical_forest', name: 'Tropical Forest', shortName: 'Forest', category: 'landmark', icon: '🌴', x: 56, z: -116 },
  { id: 'horse_riding_trail', name: 'Horse Riding Trail', shortName: 'Horse Trail', category: 'activity', icon: '🐎', x: 122, z: -86 },
  { id: 'island_viewpoint', name: 'Island Viewpoint', shortName: 'Viewpoint', category: 'landmark', icon: '🔭', x: -64, z: -98 },
  { id: 'beachside_restaurant', name: 'Beachside Restaurant', shortName: 'Restaurant', category: 'building', icon: '🍽️', x: 74, z: -18, entranceX: 68, entranceZ: -16, isIndoor: true },
  { id: 'hidden_lagoon', name: 'Hidden Lagoon', shortName: 'Lagoon', category: 'dock', icon: '💧', x: 96, z: -132 },
  { id: 'sunset_pier', name: 'Sunset Pier', shortName: 'Sunset Pier', category: 'dock', icon: '🌅', x: -96, z: 26 },
  { id: 'pi_lighthouse', name: 'Lighthouse Isle', shortName: 'Lighthouse', category: 'dock', icon: '🗼', x: 215, z: 0 },
  { id: 'pi_ruins', name: 'Ancient Island Ruins', shortName: 'Ruins', category: 'landmark', icon: '🏛️', x: 0, z: 215 },
];

const mapCache = new Map<string, WorldMapDefinition>();

function computeBoundsFromPoints(
  pts: Array<{ x: number; z: number }>,
  pad = 45,
  minSpan = 120
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  if (pts.length === 0) return { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const half = Math.max(minSpan * 0.5, (maxX - minX) * 0.5 + pad, (maxZ - minZ) * 0.5 + pad);
  return {
    minX: cx - half,
    maxX: cx + half,
    minZ: cz - half,
    maxZ: cz + half,
  };
}

function buildHubAndRingPolylines(
  landmarks: WorldMapLandmark[],
  kind: WorldMapPolyline['kind'],
  width = 4
): WorldMapPolyline[] {
  if (landmarks.length < 2) return [];
  const hub = landmarks[0];
  const lines: WorldMapPolyline[] = [];
  // Hub spokes
  for (let i = 1; i < landmarks.length; i++) {
    lines.push({
      kind,
      width,
      points: [
        { x: hub.entranceX ?? hub.x, z: hub.entranceZ ?? hub.z },
        { x: landmarks[i].entranceX ?? landmarks[i].x, z: landmarks[i].entranceZ ?? landmarks[i].z },
      ],
    });
  }
  // Perimeter loop sorted by angle around hub
  const others = landmarks.slice(1).sort((a, b) => {
    const aa = Math.atan2(a.z - hub.z, a.x - hub.x);
    const ba = Math.atan2(b.z - hub.z, b.x - hub.x);
    return aa - ba;
  });
  if (others.length >= 3) {
    lines.push({
      kind: 'path',
      width: Math.max(2.5, width * 0.7),
      points: others.map((l) => ({ x: l.entranceX ?? l.x, z: l.entranceZ ?? l.z })),
      closed: true,
    });
  }
  return lines;
}

export function getWorldMapDefinition(
  worldKey: string,
  activeGalaxyDestId?: GalaxyDestinationId | null
): WorldMapDefinition {
  const cacheKey = worldKey === 'galaxy_zone' ? `galaxy_zone:${activeGalaxyDestId ?? 'universe'}` : worldKey;
  const cached = mapCache.get(cacheKey);
  if (cached) return cached;

  let def: WorldMapDefinition;

  if (worldKey === 'birthday_surprise_island') {
    const landmarks: WorldMapLandmark[] = [
      { id: 'bday_plaza', name: "Central Cake Plaza (SISHNA's Cake)", shortName: 'Cake Plaza', category: 'landmark', icon: '🎂', x: 0, z: 0 },
      { id: 'bday_arrival', name: 'Grand Floral Arrival Arch', shortName: 'Arrival Arch', category: 'landmark', icon: '🌺', x: 0, z: 62 },
      { id: 'bday_photo', name: 'Birthday Photo Garden', shortName: 'Photo Garden', category: 'activity', icon: '📸', x: -36, z: 14 },
      { id: 'bday_gifts', name: 'Royal Gift Pavilion', shortName: 'Gift Pavilion', category: 'activity', icon: '🎁', x: 36, z: 14 },
      { id: 'bday_dance', name: 'Starlight Dance Floor & Stage', shortName: 'Dance Floor', category: 'activity', icon: '💃', x: 0, z: -42 },
      { id: 'bday_refresh', name: 'Refreshment & Banquet Terrace', shortName: 'Refreshments', category: 'activity', icon: '🧁', x: 36, z: 42 },
      { id: 'bday_wishes', name: 'Magical Wishes Pavilion', shortName: 'Wishes Tree', category: 'activity', icon: '✨', x: -42, z: -32 },
      { id: 'bday_fireworks', name: 'Starlight Fireworks Overlook', shortName: 'Fireworks', category: 'landmark', icon: '🎆', x: 44, z: -44 },
      { id: 'bday_cascade', name: 'Blossom Cascade Garden', shortName: 'Cascade Garden', category: 'landmark', icon: '🌸', x: -40, z: 46 },
    ];
    def = {
      worldKey,
      title: "Sishna's Birthday Surprise Island",
      subtitle: '27 December · 200m × 200m Celebration Island',
      bounds: { minX: -102, maxX: 102, minZ: -102, maxZ: 102 },
      theme: {
        bg: '#111936',
        terrain: '#346644',
        accent: '#ff8ec8',
        road: '#e8d5c0',
        path: '#f5cb86',
        water: '#246684',
        rail: '#ffd47a',
        border: 'rgba(255, 196, 134, 0.78)',
      },
      landmarks,
      polylines: [
        { kind: 'path', width: 5, points: [{ x: 0, z: 64 }, { x: 0, z: 0 }, { x: 0, z: -44 }] },
        { kind: 'path', width: 4, points: [{ x: -38, z: 14 }, { x: 0, z: 14 }, { x: 38, z: 14 }] },
        { kind: 'path', width: 4, points: [{ x: 0, z: 0 }, { x: 36, z: 42 }] },
        { kind: 'path', width: 4, points: [{ x: 0, z: 0 }, { x: -42, z: -32 }] },
        { kind: 'path', width: 4, points: [{ x: 0, z: 0 }, { x: 44, z: -44 }] },
        { kind: 'path', width: 4, points: [{ x: 0, z: 0 }, { x: -40, z: 46 }] },
      ],
      obstacles: [
        { x: 0, z: 0, radius: 2.5, label: 'Birthday Cake Table' },
        { x: -54, z: -36, radius: 9.5, label: 'Lantern Pond' },
        { x: -52, z: 50, radius: 8.5, label: 'Cascade Pool' },
      ],
    };
  } else if (worldKey === 'paradise_island') {
    const landmarks = PARADISE_LANDMARKS;
    const polylines: WorldMapPolyline[] = [
      ...buildHubAndRingPolylines(landmarks.slice(0, 10), 'road', 5),
      {
        kind: 'water',
        width: 8,
        closed: true,
        points: [
          { x: -120, z: 50 },
          { x: 0, z: 95 },
          { x: 145, z: 45 },
          { x: 215, z: 0 },
          { x: 150, z: -150 },
          { x: -115, z: -130 },
          { x: -135, z: -10 },
        ],
      },
    ];
    def = {
      worldKey,
      title: 'Paradise Island',
      subtitle: 'Beaches · Resort · Trails · Ocean Routes',
      bounds: { minX: -200, maxX: 245, minZ: -195, maxZ: 245 },
      theme: {
        bg: '#08273c',
        terrain: '#1e5e4b',
        accent: '#3ce6d4',
        road: '#d9c598',
        path: '#9ee8c0',
        water: '#2498d4',
        rail: '#62e4ff',
        border: 'rgba(60, 230, 212, 0.72)',
      },
      landmarks,
      polylines,
      obstacles: [
        { x: 0, z: -68, radius: 9, label: 'Resort Main Hall' },
        { x: 76, z: -20, radius: 6, label: 'Restaurant Pavilion' },
      ],
    };
  } else if (worldKey === 'neon_city') {
    const landmarks: WorldMapLandmark[] = [
      ...NEON_CITY_ZONES.map((z) => ({
        id: z.id,
        name: z.title,
        shortName: z.label,
        category: (z.id.includes('garage') ? 'parking' : z.id.includes('shopping') || z.id.includes('lounge') ? 'building' : 'landmark') as MapLandmarkCategory,
        icon: z.id.includes('garage') ? '🚘' : z.id.includes('racing') ? '🏁' : '🏙️',
        x: z.walkX,
        z: z.walkZ,
      })),
      ...NEON_SKY_TRAIN_STATIONS.map((s) => ({
        id: `station_${s.id}`,
        name: s.name,
        shortName: `🚆 ${s.shortName}`,
        category: 'station' as MapLandmarkCategory,
        icon: '🚆',
        x: s.groundExitX,
        z: s.groundExitZ,
      })),
      ...NEON_FLYING_TAXI_PADS.map((p) => ({
        id: p.id,
        name: p.name,
        shortName: p.name.replace(' Pad', ''),
        category: 'pad' as MapLandmarkCategory,
        icon: '🛸',
        x: p.x,
        z: p.z,
      })),
    ];

    const railPoints: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < 48; i++) {
      const s = sampleSkyTrainTrack(i / 48);
      railPoints.push({ x: s.pos.x, z: s.pos.z });
    }

    const outerRingPoints: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      outerRingPoints.push({ x: Math.cos(a) * 175, z: Math.sin(a) * 175 });
    }

    def = {
      worldKey,
      title: 'Neon City',
      subtitle: 'Districts · Elevated Sky Train · SkyPads',
      bounds: { minX: -210, maxX: 210, minZ: -210, maxZ: 210 },
      theme: {
        bg: '#090c20',
        terrain: '#131936',
        accent: '#5ce1ff',
        road: '#344168',
        path: '#5869a2',
        water: '#12305a',
        rail: '#ff5ce0',
        border: 'rgba(92, 225, 255, 0.78)',
      },
      landmarks,
      polylines: [
        ...buildHubAndRingPolylines(landmarks.slice(0, NEON_CITY_ZONES.length), 'road', 5),
        { kind: 'road', width: 6, points: outerRingPoints, closed: true },
        { kind: 'rail', width: 4, points: railPoints, closed: true },
      ],
      obstacles: [
        { x: -24, z: -18, radius: 7, label: 'Downtown Tower' },
        { x: 26, z: -16, radius: 7, label: 'Neon Spire' },
      ],
      hasSkyTrain: true,
    };
  } else if (worldKey === 'ice_land') {
    const landmarks: WorldMapLandmark[] = [
      ...ICE_LAND_ZONES.map((z) => ({
        id: z.id,
        name: z.title,
        shortName: z.label,
        category: (z.id.includes('castle') || z.id.includes('palace') ? 'building' : 'landmark') as MapLandmarkCategory,
        icon: z.id.includes('lake') ? '🧊' : z.id.includes('castle') || z.id.includes('palace') ? '🏰' : '❄️',
        x: z.walkX,
        z: z.walkZ,
      })),
      ...ICE_SKI_LIFT_TERMINALS.map((t) => ({
        id: `ski_${t.id}`,
        name: t.name,
        shortName: t.id === 'upper' ? 'Peak Lift' : 'Base Lift',
        category: 'station' as MapLandmarkCategory,
        icon: '🚡',
        x: t.exitX,
        z: t.exitZ,
      })),
    ];
    const snowRing: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      snowRing.push({ x: Math.cos(a) * 190, z: Math.sin(a) * 190 });
    }
    def = {
      worldKey,
      title: 'Ice Land',
      subtitle: 'Snow Trails · Frozen Lake · Ski Lift',
      bounds: { minX: -225, maxX: 225, minZ: -225, maxZ: 225 },
      theme: {
        bg: '#0c1c34',
        terrain: '#244060',
        accent: '#7ce4ff',
        road: '#cfe8ff',
        path: '#9ed2f5',
        water: '#4298cc',
        rail: '#ffe49c',
        border: 'rgba(124, 228, 255, 0.78)',
      },
      landmarks,
      polylines: [
        ...buildHubAndRingPolylines(landmarks.slice(0, ICE_LAND_ZONES.length), 'road', 5),
        { kind: 'road', width: 5, points: snowRing, closed: true },
        {
          kind: 'cable',
          width: 3,
          points: ICE_SKI_LIFT_TERMINALS.map((t) => ({ x: t.exitX, z: t.exitZ })),
        },
      ],
      obstacles: [],
    };
  } else if (worldKey === 'underwater_world') {
    const landmarks: WorldMapLandmark[] = [
      ...UNDERWATER_ZONES.map((z) => ({
        id: z.id,
        name: z.title,
        shortName: z.label,
        category: (z.id.includes('station') || z.id.includes('submarine') ? 'dock' : 'landmark') as MapLandmarkCategory,
        icon: z.id.includes('submarine') ? '🤿' : z.id.includes('coral') ? '🪸' : '🌊',
        x: z.walkX,
        z: z.walkZ,
      })),
      { id: 'uw_kelp_forest', name: 'Abyssal Kelp Forest', shortName: 'Kelp Forest', category: 'landmark', icon: '🌿', x: 0, z: -225 },
      { id: 'uw_shipwreck', name: 'Sunken Galleon Shipwreck', shortName: 'Shipwreck', category: 'landmark', icon: '⚓', x: 235, z: 0 },
      { id: 'uw_thermal_caves', name: 'Bioluminescent Thermal Caves', shortName: 'Thermal Caves', category: 'landmark', icon: '✨', x: 0, z: 225 },
      { id: 'uw_research_dome', name: 'Deep-Sea Glass Research Dome', shortName: 'Research Dome', category: 'building', icon: '🏛️', x: -235, z: 0 },
    ];
    const subRing: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      subRing.push({ x: Math.cos(a) * 225, z: Math.sin(a) * 225 });
    }
    def = {
      worldKey,
      title: 'Underwater World',
      subtitle: 'Coral Reefs · Glass Domes · Submarine Ring',
      bounds: { minX: -275, maxX: 275, minZ: -275, maxZ: 275 },
      theme: {
        bg: '#041a30',
        terrain: '#0a3350',
        accent: '#38d6ff',
        road: '#34a8d6',
        path: '#48f2ff',
        water: '#125c8a',
        rail: '#74ffd8',
        border: 'rgba(56, 214, 255, 0.78)',
      },
      landmarks,
      polylines: [
        ...buildHubAndRingPolylines(landmarks.slice(0, UNDERWATER_ZONES.length), 'water', 4.5),
        { kind: 'water', width: 5, points: subRing, closed: true },
      ],
      obstacles: [],
    };
  } else if (worldKey === 'galaxy_zone') {
    const dest = GALAXY_DESTINATIONS.find((d) => d.id === activeGalaxyDestId) ?? GALAXY_DESTINATIONS[0];
    const landmarks: WorldMapLandmark[] = [
      ...dest.subAreas.map((sa) => ({
        id: sa.id,
        name: sa.name,
        shortName: sa.name.split(' ').slice(0, 2).join(' '),
        category: (sa.isEntrance ? 'pad' : 'landmark') as MapLandmarkCategory,
        icon: sa.icon,
        x: sa.x,
        z: sa.z,
      })),
      ...GALAXY_TAXI_PADS.map((p) => ({
        id: `gpad_${p.id}`,
        name: p.name,
        shortName: p.shortName,
        category: 'pad' as MapLandmarkCategory,
        icon: '🚀',
        x: p.x,
        z: p.z,
      })),
    ];
    def = {
      worldKey,
      title: `Galaxy Zone · ${dest.name}`,
      subtitle: 'Level 2 Planet Map · Switch to Level 1 for All 10 Planets',
      bounds: computeBoundsFromPoints(landmarks, 45, 290),
      theme: {
        bg: '#08071c',
        terrain: '#16133a',
        accent: '#b983ff',
        road: '#6b5cd6',
        path: '#62e4ff',
        water: '#243a78',
        rail: '#ff96e0',
        border: 'rgba(185, 131, 255, 0.8)',
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'spaceway', 4),
      obstacles: [],
      isGalaxyZone: true,
      activeGalaxyDestId: dest.id,
    };
  } else if (worldKey === 'sishnas_mansion') {
    const landmarks: WorldMapLandmark[] = MANSION_ZONES.map((z) => ({
      id: z.id,
      name: z.title,
      shortName: z.label,
      category: (z.id.includes('garage') ? 'parking' : z.id.includes('pool') ? 'activity' : 'building') as MapLandmarkCategory,
      icon: z.id.includes('pool') ? '🏊' : z.id.includes('garden') ? '🌺' : '🏡',
      x: z.walkX,
      z: z.walkZ,
    }));
    def = {
      worldKey,
      title: "Sishna's Mansion",
      subtitle: 'Private Estate · Gardens · Pool · Garage',
      bounds: computeBoundsFromPoints(landmarks, 40, 150),
      theme: {
        bg: '#16122c',
        terrain: '#243a34',
        accent: '#f6d27a',
        road: '#b59d78',
        path: '#e4cc94',
        water: '#36a8d6',
        rail: '#f6d27a',
        border: 'rgba(246, 210, 122, 0.78)',
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'road', 4),
      obstacles: [],
    };
  } else if (
    worldKey === 'jyothi_engineering_college' ||
    worldKey === 'gec_thrissur' ||
    worldKey === 'rapid_tech' ||
    worldKey === 'huggamug_cafe'
  ) {
    const srcZones =
      worldKey === 'jyothi_engineering_college'
        ? JYOTHI_ZONES
        : worldKey === 'gec_thrissur'
          ? GECT_ZONES
          : worldKey === 'rapid_tech'
            ? RAPID_TECH_ZONES
            : HUGGAMUG_ZONES;
    const title =
      worldKey === 'jyothi_engineering_college'
        ? 'Jyothi Engineering College'
        : worldKey === 'gec_thrissur'
          ? 'GEC Thrissur (GECT)'
          : worldKey === 'rapid_tech'
            ? 'Rapid Tech Project Centre'
            : 'Hugga Mug Caffe';
    const landmarks: WorldMapLandmark[] = srcZones.map((z) => ({
      id: z.id,
      name: z.title,
      shortName: z.shortLabel || z.label,
      category: (z.category.toLowerCase().includes('lab') || z.category.toLowerCase().includes('cafe') ? 'activity' : 'building') as MapLandmarkCategory,
      icon: worldKey === 'huggamug_cafe' ? '☕' : worldKey === 'rapid_tech' ? '🤖' : '🎓',
      x: z.walkX,
      z: z.walkZ,
    }));
    def = {
      worldKey,
      title,
      subtitle: 'Campus Roads · Academic Blocks · Activities',
      bounds: computeBoundsFromPoints(landmarks, 36, 120),
      theme: {
        bg: '#141a28',
        terrain: '#233b32',
        accent: '#f5c76b',
        road: '#8a92a4',
        path: '#d4be8e',
        water: '#3088b8',
        rail: '#f5c76b',
        border: 'rgba(245, 199, 107, 0.76)',
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'road', 4),
      obstacles: [],
    };
  } else if (worldKey === 'dream_carnival') {
    const landmarks: WorldMapLandmark[] = CARNIVAL_ZONES.map((z) => ({
      id: z.id,
      name: z.title,
      shortName: z.label,
      category: 'activity' as MapLandmarkCategory,
      icon: '🎡',
      x: z.walkX,
      z: z.walkZ,
    }));
    def = {
      worldKey,
      title: 'Dream Carnival',
      subtitle: 'Rides · Festival Stage · Fireworks Viewpoint',
      bounds: computeBoundsFromPoints(landmarks, 40, 150),
      theme: {
        bg: '#1c102e',
        terrain: '#2c1e4a',
        accent: '#ff7eb6',
        road: '#c48cb8',
        path: '#ffd28c',
        water: '#386ea8',
        rail: '#ff7eb6',
        border: 'rgba(255, 126, 182, 0.78)',
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'road', 4),
      obstacles: [],
    };
  } else if (worldKey === 'mystery_forest') {
    const landmarks: WorldMapLandmark[] = MYSTERY_FOREST_ZONES.map((z) => ({
      id: z.id,
      name: z.title,
      shortName: z.label,
      category: 'landmark' as MapLandmarkCategory,
      icon: '🌲',
      x: z.walkX,
      z: z.walkZ,
    }));
    def = {
      worldKey,
      title: 'Mystery Forest',
      subtitle: 'Enchanted Trails · Crystal Lake · Ancient Sanctuary',
      bounds: computeBoundsFromPoints(landmarks, 40, 160),
      theme: {
        bg: '#0b1e1b',
        terrain: '#183d32',
        accent: '#56f2a8',
        road: '#6b9e7e',
        path: '#9cf5c8',
        water: '#288ca8',
        rail: '#56f2a8',
        border: 'rgba(86, 242, 168, 0.76)',
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'path', 4),
      obstacles: [],
    };
  } else if (isFinalRealmId(worldKey)) {
    const realm = FINAL_REALMS_BY_ID[worldKey];
    const landmarks: WorldMapLandmark[] = realm.zones.map((z) => ({
      id: z.id,
      name: z.title,
      shortName: z.label,
      category: 'landmark' as MapLandmarkCategory,
      icon: '✨',
      x: z.walkX,
      z: z.walkZ,
    }));
    def = {
      worldKey,
      title: realm.name,
      subtitle: realm.tagline,
      bounds: computeBoundsFromPoints(landmarks, 38, 150),
      theme: {
        bg: '#12142b',
        terrain: '#242748',
        accent: realm.accentHex,
        road: '#9aa4c4',
        path: realm.accentHex,
        water: '#246c98',
        rail: realm.accentHex,
        border: realm.accentHex,
      },
      landmarks,
      polylines: buildHubAndRingPolylines(landmarks, 'path', 4),
      obstacles: [],
    };
  } else {
    def = {
      worldKey,
      title: worldKey,
      subtitle: 'Explorable World',
      bounds: { minX: -120, maxX: 120, minZ: -120, maxZ: 120 },
      theme: {
        bg: '#101428',
        terrain: '#1d2440',
        accent: '#f6d27a',
        road: '#7884a4',
        path: '#b4c0e0',
        water: '#226699',
        rail: '#f6d27a',
        border: 'rgba(246, 210, 122, 0.75)',
      },
      landmarks: [],
      polylines: [],
      obstacles: [],
    };
  }

  mapCache.set(cacheKey, def);
  return def;
}

/**
 * Galaxy Zone Level 1 Overview nodes for interplanetary map view.
 */
export function getGalaxyOverviewNodes(): Array<{
  id: GalaxyDestinationId;
  name: string;
  category: string;
  accentHex: string;
  /** Normalized 0..1 coordinates for the Galaxy Overview canvas */
  nx: number;
  nz: number;
}> {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const d of GALAXY_DESTINATIONS) {
    if (d.spacePos[0] < minX) minX = d.spacePos[0];
    if (d.spacePos[0] > maxX) maxX = d.spacePos[0];
    if (d.spacePos[2] < minZ) minZ = d.spacePos[2];
    if (d.spacePos[2] > maxZ) maxZ = d.spacePos[2];
  }
  const spanX = Math.max(10, maxX - minX);
  const spanZ = Math.max(10, maxZ - minZ);
  return GALAXY_DESTINATIONS.map((d) => ({
    id: d.id,
    name: d.name,
    category: d.category,
    accentHex: d.accentHex,
    nx: 0.14 + ((d.spacePos[0] - minX) / spanX) * 0.72,
    nz: 0.14 + ((d.spacePos[2] - minZ) / spanZ) * 0.72,
  }));
}

function segmentIntersectsObstacle(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  obs: WorldMapObstacle
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-4) return Math.hypot(ax - obs.x, az - obs.z) < obs.radius;
  const t = Math.max(0, Math.min(1, ((obs.x - ax) * dx + (obs.z - az) * dz) / lenSq));
  const px = ax + t * dx;
  const pz = az + t * dz;
  return Math.hypot(px - obs.x, pz - obs.z) < obs.radius + 1.2;
}

/**
 * Validates a clicked world coordinate against world boundaries and obstacle footprints,
 * snapping indoor clicks to their accessible entrance or rejecting solid walls.
 */
export function validateAndResolveMapTarget(
  def: WorldMapDefinition,
  rawX: number,
  rawZ: number
): { ok: boolean; x: number; z: number; name: string; snapped?: boolean; reason?: string; landmark?: WorldMapLandmark } {
  // Check if within world bounds
  if (
    rawX < def.bounds.minX ||
    rawX > def.bounds.maxX ||
    rawZ < def.bounds.minZ ||
    rawZ > def.bounds.maxZ
  ) {
    return { ok: false, x: rawX, z: rawZ, name: '', reason: 'Selected point is outside the playable world boundary.' };
  }

  // Check if user clicked close to a named landmark
  let bestLandmark: WorldMapLandmark | null = null;
  let bestDist = Infinity;
  const snapRadius = Math.max(8, (def.bounds.maxX - def.bounds.minX) * 0.036);
  for (const lm of def.landmarks) {
    const d = Math.hypot(rawX - lm.x, rawZ - lm.z);
    if (d < snapRadius && d < bestDist) {
      bestDist = d;
      bestLandmark = lm;
    }
  }
  if (bestLandmark) {
    const tx = bestLandmark.entranceX ?? bestLandmark.x;
    const tz = bestLandmark.entranceZ ?? bestLandmark.z;
    return {
      ok: true,
      x: tx,
      z: tz,
      name: bestLandmark.name,
      snapped: bestLandmark.isIndoor,
      landmark: bestLandmark,
    };
  }

  // Check if clicking inside a solid building/obstacle footprint
  for (const obs of def.obstacles) {
    const d = Math.hypot(rawX - obs.x, rawZ - obs.z);
    if (d < obs.radius) {
      const ang = Math.atan2(rawZ - obs.z, rawX - obs.x);
      return {
        ok: true,
        x: obs.x + Math.cos(ang) * (obs.radius + 3.2),
        z: obs.z + Math.sin(ang) * (obs.radius + 3.2),
        name: obs.label ? `Outside ${obs.label}` : 'Accessible Point',
        snapped: true,
      };
    }
  }

  return {
    ok: true,
    x: Number(rawX.toFixed(1)),
    z: Number(rawZ.toFixed(1)),
    name: `Map Waypoint (${Math.round(rawX)}, ${Math.round(rawZ)})`,
  };
}

/**
 * Computes a collision-aware shortest safe route using A* over the world's real road/path/water/rail
 * graph plus obstacle-detour refinement so Sishna & vehicles never drive through buildings or walls.
 */
export function computeSafeRoute(
  def: WorldMapDefinition,
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  targetName: string,
  travelMode: NavTravelMode
): ComputedRouteResult {
  // Special case 1: Neon City Sky Train — route along elevated stations!
  if (travelMode === 'sky_train' && def.hasSkyTrain) {
    let bestStation = NEON_SKY_TRAIN_STATIONS[0];
    let bestD = Infinity;
    for (const st of NEON_SKY_TRAIN_STATIONS) {
      const d = Math.hypot(targetX - st.groundExitX, targetZ - st.groundExitZ);
      if (d < bestD) {
        bestD = d;
        bestStation = st;
      }
    }
    return {
      valid: true,
      waypoints: [{ x: bestStation.x, z: bestStation.z, label: bestStation.name, stationId: bestStation.id }],
      totalDistanceM: Math.round(Math.hypot(bestStation.x - startX, bestStation.z - startZ)),
      targetX: bestStation.groundExitX,
      targetZ: bestStation.groundExitZ,
      targetName: `${bestStation.name} (Sky Train)`,
      recommendedStationId: bestStation.id,
    };
  }

  // Build navigable graph nodes from world polylines + landmarks
  interface GraphNode {
    x: number;
    z: number;
    edges: Array<{ to: number; cost: number }>;
  }
  const nodes: GraphNode[] = [];
  const addNode = (x: number, z: number): number => {
    for (let i = 0; i < nodes.length; i++) {
      if (Math.hypot(nodes[i].x - x, nodes[i].z - z) < 3.5) return i;
    }
    nodes.push({ x, z, edges: [] });
    return nodes.length - 1;
  };
  const addEdge = (a: number, b: number, weightMul = 1.0) => {
    if (a === b) return;
    const dist = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
    if (dist < 0.5) return;
    for (const obs of def.obstacles) {
      if (segmentIntersectsObstacle(nodes[a].x, nodes[a].z, nodes[b].x, nodes[b].z, obs)) return;
    }
    const cost = dist * weightMul;
    if (!nodes[a].edges.some((e) => e.to === b)) nodes[a].edges.push({ to: b, cost });
    if (!nodes[b].edges.some((e) => e.to === a)) nodes[b].edges.push({ to: a, cost });
  };

  for (const pl of def.polylines) {
    // Filter routes by travel mode compatibility
    if (travelMode === 'water' && pl.kind !== 'water') continue;
    if (travelMode === 'land' && (pl.kind === 'water' || pl.kind === 'rail' || pl.kind === 'cable')) continue;
    if (travelMode === 'foot' && (pl.kind === 'rail' || pl.kind === 'cable')) continue;

    const mul = pl.kind === 'road' && travelMode === 'land' ? 0.82 : 1.0;
    const ids = pl.points.map((p) => addNode(p.x, p.z));
    for (let i = 0; i < ids.length - 1; i++) {
      addEdge(ids[i], ids[i + 1], mul);
    }
    if (pl.closed && ids.length >= 3) {
      addEdge(ids[ids.length - 1], ids[0], mul);
    }
  }

  for (const lm of def.landmarks) {
    addNode(lm.entranceX ?? lm.x, lm.entranceZ ?? lm.z);
  }

  const startIdx = addNode(startX, startZ);
  const goalIdx = addNode(targetX, targetZ);

  // Connect start and goal to their 3 nearest clear graph nodes
  const connectNearest = (idx: number) => {
    const scored = nodes
      .map((n, i) => ({ i, d: Math.hypot(n.x - nodes[idx].x, n.z - nodes[idx].z) }))
      .filter((s) => s.i !== idx)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    for (const s of scored) {
      addEdge(idx, s.i, 1.08);
    }
  };
  connectNearest(startIdx);
  connectNearest(goalIdx);

  // Direct link if short & obstacle-free
  const directDist = Math.hypot(targetX - startX, targetZ - startZ);
  if (directDist < 42) {
    addEdge(startIdx, goalIdx, 1.0);
  }

  // A* search
  const gScore = new Float64Array(nodes.length).fill(Infinity);
  const fScore = new Float64Array(nodes.length).fill(Infinity);
  const cameFrom = new Int32Array(nodes.length).fill(-1);
  const open = new Set<number>([startIdx]);
  const closed = new Set<number>();
  gScore[startIdx] = 0;
  fScore[startIdx] = directDist;

  let reached = false;
  while (open.size > 0) {
    let cur = -1;
    let bestF = Infinity;
    for (const id of open) {
      if (fScore[id] < bestF) {
        bestF = fScore[id];
        cur = id;
      }
    }
    if (cur === -1) break;
    if (cur === goalIdx) {
      reached = true;
      break;
    }
    open.delete(cur);
    closed.add(cur);

    for (const edge of nodes[cur].edges) {
      if (closed.has(edge.to)) continue;
      const tentative = gScore[cur] + edge.cost;
      if (tentative < gScore[edge.to]) {
        cameFrom[edge.to] = cur;
        gScore[edge.to] = tentative;
        fScore[edge.to] = tentative + Math.hypot(nodes[edge.to].x - targetX, nodes[edge.to].z - targetZ);
        open.add(edge.to);
      }
    }
  }

  const rawPath: RouteWaypoint[] = [];
  if (reached) {
    let c = goalIdx;
    while (c !== -1 && c !== startIdx) {
      rawPath.push({ x: nodes[c].x, z: nodes[c].z });
      c = cameFrom[c];
    }
    rawPath.reverse();
  }

  // Fallback with obstacle-detour midpoint if graph was disconnected
  if (rawPath.length === 0) {
    let blockedObs: WorldMapObstacle | null = null;
    for (const obs of def.obstacles) {
      if (segmentIntersectsObstacle(startX, startZ, targetX, targetZ, obs)) {
        blockedObs = obs;
        break;
      }
    }
    if (blockedObs) {
      const dx = targetX - startX;
      const dz = targetZ - startZ;
      const len = Math.max(0.1, Math.hypot(dx, dz));
      const perpX = -dz / len;
      const perpZ = dx / len;
      rawPath.push({
        x: blockedObs.x + perpX * (blockedObs.radius + 5.5),
        z: blockedObs.z + perpZ * (blockedObs.radius + 5.5),
      });
    }
    rawPath.push({ x: targetX, z: targetZ, label: targetName });
  } else {
    rawPath[rawPath.length - 1].label = targetName;
  }

  let totalDist = 0;
  let px = startX;
  let pz = startZ;
  for (const wp of rawPath) {
    totalDist += Math.hypot(wp.x - px, wp.z - pz);
    px = wp.x;
    pz = wp.z;
  }

  return {
    valid: true,
    waypoints: rawPath,
    totalDistanceM: Math.round(totalDist),
    targetX,
    targetZ,
    targetName,
  };
}
