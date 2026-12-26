import type { SingleCompanionId } from './companionState';

export type TravelMemberId = 'sishna' | 'aswin' | 'sahishna';

export type TravelArrangementId =
  | 'solo'
  | 'only_aswin'
  | 'only_sahishna'
  | 'pair_one'
  | 'pair_separate'
  | 'all_one'
  | 'sishna_aswin_plus_sahishna'
  | 'sishna_sahishna_plus_aswin'
  | 'sishna_plus_aswin_sahishna'
  | 'all_separate';

export type SeatRole =
  | 'Driver'
  | 'Pilot'
  | 'Rider'
  | 'Front Rider'
  | 'Rear Rider'
  | 'Pillion'
  | 'Passenger'
  | 'Rider (Kid-Safe)'
  | 'Passenger (Auto-Chauffeur)';

export type VehicleAvailabilityStatus =
  | 'Available'
  | 'Assigned'
  | 'Active'
  | 'Returning'
  | 'In Use'
  | 'Following'
  | 'Parked'
  | 'Unavailable';

export type VehicleCategoryBucket =
  | 'Land Vehicles'
  | 'Water Vehicles'
  | 'Air Vehicles'
  | 'Snow Vehicles'
  | 'Underwater Vehicles'
  | 'Space Vehicles'
  | 'Special Rides';

export interface TransportVehicleSummary {
  id: string;
  name: string;
  kind: string;
  categoryLabel: string;
  categoryBucket: VehicleCategoryBucket;
  description: string;
  verb: 'Drive' | 'Ride' | 'Board' | 'Mount';
  capacity: number;
  domain: 'land' | 'water' | 'snow' | 'underwater' | 'space';
  primaryHex: number;
  accentHex: number;
  kidSafe: boolean;
  seatLabels: string[];
  status: VehicleAvailabilityStatus;
  supportsInteriorCam?: boolean;
  modelPath?: string;
}

export function getVehicleCategoryBucket(kind: string, domain: TransportVehicleSummary['domain']): VehicleCategoryBucket {
  if (kind === 'flying_taxi' || kind === 'flying_space_taxi' || kind === 'ski_lift') return 'Air Vehicles';
  if (kind === 'horse' || kind === 'horse_carriage' || kind === 'dog_sled' || kind === 'sea_turtle' || kind === 'maglev_train') {
    return 'Special Rides';
  }
  if (domain === 'water') return 'Water Vehicles';
  if (domain === 'snow') return 'Snow Vehicles';
  if (domain === 'underwater') return 'Underwater Vehicles';
  if (domain === 'space') return 'Space Vehicles';
  return 'Land Vehicles';
}

export function getVehicleShortDescription(kind: string, domain: TransportVehicleSummary['domain'], capacity: number): string {
  switch (kind) {
    case 'suv':
      return `Spacious ${capacity}-seat luxury SUV built for smooth estate & avenue cruising with openable cabin view.`;
    case 'compact_car':
      return `Agile ${capacity}-seat city hatchback ideal for campus lanes and quick neighbourhood trips.`;
    case 'golf_cart':
    case 'golf_buggy':
    case 'electric_buggy':
    case 'campus_buggy':
      return `Open-air electric shuttle (${capacity} seats) for breezy garden, resort, and campus touring.`;
    case 'campus_shuttle':
      return `High-capacity ${capacity}-seat electric campus shuttle connecting all major academic blocks.`;
    case 'utility_van':
      return `Equipped ${capacity}-seat engineering utility van for robotics transport and lab routes.`;
    case 'beach_buggy':
      return `Open-frame coastal beach buggy (${capacity} seats) tuned for sand trails and island roads.`;
    case 'scooter':
    case 'motorcycle':
    case 'commuter_motorcycle':
    case 'sport_motorcycle':
      return `Nimble two-wheeler (${capacity} seat${capacity > 1 ? 's' : ''}) with responsive cornering and quick acceleration.`;
    case 'bicycle':
    case 'tandem_bicycle':
      return `Eco-friendly ${capacity === 2 ? 'tandem ' : ''}bicycle — kid-safe and great for scenic paths.`;
    case 'horse':
      return `Graceful riding horse with natural walk, trot, and canter gaits along island trails.`;
    case 'horse_carriage':
      return `Royal horse-drawn carriage (${capacity} seats) for relaxing scenic tours with companions.`;
    case 'jetski':
      return `High-speed personal watercraft for zipping across open turquoise bays.`;
    case 'speedboat':
      return `Sleek ${capacity}-seat coastal speedboat built for island hopping and harbour routes.`;
    case 'luxury_yacht':
      return `Grand ${capacity}-seat luxury yacht with panoramic deck lounges and smooth ocean cruise.`;
    case 'neon_sports_car':
    case 'neon_family_car':
      return `Illuminated cyberpunk ${capacity}-seat cruiser with glowing neon trim and responsive handling.`;
    case 'hoverboard':
    case 'double_hoverboard':
      return `Anti-gravity glowing hoverboard (${capacity} rider${capacity > 1 ? 's' : ''}) — kid-safe futuristic glide.`;
    case 'flying_taxi':
      return `Vertical take-off aerial eVTOL (${capacity} seats) gliding smoothly above Neon City skylines.`;
    case 'maglev_train':
      return `Autonomous elevated Maglev Sky Train with walkable multi-carriage interior & 5 city stations.`;
    case 'snowmobile':
    case 'snowmobile_2p':
    case 'enclosed_snowmobile':
      return `Heated alpine snowmobile (${capacity} seat${capacity > 1 ? 's' : ''}) engineered for deep snow trails.`;
    case 'snow_crawler':
    case 'snow_rescue':
      return `Heavy tracked expedition snow vehicle (${capacity} seats) for glacier passes and snowy ridges.`;
    case 'dog_sled':
      return `Traditional sled team (${capacity} seats) gliding across frozen valleys and pine trails.`;
    case 'ski_lift':
      return `Scenic mountain cable gondola (${capacity} seats) connecting Base Valley and Glacier Peak.`;
    case 'underwater_scooter':
    case 'double_underwater_scooter':
      return `Compact reef propulsion glider (${capacity} rider${capacity > 1 ? 's' : ''}) — kid-safe coral exploration.`;
    case 'mini_sub':
    case 'mini_sub_2p':
    case 'glass_sub_3p':
    case 'large_exploration_sub':
      return `Pressurised panoramic submarine (${capacity} seat${capacity > 1 ? 's' : ''}) with full 3D depth control and oxygen.`;
    case 'sea_turtle':
      return `Gentle giant sea turtle companion (${capacity} rider${capacity > 1 ? 's' : ''}) gliding through coral reefs.`;
    case 'space_pod_1p':
    case 'spacecraft_2p':
    case 'spacecraft_3p':
      return `Pressurised orbital spacecraft (${capacity} seat${capacity > 1 ? 's' : ''}) with VTOL thrusters and full 3D flight.`;
    case 'space_rover':
      return `All-terrain planetary rover (${capacity} seats) built for alien valleys, craters, and crystal ridges.`;
    case 'alien_hover':
      return `Anti-gravity alien hover cruiser (${capacity} seats) with smooth levitation over any surface.`;
    case 'flying_space_taxi':
      return `Autonomous inter-pad space shuttle taxi (${capacity} seats) linking orbital hubs effortlessly.`;
    case 'interplanetary_shuttle':
    case 'large_exploration_craft':
      return `Flagship pressurised starship (${capacity} seats) for multi-planet expeditions with full crew.`;
    default:
      return `${capacity}-seat ${domain} vehicle ready for exploration in this world.`;
  }
}

export interface ActiveCompanionFlags {
  aswin: boolean;
  sahishna: boolean;
}

export interface AssignedMemberEntry {
  memberId: TravelMemberId;
  role: SeatRole;
  seatIndex: number;
  seatLabel: string;
}

export interface VehicleAssignmentGroup {
  vehicleIndex: number; // 1, 2, or 3
  vehicleId: string;
  members: AssignedMemberEntry[];
}

export interface TravelPlan {
  worldKey: string;
  arrangementId: TravelArrangementId;
  groups: VehicleAssignmentGroup[];
  waitingCompanions: SingleCompanionId[];
}

export interface ArrangementOptionMeta {
  id: TravelArrangementId;
  code: string;
  title: string;
  subtitle: string;
  vehicleCount: number;
  possible: boolean;
  reason?: string;
}

export const MEMBER_METADATA: Record<
  TravelMemberId,
  { name: string; portraitPath: string | null; badgeColor: string; subtitle: string }
> = {
  sishna: {
    name: 'Sishna',
    portraitPath: null,
    badgeColor: '#d48cff',
    subtitle: 'Main Player',
  },
  aswin: {
    name: 'Aswin',
    portraitPath: 'assets/textures/portraits/aswin_portrait.png',
    badgeColor: '#66d4ff',
    subtitle: 'Companion',
  },
  sahishna: {
    name: 'Sahishna',
    portraitPath: 'assets/textures/portraits/sahishna_portrait.png',
    badgeColor: '#ff96c4',
    subtitle: 'Little Sister · 15 yrs',
  },
};

export function getWorldDisplayName(worldKey: string): string {
  switch (worldKey) {
    case 'sishnas_mansion':
      return "Sishna's Mansion";
    case 'jyothi_engineering_college':
      return 'Jyothi Engineering College';
    case 'gec_thrissur':
      return 'GEC Thrissur (GECT)';
    case 'rapid_tech':
      return 'Rapid Tech Project Centre';
    case 'huggamug_cafe':
      return 'Hugga Mug Caffe';
    case 'paradise_island':
      return 'Paradise Island';
    case 'neon_city':
      return 'Neon City';
    case 'ice_land':
      return 'Ice Land';
    case 'underwater_world':
      return 'Underwater World';
    case 'galaxy_zone':
      return 'Galaxy Zone';
    default:
      return worldKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

export function getDefaultSeatLabels(kind: string, capacity: number): string[] {
  if (kind === 'tandem_bicycle') return ['Front Rider', 'Rear Rider'];
  if (kind === 'double_hoverboard') return ['Front Rider Pad', 'Rear Rider Pad'];
  if (kind === 'double_underwater_scooter') return ['Front Rider', 'Rear Rider'];
  if (kind === 'snowmobile_2p') return ['Driver', 'Rear Passenger'];
  if (kind === 'enclosed_snowmobile') return ['Driver (Front)', 'Cabin Rear Left', 'Cabin Rear Right'].slice(0, capacity);
  if (kind === 'flying_taxi') return ['Pilot (Left)', 'Co-Pilot (Right)', 'Rear Lounge'].slice(0, capacity);
  if (kind === 'maglev_train') {
    return ['Car 1 Window Left', 'Car 1 Window Right', 'Car 2 Window Left', 'Car 2 Window Right', 'Car 3 Left', 'Car 3 Right'].slice(0, capacity);
  }
  if (kind === 'dog_sled') return ['Musher (Standing)', 'Fur Passenger Seat'].slice(0, capacity);
  if (kind === 'snow_rescue') return ['Rescue Driver', 'Co-Driver', 'Medic Left', 'Medic Right'].slice(0, capacity);
  if (kind === 'ski_lift') return ['Gondola Front Left', 'Gondola Front Right', 'Gondola Rear Left', 'Gondola Rear Right'].slice(0, capacity);
  if (kind === 'mini_sub') return ['Submarine Pilot'];
  if (kind === 'mini_sub_2p') return ['Pilot (Left)', 'Observer (Right)'];
  if (kind === 'glass_sub_3p') return ['Center Pilot', 'Port Observer', 'Starboard Observer'].slice(0, capacity);
  if (kind === 'large_exploration_sub') {
    return [
      'Captain (Bow Bridge)',
      'Co-Pilot (Nav)',
      'Deck 1 Port',
      'Deck 1 Starboard',
      'Deck 2 Port',
      'Deck 2 Starboard',
      'Research Lab Port',
      'Research Lab Starboard',
    ].slice(0, capacity);
  }
  if (kind === 'sea_turtle') return capacity >= 2 ? ['Front Saddle Rider', 'Rear Saddle Companion'] : ['Saddle Rider'];
  if (kind === 'space_pod_1p') return ['Pod Pilot'];
  if (kind === 'spacecraft_2p') return ['Pilot (Left)', 'Co-Pilot (Right)'].slice(0, capacity);
  if (kind === 'spacecraft_3p') return ['Center Pilot', 'Port Passenger', 'Starboard Passenger'].slice(0, capacity);
  if (kind === 'space_rover') return ['Rover Driver', 'Nav Officer', 'Rear Science Left', 'Rear Science Right'].slice(0, capacity);
  if (kind === 'alien_hover') return ['Hover Pilot', 'Front Co-Pilot', 'Rear Lounge'].slice(0, capacity);
  if (kind === 'flying_space_taxi') return ['Cabin Front Left', 'Cabin Front Right', 'Cabin Rear Left', 'Cabin Rear Right'].slice(0, capacity);
  if (kind === 'interplanetary_shuttle') {
    return [
      'Shuttle Commander',
      'Flight Officer',
      'Row 1 Port',
      'Row 1 Starboard',
      'Row 2 Port',
      'Row 2 Starboard',
      'Row 3 Port',
      'Row 3 Starboard',
    ].slice(0, capacity);
  }
  if (kind === 'large_exploration_craft') {
    return [
      'Expedition Commander',
      'Bridge Navigator',
      'Science Officer',
      'Habitat Ring Port',
      'Habitat Ring Starboard',
      'Lab Deck Port',
      'Lab Deck Starboard',
      'Observation Deck A',
      'Observation Deck B',
      'Crew Quarters',
    ].slice(0, capacity);
  }
  if (kind === 'bicycle' || kind === 'hoverboard' || kind === 'underwater_scooter' || kind === 'horse' || kind === 'snowmobile') return ['Rider'];
  if (kind === 'jetski') return capacity >= 2 ? ['Rider', 'Rear Passenger'] : ['Rider'];
  if (kind === 'scooter' || kind === 'commuter_motorcycle' || kind === 'sport_motorcycle' || kind === 'motorcycle') {
    return capacity >= 2 ? ['Rider', 'Pillion Passenger'] : ['Rider'];
  }
  if (kind === 'horse_carriage') {
    return ['Driver (Box Seat)', 'Cabin Left', 'Cabin Right', 'Rear Left', 'Rear Right'].slice(0, capacity);
  }
  if (kind === 'speedboat') {
    return ['Captain (Helm)', 'Co-Pilot', 'Bow Left', 'Bow Right', 'Aft Lounge'].slice(0, capacity);
  }
  if (kind === 'luxury_yacht') {
    return [
      'Captain (Helm)',
      'First Mate',
      'Salon Port',
      'Salon Starboard',
      'Aft Deck Left',
      'Aft Deck Right',
      'Flybridge Left',
      'Flybridge Right',
    ].slice(0, capacity);
  }
  if (kind === 'neon_family_car' || kind === 'snow_crawler') {
    return ['Driver', 'Front Passenger', 'Mid Left', 'Mid Right', 'Rear Left', 'Rear Right'].slice(0, capacity);
  }
  if (kind === 'beach_buggy') {
    return ['Driver', 'Front Passenger', 'Rear Left', 'Rear Right'].slice(0, capacity);
  }
  if (kind === 'campus_shuttle') {
    return [
      'Driver',
      'Front Left',
      'Front Right',
      'Mid-1 Left',
      'Mid-1 Right',
      'Mid-2 Left',
      'Mid-2 Right',
      'Mid-3 Left',
      'Mid-3 Right',
      'Rear Left',
      'Rear Center',
      'Rear Right',
    ].slice(0, capacity);
  }
  if (kind === 'utility_van') {
    return ['Driver', 'Front Passenger', 'Tech Seat Left', 'Tech Seat Right'].slice(0, capacity);
  }
  if (kind === 'campus_buggy' || capacity >= 6) {
    return ['Driver', 'Front Passenger', 'Mid Left', 'Mid Right', 'Rear Left', 'Rear Right'].slice(0, capacity);
  }
  if (kind === 'suv' || kind === 'compact_car' || capacity === 5) {
    return ['Driver', 'Front Passenger', 'Rear Left', 'Rear Center', 'Rear Right'].slice(0, capacity);
  }
  if (kind === 'golf_cart' || kind === 'golf_buggy' || capacity === 4) {
    return ['Driver', 'Front Passenger', 'Rear Left', 'Rear Right'].slice(0, capacity);
  }
  if (capacity === 2) return ['Driver', 'Front Passenger'];
  return Array.from({ length: Math.max(1, capacity) }, (_, i) => (i === 0 ? 'Driver' : `Passenger ${i}`));
}

/**
 * Sahishna (15 yrs) can only independently operate kid-safe / light non-motorised or fantasy rides
 * (bicycles, tandem bicycles, hoverboards, underwater sea-glider scooters, friendly sea-turtles,
 * autonomous public transit like Maglev Sky Train, Ski Lift & Autonomous Flying Space Taxi).
 * For adult motor vehicles (SUV, hatchback, motorcycles, scooters, buggies, golf carts, boats,
 * snowmobiles, submarines, rovers, hover cars, spacecraft), she must NEVER independently drive and always
 * occupies an appropriate passenger seat.
 */
export function isVehicleKindKidSafe(kind: string): boolean {
  return (
    kind === 'bicycle' ||
    kind === 'tandem_bicycle' ||
    kind === 'hoverboard' ||
    kind === 'double_hoverboard' ||
    kind === 'underwater_scooter' ||
    kind === 'double_underwater_scooter' ||
    kind === 'sea_turtle' ||
    kind === 'maglev_train' ||
    kind === 'ski_lift' ||
    kind === 'flying_space_taxi'
  );
}

export function getOperatorRole(vehicle: TransportVehicleSummary): SeatRole {
  if (vehicle.kind === 'tandem_bicycle' || vehicle.kind === 'double_hoverboard' || vehicle.kind === 'double_underwater_scooter') {
    return 'Front Rider';
  }
  if (vehicle.kind === 'maglev_train' || vehicle.kind === 'ski_lift' || vehicle.kind === 'flying_space_taxi') return 'Passenger';
  if (vehicle.kind === 'sea_turtle') return 'Rider';
  if (vehicle.kind === 'space_rover') return 'Driver';
  if (vehicle.domain === 'space' || vehicle.domain === 'underwater' || vehicle.kind === 'flying_taxi') return 'Pilot';
  if (vehicle.verb === 'Ride' || vehicle.verb === 'Mount') return 'Rider';
  return 'Driver';
}

export function getPassengerRole(vehicle: TransportVehicleSummary): SeatRole {
  if (vehicle.kind === 'tandem_bicycle' || vehicle.kind === 'double_hoverboard' || vehicle.kind === 'double_underwater_scooter') {
    return 'Rear Rider';
  }
  if (
    vehicle.kind === 'scooter' ||
    vehicle.kind === 'commuter_motorcycle' ||
    vehicle.kind === 'sport_motorcycle' ||
    vehicle.kind === 'motorcycle' ||
    vehicle.kind === 'snowmobile_2p'
  ) {
    return 'Pillion';
  }
  return 'Passenger';
}

export function assignRolesForGroup(
  members: TravelMemberId[],
  vehicle: TransportVehicleSummary,
  preferredDriver?: 'sishna' | 'aswin'
): AssignedMemberEntry[] {
  const operatorRole = getOperatorRole(vehicle);
  const passengerRole = getPassengerRole(vehicle);
  const labels = vehicle.seatLabels.length > 0 ? vehicle.seatLabels : getDefaultSeatLabels(vehicle.kind, vehicle.capacity);

  // Determine operator respecting Sishna's decision & Sahishna's age-safety rule
  let driverId: TravelMemberId | null = null;
  if (preferredDriver && members.includes(preferredDriver)) {
    driverId = preferredDriver;
  } else if (members.includes('sishna')) {
    driverId = 'sishna';
  } else if (members.includes('aswin')) {
    driverId = 'aswin';
  }

  // Only Sahishna is in this vehicle: enforce age-appropriate safety rule
  if (!driverId && members.includes('sahishna')) {
    return [
      {
        memberId: 'sahishna',
        role: vehicle.kidSafe ? 'Rider (Kid-Safe)' : 'Passenger (Auto-Chauffeur)',
        seatIndex: vehicle.kidSafe ? 0 : Math.min(1, Math.max(0, labels.length - 1)),
        seatLabel: vehicle.kidSafe ? labels[0] ?? 'Rider' : labels[1] ?? 'Passenger',
      },
    ];
  }

  // Order so the chosen driver occupies seat 0, passengers fill seats 1..N
  const ordered = [
    ...(driverId ? [driverId] : []),
    ...members.filter((m) => m !== driverId),
  ];

  return ordered.map((m, idx) => ({
    memberId: m,
    role: idx === 0 ? operatorRole : passengerRole,
    seatIndex: idx,
    seatLabel: labels[idx] ?? (idx === 0 ? operatorRole : `Seat ${idx + 1}`),
  }));
}

export function areVehicleDomainsCompatible(
  leadDomain: TransportVehicleSummary['domain'],
  compDomain: TransportVehicleSummary['domain'],
  leadKind?: string,
  compKind?: string
): boolean {
  if (leadDomain === compDomain) return true;
  // Flying taxis & neon cars can operate together in Neon City
  if (
    (leadKind === 'flying_taxi' && compDomain === 'land') ||
    (compKind === 'flying_taxi' && leadDomain === 'land')
  ) {
    return true;
  }
  return false;
}

export function isVehicleSuitableForMember(
  vehicle: TransportVehicleSummary,
  memberId: TravelMemberId,
  minCapacity = 1,
  leadVehicle?: TransportVehicleSummary | null
): { ok: boolean; reason?: string } {
  if (vehicle.capacity < minCapacity) {
    return { ok: false, reason: `${vehicle.name} only seats ${vehicle.capacity}.` };
  }
  if (leadVehicle && !areVehicleDomainsCompatible(leadVehicle.domain, vehicle.domain, leadVehicle.kind, vehicle.kind)) {
    return {
      ok: false,
      reason: `${vehicle.name} (${vehicle.domain}) cannot follow ${leadVehicle.name} (${leadVehicle.domain}).`,
    };
  }
  // Sahishna travelling alone: allow kid-safe rides OR passenger-capable vehicles (with auto-chauffeur)
  if (memberId === 'sahishna' && minCapacity === 1 && !vehicle.kidSafe && vehicle.capacity < 2) {
    return {
      ok: false,
      reason: `Sahishna cannot ride a single-seat adult motor vehicle (${vehicle.name}) alone.`,
    };
  }
  return { ok: true };
}

export function pickBestVehicle(
  vehicles: TransportVehicleSummary[],
  minCapacity: number,
  excludeIds: Set<string>,
  preferKidSafe = false,
  preferredId?: string,
  leadVehicle?: TransportVehicleSummary | null
): TransportVehicleSummary | null {
  const domainMatches = (v: TransportVehicleSummary) =>
    !leadVehicle || areVehicleDomainsCompatible(leadVehicle.domain, v.domain, leadVehicle.kind, v.kind);

  if (preferredId) {
    const pref = vehicles.find(
      (v) => v.id === preferredId && v.capacity >= minCapacity && !excludeIds.has(v.id) && domainMatches(v)
    );
    if (pref) return pref;
  }

  // Prefer unused vehicles in the same domain (excluding autonomous public transit when following a personal vehicle)
  const isPublicTransit = (k: string) => k === 'maglev_train' || k === 'ski_lift';
  const unusedCompat = vehicles.filter(
    (v) =>
      v.capacity >= minCapacity &&
      !excludeIds.has(v.id) &&
      domainMatches(v) &&
      (!leadVehicle || !isPublicTransit(v.kind))
  );
  const unusedAny = vehicles.filter((v) => v.capacity >= minCapacity && !excludeIds.has(v.id) && domainMatches(v));
  const pool =
    unusedCompat.length > 0
      ? unusedCompat
      : unusedAny.length > 0
        ? unusedAny
        : vehicles.filter((v) => v.capacity >= minCapacity && !excludeIds.has(v.id));
  if (pool.length === 0) return null;

  if (preferKidSafe) {
    // Prefer a kid-safe ride first, or a 2+ seat passenger vehicle where Sahishna rides safely as passenger
    const kidSafe = pool.find((v) => v.kidSafe);
    if (kidSafe) return kidSafe;
    const passengerSafe = pool.find((v) => v.capacity >= 2);
    if (passengerSafe) return passengerSafe;
  }

  const sorted = [...pool].sort((a, b) => a.capacity - b.capacity);
  return sorted[0];
}

export function getMemberGroupsForArrangement(
  arrangementId: TravelArrangementId,
  active: ActiveCompanionFlags
): { groups: TravelMemberId[][]; waiting: SingleCompanionId[] } {
  const allActive: SingleCompanionId[] = [];
  if (active.aswin) allActive.push('aswin');
  if (active.sahishna) allActive.push('sahishna');

  switch (arrangementId) {
    case 'solo':
      return { groups: [['sishna']], waiting: allActive };
    case 'only_aswin':
      return {
        groups: [active.aswin ? ['sishna', 'aswin'] : ['sishna']],
        waiting: active.sahishna ? ['sahishna'] : [],
      };
    case 'only_sahishna':
      return {
        groups: [active.sahishna ? ['sishna', 'sahishna'] : ['sishna']],
        waiting: active.aswin ? ['aswin'] : [],
      };
    case 'pair_one': {
      const comp = active.aswin ? 'aswin' : active.sahishna ? 'sahishna' : null;
      return { groups: [comp ? ['sishna', comp] : ['sishna']], waiting: [] };
    }
    case 'pair_separate': {
      const comp = active.aswin ? 'aswin' : active.sahishna ? 'sahishna' : null;
      return {
        groups: comp ? [['sishna'], [comp]] : [['sishna']],
        waiting: [],
      };
    }
    case 'all_one':
      return { groups: [['sishna', 'aswin', 'sahishna']], waiting: [] };
    case 'sishna_aswin_plus_sahishna':
      return { groups: [['sishna', 'aswin'], ['sahishna']], waiting: [] };
    case 'sishna_sahishna_plus_aswin':
      return { groups: [['sishna', 'sahishna'], ['aswin']], waiting: [] };
    case 'sishna_plus_aswin_sahishna':
      return { groups: [['sishna'], ['aswin', 'sahishna']], waiting: [] };
    case 'all_separate':
      return { groups: [['sishna'], ['aswin'], ['sahishna']], waiting: [] };
  }
}

export function buildArrangementPlan(
  worldKey: string,
  arrangementId: TravelArrangementId,
  primaryVehicleId: string,
  vehicles: TransportVehicleSummary[],
  active: ActiveCompanionFlags
): TravelPlan | null {
  const { groups: memberGroups, waiting } = getMemberGroupsForArrangement(arrangementId, active);
  const usedIds = new Set<string>();
  const builtGroups: VehicleAssignmentGroup[] = [];

  let leadVehicle: TransportVehicleSummary | null = null;
  for (let i = 0; i < memberGroups.length; i++) {
    const members = memberGroups[i];
    const reqCap = members.length;
    const isSahishnaSolo = members.length === 1 && members[0] === 'sahishna';
    const preferred = i === 0 ? primaryVehicleId : undefined;
    const chosen = pickBestVehicle(vehicles, reqCap, usedIds, isSahishnaSolo, preferred, i === 0 ? null : leadVehicle);
    if (!chosen) return null;
    if (i === 0) leadVehicle = chosen;
    usedIds.add(chosen.id);
    builtGroups.push({
      vehicleIndex: i + 1,
      vehicleId: chosen.id,
      members: assignRolesForGroup(members, chosen),
    });
  }

  return {
    worldKey,
    arrangementId,
    groups: builtGroups,
    waitingCompanions: waiting,
  };
}

export function getAvailableArrangements(
  vehicles: TransportVehicleSummary[],
  active: ActiveCompanionFlags
): ArrangementOptionMeta[] {
  const has3Seat = vehicles.some((v) => v.capacity >= 3);
  const has2Seat = vehicles.some((v) => v.capacity >= 2);
  const count = vehicles.length;

  if (active.aswin && active.sahishna) {
    const list: ArrangementOptionMeta[] = [
      {
        id: 'all_one',
        code: 'A',
        title: 'Same Vehicle · All Three Together',
        subtitle: 'Vehicle 1: Sishna + Aswin + Sahishna',
        vehicleCount: 1,
        possible: has3Seat,
        reason: has3Seat ? undefined : 'Requires a 3+ seat vehicle',
      },
      {
        id: 'sishna_aswin_plus_sahishna',
        code: 'B',
        title: 'Different Vehicles · Sishna & Aswin + Sahishna',
        subtitle: 'V1: Sishna + Aswin · V2: Sahishna',
        vehicleCount: 2,
        possible: has2Seat && count >= 2,
      },
      {
        id: 'sishna_sahishna_plus_aswin',
        code: 'C',
        title: 'Different Vehicles · Sishna & Sahishna + Aswin',
        subtitle: 'V1: Sishna + Sahishna · V2: Aswin',
        vehicleCount: 2,
        possible: has2Seat && count >= 2,
      },
      {
        id: 'sishna_plus_aswin_sahishna',
        code: 'D',
        title: 'Different Vehicles · Sishna + Aswin & Sahishna',
        subtitle: 'V1: Sishna · V2: Aswin + Sahishna',
        vehicleCount: 2,
        possible: has2Seat && count >= 2,
      },
      {
        id: 'all_separate',
        code: 'E',
        title: 'Different Vehicles · Everyone Separate',
        subtitle: 'V1: Sishna · V2: Aswin · V3: Sahishna',
        vehicleCount: 3,
        possible: count >= 3,
      },
    ];
    return list.filter((a) => a.possible);
  }

  if (active.aswin || active.sahishna) {
    const compName = active.aswin ? 'Aswin' : 'Sahishna';
    const list: ArrangementOptionMeta[] = [
      {
        id: 'pair_one',
        code: 'A',
        title: `Same Vehicle · Sishna & ${compName}`,
        subtitle: `Vehicle 1: Sishna + ${compName}`,
        vehicleCount: 1,
        possible: has2Seat,
      },
      {
        id: 'pair_separate',
        code: 'B',
        title: `Different Vehicles · Sishna + ${compName}`,
        subtitle: `V1: Sishna · V2: ${compName}`,
        vehicleCount: 2,
        possible: count >= 2,
      },
    ];
    return list.filter((a) => a.possible);
  }

  return [];
}

export function validateTravelPlan(
  plan: TravelPlan,
  vehicles: TransportVehicleSummary[]
): { valid: boolean; error?: string } {
  const map = new Map(vehicles.map((v) => [v.id, v]));
  const usedIds = new Set<string>();
  const leadVeh = plan.groups[0] ? map.get(plan.groups[0].vehicleId) : undefined;
  for (const g of plan.groups) {
    const v = map.get(g.vehicleId);
    if (!v) return { valid: false, error: `Vehicle ${g.vehicleId} not found in this world.` };
    if (leadVeh && v.id !== leadVeh.id && !areVehicleDomainsCompatible(leadVeh.domain, v.domain, leadVeh.kind, v.kind)) {
      return {
        valid: false,
        error: `${v.name} (${v.domain}) cannot follow ${leadVeh.name} (${leadVeh.domain}) in the same convoy.`,
      };
    }
    if (g.members.length > v.capacity) {
      return {
        valid: false,
        error: `${v.name} holds ${v.capacity}, but ${g.members.length} characters are assigned.`,
      };
    }
    if (usedIds.has(g.vehicleId)) {
      return {
        valid: false,
        error: `${v.name} cannot be assigned to two separate groups at once.`,
      };
    }
    usedIds.add(g.vehicleId);
    // Strict safety rule: Sahishna must NEVER independently operate adult motor vehicles
    for (const m of g.members) {
      if (
        m.memberId === 'sahishna' &&
        !v.kidSafe &&
        (m.role === 'Driver' || m.role === 'Pilot' || m.role === 'Rider')
      ) {
        return {
          valid: false,
          error: 'Sahishna cannot drive adult motor vehicles — assign her as a Passenger or to a bicycle.',
        };
      }
    }
  }
  return { valid: true };
}

export function formatPlanSummary(
  plan: TravelPlan,
  vehicles: TransportVehicleSummary[]
): string {
  const map = new Map(vehicles.map((v) => [v.id, v]));
  const parts = plan.groups.map((g) => {
    const v = map.get(g.vehicleId);
    const names = g.members.map((m) => `${MEMBER_METADATA[m.memberId].name} (${m.seatLabel})`).join(' + ');
    return `V${g.vehicleIndex}: ${v?.name ?? g.vehicleId} [${names}]`;
  });
  if (plan.waitingCompanions.length > 0) {
    const waitNames = plan.waitingCompanions.map((id) => MEMBER_METADATA[id].name).join(' & ');
    parts.push(`Waiting safely: ${waitNames}`);
  }
  return parts.join(' · ');
}
