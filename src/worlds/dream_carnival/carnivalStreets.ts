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
import { VIEWPOINT_ELEVATION } from './carnivalTerrain';
import type {
  CarnivalBoxCollider,
  CarnivalCircleCollider,
  CarnivalInteractable,
  CarnivalInteractionKind,
} from './carnivalTypes';

export interface CarnivalStreetsHandle {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
}

interface FireworkBurst {
  group: THREE.Group;
  particles: THREE.Mesh[];
  dirs: THREE.Vector3[];
  origin: THREE.Vector3;
  age: number;
  duration: number;
  delay: number;
  pattern: 'sphere' | 'ring' | 'willow';
}

function createInteractiveStall(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  opts: {
    x: number;
    z: number;
    rotY: number;
    width: number;
    depth: number;
    awningMat: THREE.Material;
    signTitle: string;
    signSub: string;
    signBg: string;
    signBorder: string;
    id: string;
    kind: CarnivalInteractionKind;
    label: string;
    actionVerb: string;
    wallMat?: THREE.Material;
  },
  interactables: CarnivalInteractable[],
  boxColliders: CarnivalBoxCollider[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(opts.x, 0, opts.z);
  g.rotation.y = opts.rotY;

  const w = opts.width;
  const d = opts.depth;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3.1, d), opts.wallMat ?? mats.creamWallMat);
  body.position.y = 1.55;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 1.35, 0.14), mats.warmLampMat);
  win.position.set(0, 1.85, d * 0.5 + 0.04);
  g.add(win);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.16, 0.72), mats.woodMat);
  counter.position.set(0, 1.12, d * 0.5 + 0.34);
  g.add(counter);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.18, 1.65), opts.awningMat);
  awning.position.set(0, 2.88, d * 0.5 + 0.52);
  awning.rotation.x = 0.28;
  g.add(awning);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.9, 4), opts.awningMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.05;
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  g.add(roof);

  const signTex = createCarnivalSignTexture(opts.signTitle, opts.signBg, opts.signBorder, '#fff9e6', opts.signSub);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.88, 0.95, 0.18),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
    })
  );
  sign.position.set(0, 3.65, d * 0.5 + 0.12);
  g.add(sign);

  tagCarnivalInteractable(g, opts.id);
  parent.add(g);

  const cos = Math.abs(Math.cos(opts.rotY));
  const sin = Math.abs(Math.sin(opts.rotY));
  const hx = (w * 0.5 + 0.2) * cos + (d * 0.5 + 0.45) * sin;
  const hz = (w * 0.5 + 0.2) * sin + (d * 0.5 + 0.45) * cos;
  boxColliders.push({
    id: `col_${opts.id}`,
    minX: opts.x - hx,
    maxX: opts.x + hx,
    minZ: opts.z - hz,
    maxZ: opts.z + hz,
  });

  const fwd = new THREE.Vector3(Math.sin(opts.rotY), 0, Math.cos(opts.rotY));
  interactables.push({
    id: opts.id,
    kind: opts.kind,
    label: opts.label,
    actionVerb: opts.actionVerb,
    position: new THREE.Vector3(opts.x, 0, opts.z).addScaledVector(fwd, d * 0.5 + 1.55),
    radius: 2.8,
  });

  return g;
}

function addCarnivalDiningTable(
  parent: THREE.Group,
  mats: CarnivalMaterialPalette,
  x: number,
  z: number,
  tableIndex: number,
  interactables: CarnivalInteractable[],
  boxColliders: CarnivalBoxCollider[],
  circleColliders: CarnivalCircleCollider[]
): void {
  const tableGroup = new THREE.Group();
  tableGroup.position.set(x, 0, z);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.28, 0.76, 8), mats.darkSteelMat);
  ped.position.y = 0.38;
  tableGroup.add(ped);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 16), mats.woodMat);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  tableGroup.add(top);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), mats.warmLampMat);
  lantern.position.y = 0.92;
  tableGroup.add(lantern);

  parent.add(tableGroup);
  circleColliders.push({ id: `col_table_${tableIndex}`, x, z, radius: 0.85 });

  for (const [ci, side] of [-1, 1].entries()) {
    const cx = x + side * 1.18;
    const cz = z;
    const rotY = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    const chair = new THREE.Group();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = rotY;

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.52), mats.woodMat);
    seat.position.y = 0.44;
    chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.06), mats.woodMat);
    back.position.set(0, 0.72, -0.23);
    chair.add(back);
    for (const lx of [-0.21, 0.21]) {
      for (const lz of [-0.21, 0.21]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 6), mats.darkSteelMat);
        leg.position.set(lx, 0.22, lz);
        chair.add(leg);
      }
    }

    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.96, 0.72), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.48;
    chair.add(hit);

    const chairId = `food_chair_${tableIndex}_${ci}`;
    tagCarnivalInteractable(chair, chairId);
    parent.add(chair);

    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    const exitPos = new THREE.Vector3(cx, 0, cz).addScaledVector(fwd, -0.95);
    interactables.push({
      id: chairId,
      kind: 'sit',
      label: `Food Street Dining Chair`,
      actionVerb: 'Sit & Dine',
      position: exitPos.clone(),
      radius: 1.95,
      seatPosition: new THREE.Vector3(cx, 0.04, cz).addScaledVector(fwd, 0.04),
      seatRotationY: rotY,
      exitPosition: exitPos,
    });
    boxColliders.push({
      id: `col_${chairId}`,
      minX: cx - 0.34,
      maxX: cx + 0.34,
      minZ: cz - 0.34,
      maxZ: cz + 0.34,
    });
  }
}

/**
 * Builds Dream Carnival Sublocations 7–10 matching Collages 07–10:
 * 7. Food and Refreshment Street (FOOD arch, 6 distinct food stalls, outdoor pergola dining)
 * 8. Carnival Shopping Lane (5 distinct themed shops, central glowing fountain plaza)
 * 9. Fun Games Arena (FUN GAMES ARENA arch, mascot fountain, 8 playable game booths + Prize Redemption)
 * 10. Fireworks Viewpoint (Fantasy Pavilion, brass telescopes, curved plush sofa, refreshment cart, multi-pattern 3D Fireworks)
 */
export function buildCarnivalStreetsAndViewpoint(
  mats: CarnivalMaterialPalette,
  interactables: CarnivalInteractable[],
  boxColliders: CarnivalBoxCollider[],
  circleColliders: CarnivalCircleCollider[]
): CarnivalStreetsHandle {
  const group = new THREE.Group();
  group.name = 'DreamCarnivalStreetsAndViewpoint';

  // =========================================================================
  // 7. FOOD AND REFRESHMENT STREET (48, 0, -4) — 6 STALLS + PERGOLA (Collage 07!)
  // =========================================================================
  // Grand Illuminated FOOD Arch at West entry
  const foodArch = new THREE.Group();
  foodArch.position.set(34, 0, -4);
  foodArch.rotation.y = Math.PI / 2;
  for (const sx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 5.2, 8), mats.goldMat);
    col.position.set(sx, 2.6, 0);
    foodArch.add(col);
  }
  const fArchTex = createCarnivalSignTexture('FOOD STREET', '#b83214', '#ffd86b', '#fff8e2', 'DELICIOUS CARNIVAL TREATS');
  const fArchSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 1.65, 0.28),
    new THREE.MeshStandardMaterial({ map: fArchTex, emissiveMap: fArchTex, emissive: 0xffffff, emissiveIntensity: 0.94 })
  );
  fArchSign.position.set(0, 5.4, 0);
  foodArch.add(fArchSign);
  group.add(foodArch);

  // North Row: Popcorn, Cotton Candy, Ice Cream (with giant decorative ice cream cone!)
  createInteractiveStall(group, mats, {
    x: 40, z: -14.5, rotY: 0, width: 4.8, depth: 3.2, awningMat: mats.redStripeMat,
    signTitle: 'POPCORN', signSub: 'BUTTER & CARAMEL', signBg: '#b83c14', signBorder: '#ffd86b',
    id: 'food_popcorn', kind: 'food_counter', label: 'Golden Popcorn Stall', actionVerb: 'Order Treat',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 48, z: -14.5, rotY: 0, width: 4.8, depth: 3.2, awningMat: mats.roseStripeMat,
    signTitle: 'COTTON CANDY', signSub: 'SWEET CLOUD TREATS', signBg: '#c42278', signBorder: '#ff96e0',
    id: 'food_cotton_candy', kind: 'food_counter', label: 'Cotton Candy Counter', actionVerb: 'Order Treat',
  }, interactables, boxColliders);

  const iceCreamStall = createInteractiveStall(group, mats, {
    x: 56, z: -14.5, rotY: 0, width: 4.8, depth: 3.2, awningMat: mats.tealStripeMat,
    signTitle: 'ICE CREAM', signSub: 'GELATO & SUNDAES', signBg: '#16688a', signBorder: '#5ce8ff',
    id: 'food_ice_cream', kind: 'food_counter', label: 'Carnival Ice Cream Shop', actionVerb: 'Order Treat',
  }, interactables, boxColliders);
  // Giant decorative ice cream cone on roof (matching Collage 07!)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.35, 10), mats.woodMat);
  cone.rotation.x = Math.PI;
  cone.position.set(1.8, 3.8, 1.5);
  iceCreamStall.add(cone);
  const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), mats.neonPinkMat);
  scoop.position.set(1.8, 4.7, 1.5);
  iceCreamStall.add(scoop);

  // South Row: Pizza & Snacks, Fresh Juice, Sweets & Drinks
  createInteractiveStall(group, mats, {
    x: 40, z: 9.5, rotY: Math.PI, width: 4.8, depth: 3.2, awningMat: mats.redStripeMat,
    signTitle: 'PIZZA', signSub: 'WOOD-FIRED SNACKS', signBg: '#a82218', signBorder: '#ffaa44',
    id: 'food_pizza', kind: 'food_counter', label: 'Carnival Pizza & Snacks', actionVerb: 'Order Treat',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 48, z: 9.5, rotY: Math.PI, width: 4.8, depth: 3.2, awningMat: mats.tealStripeMat,
    signTitle: 'FRESH JUICE', signSub: 'TROPICAL COOLERS', signBg: '#187c54', signBorder: '#ffd86b',
    id: 'food_juice', kind: 'food_counter', label: 'Fresh Juice & Smoothies', actionVerb: 'Order Treat',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 56, z: 9.5, rotY: Math.PI, width: 4.8, depth: 3.2, awningMat: mats.purpleStripeMat,
    signTitle: 'SWEETS', signSub: 'WAFFLES & CHURROS', signBg: '#881c68', signBorder: '#ff96e0',
    id: 'food_sweets', kind: 'food_counter', label: 'Sweets & Waffles Counter', actionVerb: 'Order Treat',
  }, interactables, boxColliders);

  // Wooden Dining Pergola with Hanging Warm Lanterns over Food Street Dining Tables!
  const pergola = new THREE.Group();
  pergola.position.set(48, 0, -2.5);
  for (const px of [-9.5, 0, 9.5]) {
    for (const pz of [-2.4, 2.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 6), mats.darkWoodMat);
      post.position.set(px, 1.8, pz);
      pergola.add(post);
    }
  }
  const beamN = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.22, 0.24), mats.darkWoodMat);
  beamN.position.set(0, 3.65, -2.4);
  pergola.add(beamN);
  const beamS = beamN.clone();
  beamS.position.z = 2.4;
  pergola.add(beamS);
  for (let rx = -9; rx <= 9; rx += 3) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 5.2), mats.woodMat);
    rafter.position.set(rx, 3.8, 0);
    pergola.add(rafter);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mats.warmLampMat);
    lantern.position.set(rx, 3.32, 0);
    pergola.add(lantern);
  }
  group.add(pergola);

  addCarnivalDiningTable(group, mats, 41, -2.5, 1, interactables, boxColliders, circleColliders);
  addCarnivalDiningTable(group, mats, 48, -2.5, 2, interactables, boxColliders, circleColliders);
  addCarnivalDiningTable(group, mats, 55, -2.5, 3, interactables, boxColliders, circleColliders);

  for (const lx of [37, 48, 59]) {
    addCarnivalLampPost(group, mats, lx, 0, -9.8, circleColliders, mats.warmLampMat);
    addCarnivalLampPost(group, mats, lx, 0, 5.0, circleColliders, mats.warmLampMat);
    addFestiveStringLights(group, mats, lx, 3.85, -9.8, lx, 3.85, 5.0, 7);
  }

  // =========================================================================
  // 8. CARNIVAL SHOPPING LANE (48, 0, 36) — 5 SHOPS + CENTRAL FOUNTAIN (Collage 08!)
  // =========================================================================
  createInteractiveStall(group, mats, {
    x: 40, z: 25.5, rotY: 0, width: 5.0, depth: 3.4, awningMat: mats.purpleStripeMat,
    signTitle: 'SHOP', signSub: 'SOUVENIR EMPORIUM', signBg: '#5e1e9e', signBorder: '#f584d8',
    id: 'shop_souvenirs', kind: 'shopping_counter', label: 'Souvenir Emporium', actionVerb: 'Browse Shop',
    wallMat: mats.creamWallMat,
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 48, z: 25.5, rotY: 0, width: 5.0, depth: 3.4, awningMat: mats.roseStripeMat,
    signTitle: 'TOYS', signSub: 'PLUSH TOY STORE', signBg: '#b81d62', signBorder: '#ffd86b',
    id: 'shop_plushies', kind: 'shopping_counter', label: 'Plush Toy Store', actionVerb: 'Browse Shop',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 56, z: 25.5, rotY: 0, width: 5.0, depth: 3.4, awningMat: mats.tealStripeMat,
    signTitle: 'COSTUMES', signSub: 'CARNIVAL FASHION', signBg: '#1c5c94', signBorder: '#68eaff',
    id: 'shop_costumes', kind: 'shopping_counter', label: 'Carnival Costume Boutique', actionVerb: 'Browse Shop',
    wallMat: mats.royalWallMat,
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 42, z: 46.5, rotY: Math.PI, width: 5.4, depth: 3.4, awningMat: mats.purpleStripeMat,
    signTitle: 'GIFTS', signSub: 'MASKS & ACCESSORIES', signBg: '#7a1c88', signBorder: '#ffd86b',
    id: 'shop_gifts', kind: 'shopping_counter', label: 'Masks & Accessories Shop', actionVerb: 'Browse Shop',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 52, z: 46.5, rotY: Math.PI, width: 5.4, depth: 3.4, awningMat: mats.redStripeMat,
    signTitle: 'JEWELLERY', signSub: 'ROYAL CARNIVAL GEMS', signBg: '#8c1848', signBorder: '#ffe48c',
    id: 'shop_jewellery', kind: 'shopping_counter', label: 'Royal Carnival Jewellery', actionVerb: 'Browse Shop',
    wallMat: mats.royalWallMat,
  }, interactables, boxColliders);

  // Central Glowing Shopping Lane Plaza Fountain surrounded by Flowerbeds (Collage 08!)
  const shopFountain = new THREE.Group();
  shopFountain.position.set(48, 0, 36);
  const sfBasin = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.62, 22), mats.plazaStoneMat);
  sfBasin.position.y = 0.31;
  shopFountain.add(sfBasin);
  const sfWater = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.52, 20), mats.fountainWaterMat);
  sfWater.position.y = 0.42;
  shopFountain.add(sfWater);
  const sfJet = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.0, 10), mats.neonCyanMat);
  sfJet.position.y = 1.65;
  shopFountain.add(sfJet);
  group.add(shopFountain);
  circleColliders.push({ id: 'col_shop_fountain', x: 48, z: 36, radius: 3.15 });

  addFloweringBush(group, mats, 44.5, 0, 36, 0.85, 0);
  addFloweringBush(group, mats, 51.5, 0, 36, 0.85, 1);
  addCarnivalBench(group, mats, 38, 0, 41.5, Math.PI, 'bench_shop_w', 'Shopping Lane Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, 56, 0, 41.5, Math.PI, 'bench_shop_e', 'Shopping Lane Bench', interactables, boxColliders);
  addFestiveStringLights(group, mats, 39, 3.85, 29, 56, 3.85, 43, 9);
  addFestiveStringLights(group, mats, 56, 3.85, 29, 39, 3.85, 43, 9);

  // =========================================================================
  // 9. FUN GAMES ARENA (88, 0, 32) — 8 PLAYABLE GAME BOOTHS + PRIZE REDEMPTION (Collage 09!)
  // =========================================================================
  const gamesArchGroup = new THREE.Group();
  gamesArchGroup.position.set(76, 0, 34);
  gamesArchGroup.rotation.y = Math.PI / 2;
  for (const sx of [-4.4, 4.4]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.6, 8), mats.goldMat);
    p.position.set(sx, 2.8, 0);
    gamesArchGroup.add(p);
  }
  const gamesSignTex = createCarnivalSignTexture('FUN GAMES ARENA', '#b81d38', '#ffd86b', '#ffffff', 'PLAY · WIN · SMILE');
  const gamesSign = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 1.85, 0.28),
    new THREE.MeshStandardMaterial({ map: gamesSignTex, emissiveMap: gamesSignTex, emissive: 0xffffff, emissiveIntensity: 0.95 })
  );
  gamesSign.position.set(0, 5.8, 0);
  gamesArchGroup.add(gamesSign);
  group.add(gamesArchGroup);

  // Central Golden Mascot Fountain Medallion (matching Collage 09!)
  const arenaHub = new THREE.Group();
  arenaHub.position.set(88, 0, 32);
  const ahBasin = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 0.55, 22), mats.royalWallMat);
  ahBasin.position.y = 0.27;
  arenaHub.add(ahBasin);
  const ahWater = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.45, 20), mats.fountainWaterMat);
  ahWater.position.y = 0.38;
  arenaHub.add(ahWater);
  const mascotBody = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), mats.neonGoldMat);
  mascotBody.position.y = 1.45;
  arenaHub.add(mascotBody);
  const mascotHead = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), mats.neonGoldMat);
  mascotHead.position.y = 2.65;
  arenaHub.add(mascotHead);
  group.add(arenaHub);
  circleColliders.push({ id: 'col_arena_hub', x: 88, z: 32, radius: 3.45 });

  // 8 Distinct Playable Game Booths arranged around the Arena + Prize Redemption!
  createInteractiveStall(group, mats, {
    x: 82, z: 18.5, rotY: 0, width: 4.5, depth: 3.0, awningMat: mats.redStripeMat,
    signTitle: 'RING TOSS', signSub: 'WIN TOKENS', signBg: '#b81d38', signBorder: '#ffd86b',
    id: 'game_ring_toss', kind: 'game_ring_toss', label: 'Ring Toss Booth', actionVerb: 'Play Ring Toss',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 88, z: 18.5, rotY: 0, width: 4.5, depth: 3.0, awningMat: mats.tealStripeMat,
    signTitle: 'BALLOON DARTS', signSub: 'POP & WIN', signBg: '#12769c', signBorder: '#5ce8ff',
    id: 'game_balloon_dart', kind: 'game_balloon_dart', label: 'Balloon Darts Booth', actionVerb: 'Play Balloon Darts',
  }, interactables, boxColliders);

  const bballStall = createInteractiveStall(group, mats, {
    x: 94, z: 18.5, rotY: 0, width: 4.5, depth: 3.0, awningMat: mats.redStripeMat,
    signTitle: 'BASKETBALL', signSub: 'SHOOT & SCORE', signBg: '#c84214', signBorder: '#ffd86b',
    id: 'game_basketball', kind: 'game_basketball', label: 'Basketball Shootout', actionVerb: 'Play Basketball',
  }, interactables, boxColliders);
  const hoopRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 14), mats.neonCoralMat);
  hoopRim.rotation.x = Math.PI / 2;
  hoopRim.position.set(0, 2.2, 1.8);
  bballStall.add(hoopRim);

  createInteractiveStall(group, mats, {
    x: 100.5, z: 26, rotY: -Math.PI / 2, width: 4.4, depth: 3.0, awningMat: mats.purpleStripeMat,
    signTitle: 'CAN KNOCKDOWN', signSub: 'TOPPLING CANS', signBg: '#6824a8', signBorder: '#ff8ce0',
    id: 'game_can_knockdown', kind: 'game_can_knockdown', label: 'Can Knockdown Booth', actionVerb: 'Play Can Knockdown',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 100.5, z: 32, rotY: -Math.PI / 2, width: 4.4, depth: 3.0, awningMat: mats.roseStripeMat,
    signTitle: 'MILK BOTTLE', signSub: 'CLASSIC TOSS', signBg: '#187c54', signBorder: '#ffd86b',
    id: 'game_milk_bottle', kind: 'game_milk_bottle', label: 'Milk Bottle Knockdown', actionVerb: 'Play Milk Bottle',
  }, interactables, boxColliders);

  createInteractiveStall(group, mats, {
    x: 100.5, z: 38, rotY: -Math.PI / 2, width: 4.4, depth: 3.0, awningMat: mats.tealStripeMat,
    signTitle: 'FISHING GAME', signSub: 'CATCH GOLDEN DUCKS', signBg: '#126498', signBorder: '#5ce8ff',
    id: 'game_fishing_game', kind: 'game_fishing_game', label: 'Carnival Fishing Pond', actionVerb: 'Play Fishing Game',
  }, interactables, boxColliders);

  // Lucky Wheel Booth with animated spinning prize wheel!
  const wheelStall = createInteractiveStall(group, mats, {
    x: 94, z: 45.5, rotY: Math.PI, width: 4.5, depth: 3.0, awningMat: mats.purpleStripeMat,
    signTitle: 'LUCKY WHEEL', signSub: 'SPIN TO WIN', signBg: '#781c98', signBorder: '#ffd86b',
    id: 'game_lucky_wheel', kind: 'game_lucky_wheel', label: 'Lucky Wheel Booth', actionVerb: 'Spin Lucky Wheel',
  }, interactables, boxColliders);
  const luckyWheelDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 16), mats.neonGoldMat);
  luckyWheelDisc.rotation.x = Math.PI / 2;
  luckyWheelDisc.position.set(0, 2.0, 1.72);
  wheelStall.add(luckyWheelDisc);

  // Strength Tester Booth with tall illuminated striker tower!
  const strStall = createInteractiveStall(group, mats, {
    x: 88, z: 45.5, rotY: Math.PI, width: 4.5, depth: 3.0, awningMat: mats.redStripeMat,
    signTitle: 'STRENGTH', signSub: 'RING THE BELL', signBg: '#b81838', signBorder: '#5ce8ff',
    id: 'game_strength_tester', kind: 'game_strength_tester', label: 'Strength Tester Tower', actionVerb: 'Test Strength',
  }, interactables, boxColliders);
  const strTower = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 0.4), mats.neonGoldMat);
  strTower.position.set(0, 3.6, 1.78);
  strStall.add(strTower);

  // Grand Prize Redemption Counter
  createInteractiveStall(group, mats, {
    x: 82, z: 45.5, rotY: Math.PI, width: 4.8, depth: 3.0, awningMat: mats.roseStripeMat,
    signTitle: 'PRIZE REDEMPTION', signSub: 'CLAIM REWARDS', signBg: '#5e1e9e', signBorder: '#ff8ce0',
    id: 'game_prize_booth', kind: 'game_prize_booth', label: 'Prize Redemption Counter', actionVerb: 'Claim Prizes',
  }, interactables, boxColliders);

  addCarnivalBench(group, mats, 79, 0, 39, 0, 'bench_games_1', 'Games Arena Bench', interactables, boxColliders);
  addCarnivalLampPost(group, mats, 80, 0, 24, circleColliders, mats.neonCyanMat);
  addCarnivalLampPost(group, mats, 92, 0, 40, circleColliders, mats.neonPinkMat);

  // =========================================================================
  // 10. FIREWORKS VIEWPOINT — ELEVATED CLIFFSIDE TERRACE (-88, 7.5, -36) (Collage 10!)
  // =========================================================================
  const vpGroup = new THREE.Group();
  vpGroup.position.set(-88, VIEWPOINT_ELEVATION, -36);
  group.add(vpGroup);

  // Twin Fairytale Castle Turrets framing the western edge
  for (const sz of [-10.5, 10.5]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 7.5, 12), mats.creamWallMat);
    tower.position.set(-10.5, 3.75, sz);
    tower.castShadow = true;
    vpGroup.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 4.8, 12), mats.purpleRoofMat);
    roof.position.set(-10.5, 9.9, sz);
    vpGroup.add(roof);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), mats.neonGoldMat);
    finial.position.set(-10.5, 12.5, sz);
    vpGroup.add(finial);
    circleColliders.push({ id: `col_vp_tower_${sz > 0 ? 's' : 'n'}`, x: -98.5, z: -36 + sz, radius: 2.2 });
  }

  // Golden-Domed Octagonal Fantasy Pavilion (Collage 10!)
  const pavGroup = new THREE.Group();
  pavGroup.position.set(-4.5, 0, -4.5);
  vpGroup.add(pavGroup);
  const pavStep = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.25, 16), mats.plazaStoneMat);
  pavStep.position.y = 0.125;
  pavGroup.add(pavStep);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 4.5, 8), mats.creamWallMat);
    col.position.set(Math.cos(a) * 3.3, 2.25, Math.sin(a) * 3.3);
    pavGroup.add(col);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.blueRoofMat);
  dome.position.y = 4.45;
  pavGroup.add(dome);
  const domeTrim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.15, 8, 28), mats.neonGoldMat);
  domeTrim.rotation.x = Math.PI / 2;
  domeTrim.position.y = 4.45;
  pavGroup.add(domeTrim);
  const domeSpire = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), mats.neonGoldMat);
  domeSpire.position.y = 8.15;
  pavGroup.add(domeSpire);

  // Brass Lookout Telescopes along the North & East Overlook Railings (Collage 10!)
  for (const [tx, tz, rotY] of [[10.6, -8.5, -Math.PI * 0.35], [10.6, -1.8, -Math.PI * 0.45], [2.5, -10.6, 0.1]]) {
    const scope = new THREE.Group();
    scope.position.set(tx, 0, tz);
    scope.rotation.y = rotY;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.35, 8), mats.darkSteelMat);
    stand.position.y = 0.68;
    scope.add(stand);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.85, 8), mats.goldMat);
    tube.rotation.x = Math.PI * 0.42;
    tube.position.set(0, 1.42, 0.1);
    scope.add(tube);
    vpGroup.add(scope);
  }

  // Curved Plush Sofa Lounge & Glowing Fire-Table on the South Terrace (Collage 10!)
  const fireTable = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.52, 14), mats.plazaStoneMat);
  fireTable.position.set(-4.2, 0.26, 6.2);
  vpGroup.add(fireTable);
  const fireGlow = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), mats.warmLampMat);
  fireGlow.position.set(-4.2, 0.62, 6.2);
  vpGroup.add(fireGlow);
  circleColliders.push({ id: 'col_vp_firetable', x: -92.2, z: -29.8, radius: 1.15 });

  // Small Terrace Refreshment Cart (Collage 10!)
  const cart = new THREE.Group();
  cart.position.set(-1.5, 0, 9.2);
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.2), mats.woodMat);
  cartBody.position.y = 0.72;
  cart.add(cartBody);
  const cartRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.9, 4), mats.redStripeMat);
  cartRoof.rotation.y = Math.PI / 4;
  cartRoof.position.y = 2.65;
  cart.add(cartRoof);
  tagCarnivalInteractable(cart, 'food_viewpoint_cart');
  vpGroup.add(cart);
  interactables.push({
    id: 'food_viewpoint_cart',
    kind: 'food_counter',
    label: 'Viewpoint Refreshment Cart',
    actionVerb: 'Order Treat',
    position: new THREE.Vector3(-89.5, VIEWPOINT_ELEVATION, -28.2),
    radius: 2.6,
  });

  // Stone balustrade railings around north, west, south, and east overlook edges
  const addBalustrade = (lx: number, lz: number, lenX: number, lenZ: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(lenX, 0.95, lenZ), mats.plazaStoneMat);
    wall.position.set(lx, 0.48, lz);
    vpGroup.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(lenX + 0.1, 0.12, lenZ + 0.1), mats.goldMat);
    cap.position.set(lx, 0.98, lz);
    vpGroup.add(cap);
  };
  addBalustrade(0, -11.6, 22.8, 0.4);
  addBalustrade(0, 11.6, 22.8, 0.4);
  addBalustrade(-11.6, 0, 0.4, 22.8);
  addBalustrade(11.6, -6.2, 0.4, 10.6);

  // Glowing Fireworks Viewing Medallion
  const viewPad = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.8, 0.14, 24), mats.neonGoldMat);
  viewPad.position.set(9.2, 0.07, -4.5);
  tagCarnivalInteractable(viewPad, 'fireworks_view');
  vpGroup.add(viewPad);

  interactables.push({
    id: 'fireworks_view',
    kind: 'fireworks_view',
    label: 'Fireworks Panoramic Overlook',
    actionVerb: 'Watch Fireworks',
    position: new THREE.Vector3(-88 + 9.2, VIEWPOINT_ELEVATION, -36 - 4.5),
    radius: 3.2,
    viewOrigin: new THREE.Vector3(-88 + 9.4, VIEWPOINT_ELEVATION + 2.2, -36 - 4.5),
    viewLookAt: new THREE.Vector3(-12, 18.0, -24),
  });

  addCarnivalBench(group, mats, -80.5, VIEWPOINT_ELEVATION, -44.5, 0.45, 'bench_vp_1', 'Fireworks Terrace Bench', interactables, boxColliders);
  addCarnivalBench(group, mats, -92.2, VIEWPOINT_ELEVATION, -32.2, 0.0, 'bench_vp_sofa', 'Fireworks Lounge Sofa', interactables, boxColliders);
  addCarnivalBench(group, mats, -82.0, VIEWPOINT_ELEVATION, -28.0, Math.PI * 0.72, 'bench_vp_2', 'Fireworks Terrace Bench', interactables, boxColliders);
  addCarnivalLampPost(group, mats, -78.5, VIEWPOINT_ELEVATION, -45.5, circleColliders, mats.neonPurpleMat);
  addCarnivalLampPost(group, mats, -78.5, VIEWPOINT_ELEVATION, -26.5, circleColliders, mats.neonGoldMat);
  addRoyalBannerPost(group, mats, -77.5, VIEWPOINT_ELEVATION, -39.5, 0);

  // =========================================================================
  // ENHANCED MULTI-PATTERN 3D NIGHT-SKY FIREWORKS SYSTEM
  // =========================================================================
  const fireworks: FireworkBurst[] = [];
  const fwSpecs: Array<{ pos: [number, number, number]; color: number; delay: number; duration: number; pattern: 'sphere' | 'ring' | 'willow' }> = [
    { pos: [-26, 40, -64], color: 0xffd86b, delay: 0.0, duration: 3.6, pattern: 'sphere' },
    { pos: [16, 46, -70], color: 0xff5cc8, delay: 0.9, duration: 3.8, pattern: 'ring' },
    { pos: [-52, 44, -76], color: 0x4ce8ff, delay: 1.8, duration: 3.5, pattern: 'willow' },
    { pos: [46, 42, -66], color: 0xc284ff, delay: 0.5, duration: 4.0, pattern: 'sphere' },
    { pos: [-6, 50, -80], color: 0xff8a5c, delay: 1.5, duration: 3.7, pattern: 'ring' },
    { pos: [-68, 38, -68], color: 0xffe488, delay: 2.5, duration: 3.9, pattern: 'willow' },
    { pos: [-84, 42, -74], color: 0xff62b8, delay: 1.2, duration: 3.6, pattern: 'sphere' },
  ];

  const sparkGeo = new THREE.SphereGeometry(0.34, 6, 6);
  for (const spec of fwSpecs) {
    const fGroup = new THREE.Group();
    const origin = new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2]);
    fGroup.position.copy(origin);

    const sparkMat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const particles: THREE.Mesh[] = [];
    const dirs: THREE.Vector3[] = [];
    const count = 24;
    for (let i = 0; i < count; i++) {
      let dir: THREE.Vector3;
      if (spec.pattern === 'ring') {
        const a = (i / count) * Math.PI * 2;
        dir = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.95, Math.sin(a * 2) * 0.25).normalize();
      } else {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        dir = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        );
      }
      const p = new THREE.Mesh(sparkGeo, sparkMat);
      fGroup.add(p);
      particles.push(p);
      dirs.push(dir);
    }

    group.add(fGroup);
    fireworks.push({
      group: fGroup,
      particles,
      dirs,
      origin,
      age: -spec.delay,
      duration: spec.duration,
      delay: spec.delay,
      pattern: spec.pattern,
    });
  }

  return {
    group,
    update(dt: number, _elapsed: number) {
      luckyWheelDisc.rotation.y += dt * 1.65;

      for (const fw of fireworks) {
        fw.age += dt;
        if (fw.age < 0) {
          fw.group.visible = false;
          continue;
        }
        if (fw.age >= fw.duration) {
          fw.age -= fw.duration;
        }
        fw.group.visible = true;
        const t = fw.age / fw.duration;
        const spread = Math.pow(t, 0.52) * (fw.pattern === 'ring' ? 13.5 : 12.0);
        const gravityDrop = t * t * (fw.pattern === 'willow' ? 8.8 : 5.2);
        const scale = Math.max(0.05, (1.0 - t) * 1.5);
        const mat = fw.particles[0].material as THREE.MeshBasicMaterial;
        mat.opacity = t < 0.14 ? t / 0.14 : Math.max(0, 1.0 - (t - 0.14) / 0.86);

        for (let i = 0; i < fw.particles.length; i++) {
          const d = fw.dirs[i];
          fw.particles[i].position.set(d.x * spread, d.y * spread - gravityDrop, d.z * spread);
          fw.particles[i].scale.setScalar(scale);
        }
      }
    },
  };
}
