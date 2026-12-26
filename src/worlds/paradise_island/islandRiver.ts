import * as THREE from 'three';
import type { HarbourMaterialPalette } from './harbourMaterials';

export interface RiverSample {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  halfWidth: number;
  slope: number;
  t: number; // 0 = source, 1 = mouth/confluence
}

export interface RiverBranchDef {
  id: string;
  samples: RiverSample[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Control points [x, waterY, z, halfWidth] for the continuous Paradise Island
 * Waterfall-to-Sea River System:
 *
 * Stage A: Waterfall Valley Lower Plunge Pool (0, 1.65, -120.5)
 * Stage B: Flowing under Small Stream Bridge (17.6, 1.59, -114.2)
 * Stage C: Main River curving SE under wf_south_east_entrance crossing (19.8, 1.54, -106.2)
 * Stage D: Flowing between Palm Tree Resort (west) and Tropical Forest (east) (34..39, -91..-59)
 * Stage E: Continuing East-Southeast through Horse Riding Trail under HRT_STREAM_BRIDGE (108.0, 0.86, -72.0)
 * Stage F: Flowing South between Hidden Lagoon (east) and Beachside Restaurant (west) under HL_SW_WOODEN_BRIDGE (99.7, 0.30, -27.8)
 * Stage G: Natural River Mouth widening smoothly into the turquoise sea (108.8, 0.02, 5.2)
 */
const MAIN_RIVER_CTRL: [number, number, number, number][] = [
  // Stage A — Waterfall Valley Lower Pool outflow
  [4.5, 1.64, -118.4, 3.8],
  [11.2, 1.62, -116.5, 3.3],
  // Stage B — Directly under Waterfall Valley Small Stream Bridge (13..22.8, -115.6..-113)
  [17.6, 1.59, -114.2, 3.0],
  // Stage C — Outgoing Main River passing under elevated SE stone path (Y=2.98)
  [20.2, 1.54, -106.5, 3.1],
  [26.8, 1.46, -99.8, 3.4],
  // Stage D — Between Palm Tree Resort (east edge x<=25) & Tropical Forest (x>=42)
  [34.2, 1.38, -91.5, 3.8],
  [37.4, 1.29, -80.0, 4.0],
  [38.8, 1.20, -68.0, 4.0],
  [41.5, 1.13, -59.5, 3.8],
  // Stage E — Sweeping East-Southeast across the valley into Horse Riding Trail
  [54.5, 1.07, -60.5, 3.7],
  [69.5, 1.01, -64.8, 3.6],
  [84.5, 0.95, -69.5, 3.5],
  [97.5, 0.90, -72.0, 3.4],
  // Directly under Horse Riding Trail Wooden Stream Bridge (center 108, -72, deck Y=4.25..4.81)
  [108.0, 0.86, -72.0, 3.2],
  // Stage F — Flowing South between Hidden Lagoon (east) and Beachside Restaurant (west)
  [104.2, 0.72, -61.8, 3.3],
  [99.2, 0.56, -50.2, 3.4],
  [97.6, 0.42, -38.8, 3.4],
  // Directly under Hidden Lagoon SW Wooden Bridge (95.2..-28.8 -> 104.2..-26.8, deck Y=2.65..3.01)
  [99.7, 0.30, -27.8, 3.3],
  // Stage G — Natural Estuary & River Mouth opening into the Turquoise Ocean (Y=0.02)
  [101.6, 0.18, -19.2, 4.1],
  [104.0, 0.10, -10.8, 5.2],
  [106.5, 0.04, -2.5, 6.6],
  [109.2, 0.02, 5.5, 8.2],
];

/**
 * Tropical Forest Tributary — seamlessly connects Tropical Forest's Lower Stream Pool
 * (47.2, 1.72, -104.2) down into the Main River confluence at (34.8, 1.38, -91.5).
 */
const FOREST_TRIBUTARY_CTRL: [number, number, number, number][] = [
  [47.2, 1.70, -104.0, 2.8],
  [43.8, 1.59, -99.8, 2.5],
  [39.5, 1.48, -95.8, 2.5],
  [34.8, 1.38, -91.5, 2.8],
];

/**
 * Palm Tree Resort Garden Stream Branch — branches from the Main River at (38.2, 1.20, -67.5),
 * winds gently through Palm Tree Resort's southern garden channel under the South Entrance
 * Arched Bridge (0.0, -40.4, deck Y=2.15..2.73), and feeds the Harbour Central Lagoon (0, -30.5).
 */
const RESORT_CHANNEL_CTRL: [number, number, number, number][] = [
  [38.2, 1.20, -67.5, 2.5],
  [33.8, 1.08, -54.5, 2.4],
  [26.5, 0.96, -44.2, 2.4],
  [16.0, 0.84, -40.6, 2.4],
  // Directly under Palm Tree Resort South Entrance Arched Bridge (Z = -40.4)
  [4.5, 0.74, -40.4, 2.6],
  [-4.5, 0.66, -40.4, 2.6],
  // Curves gently south beneath north_lagoon_loop (0, 1.86, -35.4) into Harbour Lagoon
  [-2.0, 0.44, -35.4, 2.4],
  [0.0, 0.24, -30.2, 2.8],
];

function buildRiverBranch(
  id: string,
  ctrl: [number, number, number, number][],
  steps: number
): RiverBranchDef {
  const vecs = ctrl.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.45);
  const widths = ctrl.map((c) => c[3]);

  const samples: RiverSample[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const tx = tan.x / len;
    const tz = tan.z / len;

    // Interpolate halfWidth along control points
    const fIdx = t * (widths.length - 1);
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(widths.length - 1, i0 + 1);
    const frac = fIdx - i0;
    const halfWidth = THREE.MathUtils.lerp(widths[i0], widths[i1], frac);

    const slope = Math.max(0, -tan.y / len);
    samples.push({ x: p.x, y: p.y, z: p.z, tx, tz, halfWidth, slope, t });

    const pad = halfWidth + 5.5;
    if (p.x - pad < minX) minX = p.x - pad;
    if (p.x + pad > maxX) maxX = p.x + pad;
    if (p.z - pad < minZ) minZ = p.z - pad;
    if (p.z + pad > maxZ) maxZ = p.z + pad;
  }

  return { id, samples, minX, maxX, minZ, maxZ };
}

export const ISLAND_RIVER_BRANCHES: RiverBranchDef[] = [
  buildRiverBranch('main_river', MAIN_RIVER_CTRL, 140),
  buildRiverBranch('forest_tributary', FOREST_TRIBUTARY_CTRL, 28),
  buildRiverBranch('resort_channel', RESORT_CHANNEL_CTRL, 64),
];

export interface RiverQueryResult {
  branchId: string;
  distFromCenter: number;
  signedEdgeDist: number; // < 0 inside water, > 0 on bank
  waterY: number;
  halfWidth: number;
  t: number;
}

/**
 * Fast closest-point query against all Paradise Island river branches.
 * Uses per-branch AABB early-out for crisp terrain generation & nav performance.
 */
export function queryIslandRiver(x: number, z: number): RiverQueryResult | null {
  let best: RiverQueryResult | null = null;
  let bestSigned = Infinity;

  for (let b = 0; b < ISLAND_RIVER_BRANCHES.length; b++) {
    const br = ISLAND_RIVER_BRANCHES[b];
    if (x < br.minX || x > br.maxX || z < br.minZ || z > br.maxZ) continue;

    const s = br.samples;
    for (let i = 0; i < s.length - 1; i++) {
      const a = s[i];
      const c = s[i + 1];
      const dx = c.x - a.x;
      const dz = c.z - a.z;
      const lenSq = dx * dx + dz * dz || 1e-6;
      const u = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lenSq, 0, 1);
      const px = a.x + dx * u;
      const pz = a.z + dz * u;
      const dist = Math.hypot(x - px, z - pz);
      const hw = THREE.MathUtils.lerp(a.halfWidth, c.halfWidth, u);
      const signed = dist - hw;
      if (signed < bestSigned) {
        bestSigned = signed;
        best = {
          branchId: br.id,
          distFromCenter: dist,
          signedEdgeDist: signed,
          waterY: THREE.MathUtils.lerp(a.y, c.y, u),
          halfWidth: hw,
          t: THREE.MathUtils.lerp(a.t, c.t, u),
        };
      }
    }
  }

  return bestSigned < 5.2 ? best : null;
}

/**
 * Returns true if (x, z) lies inside the active flowing river water surface.
 * Used as a realistic water boundary so Sishna cannot walk across deep river water
 * unless she is on a bridge deck (which is checked prior to this boundary).
 */
export function isPointInIslandRiverWater(x: number, z: number): boolean {
  const q = queryIslandRiver(x, z);
  if (!q) return false;
  // Slightly inset so bank edges remain walkable and inviting
  return q.signedEdgeDist < -0.25;
}

/**
 * Smoothly carves the continuous riverbed and natural sloped riverbanks into the
 * Paradise Island terrain mesh so water NEVER clips through solid ground and
 * NEVER floats above empty air.
 */
export function blendIslandRiverTerrainY(x: number, z: number, baseY: number): number {
  const q = queryIslandRiver(x, z);
  if (!q) return baseY;

  // Inside riverbed & sloped bank transition (up to 4.2m outside water edge)
  if (q.signedEdgeDist > 4.2) return baseY;

  // Deepest at center, gently rising to waterY + 0.45 at outer bank rim
  const depthFactor = 1.0 - THREE.MathUtils.smoothstep(q.signedEdgeDist, -q.halfWidth * 0.45, 0.35);
  const bankFactor = 1.0 - THREE.MathUtils.smoothstep(q.signedEdgeDist, -0.2, 4.2);

  // Target riverbed is 0.85m below waterY in the main channel (shallower near mouth)
  const channelDepth = q.branchId === 'main_river' && q.t > 0.85 ? 0.65 : 0.92;
  const targetBedY = q.waterY - channelDepth;
  const bankShoulderY = Math.min(baseY, q.waterY + 0.55);

  const carved = THREE.MathUtils.lerp(bankShoulderY, targetBedY, depthFactor);
  // Only carve downward (never create artificial levees that block nearby paths!)
  const blended = THREE.MathUtils.lerp(baseY, carved, bankFactor);
  return Math.min(baseY, blended);
}

/**
 * Applies realistic wet riverbank pebbles, damp dark soil, and shallow turquoise
 * riverbed vertex coloring along the entire Waterfall-to-Sea river system.
 */
export function sampleIslandRiverTerrainColor(
  x: number,
  z: number,
  y: number,
  out: THREE.Color
): boolean {
  const q = queryIslandRiver(x, z);
  if (!q || q.signedEdgeDist > 2.6) return false;

  const cRiverbed = new THREE.Color(0x3ba8a4);
  const cWetStone = new THREE.Color(0x525d56);
  const cBankSand = new THREE.Color(0xcab690);
  const cMossBank = new THREE.Color(0x386e2e);

  if (q.signedEdgeDist < 0.0 || y < q.waterY - 0.05) {
    // Submerged riverbed: turquoise sand & wet pebbles
    const depth = THREE.MathUtils.clamp((q.waterY - y) / 0.85, 0, 1);
    out.copy(cWetStone).lerp(cRiverbed, 0.35 + depth * 0.55);
    return true;
  }

  // Wet shoreline & riverbank transition (0 .. 2.6m from water edge)
  const bankT = THREE.MathUtils.clamp(q.signedEdgeDist / 2.6, 0, 1);
  if (q.branchId === 'main_river' && q.t > 0.82) {
    // Coastal river mouth transitions to warm wet beach sand
    out.copy(cWetStone).lerp(cBankSand, bankT);
  } else {
    out.copy(cWetStone).lerp(cMossBank, bankT);
  }
  return true;
}

/**
 * Lightweight WebGL2 animated flowing river water shader with directional current,
 * dual-layer scrolling ripples, shoreline foam, rapids highlights, and mouth blending.
 */
export function createIslandRiverWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x4be6dc) },
      uDeepColor: { value: new THREE.Color(0x0f8fa8) },
      uFoamColor: { value: new THREE.Color(0xeefeff) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSlope;
      varying vec3 vWorldPos;
      attribute float aSlope;
      void main() {
        vUv = uv;
        vSlope = aSlope;
        vec3 p = position;
        // Subtle animated surface ripples moving downstream along UV.y
        float wave = sin(uv.y * 2.4 - uTime * 3.4 + uv.x * 5.0) * 0.025
                   + cos(uv.y * 4.2 - uTime * 4.8 - uv.x * 3.5) * 0.015;
        p.y += wave;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying float vSlope;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        // vUv.x: 0..1 across river width, vUv.y: arc length in meters downstream
        float edgeDist = min(vUv.x, 1.0 - vUv.x) * 2.0; // 0 at banks, 1 at center

        // Dual-layer downstream current flow
        vec2 flow1 = vec2(vUv.x * 3.2, vUv.y * 0.36 - uTime * 0.72);
        vec2 flow2 = vec2(vUv.x * 5.6 + 1.3, vUv.y * 0.62 - uTime * 1.18);
        float n1 = noise(flow1 * 2.4);
        float n2 = noise(flow2 * 3.1);
        float ripple = n1 * 0.6 + n2 * 0.4;

        // Shallow turquoise edges -> deeper cerulean center
        vec3 col = mix(uShallowColor, uDeepColor, smoothstep(0.08, 0.78, edgeDist));

        // Sunlit specular streaks along current lines
        float streak = smoothstep(0.66, 0.92, ripple);
        col += vec3(0.24, 0.34, 0.36) * streak;

        // Bank foam & whitewater rapids on steeper segments
        float bankFoam = (1.0 - smoothstep(0.0, 0.24, edgeDist)) * smoothstep(0.32, 0.72, n2);
        float rapidsFoam = clamp(vSlope * 8.0, 0.0, 0.65) * smoothstep(0.45, 0.78, ripple);
        float foam = clamp(bankFoam * 0.75 + rapidsFoam, 0.0, 0.85);
        col = mix(col, uFoamColor, foam);

        // Soft feathered bank alpha so water blends smoothly into wet riverbanks
        float alpha = smoothstep(0.0, 0.14, edgeDist) * (0.82 + foam * 0.14);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function buildRiverRibbonMesh(
  branch: RiverBranchDef,
  waterMat: THREE.ShaderMaterial
): THREE.Mesh {
  const s = branch.samples;
  const n = s.length;
  const acrossSegs = 6; // Smooth cross-section for animated vertex ripples
  const vertsPerRow = acrossSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const slopes: number[] = [];
  const indices: number[] = [];

  let arcLen = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) {
      arcLen += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z);
    }
    const nx = -s[i].tz;
    const nz = s[i].tx;
    // Slight width overhang (+0.35m) so edges tuck cleanly under sloped wet banks with zero gaps
    const hw = s[i].halfWidth + 0.35;

    for (let j = 0; j <= acrossSegs; j++) {
      const u = j / acrossSegs;
      const offset = (u * 2 - 1) * hw;
      positions.push(s[i].x + nx * offset, s[i].y, s[i].z + nz * offset);
      uvs.push(u, arcLen);
      slopes.push(s[i].slope);
    }

    if (i < n - 1) {
      for (let j = 0; j < acrossSegs; j++) {
        const a = i * vertsPerRow + j;
        const b = a + 1;
        const c = (i + 1) * vertsPerRow + j;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSlope', new THREE.Float32BufferAttribute(slopes, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, waterMat);
  mesh.name = `IslandRiver_${branch.id}`;
  mesh.renderOrder = 2;
  return mesh;
}

export interface IslandRiverBuildResult {
  group: THREE.Group;
  riverWaterMat: THREE.ShaderMaterial;
}

/**
 * Builds the complete, continuous Waterfall-to-Sea 3D River System:
 * - Animated flowing water ribbons for Main River, Tropical Forest Tributary & Palm Tree Resort Garden Channel
 * - Rustic timber bridge supports & guardrails where wf_south_east_entrance crosses above the outflow river
 * - Instanced mossy riverbank boulders, partially submerged stream rocks & river-mouth surf foam
 */
export function buildIslandRiverSystem(
  mats: HarbourMaterialPalette,
  sampleTerrainY: (x: number, z: number) => number
): IslandRiverBuildResult {
  const group = new THREE.Group();
  group.name = 'ParadiseIsland_ContinuousRiverSystem';

  const riverWaterMat = createIslandRiverWaterShader();

  // 1. Continuous flowing water ribbons for all 3 connected river branches
  for (const branch of ISLAND_RIVER_BRANCHES) {
    group.add(buildRiverRibbonMesh(branch, riverWaterMat));
  }

  // 2. Rustic timber bridge pilings & guardrails supporting wf_south_east_entrance
  //    where the Main River passes cleanly underneath at (19.6, Y=1.54 -> path Y=2.98, -106.5)
  const crossingGroup = new THREE.Group();
  crossingGroup.name = 'RiverCrossing_SEPathBridgeSupports';
  const cX = 18.2;
  const cZ = -104.2;
  const cY = 2.98;
  const pathAngle = Math.atan2(22.8 - 13.4, -113.0 - -97.8);
  crossingGroup.position.set(cX, cY, cZ);
  crossingGroup.rotation.y = pathAngle;

  for (const side of [-1, 1]) {
    const sx = side * 1.72;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 7.6), mats.darkTeak);
    rail.position.set(sx, 0.88, 0);
    crossingGroup.add(rail);

    const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 7.6), mats.warmTimber);
    midRail.position.set(sx, 0.46, 0);
    crossingGroup.add(midRail);

    for (const pz of [-3.5, -1.2, 1.2, 3.5]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.0, 0.15), mats.darkTeak);
      post.position.set(sx, 0.44, pz);
      crossingGroup.add(post);

      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 2.6, 8), mats.darkTeak);
      piling.position.set(side * 1.48, -1.35, pz);
      crossingGroup.add(piling);
    }
  }
  group.add(crossingGroup);

  // 3. Instanced mossy riverbank rocks & partially submerged stream boulders (high detail, 2 draw calls!)
  const rockGeo = new THREE.DodecahedronGeometry(0.75, 1);
  const rockTransforms: { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler }[] = [];
  const reedTransforms: { pos: THREE.Vector3; scale: THREE.Vector3; rot: THREE.Euler }[] = [];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (const branch of ISLAND_RIVER_BRANCHES) {
    const s = branch.samples;
    const step = branch.id === 'main_river' ? 3 : 4;
    for (let i = 2; i < s.length - 2; i += step) {
      const pt = s[i];
      const nx = -pt.tz;
      const nz = pt.tx;

      // Skip directly under bridge decks so rocks never obstruct bridge pilings or paths
      const nearSmallBridge = Math.hypot(pt.x - 17.6, pt.z + 114.2) < 4.5;
      const nearHRTBridge = Math.hypot(pt.x - 108.0, pt.z + 72.0) < 4.8;
      const nearHLBridge = Math.hypot(pt.x - 99.7, pt.z + 27.8) < 4.5;
      const nearResortBridge = Math.hypot(pt.x, pt.z + 40.4) < 4.5;
      if (nearSmallBridge || nearHRTBridge || nearHLBridge || nearResortBridge) continue;

      for (const side of [-1, 1]) {
        if (rand() > 0.68) continue;
        const bankOff = pt.halfWidth + 0.15 + rand() * 0.95;
        const rx = pt.x + nx * side * bankOff;
        const rz = pt.z + nz * side * bankOff;
        const ry = Math.min(pt.y + 0.12, sampleTerrainY(rx, rz) + 0.05);
        const sc = 0.55 + rand() * 0.85;
        rockTransforms.push({
          pos: new THREE.Vector3(rx, ry, rz),
          scale: new THREE.Vector3(sc * (0.9 + rand() * 0.4), sc * (0.55 + rand() * 0.35), sc * (0.9 + rand() * 0.4)),
          rot: new THREE.Euler(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5),
        });

        // Riverbank tropical fern / reed tufts
        if (rand() > 0.42) {
          const fx = pt.x + nx * side * (bankOff + 0.45 + rand() * 0.5);
          const fz = pt.z + nz * side * (bankOff + 0.45 + rand() * 0.5);
          const fy = sampleTerrainY(fx, fz);
          if (fy > pt.y - 0.15) {
            const fsc = 0.65 + rand() * 0.65;
            reedTransforms.push({
              pos: new THREE.Vector3(fx, fy + fsc * 0.25, fz),
              scale: new THREE.Vector3(fsc, fsc * 0.72, fsc),
              rot: new THREE.Euler(0, rand() * Math.PI * 2, 0),
            });
          }
        }
      }

      // Occasional partially submerged river stepping boulder for rapids character
      if (branch.id === 'main_river' && i % 9 === 0 && pt.t < 0.88) {
        const subOff = (rand() - 0.5) * pt.halfWidth * 0.9;
        const sx = pt.x + nx * subOff;
        const sz = pt.z + nz * subOff;
        const sc = 0.45 + rand() * 0.45;
        rockTransforms.push({
          pos: new THREE.Vector3(sx, pt.y - 0.18, sz),
          scale: new THREE.Vector3(sc * 1.2, sc * 0.52, sc),
          rot: new THREE.Euler(0.1, rand() * Math.PI * 2, 0.1),
        });
      }
    }
  }

  const dummy = new THREE.Object3D();
  if (rockTransforms.length > 0) {
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.mossRockMat, rockTransforms.length);
    rockInst.name = 'IslandRiverBankRocks';
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockTransforms.length; i++) {
      dummy.position.copy(rockTransforms[i].pos);
      dummy.rotation.copy(rockTransforms[i].rot);
      dummy.scale.copy(rockTransforms[i].scale);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    group.add(rockInst);
  }

  if (reedTransforms.length > 0) {
    const reedGeo = new THREE.IcosahedronGeometry(0.58, 1);
    const reedInst = new THREE.InstancedMesh(reedGeo, mats.tropicalBushMat, reedTransforms.length);
    reedInst.name = 'IslandRiverBankReeds';
    for (let i = 0; i < reedTransforms.length; i++) {
      dummy.position.copy(reedTransforms[i].pos);
      dummy.rotation.copy(reedTransforms[i].rot);
      dummy.scale.copy(reedTransforms[i].scale);
      dummy.updateMatrix();
      reedInst.setMatrixAt(i, dummy.matrix);
    }
    reedInst.instanceMatrix.needsUpdate = true;
    group.add(reedInst);
  }

  // 4. Natural river-mouth foam halo where freshwater meets the turquoise sea
  const mouthFoamMat = new THREE.MeshBasicMaterial({
    color: 0xeaffff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mouthFoam = new THREE.Mesh(new THREE.RingGeometry(4.5, 9.6, 28, 1, -0.4, Math.PI * 1.2), mouthFoamMat);
  mouthFoam.rotation.x = -Math.PI / 2;
  mouthFoam.position.set(108.5, 0.05, 4.8);
  mouthFoam.renderOrder = 3;
  group.add(mouthFoam);

  return { group, riverWaterMat };
}
