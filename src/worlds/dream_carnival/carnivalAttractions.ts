import * as THREE from 'three';
import {
  addCarnivalBench,
  addCarnivalLampPost,
  addFestiveStringLights,
  addFloweringBush,
  addRoyalBannerPost,
  createCarnivalSignTexture,
  tagCarnivalInteractable,
  type CarnivalMaterialPalette,
} from './carnivalMaterials';
import type {
  CarnivalBoxCollider,
  CarnivalCircleCollider,
  CarnivalInteractable,
} from './carnivalTypes';

export interface CarnivalAttractionsHandle {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
  getFerrisRiderTransform(outPos: THREE.Vector3): number;
  getCarouselRiderTransform(outPos: THREE.Vector3): number;
  getCoasterRiderTransform(outPos: THREE.Vector3): number;
  getTeacupsRiderTransform(outPos: THREE.Vector3): number;
  getFlyingChairsRiderTransform(outPos: THREE.Vector3): number;
}

/**
 * Builds Dream Carnival Sublocations 1–6 matching the 5 reference collages:
 * 1. Grand Carnival Entrance (multi-turret gateway, side arches, twin glowing fountains, ticket booths)
 * 2. Ferris Wheel Plaza (giant purple/pink/gold DREAM CARNIVAL wheel, 16 enclosed gondolas, ticket & snack stalls)
 * 3. Roller Coaster Zone (SKY THRILL arch, red-and-white vertical 360° loop track, boardable 4-car train)
 * 4. Carousel Garden (red-and-gold canopy, 8 bobbing horses + 2 royal carriages, flowerbeds, boardable)
 * 5. Fantasy Ride Street (FANTASY RIDE STREET arch, Teacups, Flying Chairs, Airship Ride, Mini Roller, kiosks)
 * 6. Festival Stage (truss canopy, twin giant Star LED screens, speakers, FOH booth, backstage, dance floor)
 */
export function buildCarnivalAttractions(
  mats: CarnivalMaterialPalette,
  interactables: CarnivalInteractable[],
  boxColliders: CarnivalBoxCollider[],
  circleColliders: CarnivalCircleCollider[]
): CarnivalAttractionsHandle {
  const group = new THREE.Group();
  group.name = 'DreamCarnivalAttractions';

  // =========================================================================
  // 1. GRAND CARNIVAL ENTRANCE (0, 0, 58)
  // =========================================================================
  const entGroup = new THREE.Group();
  entGroup.position.set(0, 0, 58);
  group.add(entGroup);

  // Twin grand stone gate piers + tall fairytale spires
  for (const sx of [-6.4, 6.4]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.7, 8.6, 2.7), mats.plazaStoneMat);
    pier.position.set(sx, 4.3, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    entGroup.add(pier);

    const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 4.0, 12), mats.creamWallMat);
    turret.position.set(sx, 10.4, 0);
    entGroup.add(turret);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.6, 12), mats.blueRoofMat);
    roof.position.set(sx, 14.6, 0);
    entGroup.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), mats.neonGoldMat);
    finial.position.set(sx, 17.1, 0);
    entGroup.add(finial);

    const band = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.36, 2.9), mats.neonGoldMat);
    band.position.set(sx, 8.1, 0);
    entGroup.add(band);

    boxColliders.push({
      id: `ent_pier_${sx > 0 ? 'e' : 'w'}`,
      minX: sx - 1.5,
      maxX: sx + 1.5,
      minZ: 58 - 1.5,
      maxZ: 58 + 1.5,
    });
  }

  // Outer fairytale towers connected by side pedestrian arches (matching Collage 01!)
  for (const sx of [-12.6, 12.6]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.48, 7.6, 12), mats.creamWallMat);
    tower.position.set(sx, 3.8, 0.4);
    tower.castShadow = true;
    entGroup.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 4.2, 12), mats.purpleRoofMat);
    roof.position.set(sx, 9.6, 0.4);
    entGroup.add(roof);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mats.neonGoldMat);
    fin.position.set(sx, 11.8, 0.4);
    entGroup.add(fin);

    // Side pedestrian arch spanning between inner pier (±6.4) and outer tower (±12.6)
    const sideArch = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.36, 8, 20, Math.PI), mats.goldMat);
    sideArch.position.set(sx > 0 ? 9.5 : -9.5, 4.2, 0.2);
    entGroup.add(sideArch);

    circleColliders.push({ id: `ent_outer_${sx > 0 ? 'e' : 'w'}`, x: sx, z: 58.4, radius: 1.55 });
  }

  // Central crown spire above the DREAM CARNIVAL arch
  const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.8, 8), mats.blueRoofMat);
  crownSpire.position.set(0, 13.5, 0);
  entGroup.add(crownSpire);
  const crownOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), mats.neonGoldMat);
  crownOrb.position.set(0, 15.6, 0);
  entGroup.add(crownOrb);

  // Grand arched gateway span & glowing DREAM CARNIVAL marquee
  const archSpan = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.62, 10, 28, Math.PI), mats.goldMat);
  archSpan.position.set(0, 5.4, 0);
  entGroup.add(archSpan);

  const entSignTex = createCarnivalSignTexture('DREAM CARNIVAL', '#b01842', '#ffd86b', '#fff8e2', 'MAIN GATEWAY TO A WORLD OF JOY');
  const entBanner = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 2.7, 0.58),
    new THREE.MeshStandardMaterial({
      map: entSignTex,
      emissiveMap: entSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.94,
      roughness: 0.25,
    })
  );
  entBanner.position.set(0, 9.6, 0.2);
  entGroup.add(entBanner);

  // Twin Octagonal Ticket Booths flanking the entrance
  for (const [idx, sx] of [[-9.6, 6.0], [9.6, 6.0]].entries()) {
    const bx = sx[0];
    const bz = 58 + sx[1];
    const booth = new THREE.Group();
    booth.position.set(bx, 0, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.75, 2.8, 8), mats.creamWallMat);
    body.position.y = 1.4;
    body.castShadow = true;
    booth.add(body);
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.16, 8), mats.woodMat);
    counter.position.y = 1.08;
    booth.add(counter);
    const windowGlow = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.14), mats.warmLampMat);
    windowGlow.position.set(0, 1.75, 1.52);
    booth.add(windowGlow);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.9, 8), idx === 0 ? mats.redStripeMat : mats.purpleStripeMat);
    canopy.position.y = 3.75;
    booth.add(canopy);
    const signTex = createCarnivalSignTexture('TICKETS', '#7c1a54', '#ffd86b', '#fff8e2');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.65, 0.14),
      new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.85 })
    );
    sign.position.set(0, 2.88, 1.56);
    booth.add(sign);

    const id = idx === 0 ? 'ticket_booth_west' : 'ticket_booth_east';
    tagCarnivalInteractable(booth, id);
    group.add(booth);

    boxColliders.push({ id: `col_${id}`, minX: bx - 1.85, maxX: bx + 1.85, minZ: bz - 1.85, maxZ: bz + 1.85 });
    interactables.push({
      id,
      kind: 'ticket_booth',
      label: idx === 0 ? 'West Ticket Booth' : 'East Ticket Booth',
      actionVerb: 'Collect Pass',
      position: new THREE.Vector3(bx, 0, bz + 2.5),
      radius: 2.9,
    });
  }

  // Twin Multi-Tiered Glowing Blue Fountains flanking the Entrance Plaza
  const fountainJets: THREE.Mesh[] = [];
  for (const [fx, fz] of [[-12.2, 68.5], [12.2, 68.5], [-10.0, 44], [10.0, 44]]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.65, 22), mats.plazaStoneMat);
    basin.position.set(fx, 0.32, fz);
    group.add(basin);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.55, 20), mats.fountainWaterMat);
    water.position.set(fx, 0.42, fz);
    group.add(water);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.65, 0.42, 16), mats.plazaStoneMat);
    tier2.position.set(fx, 1.45, fz);
    group.add(tier2);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 2.4, 12), mats.goldMat);
    spire.position.set(fx, 1.35, fz);
    group.add(spire);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.8, 12), mats.neonCyanMat);
    jet.position.set(fx, 3.05, fz);
    group.add(jet);
    fountainJets.push(jet);
    circleColliders.push({ id: `ent_fountain_${fx}_${fz}`, x: fx, z: fz, radius: 3.15 });
  }

  addCarnivalBench(group, mats, -6.2, 0, 68.5, Math.PI / 2, 'bench_ent_w', 'Entrance Promenade Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, 6.2, 0, 68.5, -Math.PI / 2, 'bench_ent_e', 'Entrance Promenade Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, -6.4, 0, 38.0, Math.PI / 2, 'bench_ave_w', 'Grand Boulevard Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, 6.4, 0, 38.0, -Math.PI / 2, 'bench_ave_e', 'Grand Boulevard Bench', interactables, boxColliders);

  for (const lz of [68, 52, 36]) {
    addCarnivalLampPost(group, mats, -6.6, 0, lz, circleColliders);
    addCarnivalLampPost(group, mats, 6.6, 0, lz, circleColliders);
    addFestiveStringLights(group, mats, -6.6, 3.85, lz, 6.6, 3.85, lz, 8);
  }

  // =========================================================================
  // 4. CAROUSEL GARDEN — CENTRAL ROYAL HUB (0, 0, 12)
  // =========================================================================
  const carouselCenter = new THREE.Vector3(0, 0, 12);
  const carouselBase = new THREE.Group();
  carouselBase.position.copy(carouselCenter);
  group.add(carouselBase);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 9.3, 0.55, 32), mats.plazaStoneMat);
  deck.position.y = 0.275;
  deck.receiveShadow = true;
  carouselBase.add(deck);
  const deckRim = new THREE.Mesh(new THREE.TorusGeometry(8.9, 0.15, 8, 36), mats.neonGoldMat);
  deckRim.rotation.x = Math.PI / 2;
  deckRim.position.y = 0.56;
  carouselBase.add(deckRim);

  const carouselRotor = new THREE.Group();
  carouselRotor.position.y = 0.55;
  carouselBase.add(carouselRotor);

  // Ornate mirrored central column with golden panels
  const centerDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 5.5, 16), mats.royalWallMat);
  centerDrum.position.y = 2.75;
  carouselRotor.add(centerDrum);
  for (const ry of [1.2, 3.2, 4.8]) {
    const drumRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.13, 8, 24), mats.neonGoldMat);
    drumRing.rotation.x = Math.PI / 2;
    drumRing.position.y = ry;
    carouselRotor.add(drumRing);
  }

  // Red-and-Gold Striped Canopy Roof & Decorative Frieze
  const canopyCone = new THREE.Mesh(new THREE.ConeGeometry(9.4, 4.6, 24), mats.redStripeMat);
  canopyCone.position.y = 7.5;
  canopyCone.castShadow = true;
  carouselRotor.add(canopyCone);

  const canopyCrown = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.82, 24), mats.goldMat);
  canopyCrown.position.y = 5.2;
  carouselRotor.add(canopyCrown);

  const topSpire = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), mats.neonGoldMat);
  topSpire.position.y = 9.95;
  carouselRotor.add(topSpire);

  const fairyBulbGeo = new THREE.SphereGeometry(0.14, 6, 6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const bulb = new THREE.Mesh(fairyBulbGeo, i % 2 === 0 ? mats.warmLampMat : mats.neonPinkMat);
    bulb.position.set(Math.cos(a) * 9.25, 5.05, Math.sin(a) * 9.25);
    carouselRotor.add(bulb);
  }

  // 8 Bobbing Sculpted Carousel Horses + 2 Royal Crimson-and-Gold Carriage Seats!
  const carouselHorses: Array<{ group: THREE.Group; phase: number; angle: number }> = [];
  const horseCoatHexes = [0xfff6ea, 0xffd0e6, 0xd8ecff, 0xffe4b8, 0xf2d8ff, 0xfff6ea, 0xffc6d8, 0xd0f4ff];
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const rx = Math.cos(ang) * 6.3;
    const rz = Math.sin(ang) * 6.3;

    if (i === 2 || i === 7) {
      // Ornate Royal Carriage Seat
      const carriage = new THREE.Group();
      carriage.position.set(rx, 0.75, rz);
      carriage.rotation.y = -ang;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.5), mats.redMetalMat);
      body.position.y = 0.45;
      carriage.add(body);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 1.56), mats.goldMat);
      trim.position.y = 0.92;
      carriage.add(trim);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 1.25), mats.neonGoldMat);
      cushion.position.y = 0.42;
      carriage.add(cushion);
      carouselRotor.add(carriage);
      continue;
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 8), mats.goldMat);
    pole.position.set(rx, 2.6, rz);
    carouselRotor.add(pole);

    const horseGroup = new THREE.Group();
    horseGroup.position.set(rx, 1.35, rz);
    horseGroup.rotation.y = -ang;

    const coatMat = new THREE.MeshStandardMaterial({ color: horseCoatHexes[i % horseCoatHexes.length], roughness: 0.35, metalness: 0.12 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.88, 6, 10), coatMat);
    body.rotation.x = Math.PI / 2;
    horseGroup.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.65, 8), coatMat);
    neck.position.set(0, 0.38, 0.45);
    neck.rotation.x = 0.42;
    horseGroup.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.52), coatMat);
    head.position.set(0, 0.66, 0.68);
    head.rotation.x = 0.25;
    horseGroup.add(head);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.48), mats.neonGoldMat);
    saddle.position.set(0, 0.28, 0.0);
    horseGroup.add(saddle);

    carouselRotor.add(horseGroup);
    carouselHorses.push({ group: horseGroup, phase: (i / 10) * Math.PI * 2, angle: ang });
  }

  const carouselRideHit = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.4, 6.0, 16), new THREE.MeshBasicMaterial({ visible: false }));
  carouselRideHit.position.y = 3.0;
  carouselBase.add(carouselRideHit);
  tagCarnivalInteractable(carouselBase, 'ride_carousel');

  circleColliders.push({ id: 'col_carousel_deck', x: 0, z: 12, radius: 9.4 });
  interactables.push({
    id: 'ride_carousel',
    kind: 'ride_carousel',
    label: 'Royal Dream Carousel',
    actionVerb: 'Ride Carousel',
    position: new THREE.Vector3(0, 0, 22.4),
    radius: 3.6,
    exitPosition: new THREE.Vector3(0, 0, 22.8),
  });

  // Manicured Flowerbeds, Benches & Banners ringing Carousel Garden
  const gardenBenchAngles = [Math.PI * 0.25, Math.PI * 0.75, -Math.PI * 0.25, -Math.PI * 0.75];
  for (let i = 0; i < gardenBenchAngles.length; i++) {
    const a = gardenBenchAngles[i];
    const bx = Math.cos(a) * 15.2;
    const bz = 12 + Math.sin(a) * 15.2;
    const rotY = Math.atan2(-bx, 12 - bz);
    addCarnivalBench(group, mats, bx, 0, bz, rotY, `bench_carousel_${i}`, 'Carousel Garden Bench', interactables, boxColliders);

    const hx = Math.cos(a) * 17.6;
    const hz = 12 + Math.sin(a) * 17.6;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 1.5), mats.plazaStoneMat);
    curb.position.set(hx, 0.21, hz);
    curb.rotation.y = rotY;
    group.add(curb);
    addFloweringBush(group, mats, hx, 0.32, hz, 1.0, i);
    addCarnivalLampPost(group, mats, Math.cos(a + 0.18) * 15.6, 0, 12 + Math.sin(a + 0.18) * 15.6, circleColliders, mats.neonGoldMat);
    addRoyalBannerPost(group, mats, Math.cos(a - 0.18) * 16.0, 0, 12 + Math.sin(a - 0.18) * 16.0, rotY);
  }

  // =========================================================================
  // 2. FERRIS WHEEL PLAZA (-48, 0, -52)
  // =========================================================================
  const ferrisCenter = new THREE.Vector3(-48, 0, -52);
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.copy(ferrisCenter);
  group.add(ferrisGroup);

  const WHEEL_HUB_Y = 18.5;
  const WHEEL_RADIUS = 14.5;

  // Heavy A-frame support legs + cross-bracing
  for (const sideZ of [-2.6, 2.6]) {
    for (const dirX of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 20.5, 8), mats.darkSteelMat);
      leg.position.set(dirX * 4.0, WHEEL_HUB_Y * 0.5, sideZ);
      leg.rotation.z = dirX * 0.21;
      leg.castShadow = true;
      ferrisGroup.add(leg);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 0.28), mats.goldMat);
    brace.position.set(0, 7.5, sideZ);
    ferrisGroup.add(brace);
  }

  // Boarding platform below the wheel
  const fwPlatform = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.65, 6.4), mats.plazaStoneMat);
  fwPlatform.position.set(0, 0.32, 0);
  ferrisGroup.add(fwPlatform);

  // Rotating Giant Neon Purple/Pink/Gold Wheel
  const ferrisWheelRotor = new THREE.Group();
  ferrisWheelRotor.position.set(0, WHEEL_HUB_Y, 0);
  ferrisGroup.add(ferrisWheelRotor);

  const outerRimF = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS, 0.36, 10, 48), mats.neonPinkMat);
  outerRimF.position.z = 1.75;
  ferrisWheelRotor.add(outerRimF);
  const outerRimB = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS, 0.36, 10, 48), mats.neonPurpleMat);
  outerRimB.position.z = -1.75;
  ferrisWheelRotor.add(outerRimB);
  const midRim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS * 0.72, 0.22, 8, 40), mats.neonCyanMat);
  midRim.position.z = 1.5;
  ferrisWheelRotor.add(midRim);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS * 0.42, 0.2, 8, 32), mats.neonGoldMat);
  ferrisWheelRotor.add(innerRim);

  // Glowing center hub with "DREAM CARNIVAL" circular sign (matching Collage 02!)
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4.6, 24), mats.neonPurpleMat);
  hub.rotation.x = Math.PI / 2;
  ferrisWheelRotor.add(hub);
  const fwHubTex = createCarnivalSignTexture('DREAM', '#6c1888', '#ff78e0', '#fff8ff', 'CARNIVAL');
  const fwHubSign = new THREE.Mesh(
    new THREE.CircleGeometry(2.45, 24),
    new THREE.MeshStandardMaterial({ map: fwHubTex, emissiveMap: fwHubTex, emissive: 0xffffff, emissiveIntensity: 0.95 })
  );
  fwHubSign.position.z = 2.34;
  ferrisWheelRotor.add(fwHubSign);

  // 16 Spokes & Counter-Rotating Enclosed Panoramic Gondolas (matching Collage 02!)
  const ferrisGondolas: THREE.Group[] = [];
  const gondolaTrimMats = [mats.neonPinkMat, mats.neonCyanMat, mats.neonGoldMat, mats.neonPurpleMat];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, WHEEL_RADIUS * 2, 6),
      i % 2 === 0 ? mats.neonPurpleMat : mats.neonPinkMat
    );
    spoke.rotation.z = a;
    ferrisWheelRotor.add(spoke);

    const gPivot = new THREE.Group();
    gPivot.position.set(Math.cos(a) * WHEEL_RADIUS, Math.sin(a) * WHEEL_RADIUS, 0);

    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), mats.goldMat);
    hanger.position.y = -0.5;
    gPivot.add(hanger);

    // Lower gondola shell + panoramic glass cabin + illuminated roof
    const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 2.15), gondolaTrimMats[i % gondolaTrimMats.length]);
    lowerCab.position.y = -2.2;
    gPivot.add(lowerCab);
    const glassCab = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.9, 2.02), mats.glassMat);
    glassCab.position.y = -1.35;
    gPivot.add(glassCab);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 2.3), mats.goldMat);
    roof.position.y = -0.84;
    gPivot.add(roof);

    ferrisWheelRotor.add(gPivot);
    ferrisGondolas.push(gPivot);
  }

  tagCarnivalInteractable(ferrisGroup, 'ride_ferris_wheel');
  boxColliders.push({
    id: 'col_ferris_base',
    minX: ferrisCenter.x - 6.4,
    maxX: ferrisCenter.x + 6.4,
    minZ: ferrisCenter.z - 3.8,
    maxZ: ferrisCenter.z + 3.8,
  });
  interactables.push({
    id: 'ride_ferris_wheel',
    kind: 'ride_ferris_wheel',
    label: 'Dream Sky Ferris Wheel',
    actionVerb: 'Ride Ferris Wheel',
    position: new THREE.Vector3(ferrisCenter.x, 0, ferrisCenter.z + 5.6),
    radius: 4.4,
    exitPosition: new THREE.Vector3(ferrisCenter.x, 0, ferrisCenter.z + 6.4),
  });

  // FERRIS WHEEL Ticket Counter & SNACKS Refreshment Stall flanking the Compass-Rose Plaza (Collage 02!)
  const fwTicket = new THREE.Group();
  fwTicket.position.set(-34, 0, -48);
  fwTicket.rotation.y = -Math.PI * 0.28;
  const fwtBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 2.6), mats.creamWallMat);
  fwtBody.position.y = 1.3;
  fwTicket.add(fwtBody);
  const fwtRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 4), mats.purpleStripeMat);
  fwtRoof.rotation.y = Math.PI / 4;
  fwtRoof.position.y = 3.4;
  fwTicket.add(fwtRoof);
  const fwtTex = createCarnivalSignTexture('FERRIS WHEEL', '#4a1b8c', '#ff94e4', '#ffffff', 'TICKETS & BOARDING');
  const fwtSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.85, 0.16),
    new THREE.MeshStandardMaterial({ map: fwtTex, emissiveMap: fwtTex, emissive: 0xffffff, emissiveIntensity: 0.9 })
  );
  fwtSign.position.set(0, 2.75, 1.35);
  fwTicket.add(fwtSign);
  tagCarnivalInteractable(fwTicket, 'ticket_booth_ferris');
  group.add(fwTicket);
  boxColliders.push({ id: 'col_fw_ticket', minX: -36.5, maxX: -31.5, minZ: -50.2, maxZ: -45.8 });
  interactables.push({
    id: 'ticket_booth_ferris',
    kind: 'ticket_booth',
    label: 'Ferris Wheel Ticket Counter',
    actionVerb: 'Collect Pass',
    position: new THREE.Vector3(-35.5, 0, -45.2),
    radius: 2.8,
  });

  const fwSnack = new THREE.Group();
  fwSnack.position.set(-62, 0, -48);
  fwSnack.rotation.y = Math.PI * 0.28;
  const fwsBody = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.6, 2.6), mats.creamWallMat);
  fwsBody.position.y = 1.3;
  fwSnack.add(fwsBody);
  const fwsRoof = new THREE.Mesh(new THREE.ConeGeometry(3.1, 1.6, 4), mats.redStripeMat);
  fwsRoof.rotation.y = Math.PI / 4;
  fwsRoof.position.y = 3.4;
  fwSnack.add(fwsRoof);
  const fwsTex = createCarnivalSignTexture('SNACKS', '#b02438', '#ffd86b', '#fff8e2', 'PLAZA REFRESHMENTS');
  const fwsSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.85, 0.16),
    new THREE.MeshStandardMaterial({ map: fwsTex, emissiveMap: fwsTex, emissive: 0xffffff, emissiveIntensity: 0.9 })
  );
  fwsSign.position.set(0, 2.75, 1.35);
  fwSnack.add(fwsSign);
  tagCarnivalInteractable(fwSnack, 'food_ferris_snacks');
  group.add(fwSnack);
  boxColliders.push({ id: 'col_fw_snacks', minX: -64.5, maxX: -59.5, minZ: -50.2, maxZ: -45.8 });
  interactables.push({
    id: 'food_ferris_snacks',
    kind: 'food_counter',
    label: 'Ferris Plaza Snacks Stall',
    actionVerb: 'Order Treat',
    position: new THREE.Vector3(-60.5, 0, -45.2),
    radius: 2.8,
  });

  addCarnivalBench(group, mats, -38, 0, -39, -Math.PI / 2, 'bench_ferris_e', 'Ferris Plaza Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, -58, 0, -39, Math.PI / 2, 'bench_ferris_w', 'Ferris Plaza Bench', interactables, boxColliders);
  addCarnivalLampPost(group, mats, -36, 0, -44, circleColliders, mats.neonPinkMat);
  addCarnivalLampPost(group, mats, -60, 0, -44, circleColliders, mats.neonCyanMat);
  addFestiveStringLights(group, mats, -36, 3.85, -44, -36, 3.85, -34, 7);
  addFestiveStringLights(group, mats, -60, 3.85, -44, -60, 3.85, -34, 7);

  // =========================================================================
  // 3. ROLLER COASTER ZONE — SKY THRILL (58, 0, -46)
  // =========================================================================
  const rcGroup = new THREE.Group();
  rcGroup.position.set(58, 0, -46);
  group.add(rcGroup);

  // Sweeping red-and-white tubular coaster track WITH a dramatic vertical 360° loop! (Collage 03!)
  const trackPts = [
    new THREE.Vector3(-15, 3.0, 9),    // Station launch
    new THREE.Vector3(-4, 3.0, 10),    // Station exit
    new THREE.Vector3(8, 7.5, 8),      // First climb
    new THREE.Vector3(17, 17.5, 1),    // Tall summit 1
    new THREE.Vector3(19, 10.0, -9),   // Drop into loop
    new THREE.Vector3(12, 4.2, -14),   // Loop entry bottom
    new THREE.Vector3(8, 10.5, -16),   // Loop ascent
    new THREE.Vector3(4, 15.8, -14.5), // Loop apex (360°!)
    new THREE.Vector3(1, 9.8, -12.5),  // Loop descent
    new THREE.Vector3(-3, 4.6, -15),   // Loop exit
    new THREE.Vector3(-14, 14.2, -13), // Second high camelback hill
    new THREE.Vector3(-20, 7.8, -2),   // Banked final turn back to station
  ];
  const coasterCurve = new THREE.CatmullRomCurve3(trackPts, true, 'catmullrom', 0.42);
  const trackTube = new THREE.Mesh(new THREE.TubeGeometry(coasterCurve, 160, 0.38, 8, true), mats.redMetalMat);
  trackTube.castShadow = true;
  rcGroup.add(trackTube);

  const trackRailL = new THREE.Mesh(new THREE.TubeGeometry(coasterCurve, 160, 0.14, 6, true), mats.whiteSteelMat);
  trackRailL.position.y = 0.42;
  rcGroup.add(trackRailL);

  // White steel structural support columns & cross-braces (matching Collage 03!)
  for (let i = 0; i < 20; i++) {
    const pt = coasterCurve.getPoint(i / 20);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, pt.y, 8), mats.whiteSteelMat);
    pillar.position.set(pt.x, pt.y * 0.5, pt.z);
    rcGroup.add(pillar);
    if (pt.y > 7) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.35, 8), mats.redMetalMat);
      collar.position.set(pt.x, pt.y - 0.5, pt.z);
      rcGroup.add(collar);
    }
  }

  // Animated 4-car illuminated purple-and-gold coaster train (boardable!)
  const coasterCars: THREE.Group[] = [];
  const carMats = [mats.neonPurpleMat, mats.neonPinkMat, mats.neonGoldMat, mats.neonCyanMat];
  for (let i = 0; i < 4; i++) {
    const carG = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 2.25), carMats[i]);
    hull.position.y = 0.42;
    carG.add(hull);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 2.3), mats.neonGoldMat);
    trim.position.y = 0.85;
    carG.add(trim);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.65, 0.22), mats.darkSteelMat);
    seatBack.position.set(0, 0.95, -0.55);
    carG.add(seatBack);
    rcGroup.add(carG);
    coasterCars.push(carG);
  }

  // SKY THRILL Arched Entrance Gateway & Boarding Station (Collage 03!)
  const rcStation = new THREE.Group();
  rcStation.position.set(-6, 0, 12.5);
  const stDeck = new THREE.Mesh(new THREE.BoxGeometry(10.0, 1.4, 4.4), mats.royalWallMat);
  stDeck.position.y = 0.7;
  rcStation.add(stDeck);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.42, 5.0), mats.purpleStripeMat);
  stRoof.position.y = 4.3;
  rcStation.add(stRoof);
  for (const sx of [-4.6, 4.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 4.4, 8), mats.creamWallMat);
    col.position.set(sx, 2.2, 2.1);
    rcStation.add(col);
    const turret = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.6, 8), mats.purpleRoofMat);
    turret.position.set(sx, 5.2, 2.1);
    rcStation.add(turret);
  }
  const rcArch = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.28, 8, 22, Math.PI), mats.neonCyanMat);
  rcArch.position.set(0, 3.6, 2.15);
  rcStation.add(rcArch);

  const rcSignTex = createCarnivalSignTexture('SKY THRILL', '#1438a8', '#52e8ff', '#ffffff', 'BOARD ROLLER COASTER');
  const rcBanner = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 1.85, 0.32),
    new THREE.MeshStandardMaterial({ map: rcSignTex, emissiveMap: rcSignTex, emissive: 0xffffff, emissiveIntensity: 0.95 })
  );
  rcBanner.position.set(0, 5.6, 2.2);
  rcStation.add(rcBanner);
  tagCarnivalInteractable(rcStation, 'ride_coaster');
  rcGroup.add(rcStation);

  boxColliders.push({
    id: 'col_rc_station',
    minX: 58 - 11.4,
    maxX: 58 - 0.6,
    minZ: -46 + 10.0,
    maxZ: -46 + 15.0,
  });
  interactables.push({
    id: 'ride_coaster',
    kind: 'ride_coaster',
    label: 'Sky Thrill Roller Coaster',
    actionVerb: 'Ride Roller Coaster',
    position: new THREE.Vector3(52, 0, -29.8),
    radius: 3.8,
    exitPosition: new THREE.Vector3(52, 0, -29.2),
  });
  addCarnivalBench(group, mats, 44, 0, -30, 0, 'bench_coaster_w', 'Coaster Plaza Bench', interactables, boxColliders);
  addCarnivalLampPost(group, mats, 43, 0, -35, circleColliders, mats.neonCoralMat);
  addCarnivalLampPost(group, mats, 64, 0, -30, circleColliders, mats.neonGoldMat);

  // =========================================================================
  // 5. FANTASY RIDE STREET (-44, 0, 4) — 4 DISTINCT RIDES + KIOSKS (Collage 05!)
  // =========================================================================
  // Grand FANTASY RIDE STREET Illuminated Welcome Arch
  const frsArch = new THREE.Group();
  frsArch.position.set(-28, 0, 8);
  frsArch.rotation.y = Math.PI / 2;
  for (const sx of [-4.6, 4.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.8, 0.9), mats.creamWallMat);
    pier.position.set(sx, 2.9, 0);
    frsArch.add(pier);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.8, 8), mats.purpleRoofMat);
    spire.position.set(sx, 6.7, 0);
    frsArch.add(spire);
  }
  const frsSpan = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.28, 8, 24, Math.PI), mats.neonGoldMat);
  frsSpan.position.y = 4.2;
  frsArch.add(frsSpan);
  const frsTex = createCarnivalSignTexture('FANTASY RIDE STREET', '#581c98', '#ff8ee0', '#ffffff', 'MAGICAL RIDES & FUN');
  const frsSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 1.65, 0.28),
    new THREE.MeshStandardMaterial({ map: frsTex, emissiveMap: frsTex, emissive: 0xffffff, emissiveIntensity: 0.94 })
  );
  frsSign.position.set(0, 6.2, 0);
  frsArch.add(frsSign);
  group.add(frsArch);

  // RIDE 5A: Spinning Tea Cups at (-45, 0, -6) — BOARDABLE!
  const teacupBase = new THREE.Group();
  teacupBase.position.set(-45, 0, -6);
  group.add(teacupBase);

  const tcFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.45, 24), mats.royalWallMat);
  tcFloor.position.y = 0.225;
  teacupBase.add(tcFloor);
  const tcTrim = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.14, 8, 32), mats.neonPurpleMat);
  tcTrim.rotation.x = Math.PI / 2;
  tcTrim.position.y = 0.48;
  teacupBase.add(tcTrim);

  const teacupRotor = new THREE.Group();
  teacupRotor.position.y = 0.46;
  teacupBase.add(teacupRotor);

  const pot = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 12), mats.neonGoldMat);
  pot.position.y = 1.3;
  teacupRotor.add(pot);

  const teacupMeshes: THREE.Group[] = [];
  const cupMats = [mats.neonPinkMat, mats.neonCyanMat, mats.neonPurpleMat, mats.neonCoralMat, mats.neonGoldMat];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const cupGroup = new THREE.Group();
    cupGroup.position.set(Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.72, 1.0, 14), cupMats[i]);
    bowl.position.y = 0.52;
    cupGroup.add(bowl);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 6, 12), mats.goldMat);
    handle.position.set(1.1, 0.58, 0);
    cupGroup.add(handle);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.12, 0.14, 14), mats.creamWallMat);
    saucer.position.y = 0.08;
    cupGroup.add(saucer);
    teacupRotor.add(cupGroup);
    teacupMeshes.push(cupGroup);
  }
  tagCarnivalInteractable(teacupBase, 'ride_teacups');
  circleColliders.push({ id: 'col_teacups', x: -45, z: -6, radius: 6.1 });
  interactables.push({
    id: 'ride_teacups',
    kind: 'ride_teacups',
    label: 'Spinning Tea Cups',
    actionVerb: 'Ride Tea Cups',
    position: new THREE.Vector3(-45, 0, 0.6),
    radius: 3.4,
    exitPosition: new THREE.Vector3(-45, 0, 1.2),
  });

  // RIDE 5B: Flying Chairs Ride at (-44, 0, 17.5) — BOARDABLE! (Collage 05!)
  const chairsBase = new THREE.Group();
  chairsBase.position.set(-44, 0, 17.5);
  group.add(chairsBase);
  const fcDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.45, 22), mats.plazaStoneMat);
  fcDeck.position.y = 0.22;
  chairsBase.add(fcDeck);
  const fcPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.35, 8.2, 12), mats.royalWallMat);
  fcPillar.position.y = 4.3;
  chairsBase.add(fcPillar);

  const flyingChairsRotor = new THREE.Group();
  flyingChairsRotor.position.y = 8.4;
  flyingChairsRotor.rotation.z = 0.16; // Classic tilted flying-chairs crown!
  chairsBase.add(flyingChairsRotor);

  const fcCrown = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.2, 16), mats.redStripeMat);
  fcCrown.position.y = 1.1;
  flyingChairsRotor.add(fcCrown);
  const fcRim = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.16, 8, 28), mats.neonGoldMat);
  fcRim.rotation.x = Math.PI / 2;
  flyingChairsRotor.add(fcRim);

  const flyingChairSeats: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.position.set(Math.cos(a) * 4.2, -0.1, Math.sin(a) * 4.2);
    arm.rotation.y = -a;
    // Swung-out chain & suspended seat
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 4.4, 4), mats.goldMat);
    chain.position.set(0.65, -2.1, 0);
    chain.rotation.z = 0.3;
    arm.add(chain);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), i % 2 === 0 ? mats.neonPinkMat : mats.neonCyanMat);
    seat.position.set(1.3, -4.15, 0);
    arm.add(seat);
    flyingChairsRotor.add(arm);
    flyingChairSeats.push(arm);
  }
  tagCarnivalInteractable(chairsBase, 'ride_flying_chairs');
  circleColliders.push({ id: 'col_flying_chairs', x: -44, z: 17.5, radius: 5.7 });
  interactables.push({
    id: 'ride_flying_chairs',
    kind: 'ride_flying_chairs',
    label: 'Flying Chairs Ride',
    actionVerb: 'Ride Flying Chairs',
    position: new THREE.Vector3(-44, 0, 11.2),
    radius: 3.4,
    exitPosition: new THREE.Vector3(-44, 0, 10.6),
  });

  // RIDE 5C: Fantasy Airship Ride at (-32, 0, -14) (Collage 05!)
  const airshipBase = new THREE.Group();
  airshipBase.position.set(-32, 0, -14);
  group.add(airshipBase);
  const asTower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.1, 7.6, 10), mats.goldMat);
  asTower.position.y = 3.8;
  airshipBase.add(asTower);
  const airshipRotor = new THREE.Group();
  airshipRotor.position.y = 6.8;
  airshipBase.add(airshipRotor);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6), mats.goldMat);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = a;
    arm.position.set(Math.cos(a) * 2.1, 0, -Math.sin(a) * 2.1);
    airshipRotor.add(arm);
    const shipG = new THREE.Group();
    shipG.position.set(Math.cos(a) * 4.2, -0.6, -Math.sin(a) * 4.2);
    shipG.rotation.y = a;
    const blimp = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), i % 2 === 0 ? mats.purpleStripeMat : mats.tealStripeMat);
    blimp.scale.set(1.0, 1.25, 1.0);
    blimp.position.y = 1.6;
    shipG.add(blimp);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 1.25), mats.woodMat);
    gondola.position.y = -0.35;
    shipG.add(gondola);
    airshipRotor.add(shipG);
  }
  circleColliders.push({ id: 'col_airship_ride', x: -32, z: -14, radius: 3.4 });

  // RIDE 5D: Mini Roller Ride at (-31, 0, 21) (Collage 05!)
  const miniRollerGroup = new THREE.Group();
  miniRollerGroup.position.set(-31, 0, 21);
  group.add(miniRollerGroup);
  const miniPts = [
    new THREE.Vector3(-4.2, 1.1, 0),
    new THREE.Vector3(-2.6, 2.2, -2.6),
    new THREE.Vector3(2.6, 1.4, -2.6),
    new THREE.Vector3(4.2, 2.6, 0),
    new THREE.Vector3(2.6, 1.2, 2.6),
    new THREE.Vector3(-2.6, 1.8, 2.6),
  ];
  const miniCurve = new THREE.CatmullRomCurve3(miniPts, true);
  const miniTrack = new THREE.Mesh(new THREE.TubeGeometry(miniCurve, 56, 0.16, 6, true), mats.neonCyanMat);
  miniRollerGroup.add(miniTrack);
  const miniCar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 1.45), mats.neonCoralMat);
  miniRollerGroup.add(miniCar);
  circleColliders.push({ id: 'col_mini_roller', x: -31, z: 21, radius: 4.5 });

  // Fantasy Street POPCORN & SOUVENIRS Kiosks
  const fanKiosk = new THREE.Group();
  fanKiosk.position.set(-34, 0, -1.5);
  const fkBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.5, 2.4), mats.royalWallMat);
  fkBody.position.y = 1.25;
  fanKiosk.add(fkBody);
  const fkRoof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 6), mats.purpleStripeMat);
  fkRoof.position.y = 3.3;
  fanKiosk.add(fkRoof);
  const fkTex = createCarnivalSignTexture('SOUVENIRS', '#5e1e9e', '#ffd86b', '#fff8e2');
  const fkSign = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.65, 0.14),
    new THREE.MeshStandardMaterial({ map: fkTex, emissiveMap: fkTex, emissive: 0xffffff, emissiveIntensity: 0.9 })
  );
  fkSign.position.set(0, 2.6, 1.25);
  fanKiosk.add(fkSign);
  tagCarnivalInteractable(fanKiosk, 'fantasy_kiosk');
  group.add(fanKiosk);

  boxColliders.push({ id: 'col_fantasy_kiosk', minX: -35.6, maxX: -32.4, minZ: -3.0, maxZ: -0.1 });
  interactables.push({
    id: 'fantasy_kiosk',
    kind: 'fantasy_kiosk',
    label: 'Fantasy Rides Info & Souvenirs',
    actionVerb: 'View Rides',
    position: new THREE.Vector3(-34, 0, 1.0),
    radius: 2.6,
  });
  addCarnivalBench(group, mats, -34, 0, 12.2, Math.PI, 'bench_fantasy_1', 'Fantasy Street Bench', interactables, boxColliders);

  // =========================================================================
  // 6. FESTIVAL STAGE (-88, 0, 14) — STAR LED SCREENS, TRUSS, SPEAKERS & FOH (Collage 06!)
  // =========================================================================
  const stageGroup = new THREE.Group();
  stageGroup.position.set(-88, 0, 14);
  stageGroup.rotation.y = Math.PI / 2;
  group.add(stageGroup);

  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.5, 9.8), mats.royalWallMat);
  stageDeck.position.y = 0.75;
  stageDeck.receiveShadow = true;
  stageGroup.add(stageDeck);

  // Arched Steel Truss Canopy Ribs with Glowing Neon Trim
  for (let i = 0; i < 3; i++) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(8.5 - i * 0.7, 0.36, 8, 28, Math.PI),
      i % 2 === 0 ? mats.neonPurpleMat : mats.neonCyanMat
    );
    arch.position.set(0, 1.5, -3.6 + i * 3.1);
    stageGroup.add(arch);
  }

  // Twin Giant Side Star LED Display Screens (matching Collage 06!)
  for (const sx of [-10.8, 10.8]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 6.2, 0.65), mats.darkSteelMat);
    frame.position.set(sx, 4.6, 0.8);
    stageGroup.add(frame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 5.5), mats.starLedMat);
    screen.position.set(sx, 4.6, 1.15);
    stageGroup.add(screen);
    // Line-array speaker stack beside each screen
    const spk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.6, 1.5), mats.darkSteelMat);
    spk.position.set(sx > 0 ? sx - 2.6 : sx + 2.6, 4.2, 1.8);
    stageGroup.add(spk);
  }

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14.4, 7.0, 0.5), mats.darkSteelMat);
  backWall.position.set(0, 5.0, -4.3);
  stageGroup.add(backWall);

  const stageSignTex = createCarnivalSignTexture('FESTIVAL STAGE', '#2a1668', '#52e8ff', '#ffffff', 'LIVE MUSIC & MAGIC');
  const stageSign = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 2.2, 0.25),
    new THREE.MeshStandardMaterial({ map: stageSignTex, emissiveMap: stageSignTex, emissive: 0xffffff, emissiveIntensity: 0.95 })
  );
  stageSign.position.set(0, 7.2, -3.9);
  stageGroup.add(stageSign);

  const eqBars: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 2.8, 0.2),
      i % 3 === 0 ? mats.neonPinkMat : i % 3 === 1 ? mats.neonCyanMat : mats.neonGoldMat
    );
    bar.position.set(-4.8 + i * 1.2, 3.1, -3.95);
    stageGroup.add(bar);
    eqBars.push(bar);
  }

  // Sweeping Translucent Stage Spotlight Cones
  const spotlightCones: THREE.Mesh[] = [];
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x98b4ff,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (const sx of [-5.8, 0, 5.8]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.7, 12.5, 14, 1, true), beamMat);
    cone.position.set(sx, 6.4, 2.8);
    stageGroup.add(cone);
    spotlightCones.push(cone);
  }

  // Backstage road cases behind stage
  for (const bz of [-6.0, -7.6]) {
    const rcCase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 1.2), mats.darkSteelMat);
    rcCase.position.set(0, 0.65, bz);
    stageGroup.add(rcCase);
  }

  boxColliders.push({ id: 'col_festival_stage', minX: -95, maxX: -82.5, minZ: 1, maxZ: 27 });

  // Dance floor medallion in front of stage
  const dancePad = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.08, 24), mats.neonPurpleMat);
  dancePad.position.set(-76, 0.04, 14);
  tagCarnivalInteractable(dancePad, 'stage_dance');
  group.add(dancePad);
  interactables.push({
    id: 'stage_dance',
    kind: 'stage_dance',
    label: 'Festival Stage Dance Floor',
    actionVerb: 'Dance to Music',
    position: new THREE.Vector3(-76, 0, 14),
    radius: 3.5,
  });

  // Sound & Lighting FOH Control Booth on the south side of Audience Plaza
  const foh = new THREE.Group();
  foh.position.set(-72, 0, 24);
  const fohBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 2.4), mats.darkSteelMat);
  fohBase.position.y = 0.6;
  foh.add(fohBase);
  const fohConsole = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.8), mats.neonCyanMat);
  fohConsole.position.set(0, 1.32, -0.3);
  foh.add(fohConsole);
  group.add(foh);
  boxColliders.push({ id: 'col_foh_booth', minX: -73.8, maxX: -70.2, minZ: 22.6, maxZ: 25.4 });

  addCarnivalBench(group, mats, -70, 0, 7.2, -Math.PI / 2, 'bench_stage_1', 'Festival Audience Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, -70, 0, 20.0, -Math.PI / 2, 'bench_stage_2', 'Festival Audience Bench', interactables, boxColliders);
  addCarnivalLampPost(group, mats, -72, 0, 4.2, circleColliders, mats.neonPurpleMat);
  addCarnivalLampPost(group, mats, -72, 0, 21.8, circleColliders, mats.neonCyanMat);

  const tmpWorld = new THREE.Vector3();
  let coasterT = 0;

  return {
    group,
    update(dt: number, elapsed: number) {
      // 1. Spin Giant Ferris Wheel & keep gondolas upright
      ferrisWheelRotor.rotation.z += dt * 0.24;
      for (const g of ferrisGondolas) {
        g.rotation.z = -ferrisWheelRotor.rotation.z;
      }

      // 2. Spin Carousel & gently bob horses
      carouselRotor.rotation.y += dt * 0.42;
      for (const h of carouselHorses) {
        h.group.position.y = 1.45 + Math.sin(elapsed * 2.4 + h.phase) * 0.28;
      }

      // 3. Race 4-car Sky Thrill coaster train along looping 3D track
      coasterT = (elapsed * 0.115) % 1;
      for (let i = 0; i < coasterCars.length; i++) {
        const t = (coasterT - i * 0.02 + 1) % 1;
        const pos = coasterCurve.getPointAt(t);
        const look = coasterCurve.getPointAt((t + 0.01) % 1);
        coasterCars[i].position.copy(pos);
        coasterCars[i].lookAt(rcGroup.position.x + look.x, rcGroup.position.y + look.y, rcGroup.position.z + look.z);
      }

      // 4. Fantasy Ride Street: Teacups, Flying Chairs, Airships, Mini Roller
      teacupRotor.rotation.y += dt * 0.68;
      for (let i = 0; i < teacupMeshes.length; i++) {
        teacupMeshes[i].rotation.y -= dt * (1.2 + i * 0.14);
      }
      flyingChairsRotor.rotation.y += dt * 0.92;
      airshipRotor.rotation.y += dt * 0.45;

      const mt = (elapsed * 0.22) % 1;
      const mp = miniCurve.getPointAt(mt);
      const ml = miniCurve.getPointAt((mt + 0.02) % 1);
      miniCar.position.copy(mp);
      miniCar.lookAt(miniRollerGroup.position.x + ml.x, miniRollerGroup.position.y + ml.y, miniRollerGroup.position.z + ml.z);

      // 5. Entrance fountain pulse & Festival Stage spotlights + equalizer
      for (let i = 0; i < fountainJets.length; i++) {
        fountainJets[i].scale.y = 0.85 + 0.2 * Math.sin(elapsed * 3.2 + i);
      }
      for (let i = 0; i < spotlightCones.length; i++) {
        spotlightCones[i].rotation.z = Math.sin(elapsed * 1.6 + i * 2.1) * 0.45;
        spotlightCones[i].rotation.x = 0.28 + Math.cos(elapsed * 1.2 + i) * 0.18;
      }
      for (let i = 0; i < eqBars.length; i++) {
        eqBars[i].scale.y = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 5.2 + i * 0.95));
      }
    },

    getFerrisRiderTransform(outPos: THREE.Vector3): number {
      ferrisGondolas[0].updateMatrixWorld(true);
      tmpWorld.set(0, -2.15, 0).applyMatrix4(ferrisGondolas[0].matrixWorld);
      outPos.copy(tmpWorld);
      return 0;
    },

    getCarouselRiderTransform(outPos: THREE.Vector3): number {
      const h = carouselHorses[0];
      h.group.updateMatrixWorld(true);
      tmpWorld.set(0, -0.1, 0).applyMatrix4(h.group.matrixWorld);
      outPos.copy(tmpWorld);
      return carouselRotor.rotation.y - h.angle;
    },

    getCoasterRiderTransform(outPos: THREE.Vector3): number {
      const lead = coasterCars[0];
      lead.updateMatrixWorld(true);
      tmpWorld.set(0, 0.55, 0).applyMatrix4(lead.matrixWorld);
      outPos.copy(tmpWorld);
      const p0 = coasterCurve.getPointAt(coasterT);
      const p1 = coasterCurve.getPointAt((coasterT + 0.01) % 1);
      return Math.atan2(p1.x - p0.x, p1.z - p0.z);
    },

    getTeacupsRiderTransform(outPos: THREE.Vector3): number {
      const cup = teacupMeshes[0];
      cup.updateMatrixWorld(true);
      tmpWorld.set(0, 0.25, 0).applyMatrix4(cup.matrixWorld);
      outPos.copy(tmpWorld);
      return teacupRotor.rotation.y + cup.rotation.y;
    },

    getFlyingChairsRiderTransform(outPos: THREE.Vector3): number {
      const chair = flyingChairSeats[0];
      chair.updateMatrixWorld(true);
      tmpWorld.set(1.3, -4.25, 0).applyMatrix4(chair.matrixWorld);
      outPos.copy(tmpWorld);
      return flyingChairsRotor.rotation.y + Math.PI * 0.5;
    },
  };
}
