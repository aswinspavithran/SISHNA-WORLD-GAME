import * as THREE from 'three';
import { createDetailedSailboat } from '../../scenes/exploreTerrain';
import type { MansionMaterials } from './mansionMaterials';
import { addMansionLantern, sampleMansionTerrainHeight } from './mansionTerrain';
import type {
  MansionBoxCollider,
  MansionCircleCollider,
  MansionInteractable,
} from './mansionTypes';

export interface KickableFootballHandle {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  kickFrom(playerPos: THREE.Vector3, playerRotY: number): void;
  update(dt: number, onGoal: () => void): void;
}

export interface MansionLocationsEastResult {
  group: THREE.Group;
  walkTargets: THREE.Object3D[];
  football: KickableFootballHandle;
  update(dt: number, elapsed: number, onGoal: () => void): void;
}

function addLounger(
  parent: THREE.Group,
  mats: MansionMaterials,
  x: number,
  y: number,
  z: number,
  rotY: number,
  id: string,
  label: string,
  interactables: MansionInteractable[],
  circleColliders: MansionCircleCollider[]
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 2.4), mats.teakWood);
  base.position.set(0, 0.26, 0);
  base.castShadow = true;
  g.add(base);

  const matPad = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 2.25), mats.cushionCream);
  matPad.position.set(0, 0.42, 0);
  g.add(matPad);

  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.72), mats.cushionCream);
  headrest.position.set(0, 0.68, -0.82);
  headrest.rotation.x = 0.58;
  g.add(headrest);

  parent.add(g);

  const side = new THREE.Vector3(1.35, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  interactables.push({
    id,
    kind: 'pool_relax',
    label,
    actionVerb: 'Relax on',
    position: new THREE.Vector3(x, y + 0.6, z),
    radius: 3.0,
    seatPosition: new THREE.Vector3(x, y + 0.54, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + side.x, y, z + side.z),
  });
  circleColliders.push({ id: `${id}_col`, x, z, radius: 1.05 });
}

function addUmbrella(parent: THREE.Group, mats: MansionMaterials, x: number, y: number, z: number): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 8), mats.teakWood);
  pole.position.set(x, y + 1.55, z);
  parent.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.35, 0.85, 8), mats.umbrellaFabric);
  canopy.position.set(x, y + 3.2, z);
  canopy.castShadow = true;
  parent.add(canopy);
}

export function buildMansionLocationsEast(
  mats: MansionMaterials,
  interactables: MansionInteractable[],
  boxColliders: MansionBoxCollider[],
  circleColliders: MansionCircleCollider[]
): MansionLocationsEastResult {
  const group = new THREE.Group();
  group.name = 'MansionLocationsEastGroup';
  const walkTargets: THREE.Object3D[] = [];

  // ============================================================================
  // 04 — SWIMMING POOL (Curved Cliffside Infinity Pool + Cascading Waterfall)
  // ============================================================================
  const poolY = 5.2;
  const poolGroup = new THREE.Group();
  poolGroup.position.set(37, poolY, 13);
  poolGroup.rotation.y = -0.18;

  // Wide Travertine Stone Pool Deck
  const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(31.0, 0.38, 20.5), mats.travertineDeck);
  deckMesh.position.set(-1.5, 0.0, 0);
  deckMesh.receiveShadow = true;
  poolGroup.add(deckMesh);
  walkTargets.push(deckMesh);

  // Seamless Luminous Turquoise Curved Infinity Pool Water Surface
  const poolShape = new THREE.Shape();
  poolShape.moveTo(-10.8, -5.6);
  poolShape.lineTo(10.0, -5.6);
  poolShape.absarc(10.0, 0.0, 5.6, -Math.PI * 0.5, Math.PI * 0.5, false);
  poolShape.lineTo(-10.8, 5.6);
  poolShape.closePath();
  const poolWaterGeo = new THREE.ShapeGeometry(poolShape, 28);
  const poolWaterMesh = new THREE.Mesh(poolWaterGeo, mats.poolShader);
  poolWaterMesh.rotation.x = -Math.PI / 2;
  poolWaterMesh.position.set(0.0, 0.26, 0);
  poolGroup.add(poolWaterMesh);

  // Curved Mosaic Infinity Edge Wall overlooking the ocean
  const infEdgeWall = new THREE.Mesh(
    new THREE.CylinderGeometry(6.55, 6.55, 1.85, 28, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
    mats.ivoryStucco
  );
  infEdgeWall.position.set(10.0, -0.55, 0);
  poolGroup.add(infEdgeWall);

  // Cascading Cliffside Waterfall physically connected to the curved infinity edge into the ocean below
  const wfCenter = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 6.8), mats.waterfallShader);
  wfCenter.position.set(16.6, -2.55, 0.0);
  wfCenter.rotation.y = Math.PI * 0.5;
  poolGroup.add(wfCenter);

  const wfLeft = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.6), mats.waterfallShader);
  wfLeft.position.set(14.5, -2.55, -4.8);
  wfLeft.rotation.y = Math.PI * 0.72;
  poolGroup.add(wfLeft);

  const wfRight = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.6), mats.waterfallShader);
  wfRight.position.set(14.5, -2.55, 4.8);
  wfRight.rotation.y = Math.PI * 0.28;
  poolGroup.add(wfRight);

  // Pool entry steps on west shallow edge
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 3.6), mats.warmMarble);
    step.position.set(-10.4 + s * 0.56, 0.16 - s * 0.16, 0);
    poolGroup.add(step);
  }

  group.add(poolGroup);

  interactables.push({
    id: 'mansion_swimming_pool',
    kind: 'pool_swim',
    label: 'Infinity Swimming Pool',
    actionVerb: 'Swim',
    position: new THREE.Vector3(26.8, poolY + 0.5, 13.0),
    radius: 5.4,
    seatPosition: new THREE.Vector3(35.0, poolY - 0.45, 13.0),
    seatRotationY: Math.PI * 0.5,
    exitPosition: new THREE.Vector3(24.5, poolY + 0.2, 13.0),
  });

  // Poolside Sun Loungers & White Umbrellas
  addLounger(group, mats, 24.5, poolY + 0.18, 9.5, Math.PI * 0.38, 'pool_lounger_1', 'Poolside Sun Lounger', interactables, circleColliders);
  addLounger(group, mats, 23.6, poolY + 0.18, 14.5, Math.PI * 0.38, 'pool_lounger_2', 'Ocean-View Sun Lounger', interactables, circleColliders);
  addLounger(group, mats, 47.0, poolY + 0.18, 5.2, -Math.PI * 0.25, 'pool_lounger_3', 'Cliffside Sun Lounger', interactables, circleColliders);
  addUmbrella(group, mats, 24.0, poolY + 0.18, 12.0);
  addUmbrella(group, mats, 48.2, poolY + 0.18, 3.8);

  // ============================================================================
  // 05 — POOLSIDE LOUNGE (Covered Wooden Pergola, L-Shaped Plush Sofas & Lamps)
  // ============================================================================
  const plY = sampleMansionTerrainHeight(42, -6).y;
  const plGroup = new THREE.Group();
  plGroup.position.set(42, plY, -6);
  plGroup.rotation.y = -0.18;

  const plDeck = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.36, 8.6), mats.travertineDeck);
  plDeck.position.set(0, 0.18, 0);
  plDeck.receiveShadow = true;
  plGroup.add(plDeck);
  walkTargets.push(plDeck);

  // 4 Timber Pergola Pillars + Slatted Roof + Woven Pendant Lanterns
  for (const px of [-5.8, 5.8]) {
    for (const pz of [-3.6, 3.6]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.2, 0.42), mats.darkTimber);
      p.position.set(px, 2.3, pz);
      p.castShadow = true;
      plGroup.add(p);
    }
  }
  for (let s = -6; s <= 6; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 8.4), mats.teakWood);
    slat.position.set(s * 0.96, 4.5, 0);
    plGroup.add(slat);
  }
  for (const lx of [-2.8, 0, 2.8]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mats.lanternGlow);
    lamp.position.set(lx, 3.55, 0);
    plGroup.add(lamp);
  }

  // L-Shaped Plush Outdoor Sofa & Wooden Coffee Table
  const sofaMain = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.56, 1.45), mats.cushionCream);
  sofaMain.position.set(0, 0.65, -2.0);
  sofaMain.castShadow = true;
  plGroup.add(sofaMain);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.72, 0.28), mats.teakWood);
  sofaBack.position.set(0, 1.05, -2.65);
  plGroup.add(sofaBack);
  const sofaWing = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, 3.4), mats.cushionCream);
  sofaWing.position.set(3.1, 0.65, 0.35);
  plGroup.add(sofaWing);
  // Decorative throw pillows
  for (const cx of [-2.4, 0, 2.4]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.22), cx === 0 ? mats.cushionNavy : mats.cushionRose);
    pillow.position.set(cx, 1.12, -2.35);
    plGroup.add(pillow);
  }
  const coffeeTbl = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.44, 1.45), mats.teakWood);
  coffeeTbl.position.set(-0.4, 0.58, 0.55);
  plGroup.add(coffeeTbl);

  group.add(plGroup);
  boxColliders.push({ id: 'poolside_lounge_sofa_col', minX: 38.2, maxX: 46.2, minZ: -9.2, maxZ: -6.8 });

  interactables.push({
    id: 'poolside_lounge_sofa',
    kind: 'sit',
    label: 'Poolside Lounge Sofa',
    actionVerb: 'Relax on',
    position: new THREE.Vector3(41.8, plY + 0.9, -7.8),
    radius: 4.2,
    seatPosition: new THREE.Vector3(41.8, plY + 0.92, -7.8),
    seatRotationY: 0.18,
    exitPosition: new THREE.Vector3(41.2, plY + 0.36, -3.5),
  });

  // ============================================================================
  // 08 — PRIVATE GAZEBO (Octagonal Peaked Roof, Vines, Circular Sofa, Bistro & Sailboat)
  // ============================================================================
  const gzY = sampleMansionTerrainHeight(32, 36).y;
  const gzGroup = new THREE.Group();
  gzGroup.position.set(32, gzY, 36);

  const gzBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.38, 8), mats.travertineDeck);
  gzBase.position.y = 0.19;
  gzBase.receiveShadow = true;
  gzGroup.add(gzBase);
  walkTargets.push(gzBase);

  // 8 Timber Pillars draped with Flowering Pink Bougainvillea Vines
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * 4.4;
    const pz = Math.sin(a) * 4.4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.1, 8), mats.darkTimber);
    post.position.set(px, 2.25, pz);
    post.castShadow = true;
    gzGroup.add(post);

    // Realistic climbing green vine foliage studded with delicate bougainvillea blossoms
    for (let v = 0; v < 5; v++) {
      const angOff = v * 1.35 + i;
      const vx = px + Math.cos(angOff) * 0.22;
      const vz = pz + Math.sin(angOff) * 0.22;
      const vy = 1.4 + v * 0.58;
      const leaf = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.22, 1),
        v % 2 === 0 ? mats.foliageLush : mats.foliageDeep
      );
      leaf.position.set(vx, vy, vz);
      leaf.scale.set(1.1, 0.85, 1.1);
      gzGroup.add(leaf);

      for (let b = 0; b < 2; b++) {
        const bloom = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.085, 1),
          (v + b) % 2 === 0 ? mats.flowerPink : mats.flowerMagenta
        );
        bloom.position.set(vx + (b === 0 ? 0.12 : -0.10), vy + 0.06, vz + (b === 0 ? -0.08 : 0.10));
        gzGroup.add(bloom);
      }
    }
  }

  // Peaked Octagonal Wooden Shingle Roof + Hanging Lantern
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 8), mats.darkTimber);
  gzRoof.position.y = 5.55;
  gzRoof.castShadow = true;
  gzGroup.add(gzRoof);
  const gzFinial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), mats.goldTrim);
  gzFinial.position.y = 6.9;
  gzGroup.add(gzFinial);
  const gzLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.56, 8), mats.lanternGlow);
  gzLantern.position.y = 3.7;
  gzGroup.add(gzLantern);

  // Circular Cushioned Sofa & Round Wooden Coffee Table inside Gazebo
  const gzSofaRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.52, 8, 20, Math.PI * 1.45),
    mats.cushionCream
  );
  gzSofaRing.rotation.x = Math.PI / 2;
  gzSofaRing.rotation.z = 0.55;
  gzSofaRing.position.y = 0.72;
  gzGroup.add(gzSofaRing);

  const gzTable = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 0.58, 16), mats.teakWood);
  gzTable.position.y = 0.66;
  gzGroup.add(gzTable);

  // Adjacent Outdoor Bistro Table & 2 Chairs outside Gazebo (matching Collage 04!)
  const bistroTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.14, 0.85, 12), mats.teakWood);
  bistroTbl.position.set(-6.8, 0.45, 3.4);
  gzGroup.add(bistroTbl);
  for (const bx of [-8.0, -5.6]) {
    const bChair = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.75), mats.cushionCream);
    bChair.position.set(bx, 0.35, 3.4);
    gzGroup.add(bChair);
  }

  group.add(gzGroup);
  circleColliders.push({ id: 'gazebo_table_col', x: 32, z: 36, radius: 1.3 });

  interactables.push({
    id: 'private_gazebo_seat',
    kind: 'sit',
    label: 'Private Gazebo Lounge',
    actionVerb: 'Relax in',
    position: new THREE.Vector3(32, gzY + 0.9, 36),
    radius: 4.8,
    seatPosition: new THREE.Vector3(33.8, gzY + 0.85, 34.4),
    seatRotationY: -Math.PI * 0.75,
    exitPosition: new THREE.Vector3(28.0, gzY + 0.2, 36.0),
  });

  // Coastal Sailboat gently bobbing in the Southeast Cove (matching Master Map bottom-right!)
  const sailboat = createDetailedSailboat();
  sailboat.scale.setScalar(2.4);
  sailboat.position.set(66, 0.12, 48);
  sailboat.rotation.y = -0.65;
  group.add(sailboat);

  // ============================================================================
  // 09 — WALKING GARDEN (Arched Wooden Bridge over Stream, Lantern Piers & Shrubs)
  // ============================================================================
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(35, 5.85, -24);

  // Arched wooden deck planks spanning Z in [-6.2 .. +6.2] over the flowing stream
  const plankCount = 18;
  for (let i = 0; i < plankCount; i++) {
    const t = (i / (plankCount - 1)) * 2 - 1; // -1 .. +1
    const bz = t * 6.0;
    const archY = Math.cos(t * Math.PI * 0.5) * 1.05;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.72), mats.teakWood);
    plank.position.set(0, archY - 0.1, bz);
    plank.rotation.x = Math.sin(t * Math.PI * 0.5) * 0.24;
    plank.castShadow = true;
    plank.receiveShadow = true;
    bridgeGroup.add(plank);
    walkTargets.push(plank);
  }

  // Arched Wooden Handrails & Balusters on both sides of the bridge
  for (const side of [-2.65, 2.65]) {
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * 2 - 1;
      const bz = t * 5.8;
      const archY = Math.cos(t * Math.PI * 0.5) * 1.05;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.16), mats.darkTimber);
      post.position.set(side, archY + 0.52, bz);
      bridgeGroup.add(post);
    }
    // Stone Lantern Piers at both ends of the bridge (matching Collage 05!)
    for (const endZ of [-6.3, 6.3]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.85), mats.stoneWall);
      pier.position.set(side, 0.65, endZ);
      bridgeGroup.add(pier);
      addMansionLantern(bridgeGroup, mats, side, 1.35, endZ, 0.45, 0.75);
    }
  }
  group.add(bridgeGroup);

  // ============================================================================
  // 10 — BACKYARD RECREATION AREA (Lawn, Soccer Goal + Kickable Ball, Fire-Pit Lounge & Pavilions)
  // ============================================================================
  const byY = 7.4;

  // White Soccer Goal with Crossbar, Posts & Translucent Net
  const goalGroup = new THREE.Group();
  goalGroup.position.set(44, byY, -51.5);
  const goalW = 7.4;
  const goalH = 2.6;
  const goalD = 2.2;
  const whiteGoalMat = mats.warmMarble;

  const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, goalH, 10), whiteGoalMat);
  leftPost.position.set(-goalW * 0.5, goalH * 0.5, 0);
  goalGroup.add(leftPost);
  const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, goalH, 10), whiteGoalMat);
  rightPost.position.set(goalW * 0.5, goalH * 0.5, 0);
  goalGroup.add(rightPost);
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, goalW, 10), whiteGoalMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, goalH, 0);
  goalGroup.add(crossbar);

  const netMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  });
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH, 14, 6), netMat);
  backNet.position.set(0, goalH * 0.5, -goalD);
  goalGroup.add(backNet);
  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalD, 14, 4), netMat);
  topNet.rotation.x = -Math.PI / 2;
  topNet.position.set(0, goalH, -goalD * 0.5);
  goalGroup.add(topNet);
  for (const sx of [-goalW * 0.5, goalW * 0.5]) {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(goalD, goalH, 4, 6), netMat);
    sideNet.rotation.y = Math.PI / 2;
    sideNet.position.set(sx, goalH * 0.5, -goalD * 0.5);
    goalGroup.add(sideNet);
  }
  group.add(goalGroup);

  // Interactive Kickable Football on the Backyard Lawn
  const ballPos = new THREE.Vector3(44, byY + 0.34, -43.0);
  const ballVel = new THREE.Vector3();
  const ballMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.34, 1),
    new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.45 })
  );
  ballMesh.position.copy(ballPos);
  ballMesh.castShadow = true;
  group.add(ballMesh);

  let goalCooldown = 0;
  const footballInteractable: MansionInteractable = {
    id: 'backyard_football',
    kind: 'kick_ball',
    label: 'Backyard Football',
    actionVerb: 'Kick',
    position: ballPos.clone(),
    radius: 3.2,
  };
  interactables.push(footballInteractable);

  const football: KickableFootballHandle = {
    mesh: ballMesh,
    position: ballPos,
    velocity: ballVel,
    kickFrom(playerPos: THREE.Vector3, playerRotY: number) {
      const dx = ballPos.x - playerPos.x;
      const dz = ballPos.z - playerPos.z;
      const len = Math.hypot(dx, dz);
      const dirX = len > 0.15 ? dx / len : Math.sin(playerRotY);
      const dirZ = len > 0.15 ? dz / len : Math.cos(playerRotY);
      ballVel.set(dirX * 13.5, 4.6, dirZ * 13.5);
    },
    update(dt: number, onGoal: () => void) {
      if (goalCooldown > 0) goalCooldown -= dt;
      if (ballVel.lengthSq() > 0.002 || ballPos.y > byY + 0.35) {
        ballVel.y -= 15.0 * dt;
        ballPos.addScaledVector(ballVel, dt);
        const groundY = sampleMansionTerrainHeight(ballPos.x, ballPos.z).y + 0.34;
        if (ballPos.y < groundY) {
          ballPos.y = groundY;
          if (Math.abs(ballVel.y) > 1.2) {
            ballVel.y = -ballVel.y * 0.52;
          } else {
            ballVel.y = 0;
          }
          ballVel.x *= Math.max(0, 1 - dt * 1.9);
          ballVel.z *= Math.max(0, 1 - dt * 1.9);
        }
        // Keep ball inside Backyard Lawn bounds
        if (ballPos.x < 22 || ballPos.x > 60) {
          ballPos.x = THREE.MathUtils.clamp(ballPos.x, 22, 60);
          ballVel.x *= -0.6;
        }
        if (ballPos.z < -55 || ballPos.z > -34) {
          ballPos.z = THREE.MathUtils.clamp(ballPos.z, -55, -34);
          ballVel.z *= -0.6;
        }
        // Detect Goal Scored into the Soccer Net!
        if (
          goalCooldown <= 0 &&
          Math.abs(ballPos.x - 44) < 3.6 &&
          ballPos.z < -51.4 &&
          ballPos.z > -54.0 &&
          ballPos.y < byY + 2.6
        ) {
          goalCooldown = 2.5;
          onGoal();
          // Reset ball cleanly onto penalty spot after short bounce
          ballPos.set(44, byY + 0.34, -43.0);
          ballVel.set(0, 0, 0);
        }

        ballMesh.position.copy(ballPos);
        ballMesh.rotation.x += ballVel.z * dt * 1.4;
        ballMesh.rotation.z -= ballVel.x * dt * 1.4;
        footballInteractable.position.copy(ballPos);
      }
    },
  };

  // Circular Stone Fire-Pit Lounge with Animated Flames & Cushioned Sofas (West side of Backyard)
  const fpX = 28.5;
  const fpZ = -44.5;
  const fpY = sampleMansionTerrainHeight(fpX, fpZ).y;

  const fpPatio = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.8, 0.18, 28), mats.flagstonePath);
  fpPatio.position.set(fpX, fpY + 0.08, fpZ);
  fpPatio.receiveShadow = true;
  group.add(fpPatio);
  walkTargets.push(fpPatio);

  const fpRing = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 0.72, 18), mats.stoneWall);
  fpRing.position.set(fpX, fpY + 0.44, fpZ);
  fpRing.castShadow = true;
  group.add(fpRing);

  const fpEmbers = new THREE.Mesh(new THREE.CircleGeometry(1.32, 16), mats.lanternGlow);
  fpEmbers.rotation.x = -Math.PI / 2;
  fpEmbers.position.set(fpX, fpY + 0.82, fpZ);
  group.add(fpEmbers);

  // Crossed animated fire planes
  for (let f = 0; f < 3; f++) {
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), mats.fireShader);
    flame.position.set(fpX, fpY + 1.75, fpZ);
    flame.rotation.y = (f / 3) * Math.PI;
    group.add(flame);
  }
  circleColliders.push({ id: 'firepit_core_col', x: fpX, z: fpZ, radius: 2.0 });

  // 4 Wicker Outdoor Sofas arranged around the Fire Pit
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const sx = fpX + Math.cos(a) * 4.5;
    const sz = fpZ + Math.sin(a) * 4.5;
    const sofaG = new THREE.Group();
    sofaG.position.set(sx, fpY + 0.16, sz);
    sofaG.rotation.y = -a - Math.PI * 0.5;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.52, 1.05), mats.darkTimber);
    base.position.y = 0.26;
    sofaG.add(base);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.18, 0.92), mats.cushionCream);
    pad.position.y = 0.58;
    sofaG.add(pad);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.2), mats.darkTimber);
    back.position.set(0, 0.84, -0.45);
    sofaG.add(back);
    group.add(sofaG);
    circleColliders.push({ id: `firepit_sofa_${i}`, x: sx, z: sz, radius: 1.25 });
  }

  interactables.push({
    id: 'backyard_firepit_lounge',
    kind: 'firepit',
    label: 'Backyard Fire-Pit Lounge',
    actionVerb: 'Warm Up at',
    position: new THREE.Vector3(fpX + 3.2, fpY + 0.9, fpZ + 3.2),
    radius: 4.5,
    seatPosition: new THREE.Vector3(fpX + 3.18, fpY + 0.82, fpZ + 3.18),
    seatRotationY: -Math.PI * 0.75,
    exitPosition: new THREE.Vector3(fpX + 5.4, fpY + 0.16, fpZ + 5.4),
  });

  // Two Rear Shaded Timber Garden Pavilions (visible on Master Map top-right & Collage 05!)
  const rearPavilionCoords: Array<[number, number, number]> = [
    [26, -54.5, 0.12],
    [58, -46.0, -Math.PI * 0.42],
  ];
  for (let i = 0; i < rearPavilionCoords.length; i++) {
    const [rx, rz, rrot] = rearPavilionCoords[i];
    const ry = sampleMansionTerrainHeight(rx, rz).y;
    const pavG = new THREE.Group();
    pavG.position.set(rx, ry, rz);
    pavG.rotation.y = rrot;
    const pDeck = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.28, 5.2), mats.teakWood);
    pDeck.position.y = 0.14;
    pavG.add(pDeck);
    for (const px of [-3.9, 3.9]) {
      for (const pz of [-2.2, 2.2]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.32), mats.darkTimber);
        col.position.set(px, 1.9, pz);
        pavG.add(col);
      }
    }
    const pRoof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.36, 5.8), mats.darkTimber);
    pRoof.position.y = 3.85;
    pavG.add(pRoof);
    const pLamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), mats.lanternGlow);
    pLamp.position.y = 3.35;
    pavG.add(pLamp);
    group.add(pavG);
  }

  return {
    group,
    walkTargets,
    football,
    update(dt: number, elapsed: number, onGoal: () => void) {
      football.update(dt, onGoal);
      sailboat.position.y = 0.12 + Math.sin(elapsed * 1.4) * 0.18;
      sailboat.rotation.z = Math.cos(elapsed * 1.1) * 0.04;
    },
  };
}
