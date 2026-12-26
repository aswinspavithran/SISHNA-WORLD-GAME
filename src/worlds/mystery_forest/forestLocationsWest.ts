import * as THREE from 'three';
import type { MysteryForestMaterials } from './forestMaterials';
import { sampleBaseTerrain } from './forestTerrain';
import type {
  ForestBoxCollider,
  ForestCircleCollider,
  ForestInteractable,
} from './forestTypes';

export interface ForestLocationsPart {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
}

function addLanternPost(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mats: MysteryForestMaterials,
  height = 2.4
): void {
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, height, 6), mats.darkWood);
  post.position.set(x, y + height * 0.5, z);
  post.castShadow = true;
  parent.add(post);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 6), mats.darkWood);
  cap.position.set(x, y + height + 0.32, z);
  parent.add(cap);

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.lanternGlow);
  orb.position.set(x, y + height + 0.1, z);
  parent.add(orb);
}

function addWoodenBench(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  mats: MysteryForestMaterials,
  interactables: ForestInteractable[],
  id: string,
  label: string
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.65), mats.plank);
  seat.position.y = 0.52;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.12), mats.wood);
  back.position.set(0, 0.86, -0.28);
  back.rotation.x = -0.14;
  g.add(back);

  for (const lx of [-0.82, 0.82]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.58), mats.darkWood);
    leg.position.set(lx, 0.26, 0);
    g.add(leg);
  }
  parent.add(g);

  const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit',
    position: new THREE.Vector3(x, y + 0.6, z),
    radius: 3.0,
    seatPosition: new THREE.Vector3(x, y + 0.52, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + forward.x * 1.35, y, z + forward.z * 1.35),
  });
}

function addCrystalCluster(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  scale = 1.0,
  count = 5
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (let i = 0; i < count; i++) {
    const h = (1.1 + ((i * 37) % 5) * 0.45) * scale;
    const r = (0.22 + ((i * 19) % 4) * 0.08) * scale;
    const geo = new THREE.CylinderGeometry(0.03 * scale, r, h, 5, 1);
    geo.translate(0, h * 0.5, 0);
    const shard = new THREE.Mesh(geo, mat);
    const a = (i / count) * Math.PI * 2 + scale;
    const spread = i === 0 ? 0 : (0.28 + (i % 3) * 0.16) * scale;
    shard.position.set(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    if (i > 0) shard.rotation.set(Math.sin(a) * 0.34, a, -Math.cos(a) * 0.34);
    g.add(shard);
  }
  parent.add(g);
}

function addWoodenCottage(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  scale: number,
  stiltHeight: number,
  mats: MysteryForestMaterials,
  circleColliders: ForestCircleCollider[],
  id: string
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  // Stilts if elevated
  if (stiltHeight > 0.2) {
    for (const sx of [-2.1, 2.1]) {
      for (const sz of [-1.7, 1.7]) {
        const stilt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.24, stiltHeight + 1.0, 6),
          mats.darkWood
        );
        stilt.position.set(sx, stiltHeight * 0.5 - 0.5, sz);
        g.add(stilt);
      }
    }
  }

  const deckY = stiltHeight;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 4.4), mats.darkWood);
  deck.position.y = deckY + 0.18;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.9, 3.4), mats.wood);
  body.position.set(0, deckY + 1.8, -0.2);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roofGeo = new THREE.ConeGeometry(3.6, 2.45, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, mats.roofShingle);
  roof.position.set(0, deckY + 4.35, -0.15);
  roof.scale.set(1.12, 1.0, 0.96);
  roof.castShadow = true;
  g.add(roof);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), mats.mossyRock);
  chimney.position.set(1.25, deckY + 4.7, -0.8);
  g.add(chimney);

  // Warm glowing door & windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.12), mats.warmWindowGlow);
  door.position.set(0, deckY + 1.25, 1.52);
  g.add(door);

  for (const wx of [-1.3, 1.3]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.78, 0.12), mats.warmWindowGlow);
    win.position.set(wx, deckY + 1.95, 1.52);
    g.add(win);
  }
  for (const side of [-2.12, 2.12]) {
    const swin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 1.05), mats.warmWindowGlow);
    swin.position.set(side, deckY + 1.95, -0.2);
    g.add(swin);
  }

  // Porch posts & hanging lantern
  for (const px of [-2.1, 2.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 6), mats.darkWood);
    post.position.set(px, deckY + 1.65, 1.95);
    g.add(post);
  }
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), mats.lanternGlow);
  lantern.position.set(1.9, deckY + 2.45, 1.95);
  g.add(lantern);

  parent.add(g);
  circleColliders.push({ id, x, z, radius: 2.8 * scale });
}

export function buildForestLocationsWest(
  mats: MysteryForestMaterials,
  interactables: ForestInteractable[],
  _boxColliders: ForestBoxCollider[],
  circleColliders: ForestCircleCollider[]
): ForestLocationsPart {
  const group = new THREE.Group();
  group.name = 'MysteryForestLocationsWest';
  const walkTargets: THREE.Object3D[] = [];

  // ============================================================================
  // 01 – FOREST ENTRANCE (-56, 48, Y ~ 2.2)
  // ============================================================================
  {
    const ex = -56;
    const ez = 48;
    const ey = sampleBaseTerrain(ex, ez).y;

    // Cobblestone entrance plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.24, 24), mats.stonePath);
    plaza.position.set(ex, ey + 0.08, ez + 1.5);
    plaza.receiveShadow = true;
    group.add(plaza);
    walkTargets.push(plaza);

    // Grand twisted-wood archway pillars
    for (const side of [-4.6, 4.6]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 6.8, 8), mats.bark);
      trunk.position.set(ex + side, ey + 3.2, ez);
      trunk.rotation.z = side < 0 ? -0.14 : 0.14;
      trunk.castShadow = true;
      group.add(trunk);

      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), mats.foliageEmerald);
      crown.position.set(ex + side * 0.92, ey + 7.1, ez);
      group.add(crown);

      circleColliders.push({
        id: `entrance_pillar_${side < 0 ? 'l' : 'r'}`,
        x: ex + side,
        z: ez,
        radius: 1.1,
      });

      // Woodland stone fox/guardian statues flanking the gateway
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.15), mats.mossyRock);
      ped.position.set(ex + side * 1.18, ey + 0.45, ez + 2.8);
      group.add(ped);

      const statueBody = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 7), mats.stonePath);
      statueBody.position.set(ex + side * 1.18, ey + 1.45, ez + 2.8);
      group.add(statueBody);

      const statueHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), mats.stonePath);
      statueHead.position.set(ex + side * 1.18, ey + 2.15, ez + 2.9);
      group.add(statueHead);

      // Forest crest banners
      const bPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), mats.darkWood);
      bPole.position.set(ex + side * 1.45, ey + 2.1, ez + 1.4);
      group.add(bPole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.0), mats.bannerCloth);
      cloth.position.set(ex + side * 1.45, ey + 2.6, ez + 1.45);
      group.add(cloth);
    }

    // Twisted arch crown beam
    const archBeam = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.52, 8, 20, Math.PI),
      mats.bark
    );
    archBeam.position.set(ex, ey + 4.4, ez);
    archBeam.castShadow = true;
    group.add(archBeam);

    // Illuminated "MYSTERY FOREST" carved wooden sign plaque
    const signMat = new THREE.MeshStandardMaterial({
      map: mats.entranceSignTex,
      emissiveMap: mats.entranceSignTex,
      emissive: new THREE.Color(0xffd280),
      emissiveIntensity: 0.45,
      roughness: 0.48,
    });
    const signPlaque = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.55, 0.24), signMat);
    signPlaque.position.set(ex, ey + 6.45, ez + 0.25);
    group.add(signPlaque);

    // Warm lanterns flanking entrance path
    for (const [lx, lz] of [
      [-59.5, 52.5],
      [-52.5, 52.5],
      [-59.2, 43.5],
      [-52.8, 43.5],
    ]) {
      addLanternPost(group, lx, sampleBaseTerrain(lx, lz).y, lz, mats, 2.3);
    }

    // Interactive Realm Directory Signpost
    const infoPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 6), mats.darkWood);
    infoPost.position.set(ex + 5.2, ey + 1.1, ez + 5.4);
    group.add(infoPost);
    const infoBoard = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.12), mats.wood);
    infoBoard.position.set(ex + 5.2, ey + 2.1, ez + 5.4);
    infoBoard.rotation.y = -0.35;
    group.add(infoBoard);
    interactables.push({
      id: 'forest_directory_sign',
      kind: 'info_sign',
      label: 'Mystery Forest Directory',
      actionVerb: 'Read',
      position: new THREE.Vector3(ex + 5.2, ey + 1.5, ez + 5.4),
      radius: 3.4,
    });

    addWoodenBench(
      group,
      ex - 5.4,
      ey,
      ez + 5.8,
      Math.PI * 0.32,
      mats,
      interactables,
      'bench_entrance',
      'Forest Entrance Bench'
    );
  }

  // ============================================================================
  // 02 – ANCIENT TREE SANCTUARY (-4, -26, base Y ~ 8.4, elevated deck Y = 12.2)
  // ============================================================================
  {
    const tx = -4;
    const tz = -26;
    const baseY = sampleBaseTerrain(tx, tz).y;
    const deckY = 12.2;

    // Colossal ancient trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 5.2, 22, 14), mats.bark);
    trunk.position.set(tx, baseY + 10.2, tz);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);
    circleColliders.push({ id: 'ancient_tree_trunk', x: tx, z: tz, radius: 4.5 });

    // 8 massive sprawling buttress roots
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.35, 8.5, 7), mats.bark);
      root.position.set(tx + Math.cos(a) * 5.2, baseY + 1.6, tz + Math.sin(a) * 5.2);
      root.rotation.z = -Math.cos(a) * 0.85;
      root.rotation.x = Math.sin(a) * 0.85;
      root.castShadow = true;
      group.add(root);
    }

    // Colossal multi-layered emerald canopy
    const canopyClusters: Array<[number, number, number, number]> = [
      [0, 23.5, 0, 11.5],
      [-9.5, 21.0, -3.5, 8.2],
      [9.5, 21.2, -2.5, 8.4],
      [-5.5, 20.5, 7.5, 7.8],
      [6.5, 20.8, 7.0, 7.6],
      [0, 22.0, -9.5, 8.0],
      [-12.0, 19.2, 4.0, 6.2],
      [12.0, 19.5, 3.5, 6.4],
    ];
    for (const [ox, oy, oz, r] of canopyClusters) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mats.foliageEmerald);
      puff.position.set(tx + ox, baseY + oy, tz + oz);
      puff.scale.set(1.18, 0.72, 1.18);
      puff.castShadow = true;
      group.add(puff);
    }

    // Elevated wrap-around circular sanctuary platform deck (Y = 12.2)
    const deckRingGeo = new THREE.RingGeometry(4.5, 12.6, 36);
    deckRingGeo.rotateX(-Math.PI / 2);
    const deckRing = new THREE.Mesh(deckRingGeo, mats.plank);
    deckRing.position.set(tx, deckY, tz);
    deckRing.receiveShadow = true;
    group.add(deckRing);
    walkTargets.push(deckRing);

    const deckRim = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.8, 0.42, 36, 1, true), mats.darkWood);
    deckRim.position.set(tx, deckY - 0.21, tz);
    group.add(deckRim);

    // Support columns under sanctuary deck + hanging lanterns around perimeter
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = tx + Math.cos(a) * 12.2;
      const rz = tz + Math.sin(a) * 12.2;

      if (i % 2 === 0) {
        const gY = sampleBaseTerrain(rx, rz).y;
        const h = Math.max(2, deckY - gY + 0.5);
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, h, 7), mats.darkWood);
        col.position.set(rx, gY + h * 0.5 - 0.25, rz);
        group.add(col);
      }

      // Perimeter railing posts & warm hanging lanterns
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.25, 6), mats.darkWood);
      post.position.set(rx, deckY + 0.62, rz);
      group.add(post);

      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mats.lanternGlow);
      orb.position.set(rx, deckY + 1.42, rz);
      group.add(orb);

      // Hanging canopy lanterns dangling above deck
      if (i % 2 === 1) {
        const hangX = tx + Math.cos(a) * 9.8;
        const hangZ = tz + Math.sin(a) * 9.8;
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.2, 4), mats.rope);
        cord.position.set(hangX, deckY + 6.4, hangZ);
        group.add(cord);
        const hangOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.lanternGlow);
        hangOrb.position.set(hangX, deckY + 3.7, hangZ);
        group.add(hangOrb);
      }
    }

    // Cozy sanctuary gathering benches on the elevated deck
    addWoodenBench(
      group,
      tx - 8.2,
      deckY,
      tz + 2.5,
      Math.PI * 0.42,
      mats,
      interactables,
      'bench_sanctuary_west',
      'Ancient Tree Sanctuary Bench'
    );
    addWoodenBench(
      group,
      tx + 8.2,
      deckY,
      tz + 2.5,
      -Math.PI * 0.42,
      mats,
      interactables,
      'bench_sanctuary_east',
      'Sanctuary Canopy Lounge'
    );
  }

  // ============================================================================
  // 03 – GLOWING FLOWER GARDEN (-18, 4, Y ~ 4.6)
  // ============================================================================
  {
    const gx = -18;
    const gz = 4;
    const gy = sampleBaseTerrain(gx, gz).y;

    // Circular stone garden terrace
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.32, 24), mats.stonePath);
    terrace.position.set(gx, gy + 0.12, gz);
    terrace.receiveShadow = true;
    group.add(terrace);
    walkTargets.push(terrace);

    // Central ornate glass/crystal domed gazebo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = gx + Math.cos(a) * 4.2;
      const pz = gz + Math.sin(a) * 4.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.4, 8), mats.darkWood);
      col.position.set(px, gy + 2.4, pz);
      group.add(col);
      circleColliders.push({ id: `gazebo_col_${i}`, x: px, z: pz, radius: 0.35 });
    }
    const domeGeo = new THREE.SphereGeometry(4.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const dome = new THREE.Mesh(domeGeo, mats.gazeboGlass);
    dome.position.set(gx, gy + 4.4, gz);
    group.add(dome);

    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mats.crystalCyan);
    spire.position.set(gx, gy + 9.0, gz);
    group.add(spire);

    // Warm chandelier lantern inside gazebo
    const chandelier = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), mats.lanternGlow);
    chandelier.position.set(gx, gy + 4.9, gz);
    group.add(chandelier);

    // Seating bench inside the glass gazebo
    addWoodenBench(
      group,
      gx,
      gy + 0.28,
      gz - 2.2,
      0,
      mats,
      interactables,
      'bench_flower_gazebo',
      'Crystal Gazebo Bench'
    );

    // Dense ring of glowing purple, blue & cyan crystal lotus blooms
    const bloomMats = [mats.crystalPurple, mats.crystalBlue, mats.crystalCyan];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 8.4 + (i % 3) * 2.2;
      const bx = gx + Math.cos(a) * r;
      const bz = gz + Math.sin(a) * r;
      // Leave clear entry gaps on N, S, E, W pathways
      if (Math.abs(Math.cos(a)) > 0.92 || Math.abs(Math.sin(a)) > 0.92) continue;
      const by = sampleBaseTerrain(bx, bz).y;
      addCrystalCluster(group, bx, by, bz, bloomMats[i % 3], 0.65 + (i % 3) * 0.2, 5);
    }

    // Interactive glowing lotus crystal attunement
    addCrystalCluster(group, gx + 6.2, gy + 0.1, gz + 5.6, mats.crystalPurple, 1.15, 6);
    interactables.push({
      id: 'crystal_garden_lotus',
      kind: 'crystal_attune',
      label: 'Luminous Garden Crystal',
      actionVerb: 'Attune',
      position: new THREE.Vector3(gx + 6.2, gy + 1.2, gz + 5.6),
      radius: 3.2,
    });
  }

  // ============================================================================
  // 04 – HIDDEN WATERFALL (-46, -44, pool Y = 6.2, cliff pavilion Y = 14.2)
  // ============================================================================
  {
    // Elevated cliffside wooden viewing pavilion (-56, -46, Y = 14.2)
    const px = -56;
    const pz = -46;
    const py = 14.2;

    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.38, 12), mats.plank);
    pavDeck.position.set(px, py - 0.19, pz);
    pavDeck.castShadow = true;
    pavDeck.receiveShadow = true;
    group.add(pavDeck);
    walkTargets.push(pavDeck);

    // Tall cliff stilts supporting the pavilion
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sx = px + Math.cos(a) * 4.5;
      const sz = pz + Math.sin(a) * 4.5;
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 9.5, 6), mats.darkWood);
      stilt.position.set(sx, py - 4.8, sz);
      group.add(stilt);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.8, 6), mats.darkWood);
      post.position.set(sx, py + 1.9, sz);
      group.add(post);
    }

    const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(6.0, 2.5, 6), mats.roofShingle);
    pavRoof.position.set(px, py + 4.9, pz);
    pavRoof.castShadow = true;
    group.add(pavRoof);

    const pavLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mats.lanternGlow);
    pavLantern.position.set(px, py + 3.4, pz);
    group.add(pavLantern);

    addWoodenBench(
      group,
      px - 1.5,
      py,
      pz - 1.5,
      Math.PI * 0.25,
      mats,
      interactables,
      'bench_waterfall_pavilion',
      'Waterfall Cliff Pavilion Bench'
    );

    // Lower poolside viewing bench (-36, -35)
    const ly = sampleBaseTerrain(-36, -35).y;
    addWoodenBench(
      group,
      -34.5,
      ly,
      -35.8,
      -Math.PI * 0.72,
      mats,
      interactables,
      'bench_waterfall_pool',
      'Turquoise Pool Bench'
    );
    addLanternPost(group, -37.2, ly, -33.2, mats, 2.2);
  }

  // ============================================================================
  // 05 – WOODEN COTTAGE VILLAGE (-58, -10, terraced hillside Y ~ 7.2)
  // ============================================================================
  {
    const vx = -58;
    const vz = -10;
    const vy = sampleBaseTerrain(vx, vz).y;

    // Village Entrance Archway with "WOODEN COTTAGE VILLAGE" sign
    const archX = -54;
    const archZ = 4;
    const archY = sampleBaseTerrain(archX, archZ).y;
    for (const side of [-2.8, 2.8]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.4, 7), mats.darkWood);
      p.position.set(archX + side, archY + 2.2, archZ);
      group.add(p);
    }
    const vSignMat = new THREE.MeshStandardMaterial({
      map: mats.villageSignTex,
      emissiveMap: mats.villageSignTex,
      emissive: new THREE.Color(0xffca74),
      emissiveIntensity: 0.4,
      roughness: 0.5,
    });
    const vSign = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.25, 0.2), vSignMat);
    vSign.position.set(archX, archY + 4.2, archZ);
    group.add(vSign);

    // 5 distinctive rustic cottages & elevated stilt treehouses
    const cottages: Array<[number, number, number, number, number, string]> = [
      [-64, -14, Math.PI * 0.32, 1.08, 1.4, 'cottage_main_west'],
      [-56, -21, Math.PI * 0.12, 1.0, 2.2, 'cottage_north_treehouse'],
      [-67, -3, Math.PI * 0.48, 0.96, 0.4, 'cottage_south_west'],
      [-48, -10, -Math.PI * 0.45, 0.94, 1.8, 'cottage_streamside'],
      [-62, 6, Math.PI * 0.24, 0.92, 0.3, 'cottage_gatehouse'],
    ];
    for (const [cx, cz, rot, sc, stiltH, id] of cottages) {
      addWoodenCottage(group, cx, sampleBaseTerrain(cx, cz).y, cz, rot, sc, stiltH, mats, circleColliders, id);
    }

    // Village Square stone gathering circle + warm campfire pit
    const sq = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.24, 18), mats.stonePath);
    sq.position.set(vx, vy + 0.08, vz + 2);
    sq.receiveShadow = true;
    group.add(sq);
    walkTargets.push(sq);

    const fireRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 6, 12), mats.mossyRock);
    fireRing.rotation.x = Math.PI / 2;
    fireRing.position.set(vx, vy + 0.28, vz + 2);
    group.add(fireRing);

    const embers = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), mats.lanternGlow);
    embers.position.set(vx, vy + 0.55, vz + 2);
    group.add(embers);
    circleColliders.push({ id: 'village_firepit', x: vx, z: vz + 2, radius: 1.2 });

    addWoodenBench(
      group,
      vx - 2.8,
      vy + 0.16,
      vz + 2,
      Math.PI * 0.5,
      mats,
      interactables,
      'bench_village_square',
      'Village Square Firepit Bench'
    );
    addLanternPost(group, vx + 3.4, vy, vz + 4.4, mats, 2.3);
    addLanternPost(group, vx - 3.6, vy, vz - 1.2, mats, 2.3);
  }

  return { group, walkTargets };
}
