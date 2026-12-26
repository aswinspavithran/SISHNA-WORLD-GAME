import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { universalInteraction } from './interactionSystem';
import type {
  CompanionTransportOverrides,
  CompanionVehicleSeat,
} from './globalCompanion';
import type { SingleCompanionId } from './companionState';
import {
  MEMBER_METADATA,
  formatPlanSummary,
  getDefaultSeatLabels,
  getVehicleCategoryBucket,
  getVehicleShortDescription,
  isVehicleKindKidSafe,
  type ActiveCompanionFlags,
  type TransportVehicleSummary,
  type TravelArrangementId,
  type TravelPlan,
  type VehicleAvailabilityStatus,
} from './groupTransportTypes';
import { GroupTransportUIController } from './groupTransportUI';
import {
  NEON_SKY_TRAIN_STATIONS,
  SKY_TRAIN_ELEVATION,
  sampleSkyTrainTrack,
} from './worlds/neon_city/neonSkyTrain';
import {
  SKY_TRAIN_SEATS,
  SKY_TRAIN_STANDING_SPOTS,
  TRAIN_FLOOR_Y,
  buildWalkableSkyTrainInterior,
  clampTrainInteriorPos,
  findNearestAvailableTrainSeat,
  findNearestTrainObject,
} from './worlds/neon_city/neonSkyTrainInterior';
import {
  ICE_SKI_LIFT_TERMINALS,
  sampleSkiLiftCable,
} from './worlds/ice_land/iceSkiLift';
import type { SmartCameraMode, SmartThirdPersonCamera } from './smartCamera';

export const GALAXY_TAXI_PADS = [
  { id: 'spaceport_hub', name: 'Galaxy Spaceport Hub', shortName: 'Spaceport', x: 0, y: 0, z: -18 },
  { id: 'orbital_dock', name: 'East Frontier Hoverway Pad', shortName: 'East Pad', x: 132, y: 0.4, z: 0 },
  { id: 'crystal_ridge', name: 'North Frontier Expedition Pad', shortName: 'North Pad', x: 0, y: 0.4, z: -136 },
  { id: 'lunar_base', name: 'South Orbital Shuttle Apron', shortName: 'South Pad', x: 0, y: 0.4, z: 128 },
  { id: 'research_spire', name: 'West Starlight Outpost Pad', shortName: 'West Pad', x: -134, y: 0.4, z: 0 },
] as const;

export type WorldVehicleKind =
  | 'suv'
  | 'golf_cart'
  | 'electric_buggy'
  | 'golf_buggy'
  | 'scooter'
  | 'commuter_motorcycle'
  | 'sport_motorcycle'
  | 'motorcycle'
  | 'bicycle'
  | 'tandem_bicycle'
  | 'campus_buggy'
  | 'campus_shuttle'
  | 'compact_car'
  | 'utility_van'
  | 'beach_buggy'
  | 'horse'
  | 'horse_carriage'
  | 'speedboat'
  | 'jetski'
  | 'luxury_yacht'
  | 'neon_sports_car'
  | 'neon_family_car'
  | 'hoverboard'
  | 'double_hoverboard'
  | 'flying_taxi'
  | 'maglev_train'
  | 'hover_taxi'
  | 'snowmobile'
  | 'snowmobile_2p'
  | 'enclosed_snowmobile'
  | 'snow_crawler'
  | 'dog_sled'
  | 'snow_rescue'
  | 'ski_lift'
  | 'snow_sled'
  | 'mini_sub'
  | 'mini_sub_2p'
  | 'glass_sub_3p'
  | 'large_exploration_sub'
  | 'underwater_scooter'
  | 'double_underwater_scooter'
  | 'sea_turtle'
  | 'space_pod_1p'
  | 'spacecraft_2p'
  | 'spacecraft_3p'
  | 'spacecraft'
  | 'space_rover'
  | 'alien_hover'
  | 'flying_space_taxi'
  | 'interplanetary_shuttle'
  | 'large_exploration_craft';

export interface WorldVehicleSpec {
  id: string;
  name: string;
  kind: WorldVehicleKind;
  categoryLabel: string;
  verb: 'Drive' | 'Ride' | 'Board' | 'Mount';
  seats: number;
  x: number;
  z: number;
  rotY: number;
  primaryHex: number;
  accentHex: number;
  maxSpeed: number;
  domain: 'land' | 'water' | 'snow' | 'underwater' | 'space';
  modelPath?: string;
  supportsInteriorCam?: boolean;
  pressurised?: boolean;
}

interface DoorRig {
  node: THREE.Object3D;
  side: -1 | 1;
  isTailgate: boolean;
  isSlide: boolean;
  isGullwing: boolean;
  baseRotY: number;
  baseRotX: number;
  baseRotZ: number;
  basePosZ: number;
}

interface HorseAnimRig {
  legFL?: THREE.Object3D;
  legFR?: THREE.Object3D;
  legBL?: THREE.Object3D;
  legBR?: THREE.Object3D;
  head?: THREE.Object3D;
  tail?: THREE.Object3D;
  gaitPhase: number;
}

interface DogTeamRig {
  dogs: HorseAnimRig[];
}

interface TurtleAnimRig {
  flipperFL?: THREE.Object3D;
  flipperFR?: THREE.Object3D;
  flipperBL?: THREE.Object3D;
  flipperBR?: THREE.Object3D;
  head?: THREE.Object3D;
  swimPhase: number;
}

interface ActiveVehicleRuntime {
  spec: WorldVehicleSpec;
  root: THREE.Group;
  wheels: THREE.Object3D[];
  cranks: THREE.Object3D[];
  rotors: THREE.Object3D[];
  props: THREE.Object3D[];
  doors: DoorRig[];
  horseRig: HorseAnimRig;
  dogTeamRig: DogTeamRig;
  turtleRig: TurtleAnimRig;
  centrifugeRing?: THREE.Object3D;
  scannerArm?: THREE.Object3D;
  emergencyRed?: THREE.Object3D;
  emergencyBlue?: THREE.Object3D;
  wakeMesh?: THREE.Mesh;
  trainExteriorShell?: THREE.Object3D;
  trainInteriorCabin?: THREE.Group;
  doorOpenAmount: number;
  speed: number;
  yaw: number;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  homeYaw: number;
  bankRoll: number;
  pitchTilt: number;
  altitudeOffset: number;
  targetAltitudeOffset: number;
  transitT: number;
  transitDir: 1 | -1;
  transitDestId: string;
  transitAtPlatform: boolean;
  transitStopRequested: boolean;
  transitDwellTimer: number;
  status: VehicleAvailabilityStatus;
  returningToHome: boolean;
  stuckTimer: number;
  stuckAnchorX: number;
  stuckAnchorZ: number;
}

export interface VehiclePhysicalFootprint {
  halfWidth: number;
  halfLength: number;
  height: number;
  /** Compound circle collider offsets along local Z axis for accurate multi-circle collision */
  circleOffsetsZ: number[];
  circleRadius: number;
}

export function getVehicleFootprint(kind: WorldVehicleKind): VehiclePhysicalFootprint {
  switch (kind) {
    case 'large_exploration_craft':
      return { halfWidth: 3.1, halfLength: 6.2, height: 5.8, circleOffsetsZ: [-3.8, 0, 3.8], circleRadius: 2.55 };
    case 'interplanetary_shuttle':
    case 'large_exploration_sub':
      return { halfWidth: 2.0, halfLength: 4.6, height: 3.2, circleOffsetsZ: [-2.6, 0, 2.6], circleRadius: 1.75 };
    case 'luxury_yacht':
      return { halfWidth: 2.1, halfLength: 5.4, height: 3.8, circleOffsetsZ: [-3.0, 0, 3.0], circleRadius: 1.85 };
    case 'maglev_train':
      return { halfWidth: 1.35, halfLength: 7.4, height: 2.9, circleOffsetsZ: [-4.8, 0, 4.8], circleRadius: 1.35 };
    case 'campus_shuttle':
      return { halfWidth: 1.2, halfLength: 2.9, height: 2.6, circleOffsetsZ: [-1.45, 1.45], circleRadius: 1.2 };
    case 'horse_carriage':
    case 'dog_sled':
      return { halfWidth: 1.05, halfLength: 2.8, height: 2.1, circleOffsetsZ: [-1.3, 1.3], circleRadius: 1.05 };
    case 'suv':
    case 'utility_van':
    case 'neon_family_car':
    case 'snow_crawler':
    case 'snow_rescue':
    case 'speedboat':
    case 'flying_taxi':
    case 'flying_space_taxi':
    case 'spacecraft':
    case 'spacecraft_3p':
    case 'glass_sub_3p':
      return { halfWidth: 1.12, halfLength: 2.35, height: 1.9, circleOffsetsZ: [-1.1, 1.1], circleRadius: 1.1 };
    case 'compact_car':
    case 'neon_sports_car':
    case 'golf_cart':
    case 'golf_buggy':
    case 'electric_buggy':
    case 'campus_buggy':
    case 'beach_buggy':
    case 'space_rover':
    case 'spacecraft_2p':
    case 'alien_hover':
    case 'enclosed_snowmobile':
    case 'mini_sub_2p':
      return { halfWidth: 1.0, halfLength: 1.95, height: 1.65, circleOffsetsZ: [-0.85, 0.85], circleRadius: 0.98 };
    case 'horse':
    case 'sea_turtle':
      return { halfWidth: 0.62, halfLength: 1.25, height: 1.7, circleOffsetsZ: [-0.45, 0.45], circleRadius: 0.68 };
    case 'space_pod_1p':
    case 'mini_sub':
    case 'jetski':
    case 'snowmobile':
    case 'snowmobile_2p':
    case 'tandem_bicycle':
      return { halfWidth: 0.68, halfLength: 1.35, height: 1.4, circleOffsetsZ: [-0.45, 0.45], circleRadius: 0.66 };
    default:
      // bicycle, scooter, motorcycle, hoverboard, underwater_scooter
      return { halfWidth: 0.52, halfLength: 1.0, height: 1.2, circleOffsetsZ: [0], circleRadius: 0.62 };
  }
}

export type TransportPhase = 'idle' | 'boarding' | 'ready_to_depart' | 'traveling' | 'swimming';

interface BoardingMemberState {
  memberId: TravelMemberId;
  vehicleId: string;
  seatSlotIndex: number;
  boarded: boolean;
  boardAnimTimer: number;
}

type TravelMemberId = 'sishna' | 'aswin' | 'sahishna';

interface ConvoyVehicleAssignment {
  vehicleIndex: number;
  vehicle: ActiveVehicleRuntime;
  members: Array<{
    memberId: TravelMemberId;
    role: string;
    seatSlotIndex: number;
  }>;
  followBack: number;
  followRight: number;
}

const sharedGltfLoader = new GLTFLoader();

function createContactShadow(w: number, d: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: { uOpacity: { value: 0.45 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float alpha = (1.0 - smoothstep(0.22, 1.0, d)) * uOpacity;
        gl_FragColor = vec4(0.02, 0.03, 0.06, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  mesh.renderOrder = 2;
  return mesh;
}

function buildFallbackProceduralMesh(spec: WorldVehicleSpec): {
  root: THREE.Group;
  wheels: THREE.Object3D[];
} {
  const root = new THREE.Group();
  root.name = `WorldVehicle_${spec.id}`;
  root.userData.worldVehicleId = spec.id;
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.primaryHex,
    metalness: 0.55,
    roughness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentHex,
    emissive:
      spec.domain === 'space' || spec.kind.includes('neon') || spec.kind.includes('hover')
        ? spec.accentHex
        : 0x000000,
    emissiveIntensity:
      spec.domain === 'space' || spec.kind.includes('neon') || spec.kind.includes('hover') ? 0.85 : 0,
    metalness: 0.4,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8e6ff,
    transparent: true,
    opacity: 0.42,
    roughness: 0.08,
    metalness: 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.85 });

  const addWheels = (xs: number[], zs: number[], r = 0.36, w = 0.22) => {
    const geo = new THREE.CylinderGeometry(r, r, w, 14);
    geo.rotateZ(Math.PI / 2);
    for (const wx of xs) {
      for (const wz of zs) {
        const wheel = new THREE.Mesh(geo, tireMat);
        wheel.position.set(wx, r, wz);
        wheel.castShadow = true;
        root.add(wheel);
        wheels.push(wheel);
      }
    }
  };

  if (
    spec.kind === 'suv' ||
    spec.kind === 'compact_car' ||
    spec.kind === 'utility_van' ||
    spec.kind === 'campus_shuttle'
  ) {
    const len =
      spec.kind === 'campus_shuttle' ? 5.2 : spec.kind === 'suv' || spec.kind === 'utility_van' ? 4.4 : 3.7;
    const wid = spec.kind === 'campus_shuttle' ? 2.1 : 1.9;
    const h = spec.kind === 'campus_shuttle' || spec.kind === 'utility_van' ? 1.55 : 1.15;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.65, len), bodyMat);
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    root.add(chassis);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.9, h * 0.68, len * 0.62), glassMat);
    cabin.position.set(0, 1.32, -0.15);
    root.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(wid * 0.92, 0.12, len * 0.64), bodyMat);
    roof.position.set(0, 1.32 + h * 0.36, -0.15);
    root.add(roof);
    addWheels([-wid * 0.52, wid * 0.52], [-len * 0.34, len * 0.34], 0.38, 0.24);
  } else if (
    spec.kind === 'golf_cart' ||
    spec.kind === 'electric_buggy' ||
    spec.kind === 'campus_buggy' ||
    spec.kind === 'golf_buggy' ||
    spec.kind === 'beach_buggy' ||
    spec.kind === 'space_rover'
  ) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 3.0), bodyMat);
    base.position.y = 0.58;
    base.castShadow = true;
    root.add(base);
    addWheels([-0.82, 0.82], [-1.05, 1.05], 0.36, 0.24);
  } else if (
    spec.kind === 'scooter' ||
    spec.kind === 'motorcycle' ||
    spec.kind === 'commuter_motorcycle' ||
    spec.kind === 'sport_motorcycle' ||
    spec.kind === 'bicycle' ||
    spec.kind === 'tandem_bicycle'
  ) {
    const len = spec.kind === 'tandem_bicycle' ? 2.35 : 1.75;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, len), bodyMat);
    frame.position.set(0, 0.64, 0);
    frame.castShadow = true;
    root.add(frame);
    addWheels([0], [-len * 0.38, len * 0.38], 0.32, 0.14);
  } else if (spec.kind === 'speedboat' || spec.kind === 'jetski') {
    const len = spec.kind === 'speedboat' ? 4.8 : 2.6;
    const wid = spec.kind === 'speedboat' ? 1.95 : 1.05;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.65, len), bodyMat);
    hull.position.y = 0.34;
    hull.castShadow = true;
    root.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(wid * 0.55, 1.2, 4), bodyMat);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 0.36, len * 0.5 + 0.52);
    root.add(bow);
  } else if (
    spec.kind === 'neon_sports_car' ||
    spec.kind === 'hover_taxi' ||
    spec.kind === 'alien_hover' ||
    spec.kind === 'spacecraft' ||
    spec.kind === 'space_pod_1p' ||
    spec.kind === 'spacecraft_2p' ||
    spec.kind === 'spacecraft_3p' ||
    spec.kind === 'flying_space_taxi' ||
    spec.kind === 'interplanetary_shuttle' ||
    spec.kind === 'large_exploration_craft'
  ) {
    const isLarge = spec.kind === 'large_exploration_craft' || spec.kind === 'interplanetary_shuttle';
    const len = spec.kind === 'large_exploration_craft' ? 11.5 : spec.kind === 'interplanetary_shuttle' ? 8.5 : spec.kind === 'space_pod_1p' ? 2.6 : 4.6;
    const wid = isLarge ? 3.2 : spec.kind === 'alien_hover' || spec.kind === 'spacecraft_3p' ? 2.3 : 1.95;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(wid, isLarge ? 1.4 : 0.62, len), bodyMat);
    hull.position.y = spec.kind === 'neon_sports_car' ? 0.54 : isLarge ? 1.4 : 0.85;
    hull.castShadow = true;
    root.add(hull);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(wid * 0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      glassMat
    );
    dome.scale.set(1.0, 0.72, 1.55);
    dome.position.set(0, hull.position.y + 0.28, 0.15);
    root.add(dome);
    if (spec.kind === 'neon_sports_car') {
      addWheels([-0.96, 0.96], [-1.35, 1.35], 0.34, 0.24);
    }
  } else if (spec.kind === 'hoverboard' || spec.kind === 'underwater_scooter' || spec.kind === 'double_underwater_scooter') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.55), bodyMat);
    board.position.y = 0.35;
    root.add(board);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 1.4), accentMat);
    glow.position.y = 0.26;
    root.add(glow);
  } else if (spec.kind === 'snowmobile' || spec.kind === 'snow_crawler' || spec.kind === 'snow_sled') {
    const isCrawler = spec.kind === 'snow_crawler';
    const isSled = spec.kind === 'snow_sled';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(isCrawler ? 2.1 : isSled ? 1.65 : 1.05, isCrawler ? 1.1 : 0.58, isCrawler ? 4.2 : isSled ? 3.4 : 2.6),
      bodyMat
    );
    body.position.y = isCrawler ? 0.95 : 0.56;
    body.castShadow = true;
    root.add(body);
  } else if (
    spec.kind === 'mini_sub' ||
    spec.kind === 'mini_sub_2p' ||
    spec.kind === 'glass_sub_3p' ||
    spec.kind === 'large_exploration_sub'
  ) {
    const isLarge = spec.kind === 'large_exploration_sub';
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(isLarge ? 1.4 : 0.95, isLarge ? 6.2 : 2.2, 10, 16), bodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.position.y = isLarge ? 1.65 : 1.05;
    root.add(hull);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(isLarge ? 1.32 : 0.92, 14, 12), glassMat);
    dome.position.set(0, hull.position.y + 0.1, isLarge ? 3.2 : 0.8);
    root.add(dome);
  } else if (spec.kind === 'sea_turtle') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bodyMat
    );
    shell.scale.set(1.0, 0.65, 1.28);
    shell.position.y = 0.52;
    root.add(shell);
  }

  return { root, wheels };
}

function createWaterWakeMesh(width: number, length: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float spread = mix(0.22, 0.96, 1.0 - vUv.y);
        float vWave = smoothstep(spread, spread * 0.45, xDist);
        float ridge = sin((vUv.y * 18.0 - uTime * 9.0) + xDist * 5.0) * 0.5 + 0.5;
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float alpha = vWave * (0.45 + 0.55 * ridge) * fade * uIntensity * 0.72;
        gl_FragColor = vec4(0.88, 0.97, 1.0, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.08, -(length * 0.5 + 1.2));
  mesh.renderOrder = 3;
  return mesh;
}

function buildVehicleNode(
  spec: WorldVehicleSpec,
  runtimeRef: {
    wheels: THREE.Object3D[];
    cranks: THREE.Object3D[];
    rotors: THREE.Object3D[];
    props: THREE.Object3D[];
    doors: DoorRig[];
    horseRig: HorseAnimRig;
    dogTeamRig: DogTeamRig;
    turtleRig: TurtleAnimRig;
    centrifugeRing?: THREE.Object3D;
    scannerArm?: THREE.Object3D;
    emergencyRed?: THREE.Object3D;
    emergencyBlue?: THREE.Object3D;
    wakeMesh?: THREE.Mesh;
    trainExteriorShell?: THREE.Object3D;
    trainInteriorCabin?: THREE.Group;
  }
): THREE.Group {
  const root = new THREE.Group();
  root.name = `WorldVehicle_${spec.id}`;
  root.userData.worldVehicleId = spec.id;
  if (spec.kind === 'maglev_train') {
    const interior = buildWalkableSkyTrainInterior();
    root.add(interior);
    runtimeRef.trainInteriorCabin = interior;
  }

  const is2W =
    spec.kind === 'bicycle' ||
    spec.kind === 'tandem_bicycle' ||
    spec.kind === 'scooter' ||
    spec.kind === 'commuter_motorcycle' ||
    spec.kind === 'sport_motorcycle' ||
    spec.kind === 'motorcycle' ||
    spec.kind === 'horse' ||
    spec.kind === 'hoverboard' ||
    spec.kind === 'double_hoverboard' ||
    spec.kind === 'snowmobile' ||
    spec.kind === 'snowmobile_2p';
  if (spec.domain !== 'water' && spec.domain !== 'underwater' && spec.kind !== 'maglev_train' && spec.kind !== 'ski_lift') {
    const sw =
      spec.kind === 'large_exploration_craft'
        ? 6.5
        : spec.kind === 'interplanetary_shuttle'
          ? 4.2
          : spec.kind === 'horse_carriage'
            ? 2.1
            : is2W
              ? 0.95
              : 2.3;
    const sd =
      spec.kind === 'large_exploration_craft'
        ? 14.0
        : spec.kind === 'interplanetary_shuttle'
          ? 11.0
          : spec.kind === 'horse_carriage' || spec.kind === 'dog_sled'
            ? 5.6
            : spec.kind === 'tandem_bicycle'
              ? 2.6
              : is2W
                ? 2.1
                : 4.4;
    root.add(createContactShadow(sw, sd));
  } else if (spec.domain === 'water') {
    const wakeW = spec.kind === 'luxury_yacht' ? 4.4 : spec.kind === 'speedboat' ? 2.6 : 1.5;
    const wakeL = spec.kind === 'luxury_yacht' ? 8.5 : spec.kind === 'speedboat' ? 5.5 : 3.6;
    const wake = createWaterWakeMesh(wakeW, wakeL);
    wake.position.z = spec.kind === 'luxury_yacht' ? -8.5 : spec.kind === 'speedboat' ? -4.8 : -2.6;
    root.add(wake);
    runtimeRef.wakeMesh = wake;
  }

  if (!spec.modelPath) {
    const built = buildFallbackProceduralMesh(spec);
    root.add(built.root);
    runtimeRef.wheels.push(...built.wheels);
    return root;
  }

  const placeholder = buildFallbackProceduralMesh(spec);
  root.add(placeholder.root);
  runtimeRef.wheels.push(...placeholder.wheels);

  sharedGltfLoader.load(
    spec.modelPath,
    (gltf) => {
      root.remove(placeholder.root);
      runtimeRef.wheels.length = 0;
      runtimeRef.cranks.length = 0;
      runtimeRef.rotors.length = 0;
      runtimeRef.props.length = 0;
      runtimeRef.doors.length = 0;
      runtimeRef.dogTeamRig.dogs.length = 0;
      const dogMap = new Map<string, HorseAnimRig>();
      const getDog = (key: string): HorseAnimRig => {
        let d = dogMap.get(key);
        if (!d) {
          d = { gaitPhase: key === 'Dog1' ? 0 : 1.1 };
          dogMap.set(key, d);
          runtimeRef.dogTeamRig.dogs.push(d);
        }
        return d;
      };

      const model = gltf.scene;
      // Blender +Y forward exports to glTF -Z; rotate 180° around Y so local +Z is ALWAYS vehicle front
      model.rotation.y = Math.PI;
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      if (Number.isFinite(box.min.y)) {
        model.position.y -= box.min.y;
      }

      model.traverse((obj) => {
        obj.userData.worldVehicleId = spec.id;
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
        if (obj.name.startsWith('Wheel_')) {
          runtimeRef.wheels.push(obj);
        } else if (obj.name.startsWith('Crank_')) {
          runtimeRef.cranks.push(obj);
        } else if (obj.name.startsWith('Rotor_')) {
          runtimeRef.rotors.push(obj);
        } else if (obj.name.startsWith('Prop_')) {
          runtimeRef.props.push(obj);
        } else if (obj.name === 'Ring_Centrifuge') {
          runtimeRef.centrifugeRing = obj;
        } else if (obj.name === 'Arm_Scanner') {
          runtimeRef.scannerArm = obj;
        } else if (obj.name === 'Turtle_Flipper_FL') {
          runtimeRef.turtleRig.flipperFL = obj;
        } else if (obj.name === 'Turtle_Flipper_FR') {
          runtimeRef.turtleRig.flipperFR = obj;
        } else if (obj.name === 'Turtle_Flipper_BL') {
          runtimeRef.turtleRig.flipperBL = obj;
        } else if (obj.name === 'Turtle_Flipper_BR') {
          runtimeRef.turtleRig.flipperBR = obj;
        } else if (obj.name === 'Turtle_Head') {
          runtimeRef.turtleRig.head = obj;
        } else if (obj.name === 'Light_Red') {
          runtimeRef.emergencyRed = obj;
        } else if (obj.name === 'Light_Blue') {
          runtimeRef.emergencyBlue = obj;
        } else if (obj.name.startsWith('Dog1_') || obj.name.startsWith('Dog2_')) {
          const dogKey = obj.name.startsWith('Dog1_') ? 'Dog1' : 'Dog2';
          const part = obj.name.slice(5);
          const dog = getDog(dogKey);
          if (part === 'Leg_FL') dog.legFL = obj;
          else if (part === 'Leg_FR') dog.legFR = obj;
          else if (part === 'Leg_BL') dog.legBL = obj;
          else if (part === 'Leg_BR') dog.legBR = obj;
          else if (part === 'Head') dog.head = obj;
          else if (part === 'Tail') dog.tail = obj;
        } else if (obj.name === 'Leg_FL') {
          runtimeRef.horseRig.legFL = obj;
        } else if (obj.name === 'Leg_FR') {
          runtimeRef.horseRig.legFR = obj;
        } else if (obj.name === 'Leg_BL') {
          runtimeRef.horseRig.legBL = obj;
        } else if (obj.name === 'Leg_BR') {
          runtimeRef.horseRig.legBR = obj;
        } else if (obj.name === 'HorseHead') {
          runtimeRef.horseRig.head = obj;
        } else if (obj.name === 'HorseTail') {
          runtimeRef.horseRig.tail = obj;
        } else if (obj.name.startsWith('Door_') || obj.name === 'Tailgate') {
          const isTailgate = obj.name === 'Tailgate';
          const isSlide = obj.name.includes('Slide');
          const isGullwing = obj.name.includes('Gull');
          const side: -1 | 1 = obj.name.endsWith('L') ? -1 : 1;
          runtimeRef.doors.push({
            node: obj,
            side,
            isTailgate,
            isSlide,
            isGullwing,
            baseRotY: obj.rotation.y,
            baseRotX: obj.rotation.x,
            baseRotZ: obj.rotation.z,
            basePosZ: obj.position.z,
          });
        }
      });

      root.add(model);
      if (spec.kind === 'maglev_train') {
        runtimeRef.trainExteriorShell = model;
        if (runtimeRef.trainInteriorCabin?.visible) {
          model.visible = false;
        }
      }
    },
    undefined,
    () => {
      // Keep fallback procedural mesh if GLB fails
    }
  );

  return root;
}

/**
 * Shared Hugga Mug Cafe Batch 09 Compact Hatchback (registered once in central inventory
 * and made available across compatible land worlds without duplicating entries).
 */
function createHuggaMugHatchbackSpec(x: number, z: number, rotY: number): WorldVehicleSpec {
  return {
    id: 'hm_compact_hatchback',
    name: 'Hugga Mug Compact Hatchback',
    kind: 'compact_car',
    categoryLabel: '5-Seat Hatchback',
    verb: 'Drive',
    seats: 5,
    x,
    z,
    rotY,
    primaryHex: 0x5c4534,
    accentHex: 0x26221e,
    maxSpeed: 15.2,
    domain: 'land',
    modelPath: 'assets/models/vehicles/hm_compact_hatchback.glb',
    supportsInteriorCam: true,
  };
}

function getVehiclesForWorld(worldKey: string): WorldVehicleSpec[] {
  switch (worldKey) {
    // ==================== A. SISHNA'S MANSION (5 DISTINCT GROUP 1 VEHICLES) ====================
    case 'sishnas_mansion':
      return [
        {
          id: 'mansion_luxury_suv',
          name: 'Luxury Family SUV',
          kind: 'suv',
          categoryLabel: 'Luxury SUV',
          verb: 'Drive',
          seats: 5,
          x: 7.5,
          z: 48.0,
          rotY: Math.PI,
          primaryHex: 0xe6e4de,
          accentHex: 0x22262e,
          maxSpeed: 15.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/mansion_luxury_suv.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'mansion_electric_golf_cart',
          name: 'Electric Golf Cart',
          kind: 'golf_cart',
          categoryLabel: 'Estate Golf Cart',
          verb: 'Drive',
          seats: 4,
          x: -11.5,
          z: 44.0,
          rotY: Math.PI * 0.85,
          primaryHex: 0x164225,
          accentHex: 0xe5d6b8,
          maxSpeed: 9.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/mansion_electric_golf_cart.glb',
        },
        {
          id: 'mansion_electric_buggy',
          name: 'Electric Buggy (UTV)',
          kind: 'electric_buggy',
          categoryLabel: 'Off-Road UTV',
          verb: 'Drive',
          seats: 2,
          x: -15.5,
          z: 44.0,
          rotY: Math.PI * 0.85,
          primaryHex: 0x3b482e,
          accentHex: 0x1a1c1e,
          maxSpeed: 12.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/mansion_electric_buggy.glb',
        },
        {
          id: 'mansion_standard_bicycle',
          name: 'Standard Bicycle',
          kind: 'bicycle',
          categoryLabel: 'Mountain Bicycle',
          verb: 'Ride',
          seats: 1,
          x: -7.0,
          z: 46.0,
          rotY: Math.PI * 0.7,
          primaryHex: 0x3d4d34,
          accentHex: 0x1f2224,
          maxSpeed: 8.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/mansion_standard_bicycle.glb',
        },
        {
          id: 'mansion_tandem_bicycle',
          name: 'Double Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: '2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: -9.2,
          z: 46.8,
          rotY: Math.PI * 0.7,
          primaryHex: 0x1a315c,
          accentHex: 0xbac4d4,
          maxSpeed: 8.6,
          domain: 'land',
          modelPath: 'assets/models/vehicles/mansion_tandem_bicycle.glb',
        },
      ];

    // ==================== B. JYOTHI ENGINEERING COLLEGE (7 DISTINCT GROUP 1 VEHICLES) ====================
    case 'jyothi_engineering_college':
      return [
        {
          id: 'jec_electric_scooter',
          name: 'Jyothi Electric Scooter',
          kind: 'scooter',
          categoryLabel: 'Electric Scooter',
          verb: 'Ride',
          seats: 2,
          x: -25.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0x1c6b3a,
          accentHex: 0xf0f4f8,
          maxSpeed: 11.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_electric_scooter.glb',
        },
        {
          id: 'jec_commuter_motorcycle',
          name: 'Jyothi Commuter Motorcycle',
          kind: 'commuter_motorcycle',
          categoryLabel: '125cc Commuter',
          verb: 'Ride',
          seats: 2,
          x: -20.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0x1b3668,
          accentHex: 0xc2cad6,
          maxSpeed: 14.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_commuter_motorcycle.glb',
        },
        {
          id: 'jec_sport_motorcycle',
          name: 'Jyothi Sport Motorcycle',
          kind: 'sport_motorcycle',
          categoryLabel: 'Street-Sport Bike',
          verb: 'Ride',
          seats: 2,
          x: -15.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0xb51c22,
          accentHex: 0x181a1f,
          maxSpeed: 17.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_sport_motorcycle.glb',
        },
        {
          id: 'jec_standard_bicycle',
          name: 'Jyothi Standard Bicycle',
          kind: 'bicycle',
          categoryLabel: 'Campus Bicycle',
          verb: 'Ride',
          seats: 1,
          x: -10.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0x26663c,
          accentHex: 0x1a1e22,
          maxSpeed: 8.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_standard_bicycle.glb',
        },
        {
          id: 'jec_tandem_bicycle',
          name: 'Jyothi Double Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: '2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: -5.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0x1e3870,
          accentHex: 0xc8d2de,
          maxSpeed: 8.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_tandem_bicycle.glb',
        },
        {
          id: 'jec_campus_buggy',
          name: 'Electric Campus Buggy',
          kind: 'campus_buggy',
          categoryLabel: '6-Seat Shuttle Buggy',
          verb: 'Drive',
          seats: 6,
          x: 12.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0xf2f4f8,
          accentHex: 0x1a1d24,
          maxSpeed: 10.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_campus_buggy.glb',
        },
        {
          id: 'jec_compact_hatchback',
          name: 'Compact Hatchback',
          kind: 'compact_car',
          categoryLabel: '5-Seat Hatchback',
          verb: 'Drive',
          seats: 5,
          x: 22.5,
          z: 58.8,
          rotY: Math.PI,
          primaryHex: 0x2a507d,
          accentHex: 0xd0d8e4,
          maxSpeed: 15.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/jec_compact_hatchback.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== C. GECT THRISSUR (5 DISTINCT GROUP 1 VEHICLES — EXISTING CAMPUS PRESERVED) ====================
    case 'gec_thrissur':
      return [
        {
          id: 'gect_electric_scooter',
          name: 'GECT Electric Scooter',
          kind: 'scooter',
          categoryLabel: 'Electric Scooter',
          verb: 'Ride',
          seats: 2,
          x: -12.0,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0x244e78,
          accentHex: 0x1c222a,
          maxSpeed: 11.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_electric_scooter.glb',
        },
        {
          id: 'gect_commuter_motorcycle',
          name: 'GECT Commuter Motorcycle',
          kind: 'commuter_motorcycle',
          categoryLabel: '125cc Commuter',
          verb: 'Ride',
          seats: 2,
          x: -15.5,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0x14161a,
          accentHex: 0xd12428,
          maxSpeed: 14.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_commuter_motorcycle.glb',
        },
        {
          id: 'gect_sport_motorcycle',
          name: 'GECT Sport Motorcycle',
          kind: 'sport_motorcycle',
          categoryLabel: 'Full-Faired Sport',
          verb: 'Ride',
          seats: 2,
          x: -19.0,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0xbd141a,
          accentHex: 0x16181c,
          maxSpeed: 17.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_sport_motorcycle.glb',
        },
        {
          id: 'gect_standard_bicycle',
          name: 'GECT Standard Bicycle',
          kind: 'bicycle',
          categoryLabel: 'Hardtail Bicycle',
          verb: 'Ride',
          seats: 1,
          x: 12.0,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0x1a1c20,
          accentHex: 0xe4e8ee,
          maxSpeed: 8.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_standard_bicycle.glb',
        },
        {
          id: 'gect_tandem_bicycle',
          name: 'GECT Double Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: '2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: 16.0,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0x1854b8,
          accentHex: 0xc8d4e4,
          maxSpeed: 8.6,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_tandem_bicycle.glb',
        },
        // GECT Thrissur Batch 2 (Group 2)
        {
          id: 'gect_campus_buggy',
          name: 'GECT Electric Campus Buggy',
          kind: 'campus_buggy',
          categoryLabel: '6-Seat Electric Buggy',
          verb: 'Drive',
          seats: 6,
          x: 22.0,
          z: 196.0,
          rotY: Math.PI,
          primaryHex: 0xf4f6fa,
          accentHex: 0x16181e,
          maxSpeed: 10.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_campus_buggy.glb',
        },
        {
          id: 'gect_campus_shuttle',
          name: 'GECT Campus Shuttle',
          kind: 'campus_shuttle',
          categoryLabel: '12-Seat Electric Shuttle',
          verb: 'Board',
          seats: 12,
          x: 30.0,
          z: 194.5,
          rotY: Math.PI,
          primaryHex: 0xf5f7fb,
          accentHex: 0xf5c81a,
          maxSpeed: 12.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/gect_campus_shuttle.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== D. RAPID TECH (7 DISTINCT GROUP 2 VEHICLES — BATCH 1 + BATCH 2) ====================
    case 'rapid_tech':
      return [
        {
          id: 'rt_electric_scooter',
          name: 'Rapid Tech Electric Scooter',
          kind: 'scooter',
          categoryLabel: 'Electric Scooter',
          verb: 'Ride',
          seats: 2,
          x: -11.5,
          z: 14.5,
          rotY: 0,
          primaryHex: 0x146bd1,
          accentHex: 0x1a1e28,
          maxSpeed: 11.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_electric_scooter.glb',
        },
        {
          id: 'rt_commuter_motorcycle',
          name: 'Rapid Tech Commuter Motorcycle',
          kind: 'commuter_motorcycle',
          categoryLabel: 'Commuter Motorcycle',
          verb: 'Ride',
          seats: 2,
          x: -9.0,
          z: 14.5,
          rotY: 0,
          primaryHex: 0x1e2028,
          accentHex: 0xcc2428,
          maxSpeed: 14.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_commuter_motorcycle.glb',
        },
        {
          id: 'rt_sport_motorcycle',
          name: 'Rapid Tech Sport Motorcycle',
          kind: 'sport_motorcycle',
          categoryLabel: 'Sport Motorcycle',
          verb: 'Ride',
          seats: 2,
          x: -6.5,
          z: 14.5,
          rotY: 0,
          primaryHex: 0x1d1f24,
          accentHex: 0xdca82e,
          maxSpeed: 17.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_sport_motorcycle.glb',
        },
        {
          id: 'rt_standard_bicycle',
          name: 'Rapid Tech Standard Bicycle',
          kind: 'bicycle',
          categoryLabel: 'MTB Bicycle',
          verb: 'Ride',
          seats: 1,
          x: -14.0,
          z: 14.5,
          rotY: 0,
          primaryHex: 0x1e222e,
          accentHex: 0x1a75d6,
          maxSpeed: 8.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_standard_bicycle.glb',
        },
        {
          id: 'rt_tandem_bicycle',
          name: 'Rapid Tech Double Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: '2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: -16.5,
          z: 14.8,
          rotY: 0,
          primaryHex: 0xc21a24,
          accentHex: 0x1c1e22,
          maxSpeed: 8.6,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_tandem_bicycle.glb',
        },
        {
          id: 'rt_compact_car',
          name: 'Rapid Tech Compact Car',
          kind: 'compact_car',
          categoryLabel: '5-Seat Hatchback',
          verb: 'Drive',
          seats: 5,
          x: 8.5,
          z: 14.5,
          rotY: Math.PI,
          primaryHex: 0x1f56a8,
          accentHex: 0xd0d8e4,
          maxSpeed: 15.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_compact_car.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'rt_utility_van',
          name: 'Rapid Tech Technical Utility Van',
          kind: 'utility_van',
          categoryLabel: 'Robotics Utility Van',
          verb: 'Drive',
          seats: 4,
          x: 13.5,
          z: 14.5,
          rotY: Math.PI,
          primaryHex: 0xf2f4f8,
          accentHex: 0x1a1e24,
          maxSpeed: 13.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/rt_utility_van.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== E. HUGGA MUG CAFE (5 DISTINCT GROUP 2 VEHICLES — BATCH 1) ====================
    case 'huggamug_cafe':
      return [
        {
          id: 'hm_retro_scooter',
          name: 'Hugga Mug Retro-Style Scooter',
          kind: 'scooter',
          categoryLabel: 'Retro Scooter',
          verb: 'Ride',
          seats: 2,
          x: -9.6,
          z: 11.2,
          rotY: 0.25,
          primaryHex: 0xf0e6cc,
          accentHex: 0x5c331c,
          maxSpeed: 11.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/hm_retro_scooter.glb',
        },
        {
          id: 'hm_electric_scooter',
          name: 'Hugga Mug Electric Scooter',
          kind: 'scooter',
          categoryLabel: 'Electric Scooter',
          verb: 'Ride',
          seats: 2,
          x: -7.2,
          z: 11.2,
          rotY: 0.25,
          primaryHex: 0x47617a,
          accentHex: 0x1c2026,
          maxSpeed: 11.6,
          domain: 'land',
          modelPath: 'assets/models/vehicles/hm_electric_scooter.glb',
        },
        {
          id: 'hm_motorcycle',
          name: 'Hugga Mug Motorcycle',
          kind: 'motorcycle',
          categoryLabel: 'Classic Roadster',
          verb: 'Ride',
          seats: 2,
          x: 7.4,
          z: 11.2,
          rotY: -0.25,
          primaryHex: 0x1a3d29,
          accentHex: 0xc2a347,
          maxSpeed: 14.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/hm_motorcycle.glb',
        },
        {
          id: 'hm_standard_bicycle',
          name: 'Hugga Mug Standard Bicycle',
          kind: 'bicycle',
          categoryLabel: 'City Bicycle',
          verb: 'Ride',
          seats: 1,
          x: 9.8,
          z: 11.2,
          rotY: -0.25,
          primaryHex: 0x425733,
          accentHex: 0x1f2224,
          maxSpeed: 8.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/hm_standard_bicycle.glb',
        },
        {
          id: 'hm_tandem_bicycle',
          name: 'Hugga Mug Double Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: '2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: 12.2,
          z: 11.4,
          rotY: -0.25,
          primaryHex: 0x941a24,
          accentHex: 0x242020,
          maxSpeed: 8.4,
          domain: 'land',
          modelPath: 'assets/models/vehicles/hm_tandem_bicycle.glb',
        },
        // Batch 09: Compact Hatchback (compact curb bay preserving Hugga Mug's cozy layout)
        createHuggaMugHatchbackSpec(-12.6, 11.4, 0.25),
      ];

    // ==================== F. PARADISE ISLAND (8 GROUP 3 VEHICLES: LAND, ANIMAL & WATER + SHARED HATCHBACK) ====================
    case 'paradise_island':
      return [
        // Land Transport
        {
          id: 'pi_beach_bicycle',
          name: 'Beach Bicycle',
          kind: 'bicycle',
          categoryLabel: 'Land Transport · Beach Cruiser',
          verb: 'Ride',
          seats: 1,
          x: -11.5,
          z: 8.5,
          rotY: 0.22,
          primaryHex: 0x2eb8b8,
          accentHex: 0xe6dac0,
          maxSpeed: 8.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/pi_beach_bicycle.glb',
        },
        {
          id: 'pi_tandem_bicycle',
          name: 'Double Beach Tandem Bicycle',
          kind: 'tandem_bicycle',
          categoryLabel: 'Land Transport · 2-Person Tandem',
          verb: 'Ride',
          seats: 2,
          x: -14.2,
          z: 8.5,
          rotY: 0.22,
          primaryHex: 0xefe7d6,
          accentHex: 0x2aa8a8,
          maxSpeed: 8.6,
          domain: 'land',
          modelPath: 'assets/models/vehicles/pi_tandem_bicycle.glb',
        },
        {
          id: 'pi_beach_buggy',
          name: 'Beach Buggy',
          kind: 'beach_buggy',
          categoryLabel: 'Land Transport · 4-Seat Off-Road Buggy',
          verb: 'Drive',
          seats: 4,
          x: 11.8,
          z: 7.5,
          rotY: -0.35,
          primaryHex: 0xf0eee6,
          accentHex: 0x1b828c,
          maxSpeed: 13.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/pi_beach_buggy.glb',
          supportsInteriorCam: true,
        },
        // Shared Hugga Mug Compact Hatchback (available in compatible land worlds)
        createHuggaMugHatchbackSpec(7.8, 4.5, -0.2),
        // Animal Transport
        {
          id: 'pi_horse',
          name: 'Paradise Island Horse',
          kind: 'horse',
          categoryLabel: 'Animal Transport · Saddle Horse',
          verb: 'Mount',
          seats: 1,
          x: -18.5,
          z: 6.2,
          rotY: 0.35,
          primaryHex: 0x7a4626,
          accentHex: 0x22929c,
          maxSpeed: 11.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/pi_horse.glb',
        },
        {
          id: 'pi_horse_carriage',
          name: 'Horse-Drawn Carriage',
          kind: 'horse_carriage',
          categoryLabel: 'Animal Transport · 5-Seat Resort Carriage',
          verb: 'Board',
          seats: 5,
          x: 17.8,
          z: 6.8,
          rotY: -0.35,
          primaryHex: 0x4a2a14,
          accentHex: 0x1f767a,
          maxSpeed: 8.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/pi_horse_carriage.glb',
          supportsInteriorCam: true,
        },
        // Water Transport (spawned cleanly in harbour water beside piers & marina)
        {
          id: 'pi_jetski',
          name: 'Jet Ski',
          kind: 'jetski',
          categoryLabel: 'Water Transport · 2-Seat PWC',
          verb: 'Ride',
          seats: 2,
          x: -9.5,
          z: 24.5,
          rotY: 0.15,
          primaryHex: 0x10969e,
          accentHex: 0xe85a3c,
          maxSpeed: 16.5,
          domain: 'water',
          modelPath: 'assets/models/vehicles/pi_jetski.glb',
        },
        {
          id: 'pi_speedboat',
          name: 'Paradise Speedboat',
          kind: 'speedboat',
          categoryLabel: 'Water Transport · 5-Seat Bowrider',
          verb: 'Board',
          seats: 5,
          x: 14.5,
          z: 27.5,
          rotY: -0.15,
          primaryHex: 0xf4f7f8,
          accentHex: 0x108c96,
          maxSpeed: 17.5,
          domain: 'water',
          modelPath: 'assets/models/vehicles/pi_speedboat.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'pi_luxury_yacht',
          name: 'Luxury Yacht',
          kind: 'luxury_yacht',
          categoryLabel: 'Water Transport · 8-Seat Multi-Deck Yacht',
          verb: 'Board',
          seats: 8,
          x: 24.5,
          z: 32.0,
          rotY: -0.25,
          primaryHex: 0xf8f9fb,
          accentHex: 0x0e6e7c,
          maxSpeed: 13.5,
          domain: 'water',
          modelPath: 'assets/models/vehicles/pi_luxury_yacht.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== G. NEON CITY (4 BATCH 12 ROAD VEHICLES + SHARED HATCHBACK; FUTURE HOVER/AERIAL/RAIL RESERVED) ====================
    case 'neon_city':
      return [
        {
          id: 'nc_sports_car',
          name: 'Futuristic Electric Sports Car',
          kind: 'neon_sports_car',
          categoryLabel: 'Road Vehicles · 2-Seat EV Supercar',
          verb: 'Drive',
          seats: 2,
          x: 9.5,
          z: 12.0,
          rotY: 0,
          primaryHex: 0x16182c,
          accentHex: 0x28f0ff,
          maxSpeed: 19.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_sports_car.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'nc_family_car',
          name: 'Futuristic Family Car',
          kind: 'neon_family_car',
          categoryLabel: 'Road Vehicles · 6-Seat Panoramic EV MPV',
          verb: 'Drive',
          seats: 6,
          x: -10.5,
          z: 12.0,
          rotY: 0.1,
          primaryHex: 0xe8eef6,
          accentHex: 0x28e8ff,
          maxSpeed: 15.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_family_car.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'nc_neon_moto',
          name: 'Neon Motorcycle',
          kind: 'sport_motorcycle',
          categoryLabel: 'Road Vehicles · 2-Seat Cyber Moto',
          verb: 'Ride',
          seats: 2,
          x: 5.0,
          z: 12.5,
          rotY: 0,
          primaryHex: 0x151828,
          accentHex: 0x9c3eff,
          maxSpeed: 18.2,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_neon_moto.glb',
        },
        {
          id: 'nc_electric_scooter',
          name: 'Futuristic Electric Scooter',
          kind: 'scooter',
          categoryLabel: 'Road Vehicles · 2-Seat EV Scooter',
          verb: 'Ride',
          seats: 2,
          x: -5.5,
          z: 12.0,
          rotY: 0,
          primaryHex: 0xdde4ee,
          accentHex: 0x28f0ff,
          maxSpeed: 13.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_electric_scooter.glb',
        },
        // Shared Hugga Mug Compact Hatchback (available in compatible land worlds)
        createHuggaMugHatchbackSpec(14.5, 12.0, 0),
        // ==================== BATCH 13 — NEON CITY HOVER, AERIAL & RAIL (4 GROUP 4 VEHICLES) ====================
        {
          id: 'nc_single_hoverboard',
          name: 'Single Hoverboard',
          kind: 'hoverboard',
          categoryLabel: 'Hover Transport · 1-Rider Personal Hoverboard',
          verb: 'Ride',
          seats: 1,
          x: -2.5,
          z: 16.5,
          rotY: 0,
          primaryHex: 0x16182a,
          accentHex: 0x20eaff,
          maxSpeed: 14.5,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_single_hoverboard.glb',
        },
        {
          id: 'nc_double_hoverboard',
          name: 'Double Hoverboard',
          kind: 'double_hoverboard',
          categoryLabel: 'Hover Transport · 2-Rider Tandem Hoverboard',
          verb: 'Ride',
          seats: 2,
          x: 2.5,
          z: 16.5,
          rotY: 0,
          primaryHex: 0x1a1e30,
          accentHex: 0xa440ff,
          maxSpeed: 13.8,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_double_hoverboard.glb',
        },
        {
          id: 'nc_flying_taxi',
          name: 'Futuristic Flying Taxi',
          kind: 'flying_taxi',
          categoryLabel: 'Aerial Transport · 3-Seat eVTOL Sky Taxi',
          verb: 'Board',
          seats: 3,
          x: 18.0,
          z: 16.0,
          rotY: -0.35,
          primaryHex: 0xeaf0f8,
          accentHex: 0x24e8ff,
          maxSpeed: 21.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_flying_taxi.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'nc_maglev_train',
          name: 'Maglev Passenger Train',
          kind: 'maglev_train',
          categoryLabel: 'Rail Transport · Elevated Autonomous Sky Train',
          verb: 'Board',
          seats: 6,
          x: 0.0,
          z: 22.0,
          rotY: -Math.PI * 0.5,
          primaryHex: 0xeef3fa,
          accentHex: 0x18e0ff,
          maxSpeed: 24.0,
          domain: 'land',
          modelPath: 'assets/models/vehicles/nc_maglev_train.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== H. ICE LAND (7 GROUP 4 VEHICLES: BATCH 14 & BATCH 15) ====================
    case 'ice_land':
      return [
        {
          id: 'il_single_snowmobile',
          name: 'Single Snowmobile',
          kind: 'snowmobile',
          categoryLabel: 'Snowmobiles · 1-Rider Sport Snowmobile',
          verb: 'Ride',
          seats: 1,
          x: -54.0,
          z: 49.0,
          rotY: 0.35,
          primaryHex: 0xf0f4fa,
          accentHex: 0x1a64b8,
          maxSpeed: 16.5,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_single_snowmobile.glb',
        },
        {
          id: 'il_two_seater_snowmobile',
          name: 'Two-Seater Snowmobile',
          kind: 'snowmobile_2p',
          categoryLabel: 'Snowmobiles · 2-Seat Touring Snowmobile',
          verb: 'Ride',
          seats: 2,
          x: -50.0,
          z: 48.0,
          rotY: 0.35,
          primaryHex: 0xedf2f8,
          accentHex: 0x145096,
          maxSpeed: 15.2,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_two_seater_snowmobile.glb',
        },
        {
          id: 'il_enclosed_snowmobile',
          name: 'Three-Person Enclosed Snowmobile',
          kind: 'enclosed_snowmobile',
          categoryLabel: 'Snowmobiles · 3-Seat Heated Cabin',
          verb: 'Drive',
          seats: 3,
          x: -45.5,
          z: 46.5,
          rotY: 0.25,
          primaryHex: 0xf4f7fc,
          accentHex: 0x1868c4,
          maxSpeed: 14.0,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_enclosed_snowmobile.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'il_tracked_explorer',
          name: 'Tracked Snow Exploration Vehicle',
          kind: 'snow_crawler',
          categoryLabel: 'Snow Exploration · 6-Seat Tracked Expedition SUV',
          verb: 'Drive',
          seats: 6,
          x: -40.5,
          z: 44.5,
          rotY: 0.2,
          primaryHex: 0xf0f3f8,
          accentHex: 0x1a68b8,
          maxSpeed: 12.6,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_tracked_explorer.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'il_dog_sled',
          name: 'Arctic Dog Sled',
          kind: 'dog_sled',
          categoryLabel: 'Animal Transport · 2-Seat Husky Sled Team',
          verb: 'Mount',
          seats: 2,
          x: -58.5,
          z: 46.0,
          rotY: 0.4,
          primaryHex: 0x8f6236,
          accentHex: 0x2272c4,
          maxSpeed: 11.4,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_dog_sled.glb',
        },
        {
          id: 'il_snow_rescue',
          name: 'Snow Rescue Vehicle',
          kind: 'snow_rescue',
          categoryLabel: 'Rescue Transport · 4-Seat Tracked Rescue Rig',
          verb: 'Drive',
          seats: 4,
          x: -48.0,
          z: 40.5,
          rotY: 0.15,
          primaryHex: 0xf4f6fa,
          accentHex: 0xf25a10,
          maxSpeed: 13.8,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_snow_rescue.glb',
          supportsInteriorCam: true,
        },
        {
          id: 'il_ski_lift',
          name: 'Mountain Ski Lift',
          kind: 'ski_lift',
          categoryLabel: 'Ski Lift · 4-Seat Panoramic Mountain Gondola',
          verb: 'Board',
          seats: 4,
          x: -34.0,
          z: 30.0,
          rotY: 0,
          primaryHex: 0x222834,
          accentHex: 0x2472c8,
          maxSpeed: 9.5,
          domain: 'snow',
          modelPath: 'assets/models/vehicles/il_ski_lift_cabin.glb',
          supportsInteriorCam: true,
        },
      ];

    // ==================== I. UNDERWATER WORLD (4 GROUP 4 VEHICLES: BATCH 16 + BONUS SEA TURTLE) ====================
    case 'underwater_world':
      return [
        {
          id: 'uw_single_scooter',
          name: 'Single Underwater Scooter',
          kind: 'underwater_scooter',
          categoryLabel: 'Underwater Scooters · 1-Rider Sea Glider',
          verb: 'Ride',
          seats: 1,
          x: -35.0,
          z: 51.0,
          rotY: Math.PI,
          primaryHex: 0xf0f6fc,
          accentHex: 0x1262c8,
          maxSpeed: 13.0,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_single_scooter.glb',
        },
        {
          id: 'uw_double_scooter',
          name: 'Double Underwater Scooter',
          kind: 'double_underwater_scooter',
          categoryLabel: 'Underwater Scooters · 2-Rider Tandem Glider',
          verb: 'Ride',
          seats: 2,
          x: -31.5,
          z: 49.0,
          rotY: Math.PI,
          primaryHex: 0xedf4fb,
          accentHex: 0x0e54b2,
          maxSpeed: 12.2,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_double_scooter.glb',
        },
        {
          id: 'uw_mini_sub_1p',
          name: 'Personal Mini-Submarine',
          kind: 'mini_sub',
          categoryLabel: 'Submarines · 1-Seat Acrylic Dome Sub',
          verb: 'Board',
          seats: 1,
          x: -39.0,
          z: 54.0,
          rotY: Math.PI,
          primaryHex: 0xf0f5fa,
          accentHex: 0x165eb8,
          maxSpeed: 13.8,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_mini_sub_1p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'uw_mini_sub_2p',
          name: 'Two-Person Mini-Submarine',
          kind: 'mini_sub_2p',
          categoryLabel: 'Submarines · 2-Seat Panoramic Dome Sub',
          verb: 'Board',
          seats: 2,
          x: -43.5,
          z: 52.0,
          rotY: Math.PI,
          primaryHex: 0xf2f7fc,
          accentHex: 0x104ea2,
          maxSpeed: 13.2,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_mini_sub_2p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'uw_glass_sub_3p',
          name: 'Three-Person Glass Submarine',
          kind: 'glass_sub_3p',
          categoryLabel: 'Submarines · 3-Seat Panoramic Glass Sub',
          verb: 'Board',
          seats: 3,
          x: -48.5,
          z: 50.0,
          rotY: Math.PI,
          primaryHex: 0xf0f6fc,
          accentHex: 0x124fa8,
          maxSpeed: 14.5,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_glass_sub_3p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'uw_large_exploration_sub',
          name: 'Large Exploration Submarine',
          kind: 'large_exploration_sub',
          categoryLabel: 'Deep Research · 8-Seat Exploration Sub',
          verb: 'Board',
          seats: 8,
          x: -55.0,
          z: 45.0,
          rotY: Math.PI * 0.92,
          primaryHex: 0xeef3fa,
          accentHex: 0x0e3472,
          maxSpeed: 15.8,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_large_exploration_sub.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'uw_sea_turtle',
          name: 'Giant Sea Turtle Ride',
          kind: 'sea_turtle',
          categoryLabel: 'Living Sea Mount · 2-Rider Fantasy Sea Turtle',
          verb: 'Mount',
          seats: 2,
          x: -22.5,
          z: 48.0,
          rotY: Math.PI,
          primaryHex: 0x2f855a,
          accentHex: 0xc8a446,
          maxSpeed: 10.6,
          domain: 'underwater',
          modelPath: 'assets/models/vehicles/uw_giant_sea_turtle.glb',
        },
      ];

    // ==================== J. GALAXY ZONE (8 GROUP 5 VEHICLES: BATCH 18 & BATCH 19) ====================
    case 'galaxy_zone':
      return [
        // Batch 18 — Personal Space Transport & Planetary Rover
        {
          id: 'gz_space_pod_1p',
          name: 'Single-Person Space Pod',
          kind: 'space_pod_1p',
          categoryLabel: 'Spacecraft · 1-Seat Personal Space Pod',
          verb: 'Board',
          seats: 1,
          x: 7.5,
          z: 8.5,
          rotY: -0.35,
          primaryHex: 0xf2f6fc,
          accentHex: 0x28c8ff,
          maxSpeed: 22.0,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_space_pod_1p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_spacecraft_2p',
          name: 'Two-Seat Spacecraft',
          kind: 'spacecraft_2p',
          categoryLabel: 'Spacecraft · 2-Seat Twin-Fin Shuttlecraft',
          verb: 'Board',
          seats: 2,
          x: 13.0,
          z: 6.5,
          rotY: -0.45,
          primaryHex: 0xf0f4fc,
          accentHex: 0x1a54c8,
          maxSpeed: 24.0,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_spacecraft_2p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_spacecraft_3p',
          name: 'Three-Seat Personal Spacecraft',
          kind: 'spacecraft_3p',
          categoryLabel: 'Spacecraft · 3-Seat Panoramic Cruiser',
          verb: 'Board',
          seats: 3,
          x: 10.5,
          z: 13.5,
          rotY: -0.25,
          primaryHex: 0xf4f6fc,
          accentHex: 0x9c48ff,
          maxSpeed: 23.5,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_spacecraft_3p.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_space_rover',
          name: 'Space Rover',
          kind: 'space_rover',
          categoryLabel: 'Planetary Ground · 6-Wheel Exploration Rover',
          verb: 'Drive',
          seats: 4,
          x: -10.5,
          z: 10.5,
          rotY: 0.32,
          primaryHex: 0xe6ecf4,
          accentHex: 0xf47820,
          maxSpeed: 14.2,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_space_rover.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        // Batch 19 — Futuristic Hover, Autonomous Taxi, Passenger Shuttle & Exploration Vessel
        {
          id: 'gz_alien_hover',
          name: 'Alien Hover Vehicle',
          kind: 'alien_hover',
          categoryLabel: 'Hover Transport · 3-Seat Anti-Grav Cruiser',
          verb: 'Drive',
          seats: 3,
          x: -11.5,
          z: 4.0,
          rotY: 0.55,
          primaryHex: 0x7a7e96,
          accentHex: 0x9c3eff,
          maxSpeed: 19.5,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_alien_hover.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_flying_space_taxi',
          name: 'Flying Space Taxi',
          kind: 'flying_space_taxi',
          categoryLabel: 'Autonomous Aerial · 4-Seat eVTOL Space Taxi',
          verb: 'Board',
          seats: 4,
          x: 0.0,
          z: -18.0,
          rotY: 0,
          primaryHex: 0xf2f6fc,
          accentHex: 0x24e0ff,
          maxSpeed: 24.0,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_flying_space_taxi.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_interplanetary_shuttle',
          name: 'Interplanetary Passenger Shuttle',
          kind: 'interplanetary_shuttle',
          categoryLabel: 'Interplanetary · 8-Seat Passenger Liner',
          verb: 'Board',
          seats: 8,
          x: -18.5,
          z: -14.0,
          rotY: 0.42,
          primaryHex: 0xf2f5fc,
          accentHex: 0x16428c,
          maxSpeed: 28.0,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_interplanetary_shuttle.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
        {
          id: 'gz_large_exploration_craft',
          name: 'Large Exploration Spacecraft',
          kind: 'large_exploration_craft',
          categoryLabel: 'Deep Space Flagship · 10-Seat Centrifuge Vessel',
          verb: 'Board',
          seats: 10,
          x: 22.0,
          z: -16.5,
          rotY: -0.42,
          primaryHex: 0xeef3fa,
          accentHex: 0x1ce0ff,
          maxSpeed: 30.0,
          domain: 'space',
          modelPath: 'assets/models/vehicles/gz_large_exploration_craft.glb',
          supportsInteriorCam: true,
          pressurised: true,
        },
      ];
    default:
      return [];
  }
}

export const ALL_VEHICLE_WORLD_KEYS = [
  'sishnas_mansion',
  'jyothi_engineering_college',
  'gec_thrissur',
  'rapid_tech',
  'huggamug_cafe',
  'paradise_island',
  'neon_city',
  'ice_land',
  'underwater_world',
  'galaxy_zone',
] as const;

export function getRegisteredVehicleCatalogSummary(): {
  totalUniqueModels: number;
  totalWorldEntries: number;
  byWorld: Record<string, Array<{ id: string; name: string; kind: WorldVehicleKind; seats: number; hasGlb: boolean; pressurised: boolean }>>;
} {
  const uniqueIds = new Set<string>();
  let totalWorldEntries = 0;
  const byWorld: Record<string, Array<{ id: string; name: string; kind: WorldVehicleKind; seats: number; hasGlb: boolean; pressurised: boolean }>> = {};
  for (const wk of ALL_VEHICLE_WORLD_KEYS) {
    const specs = getVehiclesForWorld(wk);
    byWorld[wk] = specs.map((s) => {
      uniqueIds.add(s.id);
      totalWorldEntries++;
      return {
        id: s.id,
        name: s.name,
        kind: s.kind,
        seats: s.seats,
        hasGlb: Boolean(s.modelPath),
        pressurised: Boolean(s.pressurised),
      };
    });
  }
  return {
    totalUniqueModels: uniqueIds.size,
    totalWorldEntries,
    byWorld,
  };
}

function getWorldTravelChatter(worldKey: string | null): string[] {
  switch (worldKey) {
    case 'sishnas_mansion':
      return [
        'Sahishna: "Driving around our estate together is so much fun, Chechi!"',
        'Aswin: "The gardens and driveway look peaceful from here."',
      ];
    case 'jyothi_engineering_college':
      return [
        'Aswin: "Look at the central academic bridge linking all three floors of Jyothi!"',
        'Sahishna: "Can we stop by the canteen for puffs and lime juice after this ride?"',
      ];
    case 'gec_thrissur':
      return [
        'Aswin: "Cruising along the tree-lined GECT campus roads brings back so many memories!"',
        'Sahishna: "The GECT campus is huge — riding together makes exploring so easy!"',
      ];
    default:
      return [
        'Aswin: "Cruising together like this is really relaxing, Sishna!"',
        'Sahishna: "Yay! Travelling with both of you is the best!"',
      ];
  }
}

type VehiclePlayerAnim =
  | 'walk'
  | 'sit_chair'
  | 'idle'
  | 'drive_car'
  | 'ride_bike'
  | 'ride_moto'
  | 'ride_horse'
  | 'swim';

function getAnimationForSeat(kind: WorldVehicleKind, slotIndex: number): VehiclePlayerAnim {
  if (kind === 'horse' || kind === 'sea_turtle') return 'ride_horse';
  if (kind === 'hoverboard' || kind === 'double_hoverboard') return 'idle';
  if (kind === 'dog_sled') return slotIndex === 0 ? 'idle' : 'sit_chair';
  if (kind === 'bicycle' || kind === 'tandem_bicycle') return 'ride_bike';
  if (
    kind === 'scooter' ||
    kind === 'motorcycle' ||
    kind === 'commuter_motorcycle' ||
    kind === 'sport_motorcycle' ||
    kind === 'jetski' ||
    kind === 'snowmobile' ||
    kind === 'snowmobile_2p' ||
    kind === 'underwater_scooter' ||
    kind === 'double_underwater_scooter'
  ) {
    return slotIndex === 0 ? 'ride_moto' : 'sit_chair';
  }
  if (kind === 'maglev_train' || kind === 'ski_lift' || kind === 'flying_space_taxi') return 'sit_chair';
  if (slotIndex === 0) return 'drive_car';
  return 'sit_chair';
}

function computeSeatTransform(
  v: ActiveVehicleRuntime,
  slotIndex: number,
  hoverY: number
): { pos: THREE.Vector3; rotY: number } {
  // With model.rotation.y = Math.PI, local +Z = vehicle forward, local -X = right, local +X = left.
  // In world space: fwd = (sin(yaw), 0, cos(yaw)), left = (cos(yaw), 0, -sin(yaw)).
  const leftX = Math.cos(v.yaw);
  const leftZ = -Math.sin(v.yaw);
  const fwdX = Math.sin(v.yaw);
  const fwdZ = Math.cos(v.yaw);

  let leftOff = 0;
  let fwdOff = 0;
  let seatY = 0.42;

  switch (v.spec.kind) {
    case 'hoverboard':
      leftOff = 0;
      fwdOff = 0.0;
      seatY = 0.22; // Feet squarely planted on hoverboard deck
      break;
    case 'double_hoverboard':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? 0.48 : -0.48; // Distinct front & rear pads, zero overlap
      seatY = 0.23;
      break;
    case 'flying_taxi':
      if (slotIndex === 0) {
        leftOff = -0.40;
        fwdOff = 0.45;
      } else if (slotIndex === 1) {
        leftOff = 0.40;
        fwdOff = 0.45;
      } else {
        leftOff = 0;
        fwdOff = -0.52;
      }
      seatY = 0.62; // Seated cleanly inside panoramic cabin below 1.98m roof
      break;
    case 'maglev_train': {
      const trainSlots: Array<[number, number]> = [
        [-0.82, 5.4],
        [0.82, 5.4],
        [-0.82, 0.35],
        [0.82, 0.35],
        [-0.82, -5.0],
        [0.82, -5.0],
      ];
      const pt = trainSlots[slotIndex % trainSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = 0.92;
      break;
    }
    case 'snowmobile':
      leftOff = 0;
      fwdOff = -0.16;
      seatY = 0.72;
      break;
    case 'snowmobile_2p':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? -0.16 : -0.78;
      seatY = slotIndex === 0 ? 0.72 : 0.80;
      break;
    case 'enclosed_snowmobile':
      if (slotIndex === 0) {
        leftOff = 0;
        fwdOff = 0.38;
      } else {
        leftOff = slotIndex === 1 ? -0.42 : 0.42;
        fwdOff = -0.56;
      }
      seatY = 0.64; // Inside heated cabin below 2.04m roof
      break;
    case 'snow_crawler': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.50 : 0.50;
      fwdOff = row === 0 ? 0.42 : row === 1 ? -0.48 : -1.35;
      seatY = 0.94; // Inside tall 2.38m Arctic cabin
      break;
    }
    case 'snow_rescue': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.50 : 0.50;
      fwdOff = row === 0 ? 0.42 : -0.48;
      seatY = 0.94;
      break;
    }
    case 'dog_sled':
      if (slotIndex === 0) {
        // Musher standing on rear runner platform holding handlebar
        leftOff = 0;
        fwdOff = -1.06;
        seatY = 0.30;
      } else {
        // Passenger seated comfortably in fur-lined sled basket
        leftOff = 0;
        fwdOff = -0.05;
        seatY = 0.44;
      }
      break;
    case 'ski_lift': {
      const liftSlots: Array<[number, number]> = [
        [-0.42, 0.56],
        [0.42, 0.56],
        [-0.42, -0.56],
        [0.42, -0.56],
      ];
      const pt = liftSlots[slotIndex % liftSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = 0.48;
      break;
    }
    case 'underwater_scooter':
      leftOff = 0;
      fwdOff = -0.02;
      seatY = 0.62;
      break;
    case 'double_underwater_scooter':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? 0.22 : -0.68;
      seatY = slotIndex === 0 ? 0.64 : 0.68;
      break;
    case 'mini_sub':
      leftOff = 0;
      fwdOff = 0.10;
      seatY = 0.56; // Head & body stay comfortably inside spherical acrylic dome
      break;
    case 'mini_sub_2p':
      leftOff = slotIndex === 0 ? -0.42 : 0.42;
      fwdOff = 0.10;
      seatY = 0.56;
      break;
    case 'glass_sub_3p':
      leftOff = slotIndex === 0 ? 0 : slotIndex === 1 ? -0.62 : 0.62;
      fwdOff = slotIndex === 0 ? 0.18 : 0.12;
      seatY = 0.66; // Cleanly inside 2.5m panoramic glass dome
      break;
    case 'large_exploration_sub': {
      const expSubSlots: Array<[number, number]> = [
        [-0.56, 3.45],
        [0.56, 3.45],
        [-0.75, 1.85],
        [0.75, 1.85],
        [-0.75, 0.55],
        [0.75, 0.55],
        [-0.75, -0.75],
        [0.75, -0.75],
      ];
      const pt = expSubSlots[slotIndex % expSubSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = 1.06;
      break;
    }
    case 'sea_turtle':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? 0.18 : -0.44;
      seatY = slotIndex === 0 ? 1.28 : 1.26; // Gently seated on leather saddle cushions above carapace
      break;
    case 'space_pod_1p':
      leftOff = 0;
      fwdOff = -0.05;
      seatY = 0.88;
      break;
    case 'spacecraft_2p':
      leftOff = slotIndex === 0 ? -0.44 : 0.44;
      fwdOff = 0.12;
      seatY = 0.84;
      break;
    case 'spacecraft_3p':
      leftOff = slotIndex === 0 ? 0 : slotIndex === 1 ? -0.62 : 0.62;
      fwdOff = slotIndex === 0 ? 0.26 : 0.18;
      seatY = 0.90;
      break;
    case 'space_rover': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.46 : 0.46;
      fwdOff = row === 0 ? 0.68 : -0.48;
      seatY = 1.10;
      break;
    }
    case 'alien_hover':
      if (slotIndex === 0) {
        leftOff = -0.44;
        fwdOff = 0.38;
      } else if (slotIndex === 1) {
        leftOff = 0.44;
        fwdOff = 0.38;
      } else {
        leftOff = 0;
        fwdOff = -0.62;
      }
      seatY = 0.62;
      break;
    case 'flying_space_taxi': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.48 : 0.48;
      fwdOff = row === 0 ? 0.72 : -0.52;
      seatY = 0.80;
      break;
    }
    case 'interplanetary_shuttle': {
      const shSlots: Array<[number, number]> = [
        [-0.54, 3.65],
        [0.54, 3.65],
        [-0.72, 1.85],
        [0.72, 1.85],
        [-0.72, 0.35],
        [0.72, 0.35],
        [-0.72, -1.15],
        [0.72, -1.15],
      ];
      const pt = shSlots[slotIndex % shSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = 1.10;
      break;
    }
    case 'large_exploration_craft': {
      const craftSlots: Array<[number, number, number]> = [
        [-0.55, 6.45, 4.35],
        [0.55, 6.45, 4.35],
        [0.0, 5.55, 4.35],
        [-0.65, 3.2, 4.35],
        [0.65, 3.2, 4.35],
        [-0.65, -1.2, 4.35],
        [0.65, -1.2, 4.35],
        [-0.65, -4.0, 4.35],
        [0.65, -4.0, 4.35],
        [0.0, 1.15, 4.35],
      ];
      const pt = craftSlots[slotIndex % craftSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = pt[2];
      break;
    }
    case 'tandem_bicycle':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? 0.12 : -0.60;
      seatY = 0.62;
      break;
    case 'bicycle':
      leftOff = 0;
      fwdOff = -0.22;
      seatY = 0.62;
      break;
    case 'scooter':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? -0.18 : -0.54;
      seatY = slotIndex === 0 ? 0.56 : 0.60;
      break;
    case 'commuter_motorcycle':
    case 'sport_motorcycle':
    case 'motorcycle':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? -0.24 : -0.60;
      seatY = slotIndex === 0 ? 0.58 : 0.66;
      break;
    case 'horse':
      leftOff = 0;
      fwdOff = -0.02;
      seatY = 1.24;
      break;
    case 'horse_carriage':
      if (slotIndex === 0) {
        leftOff = 0;
        fwdOff = 0.34;
        seatY = 1.12;
      } else {
        const slots: Array<[number, number]> = [
          [-0.38, -1.52],
          [0.38, -1.52],
          [-0.36, -0.26],
          [0.36, -0.26],
        ];
        const pt = slots[(slotIndex - 1) % slots.length];
        leftOff = pt[0];
        fwdOff = pt[1];
        seatY = 0.88;
      }
      break;
    case 'beach_buggy':
      leftOff = slotIndex % 2 === 0 ? -0.36 : 0.36;
      fwdOff = slotIndex < 2 ? 0.06 : -0.82;
      seatY = 0.44;
      break;
    case 'jetski':
      leftOff = 0;
      fwdOff = slotIndex === 0 ? -0.14 : -0.68;
      seatY = slotIndex === 0 ? 0.62 : 0.68;
      break;
    case 'speedboat':
      if (slotIndex === 0) {
        leftOff = -0.48;
        fwdOff = -0.05;
        seatY = 0.56;
      } else if (slotIndex === 1) {
        leftOff = 0.48;
        fwdOff = -0.05;
        seatY = 0.56;
      } else if (slotIndex === 2) {
        leftOff = -0.48;
        fwdOff = 1.38;
        seatY = 0.62;
      } else if (slotIndex === 3) {
        leftOff = 0.48;
        fwdOff = 1.38;
        seatY = 0.62;
      } else {
        leftOff = 0;
        fwdOff = -1.42;
        seatY = 0.64;
      }
      break;
    case 'luxury_yacht': {
      const yachtSlots: Array<[number, number, number]> = [
        [-0.55, 1.22, 1.24], // Captain Helm
        [0.55, 1.22, 1.24],  // First Mate
        [-0.86, -0.45, 1.38], // Salon Port
        [0.86, -0.45, 1.38],  // Salon Starboard
        [-0.65, -3.55, 1.38], // Aft Deck Left
        [0.65, -3.55, 1.38],  // Aft Deck Right
        [-0.55, -1.15, 3.16], // Flybridge Left
        [0.55, -1.15, 3.16],  // Flybridge Right
      ];
      const pt = yachtSlots[slotIndex % yachtSlots.length];
      leftOff = pt[0];
      fwdOff = pt[1];
      seatY = pt[2];
      break;
    }
    case 'neon_sports_car':
      leftOff = slotIndex === 0 ? -0.38 : 0.38;
      fwdOff = -0.12;
      seatY = 0.14;
      break;
    case 'neon_family_car': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.44 : 0.44;
      fwdOff = row === 0 ? 0.72 : row === 1 ? -0.28 : -1.24;
      seatY = 0.32;
      break;
    }
    case 'suv':
      if (slotIndex === 0) {
        leftOff = -0.44;
        fwdOff = 0.08;
      } else if (slotIndex === 1) {
        leftOff = 0.44;
        fwdOff = 0.08;
      } else {
        leftOff = slotIndex === 2 ? -0.46 : slotIndex === 3 ? 0 : 0.46;
        fwdOff = -0.96;
      }
      seatY = 0.36;
      break;
    case 'compact_car':
      if (slotIndex === 0) {
        leftOff = -0.38;
        fwdOff = 0.02;
      } else if (slotIndex === 1) {
        leftOff = 0.38;
        fwdOff = 0.02;
      } else {
        leftOff = slotIndex === 2 ? -0.40 : slotIndex === 3 ? 0 : 0.40;
        fwdOff = -0.82;
      }
      seatY = 0.22;
      break;
    case 'utility_van':
      if (slotIndex === 0) {
        leftOff = -0.48;
        fwdOff = 0.72;
      } else if (slotIndex === 1) {
        leftOff = 0.48;
        fwdOff = 0.72;
      } else {
        leftOff = slotIndex === 2 ? -0.42 : 0.42;
        fwdOff = -0.45;
      }
      seatY = 0.50;
      break;
    case 'campus_shuttle': {
      if (slotIndex === 0) {
        leftOff = -0.52;
        fwdOff = 1.82;
        seatY = 0.60;
      } else {
        const shuttleSlots: Array<[number, number]> = [
          [-0.64, 1.05],
          [0.64, 1.05],
          [-0.64, 0.20],
          [-0.64, -0.65],
          [0.64, -0.65],
          [-0.64, -1.50],
          [0.64, -1.50],
          [-0.64, -2.25],
          [0.0, -2.25],
          [0.64, -2.25],
          [0.64, 0.20],
        ];
        const pt = shuttleSlots[(slotIndex - 1) % shuttleSlots.length];
        leftOff = pt[0];
        fwdOff = pt[1];
        seatY = 0.56;
      }
      break;
    }
    case 'campus_buggy': {
      const row = Math.floor(slotIndex / 2);
      const col = slotIndex % 2;
      leftOff = col === 0 ? -0.33 : 0.33;
      fwdOff = row === 0 ? 0.42 : row === 1 ? -0.44 : -1.16;
      seatY = 0.48;
      break;
    }
    case 'golf_cart':
      leftOff = slotIndex % 2 === 0 ? -0.28 : 0.28;
      fwdOff = slotIndex < 2 ? -0.02 : -1.02;
      seatY = 0.46;
      break;
    case 'electric_buggy':
      leftOff = slotIndex === 0 ? -0.34 : 0.34;
      fwdOff = -0.06;
      seatY = 0.44;
      break;
    default: {
      if (slotIndex === 0) {
        leftOff = v.spec.seats >= 2 ? -0.38 : 0;
        fwdOff = v.spec.seats >= 3 ? 0.25 : 0.05;
        seatY = 0.54;
      } else if (slotIndex === 1) {
        leftOff = 0.45;
        fwdOff = 0.15;
        seatY = 0.54;
      } else {
        leftOff = slotIndex === 2 ? -0.32 : 0.32;
        fwdOff = -0.92;
        seatY = 0.54;
      }
      break;
    }
  }

  return {
    pos: new THREE.Vector3(
      v.pos.x + leftX * leftOff + fwdX * fwdOff,
      v.pos.y + seatY + hoverY,
      v.pos.z + leftZ * leftOff + fwdZ * fwdOff
    ),
    rotY: v.yaw,
  };
}

function computeBoardingPoint(v: ActiveVehicleRuntime, slotIndex: number): THREE.Vector3 {
  const leftX = Math.cos(v.yaw);
  const leftZ = -Math.sin(v.yaw);
  const fwdX = Math.sin(v.yaw);
  const fwdZ = Math.cos(v.yaw);
  if (v.spec.kind === 'maglev_train') {
    const st = NEON_SKY_TRAIN_STATIONS.find((s) => s.id === v.transitDestId) ?? NEON_SKY_TRAIN_STATIONS[0];
    return new THREE.Vector3(st.groundExitX + (slotIndex % 2 === 0 ? -1.1 : 1.1), 0.1, st.groundExitZ);
  }
  if (v.spec.kind === 'ski_lift') {
    const term = v.transitT > 0.5 ? ICE_SKI_LIFT_TERMINALS[1] : ICE_SKI_LIFT_TERMINALS[0];
    return new THREE.Vector3(term.exitX + (slotIndex % 2 === 0 ? -0.9 : 0.9), term.y, term.exitZ);
  }
  if (v.spec.kind === 'large_exploration_craft') {
    return new THREE.Vector3(
      v.pos.x + leftX * (slotIndex % 2 === 0 ? -4.2 : 4.2) + fwdX * 3.8,
      v.pos.y,
      v.pos.z + leftZ * (slotIndex % 2 === 0 ? -4.2 : 4.2) + fwdZ * 3.8
    );
  }
  if (v.spec.kind === 'interplanetary_shuttle' || v.spec.kind === 'large_exploration_sub') {
    return new THREE.Vector3(
      v.pos.x - leftX * 2.8 - fwdX * 2.6,
      v.pos.y,
      v.pos.z - leftZ * 2.8 - fwdZ * 2.6
    );
  }
  if (v.spec.kind === 'campus_shuttle') {
    return new THREE.Vector3(
      v.pos.x + leftX * 1.75 + fwdX * (slotIndex === 0 ? 1.5 : 0.0),
      v.pos.y,
      v.pos.z + leftZ * 1.75 + fwdZ * (slotIndex === 0 ? 1.5 : 0.0)
    );
  }
  if (v.spec.kind === 'luxury_yacht') {
    // Aft swim platform boarding stairs
    return new THREE.Vector3(
      v.pos.x + leftX * (slotIndex % 2 === 0 ? -1.1 : 1.1) - fwdX * 5.2,
      v.pos.y + 0.5,
      v.pos.z + leftZ * (slotIndex % 2 === 0 ? -1.1 : 1.1) - fwdZ * 5.2
    );
  }
  if (v.spec.kind === 'horse' || v.spec.kind === 'sea_turtle') {
    // Natural left-side mounting position
    return new THREE.Vector3(
      v.pos.x - leftX * 1.35,
      v.pos.y,
      v.pos.z - leftZ * 1.35
    );
  }
  if (v.spec.kind === 'horse_carriage' || v.spec.kind === 'dog_sled') {
    const side = slotIndex % 2 === 0 ? -1.45 : 1.45;
    return new THREE.Vector3(
      v.pos.x + leftX * side - fwdX * 0.68,
      v.pos.y,
      v.pos.z + leftZ * side - fwdZ * 0.68
    );
  }
  const side = slotIndex % 2 === 0 ? -1.85 : 1.85;
  const fwd = slotIndex >= 2 ? -0.85 : 0.1;
  return new THREE.Vector3(
    v.pos.x + leftX * side + fwdX * fwd,
    v.pos.y,
    v.pos.z + leftZ * side + fwdZ * fwd
  );
}

export interface WorldVehicleSystemHandle {
  group: THREE.Group;
  setWorld(worldKey: string | null, sampleY: (x: number, z: number) => number | null): void;
  setActiveCompanions(flags: ActiveCompanionFlags): void;
  setCompanionPhoneHook(fn: (() => void) | null, badgeLabel?: string): void;
  isDriving(): boolean;
  isTransportActive(): boolean;
  isInPressurisedSubmarine(): boolean;
  getPhase(): TransportPhase;
  getActiveVehicleName(): string | null;
  getActiveVehicleSeats(): number;
  setAutoPilotInput(cmd: { throttle: number; steer: number; verticalInput?: number } | null): void;
  hasManualDriveInput(): boolean;
  getActiveVehicleInfo(): {
    id: string;
    name: string;
    kind: WorldVehicleKind;
    domain: 'land' | 'water' | 'snow' | 'underwater' | 'space';
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    transitAtPlatform?: boolean;
  } | null;
  getParkedVehiclePositions(): Array<{
    id: string;
    name: string;
    domain: string;
    x: number;
    z: number;
    status: VehicleAvailabilityStatus;
  }>;
  getSkyTrainPosition(): { x: number; z: number; yaw: number } | null;
  getPreviewStudioState(): Record<string, unknown>;
  getPassengerSeats(): CompanionVehicleSeat[] | null;
  getCompanionTransportOverrides(): CompanionTransportOverrides | null;
  /** Compound physical circle colliders for all currently parked vehicles (omitting active boarding/exiting vehicles). */
  getVehicleColliders(): Array<{ id: string; x: number; z: number; radius: number }>;
  /** Softly pushes an on-foot character outside parked vehicle bodies so characters never clip through vehicles. */
  resolveOnFootVehicleCollision(pos: THREE.Vector3, charRadius?: number): boolean;
  openVehicleSelection(vehicleId?: string, onFeedback?: (msg: string) => void): boolean;
  openSetVehiclesPanel(): boolean;
  selectDraftArrangement(arrangementId: TravelArrangementId): boolean;
  assignCompanionFollowMyVehicle(memberId: 'aswin' | 'sahishna', vehicleId?: string): boolean;
  assignCompanionToMainVehicle(memberId: 'aswin' | 'sahishna'): boolean;
  saveSetVehiclesArrangement(): boolean;
  cancelSetVehiclesArrangement(): boolean;
  confirmPlannedJourney(): boolean;
  departNow(): boolean;
  selectTransitStation(stationId: string): boolean;
  requestIntermediateStop(): boolean;
  setTrainViewMode(mode: 'interior' | 'exterior'): boolean;
  cycleTrainExteriorAngle(): string;
  toggleTrainSitStand(): boolean;
  interactTrainObject(): string | null;
  callVehicleToPlayer(vehicleId: string): boolean;
  returnAllVehiclesToParking(): void;
  setPrimaryVehicleDriver(driverId: 'sishna' | 'aswin'): boolean;
  cancelOrExitJourney(
    onDisembark?: (
      memberId: SingleCompanionId,
      pos: THREE.Vector3,
      rotY: number,
      regroupAround?: { pos: THREE.Vector3; rotY: number }
    ) => void
  ): void;
  requestExitConfirmation(): boolean;
  forceExit(): void;
  getTransportDebugState(): Record<string, unknown>;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    setPlayerTransform: (pos: THREE.Vector3, rotY: number, anim?: VehiclePlayerAnim, moveSpeed?: number) => void,
    sampleY: (x: number, z: number) => number | null,
    camera: THREE.PerspectiveCamera,
    companionPositions?: {
      aswin: { x: number; y: number; z: number; rotY: number } | null;
      sahishna: { x: number; y: number; z: number; rotY: number } | null;
    },
    onDisembark?: (
      memberId: SingleCompanionId,
      pos: THREE.Vector3,
      rotY: number,
      regroupAround?: { pos: THREE.Vector3; rotY: number }
    ) => void,
    onPlayerDisembark?: (pos: THREE.Vector3, rotY: number) => void,
    smartCamera?: SmartThirdPersonCamera,
    collisionRoots?: THREE.Object3D[]
  ): boolean;
  handleTap(
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect,
    onFeedback: (msg: string) => void
  ): boolean;
  getVehicleCount(): number;
  dispose(): void;
}

export function createWorldVehicleSystem(): WorldVehicleSystemHandle {
  const group = new THREE.Group();
  group.name = 'GlobalWorldVehiclesGroup';

  const uiCtrl = new GroupTransportUIController();

  let currentWorldKey: string | null = null;
  let vehicles: ActiveVehicleRuntime[] = [];
  let activeCompanions: ActiveCompanionFlags = { aswin: false, sahishna: false };
  let lastSavedPlan: TravelPlan | null = null;
  let activePlan: TravelPlan | null = null;
  let phase: TransportPhase = 'idle';
  let convoyAssignments: ConvoyVehicleAssignment[] = [];
  let boardingStates: BoardingMemberState[] = [];
  let waitingCompanions: SingleCompanionId[] = [];
  let scenicStopActive = false;
  let interiorCamActive = false;
  let chatterTimer = 6.0;
  let chatterIndex = 0;
  let feedbackCb: (msg: string) => void = () => {};
  let companionPhoneHook: (() => void) | null = null;
  let companionPhoneBadge = 'Invite';
  let pendingDisembarkCb:
    | ((
        memberId: SingleCompanionId,
        pos: THREE.Vector3,
        rotY: number,
        regroupAround?: { pos: THREE.Vector3; rotY: number }
      ) => void)
    | undefined;
  let currentCompanionOverrides: CompanionTransportOverrides | null = null;
  let sishnaBoardingPos: THREE.Vector3 | null = null;
  let lastPlayerPos = new THREE.Vector3();
  let lastSampleY: (x: number, z: number) => number | null = () => 0;
  let lastCollisionRoots: THREE.Object3D[] | undefined;
  let pendingPlayerDisembarkCb: ((pos: THREE.Vector3, rotY: number) => void) | undefined;
  let swimPos = new THREE.Vector3();
  let swimYaw = 0;
  let swimShoreTarget = new THREE.Vector3();
  let swimCompanions: SingleCompanionId[] = [];

  // Recorded leader route breadcrumbs for coordinated route-following companion convoy (2D & 3D)
  const leaderTrail: Array<{ x: number; y: number; z: number; yaw: number }> = [];

  // Dedicated Neon City Sky Train passenger state (preserved seamlessly across Interior <-> Exterior view switching)
  const TRAIN_EXTERIOR_ANGLES = [
    { id: 'rear', label: 'Rear Follow', dist: 15.5, side: 0.0, height: 5.2, lookAhead: 6.5 },
    { id: 'rear_side', label: 'Rear-Side', dist: 13.5, side: 7.2, height: 4.8, lookAhead: 4.5 },
    { id: 'elevated_side', label: 'Elevated Side', dist: 6.5, side: 14.0, height: 8.6, lookAhead: 2.0 },
    { id: 'wide_scenic', label: 'Wide Scenic', dist: 21.0, side: -9.5, height: 10.5, lookAhead: 5.5 },
  ] as const;

  let trainViewMode: 'interior' | 'exterior' = 'exterior';
  let trainExteriorAngleIdx = 0;
  let trainAutoBoardTimer = 0;
  const trainSishnaLocal = {
    x: SKY_TRAIN_SEATS[0].localX,
    z: SKY_TRAIN_SEATS[0].localZ,
    yaw: SKY_TRAIN_SEATS[0].localRotY,
    seated: true,
    seatId: SKY_TRAIN_SEATS[0].id as string | null,
    carriage: 1 as 1 | 2 | 3,
    moveSpeed: 0,
  };
  const trainCompLocal: Record<
    'aswin' | 'sahishna',
    { seatId: string | null; standingSpotId: string | null; x: number; z: number; yaw: number }
  > = {
    aswin: {
      seatId: SKY_TRAIN_SEATS[1].id,
      standingSpotId: null,
      x: SKY_TRAIN_SEATS[1].localX,
      z: SKY_TRAIN_SEATS[1].localZ,
      yaw: SKY_TRAIN_SEATS[1].localRotY,
    },
    sahishna: {
      seatId: SKY_TRAIN_SEATS[2].id,
      standingSpotId: null,
      x: SKY_TRAIN_SEATS[2].localX,
      z: SKY_TRAIN_SEATS[2].localZ,
      yaw: SKY_TRAIN_SEATS[2].localRotY,
    },
  };

  // Temporary collision bypass window after exiting a vehicle so exit animation never fights vehicle colliders
  let exitCollisionGraceTimer = 0;

  const keys = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const exitRaycaster = new THREE.Raycaster();

  const isPointInsideVehicle = (
    x: number,
    z: number,
    v: ActiveVehicleRuntime,
    extraMargin = 0.42
  ): boolean => {
    const fp = getVehicleFootprint(v.spec.kind);
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const rSum = fp.circleRadius + extraMargin;
    const rSq = rSum * rSum;
    for (let i = 0; i < fp.circleOffsetsZ.length; i++) {
      const off = fp.circleOffsetsZ[i];
      const cx = v.pos.x + fwdX * off;
      const cz = v.pos.z + fwdZ * off;
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < rSq) return true;
    }
    return false;
  };

  const isPointInsideAnyVehicle = (
    x: number,
    z: number,
    extraMargin = 0.42,
    ignoreVehicle?: ActiveVehicleRuntime | null
  ): boolean => {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v === ignoreVehicle) continue;
      if (v.spec.kind === 'maglev_train' || v.spec.kind === 'ski_lift') continue;
      if (Math.abs(v.altitudeOffset) > 2.8) continue;
      if (isPointInsideVehicle(x, z, v, extraMargin)) return true;
    }
    return false;
  };

  const getVehicleColliders = (): Array<{ id: string; x: number; z: number; radius: number }> => {
    const out: Array<{ id: string; x: number; z: number; radius: number }> = [];
    // Temporary controlled bypass during boarding/exiting so collision never fights entry/exit animations
    if (phase === 'boarding' || exitCollisionGraceTimer > 0) return out;
    const activeSet = new Set(convoyAssignments.map((a) => a.vehicle));
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (v.spec.kind === 'maglev_train' || v.spec.kind === 'ski_lift') continue;
      if (phase !== 'idle' && activeSet.has(v)) continue;
      if (Math.abs(v.altitudeOffset) > 2.6) continue;
      const fp = getVehicleFootprint(v.spec.kind);
      const fwdX = Math.sin(v.yaw);
      const fwdZ = Math.cos(v.yaw);
      for (let c = 0; c < fp.circleOffsetsZ.length; c++) {
        const off = fp.circleOffsetsZ[c];
        out.push({
          id: `veh_${v.spec.id}_${c}`,
          x: v.pos.x + fwdX * off,
          z: v.pos.z + fwdZ * off,
          radius: fp.circleRadius,
        });
      }
    }
    return out;
  };

  const resolveOnFootVehicleCollision = (pos: THREE.Vector3, charRadius = 0.42): boolean => {
    if (phase !== 'idle' || exitCollisionGraceTimer > 0) return false;
    const cols = getVehicleColliders();
    let pushed = false;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.radius + charRadius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
        pushed = true;
      }
    }
    return pushed;
  };

  const isExitPathObstructedByWall = (
    from: THREE.Vector3,
    to: THREE.Vector3,
    collisionRoots?: THREE.Object3D[]
  ): boolean => {
    if (!collisionRoots || collisionRoots.length === 0) return false;
    const dir = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
    const dist = dir.length();
    if (dist < 0.2) return false;
    dir.divideScalar(dist);
    const origin = new THREE.Vector3(from.x, from.y + 0.95, from.z);
    exitRaycaster.set(origin, dir);
    exitRaycaster.near = 0.15;
    exitRaycaster.far = dist + 0.28;
    const solidMeshes: THREE.Object3D[] = [];
    for (let r = 0; r < collisionRoots.length; r++) {
      collisionRoots[r].traverseVisible((obj) => {
        if (obj instanceof THREE.Mesh) {
          const n = obj.name || '';
          if (n.includes('Sky') || n.includes('Water') || n.includes('Shadow') || n.includes('Floor') || n.includes('Ground')) {
            return;
          }
          solidMeshes.push(obj);
        }
      });
    }
    if (solidMeshes.length === 0) return false;
    const hits = exitRaycaster.intersectObjects(solidMeshes, false);
    return hits.length > 0 && hits[0].distance < dist + 0.15;
  };

  /**
   * Safe Exit-Position Calculator:
   * Tests primary door side, alternate door side, rear exit, and expanding radial spiral around
   * the vehicle to guarantee characters NEVER exit inside a vehicle body, wall, another character,
   * mid-air, or unwalkable water.
   */
  const computeSafeExitPosition = (
    v: ActiveVehicleRuntime,
    slotIndex: number,
    sampleY: (x: number, z: number) => number | null,
    takenPositions: THREE.Vector3[],
    collisionRoots?: THREE.Object3D[]
  ): THREE.Vector3 => {
    // Public elevated transit always exits at its approved station platform/street access
    if (v.spec.kind === 'maglev_train') {
      const st =
        NEON_SKY_TRAIN_STATIONS.find((s) => s.id === v.transitDestId) ??
        NEON_SKY_TRAIN_STATIONS.reduce((best, s) => {
          const d = Math.min(Math.abs(s.t - v.transitT), 1 - Math.abs(s.t - v.transitT));
          const bd = Math.min(Math.abs(best.t - v.transitT), 1 - Math.abs(best.t - v.transitT));
          return d < bd ? s : best;
        }, NEON_SKY_TRAIN_STATIONS[0]);
      const spreadX = slotIndex === 0 ? 0 : slotIndex === 1 ? 1.35 : -1.35;
      const spreadZ = slotIndex === 0 ? 0 : 0.85;
      const ex = st.groundExitX + spreadX;
      const ez = st.groundExitZ + spreadZ;
      const ey = sampleY(ex, ez) ?? 0.08;
      return new THREE.Vector3(ex, ey, ez);
    }
    if (v.spec.kind === 'ski_lift') {
      const term = v.transitT > 0.5 ? ICE_SKI_LIFT_TERMINALS[1] : ICE_SKI_LIFT_TERMINALS[0];
      const spread = slotIndex === 0 ? 0 : slotIndex === 1 ? 1.2 : -1.2;
      const ex = term.exitX + spread;
      const ez = term.exitZ;
      return new THREE.Vector3(ex, sampleY(ex, ez) ?? term.y, ez);
    }

    const fp = getVehicleFootprint(v.spec.kind);
    const leftX = Math.cos(v.yaw);
    const leftZ = -Math.sin(v.yaw);
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const sideClear = fp.halfWidth + 0.95;
    const rearClear = fp.halfLength + 1.25;
    const prefSign = slotIndex % 2 === 0 ? -1 : 1;

    const candidates: Array<[number, number]> = [
      // 1. Preferred door side
      [v.pos.x + leftX * (prefSign * sideClear), v.pos.z + leftZ * (prefSign * sideClear)],
      // 2. Alternate door side (if preferred side is blocked by wall/vehicle)
      [v.pos.x + leftX * (-prefSign * sideClear), v.pos.z + leftZ * (-prefSign * sideClear)],
      // 3. Slightly forward/aft on both sides
      [v.pos.x + leftX * (prefSign * (sideClear + 0.45)) - fwdX * 0.9, v.pos.z + leftZ * (prefSign * (sideClear + 0.45)) - fwdZ * 0.9],
      [v.pos.x + leftX * (-prefSign * (sideClear + 0.45)) - fwdX * 0.9, v.pos.z + leftZ * (-prefSign * (sideClear + 0.45)) - fwdZ * 0.9],
      // 4. Rear hatch / behind vehicle
      [v.pos.x - fwdX * rearClear, v.pos.z - fwdZ * rearClear],
      // 5. Front clear area
      [v.pos.x + fwdX * rearClear, v.pos.z + fwdZ * rearClear],
    ];

    // 6. Expanding radial spiral fallback up to 8m
    for (let r = Math.max(2.4, sideClear + 0.6); r <= 8.4; r += 1.5) {
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2;
        candidates.push([v.pos.x + Math.cos(ang) * r, v.pos.z + Math.sin(ang) * r]);
      }
    }

    const isTaken = (x: number, z: number) =>
      takenPositions.some((tp) => Math.hypot(tp.x - x, tp.z - z) < 0.95);

    const isUnderwaterWorld = currentWorldKey === 'underwater_world';

    for (let i = 0; i < candidates.length; i++) {
      const [cx, cz] = candidates[i];
      const gy = sampleY(cx, cz);
      if (!isUnderwaterWorld && gy === null) continue;
      const y = isUnderwaterWorld ? Math.min(v.pos.y, gy ?? v.pos.y) : gy!;
      if (!isUnderwaterWorld && Math.abs(y - v.pos.y) > 3.2) continue;
      if (isPointInsideAnyVehicle(cx, cz, 0.48)) continue;
      if (isTaken(cx, cz)) continue;
      const candVec = new THREE.Vector3(cx, y, cz);
      if (i < 6 && isExitPathObstructedByWall(v.pos, candVec, collisionRoots)) continue;
      return candVec;
    }

    const fallback = computeBoardingPoint(v, slotIndex);
    const fy = sampleY(fallback.x, fallback.z);
    if (fy !== null) fallback.y = fy;
    return fallback;
  };

  const findNearestWalkableShore = (
    originX: number,
    originZ: number,
    sampleY: (x: number, z: number) => number | null,
    minR: number,
    maxR: number
  ): THREE.Vector3 | null => {
    for (let r = minR; r <= maxR; r += 2.2) {
      const steps = Math.max(12, Math.round(r * 1.4));
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        const sx = originX + Math.cos(ang) * r;
        const sz = originZ + Math.sin(ang) * r;
        const wy = sampleY(sx, sz);
        if (wy !== null && wy < 3.5) {
          return new THREE.Vector3(sx, wy, sz);
        }
      }
    }
    return null;
  };

  const toSummary = (v: ActiveVehicleRuntime): TransportVehicleSummary => {
    const isPrimary = convoyAssignments[0]?.vehicle === v && phase !== 'idle';
    const isFollower = convoyAssignments.some((a, idx) => idx > 0 && a.vehicle === v) && phase !== 'idle';
    const distFromHome = Math.hypot(v.pos.x - v.homePos.x, v.pos.z - v.homePos.z);
    const displayStatus: VehicleAvailabilityStatus = isPrimary
      ? 'In Use'
      : isFollower
        ? 'Following'
        : v.status === 'Returning'
          ? 'Returning'
          : distFromHome > 2.5
            ? 'Parked'
            : 'Available';
    return {
      id: v.spec.id,
      name: v.spec.name,
      kind: v.spec.kind,
      categoryLabel: v.spec.categoryLabel,
      categoryBucket: getVehicleCategoryBucket(v.spec.kind, v.spec.domain),
      description: getVehicleShortDescription(v.spec.kind, v.spec.domain, v.spec.seats),
      verb: v.spec.verb,
      capacity: v.spec.seats,
      domain: v.spec.domain,
      primaryHex: v.spec.primaryHex,
      accentHex: v.spec.accentHex,
      kidSafe: isVehicleKindKidSafe(v.spec.kind),
      seatLabels: getDefaultSeatLabels(v.spec.kind, v.spec.seats),
      status: displayStatus,
      supportsInteriorCam: v.spec.supportsInteriorCam,
      modelPath: v.spec.modelPath,
    };
  };

  let autoPilotInput: { throttle: number; steer: number; verticalInput?: number } | null = null;
  const hasManualDriveInput = (): boolean =>
    keys.has('w') ||
    keys.has('arrowup') ||
    keys.has('s') ||
    keys.has('arrowdown') ||
    keys.has('a') ||
    keys.has('arrowleft') ||
    keys.has('d') ||
    keys.has('arrowright');

  const getPrimaryVehicle = (): ActiveVehicleRuntime | null =>
    convoyAssignments.length > 0 ? convoyAssignments[0].vehicle : null;

  const syncSkyTrainCabinVisibility = (pv: ActiveVehicleRuntime | null) => {
    if (!pv || pv.spec.kind !== 'maglev_train') return;
    const inInterior = trainViewMode === 'interior' && phase !== 'idle';
    if (pv.trainInteriorCabin) pv.trainInteriorCabin.visible = inInterior;
    if (pv.trainExteriorShell) pv.trainExteriorShell.visible = !inInterior;
  };

  const setTrainViewMode = (mode: 'interior' | 'exterior'): boolean => {
    const pv = getPrimaryVehicle();
    if (!pv || pv.spec.kind !== 'maglev_train') return false;
    trainViewMode = mode;
    interiorCamActive = mode === 'interior';
    syncSkyTrainCabinVisibility(pv);
    feedbackCb(
      mode === 'interior'
        ? '🚶 Sky Train INTERIOR VIEW — Walk freely with WASD, sit in any seat (F), or inspect windows & route map!'
        : `🚆 Sky Train EXTERIOR VIEW (${TRAIN_EXTERIOR_ANGLES[trainExteriorAngleIdx].label}) — Press V to cycle scenic angles!`
    );
    return true;
  };

  const cycleTrainExteriorAngle = (): string => {
    trainExteriorAngleIdx = (trainExteriorAngleIdx + 1) % TRAIN_EXTERIOR_ANGLES.length;
    const label = TRAIN_EXTERIOR_ANGLES[trainExteriorAngleIdx].label;
    feedbackCb(`🎥 Sky Train Exterior Camera: ${label}`);
    return label;
  };

  const toggleTrainSitStand = (): boolean => {
    const pv = getPrimaryVehicle();
    if (!pv || pv.spec.kind !== 'maglev_train') return false;
    if (trainSishnaLocal.seated) {
      trainSishnaLocal.seated = false;
      trainSishnaLocal.seatId = null;
      const clamped = clampTrainInteriorPos(trainSishnaLocal.x * 0.35, trainSishnaLocal.z);
      trainSishnaLocal.x = clamped.x;
      trainSishnaLocal.z = clamped.z;
      trainSishnaLocal.carriage = clamped.carriage;
      feedbackCb('🧍 Sishna stood up — walk freely along the Sky Train aisle with WASD!');
      return true;
    }
    const occupied = new Set<string>();
    if (trainCompLocal.aswin.seatId) occupied.add(trainCompLocal.aswin.seatId);
    if (trainCompLocal.sahishna.seatId) occupied.add(trainCompLocal.sahishna.seatId);
    const nearest = findNearestAvailableTrainSeat(trainSishnaLocal.x, trainSishnaLocal.z, occupied);
    if (!nearest) {
      feedbackCb('⚠️ No open seat nearby right now.');
      return false;
    }
    trainSishnaLocal.seated = true;
    trainSishnaLocal.seatId = nearest.id;
    trainSishnaLocal.x = nearest.localX;
    trainSishnaLocal.z = nearest.localZ;
    trainSishnaLocal.yaw = nearest.localRotY;
    trainSishnaLocal.carriage = nearest.carriage;
    trainSishnaLocal.moveSpeed = 0;
    feedbackCb(`💺 Sishna seated at ${nearest.label}!`);
    return true;
  };

  const interactTrainObject = (): string | null => {
    const pv = getPrimaryVehicle();
    if (!pv || pv.spec.kind !== 'maglev_train') return null;
    const obj = findNearestTrainObject(trainSishnaLocal.x, trainSishnaLocal.z);
    feedbackCb(obj.message);
    return obj.label;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (k === 'e' && phase === 'traveling') {
      requestExitConfirmation();
    } else if (k === 'c' && phase === 'traveling') {
      const pv = getPrimaryVehicle();
      if (pv?.spec.kind === 'maglev_train') {
        setTrainViewMode(trainViewMode === 'interior' ? 'exterior' : 'interior');
      } else if (pv?.spec.supportsInteriorCam) {
        interiorCamActive = !interiorCamActive;
        feedbackCb(interiorCamActive ? '🎥 Interior Cockpit Camera' : '🎥 Third-Person Follow Camera');
      }
    } else if (k === 'v' && phase === 'traveling') {
      const pv = getPrimaryVehicle();
      if (pv?.spec.kind === 'maglev_train' && trainViewMode === 'exterior') {
        cycleTrainExteriorAngle();
      }
    } else if (k === 'f' && phase === 'traveling') {
      const pv = getPrimaryVehicle();
      if (pv?.spec.kind === 'maglev_train' && trainViewMode === 'interior') {
        toggleTrainSitStand();
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const resetJourneyState = () => {
    for (const a of convoyAssignments) {
      a.vehicle.speed = 0;
      a.vehicle.bankRoll = 0;
      a.vehicle.pitchTilt = 0;
      a.vehicle.root.rotation.z = 0;
      a.vehicle.root.rotation.x = 0;
      a.vehicle.status = 'Available';
      if (a.vehicle.trainInteriorCabin) a.vehicle.trainInteriorCabin.visible = false;
      if (a.vehicle.trainExteriorShell) a.vehicle.trainExteriorShell.visible = true;
    }
    phase = 'idle';
    activePlan = null;
    convoyAssignments = [];
    boardingStates = [];
    waitingCompanions = [];
    swimCompanions = [];
    leaderTrail.length = 0;
    scenicStopActive = false;
    interiorCamActive = false;
    trainViewMode = 'exterior';
    trainAutoBoardTimer = 0;
    currentCompanionOverrides = null;
    sishnaBoardingPos = null;
    exitCollisionGraceTimer = 0.85;
    uiCtrl.updateConvoyHud(
      {
        phase: 'idle',
        statusText: '',
        planSummary: '',
        primaryVehicleName: '',
        speedKmh: 0,
        companionIndicators: [],
        scenicStopActive: false,
      },
      hudCallbacks
    );
  };

  const clearCurrent = () => {
    uiCtrl.closeSelection(false);
    resetJourneyState();
    lastSavedPlan = null;
    for (const v of vehicles) {
      group.remove(v.root);
    }
    vehicles = [];
    currentWorldKey = null;
    uiCtrl.syncPersonalVehicleButton({
      visible: false,
      worldKey: null,
      vehicleCount: 0,
      activeVehicleName: null,
      onOpenManager: () => {},
    });
  };

  const setWorld = (worldKey: string | null, sampleY: (x: number, z: number) => number | null) => {
    if (worldKey === currentWorldKey) return;
    clearCurrent();
    currentWorldKey = worldKey;
    lastSampleY = sampleY;
    if (!worldKey) return;

    const specs = getVehiclesForWorld(worldKey);
    for (const spec of specs) {
      const ref: {
        wheels: THREE.Object3D[];
        cranks: THREE.Object3D[];
        rotors: THREE.Object3D[];
        props: THREE.Object3D[];
        doors: DoorRig[];
        horseRig: HorseAnimRig;
        dogTeamRig: DogTeamRig;
        turtleRig: TurtleAnimRig;
        centrifugeRing?: THREE.Object3D;
        scannerArm?: THREE.Object3D;
        emergencyRed?: THREE.Object3D;
        emergencyBlue?: THREE.Object3D;
        wakeMesh?: THREE.Mesh;
        trainExteriorShell?: THREE.Object3D;
        trainInteriorCabin?: THREE.Group;
      } = {
        wheels: [],
        cranks: [],
        rotors: [],
        props: [],
        doors: [],
        horseRig: { gaitPhase: 0 },
        dogTeamRig: { dogs: [] },
        turtleRig: { swimPhase: 0 },
      };
      const root = buildVehicleNode(spec, ref);
      let initX = spec.x;
      let initY = spec.domain === 'water' ? 0.12 : (sampleY(spec.x, spec.z) ?? 0);
      let initZ = spec.z;
      let initYaw = spec.rotY;
      if (spec.kind === 'maglev_train') {
        const s = sampleSkyTrainTrack(0);
        initX = s.pos.x;
        initY = s.pos.y;
        initZ = s.pos.z;
        initYaw = s.yaw;
      } else if (spec.kind === 'ski_lift') {
        const s = sampleSkiLiftCable(0);
        initX = s.pos.x;
        initY = s.pos.y;
        initZ = s.pos.z;
        initYaw = s.yaw;
      } else if (spec.domain === 'underwater') {
        initY = spec.kind === 'large_exploration_sub' ? -3.4 : -1.6;
      }
      root.position.set(initX, initY, initZ);
      root.rotation.y = initYaw;
      group.add(root);
      const runtimeObj: ActiveVehicleRuntime = {
        spec,
        root,
        wheels: ref.wheels,
        cranks: ref.cranks,
        rotors: ref.rotors,
        props: ref.props,
        doors: ref.doors,
        horseRig: ref.horseRig,
        dogTeamRig: ref.dogTeamRig,
        turtleRig: ref.turtleRig,
        centrifugeRing: ref.centrifugeRing,
        scannerArm: ref.scannerArm,
        emergencyRed: ref.emergencyRed,
        emergencyBlue: ref.emergencyBlue,
        wakeMesh: ref.wakeMesh,
        trainExteriorShell: ref.trainExteriorShell,
        trainInteriorCabin: ref.trainInteriorCabin,
        doorOpenAmount: 0,
        speed: 0,
        yaw: initYaw,
        pos: new THREE.Vector3(initX, initY, initZ),
        homePos: new THREE.Vector3(initX, initY, initZ),
        homeYaw: initYaw,
        bankRoll: 0,
        pitchTilt: 0,
        altitudeOffset: 0,
        targetAltitudeOffset: 0,
        transitT: 0,
        transitDir: 1,
        transitDestId:
          spec.kind === 'maglev_train'
            ? NEON_SKY_TRAIN_STATIONS[1].id
            : spec.kind === 'flying_space_taxi'
              ? GALAXY_TAXI_PADS[1].id
              : 'upper',
        transitAtPlatform: true,
        transitStopRequested: false,
        transitDwellTimer: 0,
        status: 'Available',
        returningToHome: false,
        stuckTimer: 0,
        stuckAnchorX: initX,
        stuckAnchorZ: initZ,
      };
      // Keep live reference synchronized once async GLB finishes loading
      Object.defineProperty(runtimeObj, 'trainExteriorShell', {
        get: () => ref.trainExteriorShell,
        set: (val) => {
          ref.trainExteriorShell = val;
        },
        enumerable: true,
      });
      vehicles.push(runtimeObj);
    }
  };

  const setActiveCompanions = (flags: ActiveCompanionFlags) => {
    activeCompanions = { ...flags };
    uiCtrl.syncActiveCompanions(activeCompanions);
    if (!flags.aswin && currentCompanionOverrides?.aswin) {
      currentCompanionOverrides.aswin = null;
    }
    if (!flags.sahishna && currentCompanionOverrides?.sahishna) {
      currentCompanionOverrides.sahishna = null;
    }
  };

  const callVehicleToPlayer = (vehicleId: string): boolean => {
    const v = vehicles.find((item) => item.spec.id === vehicleId);
    if (!v) return false;
    if (v.spec.domain === 'water') {
      // Water vehicles stay in water at nearest safe water launch point
      let wx = v.pos.x;
      let wz = v.pos.z;
      for (let r = 4; r <= 34; r += 3) {
        let found = false;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const cx = lastPlayerPos.x + Math.cos(ang) * r;
          const cz = lastPlayerPos.z + Math.sin(ang) * r;
          if (lastSampleY(cx, cz) === null) {
            wx = cx;
            wz = cz;
            found = true;
            break;
          }
        }
        if (found) break;
      }
      v.pos.set(wx, 0.12, wz);
      v.root.position.copy(v.pos);
      v.returningToHome = false;
      v.status = 'Assigned';
      feedbackCb(`🚤 Brought ${v.spec.name} to the nearest waterfront launch point!`);
      return true;
    }
    const tx = lastPlayerPos.x + 3.8;
    const tz = lastPlayerPos.z + 2.2;
    const ty = lastSampleY(tx, tz) ?? lastPlayerPos.y;
    v.pos.set(tx, ty, tz);
    v.root.position.copy(v.pos);
    v.returningToHome = false;
    v.status = 'Assigned';
    feedbackCb(`🚘 Called ${v.spec.name} right beside Sishna!`);
    return true;
  };

  const returnAllVehiclesToParking = () => {
    if (phase !== 'idle') {
      disembarkAndFinish(pendingDisembarkCb, false);
    }
    for (const v of vehicles) {
      v.pos.copy(v.homePos);
      v.yaw = v.homeYaw;
      v.speed = 0;
      v.root.position.copy(v.homePos);
      v.root.rotation.set(0, v.homeYaw, 0);
      v.status = 'Available';
      v.returningToHome = false;
    }
    feedbackCb('🅿️ All personal vehicles returned to their parking bays.');
  };

  const beginBoarding = (plan: TravelPlan) => {
    activePlan = structuredClone(plan);
    lastSavedPlan = structuredClone(plan);
    convoyAssignments = [];
    boardingStates = [];
    waitingCompanions = [...plan.waitingCompanions];
    scenicStopActive = false;
    leaderTrail.length = 0;

    for (const v of vehicles) {
      v.status = 'Available';
    }

    const convoyOffsets: Array<{ back: number; right: number }> = [
      { back: 0, right: 0 },
      { back: 6.4, right: 2.5 },
      { back: 11.4, right: -2.5 },
    ];

    for (let i = 0; i < plan.groups.length; i++) {
      const grp = plan.groups[i];
      const veh = vehicles.find((v) => v.spec.id === grp.vehicleId);
      if (!veh) continue;
      veh.status = 'Active';
      const off = convoyOffsets[i] ?? { back: 6.4 + i * 4.8, right: i % 2 === 0 ? -2.5 : 2.5 };
      const members = grp.members.map((m, mIdx) => {
        const slotIdx = typeof m.seatIndex === 'number' ? m.seatIndex : mIdx;
        boardingStates.push({
          memberId: m.memberId,
          vehicleId: veh.spec.id,
          seatSlotIndex: slotIdx,
          boarded: false,
          boardAnimTimer: 0,
        });
        return {
          memberId: m.memberId,
          role: m.role,
          seatSlotIndex: slotIdx,
        };
      });
      convoyAssignments.push({
        vehicleIndex: grp.vehicleIndex,
        vehicle: veh,
        members,
        followBack: off.back,
        followRight: off.right,
      });
    }

    // Seed leader route breadcrumb with initial leader position
    const lead = convoyAssignments[0]?.vehicle;
    if (lead) {
      leaderTrail.push({ x: lead.pos.x, y: lead.pos.y, z: lead.pos.z, yaw: lead.yaw });
    }

    // Special Neon City Sky Train Automatic Passenger Boarding
    if (lead?.spec.kind === 'maglev_train') {
      trainAutoBoardTimer = 0.75;
      trainViewMode = 'interior';
      interiorCamActive = true;
      // Assign Sishna to Car 1 Front Left Window, Aswin to Car 1 Front Right Window, Sahishna to Car 1 Mid Left Window (or standing spot)
      trainSishnaLocal.x = SKY_TRAIN_SEATS[0].localX;
      trainSishnaLocal.z = SKY_TRAIN_SEATS[0].localZ;
      trainSishnaLocal.yaw = SKY_TRAIN_SEATS[0].localRotY;
      trainSishnaLocal.seated = true;
      trainSishnaLocal.seatId = SKY_TRAIN_SEATS[0].id;
      trainSishnaLocal.carriage = SKY_TRAIN_SEATS[0].carriage;
      trainSishnaLocal.moveSpeed = 0;

      trainCompLocal.aswin = {
        seatId: SKY_TRAIN_SEATS[1].id,
        standingSpotId: null,
        x: SKY_TRAIN_SEATS[1].localX,
        z: SKY_TRAIN_SEATS[1].localZ,
        yaw: SKY_TRAIN_SEATS[1].localRotY,
      };
      trainCompLocal.sahishna = {
        seatId: SKY_TRAIN_SEATS[2].id,
        standingSpotId: null,
        x: SKY_TRAIN_SEATS[2].localX,
        z: SKY_TRAIN_SEATS[2].localZ,
        yaw: SKY_TRAIN_SEATS[2].localRotY,
      };
      syncSkyTrainCabinVisibility(lead);
      phase = 'boarding';
      feedbackCb('🚆 Automatic Sky Train boarding — welcoming Sishna & companions into Car 1…');
      return;
    }

    phase = 'boarding';
    feedbackCb(`🚶 Boarding sequence started (${convoyAssignments.length} vehicle${convoyAssignments.length > 1 ? 's' : ''}) — opening doors & walking to seats…`);
  };

  const disembarkAndFinish = (
    onDisembark?: (
      memberId: SingleCompanionId,
      pos: THREE.Vector3,
      rotY: number,
      regroupAround?: { pos: THREE.Vector3; rotY: number }
    ) => void,
    reopenPlanner = false
  ) => {
    const cb = onDisembark ?? pendingDisembarkCb;
    const primaryVeh = getPrimaryVehicle();

    // Stop ALL vehicles in the convoy immediately so no companion vehicle rolls away
    for (const assign of convoyAssignments) {
      assign.vehicle.speed = 0;
    }

    // WATER VEHICLE EXIT: ALWAYS use CURRENT boat position (never return to original starting dock!)
    if (primaryVeh && primaryVeh.spec.domain === 'water' && !reopenPlanner) {
      const nearbyShore = findNearestWalkableShore(primaryVeh.pos.x, primaryVeh.pos.z, lastSampleY, 2.2, 11.0);
      if (nearbyShore) {
        // Safe dock or beach right beside the boat's current position
        pendingPlayerDisembarkCb?.(nearbyShore, primaryVeh.yaw);
        let cIdx = 0;
        for (const assign of convoyAssignments) {
          for (const m of assign.members) {
            if (m.memberId === 'aswin' || m.memberId === 'sahishna') {
              const side = cIdx === 0 ? 1.35 : -1.35;
              const cx = nearbyShore.x + Math.cos(primaryVeh.yaw) * side;
              const cz = nearbyShore.z - Math.sin(primaryVeh.yaw) * side;
              const cy = lastSampleY(cx, cz) ?? nearbyShore.y;
              cb?.(m.memberId, new THREE.Vector3(cx, cy, cz), primaryVeh.yaw, {
                pos: nearbyShore.clone(),
                rotY: primaryVeh.yaw,
              });
              cIdx++;
            }
          }
        }
        resetJourneyState();
        feedbackCb('⚓ Disembarked safely onto nearby shore! All companions exited and regrouped beside you.');
        return;
      }

      // Offshore in swimmable water -> enter natural Swimming phase toward nearest reachable shore!
      const farShore = findNearestWalkableShore(primaryVeh.pos.x, primaryVeh.pos.z, lastSampleY, 11.5, 160.0);
      const companionsInWater: SingleCompanionId[] = [];
      for (const assign of convoyAssignments) {
        for (const m of assign.members) {
          if (m.memberId === 'aswin' || m.memberId === 'sahishna') {
            companionsInWater.push(m.memberId);
          }
        }
      }
      const exitSideX = primaryVeh.pos.x - Math.cos(primaryVeh.yaw) * 2.6;
      const exitSideZ = primaryVeh.pos.z + Math.sin(primaryVeh.yaw) * 2.6;
      resetJourneyState();
      swimPos.set(exitSideX, 0.05, exitSideZ);
      if (farShore) {
        swimShoreTarget.copy(farShore);
        swimYaw = Math.atan2(farShore.x - swimPos.x, farShore.z - swimPos.z);
      } else {
        swimShoreTarget.set(0, 1.15, 7.4);
        swimYaw = Math.atan2(-swimPos.x, 7.4 - swimPos.z);
      }
      swimCompanions = companionsInWater;
      phase = 'swimming';
      feedbackCb('🏊 Entered the water! Swimming toward nearest shore (WASD to steer · auto-swims to land).');
      return;
    }

    // UNIVERSAL SAFE EXIT CALCULATION FOR SISHNA AND EVERY COMPANION ACROSS ALL CONVOY VEHICLES
    const takenExitPositions: THREE.Vector3[] = [];
    let sishnaExitPos: THREE.Vector3 | null = null;
    const sishnaExitYaw = primaryVeh?.yaw ?? 0;

    if (primaryVeh) {
      sishnaExitPos = computeSafeExitPosition(primaryVeh, 0, lastSampleY, takenExitPositions, lastCollisionRoots);
      takenExitPositions.push(sishnaExitPos.clone());
      pendingPlayerDisembarkCb?.(sishnaExitPos, sishnaExitYaw);
    }

    // MANDATORY EXIT & REGROUP: Every companion in Sishna's vehicle AND every companion in separate vehicles exits!
    let companionExitCount = 0;
    for (const assign of convoyAssignments) {
      for (const m of assign.members) {
        if (m.memberId === 'aswin' || m.memberId === 'sahishna') {
          const exitPos = computeSafeExitPosition(
            assign.vehicle,
            m.seatSlotIndex + 1,
            lastSampleY,
            takenExitPositions,
            lastCollisionRoots
          );
          takenExitPositions.push(exitPos.clone());
          cb?.(
            m.memberId,
            exitPos,
            assign.vehicle.yaw,
            sishnaExitPos ? { pos: sishnaExitPos.clone(), rotY: sishnaExitYaw } : undefined
          );
          companionExitCount++;
        }
      }
    }

    const wasConvoy = convoyAssignments.length > 1;
    const wasTrain = primaryVeh?.spec.kind === 'maglev_train';
    resetJourneyState();
    if (reopenPlanner && primaryVeh) {
      openVehicleSelection(primaryVeh.spec.id, feedbackCb);
    } else if (wasTrain) {
      feedbackCb('🚆 Exited Sky Train safely onto the station platform — all companions exited and regrouped!');
    } else if (wasConvoy && companionExitCount > 0) {
      feedbackCb('🚪 Convoy parked safely — all companions exited their vehicles and are walking to regroup with you!');
    } else {
      feedbackCb('🚪 Safely parked and exited — companions regrouped and resumed following you.');
    }
  };

  const selectTransitStation = (stationId: string): boolean => {
    const pv = getPrimaryVehicle();
    if (!pv) return false;
    if (pv.spec.kind === 'maglev_train') {
      const st = NEON_SKY_TRAIN_STATIONS.find((s) => s.id === stationId);
      if (!st) return false;
      pv.transitDestId = st.id;
      pv.transitStopRequested = false;
      pv.transitAtPlatform = false;
      scenicStopActive = false;
      feedbackCb(`🚆 Sky Train departing for ${st.name}!`);
      return true;
    }
    if (pv.spec.kind === 'ski_lift') {
      const term = ICE_SKI_LIFT_TERMINALS.find((t) => t.id === stationId);
      if (!term) return false;
      pv.transitDestId = term.id;
      pv.transitDir = term.id === 'upper' ? 1 : -1;
      pv.transitStopRequested = false;
      pv.transitAtPlatform = false;
      scenicStopActive = false;
      feedbackCb(`🚡 Mountain Ski Lift heading to ${term.name}!`);
      return true;
    }
    if (pv.spec.kind === 'flying_space_taxi') {
      const pad = GALAXY_TAXI_PADS.find((p) => p.id === stationId);
      if (!pad) return false;
      pv.transitDestId = pad.id;
      pv.transitStopRequested = false;
      pv.transitAtPlatform = false;
      scenicStopActive = false;
      feedbackCb(`🛸 Autonomous Flying Space Taxi lifting off for ${pad.name}!`);
      return true;
    }
    return false;
  };

  const requestIntermediateStop = (): boolean => {
    const pv = getPrimaryVehicle();
    if (!pv) return false;
    if (pv.spec.kind === 'maglev_train') {
      if (pv.transitAtPlatform) {
        feedbackCb('🟢 Train is already stopped safely at the station platform — you may exit now.');
        return true;
      }
      pv.transitStopRequested = true;
      let bestSt = NEON_SKY_TRAIN_STATIONS[0];
      let bestDelta = 2;
      for (const st of NEON_SKY_TRAIN_STATIONS) {
        let d = st.t - pv.transitT;
        if (d <= 0.015) d += 1;
        if (d < bestDelta) {
          bestDelta = d;
          bestSt = st;
        }
      }
      pv.transitDestId = bestSt.id;
      feedbackCb(`🛑 Stop requested — Sky Train will pause safely at ${bestSt.name}!`);
      return true;
    }
    if (pv.spec.kind === 'ski_lift') {
      pv.transitStopRequested = true;
      feedbackCb('🛑 Ski Lift will safely disembark at the approaching terminal.');
      return true;
    }
    if (pv.spec.kind === 'flying_space_taxi') {
      pv.transitStopRequested = true;
      // Land at nearest Galaxy Taxi Pad
      let bestPad: (typeof GALAXY_TAXI_PADS)[number] = GALAXY_TAXI_PADS[0];
      let bestD = Infinity;
      for (const p of GALAXY_TAXI_PADS) {
        const d = Math.hypot(p.x - pv.pos.x, p.z - pv.pos.z);
        if (d < bestD) {
          bestD = d;
          bestPad = p;
        }
      }
      pv.transitDestId = bestPad.id;
      feedbackCb(`🛬 Flying Space Taxi diverting to land at ${bestPad.name}!`);
      return true;
    }
    return false;
  };

  const isSpaceFlightKind = (kind: WorldVehicleKind): boolean =>
    kind === 'space_pod_1p' ||
    kind === 'spacecraft_2p' ||
    kind === 'spacecraft_3p' ||
    kind === 'spacecraft' ||
    kind === 'interplanetary_shuttle' ||
    kind === 'large_exploration_craft';

  const hudCallbacks = {
    onDepartNow: () => {
      departNow();
    },
    onCancelBoarding: () => {
      disembarkAndFinish(pendingDisembarkCb, false);
    },
    onGroupPhoto: () => {
      const names = ['Sishna'];
      if (activeCompanions.aswin && !waitingCompanions.includes('aswin')) names.push('Aswin');
      if (activeCompanions.sahishna && !waitingCompanions.includes('sahishna')) names.push('Sahishna');
      feedbackCb(`📸 Group Photo captured with ${names.join(', ')}! ✨`);
    },
    onToggleScenicStop: () => {
      scenicStopActive = !scenicStopActive;
      if (scenicStopActive) {
        const lines = getWorldTravelChatter(currentWorldKey);
        feedbackCb(`🔭 Scenic Stop — ${lines[chatterIndex % lines.length]}`);
        chatterIndex += 1;
      } else {
        feedbackCb('🚗 Resuming journey!');
      }
    },
    onGroupChat: () => {
      const lines = getWorldTravelChatter(currentWorldKey);
      feedbackCb(`💬 ${lines[chatterIndex % lines.length]}`);
      chatterIndex += 1;
    },
    onReorganise: () => {
      disembarkAndFinish(pendingDisembarkCb, true);
    },
    onExitVehicle: () => {
      requestExitConfirmation();
    },
    onToggleInteriorCam: () => {
      const pv = getPrimaryVehicle();
      if (pv?.spec.kind === 'maglev_train') {
        setTrainViewMode(trainViewMode === 'interior' ? 'exterior' : 'interior');
        return;
      }
      interiorCamActive = !interiorCamActive;
      feedbackCb(interiorCamActive ? '🎥 Interior Cockpit View' : '🎥 Third-Person Vehicle View');
    },
    onSetTrainViewMode: (mode: 'interior' | 'exterior') => {
      setTrainViewMode(mode);
    },
    onCycleTrainExteriorAngle: () => {
      cycleTrainExteriorAngle();
    },
    onTrainToggleSitStand: () => {
      toggleTrainSitStand();
    },
    onTrainInteractObject: () => {
      interactTrainObject();
    },
    onVerticalNudge: (dir: 1 | -1) => {
      const pv = getPrimaryVehicle();
      if (!pv) return;
      if (pv.spec.kind === 'flying_taxi' || isSpaceFlightKind(pv.spec.kind)) {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + dir * 5.0, 0, 42);
      } else if (pv.spec.kind === 'alien_hover') {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + dir * 1.2, 0.45, 5.5);
      } else if (pv.spec.domain === 'underwater') {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + dir * 3.0, -21, -0.8);
      }
    },
    onSelectTransitStation: (stationId: string) => {
      selectTransitStation(stationId);
    },
    onRequestIntermediateStop: () => {
      requestIntermediateStop();
    },
  };

  const openVehicleSelection = (vehicleId?: string, onFeedback?: (msg: string) => void): boolean => {
    if (!currentWorldKey || vehicles.length === 0) return false;
    if (onFeedback) feedbackCb = onFeedback;
    const targetId = vehicleId ?? getPrimaryVehicle()?.spec.id ?? vehicles[0].spec.id;
    const summaries = vehicles.map((v) => toSummary(v));
    uiCtrl.openSelection(
      currentWorldKey,
      summaries,
      targetId,
      activeCompanions,
      {
        onConfirmJourney: (plan) => {
          beginBoarding(plan);
        },
        onCallVehicle: (vid) => {
          callVehicleToPlayer(vid);
        },
        onReturnVehicles: () => {
          returnAllVehiclesToParking();
        },
        onCancel: () => {
          feedbackCb('Closed Personal Vehicle Manager.');
        },
        onFeedback: (msg) => feedbackCb(msg),
      },
      lastSavedPlan,
      phase !== 'idle'
    );
    return true;
  };

  const departNow = (): boolean => {
    if (phase !== 'ready_to_depart') return false;
    phase = 'traveling';
    scenicStopActive = false;
    const pv = getPrimaryVehicle();
    if (pv?.spec.kind === 'maglev_train') {
      pv.transitAtPlatform = false;
      const dest = NEON_SKY_TRAIN_STATIONS.find((s) => s.id === pv.transitDestId) ?? NEON_SKY_TRAIN_STATIONS[1];
      feedbackCb(`🚆 Sky Train departing autonomously for ${dest.name}! Select any station or Stop at Next Station.`);
    } else if (pv?.spec.kind === 'ski_lift') {
      pv.transitAtPlatform = false;
      pv.transitDir = pv.transitT > 0.5 ? -1 : 1;
      pv.transitDestId = pv.transitDir === 1 ? 'upper' : 'lower';
      feedbackCb(`🚡 Mountain Ski Lift departing for ${pv.transitDir === 1 ? 'Upper Summit Terminal' : 'Lower Valley Terminal'}!`);
    } else if (pv?.spec.kind === 'flying_space_taxi') {
      pv.transitAtPlatform = false;
      const dest = GALAXY_TAXI_PADS.find((p) => p.id === pv.transitDestId) ?? GALAXY_TAXI_PADS[1];
      feedbackCb(`🛸 Autonomous Flying Space Taxi lifting off for ${dest.name}! Choose any landing pad in HUD.`);
    } else if (pv?.spec.kind === 'flying_taxi') {
      pv.targetAltitudeOffset = Math.max(pv.targetAltitudeOffset, 7.5);
      feedbackCb(`🛸 Flying Taxi taking off! WASD fly · Space/R climb · Shift/F descend · E land & exit`);
    } else if (pv && isSpaceFlightKind(pv.spec.kind)) {
      pv.targetAltitudeOffset = Math.max(pv.targetAltitudeOffset, 6.5);
      feedbackCb(`🚀 ${pv.spec.name} launch thrusters engaged! WASD fly · Space/R climb · Shift/F descend · E land & exit`);
    } else if (pv?.spec.kind === 'alien_hover') {
      pv.targetAltitudeOffset = Math.max(pv.targetAltitudeOffset, 0.75);
      feedbackCb(`⚡ Alien Hover Vehicle levitation active! WASD glide · Space/R hover height · E exit`);
    } else if (pv?.spec.kind === 'sea_turtle') {
      feedbackCb(`🐢 Gliding through the ocean on the Giant Sea Turtle! WASD swim · Space/R rise · Shift/F dive · E dismount`);
    } else if (pv?.spec.domain === 'underwater') {
      feedbackCb(`🤿 Piloting ${pv.spec.name}! WASD steer · Space/R ascend · Shift/F dive · E exit`);
    } else {
      feedbackCb(`🚀 Departing in ${pv?.spec.name ?? 'vehicle'}! WASD / Arrows to drive · C camera · E exit`);
    }
    return true;
  };

  const forceExit = () => {
    uiCtrl.closeSelection(false);
    resetJourneyState();
  };

  const requestExitConfirmation = (): boolean => {
    const pv = getPrimaryVehicle();
    if (!pv || phase === 'idle') return false;
    // Safety rule: Autonomous transit vehicles ONLY allow exit at safe station/landing platforms!
    if (
      (pv.spec.kind === 'maglev_train' || pv.spec.kind === 'ski_lift' || pv.spec.kind === 'flying_space_taxi') &&
      !pv.transitAtPlatform &&
      phase === 'traveling'
    ) {
      requestIntermediateStop();
      return true;
    }
    universalInteraction.open({
      id: `vehicle_exit_${pv.spec.id}`,
      title: pv.spec.name,
      subtitle:
        convoyAssignments.length > 1
          ? `Confirm to stop all ${convoyAssignments.length} convoy vehicles and disembark`
          : (pv.spec.kind === 'flying_taxi' || isSpaceFlightKind(pv.spec.kind)) && pv.altitudeOffset > 1.0
            ? `${pv.spec.name} will safely land before opening hatches`
            : 'Confirm to park and exit this vehicle',
      categoryIcon: '🚘',
      options: [
        {
          id: 'exit_vehicle',
          label: pv.spec.verb === 'Mount' ? 'Dismount' : 'Exit Vehicle',
          icon: '🚪',
          primary: true,
          onConfirm: () => {
            if (pv.spec.kind === 'flying_taxi' || isSpaceFlightKind(pv.spec.kind) || pv.spec.kind === 'alien_hover') {
              pv.altitudeOffset = 0;
              pv.targetAltitudeOffset = 0;
              const gy = lastSampleY(pv.pos.x, pv.pos.z);
              if (gy !== null) pv.pos.y = gy;
            }
            disembarkAndFinish(pendingDisembarkCb, false);
          },
        },
        {
          id: 'reorganise_vehicle',
          label: 'Personal Vehicle Manager',
          icon: '🚘',
          onConfirm: () => {
            disembarkAndFinish(pendingDisembarkCb, true);
          },
        },
      ],
    });
    return true;
  };

  const getPassengerSeats = (): CompanionVehicleSeat[] | null => {
    const pv = getPrimaryVehicle();
    if (!pv || phase !== 'traveling' || pv.spec.seats < 2) return null;
    const seats: CompanionVehicleSeat[] = [];
    const s1 = computeSeatTransform(pv, 1, 0);
    seats.push({ position: s1.pos, rotationY: s1.rotY });
    if (pv.spec.seats >= 3) {
      const s2 = computeSeatTransform(pv, 2, 0);
      seats.push({ position: s2.pos, rotationY: s2.rotY });
    }
    return seats;
  };

  const animateDoors = (v: ActiveVehicleRuntime, targetOpen: number, dt: number) => {
    v.doorOpenAmount = THREE.MathUtils.lerp(v.doorOpenAmount, targetOpen, Math.min(1, dt * 6.5));
    for (const d of v.doors) {
      if (d.isGullwing) {
        d.node.rotation.z = d.baseRotZ + d.side * v.doorOpenAmount * 1.15;
      } else if (d.isSlide) {
        d.node.position.z = d.basePosZ + v.doorOpenAmount * 0.95;
      } else if (d.isTailgate) {
        d.node.rotation.x = d.baseRotX + v.doorOpenAmount * 0.55;
      } else {
        d.node.rotation.y = d.baseRotY + d.side * v.doorOpenAmount * 0.92;
      }
    }
  };

  const animateQuadrupedRig = (hr: HorseAnimRig, speed: number, dt: number, elapsed: number, isDog = false) => {
    if (!hr.legFL && !hr.head && !hr.tail) return;
    const spd = Math.abs(speed);
    const speedNorm = THREE.MathUtils.clamp(spd / (isDog ? 8.5 : 9.5), 0, 1);

    if (spd > 0.15) {
      const freq = (isDog ? 5.2 : 3.8) + speedNorm * (isDog ? 8.5 : 7.7);
      hr.gaitPhase += freq * dt;
      const p = hr.gaitPhase;
      const amp = (isDog ? 0.30 : 0.24) + speedNorm * 0.36;
      const isGallop = speedNorm > 0.58;
      if (hr.legFL) hr.legFL.rotation.x = Math.sin(p) * amp;
      if (hr.legFR) hr.legFR.rotation.x = Math.sin(p + (isGallop ? 0.55 : Math.PI)) * amp;
      if (hr.legBL) hr.legBL.rotation.x = Math.sin(p + Math.PI) * amp;
      if (hr.legBR) hr.legBR.rotation.x = Math.sin(p + (isGallop ? Math.PI + 0.55 : 0)) * amp;
      if (hr.head) {
        hr.head.rotation.x = Math.sin(p * (isGallop ? 1 : 2)) * (0.04 + speedNorm * 0.08);
      }
      if (hr.tail) {
        hr.tail.rotation.x = 0.18 + speedNorm * 0.28 + Math.sin(p * 1.5) * 0.10;
        hr.tail.rotation.z = Math.sin(elapsed * (isDog ? 6.5 : 3.5)) * (isDog ? 0.24 : 0.12);
      }
    } else {
      const damp = Math.min(1, dt * 8);
      if (hr.legFL) hr.legFL.rotation.x = THREE.MathUtils.lerp(hr.legFL.rotation.x, 0, damp);
      if (hr.legFR) hr.legFR.rotation.x = THREE.MathUtils.lerp(hr.legFR.rotation.x, 0, damp);
      if (hr.legBL) hr.legBL.rotation.x = THREE.MathUtils.lerp(hr.legBL.rotation.x, 0, damp);
      if (hr.legBR) hr.legBR.rotation.x = THREE.MathUtils.lerp(hr.legBR.rotation.x, 0, damp);
      if (hr.head) hr.head.rotation.x = Math.sin(elapsed * 1.4) * 0.05;
      if (hr.tail) {
        hr.tail.rotation.x = 0.06;
        hr.tail.rotation.z = Math.sin(elapsed * (isDog ? 4.2 : 1.8)) * (isDog ? 0.28 : 0.16);
      }
    }
  };

  const animateTurtleRig = (v: ActiveVehicleRuntime, dt: number, elapsed: number) => {
    const tr = v.turtleRig;
    if (!tr.flipperFL && !tr.flipperFR && !tr.head) return;
    const speedNorm = THREE.MathUtils.clamp(Math.abs(v.speed) / Math.max(1, v.spec.maxSpeed), 0, 1);
    const freq = 1.65 + speedNorm * 2.55;
    tr.swimPhase += freq * dt;
    const p = tr.swimPhase;
    // Graceful figure-8 aquatic swimming stroke (vertical flap + forward/back sweep)
    const flapAmp = 0.22 + speedNorm * 0.34;
    const sweepAmp = 0.18 + speedNorm * 0.32;
    if (tr.flipperFL) {
      tr.flipperFL.rotation.z = Math.sin(p) * flapAmp;
      tr.flipperFL.rotation.y = Math.cos(p) * sweepAmp;
      tr.flipperFL.rotation.x = Math.sin(p + 0.5) * 0.16;
    }
    if (tr.flipperFR) {
      tr.flipperFR.rotation.z = -Math.sin(p) * flapAmp;
      tr.flipperFR.rotation.y = -Math.cos(p) * sweepAmp;
      tr.flipperFR.rotation.x = Math.sin(p + 0.5) * 0.16;
    }
    if (tr.flipperBL) {
      tr.flipperBL.rotation.z = Math.sin(p + Math.PI * 0.6) * (flapAmp * 0.45);
      tr.flipperBL.rotation.y = Math.cos(p + Math.PI * 0.6) * (sweepAmp * 0.35);
    }
    if (tr.flipperBR) {
      tr.flipperBR.rotation.z = -Math.sin(p + Math.PI * 0.6) * (flapAmp * 0.45);
      tr.flipperBR.rotation.y = -Math.cos(p + Math.PI * 0.6) * (sweepAmp * 0.35);
    }
    if (tr.head) {
      tr.head.rotation.x = Math.sin(elapsed * 1.3) * 0.06;
      tr.head.rotation.y = Math.sin(elapsed * 0.8) * 0.08 - v.bankRoll * 0.6;
    }
  };

  const animateHorseRig = (v: ActiveVehicleRuntime, dt: number, elapsed: number) => {
    animateQuadrupedRig(v.horseRig, v.speed, dt, elapsed, false);
    for (const dog of v.dogTeamRig.dogs) {
      animateQuadrupedRig(dog, v.speed, dt, elapsed, true);
    }
    animateTurtleRig(v, dt, elapsed);
  };

  const getSmartCameraModeForVehicle = (v: ActiveVehicleRuntime): SmartCameraMode => {
    if (v.spec.kind === 'maglev_train' || v.spec.kind === 'ski_lift') return 'TrainFollow';
    if (v.spec.kind === 'horse' || v.spec.kind === 'horse_carriage' || v.spec.kind === 'dog_sled' || v.spec.kind === 'sea_turtle') {
      return 'AnimalRideFollow';
    }
    if (v.spec.domain === 'underwater') return 'SubmarineFollow';
    if (v.spec.domain === 'space' && v.spec.kind !== 'space_rover') return 'SpacecraftFollow';
    return 'VehicleFollow';
  };

  const getChaseCameraParams = (v: ActiveVehicleRuntime): { dist: number; height: number; lookAhead: number } => {
    switch (v.spec.kind) {
      case 'large_exploration_craft':
        return { dist: 22.5, height: 8.2, lookAhead: 8.5 };
      case 'interplanetary_shuttle':
        return { dist: 16.2, height: 5.6, lookAhead: 6.5 };
      case 'large_exploration_sub':
        return { dist: 14.2, height: 4.8, lookAhead: 6.0 };
      case 'maglev_train':
        return { dist: 16.5, height: 5.4, lookAhead: 6.5 };
      case 'luxury_yacht':
        return { dist: 14.8, height: 5.8, lookAhead: 5.5 };
      case 'flying_space_taxi':
        return { dist: 9.8, height: 3.8, lookAhead: 5.2 };
      case 'campus_shuttle':
        return { dist: 9.8, height: 3.9, lookAhead: 4.5 };
      case 'flying_taxi':
        return { dist: 9.2, height: 3.6, lookAhead: 5.0 };
      case 'spacecraft_3p':
      case 'spacecraft':
        return { dist: 8.8, height: 3.4, lookAhead: 5.0 };
      case 'glass_sub_3p':
        return { dist: 8.6, height: 3.1, lookAhead: 4.8 };
      case 'spacecraft_2p':
        return { dist: 8.2, height: 3.2, lookAhead: 4.8 };
      case 'snow_crawler':
      case 'snow_rescue':
        return { dist: 8.8, height: 3.5, lookAhead: 4.5 };
      case 'space_rover':
        return { dist: 7.8, height: 3.2, lookAhead: 4.4 };
      case 'alien_hover':
        return { dist: 7.4, height: 2.9, lookAhead: 4.6 };
      case 'horse_carriage':
      case 'dog_sled':
        return { dist: 8.4, height: 3.2, lookAhead: 4.4 };
      case 'ski_lift':
        return { dist: 8.2, height: 2.8, lookAhead: 4.0 };
      case 'speedboat':
        return { dist: 8.4, height: 3.2, lookAhead: 4.8 };
      case 'mini_sub':
      case 'mini_sub_2p':
        return { dist: 7.4, height: 2.6, lookAhead: 4.4 };
      case 'sea_turtle':
        return { dist: 6.8, height: 2.6, lookAhead: 4.2 };
      case 'space_pod_1p':
        return { dist: 6.4, height: 2.6, lookAhead: 4.2 };
      case 'utility_van':
      case 'suv':
      case 'neon_family_car':
      case 'enclosed_snowmobile':
        return { dist: 7.6, height: 3.0, lookAhead: 4.5 };
      case 'hoverboard':
      case 'double_hoverboard':
        return { dist: 5.2, height: 2.25, lookAhead: 3.8 };
      case 'bicycle':
      case 'tandem_bicycle':
      case 'scooter':
      case 'motorcycle':
      case 'commuter_motorcycle':
      case 'sport_motorcycle':
      case 'jetski':
      case 'horse':
      case 'snowmobile':
      case 'snowmobile_2p':
      case 'underwater_scooter':
      case 'double_underwater_scooter':
        return { dist: 5.6, height: 2.35, lookAhead: 3.8 };
      default:
        return { dist: 6.8, height: 2.75, lookAhead: 4.2 };
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    setPlayerTransform: (pos: THREE.Vector3, rotY: number, anim?: VehiclePlayerAnim, moveSpeed?: number) => void,
    sampleY: (x: number, z: number) => number | null,
    camera: THREE.PerspectiveCamera,
    companionPositions?: {
      aswin: { x: number; y: number; z: number; rotY: number } | null;
      sahishna: { x: number; y: number; z: number; rotY: number } | null;
    },
    onDisembark?: (
      memberId: SingleCompanionId,
      pos: THREE.Vector3,
      rotY: number,
      regroupAround?: { pos: THREE.Vector3; rotY: number }
    ) => void,
    onPlayerDisembark?: (pos: THREE.Vector3, rotY: number) => void,
    smartCamera?: SmartThirdPersonCamera,
    collisionRoots?: THREE.Object3D[]
  ): boolean => {
    const clampedDt = Math.min(dt, 0.05);
    if (exitCollisionGraceTimer > 0) {
      exitCollisionGraceTimer = Math.max(0, exitCollisionGraceTimer - clampedDt);
    }
    lastPlayerPos.copy(playerPos);
    lastSampleY = sampleY;
    lastCollisionRoots = collisionRoots;
    if (onDisembark) pendingDisembarkCb = onDisembark;
    if (onPlayerDisembark) pendingPlayerDisembarkCb = onPlayerDisembark;

    // Sync permanent Extreme-Left COMPANION PHONE & PERSONAL VEHICLE buttons in all supported worlds
    uiCtrl.syncPersonalVehicleButton({
      visible: currentWorldKey !== null && vehicles.length > 0 && phase === 'idle',
      worldKey: currentWorldKey,
      vehicleCount: vehicles.length,
      activeVehicleName: getPrimaryVehicle()?.spec.name ?? null,
      onOpenManager: () => {
        openVehicleSelection(undefined, feedbackCb);
      },
      companionPhoneVisible: currentWorldKey !== null && phase === 'idle',
      companionBadgeLabel: companionPhoneBadge,
      onOpenCompanionPhone: companionPhoneHook ?? undefined,
    });

    const activeSet = new Set(convoyAssignments.map((c) => c.vehicle));
    for (const v of vehicles) {
      const targetDoorOpen =
        (phase === 'boarding' && activeSet.has(v)) ||
        ((v.spec.kind === 'maglev_train' || v.spec.kind === 'ski_lift' || v.spec.kind === 'flying_space_taxi') &&
          v.transitAtPlatform &&
          activeSet.has(v))
          ? 1
          : 0;
      animateDoors(v, targetDoorOpen, clampedDt);
      animateHorseRig(v, clampedDt, elapsed);
      // Spin eVTOL quad-rotors & Alien Hover levitation modules
      if (v.rotors.length > 0) {
        const rotorSpin = activeSet.has(v) && (phase === 'traveling' || v.altitudeOffset > 0.2) ? 24.0 : 4.2;
        for (const r of v.rotors) {
          r.rotation.y += rotorSpin * clampedDt;
        }
      }
      // Spin underwater propellers & spacecraft thruster turbines
      if (v.props.length > 0) {
        const propSpin = 4.5 + Math.abs(v.speed) * 2.4;
        for (const p of v.props) {
          p.rotation.z += propSpin * clampedDt;
        }
      }
      // Rotate central gravity centrifuge ring on Large Exploration Spacecraft
      if (v.centrifugeRing) {
        v.centrifugeRing.rotation.z += (activeSet.has(v) && phase === 'traveling' ? 0.65 : 0.28) * clampedDt;
      }
      // Gentle scanning sweep on Large Exploration Submarine & Space Rover robotic arms
      if (v.scannerArm) {
        v.scannerArm.rotation.y = Math.sin(elapsed * 0.9 + v.spec.x) * 0.22;
      }
      // Flashing red/blue emergency roof lightbar on Snow Rescue Vehicle
      if (v.emergencyRed && v.emergencyBlue) {
        const flash = Math.sin(elapsed * 9.0) > 0;
        const activeFlash = activeSet.has(v) && phase === 'traveling';
        v.emergencyRed.scale.setScalar(activeFlash && flash ? 1.12 : 0.96);
        v.emergencyBlue.scale.setScalar(activeFlash && !flash ? 1.12 : 0.96);
      }
      if (v.wakeMesh) {
        const mat = v.wakeMesh.material as THREE.ShaderMaterial;
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uIntensity.value = THREE.MathUtils.clamp(Math.abs(v.speed) / 6.0, 0, 1);
      }
      if (
        !activeSet.has(v) &&
        (v.spec.domain === 'water' ||
          v.spec.domain === 'underwater' ||
          v.spec.kind.includes('hover') ||
          v.spec.kind === 'alien_hover')
      ) {
        const hoverBase =
          v.spec.kind === 'alien_hover'
            ? 0.48
            : v.spec.kind === 'hoverboard' || v.spec.kind === 'double_hoverboard'
              ? 0.24
              : 0;
        v.root.position.y = v.pos.y + hoverBase + Math.sin(elapsed * 2.4 + v.spec.x) * 0.06;
      }
    }

    // PHASE 4: OFFSHORE SWIMMING TO NEAREST SHORE (Sishna-priority camera + companion swimming + regroup on land)
    if (phase === 'swimming') {
      let inFwd = 0;
      let inTurn = 0;
      if (keys.has('w') || keys.has('arrowup')) inFwd += 1;
      if (keys.has('s') || keys.has('arrowdown')) inFwd -= 0.5;
      if (keys.has('a') || keys.has('arrowleft')) inTurn += 1;
      if (keys.has('d') || keys.has('arrowright')) inTurn -= 1;

      const hasManualInput = Math.abs(inFwd) > 0.05 || Math.abs(inTurn) > 0.05;
      const swimSpeed = hasManualInput ? Math.max(0.8, inFwd * 4.2) : 3.6;

      if (hasManualInput) {
        swimYaw += inTurn * 2.1 * clampedDt;
      } else {
        // Automatically steer smoothly toward nearest reachable shore
        const targetYaw = Math.atan2(swimShoreTarget.x - swimPos.x, swimShoreTarget.z - swimPos.z);
        let diff = targetYaw - swimYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        swimYaw += diff * Math.min(1, clampedDt * 4.5);
      }

      const nx = swimPos.x + Math.sin(swimYaw) * swimSpeed * clampedDt;
      const nz = swimPos.z + Math.cos(swimYaw) * swimSpeed * clampedDt;
      const landY = sampleY(nx, nz);

      if (landY !== null && landY < 3.5) {
        // Reached shore! Climb out onto land and regroup companions beside Sishna
        const landingPos = new THREE.Vector3(nx, landY, nz);
        setPlayerTransform(landingPos, swimYaw, 'idle', 0);
        pendingPlayerDisembarkCb?.(landingPos, swimYaw);
        const rightX = Math.cos(swimYaw);
        const rightZ = -Math.sin(swimYaw);
        swimCompanions.forEach((cid, idx) => {
          const side = idx === 0 ? 1.25 : -1.25;
          const cx = landingPos.x + rightX * side;
          const cz = landingPos.z + rightZ * side;
          const cy = sampleY(cx, cz) ?? landY;
          pendingDisembarkCb?.(cid, new THREE.Vector3(cx, cy, cz), swimYaw);
        });
        resetJourneyState();
        feedbackCb('🏖️ Reached shore! Companions regrouped safely beside you.');
        return true;
      }

      swimPos.set(nx, 0.06 + Math.sin(elapsed * 2.8) * 0.04, nz);
      setPlayerTransform(swimPos.clone(), swimYaw, 'swim', swimSpeed);

      // Companions swim naturally behind/beside Sishna
      const overrides: CompanionTransportOverrides = {};
      const rightX = Math.cos(swimYaw);
      const rightZ = -Math.sin(swimYaw);
      const fwdX = Math.sin(swimYaw);
      const fwdZ = Math.cos(swimYaw);
      swimCompanions.forEach((cid, idx) => {
        const side = idx === 0 ? 1.35 : -1.35;
        overrides[cid] = {
          mode: 'swimming',
          position: new THREE.Vector3(
            swimPos.x - fwdX * 1.85 + rightX * side,
            swimPos.y - 0.12,
            swimPos.z - fwdZ * 1.85 + rightZ * side
          ),
          rotationY: swimYaw,
          expression: 'smile',
        };
      });
      currentCompanionOverrides = overrides;

      // Sishna-Priority Camera smoothly following Sishna while swimming!
      const swimDesiredCam = new THREE.Vector3(
        swimPos.x - fwdX * 5.2,
        swimPos.y + 2.45,
        swimPos.z - fwdZ * 5.2
      );
      const swimLook = new THREE.Vector3(swimPos.x + fwdX * 2.4, swimPos.y + 0.85, swimPos.z + fwdZ * 2.4);
      if (smartCamera) {
        smartCamera.applyVehicleCamera(camera, clampedDt, {
          mode: 'SwimmingFollow',
          pivotPos: new THREE.Vector3(swimPos.x, swimPos.y + 0.85, swimPos.z),
          desiredCamPos: swimDesiredCam,
          desiredLookAt: swimLook,
          collisionRoots,
          sampleFloorY: sampleY,
        });
      } else {
        camera.position.lerp(swimDesiredCam, Math.min(1, clampedDt * 6.5));
        camera.lookAt(swimLook);
      }

      uiCtrl.updateConvoyHud(
        {
          phase: 'swimming',
          statusText: '🏊 Swimming to nearest shore… WASD to steer or let Sishna auto-swim to land.',
          planSummary: '',
          primaryVehicleName: 'Swimming to Shore',
          speedKmh: swimSpeed * 3.6,
          companionIndicators: [],
          scenicStopActive: false,
        },
        hudCallbacks
      );
      return true;
    }

    if (phase === 'idle' || convoyAssignments.length === 0) {
      currentCompanionOverrides = null;
      return false;
    }

    const overrides: CompanionTransportOverrides = {};
    for (const waitId of waitingCompanions) {
      const curPos = companionPositions?.[waitId];
      overrides[waitId] = {
        mode: 'waiting_departure',
        position: new THREE.Vector3(curPos?.x ?? 0, curPos?.y ?? 0, curPos?.z ?? 0),
        rotationY: curPos?.rotY ?? 0,
      };
    }

    // PHASE 1: BOARDING SEQUENCE (Sishna-priority camera tracks Sishna walking to her vehicle!)
    if (phase === 'boarding') {
      const leadVeh = getPrimaryVehicle();
      if (leadVeh && leadVeh.spec.kind === 'maglev_train') {
        // Automatic Public Sky Train Passenger Boarding (smooth brief transition directly into valid cabin seats!)
        syncSkyTrainCabinVisibility(leadVeh);
        trainAutoBoardTimer = Math.max(0, trainAutoBoardTimer - clampedDt);
        const fwdX = Math.sin(leadVeh.yaw);
        const fwdZ = Math.cos(leadVeh.yaw);
        const rightX = Math.cos(leadVeh.yaw);
        const rightZ = -Math.sin(leadVeh.yaw);
        const toTrainWorld = (lx: number, ly: number, lz: number) =>
          new THREE.Vector3(
            leadVeh.pos.x + rightX * lx + fwdX * lz,
            leadVeh.pos.y + ly,
            leadVeh.pos.z + rightZ * lx + fwdZ * lz
          );

        const sWorld = toTrainWorld(trainSishnaLocal.x, TRAIN_FLOOR_Y + 0.34, trainSishnaLocal.z);
        setPlayerTransform(sWorld, leadVeh.yaw + trainSishnaLocal.yaw, 'sit_chair', 0);

        for (const assign of convoyAssignments) {
          for (const m of assign.members) {
            if (m.memberId === 'aswin' || m.memberId === 'sahishna') {
              const cp = trainCompLocal[m.memberId];
              overrides[m.memberId] = {
                mode: 'seated',
                position: toTrainWorld(cp.x, TRAIN_FLOOR_Y + 0.34, cp.z),
                rotationY: leadVeh.yaw + cp.yaw,
                anim: 'sit_chair',
                expression: 'happy',
              };
            }
          }
        }
        currentCompanionOverrides = overrides;

        // Smooth interior boarding camera behind Sishna inside Car 1
        const camWorld = toTrainWorld(0, TRAIN_FLOOR_Y + 1.65, trainSishnaLocal.z - 2.35);
        const lookWorld = toTrainWorld(trainSishnaLocal.x * 0.4, TRAIN_FLOOR_Y + 1.15, trainSishnaLocal.z + 1.6);
        if (smartCamera) {
          smartCamera.applyVehicleCamera(camera, clampedDt, {
            mode: 'TrainInteriorFollow',
            pivotPos: sWorld,
            desiredCamPos: camWorld,
            desiredLookAt: lookWorld,
            isInterior: true,
          });
        } else {
          camera.position.lerp(camWorld, Math.min(1, clampedDt * 8));
          camera.lookAt(lookWorld);
        }

        if (trainAutoBoardTimer <= 0) {
          for (const b of boardingStates) b.boarded = true;
          phase = 'ready_to_depart';
          departNow();
        } else {
          const summary = activePlan ? formatPlanSummary(activePlan, vehicles.map((v) => toSummary(v))) : '';
          uiCtrl.updateConvoyHud(
            {
              phase: 'boarding',
              statusText: '🚆 Automatic Boarding — Stepping aboard Neon City Sky Train…',
              planSummary: summary,
              primaryVehicleName: leadVeh.spec.name,
              speedKmh: 0,
              companionIndicators: [],
              scenicStopActive: false,
            },
            hudCallbacks
          );
        }
        return true;
      }

      let allBoarded = true;
      const walkingNames: string[] = [];
      let sishnaWalkYaw = 0;

      for (const b of boardingStates) {
        const veh = vehicles.find((v) => v.spec.id === b.vehicleId);
        if (!veh) continue;
        const boardPt = computeBoardingPoint(veh, b.seatSlotIndex);
        const seatTf = computeSeatTransform(veh, b.seatSlotIndex, 0);
        const seatAnim = getAnimationForSeat(veh.spec.kind, b.seatSlotIndex);

        if (b.memberId === 'sishna') {
          if (!sishnaBoardingPos) sishnaBoardingPos = playerPos.clone();
          if (!b.boarded) {
            const dx = boardPt.x - sishnaBoardingPos.x;
            const dz = boardPt.z - sishnaBoardingPos.z;
            const dist = Math.hypot(dx, dz);
            sishnaWalkYaw = Math.atan2(dx, dz);
            if (dist > 0.85) {
              const step = Math.min(dist, 5.4 * clampedDt);
              sishnaBoardingPos.x += (dx / dist) * step;
              sishnaBoardingPos.z += (dz / dist) * step;
              const groundY = sampleY(sishnaBoardingPos.x, sishnaBoardingPos.z);
              sishnaBoardingPos.y = groundY !== null ? groundY : THREE.MathUtils.lerp(sishnaBoardingPos.y, boardPt.y, clampedDt * 6);
              setPlayerTransform(sishnaBoardingPos.clone(), sishnaWalkYaw, 'walk', 3.4);
              allBoarded = false;
              walkingNames.push('Sishna');
            } else {
              b.boardAnimTimer += clampedDt;
              sishnaBoardingPos.copy(seatTf.pos);
              sishnaWalkYaw = seatTf.rotY;
              setPlayerTransform(seatTf.pos, seatTf.rotY, seatAnim, 0);
              if (b.boardAnimTimer >= 0.35) {
                b.boarded = true;
              } else {
                allBoarded = false;
                walkingNames.push('Sishna');
              }
            }
          } else {
            sishnaBoardingPos.copy(seatTf.pos);
            sishnaWalkYaw = seatTf.rotY;
            setPlayerTransform(seatTf.pos, seatTf.rotY, seatAnim, 0);
          }
        } else {
          const compPos = companionPositions?.[b.memberId];
          if (!b.boarded && compPos) {
            const dist = Math.hypot(boardPt.x - compPos.x, boardPt.z - compPos.z);
            if (dist > 1.05) {
              overrides[b.memberId] = {
                mode: 'walking_to_vehicle',
                position: boardPt,
                rotationY: Math.atan2(boardPt.x - compPos.x, boardPt.z - compPos.z),
              };
              allBoarded = false;
              walkingNames.push(MEMBER_METADATA[b.memberId].name);
            } else {
              b.boardAnimTimer += clampedDt;
              overrides[b.memberId] = {
                mode: 'seated',
                position: seatTf.pos,
                rotationY: seatTf.rotY,
                anim: veh.spec.kind === 'double_hoverboard' ? 'idle' : 'sit_chair',
                expression: 'happy',
              };
              if (b.boardAnimTimer >= 0.35) {
                b.boarded = true;
              } else {
                allBoarded = false;
                walkingNames.push(MEMBER_METADATA[b.memberId].name);
              }
            }
          } else {
            b.boarded = true;
            overrides[b.memberId] = {
              mode: 'seated',
              position: seatTf.pos,
              rotationY: seatTf.rotY,
              anim: veh.spec.kind === 'double_hoverboard' ? 'idle' : 'sit_chair',
              expression: 'happy',
            };
          }
        }
      }

      // SISHNA-PRIORITY SMART CAMERA DURING BOARDING: smoothly follows Sishna walking toward & entering vehicle!
      if (sishnaBoardingPos) {
        const fwdX = Math.sin(sishnaWalkYaw);
        const fwdZ = Math.cos(sishnaWalkYaw);
        const desiredCam = new THREE.Vector3(
          sishnaBoardingPos.x - fwdX * 4.8,
          sishnaBoardingPos.y + 2.35,
          sishnaBoardingPos.z - fwdZ * 4.8
        );
        const desiredLook = new THREE.Vector3(
          sishnaBoardingPos.x + fwdX * 1.4,
          sishnaBoardingPos.y + 1.25,
          sishnaBoardingPos.z + fwdZ * 1.4
        );
        if (smartCamera) {
          smartCamera.applyVehicleCamera(camera, clampedDt, {
            mode: 'VehicleBoarding',
            pivotPos: new THREE.Vector3(sishnaBoardingPos.x, sishnaBoardingPos.y + 1.25, sishnaBoardingPos.z),
            desiredCamPos: desiredCam,
            desiredLookAt: desiredLook,
            collisionRoots,
            excludeObject: getPrimaryVehicle()?.root,
            sampleFloorY: sampleY,
            isUnderwater: currentWorldKey === 'underwater_world',
          });
        } else {
          camera.position.lerp(desiredCam, Math.min(1, clampedDt * 5.8));
          camera.lookAt(desiredLook);
        }
      }

      currentCompanionOverrides = overrides;

      if (allBoarded) {
        phase = 'ready_to_depart';
        feedbackCb('✅ Doors closed & everyone seated! Click Depart Now or press W.');
      }

      const pv = getPrimaryVehicle();
      const summary = activePlan ? formatPlanSummary(activePlan, vehicles.map((v) => toSummary(v))) : '';
      uiCtrl.updateConvoyHud(
        {
          phase,
          statusText:
            phase === 'ready_to_depart'
              ? `All seated in ${convoyAssignments.length} vehicle${convoyAssignments.length > 1 ? 's' : ''} — ready to depart!`
              : `Boarding: ${walkingNames.join(', ')} walking to assigned vehicle…`,
          planSummary: summary,
          primaryVehicleName: pv?.spec.name ?? '',
          speedKmh: 0,
          companionIndicators: [],
          scenicStopActive: false,
        },
        hudCallbacks
      );
      return true;
    }

    // PHASE 2: READY TO DEPART
    if (phase === 'ready_to_depart') {
      if (keys.has('w') || keys.has('arrowup')) {
        departNow();
      }
      for (const assign of convoyAssignments) {
        for (const m of assign.members) {
          const seatTf = computeSeatTransform(assign.vehicle, m.seatSlotIndex, 0);
          if (m.memberId === 'sishna') {
            setPlayerTransform(seatTf.pos, seatTf.rotY, getAnimationForSeat(assign.vehicle.spec.kind, m.seatSlotIndex), 0);
          } else {
            overrides[m.memberId] = {
              mode: 'seated',
              position: seatTf.pos,
              rotationY: seatTf.rotY,
              anim: assign.vehicle.spec.kind === 'double_hoverboard' ? 'idle' : 'sit_chair',
              expression: 'smile',
            };
          }
        }
      }
      currentCompanionOverrides = overrides;
      const pv = getPrimaryVehicle();
      if (pv) {
        const fwdX = Math.sin(pv.yaw);
        const fwdZ = Math.cos(pv.yaw);
        const camP = getChaseCameraParams(pv);
        const desiredCam = new THREE.Vector3(pv.pos.x - fwdX * camP.dist, pv.pos.y + camP.height, pv.pos.z - fwdZ * camP.dist);
        const desiredLook = new THREE.Vector3(pv.pos.x + fwdX * camP.lookAhead, pv.pos.y + 1.35, pv.pos.z + fwdZ * camP.lookAhead);
        if (smartCamera) {
          smartCamera.applyVehicleCamera(camera, clampedDt, {
            mode: getSmartCameraModeForVehicle(pv),
            pivotPos: new THREE.Vector3(pv.pos.x, pv.pos.y + 1.35, pv.pos.z),
            desiredCamPos: desiredCam,
            desiredLookAt: desiredLook,
            collisionRoots,
            excludeObject: pv.root,
            sampleFloorY: sampleY,
            isUnderwater: pv.spec.domain === 'underwater',
          });
        } else {
          camera.position.lerp(desiredCam, Math.min(1, clampedDt * 6.0));
          camera.lookAt(desiredLook);
        }
      }
      const summary = activePlan ? formatPlanSummary(activePlan, vehicles.map((v) => toSummary(v))) : '';
      uiCtrl.updateConvoyHud(
        {
          phase: 'ready_to_depart',
          statusText: `All passengers seated! Press W / Up or click Depart Now.`,
          planSummary: summary,
          primaryVehicleName: pv?.spec.name ?? '',
          speedKmh: 0,
          companionIndicators: [],
          scenicStopActive: false,
        },
        hudCallbacks
      );
      return true;
    }

    // PHASE 3: TRAVELING (Category-specific physics across all 70 vehicles + Master Smart Camera)
    const primaryAssign = convoyAssignments[0];
    const pv = primaryAssign.vehicle;
    const maxRadius =
      currentWorldKey === 'gec_thrissur'
        ? 520
        : currentWorldKey === 'underwater_world'
          ? 460
          : currentWorldKey === 'galaxy_zone'
            ? 420
            : currentWorldKey === 'ice_land'
              ? 360
              : currentWorldKey === 'neon_city'
                ? 340
                : currentWorldKey === 'paradise_island'
                  ? 320
                  : currentWorldKey === 'jyothi_engineering_college'
                    ? 280
                    : currentWorldKey === 'sishnas_mansion'
                      ? 240
                      : 200;

    let throttle = 0;
    let steer = 0;
    let verticalInput = 0;
    if (!scenicStopActive) {
      if (keys.has('w') || keys.has('arrowup')) throttle += 1;
      if (keys.has('s') || keys.has('arrowdown')) throttle -= 1;
      if (keys.has('a') || keys.has('arrowleft')) steer += 1;
      if (keys.has('d') || keys.has('arrowright')) steer -= 1;
      if (keys.has(' ') || keys.has('r')) verticalInput += 1;
      if (keys.has('shift') || keys.has('f')) verticalInput -= 1;

      const manualActive = throttle !== 0 || steer !== 0 || verticalInput !== 0;
      if (manualActive) {
        autoPilotInput = null;
      } else if (autoPilotInput) {
        throttle = THREE.MathUtils.clamp(autoPilotInput.throttle, -1, 1);
        steer = THREE.MathUtils.clamp(autoPilotInput.steer, -1, 1);
        verticalInput = THREE.MathUtils.clamp(autoPilotInput.verticalInput ?? 0, -1, 1);
      }
    }

    const isWater = pv.spec.domain === 'water';
    const isUnderwater = pv.spec.domain === 'underwater';
    const isFlyingTaxi = pv.spec.kind === 'flying_taxi';
    const isFlyingSpaceTaxi = pv.spec.kind === 'flying_space_taxi';
    const isSpaceFlight = isSpaceFlightKind(pv.spec.kind);
    const isAlienHover = pv.spec.kind === 'alien_hover';
    const isSpaceRover = pv.spec.kind === 'space_rover';
    const isSeaTurtle = pv.spec.kind === 'sea_turtle';
    const isMaglevTrain = pv.spec.kind === 'maglev_train';
    const isSkiLift = pv.spec.kind === 'ski_lift';
    const isHoverboard = pv.spec.kind === 'hoverboard' || pv.spec.kind === 'double_hoverboard';
    const isAnimal = pv.spec.kind === 'horse' || pv.spec.kind === 'horse_carriage' || pv.spec.kind === 'dog_sled';
    const isSnowVehicle =
      pv.spec.kind === 'snowmobile' ||
      pv.spec.kind === 'snowmobile_2p' ||
      pv.spec.kind === 'enclosed_snowmobile' ||
      pv.spec.kind === 'snow_crawler' ||
      pv.spec.kind === 'snow_rescue';
    const isTwoWheeler =
      pv.spec.kind === 'scooter' ||
      pv.spec.kind === 'commuter_motorcycle' ||
      pv.spec.kind === 'sport_motorcycle' ||
      pv.spec.kind === 'motorcycle' ||
      pv.spec.kind === 'bicycle' ||
      pv.spec.kind === 'tandem_bicycle' ||
      isHoverboard ||
      pv.spec.kind === 'snowmobile' ||
      pv.spec.kind === 'snowmobile_2p';

    const prevSpeed = pv.speed;

    if (isMaglevTrain) {
      // AUTONOMOUS ELEVATED MAGLEV SKY TRAIN
      const destStation =
        NEON_SKY_TRAIN_STATIONS.find((s) => s.id === pv.transitDestId) ?? NEON_SKY_TRAIN_STATIONS[0];
      let deltaT = destStation.t - pv.transitT;
      if (deltaT < 0) deltaT += 1;
      if (!pv.transitAtPlatform && !scenicStopActive) {
        const approachFactor = deltaT < 0.045 ? Math.max(0.18, deltaT / 0.045) : 1.0;
        const targetSpd = pv.spec.maxSpeed * approachFactor;
        pv.speed = THREE.MathUtils.lerp(pv.speed, targetSpd, Math.min(1, clampedDt * 2.4));
        const stepT = (pv.speed / 310) * clampedDt;
        if (deltaT <= stepT + 0.003) {
          pv.transitT = destStation.t;
          pv.speed = 0;
          pv.transitAtPlatform = true;
          pv.transitStopRequested = false;
          feedbackCb(`🟢 Arrived at ${destStation.name}! Doors open — press Exit to disembark or select another station.`);
        } else {
          pv.transitT = (pv.transitT + stepT) % 1;
        }
      } else {
        pv.speed = THREE.MathUtils.lerp(pv.speed, 0, Math.min(1, clampedDt * 6.0));
      }
      const trSample = sampleSkyTrainTrack(pv.transitT);
      pv.pos.copy(trSample.pos);
      pv.yaw = trSample.yaw;
    } else if (isSkiLift) {
      // AUTONOMOUS MOUNTAIN SKI LIFT CABLEWAY
      const targetT = pv.transitDestId === 'upper' ? 1.0 : 0.0;
      const distT = Math.abs(targetT - pv.transitT);
      if (!pv.transitAtPlatform && !scenicStopActive) {
        const slowFactor = distT < 0.12 ? Math.max(0.22, distT / 0.12) : 1.0;
        pv.speed = THREE.MathUtils.lerp(pv.speed, pv.spec.maxSpeed * slowFactor, Math.min(1, clampedDt * 2.6));
        const stepT = (pv.speed / 78) * clampedDt;
        if (distT <= stepT + 0.005) {
          pv.transitT = targetT;
          pv.speed = 0;
          pv.transitAtPlatform = true;
          pv.transitStopRequested = false;
          const arrived = ICE_SKI_LIFT_TERMINALS.find((t) => t.id === pv.transitDestId) ?? ICE_SKI_LIFT_TERMINALS[0];
          feedbackCb(`🟢 Arrived at ${arrived.name}! Doors open — Exit safely or ride back.`);
        } else {
          pv.transitT = THREE.MathUtils.clamp(pv.transitT + (targetT > pv.transitT ? 1 : -1) * stepT, 0, 1);
        }
      } else {
        pv.speed = THREE.MathUtils.lerp(pv.speed, 0, Math.min(1, clampedDt * 6.0));
      }
      const liftSample = sampleSkiLiftCable(pv.transitT);
      pv.pos.copy(liftSample.pos);
      pv.yaw = liftSample.yaw;
    } else if (isFlyingSpaceTaxi) {
      // AUTONOMOUS GALAXY FLYING SPACE TAXI (VTOL take-off -> aerial cruise -> smooth pad landing)
      const destPad = GALAXY_TAXI_PADS.find((p) => p.id === pv.transitDestId) ?? GALAXY_TAXI_PADS[0];
      const dx = destPad.x - pv.pos.x;
      const dz = destPad.z - pv.pos.z;
      const horizDist = Math.hypot(dx, dz);
      if (!pv.transitAtPlatform && !scenicStopActive) {
        if (horizDist > 1.8) {
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - pv.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pv.yaw += diff * Math.min(1, clampedDt * 3.2);

          const cruiseAlt = Math.max(destPad.y, 0) + (horizDist > 12 ? 12.5 : THREE.MathUtils.lerp(0.2, 12.5, horizDist / 12));
          pv.pos.y = THREE.MathUtils.lerp(pv.pos.y, cruiseAlt, Math.min(1, clampedDt * 2.8));
          const approachFactor = horizDist < 14 ? Math.max(0.22, horizDist / 14) : 1.0;
          pv.speed = THREE.MathUtils.lerp(pv.speed, pv.spec.maxSpeed * approachFactor, Math.min(1, clampedDt * 2.6));
          pv.pos.x += (dx / horizDist) * pv.speed * clampedDt;
          pv.pos.z += (dz / horizDist) * pv.speed * clampedDt;
        } else {
          pv.speed = THREE.MathUtils.lerp(pv.speed, 0, Math.min(1, clampedDt * 5.0));
          pv.pos.y = THREE.MathUtils.lerp(pv.pos.y, destPad.y, Math.min(1, clampedDt * 4.0));
          if (Math.abs(pv.pos.y - destPad.y) < 0.25) {
            pv.pos.set(destPad.x, destPad.y, destPad.z);
            pv.speed = 0;
            pv.transitAtPlatform = true;
            pv.transitStopRequested = false;
            feedbackCb(`🟢 Landed smoothly at ${destPad.name}! Doors open — Exit safely or select another landing pad.`);
          }
        }
      } else {
        pv.speed = THREE.MathUtils.lerp(pv.speed, 0, Math.min(1, clampedDt * 6.0));
      }
      pv.altitudeOffset = Math.max(0, pv.pos.y);
    } else if (isFlyingTaxi || isSpaceFlight) {
      // AERIAL eVTOL FLYING TAXI & 3D SPACECRAFT FLIGHT (Take-off, 3D yaw/pitch/roll, controlled hover & landing)
      const isHeavyShip = pv.spec.kind === 'large_exploration_craft' || pv.spec.kind === 'interplanetary_shuttle';
      const climbRate = isHeavyShip ? 8.5 : 12.0;
      const maxAlt = isSpaceFlight ? 46 : 32;
      if (verticalInput !== 0) {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + verticalInput * climbRate * clampedDt, 0, maxAlt);
      }
      pv.altitudeOffset = THREE.MathUtils.lerp(pv.altitudeOffset, pv.targetAltitudeOffset, Math.min(1, clampedDt * (isHeavyShip ? 2.6 : 4.2)));
      const targetSpd = throttle * (throttle < 0 ? pv.spec.maxSpeed * 0.42 : pv.spec.maxSpeed);
      const accel = isHeavyShip ? 2.1 : 3.8;
      const decel = isHeavyShip ? 1.4 : 2.4;
      pv.speed = THREE.MathUtils.lerp(pv.speed, targetSpd, Math.min(1, clampedDt * (throttle === 0 ? decel : accel)));
      const yawRate = pv.spec.kind === 'large_exploration_craft' ? 0.85 : pv.spec.kind === 'interplanetary_shuttle' ? 1.15 : 1.95;
      if (Math.abs(steer) > 0.04) {
        pv.yaw += steer * yawRate * clampedDt;
      }
      const pNx = pv.pos.x + Math.sin(pv.yaw) * pv.speed * clampedDt;
      const pNz = pv.pos.z + Math.cos(pv.yaw) * pv.speed * clampedDt;
      if (Math.hypot(pNx, pNz) < maxRadius) {
        const groundY = sampleY(pNx, pNz) ?? 0;
        const minSafeY = Math.max(groundY, 0);
        pv.pos.set(pNx, minSafeY + pv.altitudeOffset, pNz);
      } else {
        pv.speed *= -0.2;
      }
    } else if (isAlienHover) {
      // ALIEN HOVER VEHICLE (Visible anti-grav levitation, smooth height adjustment, agile hover banking)
      if (verticalInput !== 0) {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + verticalInput * 4.5 * clampedDt, 0.45, 5.5);
      }
      if (pv.targetAltitudeOffset < 0.45) pv.targetAltitudeOffset = 0.65;
      pv.altitudeOffset = THREE.MathUtils.lerp(pv.altitudeOffset, pv.targetAltitudeOffset, Math.min(1, clampedDt * 4.8));
      const targetSpd = throttle * (throttle < 0 ? pv.spec.maxSpeed * 0.45 : pv.spec.maxSpeed);
      pv.speed = THREE.MathUtils.lerp(pv.speed, targetSpd, Math.min(1, clampedDt * (throttle === 0 ? 2.6 : 4.6)));
      if (Math.abs(steer) > 0.04) {
        pv.yaw += steer * 2.25 * clampedDt;
      }
      const pNx = pv.pos.x + Math.sin(pv.yaw) * pv.speed * clampedDt;
      const pNz = pv.pos.z + Math.cos(pv.yaw) * pv.speed * clampedDt;
      if (Math.hypot(pNx, pNz) < maxRadius) {
        const groundY = sampleY(pNx, pNz) ?? 0;
        pv.pos.set(pNx, Math.max(groundY, 0) + pv.altitudeOffset, pNz);
      } else {
        pv.speed *= -0.2;
      }
    } else if (isUnderwater) {
      // UNDERWATER SCOOTERS, SUBMARINES & LIVING GIANT SEA TURTLE (3D Buoyancy + Depth Control + Water Drag)
      const isLargeSub = pv.spec.kind === 'large_exploration_sub';
      const depthRate = isLargeSub ? 5.2 : isSeaTurtle ? 6.4 : 7.5;
      if (verticalInput !== 0) {
        pv.targetAltitudeOffset = THREE.MathUtils.clamp(pv.targetAltitudeOffset + verticalInput * depthRate * clampedDt, -21.5, -0.8);
      }
      if (pv.targetAltitudeOffset === 0) pv.targetAltitudeOffset = pv.pos.y < -0.5 ? pv.pos.y : isLargeSub ? -4.5 : -3.5;
      const targetSpd = throttle * (throttle < 0 ? pv.spec.maxSpeed * (isSeaTurtle ? 0.25 : 0.45) : pv.spec.maxSpeed);
      const uwAccel = isLargeSub ? 1.8 : isSeaTurtle ? 2.4 : 3.2;
      const uwDrag = isLargeSub ? 1.1 : isSeaTurtle ? 1.5 : 1.8;
      pv.speed = THREE.MathUtils.lerp(pv.speed, targetSpd, Math.min(1, clampedDt * (throttle === 0 ? uwDrag : uwAccel)));
      const uwTurn = isLargeSub ? 0.92 : pv.spec.kind === 'glass_sub_3p' ? 1.38 : isSeaTurtle ? 1.65 : pv.spec.kind.startsWith('mini_sub') ? 1.55 : 2.15;
      if (Math.abs(steer) > 0.04) {
        pv.yaw += steer * uwTurn * clampedDt;
      }
      const pNx = pv.pos.x + Math.sin(pv.yaw) * pv.speed * clampedDt;
      const pNz = pv.pos.z + Math.cos(pv.yaw) * pv.speed * clampedDt;
      const seabedY = sampleY(pNx, pNz);
      const clearance = isLargeSub ? 1.65 : 0.65;
      const minY = seabedY !== null && seabedY < 0 ? seabedY + clearance : -22.0;
      const nextY = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(pv.pos.y, pv.targetAltitudeOffset, Math.min(1, clampedDt * (isLargeSub ? 2.4 : 3.8))),
        minY,
        -0.75
      );
      if (Math.hypot(pNx, pNz) < maxRadius) {
        pv.pos.set(pNx, nextY, pNz);
      } else {
        pv.speed *= -0.2;
      }
    } else {
      // GROUND, SPACE ROVER (6-WHEEL), WATER, HOVERBOARD, SNOW & ANIMAL VEHICLES
      const targetSpd = throttle * (throttle < 0 ? pv.spec.maxSpeed * 0.45 : pv.spec.maxSpeed);
      const accelRate =
        pv.spec.kind === 'neon_sports_car' || pv.spec.kind === 'sport_motorcycle'
          ? 5.6
          : isSpaceRover
            ? 3.8
            : isHoverboard
              ? 4.8
              : isSnowVehicle
                ? 3.6
                : isWater
                  ? 2.4
                  : isAnimal
                    ? 3.0
                    : pv.spec.kind === 'bicycle' || pv.spec.kind === 'tandem_bicycle'
                      ? 3.4
                      : 4.2;
      const dragRate = isWater ? 1.5 : isHoverboard ? 2.2 : isSnowVehicle ? 2.8 : isSpaceRover ? 3.4 : 3.8;
      pv.speed = THREE.MathUtils.lerp(pv.speed, targetSpd, Math.min(1, clampedDt * (throttle === 0 ? dragRate : accelRate)));

      const steerRate =
        pv.spec.kind === 'luxury_yacht'
          ? 0.95
          : pv.spec.kind === 'horse_carriage' || pv.spec.kind === 'snow_crawler' || pv.spec.kind === 'snow_rescue'
            ? 1.35
            : isSpaceRover
              ? 1.52
              : pv.spec.kind === 'dog_sled'
                ? 1.55
                : isHoverboard
                  ? 2.35
                  : pv.spec.kind === 'horse'
                    ? 2.1
                    : 2.05;
      if (Math.abs(pv.speed) > 0.15 || (isAnimal && Math.abs(steer) > 0.05) || (isWater && Math.abs(steer) > 0.05) || (isHoverboard && Math.abs(steer) > 0.05)) {
        const turnSign = pv.speed >= -0.05 ? 1 : -1;
        pv.yaw += steer * turnSign * steerRate * clampedDt;
      }

      const pNx = pv.pos.x + Math.sin(pv.yaw) * pv.speed * clampedDt;
      const pNz = pv.pos.z + Math.cos(pv.yaw) * pv.speed * clampedDt;
      const sampledY = sampleY(pNx, pNz);

      let movedCleanly = false;
      if (isWater) {
        if (sampledY === null && Math.hypot(pNx, pNz) < maxRadius) {
          pv.pos.set(pNx, 0.14, pNz);
          movedCleanly = true;
        } else {
          pv.speed *= -0.18;
        }
      } else {
        const pvFp = getVehicleFootprint(pv.spec.kind);
        const vehBlocked = isPointInsideAnyVehicle(pNx, pNz, pvFp.circleRadius * 0.65, pv);
        if (sampledY !== null && !vehBlocked && Math.hypot(pNx, pNz) < maxRadius) {
          pv.pos.set(pNx, THREE.MathUtils.lerp(pv.pos.y, sampledY, Math.min(1, clampedDt * 14)), pNz);
          movedCleanly = true;
        } else {
          const slideX = sampleY(pNx, pv.pos.z);
          const slideZ = sampleY(pv.pos.x, pNz);
          if (slideX !== null && !isPointInsideAnyVehicle(pNx, pv.pos.z, pvFp.circleRadius * 0.65, pv)) {
            pv.pos.set(pNx, THREE.MathUtils.lerp(pv.pos.y, slideX, Math.min(1, clampedDt * 12)), pv.pos.z);
            pv.speed *= 0.72;
            movedCleanly = true;
          } else if (slideZ !== null && !isPointInsideAnyVehicle(pv.pos.x, pNz, pvFp.circleRadius * 0.65, pv)) {
            pv.pos.set(pv.pos.x, THREE.MathUtils.lerp(pv.pos.y, slideZ, Math.min(1, clampedDt * 12)), pNz);
            pv.speed *= 0.72;
            movedCleanly = true;
          } else {
            pv.speed *= -0.22;
          }
        }
      }

      // Vehicle anti-stuck monitor
      if (Math.abs(throttle) > 0.2 && !movedCleanly) {
        pv.stuckTimer += clampedDt;
        if (pv.stuckTimer > 1.1) {
          pv.stuckTimer = 0;
          const leftX = Math.cos(pv.yaw);
          const leftZ = -Math.sin(pv.yaw);
          for (const side of [1.6, -1.6]) {
            const rx = pv.pos.x + leftX * side;
            const rz = pv.pos.z + leftZ * side;
            const ry = sampleY(rx, rz);
            if ((isWater && ry === null) || (!isWater && ry !== null)) {
              pv.pos.set(rx, isWater ? 0.14 : ry!, rz);
              break;
            }
          }
        }
      } else {
        pv.stuckTimer = 0;
      }
    }

    const pHoverY =
      isSpaceRover
        ? 0 // Space Rover stays firmly grounded on its 6 wheels!
        : isWater
          ? Math.sin(elapsed * 2.6 + pv.pos.x * 0.2) * (pv.spec.kind === 'luxury_yacht' ? 0.05 : 0.08)
          : isSeaTurtle
            ? Math.sin(pv.turtleRig.swimPhase) * 0.14 // Organic swimming undulation synced with flipper strokes!
            : isUnderwater
              ? Math.sin(elapsed * 2.0) * 0.09
              : isHoverboard
                ? 0.24 + Math.sin(elapsed * 3.6) * 0.06
                : isAlienHover
                  ? Math.sin(elapsed * 3.4) * 0.07
                  : isFlyingTaxi || isFlyingSpaceTaxi || isSpaceFlight
                    ? Math.sin(elapsed * 2.6) * 0.08
                    : 0;

    // Suspension roll & acceleration/braking/flight pitch feel
    const targetRoll =
      isTwoWheeler
        ? -steer * Math.min(1, Math.abs(pv.speed) / 7) * 0.24
        : isFlyingTaxi || isSpaceFlight || isAlienHover
          ? -steer * (pv.spec.kind === 'large_exploration_craft' ? 0.08 : 0.18)
          : isSeaTurtle
            ? -steer * 0.20
            : isWater
              ? -steer * Math.min(1, Math.abs(pv.speed) / 9) * 0.16 + Math.sin(elapsed * 2.1) * 0.025
              : !isAnimal && !isMaglevTrain && !isSkiLift && !isFlyingSpaceTaxi
                ? steer * Math.min(1, Math.abs(pv.speed) / 14) * (isSpaceRover ? 0.06 : 0.045)
                : 0;
    const accelDelta = (pv.speed - prevSpeed) / Math.max(0.01, clampedDt);
    const targetPitch = isWater
      ? -THREE.MathUtils.clamp(pv.speed / 22, -0.04, 0.12) + Math.cos(elapsed * 2.4) * 0.02
      : isFlyingTaxi || isSpaceFlight
        ? THREE.MathUtils.clamp(pv.speed / 52 - verticalInput * 0.12, -0.18, 0.18)
        : isUnderwater
          ? THREE.MathUtils.clamp(-verticalInput * 0.16, -0.18, 0.18)
          : isSpaceRover
            ? THREE.MathUtils.clamp(-accelDelta * 0.005 + Math.sin(elapsed * 6.5) * Math.min(0.02, Math.abs(pv.speed) * 0.002), -0.06, 0.06)
            : !isAnimal && !isMaglevTrain && !isSkiLift && !isFlyingSpaceTaxi
              ? THREE.MathUtils.clamp(-accelDelta * 0.004, -0.04, 0.04)
              : 0;

    pv.bankRoll = THREE.MathUtils.lerp(pv.bankRoll, targetRoll, Math.min(1, clampedDt * 6.5));
    pv.pitchTilt = THREE.MathUtils.lerp(pv.pitchTilt, targetPitch, Math.min(1, clampedDt * 6.0));
    pv.root.position.set(pv.pos.x, pv.pos.y + pHoverY, pv.pos.z);
    pv.root.rotation.set(pv.pitchTilt, pv.yaw, pv.bankRoll);

    const wheelDir = pv.spec.modelPath ? -1 : 1;
    for (const w of pv.wheels) {
      w.rotation.x += wheelDir * pv.speed * clampedDt * 2.5;
    }
    for (const c of pv.cranks) {
      c.rotation.x += wheelDir * pv.speed * clampedDt * 3.2;
    }

    // Record leader route breadcrumb trail for accurate route-following companion convoy
    const lastCrumb = leaderTrail[leaderTrail.length - 1];
    if (
      !lastCrumb ||
      Math.hypot(pv.pos.x - lastCrumb.x, pv.pos.z - lastCrumb.z) >= 1.25 ||
      Math.abs(pv.pos.y - lastCrumb.y) >= 0.9
    ) {
      leaderTrail.push({ x: pv.pos.x, y: pv.pos.y, z: pv.pos.z, yaw: pv.yaw });
      if (leaderTrail.length > 56) leaderTrail.shift();
    }

    // Sishna-Priority Master Smart Camera (Sky Train Interior/Exterior, Interior Cockpit, OR Smooth Chase Camera)
    const fwdX = Math.sin(pv.yaw);
    const fwdZ = Math.cos(pv.yaw);
    const rightX = Math.cos(pv.yaw);
    const rightZ = -Math.sin(pv.yaw);

    if (isMaglevTrain) {
      syncSkyTrainCabinVisibility(pv);
      const toTrainWorld = (lx: number, ly: number, lz: number) =>
        new THREE.Vector3(
          pv.pos.x + rightX * lx + fwdX * lz,
          pv.pos.y + ly,
          pv.pos.z + rightZ * lx + fwdZ * lz
        );

      // Inside Sky Train INTERIOR VIEW: WASD / Arrows move Sishna freely along the 3-carriage aisle!
      if (trainViewMode === 'interior') {
        let walkFwd = 0;
        let walkRight = 0;
        if (keys.has('w') || keys.has('arrowup')) walkFwd += 1;
        if (keys.has('s') || keys.has('arrowdown')) walkFwd -= 1;
        if (keys.has('d') || keys.has('arrowright')) walkRight += 1;
        if (keys.has('a') || keys.has('arrowleft')) walkRight -= 1;

        const inputLen = Math.hypot(walkFwd, walkRight);
        if (inputLen > 0.05) {
          // Automatically stand up if Sishna starts walking from a seat
          if (trainSishnaLocal.seated) {
            trainSishnaLocal.seated = false;
            trainSishnaLocal.seatId = null;
          }
          const nx = walkRight / inputLen;
          const nz = walkFwd / inputLen;
          const walkSpd = 2.65;
          const next = clampTrainInteriorPos(
            trainSishnaLocal.x + nx * walkSpd * clampedDt,
            trainSishnaLocal.z + nz * walkSpd * clampedDt
          );
          trainSishnaLocal.x = next.x;
          trainSishnaLocal.z = next.z;
          trainSishnaLocal.carriage = next.carriage;
          trainSishnaLocal.yaw = Math.atan2(nx, nz);
          trainSishnaLocal.moveSpeed = walkSpd;
        } else {
          trainSishnaLocal.moveSpeed = THREE.MathUtils.lerp(trainSishnaLocal.moveSpeed, 0, Math.min(1, clampedDt * 10));
        }

        const sLocalY = trainSishnaLocal.seated ? TRAIN_FLOOR_Y + 0.34 : TRAIN_FLOOR_Y;
        const sWorldPos = toTrainWorld(trainSishnaLocal.x, sLocalY, trainSishnaLocal.z);
        const sWorldYaw = pv.yaw + trainSishnaLocal.yaw;

        // Third-person interior follow camera safely inside the cabin (clamped to carriage length)
        const camBackZ = THREE.MathUtils.clamp(trainSishnaLocal.z - 2.25, -6.65, 5.2);
        const camWorldPos = toTrainWorld(trainSishnaLocal.x * 0.45, TRAIN_FLOOR_Y + 1.62, camBackZ);
        const lookWorldPos = toTrainWorld(trainSishnaLocal.x * 0.55, TRAIN_FLOOR_Y + 1.18, trainSishnaLocal.z + 1.9);

        if (smartCamera) {
          smartCamera.applyVehicleCamera(camera, clampedDt, {
            mode: 'TrainInteriorFollow',
            pivotPos: new THREE.Vector3(sWorldPos.x, sWorldPos.y + 1.15, sWorldPos.z),
            desiredCamPos: camWorldPos,
            desiredLookAt: lookWorldPos,
            isInterior: true,
            posLambda: 14,
            rotLambda: 15,
          });
        } else {
          camera.position.lerp(camWorldPos, Math.min(1, clampedDt * 12));
          camera.lookAt(lookWorldPos);
        }

        // Update Sishna transform directly relative to moving train so zero sliding ever occurs
        setPlayerTransform(
          sWorldPos,
          sWorldYaw,
          trainSishnaLocal.seated ? 'sit_chair' : trainSishnaLocal.moveSpeed > 0.25 ? 'walk' : 'idle',
          trainSishnaLocal.moveSpeed
        );
      } else {
        // Sky Train EXTERIOR VIEW: cinematic third-person train-follow camera with 4 selectable scenic angles
        const angle = TRAIN_EXTERIOR_ANGLES[trainExteriorAngleIdx] ?? TRAIN_EXTERIOR_ANGLES[0];
        const desiredCam = new THREE.Vector3(
          pv.pos.x - fwdX * angle.dist + rightX * angle.side,
          pv.pos.y + angle.height,
          pv.pos.z - fwdZ * angle.dist + rightZ * angle.side
        );
        const desiredLook = new THREE.Vector3(
          pv.pos.x + fwdX * angle.lookAhead,
          pv.pos.y + 1.65,
          pv.pos.z + fwdZ * angle.lookAhead
        );
        if (smartCamera) {
          smartCamera.applyVehicleCamera(camera, clampedDt, {
            mode: 'TrainFollow',
            pivotPos: new THREE.Vector3(pv.pos.x, pv.pos.y + 1.65, pv.pos.z),
            desiredCamPos: desiredCam,
            desiredLookAt: desiredLook,
            collisionRoots,
            excludeObject: pv.root,
            sampleFloorY: sampleY,
            posLambda: 7.5,
            rotLambda: 9.5,
          });
        } else {
          camera.position.lerp(desiredCam, Math.min(1, clampedDt * 7.5));
          camera.lookAt(desiredLook);
        }

        // Keep Sishna preserved at her exact interior position/seat while viewing exterior!
        const sLocalY = trainSishnaLocal.seated ? TRAIN_FLOOR_Y + 0.34 : TRAIN_FLOOR_Y;
        const sWorldPos = toTrainWorld(trainSishnaLocal.x, sLocalY, trainSishnaLocal.z);
        setPlayerTransform(
          sWorldPos,
          pv.yaw + trainSishnaLocal.yaw,
          trainSishnaLocal.seated ? 'sit_chair' : 'idle',
          0
        );
      }
    } else if (interiorCamActive && pv.spec.supportsInteriorCam) {
      const camH =
        pv.spec.kind === 'large_exploration_craft'
          ? 5.15
          : pv.spec.kind === 'luxury_yacht'
            ? 2.25
            : pv.spec.kind === 'interplanetary_shuttle' || pv.spec.kind === 'large_exploration_sub'
              ? 1.98
              : pv.spec.kind === 'campus_shuttle'
                ? 1.85
                : pv.spec.kind === 'utility_van' || pv.spec.kind === 'snow_crawler' || pv.spec.kind === 'snow_rescue' || pv.spec.kind === 'space_rover'
                  ? 1.72
                  : pv.spec.kind === 'flying_taxi' || pv.spec.kind === 'flying_space_taxi' || pv.spec.kind === 'enclosed_snowmobile'
                    ? 1.44
                    : pv.spec.kind === 'mini_sub' || pv.spec.kind === 'mini_sub_2p' || pv.spec.kind === 'glass_sub_3p' || pv.spec.kind === 'space_pod_1p' || pv.spec.kind === 'spacecraft_2p' || pv.spec.kind === 'spacecraft_3p'
                      ? 1.38
                      : pv.spec.kind === 'neon_sports_car' || pv.spec.kind === 'alien_hover'
                        ? 1.05
                        : 1.24;
      const camFwd =
        pv.spec.kind === 'large_exploration_craft'
          ? 6.65
          : pv.spec.kind === 'interplanetary_shuttle' || pv.spec.kind === 'large_exploration_sub'
            ? 3.75
            : pv.spec.kind === 'luxury_yacht'
              ? 1.55
              : pv.spec.kind === 'campus_shuttle'
                ? 1.95
                : pv.spec.kind === 'utility_van' || pv.spec.kind === 'space_rover'
                  ? 0.85
                  : 0.28;
      const desiredIntPos = new THREE.Vector3(
        pv.pos.x - rightX * 0.28 + fwdX * camFwd,
        pv.pos.y + camH + pHoverY,
        pv.pos.z - rightZ * 0.28 + fwdZ * camFwd
      );
      const desiredIntLook = new THREE.Vector3(pv.pos.x + fwdX * 18, pv.pos.y + camH - 0.10, pv.pos.z + fwdZ * 18);
      if (smartCamera) {
        smartCamera.applyVehicleCamera(camera, clampedDt, {
          mode: 'InteriorCockpit',
          pivotPos: desiredIntPos,
          desiredCamPos: desiredIntPos,
          desiredLookAt: desiredIntLook,
          isInterior: true,
        });
      } else {
        camera.position.copy(desiredIntPos);
        camera.lookAt(desiredIntLook);
      }
    } else {
      const camP = getChaseCameraParams(pv);
      const pivotY = pv.spec.kind === 'large_exploration_craft' ? pv.pos.y + 4.4 : pv.pos.y + 1.35;
      const desiredCam = new THREE.Vector3(
        pv.pos.x - fwdX * camP.dist,
        pv.pos.y + camP.height + pHoverY * 0.5,
        pv.pos.z - fwdZ * camP.dist
      );
      const desiredLook = new THREE.Vector3(pv.pos.x + fwdX * camP.lookAhead, pivotY, pv.pos.z + fwdZ * camP.lookAhead);
      if (smartCamera) {
        smartCamera.applyVehicleCamera(camera, clampedDt, {
          mode: getSmartCameraModeForVehicle(pv),
          pivotPos: new THREE.Vector3(pv.pos.x, pivotY, pv.pos.z),
          desiredCamPos: desiredCam,
          desiredLookAt: desiredLook,
          collisionRoots,
          excludeObject: pv.root,
          sampleFloorY: sampleY,
          isUnderwater,
        });
      } else {
        camera.position.lerp(desiredCam, Math.min(1, clampedDt * 7.5));
        camera.lookAt(desiredLook);
      }
    }

    // Helper: sample leader's actual recorded route at arc-length distance `backDist` behind leader
    const sampleLeaderTrailAt = (backDist: number): { x: number; y: number; z: number; yaw: number } => {
      if (leaderTrail.length === 0) {
        return {
          x: pv.pos.x - fwdX * backDist,
          y: pv.pos.y,
          z: pv.pos.z - fwdZ * backDist,
          yaw: pv.yaw,
        };
      }
      let remaining = backDist;
      let curX = pv.pos.x;
      let curY = pv.pos.y;
      let curZ = pv.pos.z;
      for (let k = leaderTrail.length - 1; k >= 0; k--) {
        const pt = leaderTrail[k];
        const segLen = Math.hypot(curX - pt.x, curZ - pt.z);
        if (segLen >= remaining && segLen > 0.01) {
          const frac = remaining / segLen;
          return {
            x: curX + (pt.x - curX) * frac,
            y: curY + (pt.y - curY) * frac,
            z: curZ + (pt.z - curZ) * frac,
            yaw: pt.yaw,
          };
        }
        remaining -= segLen;
        curX = pt.x;
        curY = pt.y;
        curZ = pt.z;
      }
      const oldest = leaderTrail[0];
      return {
        x: oldest.x - Math.sin(oldest.yaw) * Math.max(0, remaining),
        y: oldest.y,
        z: oldest.z - Math.cos(oldest.yaw) * Math.max(0, remaining),
        yaw: oldest.yaw,
      };
    };

    // Update coordinated companion convoy vehicles (Vehicles 2 and 3) — follows Sishna's actual route in 2D & 3D!
    for (let i = 1; i < convoyAssignments.length; i++) {
      const assign = convoyAssignments[i];
      const cv = assign.vehicle;
      const is3DConvoy =
        cv.spec.domain === 'space' ||
        cv.spec.domain === 'underwater' ||
        cv.spec.kind === 'flying_taxi' ||
        cv.spec.kind === 'alien_hover';

      const trailPt = sampleLeaderTrailAt(assign.followBack);
      const tRightX = Math.cos(trailPt.yaw);
      const tRightZ = -Math.sin(trailPt.yaw);
      // Reduce lateral stagger slightly during turns so convoy vehicles clear narrow roads & corners safely
      const turnTightness = Math.min(1, Math.abs(pv.yaw - trailPt.yaw) * 1.4);
      const lateralFactor = convoyAssignments.length === 2 ? 0.55 : 1.0 - turnTightness * 0.55;
      const goalX = trailPt.x + tRightX * (assign.followRight * lateralFactor);
      const goalZ = trailPt.z + tRightZ * (assign.followRight * lateralFactor);
      const goalY = is3DConvoy ? trailPt.y + (i === 1 ? 0.45 : -0.45) : trailPt.y;

      let dx = goalX - cv.pos.x;
      let dz = goalZ - cv.pos.z;
      const distGoal = Math.hypot(dx, dz);

      // Maintain safe separation between all convoy vehicles (never collide or block Sishna's exit door)
      for (let j = 0; j < convoyAssignments.length; j++) {
        if (j === i) continue;
        const other = convoyAssignments[j].vehicle;
        const ox = cv.pos.x - other.pos.x;
        const oz = cv.pos.z - other.pos.z;
        const od = Math.hypot(ox, oz);
        const minSep = j === 0 ? 5.0 : 4.4;
        if (od < minSep && od > 0.01) {
          dx += (ox / od) * (minSep - od) * 2.4;
          dz += (oz / od) * (minSep - od) * 2.4;
        }
      }

      const leadStopped = scenicStopActive || Math.abs(pv.speed) < 0.35;
      const stopThreshold = leadStopped ? 1.55 : 0.9;
      const shouldMove = distGoal > stopThreshold;
      if (shouldMove) {
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - cv.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        cv.yaw += diff * Math.min(1, clampedDt * 5.2);

        const maxAllowedSpd = Math.max(cv.spec.maxSpeed, Math.abs(pv.speed) * 1.12);
        const catchupSpeed = Math.min(maxAllowedSpd, Math.max(2.0, distGoal * 1.55));
        const desiredSpd = leadStopped ? Math.min(4.6, catchupSpeed) : catchupSpeed;
        cv.speed = THREE.MathUtils.lerp(cv.speed, desiredSpd, Math.min(1, clampedDt * 4.2));

        const nx = cv.pos.x + Math.sin(cv.yaw) * cv.speed * clampedDt;
        const nz = cv.pos.z + Math.cos(cv.yaw) * cv.speed * clampedDt;

        if (is3DConvoy) {
          const seabedOrGround = sampleY(nx, nz);
          const minSafeY =
            cv.spec.domain === 'underwater'
              ? (seabedOrGround !== null && seabedOrGround < 0 ? seabedOrGround + 0.9 : -21.5)
              : Math.max(seabedOrGround ?? 0, 0) + (cv.spec.kind === 'alien_hover' ? 0.55 : 0);
          const maxSafeY = cv.spec.domain === 'underwater' ? -0.8 : 48;
          const nextY = THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(cv.pos.y, goalY, Math.min(1, clampedDt * 3.8)),
            minSafeY,
            maxSafeY
          );
          if (Math.hypot(nx, nz) < maxRadius) {
            cv.pos.set(nx, nextY, nz);
            cv.altitudeOffset = Math.max(0, nextY - (seabedOrGround ?? 0));
          }
        } else {
          const ny = cv.spec.domain === 'water' ? 0.14 : sampleY(nx, nz);
          if ((cv.spec.domain === 'water' || ny !== null) && Math.hypot(nx, nz) < maxRadius) {
            cv.pos.set(nx, ny ?? 0.14, nz);
            cv.stuckTimer = 0;
          } else {
            // Convoy obstacle avoidance slide + gentle anti-stuck recovery
            const slideX = cv.spec.domain === 'water' ? null : sampleY(nx, cv.pos.z);
            const slideZ = cv.spec.domain === 'water' ? null : sampleY(cv.pos.x, nz);
            if (slideX !== null) {
              cv.pos.set(nx, slideX, cv.pos.z);
            } else if (slideZ !== null) {
              cv.pos.set(cv.pos.x, slideZ, nz);
            } else {
              cv.stuckTimer += clampedDt;
              if (cv.stuckTimer > 1.8 && distGoal > 9.0) {
                // Last-resort controlled recovery onto leader's clear trail behind Sishna
                const recY = cv.spec.domain === 'water' ? 0.14 : (sampleY(trailPt.x, trailPt.z) ?? trailPt.y);
                cv.pos.set(trailPt.x, recY, trailPt.z);
                cv.yaw = trailPt.yaw;
                cv.stuckTimer = 0;
              }
            }
          }
        }

        // Smooth visual banking when turning
        cv.bankRoll = THREE.MathUtils.lerp(cv.bankRoll, THREE.MathUtils.clamp(-diff * 0.22, -0.18, 0.18), Math.min(1, clampedDt * 6));
      } else {
        // Safely parked nearby matching leader heading
        let diff = pv.yaw - cv.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        cv.yaw += diff * Math.min(1, clampedDt * 3.4);
        cv.speed = THREE.MathUtils.lerp(cv.speed, 0, Math.min(1, clampedDt * 5.5));
        cv.bankRoll = THREE.MathUtils.lerp(cv.bankRoll, 0, Math.min(1, clampedDt * 6));
        if (is3DConvoy) {
          cv.pos.y = THREE.MathUtils.lerp(cv.pos.y, goalY, Math.min(1, clampedDt * 3.2));
        }
      }

      const cHoverY =
        cv.spec.domain === 'water'
          ? Math.sin(elapsed * 2.6 + i) * 0.06
          : is3DConvoy
            ? Math.sin(elapsed * 2.3 + i * 1.4) * 0.08
            : 0;
      cv.root.position.set(cv.pos.x, cv.pos.y + cHoverY, cv.pos.z);
      cv.root.rotation.set(0, cv.yaw, cv.bankRoll);
      const cwDir = cv.spec.modelPath ? -1 : 1;
      for (const w of cv.wheels) {
        w.rotation.x += cwDir * cv.speed * clampedDt * 2.5;
      }
      for (const c of cv.cranks) {
        c.rotation.x += cwDir * cv.speed * clampedDt * 3.2;
      }
    }

    if (convoyAssignments.some((a) => a.members.some((m) => m.memberId !== 'sishna'))) {
      chatterTimer -= clampedDt;
      if (chatterTimer <= 0) {
        chatterTimer = 14.0;
        if (Math.abs(pv.speed) > 1.5 || scenicStopActive) {
          const lines = getWorldTravelChatter(currentWorldKey);
          feedbackCb(`💬 ${lines[chatterIndex % lines.length]}`);
          chatterIndex += 1;
        }
      }
    }

    const cyclePhase = Math.floor(elapsed / 4.2) % 3;
    const indicators: Array<{
      name: string;
      vehicleName: string;
      role: string;
      distanceM: number | null;
      inSameVehicle: boolean;
      waiting: boolean;
    }> = [];

    for (const assign of convoyAssignments) {
      for (const m of assign.members) {
        if (isMaglevTrain) {
          // Sky Train passengers use live local cabin seats/standing spots moving with the train
          if (m.memberId === 'aswin' || m.memberId === 'sahishna') {
            const cp = trainCompLocal[m.memberId];
            const isStanding = cp.seatId === null;
            const cLocalY = isStanding ? TRAIN_FLOOR_Y : TRAIN_FLOOR_Y + 0.34;
            const cWorldPos = new THREE.Vector3(
              pv.pos.x + rightX * cp.x + fwdX * cp.z,
              pv.pos.y + cLocalY,
              pv.pos.z + rightZ * cp.x + fwdZ * cp.z
            );
            const lookYawOffset = Math.sin(elapsed * 0.9 + (m.memberId === 'sahishna' ? 1.5 : 0)) * 0.25;
            overrides[m.memberId] = {
              mode: 'seated',
              position: cWorldPos,
              rotationY: pv.yaw + cp.yaw + lookYawOffset,
              anim: isStanding ? 'idle' : 'sit_chair',
              expression: cyclePhase === 1 ? 'talking' : 'happy',
            };
            indicators.push({
              name: MEMBER_METADATA[m.memberId].name,
              vehicleName: assign.vehicle.spec.name,
              role: isStanding ? 'Standing · Car 1' : 'Window Seat · Car 1',
              distanceM: null,
              inSameVehicle: true,
              waiting: false,
            });
          }
          continue;
        }

        const seatTf = computeSeatTransform(assign.vehicle, m.seatSlotIndex, assign.vehicle === pv ? pHoverY : 0);
        if (m.memberId === 'sishna') {
          setPlayerTransform(
            seatTf.pos,
            seatTf.rotY,
            getAnimationForSeat(assign.vehicle.spec.kind, m.seatSlotIndex),
            Math.abs(assign.vehicle.speed)
          );
        } else {
          const lookYawOffset =
            scenicStopActive || cyclePhase === 1
              ? Math.sin(elapsed * 1.1 + (m.memberId === 'sahishna' ? 1.4 : 0)) * 0.28
              : 0;
          const expr =
            scenicStopActive || cyclePhase === 2 ? 'happy' : cyclePhase === 1 ? 'talking' : 'smile';
          overrides[m.memberId] = {
            mode: 'seated',
            position: seatTf.pos,
            rotationY: seatTf.rotY + lookYawOffset,
            anim: assign.vehicle.spec.kind === 'double_hoverboard' ? 'idle' : 'sit_chair',
            expression: expr,
          };
          const inSame = assign.vehicleIndex === 1;
          const distM = inSame
            ? null
            : Math.round(Math.hypot(assign.vehicle.pos.x - pv.pos.x, assign.vehicle.pos.z - pv.pos.z));
          indicators.push({
            name: MEMBER_METADATA[m.memberId].name,
            vehicleName: assign.vehicle.spec.name,
            role: m.role,
            distanceM: distM,
            inSameVehicle: inSame,
            waiting: false,
          });
        }
      }
    }

    for (const waitId of waitingCompanions) {
      indicators.push({
        name: MEMBER_METADATA[waitId].name,
        vehicleName: 'Departure Point',
        role: 'Waiting',
        distanceM: null,
        inSameVehicle: false,
        waiting: true,
      });
    }

    currentCompanionOverrides = overrides;

    const occupiedTrainSeats = new Set<string>();
    if (trainCompLocal.aswin.seatId) occupiedTrainSeats.add(trainCompLocal.aswin.seatId);
    if (trainCompLocal.sahishna.seatId) occupiedTrainSeats.add(trainCompLocal.sahishna.seatId);
    const nearestTrainSeat = isMaglevTrain
      ? findNearestAvailableTrainSeat(trainSishnaLocal.x, trainSishnaLocal.z, occupiedTrainSeats)
      : null;
    const nearestTrainObj = isMaglevTrain ? findNearestTrainObject(trainSishnaLocal.x, trainSishnaLocal.z) : null;
    const curTrainSeatObj = trainSishnaLocal.seatId
      ? SKY_TRAIN_SEATS.find((s) => s.id === trainSishnaLocal.seatId)
      : null;

    const transitInfo = isMaglevTrain
      ? {
          modeLabel: 'SKY TRAIN',
          currentStationName:
            NEON_SKY_TRAIN_STATIONS.reduce((best, s) => {
              const d = Math.min(Math.abs(s.t - pv.transitT), 1 - Math.abs(s.t - pv.transitT));
              const bd = Math.min(Math.abs(best.t - pv.transitT), 1 - Math.abs(best.t - pv.transitT));
              return d < bd ? s : best;
            }, NEON_SKY_TRAIN_STATIONS[0]).shortName,
          nextStationName:
            NEON_SKY_TRAIN_STATIONS.find((s) => s.id === pv.transitDestId)?.shortName ?? 'Downtown',
          destinationStationId: pv.transitDestId,
          atPlatform: pv.transitAtPlatform,
          stopRequested: pv.transitStopRequested,
          stations: NEON_SKY_TRAIN_STATIONS.map((s) => ({ id: s.id, shortName: s.shortName })),
          isSkyTrain: true,
          trainViewMode,
          exteriorCamAngleLabel: TRAIN_EXTERIOR_ANGLES[trainExteriorAngleIdx].label,
          carriageNumber: trainSishnaLocal.carriage,
          sishnaSeatedInTrain: trainSishnaLocal.seated,
          sishnaSeatLabel: curTrainSeatObj?.label ?? 'Window Seat',
          nearestSeatLabel: nearestTrainSeat?.label ?? null,
          nearestObjectLabel: nearestTrainObj?.label ?? null,
        }
      : isSkiLift
        ? {
            modeLabel: 'SKI LIFT',
            currentStationName: pv.transitT > 0.5 ? 'Summit Terminal' : 'Valley Terminal',
            destinationStationId: pv.transitDestId,
            atPlatform: pv.transitAtPlatform,
            stopRequested: pv.transitStopRequested,
            stations: ICE_SKI_LIFT_TERMINALS.map((t) => ({
              id: t.id,
              shortName: t.id === 'upper' ? 'Summit' : 'Valley',
            })),
          }
        : isFlyingSpaceTaxi
          ? {
              modeLabel: 'SPACE TAXI',
              currentStationName:
                GALAXY_TAXI_PADS.reduce((best, p) => {
                  const d = Math.hypot(p.x - pv.pos.x, p.z - pv.pos.z);
                  const bd = Math.hypot(best.x - pv.pos.x, best.z - pv.pos.z);
                  return d < bd ? p : best;
                }, GALAXY_TAXI_PADS[0]).shortName,
              destinationStationId: pv.transitDestId,
              atPlatform: pv.transitAtPlatform,
              stopRequested: pv.transitStopRequested,
              stations: GALAXY_TAXI_PADS.map((p) => ({ id: p.id, shortName: p.shortName })),
            }
          : null;

    uiCtrl.updateConvoyHud(
      {
        phase: 'traveling',
        statusText: '',
        planSummary: '',
        primaryVehicleName: pv.spec.name,
        speedKmh: Math.abs(pv.speed) * 3.6,
        companionIndicators: indicators,
        scenicStopActive,
        supportsInteriorCam: pv.spec.supportsInteriorCam,
        interiorCamActive,
        verticalMode: isFlyingTaxi || isSpaceFlight || isAlienHover ? 'flight' : isUnderwater ? 'depth' : null,
        altitudeOrDepthM: isFlyingTaxi || isSpaceFlight || isAlienHover ? pv.altitudeOffset : isUnderwater ? pv.pos.y : 0,
        transitInfo,
      },
      hudCallbacks
    );

    return true;
  };

  const handleTap = (
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect,
    onFeedback: (msg: string) => void
  ): boolean => {
    if (vehicles.length === 0) return false;
    feedbackCb = onFeedback;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const roots = vehicles.map((v) => v.root);
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length === 0) return false;

    let obj: THREE.Object3D | null = hits[0].object;
    let vid: string | undefined;
    while (obj) {
      if (obj.userData?.worldVehicleId) {
        vid = obj.userData.worldVehicleId as string;
        break;
      }
      obj = obj.parent;
    }
    if (!vid) return false;
    const v = vehicles.find((item) => item.spec.id === vid);
    if (!v) return false;

    if (phase !== 'idle' && convoyAssignments.some((a) => a.vehicle === v)) {
      return requestExitConfirmation();
    }

    // Two-step nearby vehicle interaction (works independently alongside the Left-Side PERSONAL VEHICLE button)
    return openVehicleSelection(v.spec.id, onFeedback);
  };

  return {
    group,
    setWorld,
    setActiveCompanions,
    setCompanionPhoneHook: (fn, badgeLabel) => {
      companionPhoneHook = fn;
      if (badgeLabel !== undefined) companionPhoneBadge = badgeLabel;
    },
    isDriving: () => phase === 'traveling',
    isTransportActive: () => phase !== 'idle',
    isInPressurisedSubmarine: () => {
      const pv = getPrimaryVehicle();
      return Boolean(pv && (phase === 'traveling' || phase === 'ready_to_depart') && pv.spec.pressurised);
    },
    getPhase: () => phase,
    getActiveVehicleName: () => getPrimaryVehicle()?.spec.name ?? null,
    getActiveVehicleSeats: () => getPrimaryVehicle()?.spec.seats ?? 0,
    setAutoPilotInput: (cmd) => {
      autoPilotInput = cmd;
    },
    hasManualDriveInput,
    getActiveVehicleInfo: () => {
      const pv = getPrimaryVehicle();
      if (!pv || phase === 'idle') return null;
      return {
        id: pv.spec.id,
        name: pv.spec.name,
        kind: pv.spec.kind,
        domain: pv.spec.domain,
        x: pv.pos.x,
        y: pv.pos.y,
        z: pv.pos.z,
        yaw: pv.yaw,
        speed: pv.speed,
        transitAtPlatform: pv.transitAtPlatform,
      };
    },
    getParkedVehiclePositions: () =>
      vehicles.map((v) => ({
        id: v.spec.id,
        name: v.spec.name,
        domain: v.spec.domain,
        x: v.pos.x,
        z: v.pos.z,
        status: v.status,
      })),
    getSkyTrainPosition: () => {
      const tr = vehicles.find((v) => v.spec.kind === 'maglev_train');
      if (!tr) return null;
      return { x: tr.pos.x, z: tr.pos.z, yaw: tr.yaw };
    },
    getPreviewStudioState: () => uiCtrl.getPreviewStudioState(),
    getPassengerSeats,
    getCompanionTransportOverrides: () => currentCompanionOverrides,
    getVehicleColliders,
    resolveOnFootVehicleCollision,
    openVehicleSelection,
    openSetVehiclesPanel: () => uiCtrl.openSetVehiclesPanel(),
    selectDraftArrangement: (arrId) => uiCtrl.selectDraftArrangement(arrId),
    assignCompanionFollowMyVehicle: (memberId, vehicleId) => uiCtrl.assignCompanionFollowMyVehicle(memberId, vehicleId),
    assignCompanionToMainVehicle: (memberId) => uiCtrl.assignCompanionToMainVehicle(memberId),
    saveSetVehiclesArrangement: () => uiCtrl.closeSetVehiclesPanel(true),
    cancelSetVehiclesArrangement: () => uiCtrl.closeSetVehiclesPanel(false),
    confirmPlannedJourney: () => uiCtrl.confirmJourney(),
    departNow,
    selectTransitStation,
    requestIntermediateStop,
    setTrainViewMode,
    cycleTrainExteriorAngle,
    toggleTrainSitStand,
    interactTrainObject,
    callVehicleToPlayer,
    returnAllVehiclesToParking,
    setPrimaryVehicleDriver: (driverId) => uiCtrl.setPrimaryVehicleDriver(driverId),
    cancelOrExitJourney: (onDisembark) => disembarkAndFinish(onDisembark, false),
    requestExitConfirmation,
    forceExit,
    getTransportDebugState: () => ({
      worldKey: currentWorldKey,
      phase,
      vehicleCount: vehicles.length,
      vehicles: vehicles.map((v) => ({
        id: v.spec.id,
        name: v.spec.name,
        kind: v.spec.kind,
        capacity: v.spec.seats,
        domain: v.spec.domain,
        status: v.status,
        hasGlb: Boolean(v.spec.modelPath),
      })),
      activeCompanions,
      ui: uiCtrl.getUIStateSnapshot(),
      convoyCount: convoyAssignments.length,
      leaderTrailLength: leaderTrail.length,
      convoyVehicles: convoyAssignments.map((a) => ({
        vehicleIndex: a.vehicleIndex,
        vehicleId: a.vehicle.spec.id,
        name: a.vehicle.spec.name,
        speed: Number(a.vehicle.speed.toFixed(2)),
        pos: {
          x: Number(a.vehicle.pos.x.toFixed(2)),
          y: Number(a.vehicle.pos.y.toFixed(2)),
          z: Number(a.vehicle.pos.z.toFixed(2)),
        },
        members: a.members,
      })),
      waitingCompanions,
      scenicStopActive,
      interiorCamActive,
      skyTrain:
        getPrimaryVehicle()?.spec.kind === 'maglev_train'
          ? {
              viewMode: trainViewMode,
              exteriorAngle: TRAIN_EXTERIOR_ANGLES[trainExteriorAngleIdx].label,
              atPlatform: getPrimaryVehicle()!.transitAtPlatform,
              destStationId: getPrimaryVehicle()!.transitDestId,
              stopRequested: getPrimaryVehicle()!.transitStopRequested,
              sishnaLocal: { ...trainSishnaLocal },
              standingSpotsCount: SKY_TRAIN_STANDING_SPOTS.length,
              seatsCount: SKY_TRAIN_SEATS.length,
            }
          : null,
    }),
    update,
    handleTap,
    getVehicleCount: () => vehicles.length,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      uiCtrl.dispose();
      clearCurrent();
    },
  };
}
