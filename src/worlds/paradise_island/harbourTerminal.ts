import * as THREE from 'three';
import {
  createTextSignTexture,
  tagHarbourInteractable,
  tagHarbourWalkable,
  type HarbourMaterialPalette,
} from './harbourMaterials';
import type {
  HarbourBoxCollider,
  HarbourDoorController,
  HarbourInteractable,
} from './harbourTypes';

export interface HarbourTerminalResult {
  group: THREE.Group;
  colliders: HarbourBoxCollider[];
  interactables: HarbourInteractable[];
  doors: HarbourDoorController[];
  ceilingFans: THREE.Object3D[];
}

export const TERMINAL_FLOOR_Y = 1.45;
export const TERMINAL_Z_OFFSET = 5.8;

/**
 * Builds the complete Main Harbour Terminal Building, Accessible Interior,
 * and Flanking Left & Right Service Pavilions matching the Paradise Island references.
 */
export function buildHarbourTerminal(mats: HarbourMaterialPalette): HarbourTerminalResult {
  const group = new THREE.Group();
  group.name = 'HarbourMainTerminal';
  group.position.z = TERMINAL_Z_OFFSET;

  const colliders: HarbourBoxCollider[] = [];
  const interactables: HarbourInteractable[] = [];
  const doors: HarbourDoorController[] = [];
  const ceilingFans: THREE.Object3D[] = [];

  const Y = TERMINAL_FLOOR_Y;

  const addCollider = (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    enabled = true
  ): HarbourBoxCollider => {
    const c: HarbourBoxCollider = { id, minX, maxX, minZ, maxZ, enabled };
    colliders.push(c);
    return c;
  };

  // =========================================================================
  // 1. RAISED STONE FOUNDATION, STEPS & POLISHED TILED FLOOR
  // =========================================================================
  // Main terminal plinth (X: -14.8 .. +14.8, Z: -17.4 .. -7.2)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(29.8, 0.72, 10.4), mats.stonePillar);
  foundation.position.set(0, Y - 0.36, -12.3);
  foundation.receiveShadow = true;
  group.add(foundation);

  // Polished cream travertine interior floor
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(29.2, 9.8), mats.interiorTile);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, Y + 0.01, -12.3);
  floorMesh.receiveShadow = true;
  tagHarbourWalkable(floorMesh);
  group.add(floorMesh);

  // Front entrance broad steps (from plaza Y=1.15 up to terminal Y=1.45)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 1.15), mats.plazaStone);
  step1.position.set(0, 1.23, -6.75);
  step1.receiveShadow = true;
  tagHarbourWalkable(step1);
  group.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 0.65), mats.plazaStone);
  step2.position.set(0, 1.37, -7.15);
  step2.receiveShadow = true;
  tagHarbourWalkable(step2);
  group.add(step2);

  // Rear North steps leading out toward the Arched Bridge & Palm Tree Resort path
  const rearStep = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 0.9), mats.plazaStone);
  rearStep.position.set(0, 1.28, -17.65);
  rearStep.receiveShadow = true;
  tagHarbourWalkable(rearStep);
  group.add(rearStep);

  // =========================================================================
  // 2. STRUCTURAL STONE-AND-TIMBER WALLS & PILLARS (WITH WALKABLE OPENINGS)
  // =========================================================================
  const wallH = 4.2;
  const wallY = Y + wallH / 2;

  const addWall = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material = mats.stonePillar,
    h = wallH
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, Y + h / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    addCollider(id, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2);
  };

  // Back wall (North, Z = -17.2) with central rear archway opening (X: -2.4 .. +2.4)
  addWall('term_back_west', -8.6, -17.2, 12.4, 0.45, mats.stonePillar);
  addWall('term_back_east', 8.6, -17.2, 12.4, 0.45, mats.stonePillar);
  // Header beam over rear archway
  const rearArchHeader = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.1, 0.5), mats.darkTeak);
  rearArchHeader.position.set(0, Y + 3.65, -17.2);
  group.add(rearArchHeader);

  // Side exterior walls (West X = -14.6, East X = +14.6) with panoramic window mullions
  addWall('term_west_wall', -14.6, -12.3, 0.45, 9.8, mats.stonePillar);
  addWall('term_east_wall', 14.6, -12.3, 0.45, 9.8, mats.stonePillar);

  // Front facade (South, Z = -7.4): Wide central doorway opening (X: -2.6 .. +2.6)
  // Left & Right front low stone wainscot + panoramic glass windows + timber frames
  for (const side of [-1, 1]) {
    // Inner flank section (X: 2.6 .. 7.4)
    addWall(`term_front_in_${side}`, side * 5.0, -7.4, 4.8, 0.42, mats.stonePillar, 1.1);
    const glassIn = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 0.08), mats.glassMat);
    glassIn.position.set(side * 5.0, Y + 2.35, -7.4);
    group.add(glassIn);
    const lintelIn = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.55, 0.46), mats.darkTeak);
    lintelIn.position.set(side * 5.0, Y + 3.9, -7.4);
    group.add(lintelIn);

    // Outer wing front wall (X: 7.4 .. 14.6)
    addWall(`term_front_out_${side}`, side * 11.0, -7.4, 7.2, 0.42, mats.stonePillar, 1.1);
    const glassOut = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.5, 0.08), mats.glassMat);
    glassOut.position.set(side * 11.0, Y + 2.35, -7.4);
    group.add(glassOut);
    const lintelOut = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 0.46), mats.darkTeak);
    lintelOut.position.set(side * 11.0, Y + 3.9, -7.4);
    group.add(lintelOut);
  }

  // Front Entrance Header Beam & Timber Columns
  const entranceHeader = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.65, 0.55), mats.darkTeak);
  entranceHeader.position.set(0, Y + 3.9, -7.4);
  group.add(entranceHeader);

  const colPositions = [-14.4, -7.4, -2.7, 2.7, 7.4, 14.4];
  for (const cx of colPositions) {
    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.68), mats.stonePillar);
    stoneBase.position.set(cx, Y + 0.68, -7.35);
    stoneBase.castShadow = true;
    group.add(stoneBase);

    const timberCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.0, 0.42), mats.darkTeak);
    timberCol.position.set(cx, Y + 2.75, -7.35);
    timberCol.castShadow = true;
    group.add(timberCol);

    // Warm wall sconce lantern on entrance columns
    if (Math.abs(cx) === 2.7 || Math.abs(cx) === 7.4) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.24), mats.warmLampGlow);
      lamp.position.set(cx, Y + 2.45, -7.02);
      group.add(lamp);
    }
  }

  // Interior Partition Walls:
  // West Wing (Passenger Waiting Lounge) has a wide open walkthrough archway at X = -7.4 (Z: -13.6 .. -10.2 open)
  addWall('term_part_w_s', -7.4, -8.8, 0.36, 2.8, mats.warmTimber);
  addWall('term_part_w_n', -7.4, -15.4, 0.36, 3.4, mats.warmTimber);

  // East Wing (Harbour Office & Service Rooms) at X = +7.4 with an openable timber office door (Z: -11.4 .. -9.8)
  addWall('term_part_e_s', 7.4, -8.6, 0.36, 2.4, mats.warmTimber);
  addWall('term_part_e_n', 7.4, -14.3, 0.36, 5.8, mats.warmTimber);

  // =========================================================================
  // 3. OPENABLE DOORS (MAIN ENTRANCE DOUBLE DOORS + HARBOUR OFFICE DOOR)
  // =========================================================================
  // A) Main Terminal Double Glass-and-Timber Doors (start OPEN for welcoming flow; toggleable!)
  const mainDoorL = new THREE.Group();
  mainDoorL.position.set(-2.45, Y, -7.4);
  const leafL = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.3, 0.12), mats.darkTeak);
  leafL.position.set(1.18, 1.65, 0);
  mainDoorL.add(leafL);
  const paneL = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.15), mats.glassMat);
  paneL.position.set(1.18, 1.85, 0);
  mainDoorL.add(paneL);
  const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), mats.brassMetal);
  handleL.position.set(2.15, 1.45, 0.1);
  mainDoorL.add(handleL);
  group.add(mainDoorL);

  const mainDoorR = new THREE.Group();
  mainDoorR.position.set(2.45, Y, -7.4);
  const leafR = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.3, 0.12), mats.darkTeak);
  leafR.position.set(-1.18, 1.65, 0);
  mainDoorR.add(leafR);
  const paneR = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.15), mats.glassMat);
  paneR.position.set(-1.18, 1.85, 0);
  mainDoorR.add(paneR);
  const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), mats.brassMetal);
  handleR.position.set(-2.15, 1.45, 0.1);
  mainDoorR.add(handleR);
  group.add(mainDoorR);

  tagHarbourInteractable(mainDoorL, 'door_main_entrance');
  tagHarbourInteractable(mainDoorR, 'door_main_entrance');

  const mainDoorCol = addCollider('door_main_entrance', -2.5, 2.5, -7.65, -7.15, false);
  const mainDoorCtrl: HarbourDoorController = {
    id: 'door_main_entrance',
    pivotLeft: mainDoorL,
    pivotRight: mainDoorR,
    isOpen: true,
    openProgress: 1,
    collider: mainDoorCol,
    maxAngle: Math.PI * 0.46,
  };
  mainDoorL.rotation.y = -mainDoorCtrl.maxAngle;
  mainDoorR.rotation.y = mainDoorCtrl.maxAngle;
  doors.push(mainDoorCtrl);

  interactables.push({
    id: 'door_main_entrance',
    kind: 'door',
    label: 'Terminal Entrance Doors',
    actionVerb: 'Close Doors',
    position: new THREE.Vector3(0, Y, -6.2),
    radius: 2.6,
    isOpen: true,
    onToggle(open) {
      mainDoorCtrl.isOpen = open;
      mainDoorCol.enabled = !open;
    },
  });

  // B) Harbour Office Timber Door (at X = 7.4, Z = -10.6; starts CLOSED, player can open & walk in!)
  const officeDoorPivot = new THREE.Group();
  officeDoorPivot.position.set(7.4, Y, -9.85);
  const officeLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 1.5), mats.darkTeak);
  officeLeaf.position.set(0, 1.4, -0.75);
  officeDoorPivot.add(officeLeaf);
  const officeSignTex = createTextSignTexture('HARBOUR', 'OFFICE', {
    bg: '#3a2414',
    accent: '#f0c868',
    width: 256,
    height: 128,
  });
  const officePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.3),
    new THREE.MeshStandardMaterial({ map: officeSignTex, roughness: 0.5 })
  );
  officePlate.position.set(-0.08, 1.95, -0.75);
  officePlate.rotation.y = -Math.PI / 2;
  officeDoorPivot.add(officePlate);
  tagHarbourInteractable(officeDoorPivot, 'door_harbour_office');
  group.add(officeDoorPivot);

  const officeDoorCol = addCollider('door_harbour_office', 7.15, 7.65, -11.4, -9.8, true);
  const officeDoorCtrl: HarbourDoorController = {
    id: 'door_harbour_office',
    pivotLeft: officeDoorPivot,
    isOpen: false,
    openProgress: 0,
    collider: officeDoorCol,
    maxAngle: Math.PI * 0.48,
  };
  doors.push(officeDoorCtrl);

  interactables.push({
    id: 'door_harbour_office',
    kind: 'door',
    label: 'Harbour Office Door',
    actionVerb: 'Open Office Door',
    position: new THREE.Vector3(6.6, Y, -10.6),
    radius: 2.2,
    isOpen: false,
    onToggle(open) {
      officeDoorCtrl.isOpen = open;
      officeDoorCol.enabled = !open;
    },
  });

  // =========================================================================
  // 4. ICONIC MULTI-TIERED THATCHED GABLE ROOF & EXPOSED TIMBER TRUSSES
  // =========================================================================
  const roofSlopeL = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.48, 12.6), mats.thatchRoof);
  roofSlopeL.position.set(-4.35, Y + 5.75, -12.3);
  roofSlopeL.rotation.z = 0.39;
  roofSlopeL.castShadow = true;
  roofSlopeL.receiveShadow = true;
  group.add(roofSlopeL);

  const roofSlopeR = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.48, 12.6), mats.thatchRoof);
  roofSlopeR.position.set(4.35, Y + 5.75, -12.3);
  roofSlopeR.rotation.z = -0.39;
  roofSlopeR.castShadow = true;
  roofSlopeR.receiveShadow = true;
  group.add(roofSlopeR);

  // Carved front fascia eaves & ridge cap beam
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 13.0), mats.darkTeak);
  ridgeBeam.position.set(0, Y + 7.62, -12.3);
  group.add(ridgeBeam);

  // Decorative exposed timber gable truss & rafters on the front portico (matching front elevation ref!)
  const trussBase = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.36, 0.38), mats.darkTeak);
  trussBase.position.set(0, Y + 4.25, -6.4);
  group.add(trussBase);

  const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.15, 0.34), mats.darkTeak);
  kingPost.position.set(0, Y + 5.8, -6.4);
  group.add(kingPost);

  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.35, 0.24), mats.warmTimber);
    strut.position.set(s * 1.65, Y + 5.2, -6.4);
    strut.rotation.z = s * 0.72;
    group.add(strut);

    const outerStrut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.85, 0.22), mats.warmTimber);
    outerStrut.position.set(s * 4.2, Y + 4.95, -6.4);
    outerStrut.rotation.z = s * 0.85;
    group.add(outerStrut);

    // Rope-bound beam capital collars on primary portico columns
    for (const rcx of [2.7, 7.4]) {
      const ropeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.055, 8, 16), mats.ropeMat);
      ropeCollar.rotation.x = Math.PI / 2;
      ropeCollar.position.set(s * rcx, Y + 3.68, -7.35);
      group.add(ropeCollar);
    }

    // Blue "PARADISE ISLAND" palm-tree banner flags directly flanking the main entrance
    const bPole = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.06), mats.brassMetal);
    bPole.position.set(s * 3.12, Y + 3.45, -6.92);
    group.add(bPole);
    const bFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.5), mats.bannerBlueMat);
    bFlag.position.set(s * 3.18, Y + 2.66, -6.92);
    group.add(bFlag);
  }

  // Exposed overhanging timber rafters along front eaves
  for (let rx = -13.5; rx <= 13.5; rx += 1.8) {
    const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 1.1), mats.darkTeak);
    rafter.position.set(rx, Y + 4.12, -6.35);
    group.add(rafter);
  }

  // Carved exterior "PARADISE ISLAND" gold-on-dark-teak fascia banner with brass frame studs
  const porticoSignTex = createTextSignTexture('PARADISE ISLAND', 'ISLAND ARRIVAL HARBOUR', {
    bg: '#2a180c',
    accent: '#f7d372',
    width: 640,
    height: 140,
  });
  const porticoSignFrame = new THREE.Mesh(new THREE.BoxGeometry(5.85, 1.12, 0.16), mats.darkTeak);
  porticoSignFrame.position.set(0, Y + 4.05, -6.26);
  group.add(porticoSignFrame);

  const porticoSign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.96, 0.14),
    new THREE.MeshStandardMaterial({ map: porticoSignTex, roughness: 0.38, metalness: 0.12 })
  );
  porticoSign.position.set(0, Y + 4.05, -6.2);
  group.add(porticoSign);

  for (const sx of [-2.76, 2.76]) {
    for (const sy of [-0.44, 0.44]) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), mats.brassMetal);
      stud.position.set(sx, Y + 4.05 + sy, -6.12);
      group.add(stud);
    }
  }

  // Wing multi-gabled thatched roofs (West & East wings with side gable peaks!)
  for (const side of [-1, 1]) {
    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.46, 11.6), mats.thatchRoof);
    wingRoof.position.set(side * 11.6, Y + 4.7, -12.3);
    wingRoof.rotation.z = side * -0.18;
    wingRoof.castShadow = true;
    wingRoof.receiveShadow = true;
    group.add(wingRoof);

    // Secondary side-wing gable peak for authentic multi-gabled resort silhouette
    const wingPeak = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.85, 4), mats.thatchRoof);
    wingPeak.rotation.y = Math.PI / 4;
    wingPeak.scale.set(1.18, 1.0, 1.1);
    wingPeak.position.set(side * 11.4, Y + 5.7, -12.1);
    wingPeak.castShadow = true;
    group.add(wingPeak);

    const wingFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.45, 8), mats.darkTeak);
    wingFinial.position.set(side * 11.4, Y + 6.72, -12.1);
    group.add(wingFinial);
  }

  // =========================================================================
  // 5. CENTRAL RECEPTION & TICKET COUNTER HALL ("PARADISE ISLAND")
  // =========================================================================
  const counterX = 0;
  const counterZ = -14.2;

  // Natural coral-stone masonry accent backdrop behind reception (replaces flat green view!)
  const stoneBackdrop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.6, 0.28), mats.stonePillar);
  stoneBackdrop.position.set(0, Y + 1.8, -16.82);
  stoneBackdrop.receiveShadow = true;
  group.add(stoneBackdrop);

  // Teak curved/wide reception desk
  const receptionGroup = new THREE.Group();
  const deskBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.08, 1.05), mats.warmTimber);
  deskBody.position.set(counterX, Y + 0.54, counterZ);
  deskBody.castShadow = true;
  deskBody.receiveShadow = true;
  receptionGroup.add(deskBody);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.12, 1.28), mats.darkTeak);
  deskTop.position.set(counterX, Y + 1.12, counterZ);
  receptionGroup.add(deskTop);

  // Brass stanchion posts flanking the reception queue
  for (const sx of [-2.4, 2.4]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.9, 10), mats.brassMetal);
    st.position.set(sx, Y + 0.45, counterZ + 1.1);
    receptionGroup.add(st);
  }
  tagHarbourInteractable(receptionGroup, 'ticket_counter');
  group.add(receptionGroup);
  addCollider('term_ticket_counter', counterX - 2.95, counterX + 2.95, counterZ - 0.65, counterZ + 0.65);

  // Brass compass rose emblem behind ticket counter (iconic detail from collage!)
  const backCompassRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 10, 28), mats.brassMetal);
  backCompassRing.position.set(0, Y + 2.65, -16.64);
  group.add(backCompassRing);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.1, 0.06), mats.brassMetal);
    spoke.position.set(0, Y + 2.65, -16.64);
    spoke.rotation.z = (i * Math.PI) / 4;
    group.add(spoke);
  }

  // "PARADISE ISLAND · ISLAND ARRIVALS" reception sign above counter
  const receptionSignTex = createTextSignTexture('PARADISE ISLAND', 'RECEPTION & TICKET COUNTER', {
    bg: '#2c1e12',
    accent: '#f5ce6e',
    width: 640,
    height: 160,
  });
  const receptionSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.05),
    new THREE.MeshStandardMaterial({ map: receptionSignTex, roughness: 0.4 })
  );
  receptionSign.position.set(0, Y + 3.55, -14.0);
  tagHarbourInteractable(receptionSign, 'ticket_counter');
  group.add(receptionSign);

  // Dual digital boat departure monitors flanking the reception backdrop
  const monTex = createTextSignTexture('BOAT DEPARTURES', 'CRYSTAL BAY · SUNSET PIER · ON TIME', {
    bg: '#0c2748',
    accent: '#46f0e4',
    width: 512,
    height: 256,
  });
  const monMat = new THREE.MeshStandardMaterial({
    map: monTex,
    emissive: 0x164470,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  for (const sx of [-3.6, 3.6]) {
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.96, 0.08), monMat);
    monitor.position.set(sx, Y + 2.65, -16.76);
    tagHarbourInteractable(monitor, 'ticket_counter');
    group.add(monitor);
  }

  // Interactive Ticket Counter point
  interactables.push({
    id: 'ticket_counter',
    kind: 'ticket_counter',
    label: 'Paradise Island Ticket Counter',
    actionVerb: 'Visit Ticket Counter',
    position: new THREE.Vector3(0, Y, -12.6),
    radius: 2.5,
  });

  // =========================================================================
  // 6. WEST WING — PASSENGER WAITING LOUNGE (SOFAS, TABLES, RUGS, FANS)
  // =========================================================================
  const rug = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.03, 5.6), mats.ropeMat);
  rug.position.set(-11.0, Y + 0.02, -12.2);
  rug.receiveShadow = true;
  tagHarbourWalkable(rug);
  group.add(rug);

  // Framed tropical island paintings on the lounge back wall
  const artTex = createTextSignTexture('PARADISE BAY', 'TROPICAL RESORT GALLERY', {
    bg: '#165b7a',
    accent: '#ffd87a',
    width: 384,
    height: 256,
  });
  for (const ax of [-12.6, -9.4]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 0.08), mats.darkTeak);
    frame.position.set(ax, Y + 2.4, -16.92);
    group.add(frame);
    const canvasMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.96),
      new THREE.MeshStandardMaterial({ map: artTex, roughness: 0.5 })
    );
    canvasMesh.position.set(ax, Y + 2.4, -16.87);
    group.add(canvasMesh);
  }

  // Helper to build a cozy tropical wooden lounge sofa & register tap-to-sit interaction
  const addLoungeSofa = (
    id: string,
    label: string,
    x: number,
    z: number,
    rotY: number
  ) => {
    const sg = new THREE.Group();
    sg.position.set(x, Y, z);
    sg.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.82), mats.warmTimber);
    frame.position.set(0, 0.18, 0);
    frame.castShadow = true;
    sg.add(frame);

    const seatCush = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 0.68), mats.creamFabric);
    seatCush.position.set(0, 0.40, 0.04);
    sg.add(seatCush);

    const backCush = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.56, 0.18), mats.creamFabric);
    backCush.position.set(0, 0.72, -0.32);
    sg.add(backCush);

    // Decorative navy accent pillows
    for (const px of [-0.68, 0.68]) {
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.14), mats.navyFabric);
      pillow.position.set(px, 0.64, -0.18);
      pillow.rotation.z = px < 0 ? 0.14 : -0.14;
      sg.add(pillow);
    }

    for (const ax of [-1.0, 1.0]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.82), mats.darkTeak);
      arm.position.set(ax, 0.38, 0);
      sg.add(arm);
    }

    tagHarbourInteractable(sg, id);
    group.add(sg);

    const isZAligned = Math.abs(Math.sin(rotY)) > 0.5;
    const hw = isZAligned ? 0.52 : 1.1;
    const hd = isZAligned ? 1.1 : 0.52;
    addCollider(`col_${id}`, x - hw, x + hw, z - hd, z + hd);

    // Calibrated for SishnaAvatar 'sit_chair' mode: cushion top at Y + 0.48m -> root at Y + 0.06m so thighs rest flush & back clears backrest
    const fwd = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    const seatWorld = new THREE.Vector3(x, Y + 0.06, z).addScaledVector(fwd, 0.08);
    const exitWorld = new THREE.Vector3(x, Y, z).addScaledVector(fwd, 1.12);

    interactables.push({
      id,
      kind: 'sit',
      label,
      actionVerb: 'Sit on Lounge Sofa',
      position: exitWorld.clone(),
      radius: 1.9,
      seatPosition: seatWorld,
      seatRotationY: rotY,
      exitPosition: exitWorld,
    });
  };

  addLoungeSofa('lounge_sofa_west', 'Waiting Lounge Sofa', -12.8, -12.2, Math.PI / 2);
  addLoungeSofa('lounge_sofa_north', 'Harbour View Sofa', -10.8, -15.3, 0);
  addLoungeSofa('lounge_sofa_south', 'Sea Breeze Sofa', -10.8, -9.2, Math.PI);

  // Teak coffee table in centre of lounge
  const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.44, 0.95), mats.darkTeak);
  coffeeTable.position.set(-10.8, Y + 0.22, -12.2);
  coffeeTable.castShadow = true;
  group.add(coffeeTable);
  addCollider('lounge_coffee_table', -11.55, -10.05, -12.68, -11.72);

  // =========================================================================
  // 7. EAST WING — HARBOUR OFFICE, SERVICE DESK & RESTROOMS
  // =========================================================================
  const officeDeskGroup = new THREE.Group();
  const officeDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 1.05), mats.darkTeak);
  officeDesk.position.set(11.4, Y + 0.39, -13.6);
  officeDesk.castShadow = true;
  officeDeskGroup.add(officeDesk);

  const deskLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.36, 10), mats.warmLampGlow);
  deskLamp.position.set(12.0, Y + 0.96, -13.8);
  officeDeskGroup.add(deskLamp);
  tagHarbourInteractable(officeDeskGroup, 'office_desk');
  group.add(officeDeskGroup);
  addCollider('col_office_desk', 10.3, 12.5, -14.15, -13.05);

  const officeMapTex = createTextSignTexture('HARBOUR MASTER', 'PARADISE ISLAND CHARTS', {
    bg: '#1c3b5c',
    accent: '#f5d27a',
    width: 384,
    height: 256,
  });
  const officeMap = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.35),
    new THREE.MeshStandardMaterial({ map: officeMapTex, roughness: 0.5 })
  );
  officeMap.position.set(11.4, Y + 2.45, -16.92);
  group.add(officeMap);

  interactables.push({
    id: 'office_desk',
    kind: 'office_desk',
    label: 'Harbour Master Desk',
    actionVerb: 'Inspect Harbour Logbook',
    position: new THREE.Vector3(11.4, Y, -12.3),
    radius: 2.0,
  });

  const wcSignTex = createTextSignTexture('RESTROOMS', 'SERVICES & WASHROOMS', {
    bg: '#2b1d12',
    accent: '#82e8e0',
    width: 320,
    height: 128,
  });
  const wcSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.45),
    new THREE.MeshStandardMaterial({ map: wcSignTex, roughness: 0.45 })
  );
  wcSign.position.set(14.3, Y + 2.5, -9.2);
  wcSign.rotation.y = -Math.PI / 2;
  group.add(wcSign);

  // =========================================================================
  // 8. CEILING FANS & WARM RATTAN PENDANT LANTERNS
  // =========================================================================
  const fanPositions: [number, number][] = [
    [0, -11.2],
    [-11.0, -12.2],
    [11.0, -12.2],
  ];
  for (const [fx, fz] of fanPositions) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), mats.darkTeak);
    rod.position.set(fx, Y + 4.1, fz);
    group.add(rod);

    const fanHub = new THREE.Group();
    fanHub.position.set(fx, Y + 3.72, fz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), mats.brassMetal);
    fanHub.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.18), mats.darkTeak);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.position.set(Math.cos((b * Math.PI) / 2) * 0.62, 0, Math.sin((b * Math.PI) / 2) * 0.62);
      fanHub.add(blade);
    }
    group.add(fanHub);
    ceilingFans.push(fanHub);
  }

  const lampPts: [number, number][] = [
    [-3.6, -10.5],
    [3.6, -10.5],
    [-3.6, -14.2],
    [3.6, -14.2],
    [-11.0, -9.8],
    [-11.0, -14.6],
  ];
  for (const [lx, lz] of lampPts) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), mats.darkTeak);
    cord.position.set(lx, Y + 3.9, lz);
    group.add(cord);

    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.42, 12), mats.warmLampGlow);
    shade.position.set(lx, Y + 3.32, lz);
    group.add(shade);
  }

  // =========================================================================
  // 9. LEFT & RIGHT SERVICE PAVILIONS (BUILDING INVENTORY #02 & #03)
  // =========================================================================
  const addServicePavilion = (side: -1 | 1, title: string, subtitle: string) => {
    const px = side * 19.2;
    const pz = -9.6;
    const py = 1.15; // Plaza level
    const pg = new THREE.Group();
    pg.position.set(px, py, pz);

    // Stone base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 4.6), mats.stonePillar);
    plinth.position.set(0, 0.175, 0);
    plinth.receiveShadow = true;
    pg.add(plinth);

    // 4 stone-base + teak corner columns
    for (const ox of [-2.4, 2.4]) {
      for (const oz of [-1.9, 1.9]) {
        const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.48), mats.stonePillar);
        sBase.position.set(ox, 0.65, oz);
        sBase.castShadow = true;
        pg.add(sBase);

        const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.15, 0.28), mats.darkTeak);
        col.position.set(ox, 2.15, oz);
        col.castShadow = true;
        pg.add(col);
      }
    }

    // Service counter + back wooden louvre wall
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 0.78), mats.warmTimber);
    counter.position.set(0, 0.82, 1.25);
    counter.castShadow = true;
    pg.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.96), mats.darkTeak);
    counterTop.position.set(0, 1.34, 1.25);
    pg.add(counterTop);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.9, 0.24), mats.darkTeak);
    backWall.position.set(0, 1.75, -1.85);
    pg.add(backWall);

    // Hipped thatched pyramid roof with overhanging eaves
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.85, 4), mats.thatchRoof);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.12, 1.0, 0.92);
    roof.position.set(0, 4.1, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    pg.add(roof);

    // Hanging glowing lantern + corner eaves lanterns + fascia signboard
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.34, 10), mats.warmLampGlow);
    lamp.position.set(0, 2.85, 0.3);
    pg.add(lamp);

    for (const lx of [-2.4, 2.4]) {
      const eaveLamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), mats.warmLampGlow);
      eaveLamp.position.set(lx, 2.72, 2.15);
      pg.add(eaveLamp);
    }

    // Outer blue Paradise Island palm banner flag on service pavilion
    const flagArm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.05, 0.05), mats.brassMetal);
    flagArm.position.set(side * 2.78, 2.75, 1.9);
    pg.add(flagArm);
    const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.32), mats.bannerBlueMat);
    flagCloth.position.set(side * 2.82, 2.04, 1.9);
    pg.add(flagCloth);

    const signTex = createTextSignTexture(title, subtitle, {
      bg: '#2c1e12',
      accent: '#f5ce6e',
      width: 384,
      height: 112,
    });
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.56, 0.1),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
    );
    sign.position.set(0, 3.02, 2.02);
    pg.add(sign);

    group.add(pg);
    addCollider(`service_pavilion_${side}`, px - 2.85, px + 2.85, pz - 2.35, pz + 2.35);
  };

  addServicePavilion(-1, 'ISLAND REFRESHMENTS', 'TROPICAL CAFÉ & JUICE BAR');
  addServicePavilion(1, 'HARBOUR CONCIERGE', 'ISLAND TOURS & LUGGAGE');

  for (const c of colliders) {
    c.minZ += TERMINAL_Z_OFFSET;
    c.maxZ += TERMINAL_Z_OFFSET;
  }
  for (const it of interactables) {
    it.position.z += TERMINAL_Z_OFFSET;
    if (it.seatPosition) it.seatPosition.z += TERMINAL_Z_OFFSET;
    if (it.exitPosition) it.exitPosition.z += TERMINAL_Z_OFFSET;
  }

  return { group, colliders, interactables, doors, ceilingFans };
}
