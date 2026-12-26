import * as THREE from 'three';
import { EXPLORE_WORLDS, type ExploreWorldDef } from '../exploreCatalog';
import {
  createLightBridgeShader,
  createMoonTexture,
  createPlanetTexture,
  createPortalRingShader,
  createRealisticOceanShader,
  createRoadTexture,
  createSoftGlowSpriteTexture,
  createStripedTentTexture,
  createWaterfallShader,
} from './exploreShaders';
import {
  addBushCluster,
  addCanopyTree,
  addLushPalmTree,
  addWarmGlowBox,
  createArchedStoneBridge,
  createDetailedSailboat,
  createSculptedCliffCluster,
  createSculptedIsland,
  type ExploreTextures,
} from './exploreTerrain';
import { enhanceExploreUniversePortals } from './explorePortalProps';

export type { ExploreTextures };

export interface ProjectedWorldLabel {
  id: string;
  index: number;
  name: string;
  x: number;
  y: number;
  visible: boolean;
  scale: number;
}

export interface ExploreSceneHandle {
  group: THREE.Group;
  defaultCameraPosition: THREE.Vector3;
  defaultCameraTarget: THREE.Vector3;
  mapCameraPosition: THREE.Vector3;
  mapCameraTarget: THREE.Vector3;
  hitTargets: THREE.Object3D[];
  update(dt: number, elapsed: number): void;
  setHoveredWorld(worldId: string | null): void;
  setSelectedWorld(worldId: string | null): void;
  getWorldFocusCamera(worldId: string): { position: THREE.Vector3; target: THREE.Vector3 } | null;
  getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedWorldLabel[];
}

function configureRepeatingTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const cloned = tex.clone();
  cloned.needsUpdate = true;
  cloned.colorSpace = THREE.SRGBColorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  return cloned;
}

/**
 * Builds a detailed articulated Ferris wheel with A-frame stand, spoked double rim,
 * and dangling gondolas that stay upright as the wheel rotates.
 */
function createDetailedFerrisWheel(
  radius: number,
  rimColor: number,
  emissiveColor: number,
  gondolaCount: number
): { root: THREE.Group; wheel: THREE.Group; gondolas: THREE.Object3D[] } {
  const root = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: 0xe6dff0, roughness: 0.35, metalness: 0.65 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    emissive: emissiveColor,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffb844,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  // A-frame support legs
  const legH = radius * 1.18;
  for (const side of [-0.36, 0.36]) {
    for (const tilt of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, legH, 6), standMat);
      leg.position.set(tilt * radius * 0.65, legH * 0.48, side);
      leg.rotation.z = tilt;
      root.add(leg);
    }
  }

  const wheel = new THREE.Group();
  wheel.position.set(0, legH * 0.96, 0);
  root.add(wheel);

  // Double glowing outer rims
  for (const zOff of [-0.18, 0.18]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.065, 8, 32), rimMat);
    outerRim.position.z = zOff;
    wheel.add(outerRim);

    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.58, 0.04, 6, 24), goldMat);
    innerRim.position.z = zOff;
    wheel.add(innerRim);
  }

  // Central illuminated hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 12), goldMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

  // Radial spokes + dangling lit gondolas
  const gondolas: THREE.Object3D[] = [];
  const spokeGeo = new THREE.CylinderGeometry(0.022, 0.022, radius * 2, 5);
  for (let i = 0; i < gondolaCount; i++) {
    const a = (i / gondolaCount) * Math.PI * 2;
    if (i < gondolaCount / 2) {
      const spoke = new THREE.Mesh(spokeGeo, standMat);
      spoke.rotation.z = a;
      wheel.add(spoke);
    }
    const gColor = i % 3 === 0 ? 0xff8ec8 : i % 3 === 1 ? 0x7ceeff : 0xffe082;
    const gondola = new THREE.Group();
    gondola.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.28, 0.34),
      new THREE.MeshStandardMaterial({
        color: gColor,
        emissive: gColor,
        emissiveIntensity: 1.25,
        roughness: 0.25,
      })
    );
    cabin.position.y = -0.14;
    gondola.add(cabin);
    wheel.add(gondola);
    gondolas.push(gondola);
  }

  return { root, wheel, gondolas };
}

/**
 * Builds a sculpted swimming dolphin/whale silhouette for Underwater World
 */
function createSeaCreature(scale: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: 0x1e88c8,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.15,
  });
  // Streamlined curved body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), mat);
  body.scale.set(0.75, 0.68, 2.25);
  g.add(body);
  // Dorsal fin
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 4), mat);
  dorsal.position.set(0, 0.26, -0.05);
  dorsal.rotation.x = -0.45;
  g.add(dorsal);
  // Side pectoral flippers
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 4), mat);
    fin.position.set(s * 0.26, -0.06, 0.12);
    fin.rotation.z = s * 1.15;
    fin.rotation.x = -0.35;
    g.add(fin);
  }
  // Tail fluke
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.26), mat);
  tail.position.set(0, 0.02, -0.78);
  g.add(tail);

  g.scale.setScalar(scale);
  return g;
}

// ==================== MAIN SCENE BUILDER ====================

export function buildExploreScene(textures: ExploreTextures): ExploreSceneHandle {
  const {
    skyTex,
    cliffTex: rawCliffTex,
    volcanicCliffTex,
    grassTex,
    sandTex,
    thatchTex,
    woodTex,
    skyscraperTex,
    palaceTex,
    modernTex,
    cloudTex,
  } = textures;
  const cliffTex = volcanicCliffTex ?? rawCliffTex;

  const group = new THREE.Group();
  group.name = 'ExploreUniverseGroup';

  const defaultCameraPosition = new THREE.Vector3(0, 23.8, 57.5);
  const defaultCameraTarget = new THREE.Vector3(1.2, 2.2, -3.2);
  const mapCameraPosition = new THREE.Vector3(0, 62.0, 14.0);
  const mapCameraTarget = new THREE.Vector3(0, 0.0, 0.0);

  // Prepare reusable tiled textures
  cliffTex.colorSpace = THREE.SRGBColorSpace;
  cliffTex.wrapS = THREE.RepeatWrapping;
  cliffTex.wrapT = THREE.RepeatWrapping;

  const skyWindowMatTex = configureRepeatingTex(skyscraperTex, 1.5, 2.5);
  const palaceWallTex = configureRepeatingTex(palaceTex, 2.0, 1.2);
  const modernWallTex = configureRepeatingTex(modernTex, 1.6, 1.0);
  const woodPlankTex = woodTex ? configureRepeatingTex(woodTex, 2.0, 1.2) : null;
  const thatchRoofTex = thatchTex ? configureRepeatingTex(thatchTex, 2.5, 2.0) : null;
  const tentRedTex = createStripedTentTexture('#d8344c', '#fff4e0');
  const tentGoldTex = createStripedTentTexture('#e6982c', '#fff4e0');
  const roadTex = createRoadTexture();
  roadTex.repeat.set(1, 5);
  const softGlowTex = createSoftGlowSpriteTexture();
  const moonTex = createMoonTexture();
  const planetTexA = createPlanetTexture('#4f3f7a', '#8c72b8', '#d4b8ff');
  const planetTexB = createPlanetTexture('#5c467e', '#b48ac6', '#ffd2b8');

  // 1. Panoramic Starry Twilight & Nebula Sky Dome
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(148, 48, 32),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  skyDome.rotation.y = Math.PI * 0.28;
  group.add(skyDome);

  // 2. Multi-Scale Soft Twinkling Starfield
  const starCount = 520;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color(0xfff5d8),
    new THREE.Color(0xb4deff),
    new THREE.Color(0xf8c2ff),
    new THREE.Color(0xffffff),
  ];
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 137.508) % 360) * (Math.PI / 180);
    const phi = ((i * 0.6180339) % 1) * Math.PI * 0.42;
    const r = 104 + (i % 19) * 1.4;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c = starPalette[i % starPalette.length];
    starColors[i * 3] = c.r;
    starColors[i * 3 + 1] = c.g;
    starColors[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starField = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 1.35,
      map: softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  group.add(starField);

  // 3. Realistic Textured Giant Full Moon & Ringed Cosmic Planets
  const moonGroup = new THREE.Group();
  moonGroup.position.set(19.5, 17.5, -48);
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 32, 24),
    new THREE.MeshBasicMaterial({ map: moonTex, color: 0xf7f0e4, fog: false })
  );
  moonGroup.add(moonMesh);
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0xc2d8ff,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );
  moonHalo.scale.set(20, 20, 1);
  moonGroup.add(moonHalo);
  group.add(moonGroup);

  // Large Cosmic Planet behind Ice Land
  const planet1 = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 28, 20),
    new THREE.MeshStandardMaterial({
      map: planetTexA,
      emissive: 0x261a44,
      emissiveIntensity: 0.4,
      roughness: 0.72,
      fog: false,
    })
  );
  planet1.position.set(-22, 19.5, -52);
  planet1.rotation.z = 0.25;
  group.add(planet1);

  // Ringed Cosmic Planet behind Galaxy Zone
  const planet2 = new THREE.Mesh(
    new THREE.SphereGeometry(2.9, 24, 18),
    new THREE.MeshStandardMaterial({
      map: planetTexB,
      emissive: 0x342050,
      emissiveIntensity: 0.42,
      roughness: 0.65,
      fog: false,
    })
  );
  planet2.position.set(-4.5, 17.8, -49);
  const p2Ring = new THREE.Mesh(
    new THREE.RingGeometry(3.8, 5.7, 48),
    new THREE.MeshBasicMaterial({
      color: 0xdcc6ff,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  );
  p2Ring.rotation.x = Math.PI * 0.37;
  p2Ring.rotation.y = 0.28;
  planet2.add(p2Ring);
  group.add(planet2);

  // Smaller crescent moon near Galaxy Zone
  const planet3 = new THREE.Mesh(
    new THREE.SphereGeometry(1.55, 20, 14),
    new THREE.MeshStandardMaterial({
      map: planetTexA,
      emissive: 0x3e2d68,
      emissiveIntensity: 0.4,
      roughness: 0.7,
      fog: false,
    })
  );
  planet3.position.set(-13.5, 17.5, -46);
  group.add(planet3);

  // 4. Photorealistic Ocean with Per-Island Turquoise Coastal Lagoons & Surf Foam
  const coastUniforms = EXPLORE_WORLDS.map((w) => ({
    x: w.position[0],
    z: w.position[2],
    // Floating Galaxy Zone sits high above the sea, so keep its sea foam tiny
    r: w.id === 'galaxy_zone' ? 0.5 : w.radius * 0.96,
  }));
  const oceanMat = createRealisticOceanShader(coastUniforms);
  const oceanGeo = new THREE.PlaneGeometry(280, 280, 112, 112);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -0.14;
  ocean.receiveShadow = true;
  group.add(ocean);

  // Shared animated shaders
  const waterfallMat = createWaterfallShader();
  const bridgeMat = createLightBridgeShader();
  const portalRingMat = createPortalRingShader();

  // Animated collections
  const ferrisWheels: Array<{ wheel: THREE.Object3D; gondolas: THREE.Object3D[]; speed: number }> = [];
  const coasterTrains: Array<{
    cars: THREE.Object3D[];
    curve: THREE.CatmullRomCurve3;
    speed: number;
    spacing: number;
  }> = [];
  const neonTraffic: Array<{ mesh: THREE.Object3D; radius: number; y: number; speed: number; phase: number }> = [];
  const floatingObjects: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }> = [];
  const orbitingBodies: Array<{
    obj: THREE.Object3D;
    pivot: THREE.Vector3;
    radius: number;
    speed: number;
    phase: number;
    yAmp: number;
    faceTangent?: boolean;
  }> = [];
  const sailboats: Array<{ group: THREE.Group; center: THREE.Vector3; rx: number; rz: number; speed: number; phase: number }> = [];
  const birds: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    center: THREE.Vector3;
    rx: number;
    rz: number;
    y: number;
    speed: number;
    phase: number;
  }> = [];
  const cloudSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number }> = [];
  const mistSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];

  const addWaterfallMist = (parent: THREE.Group, x: number, y: number, z: number, scale = 2.4) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xd8fbff,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    spr.position.set(x, y, z);
    spr.scale.set(scale, scale * 0.65, 1);
    parent.add(spr);
    mistSprites.push({ sprite: spr, baseScale: scale, phase: x * 1.3 + z * 0.7 });
  };

  // 5. Central Glowing Magical Astral Crystal (Clickable for Universe Overview!)
  const crystalGroup = new THREE.Group();
  crystalGroup.position.set(0.4, 5.2, -2.0);
  crystalGroup.userData = { isCrystal: true };

  const crystalRock = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 2.4, 7),
    new THREE.MeshStandardMaterial({ map: cliffTex, color: 0x4a4268, roughness: 0.88, flatShading: true })
  );
  crystalRock.rotation.x = Math.PI;
  crystalRock.position.y = -1.5;
  crystalGroup.add(crystalRock);

  const crystalCoreMat = new THREE.MeshStandardMaterial({
    color: 0xb6f8ff,
    emissive: 0x4cd8ff,
    emissiveIntensity: 1.65,
    roughness: 0.1,
    metalness: 0.25,
  });
  const crystalOcta = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), crystalCoreMat);
  crystalOcta.scale.set(0.72, 1.55, 0.72);
  crystalOcta.position.y = 0.75;
  crystalOcta.userData = { isCrystal: true };
  crystalGroup.add(crystalOcta);

  const crystalRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.0, 0.055, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xf5c462, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.8 })
  );
  crystalRing1.position.y = 0.75;
  crystalRing1.rotation.x = Math.PI * 0.35;
  crystalGroup.add(crystalRing1);

  const crystalRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.5, 0.04, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xc2a8ff, emissive: 0x9b72ff, emissiveIntensity: 1.25, roughness: 0.2 })
  );
  crystalRing2.position.y = 0.75;
  crystalRing2.rotation.y = Math.PI * 0.25;
  crystalRing2.rotation.x = -Math.PI * 0.28;
  crystalGroup.add(crystalRing2);

  const crystalGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softGlowTex,
      color: 0x80ecff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  crystalGlow.position.y = 0.75;
  crystalGlow.scale.set(5.5, 5.5, 1);
  crystalGroup.add(crystalGlow);

  const crystalHit = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 12, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  crystalHit.position.y = 0.75;
  crystalHit.userData = { isCrystal: true };
  crystalGroup.add(crystalHit);
  group.add(crystalGroup);
  floatingObjects.push({ obj: crystalGroup, baseY: 5.2, amp: 0.42, speed: 1.25, phase: 0 });

  // 6. Build all 13 Richly Detailed Worlds
  const worldGroups = new Map<string, THREE.Group>();
  const worldHitTargets: THREE.Object3D[] = [crystalHit];

  const registerWorldGroup = (def: ExploreWorldDef, wg: THREE.Group, isFloating = false) => {
    wg.position.set(def.position[0], def.position[1], def.position[2]);
    wg.userData = { worldId: def.id };

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(def.radius * 0.98, def.radius * 1.06, 6.0, 14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 2.6;
    hitMesh.userData = { worldId: def.id };
    wg.add(hitMesh);
    worldHitTargets.push(hitMesh);

    // Subtle soft accent ring at waterline (brightens on hover/select)
    const accentRing = new THREE.Mesh(
      new THREE.RingGeometry(def.radius * 0.96, def.radius * 1.06, 40),
      new THREE.MeshBasicMaterial({
        color: def.accentColor,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    accentRing.rotation.x = -Math.PI / 2;
    accentRing.position.y = 0.08;
    accentRing.name = 'accentRing';
    wg.add(accentRing);

    group.add(wg);
    worldGroups.set(def.id, wg);
    if (isFloating) {
      floatingObjects.push({ obj: wg, baseY: def.position[1], amp: 0.5, speed: 0.95, phase: def.index * 0.8 });
    }
  };

  // Shared materials for landmarks
  const skyscraperMat = new THREE.MeshStandardMaterial({
    map: skyWindowMatTex,
    emissiveMap: skyWindowMatTex,
    emissive: 0xd8f0ff,
    emissiveIntensity: 0.95,
    roughness: 0.24,
    metalness: 0.65,
  });
  const palaceMat = new THREE.MeshStandardMaterial({
    map: palaceWallTex,
    emissiveMap: palaceWallTex,
    emissive: 0xffc670,
    emissiveIntensity: 0.48,
    roughness: 0.52,
    metalness: 0.08,
  });
  const modernBuildingMat = new THREE.MeshStandardMaterial({
    map: modernWallTex,
    emissiveMap: modernWallTex,
    emissive: 0xffd084,
    emissiveIntensity: 0.42,
    roughness: 0.46,
    metalness: 0.08,
  });
  const warmWoodMat = new THREE.MeshStandardMaterial({
    map: woodPlankTex ?? undefined,
    color: woodPlankTex ? 0xe4c49c : 0x7a4e2e,
    roughness: 0.8,
  });
  const thatchRoofMat = new THREE.MeshStandardMaterial({
    map: thatchRoofTex ?? undefined,
    color: thatchRoofTex ? 0xf2d69e : 0xb98544,
    roughness: 0.86,
  });
  const cragRockMat = new THREE.MeshStandardMaterial({
    map: cliffTex,
    vertexColors: true,
    roughness: 0.88,
    flatShading: true,
  });

  for (const def of EXPLORE_WORLDS) {
    const wg = new THREE.Group();
    wg.name = `World_${def.id}`;

    if (def.id === 'paradise_island') {
      // 1. PARADISE ISLAND — matches Explore Universe & Paradise Island references:
      // Craggy waterfall peaks, white crescent beach, turquoise cove with overwater stilt bungalows,
      // central lagoon pool & villas, harbour piers & yachts, Sunset Pier, dense curved palms.
      wg.add(
        createSculptedIsland({
          radius: 5.3,
          height: 0.95,
          seed: def.position[0],
          topColor: 0x2f8a42,
          topAccentColor: 0x4aa852,
          cliffColor: 0x8e8476,
          beachColor: 0xf8e6bc,
          hasBeach: true,
          flatCenterRadius: 0.56,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const whiteYachtMat = new THREE.MeshStandardMaterial({ color: 0xf6fbff, roughness: 0.24, metalness: 0.1 });
      const lanternOrbMat = new THREE.MeshStandardMaterial({
        color: 0xfff2c6,
        emissive: 0xffb844,
        emissiveIntensity: 1.9,
      });

      // North-Central Waterfall Valley towering sculpted volcanic crags + twin cascading waterfalls
      const peakC = createSculptedCliffCluster(1.85, 3.85, 2.4, cragRockMat, true);
      peakC.position.set(-0.2, 0.75, -2.5);
      wg.add(peakC);
      const peakL = createSculptedCliffCluster(1.3, 2.85, 4.1, cragRockMat, true);
      peakL.position.set(-1.75, 0.7, -2.35);
      wg.add(peakL);
      const peakR = createSculptedCliffCluster(1.35, 2.7, 5.7, cragRockMat, true);
      peakR.position.set(1.5, 0.7, -2.3);
      wg.add(peakR);

      const wfMain = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.75), waterfallMat);
      wfMain.position.set(-0.25, 1.95, -1.32);
      wg.add(wfMain);
      const wfSide = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.15), waterfallMat);
      wfSide.position.set(-1.38, 1.68, -1.32);
      wfSide.rotation.y = 0.25;
      wg.add(wfSide);
      addWaterfallMist(wg, -0.35, 1.02, -1.05, 2.0);

      // NW Cliff Headland + Island Viewpoint Thatched Gazebo
      const nwCliff = createSculptedCliffCluster(1.25, 2.25, 7.2, cragRockMat, true);
      nwCliff.position.set(-3.1, 0.55, -1.85);
      wg.add(nwCliff);
      const vpBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.55, 0.25, 8), warmWoodMat);
      vpBase.position.set(-3.1, 2.55, -1.85);
      wg.add(vpBase);
      const vpRoof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.48, 8), thatchRoofMat);
      vpRoof.position.set(-3.1, 2.95, -1.85);
      wg.add(vpRoof);
      addWarmGlowBox(wg, 0.34, 0.22, 0.34, -3.1, 2.72, -1.85, 0xffd67a, 1.5);

      // West Crystal Beach Turquoise Crescent Cove + Overwater Wooden Stilt Bungalows
      const crystalBay = new THREE.Mesh(
        new THREE.CircleGeometry(1.9, 24),
        new THREE.MeshStandardMaterial({
          color: 0x26e6ec,
          emissive: 0x10a4b4,
          emissiveIntensity: 0.45,
          roughness: 0.12,
          metalness: 0.14,
        })
      );
      crystalBay.rotation.x = -Math.PI / 2;
      crystalBay.position.set(-3.2, 0.4, 0.55);
      wg.add(crystalBay);

      // Iconic overwater stilt bungalows & boardwalk matching Explore Universe reference!
      const stiltWalk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.28), warmWoodMat);
      stiltWalk.position.set(-2.9, 0.54, 2.35);
      stiltWalk.rotation.y = -0.22;
      wg.add(stiltWalk);
      for (const [bx, bz] of [[-3.85, 2.55], [-2.75, 2.85], [-1.75, 2.45]]) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.72), warmWoodMat);
        deck.position.set(bx, 0.56, bz);
        wg.add(deck);
        const hut = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.52), warmWoodMat);
        hut.position.set(bx, 0.78, bz);
        wg.add(hut);
        addWarmGlowBox(wg, 0.42, 0.2, 0.55, bx, 0.78, bz, 0xffd478, 1.5);
        const hRoof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.36, 4), thatchRoofMat);
        hRoof.position.set(bx, 1.12, bz);
        hRoof.rotation.y = Math.PI / 4;
        wg.add(hRoof);
      }

      // Central Palm Tree Resort: Turquoise Lagoon Pool + Tropical Thatched Villas
      const resortPool = new THREE.Mesh(
        new THREE.CircleGeometry(1.15, 20),
        new THREE.MeshStandardMaterial({
          color: 0x2ae8f0,
          emissive: 0x12a8bc,
          emissiveIntensity: 0.52,
          roughness: 0.1,
        })
      );
      resortPool.rotation.x = -Math.PI / 2;
      resortPool.position.set(-0.35, 0.99, 0.2);
      wg.add(resortPool);

      for (const [vx, vz] of [[-1.3, -0.8], [0.85, -0.75], [1.45, 0.35], [-1.55, -1.45]]) {
        const villa = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 0.72), warmWoodMat);
        villa.position.set(vx, 1.2, vz);
        wg.add(villa);
        addWarmGlowBox(wg, 0.62, 0.24, 0.76, vx, 1.2, vz, 0xffd680, 1.35);
        const vRoof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.44, 4), thatchRoofMat);
        vRoof.position.set(vx, 1.66, vz);
        vRoof.rotation.y = Math.PI / 4;
        wg.add(vRoof);
      }

      // East Hidden Lagoon Cove
      const hiddenLag = new THREE.Mesh(
        new THREE.CircleGeometry(1.15, 18),
        new THREE.MeshStandardMaterial({
          color: 0x22e4dc,
          emissive: 0x0e96a2,
          emissiveIntensity: 0.48,
          roughness: 0.14,
        })
      );
      hiddenLag.rotation.x = -Math.PI / 2;
      hiddenLag.position.set(3.25, 0.44, 0.25);
      wg.add(hiddenLag);

      // South Island Arrival Harbour: Wooden Finger Piers + Mini Luxury Yachts
      const harbourQuay = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.58), warmWoodMat);
      harbourQuay.position.set(-0.2, 0.78, 3.25);
      wg.add(harbourQuay);
      for (const px of [-1.0, 0.0, 0.95]) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.55), warmWoodMat);
        finger.position.set(px, 0.74, 4.15);
        wg.add(finger);
      }
      for (const [yx, yz, rot] of [[0.45, 4.55, 0.15], [-0.55, 4.35, -0.2], [1.45, 4.15, -0.3]]) {
        const boat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.84), whiteYachtMat);
        boat.position.set(yx, 0.42, yz);
        boat.rotation.y = rot;
        wg.add(boat);
      }

      // SE Sunset Pier extending into the ocean with Overwater Gazebo
      const sunsetPier = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 2.75), warmWoodMat);
      sunsetPier.position.set(3.15, 0.72, 2.95);
      sunsetPier.rotation.y = 0.58;
      wg.add(sunsetPier);
      const spGazBase = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.14, 8), warmWoodMat);
      spGazBase.position.set(4.0, 0.74, 4.1);
      wg.add(spGazBase);
      const spGazRoof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.45, 8), thatchRoofMat);
      spGazRoof.position.set(4.0, 1.32, 4.1);
      wg.add(spGazRoof);
      const spLantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), lanternOrbMat);
      spLantern.position.set(4.0, 0.98, 4.1);
      wg.add(spLantern);

      // Dense tropical palm grove & NE Tropical Forest canopy
      for (const [px, pz, sc, ry] of [
        [-2.7, -0.6, 0.95, 0.4],
        [-2.2, 1.9, 0.9, 1.2],
        [2.2, -1.8, 1.05, 2.1],
        [3.1, -0.9, 0.95, -0.8],
        [2.4, 1.3, 0.88, -1.5],
        [-0.9, 1.85, 0.84, 0.2],
        [1.1, 1.8, 0.88, 1.1],
      ]) {
        addLushPalmTree(wg, px, 0.92, pz, sc, ry);
      }
      for (const [tx, tz, sc, col] of [
        [2.3, -1.5, 0.72, 0x267e3c],
        [3.0, -1.2, 0.65, 0xd85442],
        [-2.5, 2.1, 0.68, 0x2c8642],
      ]) {
        addCanopyTree(wg, tx, 0.92, tz, sc, col);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'dream_carnival') {
      // 2. DREAM CARNIVAL — illuminated Ferris wheel, red/gold roller coaster, striped circus tents, warm lights
      wg.add(
        createSculptedIsland({
          radius: 5.1,
          height: 0.92,
          seed: def.position[0],
          topColor: 0x3b7f42,
          topAccentColor: 0x529a4c,
          cliffColor: 0x62534d,
          beachColor: 0xe2c394,
          hasBeach: true,
          flatCenterRadius: 0.66,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      // Grand Illuminated Ferris Wheel
      const fw = createDetailedFerrisWheel(2.05, 0xffb8e0, 0xff5eb4, 14);
      fw.root.position.set(-1.35, 0.92, -0.6);
      fw.root.rotation.y = 0.34;
      wg.add(fw.root);
      ferrisWheels.push({ wheel: fw.wheel, gondolas: fw.gondolas, speed: 0.34 });

      // Sweeping Red & Gold Roller Coaster with support trestles & 3-car train
      const trackPts: THREE.Vector3[] = [];
      for (let i = 0; i < 28; i++) {
        const t = (i / 28) * Math.PI * 2;
        const hill = Math.sin(t * 2.0) * 1.15 + Math.cos(t * 3.0) * 0.45;
        trackPts.push(new THREE.Vector3(1.55 + Math.cos(t) * 2.05, 2.15 + hill, -0.25 + Math.sin(t) * 1.75));
      }
      const trackCurve = new THREE.CatmullRomCurve3(trackPts, true);
      const trackMat = new THREE.MeshStandardMaterial({
        color: 0xff3b58,
        emissive: 0xd61e3e,
        emissiveIntensity: 0.85,
        roughness: 0.28,
        metalness: 0.45,
      });
      wg.add(new THREE.Mesh(new THREE.TubeGeometry(trackCurve, 64, 0.1, 6, true), trackMat));

      // Coaster support columns
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe8c47a, roughness: 0.45, metalness: 0.5 });
      for (let i = 0; i < 14; i++) {
        const pt = trackCurve.getPoint(i / 14);
        const h = Math.max(0.4, pt.y - 0.9);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, h, 5), pillarMat);
        col.position.set(pt.x, 0.9 + h * 0.5, pt.z);
        wg.add(col);
      }

      // Animated 3-car glowing gold coaster train
      const cars: THREE.Object3D[] = [];
      for (let c = 0; c < 3; c++) {
        const car = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.24, 0.48),
          new THREE.MeshStandardMaterial({
            color: c === 0 ? 0xffe478 : 0xff9ec8,
            emissive: c === 0 ? 0xffae28 : 0xff5498,
            emissiveIntensity: 1.5,
          })
        );
        wg.add(car);
        cars.push(car);
      }
      coasterTrains.push({ cars, curve: trackCurve, speed: 0.14, spacing: 0.032 });

      // Striped Red/Cream & Gold/Cream Circus Tents with pennant tops
      const tents: Array<[number, number, number, THREE.Texture]> = [
        [1.45, 1.95, 1.25, tentRedTex],
        [2.85, 1.0, 0.92, tentGoldTex],
        [-0.35, 2.35, 1.0, tentRedTex],
        [-2.2, 1.65, 0.8, tentGoldTex],
      ];
      for (const [tx, tz, sc, tex] of tents) {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.76 * sc, 0.82 * sc, 0.65 * sc, 16),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })
        );
        base.position.set(tx, 0.92 + 0.32 * sc, tz);
        wg.add(base);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(0.92 * sc, 0.92 * sc, 16),
          new THREE.MeshStandardMaterial({ map: tex, emissive: 0x6a1c28, emissiveIntensity: 0.28, roughness: 0.5 })
        );
        roof.position.set(tx, 0.92 + 0.65 * sc + 0.44 * sc, tz);
        wg.add(roof);
        // Warm glowing tent entrance & spire bulb
        addWarmGlowBox(wg, 0.32 * sc, 0.38 * sc, 0.18, tx, 0.92 + 0.2 * sc, tz + 0.78 * sc, 0xffe092, 1.6);
        const topBulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.09 * sc, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xfff0b8, emissive: 0xffc248, emissiveIntensity: 2.0 })
        );
        topBulb.position.set(tx, 0.92 + 1.56 * sc, tz);
        wg.add(topBulb);
      }

      // Lush park trees & glowing carnival string lanterns
      for (const [tx, tz, sc] of [[-3.1, -0.6, 0.82], [-2.8, 0.8, 0.75], [3.3, -1.2, 0.85], [0.4, -2.6, 0.8]]) {
        addCanopyTree(wg, tx, 0.92, tz, sc, 0x2e7e40);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'neon_city') {
      // 3. NEON CITY — realistic glowing skyscrapers, elevated neon highway viaduct, animated traffic
      wg.add(
        createSculptedIsland({
          radius: 4.9,
          height: 0.95,
          seed: def.position[0],
          topColor: 0x1e243d,
          topAccentColor: 0x283252,
          cliffColor: 0x2f344c,
          hasBeach: false,
          flatCenterRadius: 0.74,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      // 13 Varied Architectural Skyscrapers with textured glass windows & neon crowns
      const towers: Array<[number, number, number, number, number, number, boolean]> = [
        [0.0, -0.5, 1.15, 5.4, 1.15, 0x3ceeff, true],
        [-1.45, -0.9, 1.0, 4.2, 1.0, 0xff52de, true],
        [1.45, -0.95, 1.05, 4.6, 1.0, 0x6c84ff, true],
        [-2.3, 0.55, 0.9, 3.1, 0.9, 0x36f5d6, false],
        [2.1, 0.75, 0.95, 3.5, 0.95, 0xff66b8, false],
        [-0.65, 1.25, 0.85, 2.75, 0.85, 0x58d4ff, false],
        [0.75, 1.45, 0.82, 2.45, 0.82, 0xc874ff, false],
        [-1.3, -2.2, 0.78, 3.3, 0.78, 0x4ce8ff, false],
        [0.45, -2.15, 0.85, 3.7, 0.85, 0xff7ae0, true],
        [2.3, -1.8, 0.72, 2.6, 0.72, 0x52e0ff, false],
        [-2.5, -1.3, 0.7, 2.35, 0.7, 0xa878ff, false],
        [-1.8, 1.9, 0.68, 1.95, 0.68, 0x42f0d4, false],
        [1.8, 2.0, 0.72, 2.1, 0.72, 0xff82c8, false],
      ];

      for (const [bx, bz, bw, bh, bd, glowHex, hasSpire] of towers) {
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), skyscraperMat);
        bldg.position.set(bx, 0.92 + bh * 0.5, bz);
        wg.add(bldg);

        const neonMat = new THREE.MeshStandardMaterial({
          color: glowHex,
          emissive: glowHex,
          emissiveIntensity: 1.75,
          roughness: 0.15,
        });
        // Crisp glowing rooftop crown rim
        const crown = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.05, 0.1, bd + 0.05), neonMat);
        crown.position.set(bx, 0.92 + bh + 0.05, bz);
        wg.add(crown);

        // Stepped upper penthouse & spire for hero skyscrapers
        if (hasSpire) {
          const topTier = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, bh * 0.18, bd * 0.62), skyscraperMat);
          topTier.position.set(bx, 0.92 + bh + bh * 0.09, bz);
          wg.add(topTier);
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 1.1, 6), neonMat);
          antenna.position.set(bx, 0.92 + bh + bh * 0.18 + 0.55, bz);
          wg.add(antenna);
        }

        // Corner neon accent light strip
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, bh * 0.92, 0.06), neonMat);
        strip.position.set(bx + bw * 0.5, 0.92 + bh * 0.48, bz + bd * 0.5);
        wg.add(strip);
      }

      // Sweeping Elevated Neon Highway Ring with support piers & moving traffic lights
      const hwMat = new THREE.MeshStandardMaterial({ color: 0x262d48, roughness: 0.45, metalness: 0.5 });
      const hwDeck = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.22, 6, 40), hwMat);
      hwDeck.rotation.x = Math.PI / 2;
      hwDeck.scale.set(1, 1, 0.35);
      hwDeck.position.y = 1.65;
      wg.add(hwDeck);

      const hwGlowOuter = new THREE.Mesh(
        new THREE.TorusGeometry(3.84, 0.055, 6, 40),
        new THREE.MeshStandardMaterial({ color: 0xff5ce0, emissive: 0xe62ec8, emissiveIntensity: 1.8 })
      );
      hwGlowOuter.rotation.x = Math.PI / 2;
      hwGlowOuter.position.y = 1.72;
      wg.add(hwGlowOuter);

      const hwGlowInner = new THREE.Mesh(
        new THREE.TorusGeometry(3.46, 0.05, 6, 40),
        new THREE.MeshStandardMaterial({ color: 0x4ceeff, emissive: 0x20d8ff, emissiveIntensity: 1.8 })
      );
      hwGlowInner.rotation.x = Math.PI / 2;
      hwGlowInner.position.y = 1.72;
      wg.add(hwGlowInner);

      // Highway support piers
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.0, 6), hwMat);
        pier.position.set(Math.cos(a) * 3.65, 1.15, Math.sin(a) * 3.65);
        wg.add(pier);
      }

      // Animated neon traffic light streaks racing around the highway
      for (let i = 0; i < 6; i++) {
        const col = i % 2 === 0 ? 0x62f4ff : 0xff70d8;
        const streak = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.09, 0.52),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.2 })
        );
        wg.add(streak);
        neonTraffic.push({
          mesh: streak,
          radius: i % 2 === 0 ? 3.58 : 3.74,
          y: 1.78,
          speed: i % 2 === 0 ? 0.95 : -0.82,
          phase: (i / 6) * Math.PI * 2,
        });
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'mystery_forest') {
      // 4. MYSTERY FOREST — dense ancient canopy trees, glowing mushrooms, overgrown temple ruins & waterfall
      wg.add(
        createSculptedIsland({
          radius: 4.8,
          height: 1.15,
          seed: def.position[0],
          topColor: 0x1d5438,
          topAccentColor: 0x2a6e46,
          cliffColor: 0x424648,
          hasBeach: false,
          ruggedness: 1.35,
          flatCenterRadius: 0.55,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      // Towering dense ancient canopy trees
      const forestTrees: Array<[number, number, number, number, number]> = [
        [-1.8, -1.3, 1.55, 0x1d6844, 0x1cc888],
        [0.4, -1.7, 1.7, 0x195c3e, 0x26dfa4],
        [2.0, -0.5, 1.4, 0x227048, 0x24c686],
        [-2.3, 0.85, 1.3, 0x1b5842, 0x38e2b8],
        [1.1, 1.4, 1.25, 0x206844, 0x2ad294],
        [-0.35, 0.15, 1.5, 0x17523a, 0x3cf0b2],
        [-1.1, 2.0, 1.05, 0x226840, 0x22be84],
        [2.4, 1.1, 1.0, 0x1c603e, 0x2ed498],
        [0.9, -0.3, 1.25, 0x1e6c46, 0x34e8aa],
      ];
      for (const [tx, tz, sc, lCol, eCol] of forestTrees) {
        addCanopyTree(wg, tx, 1.1, tz, sc, lCol, eCol, 0.34);
      }

      // Overgrown stone temple ruin with glowing warm golden shrine arch
      const ruinMat = new THREE.MeshStandardMaterial({ map: cliffTex, color: 0x869288, roughness: 0.85 });
      const templeBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.32, 1.55), ruinMat);
      templeBase.position.set(0.15, 1.26, 1.65);
      wg.add(templeBase);
      for (const sx of [-0.65, 0.65]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.25, 8), ruinMat);
        pillar.position.set(0.15 + sx, 1.95, 1.65);
        wg.add(pillar);
      }
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.16, 8, 18, Math.PI), ruinMat);
      arch.position.set(0.15, 2.48, 1.65);
      wg.add(arch);
      addWarmGlowBox(wg, 0.52, 0.72, 0.25, 0.15, 1.78, 1.55, 0xffd274, 1.75);

      // Luminous glowing mushrooms nestled among the roots
      const mushColors = [0x4cffd6, 0x9c7cff, 0xff8ce0, 0x5effa8];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const r = 1.6 + (i % 3) * 0.75;
        const mx = Math.cos(a) * r;
        const mz = Math.sin(a) * r;
        const mCol = mushColors[i % mushColors.length];
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.06, 0.28, 6),
          new THREE.MeshStandardMaterial({ color: 0xd8f4e8, roughness: 0.7 })
        );
        stem.position.set(mx, 1.22, mz);
        wg.add(stem);
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.18 + (i % 2) * 0.07, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({ color: mCol, emissive: mCol, emissiveIntensity: 1.55, roughness: 0.3 })
        );
        cap.position.set(mx, 1.34, mz);
        wg.add(cap);
      }

      // Misty forest waterfall pouring into the sea
      const fwf = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 2.5), waterfallMat);
      fwf.position.set(2.35, 1.1, 2.25);
      fwf.rotation.y = 0.68;
      wg.add(fwf);
      addWaterfallMist(wg, 2.6, 0.35, 2.55, 2.3);
      registerWorldGroup(def, wg);
    } else if (def.id === 'ice_land') {
      // 5. ICE LAND — jagged snow-capped alpine peaks, glowing ice-crystal spire castle, frozen lake
      wg.add(
        createSculptedIsland({
          radius: 5.4,
          height: 1.15,
          seed: def.position[0],
          topColor: 0xe6f6ff,
          topAccentColor: 0xc2e2f8,
          cliffColor: 0x5c7ca4,
          beachColor: 0xd8f0ff,
          hasBeach: true,
          ruggedness: 1.4,
          flatCenterRadius: 0.58,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const snowPeakMat = new THREE.MeshStandardMaterial({
        map: cliffTex,
        color: 0xeaf6ff,
        emissive: 0x1a385c,
        emissiveIntensity: 0.25,
        roughness: 0.45,
        flatShading: true,
      });
      const iceCrystalMat = new THREE.MeshStandardMaterial({
        color: 0xaef0ff,
        emissive: 0x42c2ff,
        emissiveIntensity: 1.05,
        roughness: 0.12,
        metalness: 0.35,
        transparent: true,
        opacity: 0.9,
      });

      // Dramatic multi-ridged jagged alpine mountain range
      const peaks: Array<[number, number, number, number, number]> = [
        [-2.7, -1.2, 1.85, 4.4, 0.2],
        [2.6, -1.1, 1.75, 4.0, -0.3],
        [-1.3, -2.5, 1.75, 5.2, 0.5],
        [1.4, -2.4, 1.65, 4.7, -0.4],
        [-3.4, 0.4, 1.3, 2.7, 0.1],
        [3.2, 0.5, 1.25, 2.5, -0.2],
      ];
      for (const [mx, mz, mr, mh, rot] of peaks) {
        const mGeo = new THREE.ConeGeometry(mr, mh, 7);
        const mPos = mGeo.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k < mPos.count; k++) {
          const px = mPos.getX(k);
          const py = mPos.getY(k);
          const pz = mPos.getZ(k);
          if (py < mh * 0.42) {
            const j = 0.85 + 0.3 * Math.sin(px * 3.1 + pz * 2.7 + mx);
            mPos.setX(k, px * j);
            mPos.setZ(k, pz * j);
          }
        }
        mGeo.computeVertexNormals();
        const peak = new THREE.Mesh(mGeo, snowPeakMat);
        peak.position.set(mx, 1.0 + mh * 0.46, mz);
        peak.rotation.y = rot;
        wg.add(peak);
      }

      // Grand Crystalline Ice Castle (multi-spired fortress)
      const castleKeep = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.55, 1.6, 8), iceCrystalMat);
      castleKeep.position.set(0, 1.85, -0.45);
      wg.add(castleKeep);
      const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(1.05, 5.8, 6), iceCrystalMat);
      mainSpire.position.set(0, 4.35, -0.45);
      wg.add(mainSpire);
      for (const [sx, sz, sr, sh] of [
        [-1.25, 0.25, 0.52, 3.8],
        [1.25, 0.25, 0.52, 3.8],
        [-0.75, -1.2, 0.48, 4.2],
        [0.75, -1.2, 0.48, 4.2],
        [0, 0.95, 0.45, 2.9],
      ]) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 6), iceCrystalMat);
        sp.position.set(sx, 1.1 + sh * 0.5, sz);
        wg.add(sp);
      }
      addWarmGlowBox(wg, 0.42, 0.72, 0.42, 0, 1.7, 0.85, 0x9cf4ff, 1.8);

      // Mirror-still frozen glacial lake
      const lake = new THREE.Mesh(
        new THREE.CircleGeometry(2.05, 28),
        new THREE.MeshStandardMaterial({
          color: 0x8ae8ff,
          emissive: 0x267cb8,
          emissiveIntensity: 0.55,
          roughness: 0.06,
          metalness: 0.55,
        })
      );
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(0, 1.18, 2.15);
      wg.add(lake);

      // Frosted snow pines
      const pineMat = new THREE.MeshStandardMaterial({ color: 0xb8dcfa, roughness: 0.65 });
      for (const [px, pz, sc] of [[-2.4, 1.8, 0.85], [-1.9, 2.5, 0.72], [2.3, 1.7, 0.88], [2.8, 2.3, 0.7]]) {
        const pine = new THREE.Mesh(new THREE.ConeGeometry(0.42 * sc, 1.25 * sc, 7), pineMat);
        pine.position.set(px, 1.15 + 0.6 * sc, pz);
        wg.add(pine);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'underwater_world') {
      // 6. UNDERWATER WORLD — 5 translucent glass biodomes, transit tunnels, vibrant coral reefs, swimming dolphins & fish
      const reefBase = new THREE.Mesh(
        new THREE.CylinderGeometry(4.9, 5.6, 0.42, 28),
        new THREE.MeshStandardMaterial({
          map: cliffTex,
          color: 0x166886,
          emissive: 0x0c425c,
          emissiveIntensity: 0.48,
          roughness: 0.7,
        })
      );
      reefBase.position.y = 0.0;
      wg.add(reefBase);

      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x4ad8f8,
        emissive: 0x0c5c88,
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.34,
        roughness: 0.08,
        metalness: 0.25,
      });
      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x9ceeff,
        emissive: 0x2692c8,
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.7,
        wireframe: true,
      });
      const baseRingMat = new THREE.MeshStandardMaterial({
        color: 0x7ec8e8,
        emissive: 0x3298c8,
        emissiveIntensity: 0.6,
        metalness: 0.6,
        roughness: 0.25,
      });

      const domes: Array<[number, number, number]> = [
        [-0.75, -0.55, 2.05],
        [1.65, 0.75, 1.55],
        [-2.25, 1.15, 1.22],
        [1.25, -1.9, 1.05],
        [-0.2, 2.25, 0.95],
      ];
      for (const [dx, dz, dr] of domes) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(dr, 0.1, 8, 28), baseRingMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(dx, 0.22, dz);
        wg.add(ring);

        const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), glassMat);
        dome.position.set(dx, 0.22, dz);
        wg.add(dome);

        const cage = new THREE.Mesh(
          new THREE.SphereGeometry(dr * 1.015, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.54),
          ribMat
        );
        cage.position.set(dx, 0.22, dz);
        wg.add(cage);

        // Glowing miniature aquatic towers & garden inside each biodome
        const innerSpire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.32, dr * 1.05, 8),
          new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0x62f2ff, emissiveIntensity: 1.35 })
        );
        innerSpire.position.set(dx, 0.22 + dr * 0.45, dz);
        wg.add(innerSpire);
        addWarmGlowBox(wg, dr * 0.55, dr * 0.28, dr * 0.55, dx, 0.42, dz, 0xffe49c, 1.35);
      }

      // Underwater glass transit tubes connecting domes
      const tubePairs: Array<[THREE.Vector3, THREE.Vector3]> = [
        [new THREE.Vector3(-0.75, 0.45, -0.55), new THREE.Vector3(1.65, 0.45, 0.75)],
        [new THREE.Vector3(-0.75, 0.45, -0.55), new THREE.Vector3(-2.25, 0.45, 1.15)],
        [new THREE.Vector3(-0.75, 0.45, -0.55), new THREE.Vector3(1.25, 0.45, -1.9)],
      ];
      for (const [a, b] of tubePairs) {
        const curve = new THREE.LineCurve3(a, b);
        wg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.24, 8, false), glassMat));
      }

      // Vibrant branching coral reefs & sea anemones around the perimeter
      const coralCols = [0xff68a4, 0xff9e48, 0xc26eff, 0x3ef0c6, 0xff5a7a];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const r = 3.35 + (i % 3) * 0.48;
        const col = coralCols[i % coralCols.length];
        const cMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.72,
          roughness: 0.55,
        });
        const coral = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.12, 1), cMat);
        coral.scale.set(1.0, 1.35, 1.0);
        coral.position.set(Math.cos(a) * r, 0.35 + (i % 2) * 0.14, Math.sin(a) * r);
        wg.add(coral);
      }

      // Animated sculpted swimming dolphins/whales & glowing fish orbiting the domes
      for (let i = 0; i < 4; i++) {
        const creature = createSeaCreature(i < 2 ? 0.95 : 0.58, i < 2 ? 0x6cd8ff : 0xffd27a);
        wg.add(creature);
        orbitingBodies.push({
          obj: creature,
          pivot: new THREE.Vector3(0, 0.65 + (i % 2) * 0.55, 0),
          radius: 4.1 + i * 0.55,
          speed: (i % 2 === 0 ? 0.45 : -0.58) + i * 0.06,
          phase: i * 1.6,
          yAmp: 0.22,
          faceTangent: true,
        });
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'galaxy_zone') {
      // 7. GALAXY ZONE — floating craggy asteroid island, futuristic orbital space station, glowing rings & mini planets
      const asteroidMat = new THREE.MeshStandardMaterial({
        map: cliffTex,
        color: 0x342c54,
        emissive: 0x1c123a,
        emissiveIntensity: 0.55,
        roughness: 0.85,
        flatShading: true,
      });

      // Craggy sculpted floating rock underside
      const underGeo = new THREE.ConeGeometry(4.4, 4.8, 12, 3);
      const uPos = underGeo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < uPos.count; k++) {
        const x = uPos.getX(k);
        const y = uPos.getY(k);
        const z = uPos.getZ(k);
        const disp = 0.86 + 0.24 * Math.sin(x * 2.2 + y * 1.8) * Math.cos(z * 2.1);
        uPos.setXYZ(k, x * disp, y, z * disp);
      }
      underGeo.computeVertexNormals();
      const rockUnderside = new THREE.Mesh(underGeo, asteroidMat);
      rockUnderside.rotation.x = Math.PI;
      rockUnderside.position.y = -1.85;
      wg.add(rockUnderside);

      // Orbiting floating asteroid chunks beneath the island
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 2) * 0.22, 0), asteroidMat);
        chunk.position.set(Math.cos(a) * 4.4, -1.4 - (i % 3) * 0.55, Math.sin(a) * 4.4);
        wg.add(chunk);
        floatingObjects.push({ obj: chunk, baseY: chunk.position.y, amp: 0.28, speed: 1.2 + i * 0.15, phase: i });
      }

      // Metallic tiered space station deck
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x3d3668, metalness: 0.65, roughness: 0.3 });
      const deck1 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.45, 24), deckMat);
      deck1.position.y = 0.52;
      wg.add(deck1);
      const deck2 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.38, 20), deckMat);
      deck2.position.y = 0.94;
      wg.add(deck2);

      // Glowing concentric orbital energy rings
      const orbRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(3.85, 0.09, 8, 44),
        new THREE.MeshStandardMaterial({ color: 0xd8beff, emissive: 0xa46eff, emissiveIntensity: 1.65 })
      );
      orbRing1.rotation.x = Math.PI / 2;
      orbRing1.position.y = 1.15;
      wg.add(orbRing1);

      const orbRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.3, 0.06, 8, 36),
        new THREE.MeshStandardMaterial({ color: 0x7ceeff, emissive: 0x38d0ff, emissiveIntensity: 1.75 })
      );
      orbRing2.rotation.x = Math.PI / 2;
      orbRing2.position.y = 2.65;
      wg.add(orbRing2);

      // Central Futuristic Space Station Spire
      const spireMat = new THREE.MeshStandardMaterial({
        color: 0xe6ecff,
        emissive: 0x6286ff,
        emissiveIntensity: 0.72,
        metalness: 0.7,
        roughness: 0.2,
      });
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.78, 4.6, 14), spireMat);
      spire.position.y = 3.1;
      wg.add(spire);
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.1, 0.26, 20), spireMat);
      saucer.position.y = 3.45;
      wg.add(saucer);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7ceeff, emissiveIntensity: 2.2 })
      );
      beacon.position.y = 5.55;
      wg.add(beacon);

      // Observatory domes, glowing cyan crystal cluster & docking pads
      for (const [ox, oz] of [[-2.1, 0.8], [2.1, 0.6], [0, -2.2]]) {
        const obs = new THREE.Mesh(
          new THREE.SphereGeometry(0.82, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          new THREE.MeshStandardMaterial({
            color: 0xc2d8ff,
            emissive: 0x5c80ff,
            emissiveIntensity: 0.85,
            metalness: 0.45,
            roughness: 0.18,
          })
        );
        obs.position.set(ox, 0.82, oz);
        wg.add(obs);
      }

      // Luminous mini Crystal Planet spires on the upper-right deck edge
      for (const [cx, cz, ch, col] of [
        [2.65, -1.35, 1.85, 0x56ecff],
        [2.25, -1.8, 1.35, 0x9c68ff],
        [3.05, -0.95, 1.2, 0x64b8ff],
      ]) {
        const crys = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, ch, 6),
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 1.35,
            roughness: 0.15,
          })
        );
        crys.position.set(cx, 0.82 + ch * 0.48, cz);
        wg.add(crys);
      }

      // Golden outer orbital navigation ring around Central Space Station miniature
      const goldNavRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.35, 0.055, 8, 44),
        new THREE.MeshStandardMaterial({
          color: 0xffe49e,
          emissive: 0xffb844,
          emissiveIntensity: 1.5,
        })
      );
      goldNavRing.rotation.x = Math.PI / 2;
      goldNavRing.position.y = 0.72;
      wg.add(goldNavRing);

      // Orbiting miniature ringed planets around Galaxy Zone
      for (let i = 0; i < 3; i++) {
        const pCol = [0xffa6d6, 0x74e8ff, 0xffe08a][i];
        const mp = new THREE.Group();
        mp.add(
          new THREE.Mesh(
            new THREE.SphereGeometry(0.44 + i * 0.1, 14, 12),
            new THREE.MeshStandardMaterial({ color: pCol, emissive: pCol, emissiveIntensity: 0.85 })
          )
        );
        if (i === 1) {
          const r = new THREE.Mesh(
            new THREE.RingGeometry(0.7, 1.05, 24),
            new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
          );
          r.rotation.x = Math.PI * 0.4;
          mp.add(r);
        }
        wg.add(mp);
        orbitingBodies.push({
          obj: mp,
          pivot: new THREE.Vector3(0, 3.2 + i * 0.45, 0),
          radius: 4.5 + i * 0.75,
          speed: 0.65 - i * 0.12,
          phase: i * 2.1,
          yAmp: 0.42,
        });
      }
      registerWorldGroup(def, wg, true);
    } else if (def.id === 'sishnas_mansion') {
      // 8. SISHNA'S MANSION — modern luxury multi-story villa, warm lit windows, infinity pool, palms & gardens
      wg.add(
        createSculptedIsland({
          radius: 5.0,
          height: 0.95,
          seed: def.position[0],
          topColor: 0x358242,
          topAccentColor: 0x4ca250,
          cliffColor: 0x6a5e52,
          beachColor: 0xf0d6a4,
          hasBeach: true,
          flatCenterRadius: 0.66,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const creamMat = new THREE.MeshStandardMaterial({ color: 0xf8f0e2, roughness: 0.38, metalness: 0.05 });
      const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a652, roughness: 0.3, metalness: 0.6 });
      const deckStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.6 });

      // Stone terrace foundation
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 4.2), deckStoneMat);
      terrace.position.set(0.1, 1.02, 0.2);
      wg.add(terrace);

      // Main Luxury Multi-Story Villa Wings
      const groundWing = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.25, 2.25), modernBuildingMat);
      groundWing.position.set(-0.55, 1.72, -0.75);
      wg.add(groundWing);

      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.05, 1.75), modernBuildingMat);
      upperWing.position.set(-0.75, 2.84, -0.82);
      wg.add(upperWing);

      // Cantilevered luxury side pavilion
      const sideWing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.12, 1.55), creamMat);
      sideWing.position.set(1.65, 1.66, -0.75);
      wg.add(sideWing);
      addWarmGlowBox(wg, 1.2, 0.62, 1.6, 1.65, 1.66, -0.75, 0xffe49e, 1.35);

      // Crisp architectural overhanging roofs & gold fascias
      const roof1 = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.14, 2.6), goldTrimMat);
      roof1.position.set(-0.55, 2.36, -0.75);
      wg.add(roof1);
      const roof2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 2.1), goldTrimMat);
      roof2.position.set(-0.75, 3.38, -0.82);
      wg.add(roof2);
      const roof3 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), goldTrimMat);
      roof3.position.set(1.65, 2.24, -0.75);
      wg.add(roof3);

      // Iconic glowing classical cupola crown on Main Mansion
      const cupolaGlow = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.46, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffc65c, emissiveIntensity: 1.9 })
      );
      cupolaGlow.position.set(-0.75, 3.66, -0.82);
      wg.add(cupolaGlow);
      const cupolaCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
        new THREE.MeshStandardMaterial({ color: 0x4b5c7a, roughness: 0.4, metalness: 0.25 })
      );
      cupolaCap.position.set(-0.75, 3.86, -0.82);
      wg.add(cupolaCap);

      // Glowing turquoise infinity pool with coping border
      const poolBorder = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 1.65), creamMat);
      poolBorder.position.set(1.1, 1.12, 1.35);
      wg.add(poolBorder);
      const poolWater = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.18, 1.4),
        new THREE.MeshStandardMaterial({
          color: 0x3ef0ec,
          emissive: 0x1cb4c8,
          emissiveIntensity: 1.25,
          roughness: 0.08,
        })
      );
      poolWater.position.set(1.1, 1.16, 1.35);
      wg.add(poolWater);

      // Manicured garden hedges, pink rose flower garden, palms & warm garden path lights
      for (const [px, pz, ry] of [
        [-2.85, 1.1, 0.4],
        [-2.5, -1.9, 1.5],
        [2.85, -1.2, -0.9],
        [2.9, 1.4, -2.0],
        [0.4, -2.6, 0.8],
        [-1.3, 2.4, -0.4],
      ]) {
        addLushPalmTree(wg, px, 0.94, pz, 0.95, ry);
      }
      for (const [bx, bz, col] of [
        [-2.1, 1.8, 0xff7ec0],
        [-1.2, 1.6, 0xff9cd0],
        [2.4, 0.2, 0x2c8642],
        [-2.4, 0.0, 0xff78b8],
      ]) {
        addBushCluster(wg, bx, 0.98, bz, 0.9, col);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'aswins_special_surprise') {
      // 9. ASWIN'S SPECIAL SURPRISE — detailed 4-building campus/town layout with crossroads, roundabout, trees & warm windows
      wg.add(
        createSculptedIsland({
          radius: 6.4,
          height: 1.02,
          seed: def.position[0],
          topColor: 0x368240,
          topAccentColor: 0x4b9a4e,
          cliffColor: 0x62584e,
          beachColor: 0xe2ca9c,
          hasBeach: true,
          flatCenterRadius: 0.72,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      // Paved asphalt campus crossroads + landscaped central roundabout
      const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.82 });
      const roadV = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 8.6), roadMat);
      roadV.position.set(0.15, 1.04, 0.15);
      wg.add(roadV);
      const roadH = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.06, 0.78), roadMat);
      roadH.position.set(0.0, 1.04, 0.25);
      wg.add(roadH);

      const rbCurb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 0.96, 0.1, 20),
        new THREE.MeshStandardMaterial({ color: 0xbfc4ce, roughness: 0.75 })
      );
      rbCurb.position.set(0.15, 1.06, 0.25);
      wg.add(rbCurb);
      const rbGrass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.75, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: 0x3ba04e, roughness: 0.7 })
      );
      rbGrass.position.set(0.15, 1.1, 0.25);
      wg.add(rbGrass);
      addBushCluster(wg, 0.15, 1.18, 0.25, 0.65, 0xff7cb8);

      // 1) Top-Left: Jyothi Engineering College inspired — terracotta & cream multi-story academic block with central arched portico
      const jecMain = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.68, 1.55), modernBuildingMat);
      jecMain.position.set(-2.2, 1.86, -1.9);
      wg.add(jecMain);
      const jecRoof = new THREE.Mesh(
        new THREE.BoxGeometry(3.45, 0.16, 1.72),
        new THREE.MeshStandardMaterial({ color: 0xc85838, roughness: 0.6 })
      );
      jecRoof.position.set(-2.2, 2.75, -1.9);
      wg.add(jecRoof);
      // Central entrance portico & glowing arch
      const jecPortico = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 1.15, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xf4e4c8, roughness: 0.45 })
      );
      jecPortico.position.set(-2.2, 1.6, -1.02);
      wg.add(jecPortico);
      addWarmGlowBox(wg, 0.65, 0.62, 0.18, -2.2, 1.48, -0.78, 0xffd888, 1.55);

      // 2) Top-Right: GEC Thrissur inspired — sweeping curved white heritage campus block
      const gecMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.42 });
      const gecWing1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.38, 1.15), gecMat);
      gecWing1.position.set(2.35, 1.72, -1.85);
      gecWing1.rotation.y = -0.18;
      wg.add(gecWing1);
      const gecWing2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.28, 1.05), gecMat);
      gecWing2.position.set(3.5, 1.66, -1.1);
      gecWing2.rotation.y = -0.68;
      wg.add(gecWing2);
      addWarmGlowBox(wg, 2.05, 0.34, 1.2, 2.35, 1.98, -1.85, 0xfff0b8, 1.3);
      addWarmGlowBox(wg, 2.05, 0.32, 1.2, 2.35, 1.44, -1.85, 0xffe4a0, 1.2);

      // 3) Bottom-Left: Huggamug Cafe inspired — cozy two-story brick & timber cafe with awning & warm storefront
      const cafeMain = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.25, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x8b563c, roughness: 0.74 })
      );
      cafeMain.position.set(-2.1, 1.65, 2.15);
      wg.add(cafeMain);
      const cafeRoof = new THREE.Mesh(
        new THREE.BoxGeometry(2.38, 0.14, 1.68),
        new THREE.MeshStandardMaterial({ color: 0x563828, roughness: 0.78 })
      );
      cafeRoof.position.set(-2.1, 2.32, 2.15);
      wg.add(cafeRoof);
      addWarmGlowBox(wg, 1.72, 0.48, 1.55, -2.1, 1.48, 2.15, 0xffd278, 1.55);
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.95, 0.1, 0.55),
        new THREE.MeshStandardMaterial({ color: 0xe8943c, emissive: 0xc0641c, emissiveIntensity: 0.55 })
      );
      awning.position.set(-2.1, 1.88, 3.05);
      awning.rotation.x = 0.22;
      wg.add(awning);

      // 4) Bottom-Right: Rapid Tech inspired — sleek modern white-and-glass tech campus block
      const techMain = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 1.65, 1.6),
        new THREE.MeshStandardMaterial({ color: 0xd8e0ec, roughness: 0.42, metalness: 0.14 })
      );
      techMain.position.set(2.45, 1.85, 2.2);
      wg.add(techMain);
      const techWing = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.25, 1.2),
        new THREE.MeshStandardMaterial({ color: 0xc8d2e2, roughness: 0.44, metalness: 0.16 })
      );
      techWing.position.set(3.6, 1.65, 1.6);
      wg.add(techWing);
      addWarmGlowBox(wg, 1.85, 0.28, 1.64, 2.45, 2.15, 2.2, 0x8ad8f8, 0.72);
      addWarmGlowBox(wg, 1.85, 0.28, 1.64, 2.45, 1.55, 2.2, 0xf2cf84, 0.72);

      // Glowing campus streetlamps along the avenues
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffba48, emissiveIntensity: 1.5 });
      for (const [lx, lz] of [[-0.5, -1.6], [0.8, -1.6], [-0.5, 2.0], [0.8, 2.0], [-2.2, 0.8], [2.4, -0.3]]) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampMat);
        lamp.position.set(lx, 1.55, lz);
        wg.add(lamp);
      }

      // Dense lush campus trees & greenery surrounding the 4 buildings
      for (const [tx, tz, sc] of [
        [-4.5, -0.5, 0.92],
        [-4.2, 1.8, 0.86],
        [-3.8, -2.8, 0.88],
        [4.5, -0.2, 0.95],
        [4.3, 2.3, 0.85],
        [0.2, -3.9, 0.92],
        [0.3, 4.1, 0.88],
        [-1.8, 3.8, 0.78],
        [2.2, -3.6, 0.82],
      ]) {
        addCanopyTree(wg, tx, 1.0, tz, sc, 0x2b8242);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'moonlit_castle') {
      // 10. MOONLIT CASTLE — grand multi-tower fairytale castle on a high cliff, cascading waterfalls, promenade Ferris wheel
      wg.add(
        createSculptedIsland({
          radius: 5.5,
          height: 2.55,
          seed: def.position[0],
          topColor: 0x354664,
          topAccentColor: 0x465c7a,
          cliffColor: 0x443e5c,
          hasBeach: false,
          ruggedness: 1.55,
          flatCenterRadius: 0.64,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const spireRoofMat = new THREE.MeshStandardMaterial({
        color: 0x3658aa,
        emissive: 0x1b347c,
        emissiveIntensity: 0.55,
        roughness: 0.32,
        metalness: 0.25,
      });
      const goldFinialMat = new THREE.MeshStandardMaterial({
        color: 0xffe082,
        emissive: 0xffb838,
        emissiveIntensity: 1.25,
        metalness: 0.8,
        roughness: 0.2,
      });

      // Multi-tiered stone palace curtain walls & grand keep
      const lowerCurtain = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 3.2), palaceMat);
      lowerCurtain.position.set(-0.4, 3.25, -0.35);
      wg.add(lowerCurtain);

      const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.2, 2.2), palaceMat);
      upperKeep.position.set(-0.4, 4.65, -0.45);
      wg.add(upperKeep);

      // 8 Tall Fairytale Castle Towers & Blue/Gold Spires
      const castleTowers: Array<[number, number, number, number]> = [
        [-0.4, -0.5, 5.2, 0.72],
        [-2.2, -0.4, 4.1, 0.56],
        [1.4, -0.4, 3.9, 0.56],
        [-1.6, 1.15, 3.2, 0.48],
        [0.9, 1.15, 3.2, 0.48],
        [-1.3, -1.65, 4.4, 0.52],
        [0.6, -1.65, 4.3, 0.52],
        [-2.6, 0.9, 2.5, 0.42],
      ];
      for (const [tx, tz, th, tr] of castleTowers) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.76, tr * 0.86, th, 12), palaceMat);
        cyl.position.set(tx, 2.45 + th * 0.5, tz);
        wg.add(cyl);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tr * 1.18, 2.05, 12), spireRoofMat);
        cone.position.set(tx, 2.45 + th + 0.95, tz);
        wg.add(cone);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), goldFinialMat);
        finial.position.set(tx, 2.45 + th + 2.02, tz);
        wg.add(finial);
      }

      // Warm castle entrance gate glow (balanced so stonework stays crisp)
      addWarmGlowBox(wg, 0.78, 0.88, 0.22, -0.4, 3.0, 1.28, 0xf6c466, 0.95);

      // Illuminated Promenade Ferris Wheel on the right cliff ridge (matching reference image!)
      const mcFw = createDetailedFerrisWheel(1.3, 0xffc6ec, 0xff7ed4, 10);
      mcFw.root.position.set(3.15, 2.5, 0.45);
      mcFw.root.rotation.y = -0.35;
      wg.add(mcFw.root);
      ferrisWheels.push({ wheel: mcFw.wheel, gondolas: mcFw.gondolas, speed: 0.3 });

      // Lush cliffside trees & bushes framing the castle plateau
      for (const [tx, tz, sc] of [
        [-3.4, 1.2, 0.85],
        [-2.8, 2.3, 0.76],
        [2.4, 2.1, 0.8],
        [-3.2, -1.2, 0.86],
        [3.4, -1.0, 0.78],
        [-1.0, 2.6, 0.72],
        [1.1, 2.5, 0.72],
      ]) {
        addCanopyTree(wg, tx, 2.45, tz, sc, 0x2a6650, 0x1c3258, 0.2);
      }

      // Twin Cascading Cliffside Waterfalls angled smoothly down the cliff slope + mist clouds
      for (const [wx, wz, rotY] of [[-2.05, 3.95, -0.24], [1.9, 4.0, 0.22], [-0.05, 4.3, 0.0]]) {
        const wf = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 3.3), waterfallMat);
        wf.position.set(wx, 1.15, wz);
        wf.rotation.set(-0.22, rotY, 0);
        wg.add(wf);
        addWaterfallMist(wg, wx, 0.05, wz + 0.5, 2.4);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'royal_garden') {
      // 11. ROYAL GARDEN — grand white & gold domed palace, arched colonnades, pink/magenta flower gardens, central fountain
      wg.add(
        createSculptedIsland({
          radius: 5.2,
          height: 0.96,
          seed: def.position[0],
          topColor: 0x328446,
          topAccentColor: 0x469c56,
          cliffColor: 0x6e6056,
          beachColor: 0xeadac0,
          hasBeach: true,
          flatCenterRadius: 0.68,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.34 });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf6ca64,
        emissive: 0xa6701c,
        emissiveIntensity: 0.45,
        metalness: 0.75,
        roughness: 0.22,
      });

      // Grand Domed Palace & Arched Colonnade Wings
      const palaceMain = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.55, 1.9), palaceMat);
      palaceMain.position.set(0, 1.72, -1.45);
      wg.add(palaceMain);

      for (const sx of [-2.45, 2.45]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.18, 1.85), palaceMat);
        wing.position.set(sx, 1.54, -0.85);
        wg.add(wing);
        const wDome = new THREE.Mesh(
          new THREE.SphereGeometry(0.48, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
          goldMat
        );
        wDome.position.set(sx, 2.15, -0.85);
        wg.add(wDome);
      }

      // Central grand royal golden onion dome + flanking domes
      const mainDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.08, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
        goldMat
      );
      mainDome.position.set(0, 2.5, -1.45);
      wg.add(mainDome);
      const domeSpire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 8), goldMat);
      domeSpire.position.set(0, 3.85, -1.45);
      wg.add(domeSpire);

      for (const dx of [-1.45, 1.45]) {
        const d = new THREE.Mesh(
          new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
          goldMat
        );
        d.position.set(dx, 2.48, -1.45);
        wg.add(d);
      }

      // Marble courtyard walkways
      const pathV = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 4.4), marbleMat);
      pathV.position.set(0, 1.0, 1.25);
      wg.add(pathV);
      const pathH = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 0.78), marbleMat);
      pathH.position.set(0, 1.0, 1.45);
      wg.add(pathH);

      // Symmetrical Pink & Magenta Rose Garden Beds with lush blossoms
      const roseColors = [0xff68b4, 0xe8429c, 0xff8ed0, 0xd83a8c];
      const bedCoords: Array<[number, number]> = [
        [-1.95, 0.85],
        [1.95, 0.85],
        [-1.55, 2.35],
        [1.55, 2.35],
      ];
      bedCoords.forEach(([fx, fz], idx) => {
        const hedge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.98, 1.04, 0.2, 16),
          new THREE.MeshStandardMaterial({ color: 0x26743c, roughness: 0.75 })
        );
        hedge.position.set(fx, 1.06, fz);
        wg.add(hedge);
        const rose = new THREE.Mesh(
          new THREE.CylinderGeometry(0.76, 0.82, 0.28, 16),
          new THREE.MeshStandardMaterial({
            color: roseColors[idx],
            emissive: roseColors[idx],
            emissiveIntensity: 0.42,
            roughness: 0.6,
          })
        );
        rose.position.set(fx, 1.14, fz);
        wg.add(rose);
        addBushCluster(wg, fx, 1.24, fz, 0.75, roseColors[idx], 0x701648);
      });

      // Sparkling Multi-Tiered Central Marble Fountain
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.16, 0.28, 20), marbleMat);
      basin.position.set(0, 1.08, 1.45);
      wg.add(basin);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 0.92, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: 0x6cf4ff, emissive: 0x28c8ff, emissiveIntensity: 1.35 })
      );
      water.position.set(0, 1.22, 1.45);
      wg.add(water);
      const jet = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.95, 10),
        new THREE.MeshStandardMaterial({
          color: 0xdcfaff,
          emissive: 0x74eeff,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.75,
        })
      );
      jet.position.set(0, 1.65, 1.45);
      wg.add(jet);

      // Left Floral Archway accent
      const floralArch = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.14, 7, 14, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xff72b6, emissive: 0x7a1c4c, emissiveIntensity: 0.42, roughness: 0.55 })
      );
      floralArch.position.set(-2.45, 1.05, 0.35);
      floralArch.rotation.y = 0.55;
      wg.add(floralArch);

      // Right Royal Lake cove + miniature domed Garden Pavilion
      const miniLake = new THREE.Mesh(
        new THREE.CircleGeometry(1.18, 18),
        new THREE.MeshStandardMaterial({
          color: 0x38d8f0,
          emissive: 0x1692b8,
          emissiveIntensity: 0.55,
          roughness: 0.14,
        })
      );
      miniLake.rotation.x = -Math.PI / 2;
      miniLake.position.set(2.55, 0.99, 1.25);
      wg.add(miniLake);
      const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.55, 10), marbleMat);
      pavBase.position.set(2.75, 1.26, 0.95);
      wg.add(pavBase);
      const pavDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        goldMat
      );
      pavDome.position.set(2.75, 1.54, 0.95);
      wg.add(pavDome);

      for (const [tx, tz] of [[-3.2, -1.5], [3.2, -1.5], [-3.0, 2.0], [3.0, 2.0]]) {
        addCanopyTree(wg, tx, 0.95, tz, 0.82, 0x2d8442);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'starlight_beach') {
      // 12. STARLIGHT BEACH — glowing turquoise bay, wooden pier/boardwalk, warm lantern-lit cabanas, palms & sky lanterns
      wg.add(
        createSculptedIsland({
          radius: 4.9,
          height: 0.85,
          seed: def.position[0],
          topColor: 0xe6cb96,
          topAccentColor: 0xd8b982,
          cliffColor: 0x645a50,
          beachColor: 0xf4dca8,
          hasBeach: true,
          flatCenterRadius: 0.62,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      // Bioluminescent glowing turquoise surf halo
      const bioRing = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 5.8, 40),
        new THREE.MeshBasicMaterial({
          color: 0x3afff0,
          transparent: true,
          opacity: 0.38,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      bioRing.rotation.x = -Math.PI / 2;
      bioRing.position.y = 0.06;
      wg.add(bioRing);

      // Overwater wooden boardwalk pier extending into the turquoise bay with Lantern Gazebo
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 3.6), warmWoodMat);
      pier.position.set(-2.35, 0.62, 1.85);
      pier.rotation.y = 0.55;
      wg.add(pier);
      const pierGazRoof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 8), thatchRoofMat);
      pierGazRoof.position.set(-3.3, 1.24, 3.25);
      wg.add(pierGazRoof);
      const pierGazOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.12, 6, 6),
        new THREE.MeshStandardMaterial({ color: 0xffeba8, emissive: 0xffa834, emissiveIntensity: 2.0 })
      );
      pierGazOrb.position.set(-3.3, 0.92, 3.25);
      wg.add(pierGazOrb);

      // Glowing Cyan Bioluminescent Lagoon cove on the eastern shore
      const bioLagoon = new THREE.Mesh(
        new THREE.CircleGeometry(1.32, 20),
        new THREE.MeshStandardMaterial({
          color: 0x38f8ff,
          emissive: 0x16d4e8,
          emissiveIntensity: 1.15,
          roughness: 0.12,
        })
      );
      bioLagoon.rotation.x = -Math.PI / 2;
      bioLagoon.position.set(2.35, 0.87, 1.95);
      wg.add(bioLagoon);

      // Warm lantern-lit tropical beach cabanas
      const cabanas: Array<[number, number, number]> = [
        [-1.7, 0.25, 0.25],
        [0.25, -1.25, 0.0],
        [2.05, 0.45, -0.35],
        [0.45, 1.65, 0.1],
      ];
      for (const [cx, cz, ry] of cabanas) {
        const cGroup = new THREE.Group();
        cGroup.position.set(cx, 0.84, cz);
        cGroup.rotation.y = ry;
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.15), warmWoodMat);
        deck.position.y = 0.05;
        cGroup.add(deck);
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.68, 0.95), warmWoodMat);
        body.position.y = 0.42;
        cGroup.add(body);
        addWarmGlowBox(cGroup, 0.78, 0.36, 1.0, 0, 0.44, 0, 0xffd272, 1.55);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.62, 4), thatchRoofMat);
        roof.position.y = 1.04;
        roof.rotation.y = Math.PI / 4;
        cGroup.add(roof);
        wg.add(cGroup);
      }

      // Gently rising warm golden sky lanterns
      for (let i = 0; i < 8; i++) {
        const lantern = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.11, 0.24, 8),
          new THREE.MeshStandardMaterial({ color: 0xffeba8, emissive: 0xffa834, emissiveIntensity: 2.0 })
        );
        const lx = -2.4 + i * 0.72;
        const lz = -0.8 + Math.sin(i * 1.5) * 1.6;
        lantern.position.set(lx, 2.7 + (i % 3) * 0.65, lz);
        wg.add(lantern);
        floatingObjects.push({ obj: lantern, baseY: lantern.position.y, amp: 0.38, speed: 1.35, phase: i * 0.9 });
      }

      // Swaying tropical palms around the beach
      for (const [px, pz, sc, ry] of [
        [-2.5, -1.5, 1.05, 0.5],
        [1.7, -2.1, 0.98, -0.7],
        [2.9, 1.5, 0.92, 1.8],
        [-0.9, 2.5, 0.88, -1.4],
        [-3.0, 0.4, 0.84, 2.2],
        [2.7, -0.6, 0.9, -2.1],
      ]) {
        addLushPalmTree(wg, px, 0.84, pz, sc, ry);
      }
      registerWorldGroup(def, wg);
    } else if (def.id === 'grand_night_bazaar') {
      // 13. GRAND NIGHT BAZAAR — warm lantern-lit sandstone domes, arched market stalls, colourful canopies & bustling glow
      wg.add(
        createSculptedIsland({
          radius: 5.2,
          height: 0.98,
          seed: def.position[0],
          topColor: 0xc89a66,
          topAccentColor: 0xb68652,
          cliffColor: 0x765a42,
          beachColor: 0xe0b984,
          hasBeach: true,
          flatCenterRadius: 0.68,
          cliffTex,
          grassTex,
          sandTex,
        })
      );

      const domeGoldMat = new THREE.MeshStandardMaterial({
        color: 0xf6c65c,
        emissive: 0xb26c18,
        emissiveIntensity: 0.62,
        metalness: 0.62,
        roughness: 0.28,
      });

      // Main Sandstone Bazaar Palace & Golden Domes
      const mainHall = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.65, 2.25), palaceMat);
      mainHall.position.set(-0.55, 1.78, -1.1);
      wg.add(mainHall);

      const bDome = new THREE.Mesh(
        new THREE.SphereGeometry(1.02, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        domeGoldMat
      );
      bDome.position.set(-0.55, 2.62, -1.1);
      wg.add(bDome);
      const bDome2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        domeGoldMat
      );
      bDome2.position.set(-1.95, 2.55, -1.1);
      wg.add(bDome2);

      // Tall sandstone minaret with glowing lantern balcony
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 3.1, 10), palaceMat);
      minaret.position.set(1.65, 2.52, -1.45);
      wg.add(minaret);
      const minTop = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.78, 10), domeGoldMat);
      minTop.position.set(1.65, 4.42, -1.45);
      wg.add(minTop);
      addWarmGlowBox(wg, 0.65, 0.22, 0.65, 1.65, 3.65, -1.45, 0xffd268, 1.8);

      // Bustling Colourful Silk-Canopy Market Stalls with glowing lantern interiors
      const stallColors = [0xe84274, 0xf29e34, 0x2ec0ce, 0xa84ee8, 0xe85838, 0xf4c444, 0xd83c88, 0x38c89c];
      const stallCoords: Array<[number, number]> = [
        [-2.25, 1.25],
        [-0.75, 1.75],
        [0.85, 1.65],
        [2.35, 0.45],
        [1.95, 1.95],
        [-2.75, -0.15],
        [0.45, 2.75],
        [-1.35, 2.65],
      ];
      stallCoords.forEach(([sx, sz], i) => {
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(0.66, 0.48, 4),
          new THREE.MeshStandardMaterial({
            color: stallColors[i],
            emissive: stallColors[i],
            emissiveIntensity: 0.48,
            roughness: 0.48,
          })
        );
        canopy.position.set(sx, 1.62, sz);
        canopy.rotation.y = Math.PI / 4 + (i % 2) * 0.2;
        wg.add(canopy);
        addWarmGlowBox(wg, 0.52, 0.34, 0.52, sx, 1.22, sz, 0xffd472, 1.55);
      });

      for (const [px, pz, ry] of [[-3.1, -1.6, 0.4], [2.9, -1.5, -0.8], [3.0, 1.4, 1.4]]) {
        addLushPalmTree(wg, px, 0.96, pz, 0.88, ry);
      }
      registerWorldGroup(def, wg);
    }
  }

  // 6b. Bespoke per-portal PBR surface detail & miniature signature landmarks for all 13 worlds
  const updateBespokePortals = enhanceExploreUniversePortals(worldGroups);

  // 7. Architectural Arched Stone Bridges (matching the reference image's warm stone bridges!)
  const stoneBridgeSpecs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    // Aswin's Special Surprise <-> Starlight Beach (prominent foreground bridge in reference!)
    [new THREE.Vector3(10.8, 0.95, 9.2), new THREE.Vector3(15.6, 0.78, 12.6), 1.6],
    // Royal Garden <-> Grand Night Bazaar (graceful right-side arched bridge in reference!)
    [new THREE.Vector3(17.4, 0.95, -1.6), new THREE.Vector3(20.6, 0.95, 0.2), 1.4],
    // Moonlit Castle <-> Royal Garden
    [new THREE.Vector3(13.4, 1.4, -10.4), new THREE.Vector3(13.3, 0.95, -7.8), 1.15],
    // Dream Carnival <-> Sishna's Mansion
    [new THREE.Vector3(-8.4, 0.9, 12.0), new THREE.Vector3(-5.8, 0.9, 14.0), 1.25],
  ];
  for (const [a, b, h] of stoneBridgeSpecs) {
    group.add(createArchedStoneBridge(a, b, h, palaceTex));
  }

  // Luminous Golden Starlight Paths connecting all 13 Worlds (matches Explore Universe reference!)
  const lightBridgePairs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    [new THREE.Vector3(-21.0, 0.9, 4.5), new THREE.Vector3(-14.5, 0.9, 7.6), 1.4],   // Paradise <-> Dream Carnival
    [new THREE.Vector3(-23.0, 0.6, 7.0), new THREE.Vector3(-23.6, 0.5, 11.2), 1.1],  // Paradise <-> Underwater World
    [new THREE.Vector3(-21.2, 0.9, -1.8), new THREE.Vector3(-17.4, 0.95, -5.2), 1.5], // Paradise <-> Neon City
    [new THREE.Vector3(-15.8, 1.0, -11.5), new THREE.Vector3(-17.0, 1.2, -14.2), 1.6], // Neon City <-> Ice Land
    [new THREE.Vector3(-11.4, 1.0, -6.4), new THREE.Vector3(-7.8, 1.05, -5.2), 1.3],  // Neon City <-> Mystery Forest
    [new THREE.Vector3(-9.2, 0.95, 5.2), new THREE.Vector3(-6.4, 1.05, -1.4), 1.4],   // Dream Carnival <-> Mystery Forest
    [new THREE.Vector3(-1.4, 1.05, -1.2), new THREE.Vector3(3.2, 1.0, 2.2), 1.3],     // Mystery Forest <-> Aswin's Surprise
    [new THREE.Vector3(-0.6, 1.05, -4.0), new THREE.Vector3(9.2, 0.95, -3.6), 1.5],   // Mystery Forest <-> Royal Garden
    [new THREE.Vector3(-2.0, 5.8, -14.2), new THREE.Vector3(0.4, 5.4, -2.0), 2.4],    // Galaxy Zone <-> Central Crystal
    [new THREE.Vector3(2.2, 4.8, -16.2), new THREE.Vector3(9.6, 2.6, -15.2), 1.8],    // Galaxy Zone <-> Moonlit Castle
    [new THREE.Vector3(1.4, 0.95, 13.0), new THREE.Vector3(3.8, 1.0, 9.6), 1.2],      // Sishna's Mansion <-> Aswin's Surprise
    [new THREE.Vector3(20.8, 0.85, 10.6), new THREE.Vector3(22.6, 0.95, 5.8), 1.4],   // Starlight Beach <-> Grand Night Bazaar
  ];

  const pathOrbMat = new THREE.SpriteMaterial({
    map: softGlowTex,
    color: 0xffe696,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const [pA, pB, arcH] of lightBridgePairs) {
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y += arcH;
    const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.105, 6, false), bridgeMat);
    group.add(tube);

    // Sparkling golden starlight waypoint nodes along the path
    for (const t of [0.22, 0.5, 0.78]) {
      const pt = curve.getPoint(t);
      const orb = new THREE.Sprite(pathOrbMat);
      orb.position.copy(pt);
      orb.scale.set(1.25, 1.25, 1);
      group.add(orb);
    }
  }

  // 8. Scenic Rocky Cliff Islets with Cascading Waterfalls on the Far Left/Right Framing
  const scenicIslets: Array<[number, number, number, number]> = [
    [-31.5, 0.2, -9.5, 1.15],
    [31.5, 0.2, -10.5, 1.1],
    [-30.5, 0.1, 7.5, 0.85],
  ];
  scenicIslets.forEach(([ix, iy, iz, sc], idx) => {
    const islet = createSculptedIsland({
      radius: 3.1 * sc,
      height: 2.2 * sc,
      seed: 40 + idx * 7,
      topColor: 0x2e6e42,
      cliffColor: 0x5d524c,
      hasBeach: false,
      ruggedness: 1.5,
      flatCenterRadius: 0.4,
      cliffTex,
    });
    islet.position.set(ix, iy, iz);
    addCanopyTree(islet, 0, 2.1 * sc, 0, 0.95 * sc, 0x2a7842);
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.8 * sc, 2.4 * sc), waterfallMat);
    wf.position.set(0.6 * sc, 1.0 * sc, 2.3 * sc);
    islet.add(wf);
    addWaterfallMist(islet, 0.6 * sc, 0.1, 2.6 * sc, 2.0 * sc);
    group.add(islet);
  });

  // 9. Detailed Wooden Sailing Ships gliding across the Turquoise Sea
  const sailCenters: Array<[number, number, number, number, number]> = [
    [-12.2, 18.8, 4.2, 2.2, 0.2],
    [7.8, 18.4, 5.0, 2.4, -0.17],
    [-19.5, -3.5, 2.8, 2.0, 0.22],
    [19.5, -8.8, 3.4, 2.2, -0.19],
    [-16.8, 17.5, 3.0, 1.8, 0.16],
  ];
  sailCenters.forEach(([cx, cz, rx, rz, spd], idx) => {
    const boat = createDetailedSailboat();
    group.add(boat);
    sailboats.push({ group: boat, center: new THREE.Vector3(cx, -0.1, cz), rx, rz, speed: spd, phase: idx * 1.4 });
  });

  // 10. Graceful Soaring Sea Birds
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const bGroup = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.52, 0.2);
    const lw = new THREE.Mesh(wingGeo, birdMat);
    lw.position.x = -0.25;
    const rw = new THREE.Mesh(wingGeo, birdMat);
    rw.position.x = 0.25;
    bGroup.add(lw, rw);
    group.add(bGroup);
    birds.push({
      group: bGroup,
      leftWing: lw,
      rightWing: rw,
      center: new THREE.Vector3(((i % 3) - 1) * 14, 0, (Math.floor(i / 3) - 1) * 9),
      rx: 7.5 + (i % 4) * 2.4,
      rz: 5.5 + (i % 3) * 2.0,
      y: 8.5 + (i % 4) * 1.7,
      speed: 0.32 + (i % 3) * 0.1,
      phase: i * 1.15,
    });
  }

  // 11. Volumetric-Style Layered Twilight Clouds (soft RGBA cloud sprites — zero flat ovals!)
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  const cloudPlacements: Array<[number, number, number, number, number, number, number]> = [
    // [x, y, z, scaleX, scaleY, opacity, tintHex]
    [-46, 12.5, -36, 26, 14, 0.72, 0xd8d0f4],
    [-26, 11.0, -40, 28, 15, 0.68, 0xe8d4f0],
    [-6, 13.5, -44, 30, 16, 0.64, 0xdcccf8],
    [16, 12.0, -42, 28, 15, 0.72, 0xf8dcc8],
    [38, 11.5, -36, 26, 14, 0.76, 0xffd2b8],
    [-54, 7.5, -18, 22, 12, 0.58, 0xc8cce8],
    [52, 8.0, -16, 24, 13, 0.66, 0xffcfb4],
    // Soft misty cloud veil beneath floating Galaxy Zone
    [-3.2, 1.8, -19.5, 13, 6.5, 0.42, 0xb8a4e8],
    [-1.4, 2.2, -16.8, 10, 5.2, 0.36, 0xd2c0f8],
    // Distant sunset horizon clouds on the right & left
    [42, 5.5, 8, 20, 10, 0.52, 0xffd6b0],
    [-44, 5.2, 10, 20, 10, 0.46, 0xbcd4f0],
    [28, 15.5, -48, 24, 13, 0.58, 0xf4d8e8],
    [-36, 16.5, -48, 24, 13, 0.54, 0xc8d2f4],
  ];
  cloudPlacements.forEach(([cx, cy, cz, sx, sy, op, tint], idx) => {
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        color: tint,
        transparent: true,
        opacity: op,
        depthWrite: false,
        fog: false,
      })
    );
    spr.position.set(cx, cy, cz);
    spr.scale.set(sx, sy, 1);
    group.add(spr);
    cloudSprites.push({ sprite: spr, baseX: cx, speed: 0.22 + (idx % 4) * 0.08 });
  });

  // 12. Luminous Soft-Bokeh Magical Fireflies & Warm Golden Sparkles
  const fireflyCount = 260;
  const ffPos = new Float32Array(fireflyCount * 3);
  const ffCol = new Float32Array(fireflyCount * 3);
  const ffBaseY = new Float32Array(fireflyCount);
  const ffPhase = new Float32Array(fireflyCount);
  const ffPalette = [new THREE.Color(0xffe492), new THREE.Color(0x6cf4ff), new THREE.Color(0xff9ce0)];
  for (let i = 0; i < fireflyCount; i++) {
    ffPos[i * 3] = (Math.random() - 0.5) * 62;
    ffBaseY[i] = 1.2 + Math.random() * 11.0;
    ffPos[i * 3 + 1] = ffBaseY[i];
    ffPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    ffPhase[i] = Math.random() * Math.PI * 2;
    const c = ffPalette[i % ffPalette.length];
    ffCol[i * 3] = c.r;
    ffCol[i * 3 + 1] = c.g;
    ffCol[i * 3 + 2] = c.b;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
  const fireflies = new THREE.Points(
    ffGeo,
    new THREE.PointsMaterial({
      size: 0.65,
      map: softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(fireflies);

  // 13. Active Selection / Hover Portal Aura Ring
  const selectionRing = new THREE.Mesh(new THREE.PlaneGeometry(11.8, 11.8), portalRingMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.set(0, -100, 0);
  group.add(selectionRing);

  let hoveredId: string | null = null;
  let selectedId: string | null = null;
  const projVec = new THREE.Vector3();
  const tmpTargetScale = new THREE.Vector3();
  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  return {
    group,
    defaultCameraPosition,
    defaultCameraTarget,
    mapCameraPosition,
    mapCameraTarget,
    hitTargets: worldHitTargets,

    setHoveredWorld(worldId: string | null) {
      hoveredId = worldId;
    },

    setSelectedWorld(worldId: string | null) {
      selectedId = worldId;
    },

    getWorldFocusCamera(worldId: string) {
      const def = EXPLORE_WORLDS.find((w) => w.id === worldId);
      if (!def) return null;
      const target = new THREE.Vector3(def.position[0], def.position[1] + 1.5, def.position[2]);
      const position = new THREE.Vector3(
        def.position[0] + def.cameraOffset[0],
        def.position[1] + def.cameraOffset[1],
        def.position[2] + def.cameraOffset[2]
      );
      return { position, target };
    },

    getProjectedLabels(camera: THREE.Camera, width: number, height: number): ProjectedWorldLabel[] {
      const results: ProjectedWorldLabel[] = [];
      for (const def of EXPLORE_WORLDS) {
        const wg = worldGroups.get(def.id);
        const wy = wg ? wg.position.y : def.position[1];
        projVec.set(
          def.position[0] + def.labelOffset[0],
          wy + def.labelOffset[1],
          def.position[2] + def.labelOffset[2]
        );
        projVec.project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        const x = (projVec.x * 0.5 + 0.5) * width;
        const y = (-projVec.y * 0.5 + 0.5) * height;
        const scale = THREE.MathUtils.clamp(1.18 - projVec.z * 0.25, 0.82, 1.15);
        results.push({ id: def.id, index: def.index, name: def.name, x, y, visible, scale });
      }
      return results;
    },

    update(dt: number, elapsed: number) {
      oceanMat.uniforms.uTime.value = elapsed;
      waterfallMat.uniforms.uTime.value = elapsed;
      bridgeMat.uniforms.uTime.value = elapsed;
      portalRingMat.uniforms.uTime.value = elapsed;
      updateBespokePortals(dt, elapsed);

      // Central crystal rotation & pulsing energy
      crystalOcta.rotation.y = elapsed * 0.65;
      crystalRing1.rotation.z = elapsed * 0.85;
      crystalRing2.rotation.z = -elapsed * 0.62;
      crystalCoreMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 2.4) * 0.35;

      // Detailed Ferris wheels with upright gondolas
      for (const fw of ferrisWheels) {
        const rot = elapsed * fw.speed;
        fw.wheel.rotation.z = rot;
        for (const g of fw.gondolas) {
          g.rotation.z = -rot;
        }
      }

      // Roller coaster trains following the exact 3D Catmull-Rom curve
      for (const train of coasterTrains) {
        train.cars.forEach((car, idx) => {
          const u = (elapsed * train.speed - idx * train.spacing + 10) % 1;
          train.curve.getPointAt(u, tmpPt);
          train.curve.getTangentAt(u, tmpTan);
          car.position.copy(tmpPt);
          car.lookAt(tmpPt.x + tmpTan.x, tmpPt.y + tmpTan.y, tmpPt.z + tmpTan.z);
        });
      }

      // Neon City elevated highway traffic streaks
      for (const tr of neonTraffic) {
        const a = elapsed * tr.speed + tr.phase;
        tr.mesh.position.set(Math.cos(a) * tr.radius, tr.y, Math.sin(a) * tr.radius);
        tr.mesh.rotation.y = -a;
      }

      // Floating islands, lanterns & asteroid chunks
      for (const f of floatingObjects) {
        f.obj.position.y = f.baseY + Math.sin(elapsed * f.speed + f.phase) * f.amp;
      }

      // Orbiting mini planets & swimming sea creatures
      for (const ob of orbitingBodies) {
        const a = elapsed * ob.speed + ob.phase;
        ob.obj.position.set(
          ob.pivot.x + Math.cos(a) * ob.radius,
          ob.pivot.y + Math.sin(a * 1.5) * ob.yAmp,
          ob.pivot.z + Math.sin(a) * ob.radius
        );
        ob.obj.rotation.y = ob.faceTangent ? -a + (ob.speed > 0 ? 0 : Math.PI) : -a;
      }

      // Drifting detailed sailboats
      for (const sb of sailboats) {
        const a = elapsed * sb.speed + sb.phase;
        const nx = sb.center.x + Math.cos(a) * sb.rx;
        const nz = sb.center.z + Math.sin(a) * sb.rz;
        sb.group.position.set(nx, sb.center.y + Math.sin(elapsed * 2.0 + sb.phase) * 0.05, nz);
        sb.group.rotation.y = Math.atan2(-Math.sin(a) * sb.rx * sb.speed, Math.cos(a) * sb.rz * sb.speed);
        sb.group.rotation.z = Math.sin(elapsed * 1.7 + sb.phase) * 0.06;
      }

      // Soaring sea birds
      for (const b of birds) {
        const a = elapsed * b.speed + b.phase;
        b.group.position.set(
          b.center.x + Math.cos(a) * b.rx,
          b.y + Math.sin(elapsed * 1.5 + b.phase) * 0.65,
          b.center.z + Math.sin(a) * b.rz
        );
        b.group.rotation.y = -a;
        const flap = Math.sin(elapsed * 8.5 + b.phase) * 0.5;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }

      // Gently drifting twilight clouds
      for (const c of cloudSprites) {
        c.sprite.position.x = c.baseX + Math.sin(elapsed * 0.06 * c.speed + c.baseX) * 3.5;
      }

      // Pulsing waterfall mist
      for (const m of mistSprites) {
        const pulse = 0.9 + Math.sin(elapsed * 2.2 + m.phase) * 0.14;
        m.sprite.scale.set(m.baseScale * pulse, m.baseScale * 0.65 * pulse, 1);
      }

      // Fireflies gentle vertical shimmer
      const attr = ffGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < fireflyCount; i++) {
        attr.setY(i, ffBaseY[i] + Math.sin(elapsed * 1.15 + ffPhase[i]) * 0.55);
      }
      attr.needsUpdate = true;

      // Hover & Selection island response
      const activeId = selectedId ?? hoveredId;
      for (const def of EXPLORE_WORLDS) {
        const wg = worldGroups.get(def.id);
        if (!wg) continue;
        const isSel = def.id === selectedId;
        const isHov = def.id === hoveredId;
        const targetScale = isSel ? 1.06 : isHov ? 1.03 : 1.0;
        tmpTargetScale.set(targetScale, targetScale, targetScale);
        wg.scale.lerp(tmpTargetScale, Math.min(1, dt * 7));

        const ring = wg.getObjectByName('accentRing') as THREE.Mesh | undefined;
        if (ring && ring.material instanceof THREE.MeshBasicMaterial) {
          const targetOp = isSel ? 0.28 : isHov ? 0.18 : 0.04;
          ring.material.opacity = THREE.MathUtils.lerp(ring.material.opacity, targetOp, Math.min(1, dt * 8));
        }
      }

      if (activeId) {
        const def = EXPLORE_WORLDS.find((w) => w.id === activeId);
        const wg = def ? worldGroups.get(def.id) : undefined;
        if (def && wg) {
          selectionRing.position.set(wg.position.x, wg.position.y + 0.12, wg.position.z);
          const s = (def.radius / 4.8) * (selectedId === activeId ? 1.1 : 1.02);
          selectionRing.scale.set(s, s, 1);
          portalRingMat.uniforms.uColor.value.setHex(def.accentColor);
          portalRingMat.uniforms.uIntensity.value = selectedId === activeId ? 0.32 : 0.22;
        }
      } else {
        selectionRing.position.y = -100;
      }
    },
  };
}
