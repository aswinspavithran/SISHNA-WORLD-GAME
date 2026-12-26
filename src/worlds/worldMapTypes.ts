import type * as THREE from 'three';

export interface WorldSublocationDef {
  id: string;
  index: number;
  name: string;
  category: string;
  tagline: string;
  description: string;
  accentHex: string;
  accentColor: number;
  /** Exact 3D geographical coordinates [x, y, z] on the 3D world map */
  position: [number, number, number];
  /** Vertical offset above position for the floating map marker pin */
  markerOffset: [number, number, number];
  /** Camera focus offset [dx, dy, dz] from sublocation position when selected */
  cameraOffset: [number, number, number];
  /** Highlight ring radius on the 3D terrain */
  highlightRadius: number;
  /** Realistic preview image cropped/sourced from the approved world map reference */
  previewImage: string;
  /** Future Stage 4/5 playable route key */
  sceneRoute: string;
}

export interface WorldMapConfig {
  worldId: string;
  name: string;
  subtitle: string;
  poeticQuote: string;
  approvedMapImage: string;
  accentHex: string;
  sublocations: WorldSublocationDef[];
}

export interface ProjectedSublocationLabel {
  id: string;
  index: number;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

export interface WorldMapLightingPreset {
  fogColor: number;
  fogDensity: number;
  envIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPosition: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  rimPosition: [number, number, number];
  bloomStrength: number;
  bloomThreshold: number;
  exposure: number;
}

export interface WorldMapSceneHandle {
  worldId: string;
  config: WorldMapConfig;
  group: THREE.Group;
  lighting: WorldMapLightingPreset;
  defaultCameraPosition: THREE.Vector3;
  defaultCameraTarget: THREE.Vector3;
  portraitCameraPosition: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
  panBounds: { x: number; z: number; minY: number; maxY: number };
  hitTargets: THREE.Object3D[];
  update(dt: number, elapsed: number): void;
  setHoveredSublocation(subId: string | null): void;
  setSelectedSublocation(subId: string | null): void;
  getSublocationFocusCamera(subId: string): { position: THREE.Vector3; target: THREE.Vector3 } | null;
  getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedSublocationLabel[];
}
