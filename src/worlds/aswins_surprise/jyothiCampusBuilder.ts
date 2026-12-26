import * as THREE from 'three';
import type { CampusMaterialLibrary } from './campusMaterials';
import {
  JYOTHI_ZONES,
  type AnimatedCampusDoor,
  type BuiltCampusWorld,
  type CampusBoxCollider,
  type CampusCircleCollider,
  type CampusInteractable,
  type CampusZoneDef,
} from './campusTypes';

export const JEC_FLOOR_HEIGHT = 4.2;
export const JEC_FLOOR_YS = [0.08, 4.28, 8.48, 12.68] as const;

export interface JyothiCanteenMenuItem {
  id: string;
  name: string;
  category: 'Breakfast & Meals' | 'Snacks' | 'Beverages';
  price: string;
  icon: string;
}

export const JYOTHI_CANTEEN_MENU: JyothiCanteenMenuItem[] = [
  { id: 'dosa', name: 'Masala Dosa & Sambar', category: 'Breakfast & Meals', price: '₹45', icon: '🥞' },
  { id: 'idli', name: 'Soft Idli & Chutney', category: 'Breakfast & Meals', price: '₹35', icon: '⚪' },
  { id: 'puttu', name: 'Puttu & Kadala Curry', category: 'Breakfast & Meals', price: '₹45', icon: '🍲' },
  { id: 'porotta', name: 'Kerala Porotta & Curry', category: 'Breakfast & Meals', price: '₹50', icon: '🫓' },
  { id: 'meals', name: 'Kerala Veg Meals', category: 'Breakfast & Meals', price: '₹65', icon: '🍛' },
  { id: 'biriyani', name: 'Malabar Biriyani', category: 'Breakfast & Meals', price: '₹95', icon: '🍚' },
  { id: 'sandwich', name: 'Grilled Veg Sandwich', category: 'Snacks', price: '₹40', icon: '🥪' },
  { id: 'puffs', name: 'Bakery Egg / Veg Puffs', category: 'Snacks', price: '₹20', icon: '🥐' },
  { id: 'samosa', name: 'Crispy Samosa (2 pcs)', category: 'Snacks', price: '₹20', icon: '🥟' },
  { id: 'cake', name: 'Fresh Plum / Sponge Cake', category: 'Snacks', price: '₹25', icon: '🍰' },
  { id: 'tea', name: 'Hot Kerala Chaaya (Tea)', category: 'Beverages', price: '₹12', icon: '☕' },
  { id: 'coffee', name: 'Filter Coffee', category: 'Beverages', price: '₹18', icon: '☕' },
  { id: 'lime', name: 'Fresh Lime Juice', category: 'Beverages', price: '₹20', icon: '🍋' },
  { id: 'juice', name: 'Fresh Mango / Watermelon Juice', category: 'Beverages', price: '₹40', icon: '🧃' },
  { id: 'water', name: 'Chilled Bottled Water', category: 'Beverages', price: '₹20', icon: '💧' },
];

function createKeralaSkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x286cb8) },
      uMid: { value: new THREE.Color(0x6db0e6) },
      uHorizon: { value: new THREE.Color(0xe6eadc) },
      uSun: { value: new THREE.Color(0xfff0c4) },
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
        vec3 sunDir = normalize(vec3(0.45, 0.42, 0.78));
        float g = pow(max(dot(d, sunDir), 0.0), 10.0);
        col += uSun * g * 0.42;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(420, 28, 18), mat);
}

export function buildJyothiCampusWorld(
  mats: CampusMaterialLibrary,
  interactables: CampusInteractable[],
  boxColliders: CampusBoxCollider[],
  circleColliders: CampusCircleCollider[]
): BuiltCampusWorld {
  const group = new THREE.Group();
  group.name = 'JyothiEngineeringCollegeCampus';

  const walkTargets: THREE.Object3D[] = [];
  const doors: AnimatedCampusDoor[] = [];

  // Sky dome
  group.add(createKeralaSkyDome());

  // ==================== 1. EXPANDED TERRAIN, ROADS & PARKING INFRASTRUCTURE ====================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 280), mats.grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  walkTargets.push(ground);

  const addSurface = (
    x: number,
    z: number,
    w: number,
    d: number,
    mat: THREE.Material = mats.asphaltMat,
    y = 0.03,
    thick = 0.06
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, thick, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
    walkTargets.push(m);
    return m;
  };

  // Main Entrance Road (Extreme Left Gate x=-112 -> East across campus to Playground & Boys Hostel x=+92)
  addSurface(-10, 48, 212, 9.5, mats.asphaltMat, 0.03);
  // Forecourt Promenade in front of Left / Central Bridge / Right Academic Buildings
  addSurface(0, 22, 98, 10.5, mats.paverMat, 0.04);
  // Central South connector from main road to Forecourt
  addSurface(0, 35, 11.5, 22, mats.paverMat, 0.04);
  // Extreme Left road to Ladies Hostel & Main Gate
  addSurface(-86, 18, 8.5, 62, mats.asphaltMat, 0.03);
  // Extreme Right road to Boys Hostel & Playground
  addSurface(64, 8, 8.5, 86, mats.asphaltMat, 0.03);
  // North service/pedestrian path around Amphitheatre
  addSurface(0, -64, 106, 6.5, mats.paverMat, 0.04);

  // Dedicated Vehicle Parking Plaza (South of Main Road: z = 54..66, never blocking entrances!)
  addSurface(2, 59, 72, 13.5, mats.asphaltMat, 0.03);
  // Painted parking bay markings (white stripes)
  for (let bx = -28; bx <= 32; bx += 5) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 5.4), mats.whitePlasterMat);
    line.position.set(bx, 0.07, 58.8);
    group.add(line);
  }
  // Pedestrian Zebra Crossings
  for (const zx of [-56, 0, 48]) {
    for (let s = -2; s <= 2; s++) {
      const zbar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.02, 3.6), mats.whitePlasterMat);
      zbar.position.set(zx + s * 1.25, 0.075, 48);
      group.add(zbar);
    }
  }

  // Helper: add wall + optional collider (colliders only active on ground floor y < 3.5 so upper floors are free)
  const addWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    colliderId?: string
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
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
    bgTop = '#1a365d',
    bgBottom = '#102442',
    border = '#f6d27a',
    text = '#ffffff'
  ) => {
    const smat = mats.createSignMaterial(lines, bgTop, bgBottom, border, text);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), smat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    group.add(mesh);
    return mesh;
  };

  const addSwingDoor = (
    id: string,
    label: string,
    x: number,
    yBase: number,
    z: number,
    width: number,
    rotY = 0,
    withCollider = false
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(x - Math.cos(rotY) * (width / 2), yBase, z + Math.sin(rotY) * (width / 2));
    pivot.rotation.y = rotY;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(width, 2.4, 0.10), mats.woodDarkMat);
    leaf.position.set(width / 2, 1.2, 0);
    leaf.castShadow = true;
    pivot.add(leaf);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 1.35, 0.12), mats.windowGlassMat);
    glass.position.set(width / 2, 1.4, 0);
    pivot.add(glass);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.16), mats.metalSteelMat);
    handle.position.set(width - 0.18, 1.05, 0);
    pivot.add(handle);
    group.add(pivot);

    const colId = `door_col_${id}`;
    if (withCollider) {
      boxColliders.push({
        id: colId,
        minX: x - width / 2,
        maxX: x + width / 2,
        minZ: z - 0.35,
        maxZ: z + 0.35,
        enabled: false,
      });
    }

    const door: AnimatedCampusDoor = {
      id,
      pivot,
      colliderId: colId,
      closedRotY: rotY,
      openRotY: rotY - Math.PI * 0.46,
      isOpen: true,
      currentRotY: rotY - Math.PI * 0.46,
    };
    pivot.rotation.y = door.currentRotY;
    doors.push(door);

    interactables.push({
      id: `toggle_${id}`,
      kind: 'door_toggle',
      label,
      actionVerb: 'Open / Close Door',
      position: new THREE.Vector3(x, yBase + 1.1, z + 0.9),
      radius: 2.5,
      doorId: id,
    });
  };

  const addBench = (id: string, label: string, x: number, y: number, z: number, rotY: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.10, 0.54), mats.woodDeskMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.40, 0.08), mats.woodDeskMat);
    back.position.set(0, 0.72, -0.23);
    g.add(back);
    for (const lx of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.46, 0.48), mats.darkFrameMat);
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
      position: new THREE.Vector3(x + fwdX * 0.6, y + 0.5, z + fwdZ * 0.6),
      radius: 2.3,
      seatPosition: new THREE.Vector3(x, y + 0.04, z),
      seatRotationY: rotY,
      exitPosition: new THREE.Vector3(x + fwdX * 1.15, y + 0.04, z + fwdZ * 1.15),
    });
  };

  // Helper: build one classroom interior (desks, chairs, teacher desk, board, ceiling fan, door, sign)
  const addClassroomProps = (
    cx: number,
    yBase: number,
    cz: number,
    roomTitle: string,
    deptId: string,
    facingSign: 1 | -1
  ) => {
    // Chalkboard / Display board
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.35, 0.08), mats.machineGreenMat);
    board.position.set(cx, yBase + 1.85, cz - facingSign * 2.75);
    group.add(board);
    // Teacher podium desk
    const tDesk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 0.68), mats.woodDarkMat);
    tDesk.position.set(cx, yBase + 0.39, cz - facingSign * 1.85);
    group.add(tDesk);
    // 2 rows × 2 student benches
    for (const rx of [-1.4, 1.4]) {
      for (const rz of [-0.4, 1.1]) {
        const sDesk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.56), mats.woodDeskMat);
        sDesk.position.set(cx + rx, yBase + 0.36, cz + facingSign * rz);
        group.add(sDesk);
      }
    }
    addSign(
      [roomTitle],
      cx,
      yBase + 2.85,
      cz + facingSign * 2.95,
      3.1,
      0.52,
      facingSign === 1 ? 0 : Math.PI,
      '#1e3a5f',
      '#102442',
      '#f6d27a',
      '#ffffff'
    );
    interactables.push({
      id: `jec_room_${roomTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      kind: 'board_write',
      label: roomTitle,
      actionVerb: 'Inspect Classroom',
      deptId,
      position: new THREE.Vector3(cx, yBase + 1.0, cz),
      radius: 3.0,
      xpReward: 15,
    });
  };

  // ==================== 2. LEFT-SIDE 4-FLOOR ACADEMIC DEPARTMENT BUILDING (x = -46..-16, z = -16..+16) ====================
  // 1F: EEE | 2F: Mechanical | 3F: Mechatronics | 4F: Robotics & AI (NO 4F bridge!)
  const leftFloors = [
    {
      floor: 1,
      y: JEC_FLOOR_YS[0],
      dept: 'ELECTRICAL & ELECTRONICS ENGG (EEE)',
      short: 'EEE',
      deptId: 'jec_eee_dept',
      rooms: ['EEE 1st Year Class', 'EEE 2nd Year Class', 'EEE 3rd Year Class', 'EEE 4th Year Class'],
    },
    {
      floor: 2,
      y: JEC_FLOOR_YS[1],
      dept: 'MECHANICAL ENGINEERING',
      short: 'MECH',
      deptId: 'jec_mech_dept',
      rooms: ['Mech 1st Year Class', 'Mech 2nd Year Class', 'Mech 3rd Year Class', 'Mech 4th Year Class'],
    },
    {
      floor: 3,
      y: JEC_FLOOR_YS[2],
      dept: 'MECHATRONICS ENGINEERING',
      short: 'MCT',
      deptId: 'jec_mechatronics_dept',
      rooms: ['MCT 1st Year Class', 'MCT 2nd Year Class', 'MCT 3rd Year Class', 'MCT 4th Year Class'],
    },
    {
      floor: 4,
      y: JEC_FLOOR_YS[3],
      dept: 'ROBOTICS & ARTIFICIAL INTELLIGENCE',
      short: 'RAI',
      deptId: 'jec_ai_dept',
      rooms: ['RAI 1st Year Class', 'RAI 2nd Year Class', 'RAI 3rd Year Class', 'RAI 4th Year Class'],
    },
  ];

  // Left building structural shell & terracotta roof (4 floors tall: 16.8m)
  addWall(-46.4, 8.4, 0, 0.7, 16.8, 32.8, mats.whitePlasterMat, 'jec_left_outer_w');
  addWall(-31, 8.4, -16.4, 30.8, 16.8, 0.7, mats.whitePlasterMat, 'jec_left_outer_n');
  // South front facade with wide ground entrance opening (x = -35..-27 open!)
  addWall(-41, 8.4, 16.4, 10.6, 16.8, 0.7, mats.whitePlasterMat, 'jec_left_outer_sw');
  addWall(-21.5, 8.4, 16.4, 10.6, 16.8, 0.7, mats.whitePlasterMat, 'jec_left_outer_se');
  // Upper front lintel above left entrance
  addWall(-31, 10.5, 16.4, 9.2, 12.6, 0.7, mats.whitePlasterMat);
  const leftRoof = new THREE.Mesh(new THREE.BoxGeometry(32.2, 1.1, 34.0), mats.terracottaRoofMat);
  leftRoof.position.set(-31, 17.3, 0);
  leftRoof.castShadow = true;
  group.add(leftRoof);
  addSwingDoor('jec_left_main_door', 'Left Academic Block Entrance', -31, 0.08, 16.4, 2.8, 0, false);

  // Exterior window bands on Left 4-Floor Building
  for (let fl = 0; fl < 4; fl++) {
    const wy = JEC_FLOOR_YS[fl] + 2.1;
    for (const wx of [-42, -36, -25, -19]) {
      const winF = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.45, 0.16), mats.windowGlassMat);
      winF.position.set(wx, wy, 16.8);
      group.add(winF);
    }
    // Floor slab
    const slab = addSurface(-31, 0, 30.4, 32.2, mats.corridorFloorMat, JEC_FLOOR_YS[fl], 0.16);
    slab.castShadow = fl > 0;

    const cfg = leftFloors[fl];
    // Department front-facing floor signage on inner east atrium face
    addSign(
      [`FLOOR ${cfg.floor} · ${cfg.dept}`, '4 YEAR CLASSROOMS · HOD · STAFF · TOILETS'],
      -15.9,
      cfg.y + 3.2,
      8.5,
      8.2,
      1.05,
      Math.PI / 2,
      '#1a365d',
      '#0f2442',
      '#f6d27a',
      '#ffffff'
    );
    // 4 Year-wise Classrooms (West bay: z = -11, -3.5, +4, +11.5)
    const roomZs = [-11.5, -4.0, 3.8, 11.4];
    for (let r = 0; r < 4; r++) {
      addClassroomProps(-37.5, cfg.y, roomZs[r], cfg.rooms[r], cfg.deptId, 1);
    }
    // HOD Room, Faculty/Staff Room, Notice Board & Toilets along East-North side (x = -22, z = -11..+12)
    addSign([`${cfg.short} HOD ROOM`], -21.5, cfg.y + 2.7, -11.5, 3.0, 0.55, 0, '#5a1e2e', '#3a101c', '#ffd888', '#fff');
    addSign([`${cfg.short} FACULTY & STAFF ROOM`], -21.5, cfg.y + 2.7, -4.5, 3.6, 0.55, 0, '#1e425e', '#10283c', '#ffd888', '#fff');
    addSign([`${cfg.short} NOTICE BOARD`, 'TIMETABLE · LABS · EXAMS'], -26.5, cfg.y + 1.8, 15.6, 2.4, 1.1, Math.PI, '#2c3e50', '#1a252f', '#f6d27a', '#fff');
    addSign([`FLOOR ${cfg.floor} TOILETS`, 'GENTS & LADIES'], -42.5, cfg.y + 2.5, -14.8, 2.6, 0.65, 0, '#2b4c5e', '#1b3240', '#bfe6ff', '#fff');

    interactables.push(
      {
        id: `jec_left_f${cfg.floor}_hod`,
        kind: 'dept_inspect',
        label: `${cfg.short} HOD Room (Floor ${cfg.floor})`,
        actionVerb: 'Visit HOD Room',
        deptId: cfg.deptId,
        position: new THREE.Vector3(-21.5, cfg.y + 1.0, -10.0),
        radius: 3.0,
        xpReward: 20,
      },
      {
        id: `jec_left_f${cfg.floor}_staff`,
        kind: 'dept_inspect',
        label: `${cfg.short} Faculty / Staff Room (Floor ${cfg.floor})`,
        actionVerb: 'Visit Staff Room',
        deptId: cfg.deptId,
        position: new THREE.Vector3(-21.5, cfg.y + 1.0, -3.0),
        radius: 3.0,
        xpReward: 15,
      },
      {
        id: `jec_left_f${cfg.floor}_toilets`,
        kind: 'wash_use',
        label: `Floor ${cfg.floor} Restrooms (Left Block)`,
        actionVerb: 'Use Washroom',
        position: new THREE.Vector3(-42.5, cfg.y + 1.0, -13.2),
        radius: 2.6,
      }
    );

    // Independent Left Staircase flight (x = -43.5, z = 0) connecting all 4 floors independently!
    if (fl < 3) {
      for (let st = 0; st < 12; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.42), mats.concreteMat);
        step.position.set(-43.6, cfg.y + 0.16 + st * (JEC_FLOOR_HEIGHT / 12), -2.4 + st * 0.42);
        step.receiveShadow = true;
        group.add(step);
      }
    }
    const nextFloor = fl < 3 ? fl + 2 : 1;
    interactables.push({
      id: `jec_left_stair_f${cfg.floor}`,
      kind: 'room_toggle',
      label: `Left Building Independent Staircase (Floor ${cfg.floor} → Floor ${nextFloor})`,
      actionVerb: fl < 3 ? `Climb to Floor ${nextFloor}` : 'Return to Floor 1',
      customActionId: `floor_teleport:left:${nextFloor}`,
      position: new THREE.Vector3(-42.2, cfg.y + 1.0, 2.8),
      radius: 3.0,
    });
  }

  // ==================== 3. RIGHT-SIDE 4-FLOOR ACADEMIC DEPARTMENT BUILDING (x = +16..+46, z = -16..+16) ====================
  // 1F: CSE 1st & 2nd Year | 2F: CSE 3rd & 4th Year | 3F: ECE | 4F: Civil (NO 4F bridge!)
  const rightFloors = [
    {
      floor: 1,
      y: JEC_FLOOR_YS[0],
      dept: 'COMPUTER SCIENCE ENGG (CSE · 1ST & 2ND YR)',
      short: 'CSE 1-2',
      deptId: 'jec_cse_dept',
      rooms: ['CSE 1st Year Class', 'CSE 2nd Year Class', 'CSE Basic Computing Lab', 'CSE Seminar Room'],
    },
    {
      floor: 2,
      y: JEC_FLOOR_YS[1],
      dept: 'COMPUTER SCIENCE ENGG (CSE · 3RD & 4TH YR)',
      short: 'CSE 3-4',
      deptId: 'jec_cse_dept',
      rooms: ['CSE 3rd Year Class', 'CSE 4th Year Class', 'CSE Project & Systems Lab', 'CSE Network Studio'],
    },
    {
      floor: 3,
      y: JEC_FLOOR_YS[2],
      dept: 'ELECTRONICS & COMMUNICATION ENGG (ECE)',
      short: 'ECE',
      deptId: 'jec_ece_dept',
      rooms: ['ECE 1st Year Class', 'ECE 2nd Year Class', 'ECE 3rd Year Class', 'ECE 4th Year Class'],
    },
    {
      floor: 4,
      y: JEC_FLOOR_YS[3],
      dept: 'CIVIL ENGINEERING',
      short: 'CIVIL',
      deptId: 'jec_civil_dept',
      rooms: ['Civil 1st Year Class', 'Civil 2nd Year Class', 'Civil 3rd Year Class', 'Civil 4th Year Class'],
    },
  ];

  addWall(46.4, 8.4, 0, 0.7, 16.8, 32.8, mats.whitePlasterMat, 'jec_right_outer_e');
  addWall(31, 8.4, -16.4, 30.8, 16.8, 0.7, mats.whitePlasterMat, 'jec_right_outer_n');
  addWall(41, 8.4, 16.4, 10.6, 16.8, 0.7, mats.whitePlasterMat, 'jec_right_outer_se');
  addWall(21.5, 8.4, 16.4, 10.6, 16.8, 0.7, mats.whitePlasterMat, 'jec_right_outer_sw');
  addWall(31, 10.5, 16.4, 9.2, 12.6, 0.7, mats.whitePlasterMat);
  const rightRoof = new THREE.Mesh(new THREE.BoxGeometry(32.2, 1.1, 34.0), mats.terracottaRoofMat);
  rightRoof.position.set(31, 17.3, 0);
  rightRoof.castShadow = true;
  group.add(rightRoof);
  addSwingDoor('jec_right_main_door', 'Right Academic Block Entrance', 31, 0.08, 16.4, 2.8, 0, false);

  for (let fl = 0; fl < 4; fl++) {
    const wy = JEC_FLOOR_YS[fl] + 2.1;
    for (const wx of [19, 25, 36, 42]) {
      const winF = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.45, 0.16), mats.windowGlassMat);
      winF.position.set(wx, wy, 16.8);
      group.add(winF);
    }
    const slab = addSurface(31, 0, 30.4, 32.2, mats.corridorFloorMat, JEC_FLOOR_YS[fl], 0.16);
    slab.castShadow = fl > 0;

    const cfg = rightFloors[fl];
    addSign(
      [`FLOOR ${cfg.floor} · ${cfg.dept}`, 'CLASSROOMS · HOD · STAFF · TOILETS'],
      15.9,
      cfg.y + 3.2,
      8.5,
      8.2,
      1.05,
      -Math.PI / 2,
      '#1a365d',
      '#0f2442',
      '#f6d27a',
      '#ffffff'
    );
    const roomZs = [-11.5, -4.0, 3.8, 11.4];
    for (let r = 0; r < 4; r++) {
      addClassroomProps(37.5, cfg.y, roomZs[r], cfg.rooms[r], cfg.deptId, 1);
    }
    addSign([`${cfg.short} HOD ROOM`], 21.5, cfg.y + 2.7, -11.5, 3.0, 0.55, 0, '#5a1e2e', '#3a101c', '#ffd888', '#fff');
    addSign([`${cfg.short} FACULTY & STAFF ROOM`], 21.5, cfg.y + 2.7, -4.5, 3.6, 0.55, 0, '#1e425e', '#10283c', '#ffd888', '#fff');
    addSign([`${cfg.short} NOTICE BOARD`, 'PROJECTS · EXAMS · EVENTS'], 26.5, cfg.y + 1.8, 15.6, 2.4, 1.1, Math.PI, '#2c3e50', '#1a252f', '#f6d27a', '#fff');
    addSign([`FLOOR ${cfg.floor} TOILETS`, 'GENTS & LADIES'], 42.5, cfg.y + 2.5, -14.8, 2.6, 0.65, 0, '#2b4c5e', '#1b3240', '#bfe6ff', '#fff');

    interactables.push(
      {
        id: `jec_right_f${cfg.floor}_hod`,
        kind: 'dept_inspect',
        label: `${cfg.short} HOD Room (Floor ${cfg.floor})`,
        actionVerb: 'Visit HOD Room',
        deptId: cfg.deptId,
        position: new THREE.Vector3(21.5, cfg.y + 1.0, -10.0),
        radius: 3.0,
        xpReward: 20,
      },
      {
        id: `jec_right_f${cfg.floor}_staff`,
        kind: 'dept_inspect',
        label: `${cfg.short} Faculty / Staff Room (Floor ${cfg.floor})`,
        actionVerb: 'Visit Staff Room',
        deptId: cfg.deptId,
        position: new THREE.Vector3(21.5, cfg.y + 1.0, -3.0),
        radius: 3.0,
        xpReward: 15,
      },
      {
        id: `jec_right_f${cfg.floor}_toilets`,
        kind: 'wash_use',
        label: `Floor ${cfg.floor} Restrooms (Right Block)`,
        actionVerb: 'Use Washroom',
        position: new THREE.Vector3(42.5, cfg.y + 1.0, -13.2),
        radius: 2.6,
      }
    );

    if (fl < 3) {
      for (let st = 0; st < 12; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.42), mats.concreteMat);
        step.position.set(43.6, cfg.y + 0.16 + st * (JEC_FLOOR_HEIGHT / 12), -2.4 + st * 0.42);
        step.receiveShadow = true;
        group.add(step);
      }
    }
    const nextFloor = fl < 3 ? fl + 2 : 1;
    interactables.push({
      id: `jec_right_stair_f${cfg.floor}`,
      kind: 'room_toggle',
      label: `Right Building Independent Staircase (Floor ${cfg.floor} → Floor ${nextFloor})`,
      actionVerb: fl < 3 ? `Climb to Floor ${nextFloor}` : 'Return to Floor 1',
      customActionId: `floor_teleport:right:${nextFloor}`,
      position: new THREE.Vector3(42.2, cfg.y + 1.0, 2.8),
      radius: 3.0,
    });
  }

  // ==================== 4. CENTRAL ACADEMIC BRIDGE BUILDING (1F, 2F, 3F BRIDGES ONLY — NO 4F BRIDGE!) ====================
  // Spans x = -16..+16, z = -4..+10 — physically linking Left & Right buildings on Floors 1, 2, and 3!
  for (let bFl = 0; bFl < 3; bFl++) {
    const by = JEC_FLOOR_YS[bFl];
    // Wide walkable bridge deck connecting Left & Right buildings seamlessly
    const deck = addSurface(0, 3, 33.2, 11.2, mats.corridorFloorMat, by, 0.22);
    deck.castShadow = bFl > 0;

    // Front & rear architectural safety railings on 2F and 3F bridges
    if (bFl > 0) {
      for (const rz of [-2.4, 8.4]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(32.4, 0.95, 0.14), mats.whitePlasterMat);
        rail.position.set(0, by + 0.55, rz);
        rail.castShadow = true;
        group.add(rail);
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(32.6, 0.08, 0.22), mats.metalSteelMat);
        topBar.position.set(0, by + 1.04, rz);
        group.add(topBar);
      }
    }

    // Bridge structural support columns
    for (const px of [-12, -5.5, 5.5, 12]) {
      for (const pz of [-2.2, 8.2]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, JEC_FLOOR_HEIGHT, 12), mats.whitePlasterMat);
        col.position.set(px, by + JEC_FLOOR_HEIGHT * 0.5, pz);
        col.castShadow = true;
        group.add(col);
      }
    }

    // Central Bridge Staircase connecting 1F <-> 2F <-> 3F
    if (bFl < 2) {
      for (let st = 0; st < 12; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.44), mats.concreteMat);
        step.position.set(0, by + 0.16 + st * (JEC_FLOOR_HEIGHT / 12), 1.0 + st * 0.44);
        step.receiveShadow = true;
        group.add(step);
      }
    }

    const targetFl = bFl < 2 ? bFl + 2 : 1;
    interactables.push({
      id: `jec_central_bridge_stair_f${bFl + 1}`,
      kind: 'room_toggle',
      label: `Central Bridge Staircase (Floor ${bFl + 1} Bridge → Floor ${targetFl} Bridge)`,
      actionVerb: bFl < 2 ? `Go up to Floor ${targetFl} Bridge` : 'Return to Ground Bridge',
      customActionId: `floor_teleport:center:${targetFl}`,
      position: new THREE.Vector3(0, by + 1.0, 6.2),
      radius: 3.0,
    });
  }

  // Bridge Roof sits cleanly atop Floor 3 (Y = 12.68) — visually proving NO 4th-floor bridge exists!
  const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(32.8, 0.55, 12.0), mats.whitePlasterMat);
  bridgeRoof.position.set(0, JEC_FLOOR_YS[3] + 0.1, 3);
  bridgeRoof.castShadow = true;
  group.add(bridgeRoof);

  // Iconic Central Pediment & Orange JYOTHI ENGINEERING COLLEGE Signboard
  const pedRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 4), mats.terracottaRoofMat);
  pedRoof.rotation.y = Math.PI / 4;
  pedRoof.scale.set(1.25, 1, 0.72);
  pedRoof.position.set(0, JEC_FLOOR_YS[3] + 2.0, 4.5);
  pedRoof.castShadow = true;
  group.add(pedRoof);

  addSign(
    ['JYOTHI ENGINEERING COLLEGE', 'CENTRAL ACADEMIC BRIDGE · CHERUTHURUTHY'],
    0,
    5.4,
    9.2,
    13.6,
    1.75,
    0,
    '#e86a1f',
    '#c84e10',
    '#fff2dc',
    '#ffffff'
  );
  addSign(
    ['1F–3F CONNECTING BRIDGES · INDEPENDENT 4F BLOCKS'],
    0,
    9.6,
    9.1,
    11.8,
    0.88,
    0,
    '#1a365d',
    '#0f2442',
    '#f6d27a',
    '#ffffff'
  );

  // Interactive Campus Directory Kiosk in Central Bridge Ground Atrium
  const dirStand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.36), mats.navySignMat);
  dirStand.position.set(-4.8, 0.88, 6.8);
  group.add(dirStand);
  addSign(['CAMPUS DIRECTORY', 'LEFT 4F · BRIDGE · RIGHT 4F'], -4.8, 1.38, 7.02, 2.4, 0.72, 0);
  interactables.push({
    id: 'jec_atrium_directory',
    kind: 'directory_open',
    label: 'Jyothi Campus Department Directory',
    actionVerb: 'Open Directory',
    position: new THREE.Vector3(-4.8, 1.0, 8.2),
    radius: 3.0,
    xpReward: 15,
  });

  // ==================== 5. ADMINISTRATIVE BLOCK & LARGE INTERACTIVE CANTEEN BELOW IT ====================
  // Placed cleanly on front-left plaza (x = -24, z = 34) so front view of Bridge stays iconic!
  const admX = -24;
  const admZ = 34;
  // Ground floor: Large Open Interactive College Canteen (26m × 14m)
  addSurface(admX, admZ, 26, 14, mats.corridorFloorMat, 0.08);
  addWall(admX - 12.7, 2.2, admZ, 0.5, 4.4, 13.6, mats.creamWallMat, 'jec_can_w');
  addWall(admX, 2.2, admZ - 6.7, 25.4, 4.4, 0.5, mats.creamWallMat, 'jec_can_n');
  // Upper floor directly above Canteen: Administrative Block (Principal, Admissions, Accounts)
  const adminUpper = new THREE.Mesh(new THREE.BoxGeometry(26.6, 4.4, 14.4), mats.whitePlasterMat);
  adminUpper.position.set(admX, 6.5, admZ);
  adminUpper.castShadow = true;
  group.add(adminUpper);
  const adminRoof = new THREE.Mesh(new THREE.BoxGeometry(27.6, 0.7, 15.4), mats.terracottaRoofMat);
  adminRoof.position.set(admX, 9.0, admZ);
  adminRoof.castShadow = true;
  group.add(adminRoof);
  for (const wx of [-8, -2.5, 2.5, 8]) {
    const awin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 0.16), mats.windowGlassMat);
    awin.position.set(admX + wx, 6.6, admZ + 7.25);
    group.add(awin);
  }
  addSign(
    ['ADMINISTRATIVE BLOCK', 'PRINCIPAL · ADMISSIONS · ACCOUNTS'],
    admX,
    8.2,
    admZ + 7.35,
    11.2,
    1.15,
    0,
    '#1a365d',
    '#0e2240',
    '#f6d27a',
    '#ffffff'
  );
  addSign(
    ['JYOTHI COLLEGE CANTEEN', 'DOSA · IDLI · PUTTU · BIRIYANI · TEA · JUICE'],
    admX,
    3.9,
    admZ + 7.2,
    12.0,
    1.05,
    0,
    '#1f6f36',
    '#134a23',
    '#fff0b8',
    '#ffffff'
  );

  // Canteen Food-Serving Counter, Glass Display, Kitchen Hatch, Water Cooler & Wash Area
  const canCounter = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.05, 1.3), mats.woodDarkMat);
  canCounter.position.set(admX - 3.0, 0.56, admZ - 4.4);
  group.add(canCounter);
  const displayCase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.75, 0.8), mats.windowGlassMat);
  displayCase.position.set(admX + 0.4, 1.45, admZ - 4.4);
  group.add(displayCase);
  addSign(
    ['MENU: DOSA ₹45 · PUTTU ₹45 · POROTTA ₹50', 'BIRIYANI ₹95 · PUFFS ₹20 · TEA ₹12 · LIME ₹20'],
    admX - 3.0,
    2.9,
    admZ - 6.3,
    9.4,
    1.15,
    0,
    '#163b22',
    '#0d2816',
    '#ffe28a',
    '#ffffff'
  );
  // Water cooler & handwash basin on east end of canteen
  const waterCooler = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.45, 0.8), mats.metalSteelMat);
  waterCooler.position.set(admX + 10.6, 0.76, admZ - 5.2);
  group.add(waterCooler);
  const washBasin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.88, 0.7), mats.whitePlasterMat);
  washBasin.position.set(admX + 10.6, 0.48, admZ - 2.6);
  group.add(washBasin);

  // 8 Dining Tables + Chairs inside the Large Canteen
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const tx = admX - 8.6 + col * 5.4;
      const tz = admZ - 0.6 + row * 4.2;
      const table = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 1.25), mats.woodDeskMat);
      table.position.set(tx, 0.42, tz);
      table.castShadow = true;
      group.add(table);
      for (const czOff of [-0.95, 0.95]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.46, 0.42), mats.darkFrameMat);
        chair.position.set(tx, 0.25, tz + czOff);
        group.add(chair);
      }
      if (row === 0 && col < 2) {
        interactables.push({
          id: `jec_canteen_table_${row}_${col}`,
          kind: 'sit',
          label: `Canteen Dining Table ${col + 1}`,
          actionVerb: 'Sit & Eat',
          position: new THREE.Vector3(tx, 0.7, tz + 1.0),
          radius: 2.4,
          seatPosition: new THREE.Vector3(tx, 0.12, tz + 0.92),
          seatRotationY: Math.PI,
          exitPosition: new THREE.Vector3(tx, 0.10, tz + 1.75),
        });
      }
    }
  }

  interactables.push(
    {
      id: 'jec_canteen_order',
      kind: 'canteen_snack',
      label: 'Jyothi College Canteen Counter & Menu',
      actionVerb: 'View Menu & Order Food',
      position: new THREE.Vector3(admX - 3.0, 1.0, admZ - 2.6),
      radius: 3.6,
      xpReward: 20,
    },
    {
      id: 'jec_canteen_water',
      kind: 'water_drink',
      label: 'Canteen Drinking Water Cooler',
      actionVerb: 'Drink Water',
      position: new THREE.Vector3(admX + 9.4, 1.0, admZ - 5.0),
      radius: 2.5,
    },
    {
      id: 'jec_canteen_wash',
      kind: 'wash_use',
      label: 'Canteen Handwash Area',
      actionVerb: 'Wash Hands',
      position: new THREE.Vector3(admX + 9.4, 1.0, admZ - 2.4),
      radius: 2.5,
    }
  );

  // ==================== 6. EXTREME LEFT: MAIN COLLEGE ENTRANCE GATE & LADIES HOSTEL ====================
  // Main Entrance Gate at x = -108, z = 48
  const gateX = -108;
  const gateZ = 48;
  for (const gz of [gateZ - 6.2, gateZ + 6.2]) {
    addWall(gateX, 3.4, gz, 1.8, 6.8, 1.8, mats.whitePlasterMat, `jec_gate_pillar_${gz}`);
  }
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 14.6), mats.whitePlasterMat);
  gateArch.position.set(gateX, 6.8, gateZ);
  gateArch.castShadow = true;
  group.add(gateArch);
  addSign(
    ['JYOTHI ENGINEERING COLLEGE', 'MAIN ENTRANCE GATE · ESTD. 2002'],
    gateX + 1.2,
    6.9,
    gateZ,
    12.2,
    1.5,
    Math.PI / 2,
    '#e86a1f',
    '#b8450c',
    '#fff2dc',
    '#ffffff'
  );
  // Security Cabin at Main Gate
  addWall(gateX + 3.2, 1.6, gateZ - 8.8, 4.2, 3.2, 3.6, mats.creamWallMat, 'jec_security_cabin');
  addSign(['SECURITY CABIN'], gateX + 3.2, 3.5, gateZ - 6.9, 3.4, 0.55, 0);
  interactables.push({
    id: 'jec_main_gate_security',
    kind: 'dept_inspect',
    label: 'Main Gate Security Desk',
    actionVerb: 'Check In at Gate',
    position: new THREE.Vector3(gateX + 4.8, 1.0, gateZ - 6.2),
    radius: 3.4,
    xpReward: 15,
  });

  // Ladies Hostel at Extreme Left (x = -86, z = -16, clearly separated from Academic Blocks)
  const lhX = -86;
  const lhZ = -16;
  addSurface(lhX, lhZ, 24, 16, mats.corridorFloorMat, 0.08);
  addWall(lhX - 11.7, 5.4, lhZ, 0.6, 10.8, 15.6, mats.creamWallMat, 'jec_lh_w');
  addWall(lhX + 11.7, 5.4, lhZ, 0.6, 10.8, 15.6, mats.creamWallMat, 'jec_lh_e');
  addWall(lhX, 5.4, lhZ - 7.7, 23.6, 10.8, 0.6, mats.creamWallMat, 'jec_lh_n');
  addWall(lhX - 7.0, 5.4, lhZ + 7.7, 9.6, 10.8, 0.6, mats.creamWallMat, 'jec_lh_sw');
  addWall(lhX + 7.0, 5.4, lhZ + 7.7, 9.6, 10.8, 0.6, mats.creamWallMat, 'jec_lh_se');
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(16.5, 3.6, 4), mats.terracottaRoofMat);
  lhRoof.rotation.y = Math.PI / 4;
  lhRoof.scale.set(1.25, 1, 0.78);
  lhRoof.position.set(lhX, 12.6, lhZ);
  lhRoof.castShadow = true;
  group.add(lhRoof);
  addSign(
    ['LADIES HOSTEL', 'RECEPTION · WARDEN OFFICE · RESIDENTIAL BLOCK'],
    lhX,
    4.8,
    lhZ + 8.15,
    10.4,
    1.2,
    0,
    '#6a2654',
    '#441636',
    '#ffd8ee',
    '#ffffff'
  );
  // Warden Reception Desk inside Ladies Hostel ground foyer
  const lhDesk = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.05, 1.1), mats.woodDarkMat);
  lhDesk.position.set(lhX, 0.56, lhZ + 2.2);
  group.add(lhDesk);
  addSwingDoor('jec_ladies_hostel_door', 'Ladies Hostel Main Entrance', lhX, 0.08, lhZ + 7.7, 2.6, 0, false);
  interactables.push({
    id: 'jec_ladies_hostel_reception',
    kind: 'dept_inspect',
    label: 'Ladies Hostel Warden & Reception',
    actionVerb: 'Visit Reception',
    position: new THREE.Vector3(lhX, 1.0, lhZ + 4.4),
    radius: 3.4,
    xpReward: 20,
  });
  addBench('jec_lh_bench', 'Ladies Hostel Courtyard Bench', lhX - 5.5, 0.04, lhZ + 11.2, 0);

  // ==================== 7. EXTREME RIGHT: BOYS HOSTEL & SPACIOUS SPORTS PLAYGROUND ====================
  const bhX = 86;
  const bhZ = -22;
  addSurface(bhX, bhZ, 26, 16, mats.corridorFloorMat, 0.08);
  addWall(bhX - 12.7, 5.4, bhZ, 0.6, 10.8, 15.6, mats.creamWallMat, 'jec_bh_w');
  addWall(bhX + 12.7, 5.4, bhZ, 0.6, 10.8, 15.6, mats.creamWallMat, 'jec_bh_e');
  addWall(bhX, 5.4, bhZ - 7.7, 25.6, 10.8, 0.6, mats.creamWallMat, 'jec_bh_n');
  addWall(bhX - 7.5, 5.4, bhZ + 7.7, 10.6, 10.8, 0.6, mats.creamWallMat, 'jec_bh_sw');
  addWall(bhX + 7.5, 5.4, bhZ + 7.7, 10.6, 10.8, 0.6, mats.creamWallMat, 'jec_bh_se');
  const bhRoof = new THREE.Mesh(new THREE.ConeGeometry(17.5, 3.6, 4), mats.terracottaRoofMat);
  bhRoof.rotation.y = Math.PI / 4;
  bhRoof.scale.set(1.25, 1, 0.78);
  bhRoof.position.set(bhX, 12.6, bhZ);
  bhRoof.castShadow = true;
  group.add(bhRoof);
  addSign(
    ['BOYS HOSTEL', 'RECEPTION · COMMON ROOM · RESIDENTIAL BLOCK'],
    bhX,
    4.8,
    bhZ + 8.15,
    10.4,
    1.2,
    0,
    '#1a3a5e',
    '#0e243e',
    '#b8e0ff',
    '#ffffff'
  );
  addSwingDoor('jec_boys_hostel_door', 'Boys Hostel Main Entrance', bhX, 0.08, bhZ + 7.7, 2.6, 0, false);
  interactables.push({
    id: 'jec_boys_hostel_reception',
    kind: 'dept_inspect',
    label: 'Boys Hostel Reception & Common Room',
    actionVerb: 'Visit Boys Hostel',
    position: new THREE.Vector3(bhX, 1.0, bhZ + 4.4),
    radius: 3.4,
    xpReward: 20,
  });
  addBench('jec_hostel_bench', 'Boys Hostel Courtyard Bench', bhX - 5.5, 0.04, bhZ + 11.2, 0);

  // Spacious Sports Playground at Extreme Right (x = +92, z = +20, 38m × 48m)
  const pgX = 92;
  const pgZ = 20;
  addSurface(pgX, pgZ, 38, 48, mats.lawnBrightMat, 0.04);
  // White football pitch boundary lines & center circle
  const pitchOutline = [
    [pgX, pgZ - 21, 32, 0.25],
    [pgX, pgZ + 21, 32, 0.25],
    [pgX - 16, pgZ, 0.25, 42],
    [pgX + 16, pgZ, 0.25, 42],
    [pgX, pgZ, 32, 0.22],
  ];
  for (const [lx, lz, lw, ld] of pitchOutline) {
    const ln = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.02, ld), mats.whitePlasterMat);
    ln.position.set(lx, 0.08, lz);
    group.add(ln);
  }
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.45, 28), mats.whitePlasterMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.set(pgX, 0.085, pgZ);
  group.add(centerCircle);
  // Football Goalposts (North & South ends)
  for (const gz of [pgZ - 21, pgZ + 21]) {
    for (const gx of [pgX - 3.4, pgX + 3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8), mats.whitePlasterMat);
      post.position.set(gx, 1.25, gz);
      group.add(post);
    }
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.8, 8), mats.whitePlasterMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(pgX, 2.48, gz);
    group.add(crossbar);
  }
  // Spectator Bleacher Seating on west side of Playground
  for (let t = 0; t < 3; t++) {
    const tier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45 + t * 0.42, 18), mats.concreteMat);
    tier.position.set(pgX - 20.5 - t * 1.1, 0.22 + t * 0.21, pgZ);
    group.add(tier);
  }
  addSign(
    ['JYOTHI SPORTS PLAYGROUND', 'FOOTBALL · CRICKET · ATHLETICS'],
    pgX - 18.8,
    3.6,
    pgZ + 12,
    7.4,
    1.1,
    Math.PI / 2,
    '#1b5e2e',
    '#103d1d',
    '#ffe082',
    '#ffffff'
  );
  interactables.push({
    id: 'jec_playground_field',
    kind: 'equipment_use',
    label: 'Jyothi College Sports Playground',
    actionVerb: 'Join Sports Ground',
    position: new THREE.Vector3(pgX - 12, 0.8, pgZ),
    radius: 4.5,
    xpReward: 25,
  });

  // ==================== 8. REAR/UPPER BEHIND 2F BRIDGE: STAGE & TIERED AMPHITHEATRE ====================
  const stageZ = -26;
  // Raised Event Performance Stage visually & spatially connected behind the 2F bridge!
  const stageDeck = addSurface(0, stageZ, 18, 9.5, mats.woodDeskMat, 0.55, 1.1);
  stageDeck.castShadow = true;
  // Side steps up onto stage
  for (const sx of [-10.2, 10.2]) {
    for (let st = 0; st < 4; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 1.6), mats.concreteMat);
      step.position.set(sx + (sx < 0 ? -st * 0.35 : st * 0.35), 0.12 + (3 - st) * 0.24, stageZ);
      group.add(step);
    }
  }
  // Stage Backdrop Wall, Lighting Truss & Speakers
  const stageBackdrop = new THREE.Mesh(new THREE.BoxGeometry(16.8, 5.2, 0.45), mats.navySignMat);
  stageBackdrop.position.set(0, 3.6, stageZ + 4.4);
  group.add(stageBackdrop);
  addSign(
    ['JYOTHI OPEN-AIR STAGE & AMPHITHEATRE', 'ARTS · TECH FEST · CULTURAL EVENTS'],
    0,
    4.6,
    stageZ + 4.05,
    11.8,
    1.4,
    Math.PI,
    '#2c1a54',
    '#180d34',
    '#ffd878',
    '#ffffff'
  );
  for (const sx of [-7.6, 7.6]) {
    const speaker = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.9), mats.darkFrameMat);
    speaker.position.set(sx, 2.2, stageZ + 2.6);
    group.add(speaker);
  }
  // Microphone stand center stage
  const micStand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 8), mats.metalSteelMat);
  micStand.position.set(0, 1.85, stageZ - 2.2);
  group.add(micStand);

  // Large Tiered Amphitheatre rising behind/above the Stage (7 semi-circular rows)
  for (let tier = 0; tier < 7; tier++) {
    const r = 10.5 + tier * 2.4;
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r + 0.6, 0.55, 36, 1, false, Math.PI * 0.62, Math.PI * 0.76),
      tier % 2 === 0 ? mats.concreteMat : mats.lawnBrightMat
    );
    ring.position.set(0, 0.30 + tier * 0.52, stageZ - 1.5);
    ring.receiveShadow = true;
    group.add(ring);
  }
  interactables.push(
    {
      id: 'jec_amphi_stage',
      kind: 'stage_event',
      label: 'Jyothi Open-Air Performance Stage',
      actionVerb: 'Start Stage Spotlight',
      position: new THREE.Vector3(0, 1.1, stageZ),
      radius: 4.5,
      xpReward: 30,
    },
    {
      id: 'jec_amphi_seat',
      kind: 'sit',
      label: 'Amphitheatre Tiered Seating',
      actionVerb: 'Sit in Amphitheatre',
      position: new THREE.Vector3(0, 0.9, stageZ - 12.2),
      radius: 3.6,
      seatPosition: new THREE.Vector3(0, 0.65, stageZ - 12.4),
      seatRotationY: 0,
      exitPosition: new THREE.Vector3(0, 0.08, stageZ - 9.2),
    }
  );

  // ==================== 9. PARKING & ROAD SIGNAGE + INSTANCED KERALA TREES ====================
  addSign(['STUDENT 2-WHEELER & CYCLE PARKING'], -16, 2.4, 65.5, 7.6, 0.9, Math.PI, '#1d4066', '#102640', '#9ce6ff', '#fff');
  addSign(['CAMPUS BUGGY & CAR PARKING'], 18, 2.4, 65.5, 7.2, 0.9, Math.PI, '#1d4066', '#102640', '#ffe49c', '#fff');
  addSign(['CAMPUS SPEED LIMIT · 20 KM/H'], -60, 2.4, 42.5, 5.2, 0.85, 0, '#7a1c1c', '#4c1010', '#ffd888', '#fff');

  // Cheruthuruthy Forest Backdrop Hills (North)
  for (let i = -4; i <= 4; i++) {
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(34 + (Math.abs(i) % 2) * 8, 22 + (4 - Math.abs(i)) * 4, 9),
      mats.leafMat
    );
    hill.position.set(i * 34, 9, -112 - (Math.abs(i) % 2) * 10);
    group.add(hill);
  }

  // Instanced Kerala Campus Trees (placed cleanly outside roads, parking, buildings & playground)
  const treeCoords: Array<[number, number, number]> = [
    [-64, 34, 1.2], [-66, 10, 1.25], [-66, -34, 1.3], [-102, 16, 1.3], [-104, -18, 1.35],
    [-46, 62, 1.2], [-34, 70, 1.15], [40, 62, 1.2], [54, 40, 1.2], [56, -42, 1.35],
    [116, 36, 1.3], [116, 4, 1.3], [114, -30, 1.35], [-46, -48, 1.35], [-26, -68, 1.35],
    [26, -68, 1.35], [46, -48, 1.35], [14, 32, 1.1], [32, 32, 1.15], [48, 26, 1.2],
  ];
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.6, 7);
  const crownGeo = new THREE.DodecahedronGeometry(2.6, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mats.leafMat, treeCoords.length);
  trunks.castShadow = true;
  crowns.castShadow = true;
  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 2.3 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 5.4 * sc, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
    circleColliders.push({ id: `jec_tree_${i}`, x: tx, z: tz, radius: 0.65 * sc });
  });
  group.add(trunks, crowns);

  // Track active floor level for smooth multi-floor walking across 1F–4F + bridges
  let currentFloorIdx = 0;

  const sampleWalkableY = (x: number, z: number): number | null => {
    if (x < -122 || x > 122 || z < -86 || z > 84) return null;
    // Left 4F Building footprint
    if (x >= -46 && x <= -16 && z >= -16 && z <= 16) {
      return JEC_FLOOR_YS[currentFloorIdx];
    }
    // Right 4F Building footprint
    if (x >= 16 && x <= 46 && z >= -16 && z <= 16) {
      return JEC_FLOOR_YS[currentFloorIdx];
    }
    // Central Academic Bridge footprint (1F, 2F, 3F only — NO 4F bridge!)
    if (x > -16 && x < 16 && z >= -3 && z <= 9) {
      if (currentFloorIdx === 3) {
        // 4th floor has no connecting bridge!
        return null;
      }
      return JEC_FLOOR_YS[currentFloorIdx];
    }
    // Outside academic buildings, ground level
    if (currentFloorIdx > 0) {
      currentFloorIdx = 0;
    }
    // Raised stage deck
    if (Math.abs(x) <= 9.2 && z >= stageZ - 4.8 && z <= stageZ + 4.8) {
      return 1.1;
    }
    return 0.08;
  };

  const getZoneInfo = (x: number, z: number): CampusZoneDef => {
    const byId = (id: string) => JYOTHI_ZONES.find((zn) => zn.id === id) ?? JYOTHI_ZONES[0];
    if (x < -68 && z < 20) return byId('jec_ladies_hostel');
    if (x < -94 && z >= 20) return byId('jec_main_gate');
    if (x > 68 && z < -4) return byId('jec_hostels');
    if (x > 68 && z >= -4) return byId('jec_playground');
    if (x >= -38 && x <= -10 && z >= 26 && z <= 43) return byId('jec_canteen_gardens');
    if (z < -18 && Math.abs(x) < 30) return byId('jec_amphitheatre');
    if (x >= -46 && x <= -16 && z >= -16 && z <= 16) {
      if (currentFloorIdx === 0) return byId('jec_eee_dept');
      if (currentFloorIdx === 1) return byId('jec_mech_dept');
      if (currentFloorIdx === 2) return byId('jec_mechatronics_dept');
      return byId('jec_ai_dept');
    }
    if (x >= 16 && x <= 46 && z >= -16 && z <= 16) {
      if (currentFloorIdx <= 1) return byId('jec_cse_dept');
      if (currentFloorIdx === 2) return byId('jec_ece_dept');
      return byId('jec_civil_dept');
    }
    return byId('jec_main_block');
  };

  return {
    group,
    zones: JYOTHI_ZONES,
    walkTargets,
    doors,
    sampleWalkableY,
    getZoneInfo,
    bounds: { minX: -122, maxX: 122, minZ: -86, maxZ: 84 },
    defaultAerialTarget: new THREE.Vector3(0, 6, 4),
    defaultAerialDist: 128,
    maxAerialDist: 210,
    navCellSize: 2.0,
    onCustomAction(action: string, payload?: string) {
      if (payload?.startsWith('floor_teleport:')) {
        const parts = payload.split(':');
        const targetFloor = Number(parts[2] ?? '1');
        currentFloorIdx = THREE.MathUtils.clamp(targetFloor - 1, 0, 3);
        const wing = parts[1];
        if (wing === 'center' && currentFloorIdx > 2) currentFloorIdx = 2;
        return `Moved to Floor ${currentFloorIdx + 1} (${wing === 'left' ? 'Left Academic Block' : wing === 'right' ? 'Right Academic Block' : 'Central Academic Bridge'})`;
      }
      if (action === 'canteen_snack' && payload) {
        const item = JYOTHI_CANTEEN_MENU.find((m) => m.id === payload);
        if (item) {
          return `Ordered ${item.icon} ${item.name} (${item.price})! Enjoy your meal at any canteen table.`;
        }
      }
      return undefined;
    },
  };
}
