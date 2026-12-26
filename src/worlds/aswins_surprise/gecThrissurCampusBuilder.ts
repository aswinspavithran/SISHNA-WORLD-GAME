import * as THREE from 'three';
import type { CampusMaterialLibrary } from './campusMaterials';
import {
  GECT_ZONES,
  type AnimatedCampusDoor,
  type BuiltCampusWorld,
  type CampusBoxCollider,
  type CampusCircleCollider,
  type CampusInteractable,
  type CampusZoneDef,
} from './campusTypes';
import {
  GECT_DEPARTMENTS,
  buildCompleteDepartment,
  createDepartmentDynamicRegistry,
} from './gecDepartmentBuilder';

function createThrissurSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x2566b0) },
      uMid: { value: new THREE.Color(0x69aee4) },
      uHorizon: { value: new THREE.Color(0xebe6d6) },
      uSun: { value: new THREE.Color(0xfff0c0) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.25, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, h));
        vec3 sunDir = normalize(vec3(-0.38, 0.45, 0.8));
        float g = pow(max(dot(d, sunDir), 0.0), 10.0);
        col += uSun * g * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1650, 32, 18), mat);
}

interface ClearanceRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function buildGecThrissurCampusWorld(
  mats: CampusMaterialLibrary,
  interactables: CampusInteractable[],
  boxColliders: CampusBoxCollider[],
  circleColliders: CampusCircleCollider[]
): BuiltCampusWorld {
  const group = new THREE.Group();
  group.name = 'GecThrissurCampus';

  const walkTargets: THREE.Object3D[] = [];
  const doors: AnimatedCampusDoor[] = [];
  const deptRegistry = createDepartmentDynamicRegistry();
  const clearanceRects: ClearanceRect[] = [];

  const reserveClearance = (cx: number, cz: number, w: number, d: number, pad = 2.5) => {
    clearanceRects.push({
      minX: cx - w / 2 - pad,
      maxX: cx + w / 2 + pad,
      minZ: cz - d / 2 - pad,
      maxZ: cz + d / 2 + pad,
    });
  };

  group.add(createThrissurSkyDome());

  // ==================== 1. FULL 1 KM × 500 M CAMPUS TERRAIN ====================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1220, 720), mats.grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkTargets.push(ground);

  // ==================== 2. CONTINUOUS 3D ASPHALT ROAD NETWORK + KERBS + FOOTPATHS ====================
  const roadRects: Array<{ x: number; z: number; w: number; d: number }> = [];
  const addRoadSegment = (x: number, z: number, w: number, d: number, withFootpath = true) => {
    roadRects.push({ x, z, w, d });
    reserveClearance(x, z, w, d, 3.2);

    if (withFootpath) {
      // Concrete kerb / pedestrian footpath border beneath road
      const fp = new THREE.Mesh(new THREE.BoxGeometry(w + 2.8, 0.05, d + 2.8), mats.paverMat);
      fp.position.set(x, 0.025, z);
      fp.receiveShadow = true;
      group.add(fp);
      walkTargets.push(fp);
    }

    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mats.asphaltMat);
    road.position.set(x, 0.04, z);
    road.receiveShadow = true;
    group.add(road);
    walkTargets.push(road);
  };

  // Perimeter Loop Roads matching Max_a_MASTER_PROMPT___GOVE.png (approx 940m × 400m road loop inside 1000m × 500m campus)
  addRoadSegment(0, 186, 942, 12.0); // South Main Road (along Main Gate)
  addRoadSegment(0, 214, 14.0, 48.0); // Main Gate Entrance Drive
  addRoadSegment(0, -205, 942, 11.0); // North Perimeter Road
  addRoadSegment(-465, -9.5, 11.0, 402); // West Perimeter Road
  addRoadSegment(465, -9.5, 11.0, 402); // East Perimeter Road

  // Internal North-South Avenues
  addRoadSegment(-370, -9.5, 9.5, 392); // Between Hugga Mug/Canteen/Small Ground and Civil/Main Bldg
  addRoadSegment(-268, -113, 8.5, 186); // Between Civil/Workshop and Mech/Workshop
  addRoadSegment(-168, -9.5, 10.5, 392); // Central-West Road (between Main Bldg & GECT Main Ground!)
  addRoadSegment(12, -9.5, 9.5, 392); // Central-East Road (east of Main Ground / south of Production-CSE)
  addRoadSegment(130, -9.5, 9.0, 392); // East-1 Road (between Arch/Men's Hostel and PG/Quarters 1)
  addRoadSegment(265, -9.5, 8.5, 392); // East-2 Road (through Staff Quarters 1-4)
  addRoadSegment(375, -9.5, 9.0, 392); // East-3 Road (west of Ladies Hostel & Govt Dispensary)

  // Internal East-West Connecting Roads
  addRoadSegment(-316, -108, 304, 9.0); // Between Workshops (north) and Civil/Mechanical (mid)
  addRoadSegment(-316, -22, 304, 9.0); // Between Civil/Mechanical and Small Ground/Main Building
  addRoadSegment(104, -78, 548, 9.0); // South of Production/CSE/ECE/EEE, north of Arch/PG/Quarters
  addRoadSegment(194, 22, 368, 8.5); // Between Arch/PG and Men's Hostel/Quarters 1 & 3
  addRoadSegment(194, 112, 368, 8.5); // Between Men's Hostel & Men's Mess / Quarters 2

  // Pedestrian Zebra Crossings at key campus junctions
  const zebraCoords: Array<[number, number, boolean]> = [
    [0, 180, false],
    [-168, 178, false],
    [-168, 52, true],
    [-168, -78, false],
    [12, -78, false],
    [130, -78, false],
    [-370, -22, false],
  ];
  const zebraGeo = new THREE.BoxGeometry(0.55, 0.02, 2.8);
  for (const [zx, zz, vertical] of zebraCoords) {
    for (let s = -2; s <= 2; s++) {
      const stripe = new THREE.Mesh(zebraGeo, mats.whitePlasterMat);
      stripe.position.set(zx + (vertical ? 0 : s * 1.15), 0.085, zz + (vertical ? s * 1.15 : 0));
      if (vertical) stripe.rotation.y = Math.PI / 2;
      group.add(stripe);
    }
  }

  // ==================== SHARED ARCHITECTURAL HELPERS ====================
  const addWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    colliderId?: string,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (colliderId) {
      boxColliders.push({
        id: colliderId,
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return mesh;
  };

  const addSign = (
    lines: string[],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rotY = 0,
    bgTop = '#18375e',
    bgBottom = '#0f2440',
    border = '#f4d378',
    text = '#ffffff'
  ) => {
    const smat = mats.createSignMaterial(lines, bgTop, bgBottom, border, text);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), smat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    return mesh;
  };

  const addBench = (id: string, label: string, x: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.58), mats.woodDeskMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.44, 0.08), mats.woodDeskMat);
    back.position.set(0, 0.72, -0.25);
    g.add(back);
    for (const lx of [-0.92, 0.92]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.5), mats.darkFrameMat);
      leg.position.set(lx, 0.23, 0);
      g.add(leg);
    }
    group.add(g);
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    interactables.push({
      id,
      kind: 'sit',
      label,
      actionVerb: 'Sit',
      position: new THREE.Vector3(x + fwdX * 0.65, 0.5, z + fwdZ * 0.65),
      radius: 2.3,
      seatPosition: new THREE.Vector3(x, 0.06, z),
      seatRotationY: rotY,
      exitPosition: new THREE.Vector3(x + fwdX * 1.25, 0.08, z + fwdZ * 1.25),
    });
  };

  const addCampusDirectionSign = (lines: string[], x: number, z: number, rotY = 0) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), mats.metalSteelMat);
    post.position.set(x, 1.6, z);
    group.add(post);
    addSign(lines, x, 3.0, z, 4.4, 1.15, rotY, '#14385c', '#0e2842', '#f6d880', '#ffffff');
    circleColliders.push({ id: `dirsign_${x}_${z}`, x, z, radius: 0.3 });
  };

  // Directional campus wayfinding signboards at main junctions
  addCampusDirectionSign(['← MAIN BUILDING · CANTEEN', '↑ MAIN GROUND · DEPTS · HOSTELS →'], 8, 178, 0);
  addCampusDirectionSign(['← CIVIL & MECHANICAL', '↑ CHEMICAL · PRODUCTION · CSE · ECE →'], -160, -70, 0);
  addCampusDirectionSign(['← MAIN GROUND · LIBRARY', 'ARCHITECTURE · PG · HOSTELS →'], 20, -70, 0);

  // ==================== 3. MAIN COLLEGE ENTRANCE ARCH & GATE (SOUTH-CENTER) ====================
  const gateZ = 196;
  reserveClearance(0, gateZ, 30, 18, 4);
  for (const gx of [-7.5, 7.5]) {
    addWall(gx, 3.6, gateZ, 1.8, 7.2, 1.8, mats.gecYellowMat, `gec_gate_p_${gx}`);
  }
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 1.8, 1.9), mats.gecRedMat);
  gateBeam.position.set(0, 7.8, gateZ);
  gateBeam.castShadow = true;
  group.add(gateBeam);
  addSign(
    ['GOVERNMENT ENGINEERING COLLEGE THRISSUR', 'RAMAVARMAPURAM · KERALA · ESTD. 1957'],
    0,
    7.85,
    gateZ + 1.05,
    15.4,
    1.55,
    0,
    '#fff5dc',
    '#f2e3bc',
    '#b83424',
    '#2c1610'
  );
  // Security Cabin beside Main Gate
  addWall(-13.5, 1.8, gateZ - 1.5, 4.8, 3.6, 4.2, mats.whitePlasterMat, 'gec_security_cabin');
  const secRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.3, 4), mats.terracottaRoofMat);
  secRoof.rotation.y = Math.PI / 4;
  secRoof.position.set(-13.5, 4.2, gateZ - 1.5);
  group.add(secRoof);

  // ==================== 4. ICONIC MAIN ACADEMIC BUILDING (12) ====================
  const mbX = -268;
  const mbZ = 62;
  reserveClearance(mbX, mbZ + 10, 72, 62, 6);

  const mbFloor = new THREE.Mesh(new THREE.BoxGeometry(58, 0.14, 34), mats.corridorFloorMat);
  mbFloor.position.set(mbX, 0.07, mbZ);
  mbFloor.receiveShadow = true;
  group.add(mbFloor);
  walkTargets.push(mbFloor);

  // Back, Left, Right, and Front walls (wide 12m central entrance under curved arch)
  addWall(mbX, 7.8, mbZ - 16.5, 58, 15.6, 1.0, mats.gecYellowMat, 'gec_mb_n');
  addWall(mbX - 28.5, 7.8, mbZ, 1.0, 15.6, 33.0, mats.gecYellowMat, 'gec_mb_w');
  addWall(mbX + 28.5, 7.8, mbZ, 1.0, 15.6, 33.0, mats.gecYellowMat, 'gec_mb_e');
  addWall(mbX - 18.0, 2.2, mbZ + 16.5, 22.0, 4.4, 1.0, mats.gecStoneMat, 'gec_mb_sw');
  addWall(mbX + 18.0, 2.2, mbZ + 16.5, 22.0, 4.4, 1.0, mats.gecStoneMat, 'gec_mb_se');

  // Upper 3 stories front facade with unmistakable GECT RED-AND-YELLOW SUN-BREAKER GRID
  const upperFront = new THREE.Mesh(new THREE.BoxGeometry(57.4, 11.2, 0.7), mats.gecYellowMat);
  upperFront.position.set(mbX, 10.0, mbZ + 16.2);
  group.add(upperFront);
  const darkWindowBack = new THREE.Mesh(new THREE.BoxGeometry(55.4, 10.2, 0.16), mats.windowGlassMat);
  darkWindowBack.position.set(mbX, 10.0, mbZ + 16.6);
  group.add(darkWindowBack);

  for (let fl = 0; fl < 4; fl++) {
    const hBand = new THREE.Mesh(new THREE.BoxGeometry(58.0, 0.42, 0.85), mats.gecRedMat);
    hBand.position.set(mbX, 4.8 + fl * 3.2, mbZ + 16.85);
    hBand.castShadow = true;
    group.add(hBand);
  }
  for (let col = -26; col <= 26; col += 2.6) {
    const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 10.8, 0.8), mats.gecRedMat);
    vFin.position.set(mbX + col, 10.0, mbZ + 16.85);
    group.add(vFin);
  }

  // Pitched terracotta roof over Main Building (rotate geometry before non-uniform scale)
  const mbRoofGeo = new THREE.ConeGeometry(42, 6.2, 4);
  mbRoofGeo.rotateY(Math.PI / 4);
  const mbRoof = new THREE.Mesh(mbRoofGeo, mats.terracottaRoofMat);
  mbRoof.scale.set(1.02, 1, 0.62);
  mbRoof.position.set(mbX, 18.6, mbZ);
  mbRoof.castShadow = true;
  group.add(mbRoof);

  // Iconic Curved Red-and-White Parabolic Entrance Arch & Yellow Title Wall
  const archZ = mbZ + 22.0;
  const titleWall = new THREE.Mesh(new THREE.BoxGeometry(16.0, 9.2, 1.8), mats.gecYellowMat);
  titleWall.position.set(mbX, 8.8, archZ - 2.4);
  titleWall.castShadow = true;
  group.add(titleWall);
  addSign(
    ['GOVT. ENGINEERING COLLEGE THRISSUR', 'MAIN ACADEMIC BUILDING · ESTD. 1957'],
    mbX,
    11.4,
    archZ - 1.4,
    14.6,
    2.4,
    0,
    '#f5da7d',
    '#ebd06e',
    '#b83424',
    '#24140d'
  );
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.85, 5.2), mats.gecRedMat);
  canopy.position.set(mbX, 5.8, archZ + 0.4);
  canopy.castShadow = true;
  group.add(canopy);
  const outerArch = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.48, 12, 28, Math.PI), mats.gecRedMat);
  outerArch.position.set(mbX, 0.2, archZ + 2.6);
  outerArch.castShadow = true;
  group.add(outerArch);
  const innerArch = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.34, 12, 28, Math.PI), mats.whitePlasterMat);
  innerArch.position.set(mbX, 0.2, archZ + 2.66);
  group.add(innerArch);

  // Flagpole & Sculpted Front Hedge Garden
  const flagpole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 13.0, 8), mats.metalSteelMat);
  flagpole.position.set(mbX, 6.5, archZ + 7.2);
  group.add(flagpole);
  for (const hx of [-11.5, 11.5]) {
    addWall(mbX + hx, 0.55, archZ + 9.0, 12.0, 1.1, 7.6, mats.hedgeMat, `gec_mb_hedge_${hx}`);
  }
  // Parked GECT College Bus on east side of Main Building forecourt
  addWall(mbX + 26.0, 1.7, mbZ + 26.0, 2.8, 2.8, 9.2, mats.creamWallMat, 'gec_college_bus');
  const busStripe = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.58, 9.25), mats.machineGreenMat);
  busStripe.position.set(mbX + 26.0, 1.38, mbZ + 26.0);
  group.add(busStripe);

  // Inside Main Building: Administrative / Principal Office + Directory + East Wing ROS Robotics Lab
  addWall(mbX - 11.5, 0.48, mbZ - 4.0, 6.2, 0.96, 1.5, mats.woodDarkMat, 'gec_admin_desk');
  addSign(['ADMINISTRATIVE BLOCK & PRINCIPAL OFFICE'], mbX - 11.5, 3.2, mbZ - 15.6, 10.5, 1.1, 0);
  interactables.push({
    id: 'gec_main_directory',
    kind: 'directory_open',
    label: 'GECT Main Building & 23-Location Campus Guide',
    actionVerb: 'Open Campus Guide',
    position: new THREE.Vector3(mbX, 1.0, mbZ + 6.0),
    radius: 3.8,
    xpReward: 20,
  });
  interactables.push({
    id: 'gec_principal_office',
    kind: 'dept_inspect',
    label: 'Administrative & Principal Office',
    actionVerb: 'Visit Admin Office',
    deptId: 'gec_main_building',
    position: new THREE.Vector3(mbX - 11.5, 1.0, mbZ - 1.5),
    radius: 3.4,
    xpReward: 20,
  });

  // Main Building East Wing: ROS Robotics Lab (visited by Lalu Sir & ECE/Mech students)
  addWall(mbX + 16.5, 0.44, mbZ - 3.0, 1.8, 0.88, 7.5, mats.woodDeskMat, 'gec_ros_lab_bench');
  for (const rz of [-5.2, -1.2]) {
    const rosScreen = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 0.72), mats.screenGlowMat);
    rosScreen.position.set(mbX + 16.6, 1.12, mbZ + rz);
    group.add(rosScreen);
  }
  const rosRover = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.65), mats.machineBlueMat);
  rosRover.position.set(mbX + 16.2, 1.0, mbZ - 3.2);
  group.add(rosRover);
  addSign(
    ['ROS ROBOTICS LAB', 'MAIN BLOCK · MECH & ECE COLLABORATION'],
    mbX + 15.0,
    3.2,
    mbZ - 15.6,
    8.5,
    1.1,
    0,
    '#16324f',
    '#0e2238',
    '#82c8ff',
    '#ffffff'
  );
  interactables.push({
    id: 'gec_ros_lab_station',
    kind: 'equipment_use',
    label: 'Main Block ROS Robotics Lab',
    actionVerb: 'Inspect ROS Lab',
    deptId: 'gec_main_building',
    position: new THREE.Vector3(mbX + 14.0, 1.0, mbZ - 3.0),
    radius: 3.4,
    xpReward: 25,
  });

  // ==================== 5. GECT MAIN GROUND (14) & SMALL GROUND (11) ====================
  // GECT Main Ground: large realistic oval sports ground (126m × 208m) at (-80, +48)
  // Well-separated Y layers prevent depth-buffer z-fighting at 560m aerial altitude
  reserveClearance(-80, 48, 136, 218, 4);
  const track = new THREE.Mesh(new THREE.CylinderGeometry(64, 64.5, 0.12, 48), mats.trackMat);
  track.scale.set(0.98, 1, 1.62);
  track.position.set(-80, 0.06, 48);
  track.receiveShadow = true;
  group.add(track);
  walkTargets.push(track);

  const mainField = new THREE.Mesh(new THREE.CylinderGeometry(54, 54.4, 0.16, 48), mats.lawnBrightMat);
  mainField.scale.set(0.96, 1, 1.6);
  mainField.position.set(-80, 0.18, 48);
  mainField.receiveShadow = true;
  group.add(mainField);
  walkTargets.push(mainField);

  // Football / athletics field markings on GECT Main Ground
  const lineMat = mats.whitePlasterMat;
  const centerLine = new THREE.Mesh(new THREE.BoxGeometry(72, 0.04, 0.42), lineMat);
  centerLine.position.set(-80, 0.29, 48);
  group.add(centerLine);
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.1, 32), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.set(-80, 0.30, 48);
  group.add(centerCircle);
  for (const gz of [-62, 62]) {
    const endLine = new THREE.Mesh(new THREE.BoxGeometry(72, 0.04, 0.42), lineMat);
    endLine.position.set(-80, 0.29, 48 + gz);
    group.add(endLine);
    // Goalposts
    for (const px of [-3.8, 3.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 6), lineMat);
      post.position.set(-80 + px, 1.25, 48 + gz);
      group.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 7.6, 6), lineMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(-80, 2.5, 48 + gz);
    group.add(bar);
  }
  // Basketball & Volleyball Courts on south-east shoulder of Main Ground
  const bballCourt = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, 26), mats.terracottaRoofMat);
  bballCourt.position.set(-14, 0.04, 134);
  bballCourt.receiveShadow = true;
  group.add(bballCourt);
  walkTargets.push(bballCourt);

  addBench('gec_ground_bench_e1', 'Main Ground East Spectator Bench', -10, 40, -Math.PI * 0.5);
  addBench('gec_ground_bench_e2', 'Main Ground East Spectator Bench 2', -10, 62, -Math.PI * 0.5);

  // Small Ground (11): separate rectangular lush green ground in SW (-416, +82)
  reserveClearance(-416, 82, 82, 124, 4);
  const smallGround = new THREE.Mesh(new THREE.BoxGeometry(76, 0.08, 118), mats.lawnBrightMat);
  smallGround.position.set(-416, 0.04, 82);
  smallGround.receiveShadow = true;
  group.add(smallGround);
  walkTargets.push(smallGround);
  addBench('gec_small_ground_bench', 'Small Ground Shaded Bench', -378, 82, -Math.PI * 0.5);

  // ==================== 6. SPECIAL RED-STONE SFI SEATING STRUCTURE ====================
  // Exact requested location: RIGHT SIDE of the Central-West road (x = -168) running between
  // Main Academic Block (x = -268) and GECT Main Ground (x = -80) -> placed at (-158, +52)!
  const sfiX = -158;
  const sfiZ = 52;
  reserveClearance(sfiX, sfiZ, 8, 16, 2);

  // Paved stone plinth beneath the red-stone sofa structure
  const sfiPad = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 13.6), mats.paverMat);
  sfiPad.position.set(sfiX, 0.04, sfiZ);
  sfiPad.receiveShadow = true;
  group.add(sfiPad);
  walkTargets.push(sfiPad);

  // Solid weathered red-stone sofa-like seat base (10.6m long, deep wide sitting surface, facing west toward road)
  const sfiSeat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.54, 10.6), mats.redStoneMat);
  sfiSeat.position.set(sfiX - 0.15, 0.31, sfiZ);
  sfiSeat.castShadow = true;
  sfiSeat.receiveShadow = true;
  group.add(sfiSeat);

  // Solid red-stone sofa backrest with engraved/painted "SFI" directly on the stone surface
  const sfiBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.38, 10.6), mats.redStoneMat);
  sfiBack.position.set(sfiX + 0.65, 0.73, sfiZ);
  sfiBack.castShadow = true;
  sfiBack.receiveShadow = true;
  group.add(sfiBack);

  // Physical painted/engraved SFI stone face on front (west-facing) and rear (east-facing) of backrest
  const sfiFaceMat = mats.createRedStoneSfiMaterial();
  const sfiFaceWest = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.12), sfiFaceMat);
  sfiFaceWest.rotation.y = -Math.PI / 2;
  sfiFaceWest.position.set(sfiX + 0.33, 0.92, sfiZ);
  group.add(sfiFaceWest);
  const sfiFaceEast = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.12), sfiFaceMat);
  sfiFaceEast.rotation.y = Math.PI / 2;
  sfiFaceEast.position.set(sfiX + 0.97, 0.92, sfiZ);
  group.add(sfiFaceEast);

  // Sculpted stone sofa armrests at north and south ends
  for (const az of [-5.1, 5.1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.68), mats.redStoneMat);
    arm.position.set(sfiX + 0.05, 0.5, sfiZ + az);
    arm.castShadow = true;
    arm.receiveShadow = true;
    group.add(arm);
  }
  boxColliders.push({
    id: 'gec_sfi_redstone_collider',
    minX: sfiX - 0.95,
    maxX: sfiX + 1.1,
    minZ: sfiZ - 5.5,
    maxZ: sfiZ + 5.5,
  });

  // 3 Interactive seating spots along the long red-stone SFI seating structure
  for (const [idx, zOff] of [
    [1, -3.2],
    [2, 0],
    [3, 3.2],
  ] as const) {
    interactables.push({
      id: `gec_sfi_seat_${idx}`,
      kind: 'sit',
      label: 'Red-Stone SFI Seating',
      actionVerb: 'Sit on SFI Stone Bench',
      position: new THREE.Vector3(sfiX - 1.35, 0.6, sfiZ + zOff),
      radius: 2.8,
      seatPosition: new THREE.Vector3(sfiX - 0.38, 0.14, sfiZ + zOff),
      seatRotationY: -Math.PI * 0.5,
      exitPosition: new THREE.Vector3(sfiX - 1.65, 0.08, sfiZ + zOff),
      xpReward: 15,
    });
  }

  // ==================== 7. ALL 7 COMPLETE INTERACTIVE DEPARTMENTS ====================
  for (const deptSpec of GECT_DEPARTMENTS) {
    reserveClearance(deptSpec.x, deptSpec.z + 5, 62, 52, 4);
    buildCompleteDepartment(
      deptSpec,
      group,
      mats,
      interactables,
      boxColliders,
      circleColliders,
      walkTargets,
      doors,
      deptRegistry
    );
  }

  // ==================== 8. WORKSHOPS (3 & 4), HUGGA MUG (1), CANTEEN (2), LIBRARY, AUDITORIUM ====================
  const buildWalkableHall = (cfg: {
    id: string;
    name: string;
    subtitle: string;
    x: number;
    z: number;
    w: number;
    d: number;
    h?: number;
    wallMat?: THREE.Material;
    interactLabel: string;
    interactVerb: string;
    interactKind: CampusInteractable['kind'];
    zoneId: string;
    buildInterior: (cx: number, cz: number) => void;
  }) => {
    reserveClearance(cfg.x, cfg.z, cfg.w, cfg.d, 5);
    const h = cfg.h ?? 7.4;
    const wMat = cfg.wallMat ?? mats.creamWallMat;
    const fl = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.12, cfg.d), mats.corridorFloorMat);
    fl.position.set(cfg.x, 0.06, cfg.z);
    fl.receiveShadow = true;
    group.add(fl);
    walkTargets.push(fl);

    addWall(cfg.x - cfg.w / 2 + 0.35, h / 2, cfg.z, 0.7, h, cfg.d, wMat, `${cfg.id}_w`);
    addWall(cfg.x + cfg.w / 2 - 0.35, h / 2, cfg.z, 0.7, h, cfg.d, wMat, `${cfg.id}_e`);
    addWall(cfg.x, h / 2, cfg.z - cfg.d / 2 + 0.35, cfg.w, h, 0.7, wMat, `${cfg.id}_n`);
    const sideW = (cfg.w - 6.4) / 2;
    addWall(cfg.x - cfg.w / 2 + sideW / 2, h / 2, cfg.z + cfg.d / 2 - 0.35, sideW, h, 0.7, wMat, `${cfg.id}_sw`);
    addWall(cfg.x + cfg.w / 2 - sideW / 2, h / 2, cfg.z + cfg.d / 2 - 0.35, sideW, h, 0.7, wMat, `${cfg.id}_se`);
    addWall(cfg.x, h - 1.5, cfg.z + cfg.d / 2 - 0.35, 6.8, 3.0, 0.7, wMat);

    const hallRoofGeo = new THREE.ConeGeometry(Math.max(cfg.w, cfg.d) * 0.72, 3.2, 4);
    hallRoofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(hallRoofGeo, mats.terracottaRoofMat);
    roof.scale.set(cfg.w / Math.max(cfg.w, cfg.d), 1, cfg.d / Math.max(cfg.w, cfg.d));
    roof.position.set(cfg.x, h + 1.55, cfg.z);
    roof.castShadow = true;
    group.add(roof);

    addSign([cfg.name, cfg.subtitle], cfg.x, Math.min(h - 1.2, 5.2), cfg.z + cfg.d / 2 + 0.2, Math.min(cfg.w - 2, 12.5), 1.45, 0);
    cfg.buildInterior(cfg.x, cfg.z);

    interactables.push({
      id: `${cfg.id}_interact`,
      kind: cfg.interactKind,
      label: cfg.interactLabel,
      actionVerb: cfg.interactVerb,
      deptId: cfg.zoneId,
      position: new THREE.Vector3(cfg.x, 1.0, cfg.z + 2.0),
      radius: 4.0,
      xpReward: 20,
    });
  };

  // (1) Hugga Mug Cafe
  buildWalkableHall({
    id: 'gec_huggamug',
    name: 'HUGGA MUG CAFE',
    subtitle: 'LEMON TEA · COFFEE · STUDENT HANGOUT',
    x: -422,
    z: -162,
    w: 24,
    d: 18,
    h: 5.4,
    interactLabel: 'Hugga Mug Cafe Counter',
    interactVerb: 'Order Lemon Tea & Snacks',
    interactKind: 'canteen_snack',
    zoneId: 'gec_huggamug',
    buildInterior: (cx, cz) => {
      addWall(cx, 0.55, cz - 4.5, 11.0, 1.1, 1.4, mats.woodDarkMat, 'gec_hm_counter');
      addBench('gec_hm_bench_1', 'Hugga Mug Courtyard Bench', cx - 6, cz + 12, 0);
      addBench('gec_hm_bench_2', 'Hugga Mug Courtyard Bench 2', cx + 6, cz + 12, 0);
    },
  });

  // (2) College Canteen
  buildWalkableHall({
    id: 'gec_canteen',
    name: 'COLLEGE CANTEEN',
    subtitle: 'DINING HALL · SNACKS & TEA',
    x: -422,
    z: -72,
    w: 32,
    d: 22,
    h: 5.8,
    interactLabel: 'GECT College Canteen Counter',
    interactVerb: 'Order Tea & Snacks',
    interactKind: 'canteen_snack',
    zoneId: 'gec_canteen',
    buildInterior: (cx, cz) => {
      addWall(cx, 0.52, cz - 7.0, 18.0, 1.04, 1.5, mats.gecRedMat, 'gec_canteen_counter');
      for (const tx of [-7.5, 0, 7.5]) {
        addWall(cx + tx, 0.4, cz + 1.0, 4.2, 0.8, 1.5, mats.woodDeskMat, `gec_cant_t_${tx}`);
      }
      addBench('gec_canteen_out_bench', 'Canteen Shade Bench', cx - 9, cz + 14.5, 0);
    },
  });

  // (3) Civil Workshop
  buildWalkableHall({
    id: 'gec_civil_ws',
    name: 'CIVIL WORKSHOP',
    subtitle: 'MASONRY · MATERIAL TESTING · SURVEY YARD',
    x: -322,
    z: -158,
    w: 44,
    d: 24,
    h: 7.4,
    interactLabel: 'Civil Workshop Equipment Bay',
    interactVerb: 'Inspect Civil Workshop',
    interactKind: 'equipment_use',
    zoneId: 'gec_civil_workshop',
    buildInterior: (cx, cz) => {
      for (const bx of [-12, 0, 12]) {
        addWall(cx + bx, 0.55, cz - 3.5, 5.2, 1.1, 2.2, mats.concreteMat, `gec_cws_b_${bx}`);
      }
    },
  });

  // (4) Mechanical Workshop
  buildWalkableHall({
    id: 'gec_mech_ws',
    name: 'MECHANICAL WORKSHOP',
    subtitle: 'FITTING · WELDING · CARPENTRY · FOUNDRY',
    x: -218,
    z: -158,
    w: 46,
    d: 24,
    h: 7.6,
    interactLabel: 'Mechanical Workshop Machine Bay',
    interactVerb: 'Inspect Mechanical Workshop',
    interactKind: 'equipment_use',
    zoneId: 'gec_mech_workshop',
    buildInterior: (cx, cz) => {
      for (const bx of [-13, 0, 13]) {
        addWall(cx + bx, 0.65, cz - 3.5, 5.8, 1.3, 2.0, mats.machineGreenMat, `gec_mws_b_${bx}`);
      }
    },
  });

  // Central Library (North Road)
  buildWalkableHall({
    id: 'gec_library',
    name: 'CENTRAL LIBRARY',
    subtitle: 'READING HALL · BOOK STACKS · DIGITAL LIBRARY',
    x: 38,
    z: -176,
    w: 36,
    d: 22,
    h: 8.2,
    interactLabel: 'GECT Central Library Reading Hall',
    interactVerb: 'Browse Engineering Books',
    interactKind: 'library_read',
    zoneId: 'gec_library',
    buildInterior: (cx, cz) => {
      for (const sx of [-11, -6, -1]) {
        addWall(cx + sx, 1.35, cz - 2.0, 1.1, 2.7, 9.5, mats.woodDarkMat, `gec_lib_sh_${sx}`);
      }
      addWall(cx + 8.5, 0.42, cz - 1.5, 6.4, 0.84, 2.4, mats.woodDeskMat, 'gec_lib_desk');
    },
  });

  // GECT Auditorium (North Road, east of Library)
  buildWalkableHall({
    id: 'gec_auditorium',
    name: 'GECT AUDITORIUM',
    subtitle: 'MAIN PERFORMANCE HALL & STAGE',
    x: 118,
    z: -176,
    w: 40,
    d: 24,
    h: 9.0,
    wallMat: mats.whitePlasterMat,
    interactLabel: 'GECT Auditorium Stage',
    interactVerb: 'Activate Stage Lights',
    interactKind: 'stage_event',
    zoneId: 'gec_auditorium',
    buildInterior: (cx, cz) => {
      addWall(cx, 0.55, cz - 7.5, 24.0, 1.1, 5.2, mats.woodDarkMat, 'gec_audi_stage');
      for (let r = 0; r < 4; r++) {
        addWall(cx, 0.35 + r * 0.22, cz - 1.0 + r * 2.2, 22.0, 0.65, 1.0, mats.redSeatMat, `gec_audi_r_${r}`);
      }
    },
  });

  // (15) Architecture Block
  buildWalkableHall({
    id: 'gec_architecture',
    name: 'ARCHITECTURE BLOCK',
    subtitle: 'DESIGN STUDIOS & EXHIBITION GALLERY',
    x: 74,
    z: -30,
    w: 44,
    d: 24,
    h: 9.2,
    wallMat: mats.whitePlasterMat,
    interactLabel: 'Architecture Design Studio',
    interactVerb: 'Inspect Studio Models',
    interactKind: 'dept_inspect',
    zoneId: 'gec_architecture',
    buildInterior: (cx, cz) => {
      for (const tx of [-10, 0, 10]) {
        addWall(cx + tx, 0.45, cz - 2.0, 4.6, 0.9, 2.2, mats.woodDeskMat, `gec_arch_tbl_${tx}`);
      }
    },
  });

  // (16) PG Block
  buildWalkableHall({
    id: 'gec_pg_block',
    name: 'PG BLOCK',
    subtitle: 'POSTGRADUATE RESEARCH & SEMINAR HALLS',
    x: 188,
    z: -30,
    w: 42,
    d: 24,
    h: 9.6,
    wallMat: mats.whitePlasterMat,
    interactLabel: 'PG Research Seminar Hall',
    interactVerb: 'Explore PG Block',
    interactKind: 'dept_inspect',
    zoneId: 'gec_pg_block',
    buildInterior: (cx, cz) => {
      addWall(cx, 0.45, cz - 3.0, 8.0, 0.9, 2.4, mats.woodDarkMat, 'gec_pg_tbl');
    },
  });

  // ==================== 9. RESIDENTIAL CLUSTERS: HOSTELS (17, 18, 22), QUARTERS (13, 19, 20, 21), DISPENSARY (23) ====================
  const addMultiStoryStructure = (
    id: string,
    title: string | null,
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    wallMat: THREE.Material = mats.creamWallMat
  ) => {
    reserveClearance(x, z, w, d, 3.5);
    addWall(x, h / 2, z, w, h, d, wallMat, id);
    // Window bands on front & back
    const floors = Math.max(1, Math.round(h / 3.4));
    for (let f = 0; f < floors; f++) {
      const wy = 1.9 + f * 3.3;
      if (wy < h - 0.8) {
        const wFront = new THREE.Mesh(new THREE.BoxGeometry(w - 2.4, 1.35, 0.14), mats.windowGlassMat);
        wFront.position.set(x, wy, z + d / 2 + 0.08);
        group.add(wFront);
        const wBack = new THREE.Mesh(new THREE.BoxGeometry(w - 2.4, 1.35, 0.14), mats.windowGlassMat);
        wBack.position.set(x, wy, z - d / 2 - 0.08);
        group.add(wBack);
      }
    }
    const msRoofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.72, 2.8, 4);
    msRoofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(msRoofGeo, mats.terracottaRoofMat);
    roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
    roof.position.set(x, h + 1.35, z);
    roof.castShadow = true;
    group.add(roof);
    if (title) {
      addSign([title], x, Math.min(h - 0.9, 4.6), z + d / 2 + 0.22, Math.min(w - 1.5, 11.0), 1.2, 0);
    }
  };

  // (17) Men's Hostel Area — 3 distinct multi-story hostel blocks around courtyard
  addMultiStoryStructure('gec_mh_a', "MEN'S HOSTEL BLOCK A", 50, 56, 36, 10.6, 16, mats.creamWallMat);
  addMultiStoryStructure('gec_mh_b', "MEN'S HOSTEL BLOCK B", 96, 56, 32, 10.6, 16, mats.creamWallMat);
  addMultiStoryStructure('gec_mh_c', "MEN'S HOSTEL BLOCK C", 72, 86, 44, 10.2, 14, mats.whitePlasterMat);
  addBench('gec_mh_bench', "Men's Hostel Courtyard Bench", 72, 97, 0);

  // (18) Men's Hostel Mess
  addMultiStoryStructure('gec_mh_mess', "MEN'S HOSTEL MESS", 72, 148, 42, 6.2, 22, mats.creamWallMat);

  // (13) Staff Quarters Area 4 (North-East: 4 distinct residential buildings)
  addMultiStoryStructure('gec_sq4_a', 'STAFF QUARTERS AREA 4', 300, -166, 22, 7.2, 14, mats.creamWallMat);
  addMultiStoryStructure('gec_sq4_b', null, 338, -166, 22, 7.2, 14, mats.whitePlasterMat);
  addMultiStoryStructure('gec_sq4_c', null, 300, -134, 22, 7.2, 14, mats.whitePlasterMat);
  addMultiStoryStructure('gec_sq4_d', null, 338, -134, 22, 7.2, 14, mats.creamWallMat);

  // (19) Staff Quarters Area 1 (East-Mid: 3 buildings)
  addMultiStoryStructure('gec_sq1_a', 'STAFF QUARTERS AREA 1', 186, 56, 22, 7.2, 14, mats.creamWallMat);
  addMultiStoryStructure('gec_sq1_b', null, 222, 56, 22, 7.2, 14, mats.whitePlasterMat);
  addMultiStoryStructure('gec_sq1_c', null, 204, 86, 26, 7.2, 14, mats.creamWallMat);

  // (20) Staff Quarters Area 3 (East: 3 buildings)
  addMultiStoryStructure('gec_sq3_a', 'STAFF QUARTERS AREA 3', 304, 24, 22, 7.2, 14, mats.creamWallMat);
  addMultiStoryStructure('gec_sq3_b', null, 338, 24, 22, 7.2, 14, mats.whitePlasterMat);
  addMultiStoryStructure('gec_sq3_c', null, 320, 56, 24, 7.2, 14, mats.creamWallMat);

  // (21) Staff Quarters Area 2 (South-East-Mid: 3 buildings)
  addMultiStoryStructure('gec_sq2_a', 'STAFF QUARTERS AREA 2', 302, 136, 22, 7.2, 14, mats.whitePlasterMat);
  addMultiStoryStructure('gec_sq2_b', null, 338, 136, 22, 7.2, 14, mats.creamWallMat);
  addMultiStoryStructure('gec_sq2_c', null, 320, 164, 26, 7.2, 14, mats.creamWallMat);

  // (22) Ladies Hostel Area & Mess (Far East: multi-wing complex + mess)
  addMultiStoryStructure('gec_lh_main', 'LADIES HOSTEL AREA & MESS', 422, -14, 34, 10.8, 36, mats.whitePlasterMat);
  addMultiStoryStructure('gec_lh_wing', null, 422, 34, 34, 10.4, 28, mats.creamWallMat);
  addMultiStoryStructure('gec_lh_mess', 'LADIES HOSTEL MESS', 422, 74, 30, 6.2, 18, mats.creamWallMat);

  // (23) Government Dispensary (South-East Corner with green cross medical emblem)
  addMultiStoryStructure('gec_dispensary', 'GOVERNMENT DISPENSARY', 422, 144, 32, 5.8, 20, mats.whitePlasterMat);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.2), mats.canteenGreenRoofMat);
  crossV.position.set(405.8, 3.6, 144);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 1.6), mats.canteenGreenRoofMat);
  crossH.position.set(405.8, 3.6, 144);
  group.add(crossV, crossH);
  interactables.push({
    id: 'gec_dispensary_visit',
    kind: 'dept_inspect',
    label: 'Government Dispensary',
    actionVerb: 'Visit Medical Centre',
    deptId: 'gec_dispensary',
    position: new THREE.Vector3(403, 1.0, 144),
    radius: 4.0,
    xpReward: 15,
  });

  // ==================== 10. INSTANCED ROADSIDE STREETLIGHTS ====================
  const lampPositions: Array<[number, number]> = [];
  for (let x = -440; x <= 440; x += 48) {
    lampPositions.push([x, 178]);
    lampPositions.push([x, -197]);
  }
  for (let z = -170; z <= 160; z += 48) {
    lampPositions.push([-161, z]);
    lampPositions.push([19, z]);
    lampPositions.push([-363, z]);
    lampPositions.push([382, z]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.6, 6);
  const lampHeadGeo = new THREE.BoxGeometry(0.7, 0.18, 0.35);
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff2c6 });
  const lampPoles = new THREE.InstancedMesh(poleGeo, mats.metalSteelMat, lampPositions.length);
  const lampHeads = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, lampPositions.length);
  const dummy = new THREE.Object3D();
  lampPositions.forEach(([lx, lz], i) => {
    dummy.position.set(lx, 3.3, lz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 6.65, lz);
    dummy.updateMatrix();
    lampHeads.setMatrixAt(i, dummy.matrix);
  });
  group.add(lampPoles, lampHeads);

  // ==================== 11. ABUNDANT LUSH KERALA TREES (5 VARIETIES) & FLOWERING PLANTS ====================
  const isBlockedForPlant = (x: number, z: number): boolean => {
    for (let i = 0; i < clearanceRects.length; i++) {
      const r = clearanceRects[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
    }
    return false;
  };

  // Deterministic pseudo-random generator for natural organic distribution across 1000m × 500m
  let seed = 1957;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  type TreeInstance = { x: number; z: number; h: number; r: number; kind: number };
  const trees: TreeInstance[] = [];
  // Scatter ~460 varied Kerala trees across campus + lush perimeter belt, strictly outside roads/buildings/grounds
  for (let i = 0; i < 950 && trees.length < 460; i++) {
    const x = -488 + rand() * 976;
    const z = -238 + rand() * 476;
    if (isBlockedForPlant(x, z)) continue;
    // Keep modest spacing from previous trees
    let tooClose = false;
    for (let j = Math.max(0, trees.length - 60); j < trees.length; j++) {
      const dx = trees[j].x - x;
      const dz = trees[j].z - z;
      if (dx * dx + dz * dz < 42) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;
    const kind = Math.floor(rand() * 5); // 0=short, 1=medium, 2=tall shade, 3=very tall broad, 4=flowering Gulmohar/Cassia
    const h = kind === 0 ? 3.2 + rand() * 1.4 : kind === 1 ? 5.2 + rand() * 1.8 : kind === 2 ? 7.6 + rand() * 2.2 : kind === 3 ? 10.2 + rand() * 2.8 : 6.2 + rand() * 2.0;
    const r = kind === 0 ? 2.0 + rand() * 0.6 : kind === 1 ? 3.2 + rand() * 0.9 : kind === 2 ? 4.4 + rand() * 1.2 : kind === 3 ? 5.8 + rand() * 1.5 : 3.8 + rand() * 1.1;
    trees.push({ x, z, h, r, kind });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 1, 7);
  const canopyGeo = new THREE.DodecahedronGeometry(1, 1);
  const trunksMesh = new THREE.InstancedMesh(trunkGeo, mats.trunkMat, trees.length);
  trunksMesh.castShadow = false;
  trunksMesh.receiveShadow = true;

  const greenLightTrees = trees.filter((t) => t.kind === 0 || t.kind === 2);
  const greenDeepTrees = trees.filter((t) => t.kind === 1 || t.kind === 3);
  const flowerTrees = trees.filter((t) => t.kind === 4);

  const canopyLightMesh = new THREE.InstancedMesh(canopyGeo, mats.leafLightMat, greenLightTrees.length);
  const canopyDeepMesh = new THREE.InstancedMesh(canopyGeo, mats.leafDeepMat, greenDeepTrees.length);
  const canopyFlowerMesh = new THREE.InstancedMesh(canopyGeo, mats.flowerRedMat, flowerTrees.length);

  trees.forEach((t, idx) => {
    dummy.position.set(t.x, t.h * 0.5, t.z);
    dummy.scale.set(0.6 + t.r * 0.14, t.h, 0.6 + t.r * 0.14);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.updateMatrix();
    trunksMesh.setMatrixAt(idx, dummy.matrix);
    // Add trunk colliders for trees inside the walkable interior
    if (Math.abs(t.x) < 475 && Math.abs(t.z) < 220) {
      circleColliders.push({ id: `gec_tr_${idx}`, x: t.x, z: t.z, radius: 0.55 });
    }
  });
  greenLightTrees.forEach((t, idx) => {
    dummy.position.set(t.x, t.h + t.r * 0.42, t.z);
    dummy.scale.set(t.r, t.r * 0.78, t.r);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.updateMatrix();
    canopyLightMesh.setMatrixAt(idx, dummy.matrix);
  });
  greenDeepTrees.forEach((t, idx) => {
    dummy.position.set(t.x, t.h + t.r * 0.45, t.z);
    dummy.scale.set(t.r * 1.15, t.r * 0.72, t.r * 1.15);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.updateMatrix();
    canopyDeepMesh.setMatrixAt(idx, dummy.matrix);
  });
  flowerTrees.forEach((t, idx) => {
    dummy.position.set(t.x, t.h + t.r * 0.42, t.z);
    dummy.scale.set(t.r * 1.08, t.r * 0.72, t.r * 1.08);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.updateMatrix();
    canopyFlowerMesh.setMatrixAt(idx, dummy.matrix);
  });
  group.add(trunksMesh, canopyLightMesh, canopyDeepMesh, canopyFlowerMesh);

  // Instanced Flower Beds & Flowering Shrubs distributed around departments, grounds, hostels & roads
  const flowerCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 520 && flowerCoords.length < 240; i++) {
    const x = -450 + rand() * 900;
    const z = -195 + rand() * 380;
    if (isBlockedForPlant(x, z)) continue;
    flowerCoords.push([x, z, i % 3]);
  }
  const shrubGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const flowerRedShrubs = flowerCoords.filter((f) => f[2] === 0);
  const flowerYelShrubs = flowerCoords.filter((f) => f[2] === 1);
  const flowerPinkShrubs = flowerCoords.filter((f) => f[2] === 2);
  const redShrubMesh = new THREE.InstancedMesh(shrubGeo, mats.flowerRedMat, flowerRedShrubs.length);
  const yelShrubMesh = new THREE.InstancedMesh(shrubGeo, mats.flowerYellowMat, flowerYelShrubs.length);
  const pinkShrubMesh = new THREE.InstancedMesh(shrubGeo, mats.flowerPinkMat, flowerPinkShrubs.length);
  flowerRedShrubs.forEach(([fx, fz], i) => {
    dummy.position.set(fx, 0.42, fz);
    dummy.scale.set(1.2, 0.75, 1.2);
    dummy.updateMatrix();
    redShrubMesh.setMatrixAt(i, dummy.matrix);
  });
  flowerYelShrubs.forEach(([fx, fz], i) => {
    dummy.position.set(fx, 0.42, fz);
    dummy.scale.set(1.15, 0.72, 1.15);
    dummy.updateMatrix();
    yelShrubMesh.setMatrixAt(i, dummy.matrix);
  });
  flowerPinkShrubs.forEach(([fx, fz], i) => {
    dummy.position.set(fx, 0.42, fz);
    dummy.scale.set(1.25, 0.75, 1.25);
    dummy.updateMatrix();
    pinkShrubMesh.setMatrixAt(i, dummy.matrix);
  });
  group.add(redShrubMesh, yelShrubMesh, pinkShrubMesh);

  // ==================== 12. BOUNDS, WALKABILITY & ZONE LOOKUP ====================
  const bounds = { minX: -500, maxX: 500, minZ: -250, maxZ: 250 };

  const sampleWalkableY = (x: number, z: number): number | null => {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return null;
    return 0.08;
  };

  const getZoneInfo = (x: number, z: number): CampusZoneDef => {
    let best = GECT_ZONES[0];
    let bestD = Infinity;
    for (let i = 0; i < GECT_ZONES.length; i++) {
      const zDef = GECT_ZONES[i];
      const d = Math.hypot(x - zDef.aerialX, z - zDef.aerialZ);
      if (d < bestD) {
        bestD = d;
        best = zDef;
      }
    }
    return best;
  };

  return {
    group,
    zones: GECT_ZONES,
    walkTargets,
    doors,
    sampleWalkableY,
    getZoneInfo,
    bounds,
    defaultAerialTarget: new THREE.Vector3(0, 8, -5),
    defaultAerialDist: 560,
    maxAerialDist: 820,
    navCellSize: 2.5,
    updateDynamic: (dt, elapsed, playerPos) => {
      deptRegistry.update(dt, elapsed, playerPos);
    },
    onCustomAction: (action, payload) => {
      if (action === 'swing_enter' && payload) {
        deptRegistry.setSwingOccupied(payload, true);
        return;
      }
      if (action === 'swing_exit' && payload) {
        deptRegistry.setSwingOccupied(payload, false);
        return;
      }
      if (payload) {
        const res = deptRegistry.handleAction(payload);
        if (res) return res;
      }
      const res2 = deptRegistry.handleAction(action);
      if (res2) return res2;
    },
  };
}
