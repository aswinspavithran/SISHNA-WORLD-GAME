import * as THREE from 'three';
import { createTextSignTexture, type HarbourMaterialPalette } from './harbourMaterials';

export interface MooredBoatHandle {
  id: string;
  name: string;
  group: THREE.Group;
  baseY: number;
  phase: number;
  /** World-space position where Sishna sits when boarding */
  boardSeatLocal: THREE.Vector3;
  boardSeatRotY: number;
  update(elapsed: number): void;
}

/**
 * Builds a detailed 3D Paradise Island Passenger Transport Boat matching the reference collage:
 * sculpted navy-and-white hull with "PARADISE ISLAND" lettering, teak foredeck, enclosed glass cabin
 * with visible passenger seats, upper steering bridge with helm wheel, chrome railings,
 * white hull fenders, and orange-and-white life rings.
 */
export function createPassengerTransportBoat(
  id: string,
  name: string,
  mats: HarbourMaterialPalette,
  phase = 0
): MooredBoatHandle {
  const group = new THREE.Group();
  group.name = `Boat_${id}`;

  const hullNavy = new THREE.MeshStandardMaterial({
    color: 0x123874,
    roughness: 0.28,
    metalness: 0.14,
  });
  const hullWhite = new THREE.MeshStandardMaterial({
    color: 0xf7f9fc,
    roughness: 0.26,
    metalness: 0.08,
  });
  const hullStripe = new THREE.MeshStandardMaterial({
    color: 0x2688d4,
    roughness: 0.3,
    metalness: 0.12,
  });
  const cabinGlass = new THREE.MeshStandardMaterial({
    color: 0x1c3a54,
    roughness: 0.1,
    metalness: 0.35,
  });

  // 1. Sculpted lower navy hull (main body + tapered bow prow)
  const hullMain = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.1, 8.2), hullNavy);
  hullMain.position.set(0, 0.35, -0.6);
  hullMain.castShadow = true;
  hullMain.receiveShadow = true;
  group.add(hullMain);

  // Tapered bow cone/wedge pointing toward +Z (seaward)
  const bowShape = new THREE.Shape();
  bowShape.moveTo(-1.75, 0);
  bowShape.lineTo(1.75, 0);
  bowShape.quadraticCurveTo(1.45, 2.1, 0, 3.3);
  bowShape.quadraticCurveTo(-1.45, 2.1, -1.75, 0);
  const bowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 1.1, bevelEnabled: false });
  bowGeo.rotateX(Math.PI / 2);
  const bowMesh = new THREE.Mesh(bowGeo, hullNavy);
  bowMesh.position.set(0, 0.9, 3.5);
  bowMesh.castShadow = true;
  bowMesh.receiveShadow = true;
  group.add(bowMesh);

  // White upper sheer / gunwale band
  const sheerMain = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.42, 8.3), hullWhite);
  sheerMain.position.set(0, 1.05, -0.6);
  sheerMain.castShadow = true;
  sheerMain.receiveShadow = true;
  group.add(sheerMain);

  const bowSheerGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 0.42, bevelEnabled: false });
  bowSheerGeo.rotateX(Math.PI / 2);
  const bowSheer = new THREE.Mesh(bowSheerGeo, hullWhite);
  bowSheer.scale.set(1.02, 1, 1.02);
  bowSheer.position.set(0, 1.26, 3.48);
  group.add(bowSheer);

  // Accent stripe along sides
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 7.6), hullStripe);
    stripe.position.set(side * 1.82, 0.78, -0.4);
    group.add(stripe);

    // "PARADISE ISLAND" hull nameplates on both sides
    const signTex = createTextSignTexture('PARADISE ISLAND', 'HARBOUR EXPRESS', {
      bg: '#123874',
      accent: '#f6d67a',
      width: 512,
      height: 128,
    });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.65), signMat);
    plate.position.set(side * 1.77, 0.46, 0.6);
    plate.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(plate);

    // White rubber mooring fenders hanging along hull
    for (let f = -3; f <= 2.4; f += 1.8) {
      const fender = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 6, 10), hullWhite);
      fender.position.set(side * 1.88, 0.62, f);
      group.add(fender);
    }
  }

  // 2. Teak foredeck & aft boarding deck
  const teakDeck = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.12, 8.6), mats.warmTimber);
  teakDeck.position.set(0, 1.25, -0.3);
  teakDeck.receiveShadow = true;
  group.add(teakDeck);

  // 3. Passenger Cabin & Panoramic Windows
  const cabinLower = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.38, 5.4), hullWhite);
  cabinLower.position.set(0, 1.98, -0.4);
  cabinLower.castShadow = true;
  cabinLower.receiveShadow = true;
  group.add(cabinLower);

  // Side tinted window strips
  for (const side of [-1, 1]) {
    for (let wz = -2.2; wz <= 1.4; wz += 1.2) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.92), cabinGlass);
      win.position.set(side * 1.49, 2.15, wz);
      group.add(win);
    }
  }

  // Angled windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 0.12), cabinGlass);
  windshield.position.set(0, 2.22, 2.38);
  windshield.rotation.x = -0.34;
  group.add(windshield);

  // Cabin roof & upper navigation bridge + covered passenger seating deck
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.16, 5.8), hullWhite);
  cabinRoof.position.set(0, 2.74, -0.5);
  cabinRoof.castShadow = true;
  group.add(cabinRoof);

  // Upper deck blue-and-white passenger shade canopy & visible seating
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-2.4, -0.2]) {
      const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), mats.chromeMetal);
      stanchion.position.set(sx, 3.42, sz);
      group.add(stanchion);
    }
    const upperSeat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 2.1), mats.navyFabric);
    upperSeat.position.set(sx * 0.72, 3.0, -1.3);
    group.add(upperSeat);
  }
  const upperCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 2.8), hullWhite);
  upperCanopy.position.set(0, 4.06, -1.3);
  upperCanopy.castShadow = true;
  group.add(upperCanopy);

  // Upper helm console + steering wheel + radar dome + dual VHF antennas
  const helmBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.6), mats.darkTeak);
  helmBox.position.set(0, 3.12, 1.25);
  group.add(helmBox);

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 18), mats.brassMetal);
  wheel.position.set(0, 3.25, 0.92);
  wheel.rotation.x = 0.45;
  group.add(wheel);

  const archBar = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 8, 20, Math.PI), hullWhite);
  archBar.position.set(0, 2.8, -0.8);
  group.add(archBar);

  const radarDome = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 14), hullWhite);
  radarDome.position.set(0, 4.22, -0.8);
  group.add(radarDome);

  const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mats.warmLampGlow);
  navLight.position.set(0, 4.46, -0.8);
  group.add(navLight);

  for (const ax of [-0.92, 0.92]) {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 1.65, 6), mats.chromeMetal);
    antenna.position.set(ax, 4.7, -1.0);
    antenna.rotation.x = -0.18;
    group.add(antenna);
  }

  // Port (red) and Starboard (green) navigation lights on cabin brow
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff2222, emissiveIntensity: 1.6 })
  );
  portLight.position.set(-1.52, 2.66, 1.9);
  group.add(portLight);

  const stbdLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x2ef07a, emissive: 0x1ee066, emissiveIntensity: 1.6 })
  );
  stbdLight.position.set(1.52, 2.66, 1.9);
  group.add(stbdLight);

  // Foredeck iron anchor & coiled hemp mooring rope
  const bowCoil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 8, 16), mats.ropeMat);
  bowCoil.rotation.x = Math.PI / 2;
  bowCoil.position.set(-0.55, 1.36, 4.15);
  group.add(bowCoil);

  const anchorShank = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), mats.darkIron);
  anchorShank.position.set(0.45, 1.35, 4.35);
  group.add(anchorShank);
  const anchorFluke = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 12, Math.PI), mats.darkIron);
  anchorFluke.rotation.x = Math.PI / 2;
  anchorFluke.position.set(0.45, 1.35, 4.55);
  group.add(anchorFluke);

  // 4. Aft Open Boarding Deck & Passenger Bench Seating (where Sishna sits on board!)
  for (const side of [-1, 1]) {
    const benchBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 1.7), mats.warmTimber);
    benchBase.position.set(side * 1.24, 1.48, -3.7);
    group.add(benchBase);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 1.66), mats.creamFabric);
    cushion.position.set(side * 1.24, 1.72, -3.7);
    group.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 1.66), mats.creamFabric);
    backrest.position.set(side * 1.48, 2.0, -3.7);
    group.add(backrest);

    // Chrome safety handrail around bow & aft deck
    const railPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), mats.chromeMetal);
    railPost1.position.set(side * 1.52, 1.64, 3.2);
    group.add(railPost1);

    const railPost2 = railPost1.clone();
    railPost2.position.set(side * 1.52, 1.64, -4.4);
    group.add(railPost2);

    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), mats.chromeMetal);
    topRail.rotation.x = Math.PI / 2;
    topRail.position.set(side * 1.52, 1.98, 3.9);
    group.add(topRail);

    // Orange-and-white striped life rings mounted on aft cabin sides
    const lifeRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 10, 20), mats.lifeRingOrange);
    lifeRing.rotation.y = Math.PI / 2;
    lifeRing.position.set(side * 1.53, 2.02, -2.55);
    group.add(lifeRing);
    for (let b = 0; b < 4; b++) {
      const ba = (b * Math.PI) / 2;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.1), mats.lifeRingWhite);
      band.position.set(side * 1.53, 2.02 + Math.sin(ba) * 0.28, -2.55 + Math.cos(ba) * 0.28);
      group.add(band);
    }
  }

  // Twin outboard / stern engine cowlings at the transom
  for (const sx of [-0.62, 0.62]) {
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.76, 0.52), mats.navyFabric);
    engine.position.set(sx, 0.95, -4.85);
    group.add(engine);
  }

  const baseY = 0.0;
  return {
    id,
    name,
    group,
    baseY,
    phase,
    boardSeatLocal: new THREE.Vector3(-1.14, 1.36, -3.65),
    boardSeatRotY: Math.PI / 2,
    update(elapsed: number) {
      group.position.y = baseY + Math.sin(elapsed * 1.35 + phase) * 0.09;
      group.rotation.z = Math.sin(elapsed * 1.05 + phase) * 0.026;
      group.rotation.x = Math.cos(elapsed * 0.9 + phase * 1.3) * 0.015;
    },
  };
}

/**
 * Builds a smaller white-and-blue Harbour Utility / Runabout Boat moored at the side pier.
 */
export function createSmallHarbourBoat(
  id: string,
  name: string,
  mats: HarbourMaterialPalette,
  phase = 1.4
): MooredBoatHandle {
  const group = new THREE.Group();
  group.name = `SmallBoat_${id}`;

  const hullNavy = new THREE.MeshStandardMaterial({ color: 0x16468a, roughness: 0.3, metalness: 0.12 });
  const hullWhite = new THREE.MeshStandardMaterial({ color: 0xf6f8fb, roughness: 0.28, metalness: 0.06 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.76, 5.2), hullNavy);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  group.add(body);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.9, 4), hullNavy);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.38, 1.0, 0.52);
  bow.position.set(0, 0.28, 3.3);
  group.add(bow);

  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 5.3), hullWhite);
  rim.position.set(0, 0.68, 0);
  group.add(rim);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 4.9), mats.warmTimber);
  deck.position.set(0, 0.74, 0);
  group.add(deck);

  // Small covered utility cabin + windscreen + helm console + mast
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, 1.35), hullWhite);
  consoleBox.position.set(0, 1.18, 0.75);
  consoleBox.castShadow = true;
  group.add(consoleBox);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.48, 0.08), mats.glassMat);
  screen.position.set(0, 1.66, 1.4);
  screen.rotation.x = -0.32;
  group.add(screen);

  const cabinTop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 1.6), hullWhite);
  cabinTop.position.set(0, 1.96, 0.68);
  group.add(cabinTop);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 6), mats.chromeMetal);
  mast.position.set(0, 2.4, 0.5);
  group.add(mast);

  const mastLamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.warmLampGlow);
  mastLamp.position.set(0, 2.86, 0.5);
  group.add(mastLamp);

  // Coiled bow rope, side fenders & orange life ring
  const bowRope = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 14), mats.ropeMat);
  bowRope.rotation.x = Math.PI / 2;
  bowRope.position.set(0, 0.82, 2.15);
  group.add(bowRope);

  for (const side of [-1, 1]) {
    for (const fz of [-1.2, 1.0]) {
      const fender = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 8), hullWhite);
      fender.position.set(side * 1.18, 0.52, fz);
      group.add(fender);
    }
  }
  const sideRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), mats.lifeRingOrange);
  sideRing.rotation.y = Math.PI / 2;
  sideRing.position.set(0.66, 1.32, 0.55);
  group.add(sideRing);

  // Cushion bench
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.36, 0.58), mats.creamFabric);
  seat.position.set(0, 1.04, -1.4);
  group.add(seat);

  const baseY = 0.0;
  return {
    id,
    name,
    group,
    baseY,
    phase,
    boardSeatLocal: new THREE.Vector3(0, 0.80, -1.36),
    boardSeatRotY: 0,
    update(elapsed: number) {
      group.position.y = baseY + Math.sin(elapsed * 1.65 + phase) * 0.08;
      group.rotation.z = Math.sin(elapsed * 1.25 + phase) * 0.035;
      group.rotation.x = Math.cos(elapsed * 1.1 + phase) * 0.02;
    },
  };
}
