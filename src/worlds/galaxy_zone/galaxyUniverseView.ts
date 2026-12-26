import * as THREE from 'three';
import { createCosmicSkyDomeShader, type GalaxyMaterialSet } from './galaxyMaterials';
import {
  GALAXY_DESTINATIONS,
  type GalaxyDestinationId,
  type GalaxyInteractable,
} from './galaxyTypes';

export interface GalaxyUniverseHandle {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  destinationHitTargets: THREE.Object3D[];
  spacecraftAnchor: THREE.Vector3;
  playerSpawn: THREE.Vector3;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

function buildMiniDestinationLandmark(
  destId: GalaxyDestinationId,
  mats: GalaxyMaterialSet
): THREE.Group {
  const g = new THREE.Group();

  if (destId === 'central_space_station') {
    // Circular multi-ring station + glowing blue central spire & dome
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.72, 10, 40), mats.stationHull);
    outerRing.rotation.x = Math.PI / 2;
    g.add(outerRing);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.22, 8, 40), mats.cyanGlow);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.52;
    g.add(glowRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.5, 10, 32), mats.stationDarkMetal);
    innerRing.rotation.x = Math.PI / 2;
    g.add(innerRing);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.glassDome);
    dome.position.y = 0.2;
    g.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 6.2, 8), mats.cyanGlow);
    spire.position.y = 4.2;
    g.add(spire);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 7.6), mats.stationHull);
      arm.position.set(Math.sin(a) * 4.5, 0, Math.cos(a) * 4.5);
      arm.rotation.y = a;
      g.add(arm);
    }
  } else if (destId === 'lunar_base') {
    // Recognisable cratered grey lunar body + habitation domes + illuminated spire
    const moon = new THREE.Mesh(new THREE.SphereGeometry(6.2, 22, 16), mats.lunarRegolith);
    moon.scale.set(1.18, 0.58, 1.12);
    moon.position.y = -2.2;
    g.add(moon);
    for (const [dx, dz, r] of [
      [-2.1, -0.6, 1.4],
      [2.2, 0.8, 1.2],
      [0.2, 2.0, 1.0],
    ]) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.glassDome);
      d.position.set(dx, 1.15, dz);
      g.add(d);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.48, 5.2, 8), mats.stationHull);
    spire.position.set(0, 3.6, -0.5);
    g.add(spire);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), mats.cyanGlow);
    beacon.position.set(0, 6.4, -0.5);
    g.add(beacon);
  } else if (destId === 'alien_planet') {
    // Pink/purple terraced alien landscape + glowing trees + waterfall
    const base = new THREE.Mesh(new THREE.ConeGeometry(6.6, 5.2, 12), mats.alienRock);
    base.rotation.x = Math.PI;
    base.position.y = -2.4;
    g.add(base);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 0.8, 16), mats.alienSoil);
    top.position.y = 0.2;
    g.add(top);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 2.4 + (i % 3) * 1.1;
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.15, 0),
        i % 2 === 0 ? mats.alienFoliagePink : mats.alienFoliageViolet
      );
      canopy.position.set(Math.cos(a) * r, 1.8 + (i % 2) * 0.8, Math.sin(a) * r);
      g.add(canopy);
    }
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 4.2), mats.waterfallMat);
    wf.position.set(0, -1.2, 5.4);
    g.add(wf);
  } else if (destId === 'crystal_planet') {
    // Enormous blue & violet crystal formations + orbital ring
    const base = new THREE.Mesh(new THREE.ConeGeometry(6.4, 4.8, 10), mats.crystalGround);
    base.rotation.x = Math.PI;
    base.position.y = -2.2;
    g.add(base);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const rad = i === 0 ? 0 : 2.2 + (i % 3) * 1.25;
      const h = i === 0 ? 7.4 : 3.2 + (i % 4) * 1.1;
      const cry = new THREE.Mesh(
        new THREE.ConeGeometry(0.75 + (i === 0 ? 0.45 : 0), h, 6),
        i % 2 === 0 ? mats.crystalBlue : mats.crystalViolet
      );
      cry.position.set(Math.cos(a) * rad, h * 0.45, Math.sin(a) * rad);
      cry.rotation.z = (i % 3 - 1) * 0.16;
      g.add(cry);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.25, 8, 36), mats.cyanGlow);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.6;
    g.add(ring);
  } else if (destId === 'cosmic_observatory') {
    // Rocky floating island + giant angled satellite dish + twin domes
    const rock = new THREE.Mesh(new THREE.ConeGeometry(6.0, 5.2, 12), mats.observatoryStone);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.4;
    g.add(rock);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, 0.6, 16), mats.observatoryStone);
    cap.position.y = 0.2;
    g.add(cap);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
      mats.observatorySilver
    );
    dish.position.set(0.6, 3.0, 0);
    dish.rotation.set(0.65, 0.4, -0.45);
    g.add(dish);
    for (const dx of [-2.8, 3.2]) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.observatorySilver);
      d.position.set(dx, 0.5, -1.2);
      g.add(d);
    }
  } else if (destId === 'nebula_zone') {
    // Enormous colourful nebula vortex + gigantic circular viewing ring
    const vortex = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mats.nebulaVortexMat);
    vortex.rotation.x = -Math.PI / 2;
    vortex.position.y = -0.3;
    g.add(vortex);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.45, 10, 40), mats.stationHull);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const glow = new THREE.Mesh(new THREE.TorusGeometry(5.8, 0.16, 8, 40), mats.magentaGlow);
    glow.rotation.x = Math.PI / 2;
    glow.position.y = 0.36;
    g.add(glow);
  } else if (destId === 'space_research_centre') {
    // Floating island + white laboratory towers + glass domes + central ring
    const rock = new THREE.Mesh(new THREE.ConeGeometry(6.2, 5.0, 12), mats.observatoryStone);
    rock.rotation.x = Math.PI;
    rock.position.y = -2.4;
    g.add(rock);
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, 0.6, 18), mats.researchWhite);
    deck.position.y = 0.2;
    g.add(deck);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.22, 8, 28), mats.cyanGlow);
    ring.position.set(0, 2.2, 0);
    g.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.glassDome);
    dome.position.set(-2.4, 0.5, -1.2);
    g.add(dome);
    for (const [tx, tz, h] of [
      [2.6, -1.5, 5.0],
      [3.5, 0.8, 3.6],
    ]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, h, 8), mats.researchWhite);
      tw.position.set(tx, 0.5 + h * 0.5, tz);
      g.add(tw);
    }
  } else if (destId === 'asteroid_station') {
    // Rugged asteroid integrated with amber-lit mining cranes & outpost
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4, 1), mats.asteroidRock);
    rock.scale.set(1.22, 0.78, 1.05);
    rock.position.y = -1.6;
    g.add(rock);
    const crane = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.55), mats.machineryYellow);
    crane.position.set(0.6, 3.2, -0.5);
    g.add(crane);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 0.4), mats.machineryYellow);
    boom.position.set(2.2, 5.4, -0.5);
    g.add(boom);
    for (const [bx, bz] of [
      [-1.8, 0.8],
      [1.4, 1.4],
      [-0.6, -1.8],
    ]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.5), mats.industrialSteel);
      b.position.set(bx, 1.8, bz);
      g.add(b);
      const lit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 1.6), mats.amberGlow);
      lit.position.set(bx, 2.2, bz);
      g.add(lit);
    }
  } else if (destId === 'interplanetary_dock') {
    // Multi-runway spaceport + control tower + docked spacecraft
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.7, 7.6), mats.stationDarkMetal);
    g.add(deck);
    const rw1 = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.08, 2.2), mats.runwayAsphalt);
    rw1.position.set(0, 0.4, -1.8);
    g.add(rw1);
    const rw2 = rw1.clone();
    rw2.position.z = 1.8;
    g.add(rw2);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.2, 8), mats.stationHull);
    tower.position.set(-2.2, 2.8, 0);
    g.add(tower);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.9, 0.7, 10), mats.cyanGlow);
    topCap.position.set(-2.2, 5.4, 0);
    g.add(topCap);
  } else {
    // 10. Galactic Viewpoint — circular glass-and-gold platform + blue central core
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.4, 0.55, 28), mats.stationDarkMetal);
    g.add(disc);
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.22, 8, 36), mats.stationGoldTrim);
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = 0.3;
    g.add(goldRim);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4.8, 8), mats.cyanGlow);
    core.position.y = 2.6;
    g.add(core);
  }

  return g;
}

export function buildGalaxyUniverseView(
  mats: GalaxyMaterialSet,
  interactables: GalaxyInteractable[]
): GalaxyUniverseHandle {
  const group = new THREE.Group();
  group.name = 'GalaxyUniverseMainEnv';

  const walkTargets: THREE.Object3D[] = [];
  const destinationHitTargets: THREE.Object3D[] = [];
  const disposables: Array<{ dispose(): void }> = [];

  // 1. Vast Deep-Space Cosmic Sky Dome
  const skyMat = createCosmicSkyDomeShader(0x030616, 0x0e1438, 0x5c1f9c, 0x165da8);
  disposables.push(skyMat);
  const skyGeo = new THREE.SphereGeometry(280, 32, 20);
  disposables.push(skyGeo);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Multi-Layered 3D Parallax Starfields (near, mid, far)
  const starCount = 1600;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 2.39996) % (Math.PI * 2));
    const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
    const r = 95 + (i % 7) * 24;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const c =
      i % 5 === 0
        ? [1.0, 0.85, 0.65]
        : i % 5 === 1
          ? [0.65, 0.90, 1.0]
          : i % 5 === 2
            ? [0.95, 0.68, 1.0]
            : [0.95, 0.97, 1.0];
    starCol[i * 3] = c[0];
    starCol[i * 3 + 1] = c[1];
    starCol[i * 3 + 2] = c[2];
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: 2.2,
    map: mats.glowSpriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(starGeo, starMat);
  const starPoints = new THREE.Points(starGeo, starMat);
  group.add(starPoints);

  // 3. Distant Spiral Galaxies & Nebulae Billboards
  const spiralPlanes: THREE.Mesh[] = [];
  const spiralConfigs: Array<{ pos: [number, number, number]; scale: number; rot: [number, number, number] }> = [
    { pos: [-115, 28, -72], scale: 72, rot: [0.35, 0.72, 0.15] },
    { pos: [95, 48, -110], scale: 58, rot: [0.22, -0.58, -0.22] },
    { pos: [110, 10, 88], scale: 64, rot: [-0.28, -2.3, 0.18] },
  ];
  const spiralMat = new THREE.MeshBasicMaterial({
    map: mats.spiralGalaxyTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(spiralMat);
  for (const sc of spiralConfigs) {
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(sc.scale, sc.scale), spiralMat);
    sp.position.set(...sc.pos);
    sp.rotation.set(...sc.rot);
    group.add(sp);
    spiralPlanes.push(sp);
  }

  // Colorful volumetric-style Nebula Cloud Sprites
  const nebulaColors = [0xff58c8, 0x8644ff, 0x34a8ff, 0xe848b8, 0x62d8ff];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const dist = 105 + (i % 3) * 35;
    const sMat = new THREE.SpriteMaterial({
      map: mats.nebulaCloudTex,
      color: nebulaColors[i % nebulaColors.length],
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    disposables.push(sMat);
    const sprite = new THREE.Sprite(sMat);
    sprite.position.set(Math.cos(a) * dist, -12 + (i % 5) * 14, Math.sin(a) * dist);
    const sz = 52 + (i % 4) * 18;
    sprite.scale.set(sz, sz, 1);
    group.add(sprite);
  }

  // 4. Distant Ringed Planets & Celestial Bodies
  const planetDefs: Array<{ pos: [number, number, number]; r: number; col: number; ringed?: boolean }> = [
    { pos: [48, 36, -98], r: 16, col: 0x6a58b8, ringed: true },
    { pos: [-110, -14, 66], r: 22, col: 0x3c6ca8, ringed: true },
    { pos: [122, -16, -24], r: 18, col: 0x9c487c },
    { pos: [-26, 52, -126], r: 11, col: 0xb88652 },
  ];
  for (const pd of planetDefs) {
    const pMat = new THREE.MeshStandardMaterial({ color: pd.col, roughness: 0.72, metalness: 0.12 });
    disposables.push(pMat);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(pd.r, 24, 18), pMat);
    planet.position.set(...pd.pos);
    group.add(planet);
    if (pd.ringed) {
      const rMat = new THREE.MeshStandardMaterial({
        color: 0xd4c2ff,
        roughness: 0.55,
        metalness: 0.2,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      });
      disposables.push(rMat);
      const ring = new THREE.Mesh(new THREE.RingGeometry(pd.r * 1.35, pd.r * 2.1, 42), rMat);
      ring.position.set(...pd.pos);
      ring.rotation.set(1.22, 0.24, 0.3);
      group.add(ring);
    }
  }

  // 5. Instanced Drifting Asteroid Field
  const asteroidCount = 140;
  const astGeo = new THREE.DodecahedronGeometry(1.0, 0);
  disposables.push(astGeo);
  const astInst = new THREE.InstancedMesh(astGeo, mats.asteroidRock, asteroidCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < asteroidCount; i++) {
    const a = (i / asteroidCount) * Math.PI * 2 * 3.1;
    const rad = 28 + (i % 9) * 11.5;
    const y = -18 + ((i * 19) % 42);
    dummy.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    const sc = 0.45 + (i % 5) * 0.36;
    dummy.scale.set(sc * 1.2, sc * 0.85, sc);
    dummy.updateMatrix();
    astInst.setMatrixAt(i, dummy.matrix);
  }
  astInst.instanceMatrix.needsUpdate = true;
  group.add(astInst);

  // 6. All 10 Recognisable 3D Destination Representations positioned per Master Map
  const destinationNodes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
  const hubPos = new THREE.Vector3(0, 14, -26); // Offset behind the player arrival platform so all 10 destinations spread out cinematically in front & around!
  const universeScale = 1.18;

  for (const dest of GALAXY_DESTINATIONS) {
    const node = buildMiniDestinationLandmark(dest.id, mats);
    const wx = dest.spacePos[0] * universeScale;
    const wy = dest.spacePos[1] + 10;
    const wz = dest.spacePos[2] * universeScale - 42;
    node.position.set(wx, wy, wz);
    group.add(node);
    destinationNodes.push({ group: node, baseY: wy, phase: dest.index * 0.65 });

    // Invisible click target sphere for selecting destinations directly in space
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.set(wx, wy + 1.5, wz);
    hitSphere.userData = { galaxyDestId: dest.id };
    group.add(hitSphere);
    destinationHitTargets.push(hitSphere);

    // Glowing transit lane connecting Central Space Station to outer destinations
    if (dest.id !== 'central_space_station') {
      const start = new THREE.Vector3(0, 14, -42);
      const end = new THREE.Vector3(wx, wy, wz);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 4.5;
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.14, 6, false);
      disposables.push(tubeGeo);
      const tube = new THREE.Mesh(tubeGeo, mats.cyanGlow);
      group.add(tube);
    }
  }

  // 7. Ambient Distant Spacecraft cruising across Galaxy Zone
  const cruisers: Array<{ mesh: THREE.Group; angle: number; radius: number; height: number; speed: number }> = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.4, 6), mats.stationHull);
    body.rotation.x = Math.PI / 2;
    c.add(body);
    const thr = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), mats.cyanGlow);
    thr.position.z = -1.2;
    c.add(thr);
    group.add(c);
    cruisers.push({
      mesh: c,
      angle: (i / 6) * Math.PI * 2,
      radius: 36 + i * 10,
      height: 12 + (i % 3) * 8,
      speed: 0.14 + (i % 3) * 0.05,
    });
  }

  // 8. Playable Galaxy Zone Orbital Hub Deck (where Sishna stands beside her Personal Spacecraft)
  const hubDeck = new THREE.Group();
  hubDeck.position.set(0, 0, 0);

  const deckRadius = 15.5;
  const mainPlatform = new THREE.Mesh(new THREE.CylinderGeometry(deckRadius, deckRadius * 0.94, 0.9, 36), mats.stationDeck);
  mainPlatform.position.y = -0.45;
  mainPlatform.receiveShadow = true;
  hubDeck.add(mainPlatform);
  walkTargets.push(mainPlatform);

  const outerGoldRing = new THREE.Mesh(new THREE.TorusGeometry(deckRadius, 0.22, 10, 48), mats.stationGoldTrim);
  outerGoldRing.rotation.x = Math.PI / 2;
  outerGoldRing.position.y = 0.05;
  hubDeck.add(outerGoldRing);

  const innerCyanRing = new THREE.Mesh(new THREE.TorusGeometry(deckRadius - 1.1, 0.1, 8, 48), mats.cyanGlow);
  innerCyanRing.rotation.x = Math.PI / 2;
  innerCyanRing.position.y = 0.06;
  hubDeck.add(innerCyanRing);

  // Protective low glass railing around the orbital deck
  const railRing = new THREE.Mesh(
    new THREE.CylinderGeometry(deckRadius - 0.15, deckRadius - 0.15, 1.05, 36, 1, true),
    mats.glassRailing
  );
  railRing.position.y = 0.55;
  hubDeck.add(railRing);

  // Illuminated Spacecraft Launchpad on the front-left of the hub deck
  const spacecraftAnchor = new THREE.Vector3(-4.6, 0.04, -3.2);
  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.16, 28), mats.stationDarkMetal);
  padBase.position.set(spacecraftAnchor.x, 0.08, spacecraftAnchor.z);
  padBase.receiveShadow = true;
  hubDeck.add(padBase);
  walkTargets.push(padBase);

  const padGlow = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.11, 8, 36), mats.cyanGlow);
  padGlow.rotation.x = Math.PI / 2;
  padGlow.position.set(spacecraftAnchor.x, 0.18, spacecraftAnchor.z);
  hubDeck.add(padGlow);

  // Holographic Star-Map Console on the right side of the deck
  const consoleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 1.15, 12), mats.stationDarkMetal);
  consoleBase.position.set(5.4, 0.58, -2.0);
  hubDeck.add(consoleBase);
  const holoOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 1), mats.cyanGlow);
  holoOrb.position.set(5.4, 1.85, -2.0);
  hubDeck.add(holoOrb);

  // Sleek illuminated cosmic bench for Sishna to sit & gaze at the universe
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.8), mats.stationHull);
  bench.position.set(4.6, 0.24, 4.4);
  bench.rotation.y = -0.5;
  hubDeck.add(bench);

  group.add(hubDeck);

  // Register hub interactables
  interactables.push(
    {
      id: 'hub_personal_spacecraft',
      label: 'Personal Spacecraft',
      actionVerb: 'Open Destination Console',
      kind: 'spacecraft',
      x: spacecraftAnchor.x,
      y: 0,
      z: spacecraftAnchor.z,
      radius: 5.5,
    },
    {
      id: 'hub_starmap_console',
      label: 'Galaxy Zone Star-Chart Console',
      actionVerb: 'Open Destination Console',
      kind: 'spacecraft',
      x: 5.4,
      y: 0,
      z: -2.0,
      radius: 3.4,
    },
    {
      id: 'hub_cosmic_bench',
      label: 'Cosmic Observation Bench',
      actionVerb: 'Sit & Gaze at Universe',
      kind: 'seat',
      x: 4.6,
      y: 0,
      z: 4.4,
      radius: 2.6,
      seatPos: new THREE.Vector3(4.6, 0.48, 4.4),
      seatRotY: -0.5 + Math.PI,
    }
  );

  // Keep unused hubPos referenced cleanly
  void hubPos;

  return {
    group,
    walkTargets,
    destinationHitTargets,
    spacecraftAnchor,
    playerSpawn: new THREE.Vector3(1.2, 0, 5.2),
    update(dt: number, elapsed: number) {
      skyMat.uniforms.uTime.value = elapsed;
      mats.nebulaVortexMat.uniforms.uTime.value = elapsed;
      mats.waterfallMat.uniforms.uTime.value = elapsed;
      starPoints.rotation.y = elapsed * 0.006;
      holoOrb.rotation.y = elapsed * 1.1;
      holoOrb.position.y = 1.85 + Math.sin(elapsed * 2.2) * 0.12;

      for (const sp of spiralPlanes) {
        sp.rotation.z += dt * 0.025;
      }
      for (const dn of destinationNodes) {
        dn.group.position.y = dn.baseY + Math.sin(elapsed * 0.75 + dn.phase) * 0.45;
        dn.group.rotation.y += dt * 0.04;
      }
      for (const c of cruisers) {
        c.angle += dt * c.speed;
        const nx = Math.cos(c.angle) * c.radius;
        const nz = Math.sin(c.angle) * c.radius - 32;
        const ny = c.height + Math.sin(c.angle * 2) * 2.4;
        const tx = Math.cos(c.angle + 0.05) * c.radius;
        const tz = Math.sin(c.angle + 0.05) * c.radius - 32;
        c.mesh.position.set(nx, ny, nz);
        c.mesh.lookAt(tx, ny, tz);
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
