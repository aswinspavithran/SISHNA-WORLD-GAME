import * as THREE from 'three';
import { createSculptedCliffCluster } from '../../scenes/exploreTerrain';
import type { HarbourMaterialPalette } from './harbourMaterials';
import { queryIslandRiver } from './islandRiver';

/**
 * Defines the organic multi-lobe 360-degree footprint of Paradise Island.
 * Each lobe is [centerX, centerZ, radiusX, radiusZ, rotRad].
 * Together they tightly enclose all 10 playable destinations while curving
 * naturally around the back (North), West, East, and South coastlines so the
 * island ends gracefully in cliffs, sandy coves, and turquoise-to-deep ocean
 * with ZERO flat or rectangular cut-off edges.
 */
interface IslandLobe {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

const ISLAND_LOBES: IslandLobe[] = [
  // 1. Island Arrival Harbour & South Headlands
  { cx: 0, cz: -8, rx: 46, rz: 28 },
  // 2. Palm Tree Resort central core
  { cx: 2, cz: -66, rx: 48, rz: 36 },
  // 3. Crystal Beach crescent & SW headland
  { cx: -76, cz: -34, rx: 42, rz: 32 },
  // 4. Island Viewpoint NW highland headland
  { cx: -86, cz: -94, rx: 38, rz: 32 },
  // 5. Waterfall Valley & Northern Mountain Peaks (ends naturally around Z ≈ -176!)
  { cx: -2, cz: -128, rx: 56, rz: 44 },
  // 6. Tropical Forest NE rainforest highland
  { cx: 60, cz: -116, rx: 44, rz: 38 },
  // 7. Horse Riding Trail eastern headland plateau
  { cx: 122, cz: -86, rx: 42, rz: 34 },
  // 8. Hidden Lagoon eastern cove & enclosing cliffs
  { cx: 112, cz: -40, rx: 32, rz: 26 },
  // 9. Beachside Restaurant SE rocky headland
  { cx: 74, cz: -14, rx: 28, rz: 22 },
  // 10. Sunset Pier SE headland
  { cx: 100, cz: 13, rx: 18, rz: 16 },
];

/**
 * Offshore sea-stack islets encircling Paradise Island (matching the reference map's
 * dramatic rocky islets with perched palms and crashing white surf).
 */
export interface OffshoreSeaStackDef {
  x: number;
  z: number;
  radius: number;
  height: number;
  palms: number;
  seed: number;
}

export const OFFSHORE_SEA_STACKS: OffshoreSeaStackDef[] = [
  // Existing hero islets preserved & enriched
  { x: -31.5, z: 31.0, radius: 7.5, height: 4.5, palms: 0, seed: 701 }, // Already has harbour palms
  { x: -109.0, z: -18.5, radius: 8.6, height: 7.2, palms: 0, seed: 702 }, // Already has CB palms
  { x: -128.0, z: -96.0, radius: 9.2, height: 8.8, palms: 3, seed: 703 },
  { x: -124.5, z: -72.0, radius: 8.0, height: 6.8, palms: 2, seed: 704 },
  { x: -116.5, z: -121.0, radius: 9.6, height: 9.2, palms: 3, seed: 705 },
  // NEW Northern / Back-Side Sea-Stacks & Reef Islets (frame the back of the island!)
  { x: -72.0, z: -158.0, radius: 10.5, height: 10.2, palms: 4, seed: 706 },
  { x: -34.0, z: -194.0, radius: 9.0, height: 8.4, palms: 3, seed: 707 },
  { x: 24.0, z: -198.0, radius: 11.0, height: 9.8, palms: 4, seed: 708 },
  { x: 84.0, z: -172.0, radius: 9.4, height: 8.2, palms: 3, seed: 709 },
  { x: 132.0, z: -144.0, radius: 8.8, height: 7.6, palms: 3, seed: 710 },
  // Eastern & South-Eastern offshore rock islets
  { x: 176.0, z: -92.0, radius: 9.5, height: 8.0, palms: 3, seed: 711 },
  { x: 162.0, z: -44.0, radius: 8.2, height: 6.6, palms: 2, seed: 712 },
  { x: 146.0, z: 34.0, radius: 7.8, height: 5.8, palms: 2, seed: 713 },
  // Southern outer reef rock islets
  { x: 46.0, z: 36.0, radius: 7.2, height: 5.0, palms: 2, seed: 714 },
  { x: -78.0, z: 22.0, radius: 8.4, height: 6.4, palms: 3, seed: 715 },
];

/**
 * Smooth minimum helper for organic coastline lobe union.
 */
function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/**
 * Evaluates a normalized signed radial metric around the complete Paradise Island:
 *  - < 1.0 : well inside the island landmass
 *  - ≈ 1.0 : natural organic coastline
 *  - > 1.0 : outer shallows -> deep seabed
 */
export function sampleIslandCoastMetric(x: number, z: number): number {
  let d = 9.0;
  for (let i = 0; i < ISLAND_LOBES.length; i++) {
    const l = ISLAND_LOBES[i];
    const ld = Math.hypot((x - l.cx) / l.rx, (z - l.cz) / l.rz);
    d = smin(d, ld, 0.26);
  }
  // Organic fractal-like coastline bays, coves, and headlands
  const coastNoise =
    Math.sin(x * 0.055 + z * 0.048) * 0.055 +
    Math.cos(x * 0.095 - z * 0.082) * 0.032 +
    Math.sin(x * 0.16 + z * 0.13) * 0.016;
  return d + coastNoise;
}

/**
 * Shapes the back (North) mountain peaks behind Waterfall Valley and ensures the
 * ENTIRE 360-degree island perimeter slopes naturally down through coastal cliffs,
 * rocky ledges, and sandy coves into the deep turquoise seabed — completely
 * eliminating all flat/cut-off rectangular terrain edges!
 */
export function applyIslandCoastlineEnding(x: number, z: number, rawY: number): number {
  let y = rawY;

  // 1. Sculpt dramatic lush volcanic/granite mountain peaks behind Waterfall Valley
  //    (matching Paradise Island reference map top center!)
  const peaks: [number, number, number, number, number][] = [
    [-26, -158, 22, 16, 28.5], // West Waterfall Twin Peak
    [6, -162, 24, 17, 32.0],   // Central Grand Emerald Peak
    [38, -154, 21, 16, 24.5],  // East Forest-Waterfall Peak
    [-58, -130, 22, 18, 21.0], // NW Ridge connecting Viewpoint & Waterfall Valley
    [76, -136, 20, 16, 17.5],  // NE Rainforest Crest
  ];
  for (let i = 0; i < peaks.length; i++) {
    const [px, pz, rx, rz, ph] = peaks[i];
    const dp = Math.hypot((x - px) / rx, (z - pz) / rz);
    if (dp < 1.15) {
      const t = Math.max(0, 1.0 - dp / 1.15);
      const crag =
        Math.sin(x * 0.19 + z * 0.15) * 1.45 +
        Math.cos(x * 0.31 - z * 0.24) * 0.95 +
        Math.sin(x * 0.46 + z * 0.39) * 0.45;
      const peakH = -1.2 + Math.pow(t, 1.18) * ph + crag * t;
      y = Math.max(y, peakH);
    }
  }

  // 2. Smooth 360-degree Island Coastline Drop-Off Envelope
  //    Inside metric <= 0.92: 100% original playable terrain (zero disruption to any path!)
  //    Between 0.92 .. 1.24: organic coastal cliffs & sandy cove slopes down to deep seabed (-3.1m)
  const coastM = sampleIslandCoastMetric(x, z);
  if (coastM > 0.92) {
    const dropT = THREE.MathUtils.smoothstep(coastM, 0.92, 1.24);
    // Natural rocky shelf / sandy beach shoulder on the outer rim before dropping into sea
    const coveShelf = Math.sin(x * 0.08 - z * 0.09) * 0.35;
    const seabedY = -3.1 + coveShelf * (1.0 - dropT);
    // Steeper cliff profile on tall mountain backs, gentler sandy slope on low shores
    const shapedT = y > 6.0 ? Math.pow(dropT, 0.78) : Math.pow(dropT, 1.08);
    y = THREE.MathUtils.lerp(y, seabedY, shapedT);
  }

  // 3. Raise Offshore Sea-Stack Islets out of the surrounding seabed
  for (let i = 0; i < OFFSHORE_SEA_STACKS.length; i++) {
    const s = OFFSHORE_SEA_STACKS[i];
    const ds = Math.hypot((x - s.x) / s.radius, (z - s.z) / s.radius);
    if (ds < 1.2) {
      const t = Math.max(0, 1.0 - ds / 1.2);
      const crag = Math.sin(x * 0.35 + s.seed) * 0.65 + Math.cos(z * 0.38 - s.seed) * 0.55;
      const stackH = -2.2 + Math.pow(t, 1.15) * (s.height + 1.8) + crag * t;
      y = Math.max(y, stackH);
    }
  }

  return y;
}

/**
 * Colors the newly sculpted northern/back beaches, coastal cliffs, and deep seabed
 * for vertices outside the 10 inner destinations' custom colorers.
 */
export function sampleOuterCoastTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  const coastM = sampleIslandCoastMetric(x, z);
  if (coastM <= 0.94 && z > -152) return false;

  const cDeepSeabed = new THREE.Color(0x0c4b68);
  const cTurquoiseShoal = new THREE.Color(0x3ec8be);
  const cWetSand = new THREE.Color(0xc2a375);
  const cWarmSand = new THREE.Color(0xead6b0);
  const cEmeraldGrass = new THREE.Color(0x2f6e28);
  const cDeepRainforest = new THREE.Color(0x1c4b1e);
  const cCoastalRock = new THREE.Color(0x6e6961);
  const cMossyPeak = new THREE.Color(0x2a5c27);

  const n = Math.sin(x * 0.14 + z * 0.12) * 0.5 + 0.5;
  if (y < -1.2) {
    const t = THREE.MathUtils.clamp((y + 3.0) / 1.8, 0, 1);
    out.copy(cDeepSeabed).lerp(cTurquoiseShoal, t);
  } else if (y < -0.05) {
    const t = THREE.MathUtils.clamp((y + 1.2) / 1.15, 0, 1);
    out.copy(cTurquoiseShoal).lerp(cWetSand, t * 0.85);
  } else if (y < 1.15) {
    const t = THREE.MathUtils.clamp((y + 0.05) / 1.2, 0, 1);
    out.copy(cWetSand).lerp(cWarmSand, t);
  } else if (y < 4.5) {
    const t = THREE.MathUtils.clamp((y - 1.15) / 3.35, 0, 1);
    out.copy(cWarmSand).lerp(cEmeraldGrass, Math.min(1, t * 1.4));
  } else if (y < 15.0) {
    out.copy(cEmeraldGrass).lerp(cDeepRainforest, n * 0.72);
  } else {
    const rockT = THREE.MathUtils.clamp((y - 15.0) / 14.0, 0.15, 0.82);
    out.copy(cMossyPeak).lerp(cCoastalRock, rockT * (0.65 + n * 0.35));
  }
  return true;
}

/**
 * Enhances the main island terrain MeshStandardMaterial with world-space triplanar
 * cliff strata, slope-driven volcanic rock outcrops, rich tropical foliage micro-mottling,
 * wet shoreline darkening, and natural valley ambient occlusion so the entire island
 * looks crisp, organic, and photorealistic from both Aerial View and ground level!
 */
export function createRealisticIslandTerrainMaterial(
  mats: HarbourMaterialPalette
): THREE.MeshStandardMaterial {
  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: mats.terrainDetailTex,
    bumpMap: mats.terrainDetailTex,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.02,
  });

  terrainMat.customProgramCacheKey = () => 'paradise_island_realistic_terrain_v2';

  terrainMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;

        float tHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }
        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float tFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 3; i++) {
            v += a * tNoise(p);
            p = r * p * 2.05;
            a *= 0.5;
          }
          return v;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 wp = vTerrainWorldPos;
          vec3 wn = normalize(vTerrainWorldNormal);
          float slope = 1.0 - clamp(wn.y, 0.0, 1.0);

          // Multi-scale world-space organic detail (breaks up flat vertex-color slabs!)
          float macroN = tFbm(wp.xz * 0.055);
          float midN = tFbm(wp.xz * 0.22);
          float microN = tNoise(wp.xz * 1.15);

          // 1. Richer tropical foliage depth on sunlit/shaded grass & jungle hills
          float isGreen = smoothstep(0.03, 0.14, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
          vec3 deepEmerald = vec3(0.08, 0.24, 0.09);
          vec3 warmOlive = vec3(0.24, 0.38, 0.13);
          vec3 foliageVar = mix(deepEmerald, warmOlive, clamp(macroN * 0.7 + midN * 0.35, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.84, foliageVar, 0.34), isGreen);

          // Subtle dappled canopy shadow mottling on hills & interior terrain
          float dapple = mix(0.86, 1.10, midN * 0.72 + microN * 0.28);
          diffuseColor.rgb *= mix(1.0, dapple, isGreen * 0.85);

          // 2. Slope-driven stratified tropical volcanic/limestone cliffs!
          float cliffMask = smoothstep(0.16, 0.44, slope) * smoothstep(-0.2, 1.2, wp.y);
          float strata = sin(wp.y * 2.4 + macroN * 4.5 + midN * 2.0) * 0.5 + 0.5;
          vec3 darkGranite = vec3(0.20, 0.19, 0.18);
          vec3 warmCliff = vec3(0.44, 0.40, 0.34);
          vec3 mossTint = vec3(0.16, 0.30, 0.13);
          vec3 rockCol = mix(darkGranite, warmCliff, strata * 0.65 + microN * 0.35);
          // Moss clings to upper ledges of cliffs
          float cliffMoss = smoothstep(0.55, 0.86, wn.y + macroN * 0.28) * smoothstep(2.0, 12.0, wp.y);
          rockCol = mix(rockCol, mossTint, cliffMoss * 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, cliffMask * 0.88);

          // 3. Wet shoreline darkening & crisp powdery sand grain right near sea level
          float wetBand = (1.0 - smoothstep(-0.25, 0.58, wp.y)) * smoothstep(-1.1, -0.1, wp.y);
          diffuseColor.rgb *= mix(1.0, 0.76, wetBand * 0.65);

          // 4. Subtle sandy-reef grain on shallow submerged seabed (y < 0)
          float underWater = 1.0 - smoothstep(-0.5, 0.05, wp.y);
          vec3 reefSand = mix(vec3(0.14, 0.46, 0.48), vec3(0.42, 0.74, 0.68), midN);
          diffuseColor.rgb = mix(diffuseColor.rgb, reefSand, underWater * 0.38);

          // 5. Fine surface grain across all terrain so close & aerial views stay crisp
          diffuseColor.rgb *= mix(0.93, 1.07, microN);
        }`
      );
  };

  return terrainMat;
}

export interface IslandCoastlineBuildResult {
  group: THREE.Group;
  update(elapsed: number): void;
}

/**
 * Builds the rich 360-degree Paradise Island backdrop & realism layer:
 * - Offshore sea-stack rock formations & perched coconut palms
 * - Northern/back coastal cliff outcrops framing the rounded island ending
 * - High-density GPU-instanced tropical rainforest canopy (320+ multi-tone crowns + blossoms)
 * - GPU-instanced coastal & ridge coconut palms (140+ palms)
 * - Scenic bobbing sailboats in the surrounding deep blue ocean
 * - Dreamy atmospheric cumulus clouds around the far ocean horizon
 */
export function buildIslandCoastlineAndCanopy(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number,
  sampleWalkableY: (x: number, z: number) => number | null
): IslandCoastlineBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIslandCoastlineAndCanopy';

  // Deterministic PRNG so layout is 100% reproducible
  let rngState = 48271;
  const rand = () => {
    rngState = (rngState * 16807) % 2147483647;
    return (rngState - 1) / 2147483646;
  };

  // =========================================================================
  // 1. OFFSHORE SEA-STACKS & BACK-SIDE COASTAL CLIFF OUTCROPS
  // =========================================================================
  const rocksGroup = new THREE.Group();
  rocksGroup.name = 'OuterSeaStacksAndBackCliffs';

  // Sculpted cliff boulders on all new offshore sea-stacks
  for (let i = 0; i < OFFSHORE_SEA_STACKS.length; i++) {
    const s = OFFSHORE_SEA_STACKS[i];
    if (i < 2) continue; // Harbour & CB islets already have custom rocks
    const mainCliff = createSculptedCliffCluster(
      s.radius * 0.78,
      s.height * 0.92,
      s.seed,
      mats.cliffMat,
      true
    );
    mainCliff.position.set(s.x, -0.3, s.z);
    rocksGroup.add(mainCliff);

    const flank = createSculptedCliffCluster(
      s.radius * 0.48,
      s.height * 0.56,
      s.seed + 19,
      mats.mossRockMat,
      true
    );
    flank.position.set(s.x + s.radius * 0.34, -0.4, s.z - s.radius * 0.25);
    rocksGroup.add(flank);
  }

  // Dramatic rocky cliff clusters lining the back (North), NW, NE, and East coastlines
  const backCliffSites: [number, number, number, number][] = [
    // North mountain peak crags & northern shoreline cliffs
    [-46, -158, 7.5, 13.0],
    [-24, -168, 9.2, 16.5],
    [4, -172, 10.5, 18.0],
    [32, -166, 8.8, 15.0],
    [58, -154, 7.6, 12.2],
    [82, -142, 6.8, 10.4],
    [104, -126, 6.5, 9.2],
    // Back northern shoreline boulders meeting the surf
    [-68, -138, 5.4, 7.2],
    [-48, -170, 5.8, 7.8],
    [-12, -178, 6.2, 8.4],
    [22, -178, 6.0, 8.0],
    [54, -166, 5.6, 7.5],
    [88, -152, 5.2, 6.8],
    // Far-East Horse Riding Trail coastal cliff rim
    [156, -104, 6.2, 8.4],
    [164, -84, 6.4, 8.8],
    [156, -64, 5.8, 7.4],
    // NW Island Viewpoint northern cliff apron
    [-112, -104, 6.2, 9.4],
    [-98, -124, 6.4, 9.2],
    [-80, -132, 6.0, 8.6],
  ];
  for (let i = 0; i < backCliffSites.length; i++) {
    const [cx, cz, rad, h] = backCliffSites[i];
    const cy = Math.max(-0.6, sampleTerrainY(cx, cz) - h * 0.28);
    const cliff = createSculptedCliffCluster(rad, h, 820 + i * 13, mats.cliffMat, true);
    cliff.position.set(cx, cy, cz);
    rocksGroup.add(cliff);
  }
  group.add(rocksGroup);

  // =========================================================================
  // 2. HIGH-DENSITY GPU-INSTANCED TROPICAL RAINFOREST CANOPY (340+ TREES!)
  // =========================================================================
  const canopyPoints: { x: number; y: number; z: number; sc: number; shade: number }[] = [];
  const palmPoints: { x: number; y: number; z: number; sc: number; yaw: number }[] = [];

  // Scatter dense rainforest trees on all non-walkable hills, mountain slopes, and coastal rims
  for (let attempt = 0; attempt < 2200 && canopyPoints.length < 360; attempt++) {
    const x = -126 + rand() * 296; // [-126 .. +170]
    const z = -176 + rand() * 194; // [-176 .. +18]
    const coastM = sampleIslandCoastMetric(x, z);
    if (coastM > 1.03) continue;

    const y = sampleTerrainY(x, z);
    if (y < 1.35 || y > 28.0) continue;

    // Never block any walkable path, plaza, beach, building, or river channel!
    if (sampleWalkableY(x, z) !== null) continue;
    const rq = queryIslandRiver(x, z);
    if (rq && rq.signedEdgeDist < 2.2) continue;

    // Avoid Harbour central plaza/lagoon & Palm Tree Resort pool core
    if (Math.abs(x) < 28 && z > -36 && z < 16) continue;
    if (Math.abs(x) < 24 && z > -86 && z < -44) continue;
    // Keep Waterfall Valley plunge pools & main cascade sightlines open
    if (Math.abs(x) < 16 && z > -156 && z < -114) continue;

    // Maintain organic spacing
    let tooClose = false;
    for (let k = Math.max(0, canopyPoints.length - 60); k < canopyPoints.length; k++) {
      const p = canopyPoints[k];
      if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 11.5) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const isBackSlope = z < -126 || coastM > 0.84;
    const sc = (isBackSlope ? 1.05 : 0.82) + rand() * 0.95;
    canopyPoints.push({ x, y, z, sc, shade: rand() });
  }

  // Scatter coastal & ridge coconut palms around the back shoreline, sea-stacks, and hilltops
  for (let i = 0; i < OFFSHORE_SEA_STACKS.length; i++) {
    const s = OFFSHORE_SEA_STACKS[i];
    for (let p = 0; p < s.palms; p++) {
      const a = (p / Math.max(1, s.palms)) * Math.PI * 2 + s.seed;
      const r = s.radius * 0.24 * (0.4 + rand() * 0.6);
      const px = s.x + Math.cos(a) * r;
      const pz = s.z + Math.sin(a) * r;
      const py = sampleTerrainY(px, pz);
      if (py > 0.6) {
        palmPoints.push({ x: px, y: py - 0.15, z: pz, sc: 0.85 + rand() * 0.35, yaw: rand() * Math.PI * 2 });
      }
    }
  }
  for (let attempt = 0; attempt < 900 && palmPoints.length < 150; attempt++) {
    const x = -124 + rand() * 292;
    const z = -174 + rand() * 196;
    const coastM = sampleIslandCoastMetric(x, z);
    if (coastM > 1.04) continue;
    const y = sampleTerrainY(x, z);
    if (y < 0.7 || y > 22.0) continue;
    if (sampleWalkableY(x, z) !== null) continue;
    const rq = queryIslandRiver(x, z);
    if (rq && rq.signedEdgeDist < 1.8) continue;
    if (Math.abs(x) < 28 && z > -36 && z < 16) continue;
    if (Math.abs(x) < 16 && z > -156 && z < -114) continue;
    // Prefer coastal rim, ridges, and back coves for iconic tropical palm silhouettes
    if (coastM < 0.72 && z > -120 && rand() > 0.28) continue;

    palmPoints.push({
      x,
      y: y - 0.14,
      z,
      sc: 0.92 + rand() * 0.55,
      yaw: rand() * Math.PI * 2,
    });
  }

  // Build InstancedMesh for Rainforest Tree Trunks & Multi-Lobe Organic Canopy Crowns
  if (canopyPoints.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.6, 6);
    trunkGeo.translate(0, 1.8, 0);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.darkTeak, canopyPoints.length);

    // Sculpted organic canopy crown geometry (displaced icosahedron)
    const crownGeo = new THREE.IcosahedronGeometry(2.15, 2);
    const cPos = crownGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const vz = cPos.getZ(i);
      const disp = 1.0 + Math.sin(vx * 2.4 + vy * 2.1) * 0.14 + Math.cos(vz * 2.6 - vx * 1.9) * 0.12;
      cPos.setXYZ(i, vx * disp, vy * disp * 0.76, vz * disp);
    }
    crownGeo.computeVertexNormals();

    const crownMat = mats.tropicalBushMat.clone();
    crownMat.color.setHex(0xffffff);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, canopyPoints.length * 2);

    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color(0x286624), // Deep tropical emerald
      new THREE.Color(0x367d2a), // Sunlit jungle green
      new THREE.Color(0x1f5221), // Shaded rainforest canopy
      new THREE.Color(0x4b8f2e), // Warm olive sunlit crown
      new THREE.Color(0x2d722c), // Lush mid-green
      new THREE.Color(0xd95638), // Occasional tropical flame-tree accent (matches ref map!)
    ];
    const tmpColor = new THREE.Color();

    for (let i = 0; i < canopyPoints.length; i++) {
      const pt = canopyPoints[i];
      dummy.position.set(pt.x, pt.y - 0.25, pt.z);
      dummy.rotation.set(0, pt.shade * Math.PI * 2, (pt.shade - 0.5) * 0.12);
      dummy.scale.set(pt.sc, pt.sc, pt.sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      // Main upper crown
      dummy.position.set(pt.x, pt.y + 3.1 * pt.sc, pt.z);
      dummy.rotation.set(0, pt.shade * 6.28, 0);
      dummy.scale.set(pt.sc * 1.12, pt.sc * 0.92, pt.sc * 1.08);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2, dummy.matrix);

      const isFlame = pt.shade > 0.945;
      tmpColor.copy(isFlame ? palette[5] : palette[Math.floor(pt.shade * 5) % 5]);
      crownInst.setColorAt(i * 2, tmpColor);

      // Secondary offset foliage lobe for natural multi-tiered silhouette
      const offA = pt.shade * Math.PI * 4;
      dummy.position.set(
        pt.x + Math.cos(offA) * 1.15 * pt.sc,
        pt.y + 2.35 * pt.sc,
        pt.z + Math.sin(offA) * 1.15 * pt.sc
      );
      dummy.scale.set(pt.sc * 0.86, pt.sc * 0.74, pt.sc * 0.86);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i * 2 + 1, dummy.matrix);
      tmpColor.multiplyScalar(0.88);
      crownInst.setColorAt(i * 2 + 1, tmpColor);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, crownInst);
  }

  // Build InstancedMesh for Coastal & Ridge Coconut Palms (1 trunk + 7 arched fronds per palm)
  if (palmPoints.length > 0) {
    const curvePts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.24, 2.1, 0),
      new THREE.Vector3(0.62, 4.3, 0),
      new THREE.Vector3(0.92, 6.2, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const pTrunkGeo = new THREE.TubeGeometry(curve, 10, 0.19, 7, false);
    const tp = pTrunkGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < tp.count; v++) {
      const frac = THREE.MathUtils.clamp(tp.getY(v) / 6.2, 0, 1);
      const ctr = curve.getPoint(frac);
      const taper = THREE.MathUtils.lerp(1.22, 0.54, frac);
      tp.setX(v, ctr.x + (tp.getX(v) - ctr.x) * taper);
      tp.setZ(v, ctr.z + (tp.getZ(v) - ctr.z) * taper);
    }
    pTrunkGeo.computeVertexNormals();

    const pFrondGeo = new THREE.PlaneGeometry(2.1, 4.2, 3, 6);
    pFrondGeo.translate(0, 2.1, 0);
    const fp = pFrondGeo.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < fp.count; v++) {
      const fx = fp.getX(v);
      const fy = fp.getY(v);
      const ft = fy / 4.2;
      fp.setXYZ(v, fx, fy * 0.92, Math.pow(ft, 1.85) * 1.62 + Math.abs(fx) * 0.15);
    }
    pFrondGeo.computeVertexNormals();

    const frondsPerPalm = 7;
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, mats.palmBarkMat, palmPoints.length);
    const pFrondInst = new THREE.InstancedMesh(
      pFrondGeo,
      mats.palmFrondMat,
      palmPoints.length * frondsPerPalm
    );

    const dummy = new THREE.Object3D();
    const tipLocal = curvePts[3];
    const tipWorld = new THREE.Vector3();
    const frondObj = new THREE.Object3D();
    frondObj.rotation.order = 'YXZ';

    for (let i = 0; i < palmPoints.length; i++) {
      const pt = palmPoints[i];
      dummy.position.set(pt.x, pt.y, pt.z);
      dummy.rotation.set(0, pt.yaw, 0);
      dummy.scale.setScalar(pt.sc);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(i, dummy.matrix);

      tipWorld.copy(tipLocal).applyMatrix4(dummy.matrix);
      for (let f = 0; f < frondsPerPalm; f++) {
        const isUpper = f >= 5;
        const fa = pt.yaw + (f / frondsPerPalm) * Math.PI * 2 + (isUpper ? 0.45 : 0);
        frondObj.position.copy(tipWorld);
        frondObj.rotation.set(isUpper ? 0.56 : 0.98, fa, 0);
        frondObj.scale.setScalar(pt.sc * (isUpper ? 0.85 : 1.05));
        frondObj.updateMatrix();
        pFrondInst.setMatrixAt(i * frondsPerPalm + f, frondObj.matrix);
      }
    }
    pTrunkInst.instanceMatrix.needsUpdate = true;
    pFrondInst.instanceMatrix.needsUpdate = true;
    group.add(pTrunkInst, pFrondInst);
  }

  // =========================================================================
  // 3. SCENIC SAILBOATS & YACHTS IN THE SURROUNDING DEEP BLUE OCEAN
  // =========================================================================
  const sailboats: { grp: THREE.Group; baseY: number; phase: number }[] = [];
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.35, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a4a8a, roughness: 0.45, metalness: 0.12 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const boatSites: [number, number, number, number][] = [
    [-74, 48, 0.55, 1.15],  // SW approaching harbour (matches ref map bottom-left!)
    [152, 46, -0.78, 1.1],  // SE sailboat near Sunset Pier (matches ref map bottom-right!)
    [-132, -142, 0.92, 1.05], // NW distant sailboat behind Island Viewpoint
    [138, -162, -1.15, 1.0], // NE distant sailboat behind Tropical Forest
  ];

  for (let i = 0; i < boatSites.length; i++) {
    const [bx, bz, rotY, sc] = boatSites[i];
    const bGrp = new THREE.Group();
    bGrp.position.set(bx, 0.14, bz);
    bGrp.rotation.y = rotY;
    bGrp.scale.setScalar(sc);

    // Tapered boat hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 6.2), hullMat);
    hull.position.y = 0.28;
    bGrp.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.4, 4), hullMat);
    bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    bow.scale.set(1.0, 1.0, 0.42);
    bow.position.set(0, 0.3, 4.1);
    bGrp.add(bow);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.22, 6.1), trimMat);
    stripe.position.y = 0.52;
    bGrp.add(stripe);

    // Mast & triangular mainsail
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 7.6, 6), mats.warmTimber);
    mast.position.set(0, 4.2, 0.4);
    bGrp.add(mast);

    const sailShape = new THREE.Shape();
    sailShape.moveTo(0, 0);
    sailShape.lineTo(0, 6.4);
    sailShape.lineTo(-3.4, 0.4);
    sailShape.closePath();
    const sailGeo = new THREE.ShapeGeometry(sailShape);
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.rotation.y = Math.PI / 2 + 0.18;
    sail.position.set(0, 1.25, 0.4);
    bGrp.add(sail);

    // Trailing white foam wake
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 13.0), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, -0.04, -8.8);
    bGrp.add(wake);

    group.add(bGrp);
    sailboats.push({ grp: bGrp, baseY: 0.14, phase: i * 1.9 });
  }

  // =========================================================================
  // 4. SOFT TROPICAL HORIZON CUMULUS CLOUD RING (matches reference map!)
  // =========================================================================
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'TropicalHorizonClouds';
  const cloudGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdceeff,
    emissiveIntensity: 0.28,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });

  const cloudRingCount = 16;
  const centerX = 10;
  const centerZ = -64;
  for (let i = 0; i < cloudRingCount; i++) {
    const ang = (i / cloudRingCount) * Math.PI * 2 + 0.22;
    const dist = 285 + (i % 3) * 34;
    const cx = centerX + Math.cos(ang) * dist;
    const cz = centerZ + Math.sin(ang) * dist;
    const cy = 24 + (i % 4) * 6;
    const cluster = new THREE.Group();
    cluster.position.set(cx, cy, cz);
    cluster.rotation.y = -ang;

    const puffs = 4;
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      const px = (p - 1.5) * 14 + (p % 2) * 3;
      const py = p === 1 || p === 2 ? 4.5 : 0;
      const rx = 18 + (p === 1 ? 8 : 0);
      const ry = 7.5 + (p === 2 ? 3.5 : 0);
      const rz = 13 + (p % 2) * 4;
      puff.position.set(px, py, (p % 2 - 0.5) * 6);
      puff.scale.set(rx, ry, rz);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
  }
  group.add(cloudGroup);

  return {
    group,
    update(elapsed: number) {
      for (let i = 0; i < sailboats.length; i++) {
        const b = sailboats[i];
        b.grp.position.y = b.baseY + Math.sin(elapsed * 1.35 + b.phase) * 0.14;
        b.grp.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.045;
        b.grp.rotation.x = Math.cos(elapsed * 0.95 + b.phase) * 0.025;
      }
      cloudGroup.rotation.y = elapsed * 0.0025;
    },
  };
}
