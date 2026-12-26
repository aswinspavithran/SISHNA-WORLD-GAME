import * as THREE from 'three';

export interface SkyTrainStationDef {
  id: string;
  name: string;
  shortName: string;
  /** Parametric position along closed elevated track loop [0..1) */
  t: number;
  x: number;
  y: number;
  z: number;
  /** Safe ground-level exit/access point beside station lift tower */
  groundExitX: number;
  groundExitZ: number;
}

export const SKY_TRAIN_ELEVATION = 14.5;

export const NEON_SKY_TRAIN_STATIONS: SkyTrainStationDef[] = [
  {
    id: 'central',
    name: 'Neon Downtown Central',
    shortName: 'Downtown',
    t: 0.0,
    x: 0,
    y: SKY_TRAIN_ELEVATION,
    z: 22,
    groundExitX: 0,
    groundExitZ: 16,
  },
  {
    id: 'shopping',
    name: 'Shopping District Station',
    shortName: 'Shopping',
    t: 0.21,
    x: -44,
    y: SKY_TRAIN_ELEVATION,
    z: 14,
    groundExitX: -46,
    groundExitZ: 16,
  },
  {
    id: 'residential',
    name: 'Residential Towers Station',
    shortName: 'Residential',
    t: 0.42,
    x: -54,
    y: SKY_TRAIN_ELEVATION,
    z: -32,
    groundExitX: -58,
    groundExitZ: -36,
  },
  {
    id: 'racing',
    name: 'Racing & Park Station',
    shortName: 'Racing Park',
    t: 0.66,
    x: 42,
    y: SKY_TRAIN_ELEVATION,
    z: -20,
    groundExitX: 44,
    groundExitZ: -24,
  },
  {
    id: 'skybridge',
    name: 'Skybridge & Plaza Station',
    shortName: 'Skybridge',
    t: 0.84,
    x: 34,
    y: SKY_TRAIN_ELEVATION,
    z: 28,
    groundExitX: 30,
    groundExitZ: 12,
  },
];

export const NEON_FLYING_TAXI_PADS: Array<{ id: string; name: string; x: number; y: number; z: number }> = [
  { id: 'pad_downtown', name: 'Downtown SkyPad', x: 18, y: 0.06, z: 16 },
  { id: 'pad_shopping', name: 'Shopping Terrace Pad', x: -38, y: 0.06, z: 22 },
  { id: 'pad_park', name: 'Futuristic Park Pad', x: 34, y: 0.06, z: 10 },
  { id: 'pad_plaza', name: 'Entertainment Plaza Pad', x: -12, y: 0.06, z: 40 },
];

// Smooth closed Catmull-Rom curve passing cleanly through all 5 elevated stations above the buildings
const skyTrainControlPoints = [
  new THREE.Vector3(0, SKY_TRAIN_ELEVATION, 22),
  new THREE.Vector3(-24, SKY_TRAIN_ELEVATION, 21),
  new THREE.Vector3(-44, SKY_TRAIN_ELEVATION, 14),
  new THREE.Vector3(-56, SKY_TRAIN_ELEVATION, -8),
  new THREE.Vector3(-54, SKY_TRAIN_ELEVATION, -32),
  new THREE.Vector3(-18, SKY_TRAIN_ELEVATION, -42),
  new THREE.Vector3(20, SKY_TRAIN_ELEVATION, -36),
  new THREE.Vector3(42, SKY_TRAIN_ELEVATION, -20),
  new THREE.Vector3(46, SKY_TRAIN_ELEVATION, 6),
  new THREE.Vector3(34, SKY_TRAIN_ELEVATION, 28),
  new THREE.Vector3(18, SKY_TRAIN_ELEVATION, 27),
];

export const SKY_TRAIN_CURVE = new THREE.CatmullRomCurve3(skyTrainControlPoints, true, 'catmullrom', 0.45);

export function sampleSkyTrainTrack(tRaw: number): { pos: THREE.Vector3; yaw: number } {
  const t = ((tRaw % 1) + 1) % 1;
  const pos = SKY_TRAIN_CURVE.getPointAt(t);
  const tan = SKY_TRAIN_CURVE.getTangentAt(t);
  const yaw = Math.atan2(tan.x, tan.z);
  return { pos, yaw };
}

export interface NeonSkyTrainInfraHandle {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export function buildNeonSkyTrainInfrastructure(): NeonSkyTrainInfraHandle {
  const group = new THREE.Group();
  group.name = 'NeonSkyTrainInfrastructure';

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x20273b,
    roughness: 0.62,
    metalness: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4866,
    roughness: 0.32,
    metalness: 0.82,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x24e8ff,
    emissive: 0x18d4ff,
    emissiveIntensity: 1.85,
    roughness: 0.18,
  });
  const magentaMat = new THREE.MeshStandardMaterial({
    color: 0xc048ff,
    emissive: 0x9b28ff,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x92dcff,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.15,
  });

  // 1. Elevated Guideway Viaduct Deck + Twin Glowing Maglev Rails + Support Pillars
  const segments = 96;
  const deckGeo = new THREE.BoxGeometry(3.5, 0.58, 3.6);
  const railGeo = new THREE.BoxGeometry(0.16, 0.14, 3.65);
  const deckInst = new THREE.InstancedMesh(deckGeo, concreteMat, segments);
  const railLInst = new THREE.InstancedMesh(railGeo, cyanMat, segments);
  const railRInst = new THREE.InstancedMesh(railGeo, cyanMat, segments);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const { pos, yaw } = sampleSkyTrainTrack(t);
    dummy.position.set(pos.x, pos.y - 0.32, pos.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    deckInst.setMatrixAt(i, dummy.matrix);

    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    dummy.position.set(pos.x - rightX * 1.15, pos.y + 0.02, pos.z - rightZ * 1.15);
    dummy.updateMatrix();
    railLInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pos.x + rightX * 1.15, pos.y + 0.02, pos.z + rightZ * 1.15);
    dummy.updateMatrix();
    railRInst.setMatrixAt(i, dummy.matrix);
  }
  deckInst.instanceMatrix.needsUpdate = true;
  railLInst.instanceMatrix.needsUpdate = true;
  railRInst.instanceMatrix.needsUpdate = true;
  group.add(deckInst, railLInst, railRInst);

  // Support pillars every 4th segment (24 strong architectural pylons reaching ground)
  const pillarCount = 24;
  const pillarGeo = new THREE.CylinderGeometry(0.65, 0.92, SKY_TRAIN_ELEVATION - 0.4, 10);
  const pillarInst = new THREE.InstancedMesh(pillarGeo, steelMat, pillarCount);
  for (let i = 0; i < pillarCount; i++) {
    const t = (i + 0.5) / pillarCount;
    const { pos } = sampleSkyTrainTrack(t);
    dummy.position.set(pos.x, (SKY_TRAIN_ELEVATION - 0.4) * 0.5, pos.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pillarInst.setMatrixAt(i, dummy.matrix);
  }
  pillarInst.instanceMatrix.needsUpdate = true;
  group.add(pillarInst);

  // 2. 5 Elevated Sky Train Stations (Platform + Glass Canopy + Lift Access Tower + Beacon)
  for (const st of NEON_SKY_TRAIN_STATIONS) {
    const { pos, yaw } = sampleSkyTrainTrack(st.t);
    const stGroup = new THREE.Group();
    stGroup.position.set(pos.x, pos.y, pos.z);
    stGroup.rotation.y = yaw;

    // Passenger boarding platform beside the track
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 13.5), concreteMat);
    plat.position.set(3.2, -0.1, 0);
    stGroup.add(plat);

    // Glowing yellow-cyan platform safety edge
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 13.4), cyanMat);
    edge.position.set(1.68, 0.18, 0);
    stGroup.add(edge);

    // Curved futuristic glass station canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 12.8), glassMat);
    canopy.position.set(2.4, 3.6, 0);
    stGroup.add(canopy);
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.12, 0.25), magentaMat);
    canopyTrim.position.set(2.4, 3.62, 6.3);
    stGroup.add(canopyTrim);
    const canopyTrim2 = canopyTrim.clone();
    canopyTrim2.position.z = -6.3;
    stGroup.add(canopyTrim2);

    // Vertical glass elevator / stair access tower connecting platform to street level
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, SKY_TRAIN_ELEVATION, 2.8), glassMat);
    tower.position.set(3.9, -SKY_TRAIN_ELEVATION * 0.5, 0);
    stGroup.add(tower);
    const towerFrame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 2.95), cyanMat);
    towerFrame.position.set(3.9, -0.2, 0);
    stGroup.add(towerFrame);

    group.add(stGroup);
  }

  // 3. Ambient Autonomous Commuter Sky Train #2 (keeps city skyline alive even when player isn't riding!)
  const ambientTrain = new THREE.Group();
  ambientTrain.name = 'AmbientSkyTrain';
  const aBodyMat = new THREE.MeshStandardMaterial({ color: 0xe6eef8, roughness: 0.2, metalness: 0.45 });
  for (let c = -1; c <= 1; c++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.1, 4.6), aBodyMat);
    car.position.set(0, 1.3, c * 5.0);
    ambientTrain.add(car);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.85, 4.2), glassMat);
    win.position.set(0, 1.6, c * 5.0);
    ambientTrain.add(win);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.12, 4.5), magentaMat);
    stripe.position.set(0, 0.85, c * 5.0);
    ambientTrain.add(stripe);
  }
  const aNose = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.3), cyanMat);
  aNose.position.set(0, 1.0, 7.4);
  ambientTrain.add(aNose);
  group.add(ambientTrain);

  // 4. 4 Illuminated Flying Taxi Landing Pads (eVTOL Helipads)
  const padRingMat = new THREE.MeshStandardMaterial({
    color: 0x18e8ff,
    emissive: 0x18e8ff,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const padBaseMat = new THREE.MeshStandardMaterial({ color: 0x161c2e, roughness: 0.5, metalness: 0.55 });
  for (const pad of NEON_FLYING_TAXI_PADS) {
    const pGrp = new THREE.Group();
    pGrp.position.set(pad.x, pad.y, pad.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.16, 24), padBaseMat);
    pGrp.add(disc);
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.35, 3.75, 28), padRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    pGrp.add(ring);
    const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 2.2), padRingMat);
    hBar1.position.set(-0.75, 0.09, 0);
    const hBar2 = hBar1.clone();
    hBar2.position.x = 0.75;
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.32), padRingMat);
    hCross.position.set(0, 0.09, 0);
    pGrp.add(hBar1, hBar2, hCross);
    group.add(pGrp);
  }

  let ambientT = 0.48;

  return {
    group,
    update(dt: number, elapsed: number) {
      ambientT = (ambientT + dt * 0.022) % 1;
      const sample = sampleSkyTrainTrack(ambientT);
      ambientTrain.position.copy(sample.pos);
      ambientTrain.rotation.y = sample.yaw;
      padRingMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 3.0) * 0.45;
    },
    dispose() {
      concreteMat.dispose();
      steelMat.dispose();
      cyanMat.dispose();
      magentaMat.dispose();
      glassMat.dispose();
      aBodyMat.dispose();
      padRingMat.dispose();
      padBaseMat.dispose();
      deckGeo.dispose();
      railGeo.dispose();
      pillarGeo.dispose();
    },
  };
}
