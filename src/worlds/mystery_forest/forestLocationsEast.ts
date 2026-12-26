import * as THREE from 'three';
import type { MysteryForestMaterials } from './forestMaterials';
import { sampleBaseTerrain } from './forestTerrain';
import type {
  ForestBoxCollider,
  ForestCircleCollider,
  ForestInteractable,
} from './forestTypes';
import type { ForestLocationsPart } from './forestLocationsWest';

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

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), mats.lanternGlow);
  orb.position.set(x, y + height + 0.16, z);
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
  count = 6
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (let i = 0; i < count; i++) {
    const h = (1.3 + ((i * 37) % 5) * 0.55) * scale;
    const r = (0.24 + ((i * 19) % 4) * 0.09) * scale;
    const geo = new THREE.CylinderGeometry(0.03 * scale, r, h, 5, 1);
    geo.translate(0, h * 0.5, 0);
    const shard = new THREE.Mesh(geo, mat);
    const a = (i / count) * Math.PI * 2 + scale;
    const spread = i === 0 ? 0 : (0.34 + (i % 3) * 0.18) * scale;
    shard.position.set(Math.cos(a) * spread, 0, Math.sin(a) * spread);
    if (i > 0) shard.rotation.set(Math.sin(a) * 0.36, a, -Math.cos(a) * 0.36);
    g.add(shard);
  }
  parent.add(g);
}

function addGiantMushroom(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  stemH: number,
  capR: number,
  color: 'purple' | 'blue' | 'orange',
  leanX: number,
  leanZ: number,
  mats: MysteryForestMaterials,
  circleColliders: ForestCircleCollider[],
  id: string
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const capMat =
    color === 'purple' ? mats.mushCapPurple : color === 'blue' ? mats.mushCapBlue : mats.mushCapOrange;
  const gillMat =
    color === 'purple' ? mats.mushGillPurple : color === 'blue' ? mats.mushGillBlue : mats.mushGillOrange;

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(capR * 0.18, capR * 0.3, stemH, 10),
    mats.mushStem
  );
  stem.position.y = stemH * 0.5;
  stem.rotation.set(leanX, 0, leanZ);
  stem.castShadow = true;
  g.add(stem);

  const capGeo = new THREE.SphereGeometry(capR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  capGeo.scale(1.0, 0.58, 1.0);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.set(Math.sin(leanZ) * stemH * -0.42, stemH * 0.96, Math.sin(leanX) * stemH * 0.42);
  cap.rotation.set(leanX * 0.65, 0, leanZ * 0.65);
  cap.castShadow = true;
  g.add(cap);

  const gill = new THREE.Mesh(new THREE.CircleGeometry(capR * 0.94, 16), gillMat);
  gill.rotation.x = Math.PI / 2;
  gill.position.copy(cap.position);
  gill.position.y -= 0.06;
  g.add(gill);

  parent.add(g);
  circleColliders.push({ id, x, z, radius: Math.max(0.65, capR * 0.28) });
}

function addPurpleTree(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  scale: number,
  mats: MysteryForestMaterials
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.54, 4.4, 7), mats.bark);
  trunk.position.y = 2.1;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), mats.foliagePurple);
  c1.position.set(0, 4.8, 0);
  c1.scale.set(1.2, 0.78, 1.2);
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), mats.foliagePurple);
  c2.position.set(1.3, 5.8, -0.8);
  g.add(c2);

  parent.add(g);
}

export function buildForestLocationsEast(
  mats: MysteryForestMaterials,
  interactables: ForestInteractable[],
  _boxColliders: ForestBoxCollider[],
  circleColliders: ForestCircleCollider[]
): ForestLocationsPart {
  const group = new THREE.Group();
  group.name = 'MysteryForestLocationsEast';
  const walkTargets: THREE.Object3D[] = [];

  // ============================================================================
  // 06 – CRYSTAL LAKE (48, -8, water Y = 3.2)
  // ============================================================================
  {
    // NW Purple Crystal Island (38.5, -16)
    const nwX = 38.5;
    const nwZ = -16;
    const nwY = sampleBaseTerrain(nwX, nwZ).y;
    addPurpleTree(group, nwX - 1.6, nwY, nwZ - 1.8, 1.15, mats);
    addCrystalCluster(group, nwX + 1.8, nwY, nwZ + 0.6, mats.crystalBlue, 1.45, 7);
    addCrystalCluster(group, nwX - 0.8, nwY, nwZ + 2.0, mats.crystalPurple, 1.1, 5);
    interactables.push({
      id: 'crystal_lake_spire',
      kind: 'crystal_attune',
      label: 'Crystal Lake Amethyst Spire',
      actionVerb: 'Attune',
      position: new THREE.Vector3(nwX + 1.8, nwY + 1.4, nwZ + 0.6),
      radius: 3.6,
    });

    // East Treehouse Island (57.5, -4.5) — Iconic Lone Stilt Treehouse over Crystal Lake
    const thX = 57.5;
    const thZ = -4.5;
    const thY = sampleBaseTerrain(thX, thZ).y;
    const thGroup = new THREE.Group();
    thGroup.position.set(thX, thY, thZ);

    // Tall stilts lifting the lone treehouse gracefully above the island & water
    for (const sx of [-1.8, 1.8]) {
      for (const sz of [-1.6, 1.6]) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4.6, 6), mats.darkWood);
        stilt.position.set(sx, 1.8, sz);
        thGroup.add(stilt);
      }
    }
    const thDeck = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.32, 4.2), mats.plank);
    thDeck.position.y = 3.9;
    thDeck.castShadow = true;
    thGroup.add(thDeck);

    const thBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.7, 3.1), mats.wood);
    thBody.position.set(0, 5.4, -0.15);
    thBody.castShadow = true;
    thGroup.add(thBody);

    const thRoofGeo = new THREE.ConeGeometry(3.2, 2.3, 4);
    thRoofGeo.rotateY(Math.PI / 4);
    const thRoof = new THREE.Mesh(thRoofGeo, mats.roofShingle);
    thRoof.position.set(0, 7.85, -0.15);
    thGroup.add(thRoof);

    const thWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.12), mats.warmWindowGlow);
    thWin.position.set(0, 5.4, 1.42);
    thGroup.add(thWin);

    group.add(thGroup);
    circleColliders.push({ id: 'crystal_lake_treehouse', x: thX, z: thZ, radius: 2.6 });

    addPurpleTree(group, thX + 3.0, thY, thZ - 2.2, 1.05, mats);
    addCrystalCluster(group, thX - 2.8, thY, thZ + 1.8, mats.crystalCyan, 1.25, 6);

    // Lakeside shoreline crystals & scenic bench
    const shoreY = sampleBaseTerrain(39, 6).y;
    addWoodenBench(
      group,
      40.5,
      shoreY,
      5.2,
      Math.PI * 0.78,
      mats,
      interactables,
      'bench_crystal_lake',
      'Crystal Lake Shoreline Bench'
    );
    addLanternPost(group, 37.5, shoreY, 6.2, mats, 2.3);
    addPurpleTree(group, 33.5, sampleBaseTerrain(33.5, 4).y, 4, 1.05, mats);
    addPurpleTree(group, 67, sampleBaseTerrain(67, -14).y, -14, 1.2, mats);
    addCrystalCluster(group, 46, 3.1, 4.5, mats.crystalBlue, 1.5, 6);
    addCrystalCluster(group, 52, 3.1, -18, mats.crystalPurple, 1.6, 6);
  }

  // ============================================================================
  // 07 – ENCHANTED BRIDGE (24, 10) — Abutment Portals & Gorge Framing Cliffs
  // ============================================================================
  {
    for (const ax of [9.5, 38.5]) {
      const ay = sampleBaseTerrain(ax, 10).y;
      for (const side of [-2.4, 2.4]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.4, 0.85), mats.mossyRock);
        pillar.position.set(ax, ay + 1.6, 10 + side);
        pillar.castShadow = true;
        group.add(pillar);

        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mats.lanternGlow);
        cap.position.set(ax, ay + 3.55, 10 + side);
        group.add(cap);
      }
    }

    // Craggy mossy gorge walls framing the misty waterfall chasm below Enchanted Bridge
    const gorgeRocks: Array<[number, number, number, number]> = [
      [13.5, 1.8, 17, 4.2],
      [34.5, 1.6, 18, 4.5],
      [14.0, 0.5, 25, 3.8],
      [33.0, 0.8, 26, 4.0],
    ];
    for (const [rx, ry, rz, sc] of gorgeRocks) {
      const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), mats.wetRock);
      crag.position.set(rx, ry, rz);
      crag.scale.set(1.1, 1.45, 1.0);
      group.add(crag);
    }
  }

  // ============================================================================
  // 08 – MUSHROOM VALLEY (-8, 46, Y ~ 1.8)
  // ============================================================================
  {
    const mx = -8;
    const mz = 46;
    const my = sampleBaseTerrain(mx, mz).y;

    // Central luminous blue mushroom pavilion plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.24, 20), mats.stonePath);
    plaza.position.set(mx, my + 0.08, mz);
    plaza.receiveShadow = true;
    group.add(plaza);
    walkTargets.push(plaza);

    // 14 giant glowing purple, blue & orange mushrooms framing the valley
    const mushrooms: Array<[number, number, number, number, 'purple' | 'blue' | 'orange', number, number]> = [
      [-18, 42, 9.2, 5.2, 'purple', 0.06, -0.05],
      [-14, 37, 6.8, 3.6, 'orange', -0.05, 0.06],
      [-21, 49, 5.6, 3.2, 'blue', 0.04, 0.04],
      [-1, 38, 8.6, 4.6, 'purple', -0.04, -0.06],
      [4, 42, 7.2, 3.8, 'orange', 0.05, -0.04],
      [2, 52, 6.4, 3.4, 'blue', -0.06, 0.05],
      [-14, 54, 7.0, 3.9, 'purple', 0.05, 0.05],
      [-24, 44, 4.8, 2.5, 'orange', -0.04, 0.06],
      [-6, 34, 5.4, 2.8, 'blue', 0.05, -0.04],
      [7, 49, 5.8, 3.1, 'purple', -0.04, -0.05],
      [-2, 56, 4.5, 2.4, 'orange', 0.06, 0.03],
      [-19, 36, 4.6, 2.6, 'blue', -0.05, -0.04],
    ];
    mushrooms.forEach(([x, z, h, r, col, lx, lz], idx) => {
      addGiantMushroom(
        group,
        x,
        sampleBaseTerrain(x, z).y,
        z,
        h,
        r,
        col,
        lx,
        lz,
        mats,
        circleColliders,
        `giant_mushroom_${idx}`
      );
    });

    // 3 whimsical tiny fairy/mushroom cottages
    const fairyHuts: Array<[number, number, number]> = [
      [-15, 48, Math.PI * 0.35],
      [1, 44, -Math.PI * 0.4],
      [-8, 38.5, 0],
    ];
    fairyHuts.forEach(([hx, hz, rot], idx) => {
      const hy = sampleBaseTerrain(hx, hz).y;
      const hut = new THREE.Group();
      hut.position.set(hx, hy, hz);
      hut.rotation.y = rot;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 2.2, 10), mats.wood);
      body.position.y = 1.1;
      body.castShadow = true;
      hut.add(body);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(2.35, 1.85, 10),
        idx === 0 ? mats.mushCapPurple : idx === 1 ? mats.mushCapOrange : mats.mushCapBlue
      );
      cap.position.y = 3.0;
      hut.add(cap);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.14), mats.warmWindowGlow);
      door.position.set(0, 0.72, 1.52);
      hut.add(door);

      group.add(hut);
      circleColliders.push({ id: `mushroom_hut_${idx}`, x: hx, z: hz, radius: 1.9 });
    });

    addWoodenBench(
      group,
      mx - 3.6,
      my + 0.12,
      mz + 3.2,
      Math.PI * 0.28,
      mats,
      interactables,
      'bench_mushroom_valley',
      'Mushroom Valley Bench'
    );
    addLanternPost(group, mx + 4.2, my, mz + 3.8, mats, 2.1);

    // Interactive glowing spore crystal
    addCrystalCluster(group, mx + 3.8, my, mz - 3.6, mats.crystalBlue, 1.0, 5);
    interactables.push({
      id: 'crystal_mushroom_valley',
      kind: 'crystal_attune',
      label: 'Bioluminescent Valley Crystal',
      actionVerb: 'Attune',
      position: new THREE.Vector3(mx + 3.8, my + 1.1, mz - 3.6),
      radius: 3.2,
    });
  }

  // ============================================================================
  // 09 – SECRET CAVE (52, 44, walkable interior x: 47..68, z: 38..50, Y = 1.05)
  // ============================================================================
  {
    const cx = 52;
    const cz = 44;
    const cy = 1.05;

    // Walkable stone cavern floor extending deep into the cliff
    const caveFloor = new THREE.Mesh(new THREE.BoxGeometry(23, 0.3, 13), mats.stonePath);
    caveFloor.position.set(57.5, cy - 0.15, cz);
    caveFloor.receiveShadow = true;
    group.add(caveFloor);
    walkTargets.push(caveFloor);

    // Dramatic mossy rock cliff arch framing the cave entrance
    const archRock = new THREE.Mesh(new THREE.TorusGeometry(6.8, 2.5, 8, 16, Math.PI), mats.mossyRock);
    archRock.position.set(cx - 1.5, cy + 1.2, cz);
    archRock.rotation.y = Math.PI / 2;
    archRock.castShadow = true;
    group.add(archRock);

    // Cavern rock shell enclosing sides, back & vaulted ceiling
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 2.4), mats.wetRock);
    leftWall.position.set(59, cy + 4.8, cz - 7.4);
    group.add(leftWall);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 2.4), mats.wetRock);
    rightWall.position.set(59, cy + 4.8, cz + 7.4);
    group.add(rightWall);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 10.5, 16), mats.wetRock);
    backWall.position.set(69.5, cy + 4.8, cz);
    group.add(backWall);
    const ceiling = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 20, 10, 1, false, 0, Math.PI), mats.wetRock);
    ceiling.rotation.z = Math.PI / 2;
    ceiling.position.set(59, cy + 4.6, cz);
    group.add(ceiling);

    // Organic mossy cliff boulders clothing the cave roof & flanks
    const caveCrags: Array<[number, number, number, number, number, number]> = [
      [56, cy + 8.5, cz, 8.5, 6.2, 9.2],
      [63, cy + 9.2, cz - 2.5, 9.0, 7.2, 8.8],
      [64, cy + 8.8, cz + 3.2, 8.2, 6.8, 8.5],
      [53, cy + 5.8, cz - 7.8, 6.4, 6.8, 5.6],
      [53, cy + 5.8, cz + 7.8, 6.4, 6.8, 5.6],
    ];
    for (const [rx, ry, rz, sx, sy, sz] of caveCrags) {
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), mats.mossyRock);
      boulder.position.set(rx, ry, rz);
      boulder.scale.set(sx, sy, sz);
      boulder.castShadow = true;
      group.add(boulder);
    }

    // Radiant electric-blue & purple crystal clusters lining the cave mouth and interior!
    addCrystalCluster(group, 50.5, cy, cz - 4.4, mats.crystalPurple, 1.55, 7);
    addCrystalCluster(group, 50.5, cy, cz + 4.4, mats.crystalBlue, 1.65, 7);
    addCrystalCluster(group, 57.5, cy, cz - 4.8, mats.crystalCyan, 1.8, 7);
    addCrystalCluster(group, 58.5, cy, cz + 4.8, mats.crystalPurple, 1.75, 7);
    addCrystalCluster(group, 65.5, cy, cz, mats.crystalBlue, 2.35, 9);

    interactables.push({
      id: 'crystal_secret_cave',
      kind: 'crystal_attune',
      label: 'Heart of the Secret Cave Crystal',
      actionVerb: 'Attune',
      position: new THREE.Vector3(64.5, cy + 1.8, cz),
      radius: 4.2,
    });

    // Cozy small wooden hut right beside the rocky cliff (44, 36.5)
    const hx = 43.5;
    const hz = 36.5;
    const hy = sampleBaseTerrain(hx, hz).y;
    const hut = new THREE.Group();
    hut.position.set(hx, hy, hz);
    hut.rotation.y = Math.PI * 0.15;

    const hBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 2.8), mats.wood);
    hBody.position.y = 1.2;
    hBody.castShadow = true;
    hut.add(hBody);

    const hRoofGeo = new THREE.ConeGeometry(2.9, 1.9, 4);
    hRoofGeo.rotateY(Math.PI / 4);
    const hRoof = new THREE.Mesh(hRoofGeo, mats.roofShingle);
    hRoof.position.y = 3.25;
    hut.add(hRoof);

    const hDoor = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.45, 0.12), mats.warmWindowGlow);
    hDoor.position.set(0, 0.85, 1.42);
    hut.add(hDoor);

    group.add(hut);
    circleColliders.push({ id: 'secret_cave_hut', x: hx, z: hz, radius: 2.3 });
    addLanternPost(group, 46.5, cy, 41.2, mats, 2.2);
  }

  // ============================================================================
  // 10 – FOREST VIEWPOINT (56, -48, Highest Cliff-Top Summit Deck Y = 17.8)
  // ============================================================================
  {
    const vx = 56;
    const vz = -48;
    const vy = 17.8;

    // Broad circular cliff-top wooden observation deck
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(11.2, 11.5, 0.44, 32), mats.plank);
    deck.position.set(vx, vy - 0.22, vz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);
    walkTargets.push(deck);

    // Tall cliffside structural timber trusses supporting the observation deck
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rx = vx + Math.cos(a) * 10.6;
      const rz = vz + Math.sin(a) * 10.6;

      if (i % 2 === 0) {
        const gY = sampleBaseTerrain(rx, rz).y;
        const h = Math.max(2.5, vy - gY + 1.0);
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, h, 7), mats.darkWood);
        stilt.position.set(rx, gY + h * 0.5 - 0.4, rz);
        group.add(stilt);
      }

      // Perimeter wooden railing posts & warm summit lanterns (skip staircase entry SW)
      const deg = ((a * 180) / Math.PI + 360) % 360;
      if (deg > 115 && deg < 155) continue;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.25, 6), mats.darkWood);
      post.position.set(rx, vy + 0.62, rz);
      group.add(post);

      if (i % 2 === 0) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mats.lanternGlow);
        orb.position.set(rx, vy + 1.42, rz);
        group.add(orb);
      }
    }

    // Continuous wooden guardrail ring (open toward SW staircase)
    const railRing = new THREE.Mesh(
      new THREE.TorusGeometry(10.6, 0.09, 6, 36, Math.PI * 1.75),
      mats.darkWood
    );
    railRing.rotation.x = Math.PI / 2;
    railRing.rotation.z = Math.PI * 0.88;
    railRing.position.set(vx, vy + 1.05, vz);
    group.add(railRing);

    // Two ornate peaked wooden lookout pavilions on the summit deck
    const buildSummitPavilion = (ox: number, oz: number, scale: number) => {
      const pg = new THREE.Group();
      pg.position.set(vx + ox, vy, vz + oz);
      pg.scale.setScalar(scale);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 3.8, 6), mats.darkWood);
        post.position.set(Math.cos(a) * 2.8, 1.9, Math.sin(a) * 2.8);
        pg.add(post);
      }
      const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(4.0, 1.5, 6), mats.roofShingle);
      lowerRoof.position.y = 4.2;
      lowerRoof.castShadow = true;
      pg.add(lowerRoof);

      const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.4, 6), mats.roofShingle);
      upperRoof.position.y = 5.4;
      pg.add(upperRoof);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mats.lanternGlow);
      lantern.position.y = 3.2;
      pg.add(lantern);

      group.add(pg);
    };

    buildSummitPavilion(-2.2, -3.4, 1.05);
    buildSummitPavilion(4.8, -1.6, 0.82);

    // Comfortable summit benches facing the golden sunset & panoramic forest view
    addWoodenBench(
      group,
      vx - 5.2,
      vy,
      vz + 3.4,
      -Math.PI * 0.25,
      mats,
      interactables,
      'bench_viewpoint_west',
      'Forest Viewpoint Sunset Bench'
    );
    addWoodenBench(
      group,
      vx + 3.5,
      vy,
      vz + 4.8,
      Math.PI * 0.15,
      mats,
      interactables,
      'bench_viewpoint_south',
      'Summit Panorama Bench'
    );

    // Interactive Panoramic Sunset Vista Lookout
    const vistaPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.35, 8), mats.darkWood);
    vistaPost.position.set(vx - 0.5, vy + 0.68, vz + 8.6);
    group.add(vistaPost);
    const vistaScope = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 8), mats.lanternGlow);
    vistaScope.rotation.x = Math.PI * 0.45;
    vistaScope.position.set(vx - 0.5, vy + 1.45, vz + 8.6);
    group.add(vistaScope);

    interactables.push({
      id: 'forest_viewpoint_vista',
      kind: 'viewpoint_vista',
      label: 'Panoramic Forest & Sunset Vista',
      actionVerb: 'Gaze',
      position: new THREE.Vector3(vx - 0.5, vy + 1.2, vz + 8.6),
      radius: 3.4,
      viewOrigin: new THREE.Vector3(vx - 0.5, vy + 3.2, vz + 7.5),
      viewLookAt: new THREE.Vector3(-12, 6, 8),
    });
  }

  return { group, walkTargets };
}
