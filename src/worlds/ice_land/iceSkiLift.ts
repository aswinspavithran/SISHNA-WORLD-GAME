import * as THREE from 'three';

export interface SkiLiftTerminalDef {
  id: 'lower' | 'upper';
  name: string;
  t: number;
  x: number;
  y: number;
  z: number;
  exitX: number;
  exitZ: number;
}

export const ICE_SKI_LIFT_TERMINALS: SkiLiftTerminalDef[] = [
  {
    id: 'lower',
    name: 'Lower Drive Terminal (Valley)',
    t: 0.0,
    x: -34,
    y: 4.5,
    z: 30,
    exitX: -38,
    exitZ: 32,
  },
  {
    id: 'upper',
    name: 'Upper Return Terminal (Summit)',
    t: 1.0,
    x: -22,
    y: 22.0,
    z: -38,
    exitX: -28,
    exitZ: -38,
  },
];

const skiLiftStart = new THREE.Vector3(ICE_SKI_LIFT_TERMINALS[0].x, ICE_SKI_LIFT_TERMINALS[0].y + 3.4, ICE_SKI_LIFT_TERMINALS[0].z);
const skiLiftEnd = new THREE.Vector3(ICE_SKI_LIFT_TERMINALS[1].x, ICE_SKI_LIFT_TERMINALS[1].y + 3.4, ICE_SKI_LIFT_TERMINALS[1].z);

export function sampleSkiLiftCable(tRaw: number): { pos: THREE.Vector3; yaw: number } {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);
  const pos = new THREE.Vector3().lerpVectors(skiLiftStart, skiLiftEnd, t);
  // Subtle natural catenary arch & mountain clearance
  pos.y += Math.sin(t * Math.PI) * 3.8;
  // Cabin floor hangs 3.2m below cable grip
  pos.y -= 3.2;
  const dx = skiLiftEnd.x - skiLiftStart.x;
  const dz = skiLiftEnd.z - skiLiftStart.z;
  const yaw = Math.atan2(dx, dz);
  return { pos, yaw };
}

export interface IceSkiLiftInfraHandle {
  group: THREE.Group;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

export function buildIceSkiLiftInfrastructure(): IceSkiLiftInfraHandle {
  const group = new THREE.Group();
  group.name = 'IceLandSkiLiftInfrastructure';

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x4f5d70, roughness: 0.36, metalness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xedf3fa, roughness: 0.25, metalness: 0.25 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1a5fa8, roughness: 0.32, metalness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ad8ff,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
  });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.5, metalness: 0.85 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x74e8ff,
    emissive: 0x42c8ff,
    emissiveIntensity: 1.5,
  });

  const dx = skiLiftEnd.x - skiLiftStart.x;
  const dz = skiLiftEnd.z - skiLiftStart.z;
  const liftYaw = Math.atan2(dx, dz);
  const rightX = Math.cos(liftYaw);
  const rightZ = -Math.sin(liftYaw);

  // 1. Lower & Upper Station Terminals (Drive Station + Return Station with boarding decks)
  for (const term of ICE_SKI_LIFT_TERMINALS) {
    const tGrp = new THREE.Group();
    tGrp.position.set(term.x, term.y, term.z);
    tGrp.rotation.y = liftYaw;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.6, 9.4), steelMat);
    deck.position.y = -0.3;
    tGrp.add(deck);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 8.8), roofMat);
    canopy.position.y = 4.6;
    tGrp.add(canopy);

    const glassWallL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 8.2), glassMat);
    glassWallL.position.set(-3.8, 2.8, 0);
    const glassWallR = glassWallL.clone();
    glassWallR.position.x = 3.8;
    tGrp.add(glassWallL, glassWallR);

    for (const sx of [-3.6, 3.6]) {
      for (const sz of [-3.8, 3.8]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 10), steelMat);
        col.position.set(sx, 2.2, sz);
        tGrp.add(col);
      }
    }

    const bullwheel = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 10, 24), blueMat);
    bullwheel.rotation.x = Math.PI / 2;
    bullwheel.position.set(0, 3.4, 0);
    tGrp.add(bullwheel);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.22), glowMat);
    beacon.position.set(0, 4.45, 4.35);
    tGrp.add(beacon);

    group.add(tGrp);
  }

  // 2. 5 Steel Support Towers along the mountain slope
  const towerTs = [0.16, 0.34, 0.52, 0.70, 0.86];
  for (const t of towerTs) {
    const cablePt = sampleSkiLiftCable(t);
    const cableY = cablePt.pos.y + 3.2;
    const towerH = Math.max(8.0, cableY + 1.2);
    const tower = new THREE.Group();
    tower.position.set(cablePt.pos.x, cableY - towerH, cablePt.pos.z);
    tower.rotation.y = liftYaw;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, towerH, 10), steelMat);
    mast.position.y = towerH * 0.5;
    tower.add(mast);

    const crossArm = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 0.42), steelMat);
    crossArm.position.y = towerH - 0.3;
    tower.add(crossArm);

    for (const sx of [-2.2, 2.2]) {
      const sheaveBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 1.85), blueMat);
      sheaveBar.position.set(sx, towerH - 0.12, 0);
      tower.add(sheaveBar);
    }

    group.add(tower);
  }

  // 3. Twin Haul & Return Steel Cables
  for (const side of [-2.0, 2.0]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const s = sampleSkiLiftCable(i / 24);
      pts.push(new THREE.Vector3(s.pos.x + rightX * side, s.pos.y + 3.2, s.pos.z + rightZ * side));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.055, 6, false);
    group.add(new THREE.Mesh(tubeGeo, cableMat));
  }

  // 4. Ambient Moving Gondola Cabins on the Return Side (keeps mountain lift visibly alive!)
  const ambientCabins: Array<{ mesh: THREE.Group; phase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const cab = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 8), steelMat);
    stem.position.y = 2.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.85, 1.85), glassMat);
    body.position.y = 1.1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.55, 1.92), blueMat);
    base.position.y = 0.32;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.16, 1.88), roofMat);
    roof.position.y = 2.08;
    cab.add(stem, body, base, roof);
    group.add(cab);
    ambientCabins.push({ mesh: cab, phase: i * 0.25 });
  }

  return {
    group,
    update(dt: number, _elapsed: number) {
      for (const c of ambientCabins) {
        c.phase = (c.phase + dt * 0.045) % 1;
        const s = sampleSkiLiftCable(1 - c.phase);
        c.mesh.position.set(s.pos.x + rightX * 2.0, s.pos.y, s.pos.z + rightZ * 2.0);
        c.mesh.rotation.y = s.yaw;
      }
    },
    dispose() {
      steelMat.dispose();
      roofMat.dispose();
      blueMat.dispose();
      glassMat.dispose();
      cableMat.dispose();
      glowMat.dispose();
    },
  };
}
