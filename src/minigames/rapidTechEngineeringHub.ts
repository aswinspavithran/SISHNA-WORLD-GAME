import * as THREE from 'three';

export type EngineeringActivityId =
  | 'hub'
  | 'mini_car'
  | 'robotic_arm_assembly'
  | 'robotic_arm_ik'
  | 'electronics'
  | 'rc_robot';

export interface EngineeringHubHandle {
  group: THREE.Group;
  isActive(): boolean;
  enter(camera: THREE.PerspectiveCamera, onExit: () => void, onXp?: (xp: number, reason: string) => void): void;
  exit(): void;
  selectActivity(id: EngineeringActivityId): void;
  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void;
  getDebugState(): Record<string, unknown>;
  dispose(): void;
}

const MINI_CAR_PARTS = [
  { id: 'chassis', name: 'Carbon Mini Chassis', detail: 'Base mounting frame on workbench' },
  { id: 'motors', name: 'Dual DC Motors & Mounts', detail: 'Rear-wheel drive brushed motors' },
  { id: 'axles', name: 'Axles & Suspension', detail: 'Front/rear steel axles & coil shocks' },
  { id: 'wheels', name: '4 Rubber Wheels & Tyres', detail: 'High-grip treaded RC tyres' },
  { id: 'servo', name: 'Steering Servo & Linkage', detail: 'Precision front steering mechanism' },
  { id: 'battery', name: '7.4V Li-Ion Battery Pack', detail: 'Rechargeable power pack + holder' },
  { id: 'esc_rx', name: 'ESC, Receiver & Wiring', detail: '2.4GHz RC telemetry & speed control' },
  { id: 'shell', name: 'Cobalt Blue Body Shell & LEDs', detail: 'Aerodynamic Rapid Tech shell + headlamps' },
];

const ARM_PARTS = [
  { id: 'base_plate', name: 'Steel Base Plate', detail: 'Heavy anchored mounting plate' },
  { id: 'turret', name: 'Rotating Turret Base (J1)', detail: '360° yaw servo turntable' },
  { id: 'shoulder', name: 'Shoulder Joint & Upper Link (J2)', detail: 'High-torque shoulder actuator' },
  { id: 'elbow', name: 'Elbow Joint & Forearm Link (J3)', detail: 'Articulated aluminum forearm' },
  { id: 'wrist', name: 'Wrist Pitch & End-Effector (J4)', detail: 'Precision end-effector mount' },
  { id: 'gripper', name: 'Parallel Jaw Gripper', detail: 'Servo-actuated pick-and-place fingers' },
  { id: 'controller', name: 'STM32 Controller & Power Wiring', detail: '6-DOF kinematics driver board' },
];

const CIRCUIT_CHALLENGES = [
  {
    id: 'led_basic',
    title: '1. Basic LED + Resistor Circuit',
    goal: 'Connect 5V Power → 220Ω Resistor → Green LED → Ground Rail.',
    steps: ['Insert 220Ω Resistor on Breadboard', 'Place Green LED (Anode to Resistor)', 'Connect Red +5V & Black GND Jumper Wires'],
  },
  {
    id: 'led_switch',
    title: '2. LED with Push-Button Switch',
    goal: 'Wire a tactile push-button switch in series to toggle the Blue LED.',
    steps: ['Mount Tactile Switch across Center Gap', 'Insert 220Ω Resistor & Blue LED', 'Connect Power + Switch + Ground Loop'],
  },
  {
    id: 'traffic_light',
    title: '3. 3-LED Traffic Light Controller',
    goal: 'Wire Red, Yellow & Green LEDs to microcontroller pins D2, D3, D4.',
    steps: ['Place Red, Yellow & Green LEDs', 'Attach 3x Current-Limiting Resistors', 'Connect Microcontroller Bus Wires'],
  },
  {
    id: 'sensor_motor',
    title: '4. Distance Sensor + DC Motor Driver',
    goal: 'Connect HC-SR04 Ultrasonic Sensor & L298N Motor Driver to drive the DC motor.',
    steps: ['Plug Ultrasonic Sensor into 5V/Trig/Echo', 'Wire L298N Motor Driver & DC Motor', 'Enable Power Supply Rail'],
  },
];

const RC_ROBOT_PARTS = [
  { id: 'r_chassis', name: '4WD Aluminum Rover Chassis', detail: 'Modular robotics platform' },
  { id: 'r_motors', name: '4x Geared Drive Motors', detail: 'High-torque differential drive' },
  { id: 'r_wheels', name: '4x Off-Road Grip Wheels', detail: 'All-surface robotics tyres' },
  { id: 'r_driver', name: 'L298N Motor Driver & Controller', detail: 'PWM motor speed controller' },
  { id: 'r_sensor', name: 'Ultrasonic Obstacle Sensor Head', detail: 'Real-time front obstacle detector' },
  { id: 'r_battery', name: 'Li-Ion Battery & Body Panels', detail: '11.1V power pack + Rapid Tech shell' },
];

export function createRapidTechEngineeringHub(): EngineeringHubHandle {
  const group = new THREE.Group();
  group.name = 'RapidTechEngineeringHub3D';
  group.visible = false;
  const ORIGIN = new THREE.Vector3(-600, 0, 600);
  group.position.copy(ORIGIN);

  // ==================== SHARED WORKSHOP STUDIO ====================
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.72, metalness: 0.12 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.45, metalness: 0.25 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x1a75e8, roughness: 0.25, metalness: 0.55 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf28b24, roughness: 0.32, metalness: 0.45 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, roughness: 0.24, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.55, metalness: 0.35 });
  const greenPcbMat = new THREE.MeshStandardMaterial({ color: 0x177040, roughness: 0.4, metalness: 0.15 });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.2, 16), floorMat);
  floor.position.set(0, -0.1, 0);
  group.add(floor);

  const keyLight = new THREE.PointLight(0xeef6ff, 4.2, 22);
  keyLight.position.set(2.5, 4.8, 3.2);
  group.add(keyLight);
  const accentLight = new THREE.PointLight(0x38b6ff, 2.2, 16);
  accentLight.position.set(-3.2, 3.2, -2.5);
  group.add(accentLight);

  const workbench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 2.2), benchMat);
  workbench.position.set(0, 0.85, 0);
  group.add(workbench);
  for (const lx of [-1.75, 1.75]) {
    for (const lz of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.85, 0.10), darkMat);
      leg.position.set(lx, 0.425, lz);
      group.add(leg);
    }
  }

  // ==================== 1. MINI CAR ASSEMBLY + RC TEST TRACK ====================
  const miniCarGroup = new THREE.Group();
  miniCarGroup.visible = false;
  group.add(miniCarGroup);

  const rcCarRoot = new THREE.Group();
  rcCarRoot.position.set(0, 0.92, 0);
  miniCarGroup.add(rcCarRoot);

  const carPartMeshes: THREE.Object3D[] = [];
  const pChassis = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 1.05), darkMat);
  pChassis.position.y = 0.09;
  const pMotors = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 12), metalMat);
  pMotors.rotation.z = Math.PI / 2;
  pMotors.position.set(0, 0.14, -0.32);
  const pAxles = new THREE.Group();
  for (const az of [-0.34, 0.34]) {
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.68, 10), metalMat);
    ax.rotation.z = Math.PI / 2;
    ax.position.set(0, 0.10, az);
    pAxles.add(ax);
  }
  const pWheels = new THREE.Group();
  const rcWheelMeshes: THREE.Mesh[] = [];
  for (const wx of [-0.34, 0.34]) {
    for (const wz of [-0.34, 0.34]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 16), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.12, wz);
      pWheels.add(w);
      rcWheelMeshes.push(w);
    }
  }
  const pServo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.14), blueMat);
  pServo.position.set(0, 0.16, 0.28);
  const pBattery = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.34), orangeMat);
  pBattery.position.set(0, 0.16, -0.04);
  const pEsc = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.16), greenPcbMat);
  pEsc.position.set(0, 0.22, 0.12);
  const pShell = new THREE.Group();
  const shellBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 1.12), blueMat);
  shellBody.position.y = 0.22;
  const shellCab = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.56), new THREE.MeshStandardMaterial({ color: 0x8ad4ff, transparent: true, opacity: 0.65, roughness: 0.1 }));
  shellCab.position.set(0, 0.36, -0.06);
  pShell.add(shellBody, shellCab);

  carPartMeshes.push(pChassis, pMotors, pAxles, pWheels, pServo, pBattery, pEsc, pShell);
  for (const m of carPartMeshes) {
    m.visible = false;
    rcCarRoot.add(m);
  }

  // Mini Car RC Track (shown during RC Test mode)
  const rcTrackGroup = new THREE.Group();
  rcTrackGroup.visible = false;
  miniCarGroup.add(rcTrackGroup);
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.82 });
  const trackPlane = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 7.5), trackMat);
  trackPlane.position.set(0, 0.04, 0);
  rcTrackGroup.add(trackPlane);
  // Cones & ramp on track
  for (const [cx, cz] of [[-2.6, -1.6], [2.6, -1.6], [-2.6, 1.6], [2.6, 1.6], [0, -2.4], [0, 2.4]]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 12), orangeMat);
    cone.position.set(cx, 0.25, cz);
    rcTrackGroup.add(cone);
  }
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 1.8), blueMat);
  ramp.position.set(2.8, 0.14, 0);
  ramp.rotation.x = 0.16;
  rcTrackGroup.add(ramp);

  // ==================== 2 & 3. ROBOTIC ARM ASSEMBLY + X/Y/Z IK CONTROL ====================
  const armGroup = new THREE.Group();
  armGroup.visible = false;
  group.add(armGroup);

  // Coordinate Grid & RGB Axis Arrows for IK workspace
  const gridHelper = new THREE.GridHelper(3.2, 16, 0x38b6ff, 0x2a3b52);
  gridHelper.position.set(0, 0.92, 0);
  armGroup.add(gridHelper);
  const xArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.93, 0), 1.1, 0xff4d4d);
  const yArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.93, 0), 1.1, 0x4dff88);
  const zArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0.93, 0), 1.1, 0x4da6ff);
  armGroup.add(xArrow, yArrow, zArrow);

  // Articulated 4-DOF Robotic Arm Hierarchy (L1 = 0.72m, L2 = 0.68m)
  const armBasePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 20), darkMat);
  armBasePlate.position.set(0, 0.95, 0);
  armGroup.add(armBasePlate);

  const j1Turret = new THREE.Group();
  j1Turret.position.set(0, 0.99, 0);
  armGroup.add(j1Turret);
  const turretMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.18, 18), orangeMat);
  turretMesh.position.y = 0.09;
  j1Turret.add(turretMesh);

  const j2Shoulder = new THREE.Group();
  j2Shoulder.position.set(0, 0.20, 0);
  j1Turret.add(j2Shoulder);
  const shoulderJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 14), darkMat);
  shoulderJoint.rotation.z = Math.PI / 2;
  const upperLink = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, 0.11), orangeMat);
  upperLink.position.y = 0.36;
  j2Shoulder.add(shoulderJoint, upperLink);

  const j3Elbow = new THREE.Group();
  j3Elbow.position.set(0, 0.72, 0);
  j2Shoulder.add(j3Elbow);
  const elbowJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 14), darkMat);
  elbowJoint.rotation.z = Math.PI / 2;
  const forearmLink = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.09), metalMat);
  forearmLink.position.y = 0.34;
  j3Elbow.add(elbowJoint, forearmLink);

  const j4Wrist = new THREE.Group();
  j4Wrist.position.set(0, 0.68, 0);
  j3Elbow.add(j4Wrist);
  const wristMount = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.12, 12), darkMat);
  j4Wrist.add(wristMount);

  const gripperGroup = new THREE.Group();
  gripperGroup.position.set(0, 0.08, 0);
  j4Wrist.add(gripperGroup);
  const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.05), blueMat);
  jawL.position.set(-0.06, 0.08, 0);
  const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.05), blueMat);
  jawR.position.set(0.06, 0.08, 0);
  gripperGroup.add(jawL, jawR);

  const armControllerBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.22), greenPcbMat);
  armControllerBox.position.set(-0.68, 0.97, -0.35);
  armGroup.add(armControllerBox);

  const armPartNodes: THREE.Object3D[] = [
    armBasePlate,
    turretMesh,
    j2Shoulder,
    j3Elbow,
    wristMount,
    gripperGroup,
    armControllerBox,
  ];

  // Pick-and-Place Target Object & Drop Pad
  const pickObject = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x664400, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  armGroup.add(pickObject);
  const dropPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.02, 18),
    new THREE.MeshStandardMaterial({ color: 0x2ce888, emissive: 0x16a85a, emissiveIntensity: 0.7 })
  );
  armGroup.add(dropPad);

  // ==================== 4. ELECTRONICS & CIRCUIT WORKSTATION ====================
  const elecGroup = new THREE.Group();
  elecGroup.visible = false;
  group.add(elecGroup);

  const breadboard = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.72), new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.55 }));
  breadboard.position.set(0, 0.94, 0);
  elecGroup.add(breadboard);

  const mcuBoard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.34), blueMat);
  mcuBoard.position.set(-0.98, 0.94, 0);
  elecGroup.add(mcuBoard);

  const ledMats = [
    new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff1c1c, emissiveIntensity: 0 }),
    new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xffb800, emissiveIntensity: 0 }),
    new THREE.MeshStandardMaterial({ color: 0x38e878, emissive: 0x18e060, emissiveIntensity: 0 }),
  ];
  const elecLeds: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), ledMats[i]);
    led.position.set(-0.22 + i * 0.22, 1.03, -0.08);
    elecGroup.add(led);
    elecLeds.push(led);
  }
  const elecMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.24, 14), metalMat);
  elecMotor.rotation.z = Math.PI / 2;
  elecMotor.position.set(0.95, 1.04, 0);
  elecGroup.add(elecMotor);

  // ==================== 5. RC ROBOT BUILDING + OBSTACLE COURSE ====================
  const rcRobotGroup = new THREE.Group();
  rcRobotGroup.visible = false;
  group.add(rcRobotGroup);

  const roverRoot = new THREE.Group();
  roverRoot.position.set(0, 0.92, 0);
  rcRobotGroup.add(roverRoot);

  const roverPartMeshes: THREE.Object3D[] = [];
  const rChassis = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.86), metalMat);
  rChassis.position.y = 0.12;
  const rMotors = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.10, 0.62), orangeMat);
  rMotors.position.y = 0.12;
  const rWheels = new THREE.Group();
  for (const wx of [-0.38, 0.38]) {
    for (const wz of [-0.28, 0.28]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.10, 14), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.14, wz);
      rWheels.add(w);
    }
  }
  const rDriver = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.26), greenPcbMat);
  rDriver.position.set(0, 0.21, -0.05);
  const rSensor = new THREE.Group();
  const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.10, 0.08), blueMat);
  sHead.position.set(0, 0.28, 0.38);
  rSensor.add(sHead);
  const rShell = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.72), blueMat);
  rShell.position.set(0, 0.25, -0.04);
  roverPartMeshes.push(rChassis, rMotors, rWheels, rDriver, rSensor, rShell);
  for (const m of roverPartMeshes) {
    m.visible = false;
    roverRoot.add(m);
  }

  const roverArenaGroup = new THREE.Group();
  roverArenaGroup.visible = false;
  rcRobotGroup.add(roverArenaGroup);
  const arenaFloor = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 7.5), trackMat);
  arenaFloor.position.set(0, 0.04, 0);
  roverArenaGroup.add(arenaFloor);
  const arenaObstacles: Array<{ x: number; z: number; r: number }> = [
    { x: -1.8, z: -1.4, r: 0.55 },
    { x: 1.9, z: -0.9, r: 0.55 },
    { x: -0.4, z: 1.5, r: 0.55 },
    { x: 2.5, z: 1.8, r: 0.55 },
  ];
  for (const obs of arenaObstacles) {
    const blk = new THREE.Mesh(new THREE.CylinderGeometry(obs.r * 0.75, obs.r * 0.75, 0.55, 14), orangeMat);
    blk.position.set(obs.x, 0.32, obs.z);
    roverArenaGroup.add(blk);
  }

  // ==================== RUNTIME STATE ====================
  let active = false;
  let exitCb: (() => void) | null = null;
  let xpCb: ((xp: number, reason: string) => void) | undefined;
  let uiRoot: HTMLDivElement | null = null;

  let activity: EngineeringActivityId = 'hub';
  let miniCarStep = 0;
  let miniCarTestMode = false;
  let rcCarPos = new THREE.Vector3(0, 0.08, 0);
  let rcCarYaw = 0;
  let rcCarSpeed = 0;

  let armAssemblyStep = 0;
  let armTargetX = 0.65;
  let armTargetY = 0.45;
  let armTargetZ = 0.25;
  let armGripperOpen = true;
  let armHoldingObj = false;
  let armOutOfReach = false;
  let armChallengeLevel = 1;
  let armScore = 0;
  let pickObjPos = new THREE.Vector3(0.65, 0.99, 0.35);
  let dropPadPos = new THREE.Vector3(-0.65, 0.93, 0.35);
  let curJ1 = 0;
  let curJ2 = 0.3;
  let curJ3 = 0.8;
  let curJ4 = 0.4;

  let circuitIdx = 0;
  let circuitStep = 0;
  let circuitPowered = false;

  let roverStep = 0;
  let roverTestMode = false;
  let roverPos = new THREE.Vector3(-3.2, 0.08, 0);
  let roverYaw = Math.PI / 2;
  let roverSpeed = 0;
  let roverObstacleDist = 3.5;

  let completedActivities = new Set<string>();
  let totalPoints = 0;
  let statusNote = 'Choose any Rapid Tech engineering station to begin!';
  const keys = new Set<string>();

  const onKeyDown = (e: KeyboardEvent) => {
    if (!active) return;
    keys.add(e.key.toLowerCase());
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.key.toLowerCase());
  };

  const ensureUiRoot = (): HTMLDivElement => {
    if (uiRoot && document.body.contains(uiRoot)) return uiRoot;
    const el = document.createElement('div');
    el.id = 'rapidtech-engineering-hub-ui';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:72;font-family:system-ui,-apple-system,sans-serif;';
    document.body.appendChild(el);
    uiRoot = el;
    return el;
  };

  const resetPickAndPlace = (level: number) => {
    armChallengeLevel = level;
    armHoldingObj = false;
    armGripperOpen = true;
    const presets = [
      { pick: [0.68, 0.99, 0.32], drop: [-0.68, 0.93, 0.32] },
      { pick: [0.55, 0.99, -0.52], drop: [-0.55, 0.93, 0.52] },
      { pick: [0.80, 0.99, 0.0], drop: [0.0, 0.93, 0.78] },
    ];
    const p = presets[(level - 1) % presets.length];
    pickObjPos.set(p.pick[0], p.pick[1], p.pick[2]);
    dropPadPos.set(p.drop[0], p.drop[1], p.drop[2]);
    pickObject.position.copy(pickObjPos);
    dropPad.position.copy(dropPadPos);
  };
  resetPickAndPlace(1);

  const syncVisibility = () => {
    workbench.visible = !miniCarTestMode && !roverTestMode;
    miniCarGroup.visible = activity === 'mini_car';
    rcTrackGroup.visible = activity === 'mini_car' && miniCarTestMode;
    armGroup.visible = activity === 'robotic_arm_assembly' || activity === 'robotic_arm_ik';
    pickObject.visible = activity === 'robotic_arm_ik';
    dropPad.visible = activity === 'robotic_arm_ik';
    elecGroup.visible = activity === 'electronics';
    rcRobotGroup.visible = activity === 'rc_robot';
    roverArenaGroup.visible = activity === 'rc_robot' && roverTestMode;

    for (let i = 0; i < carPartMeshes.length; i++) {
      carPartMeshes[i].visible = i < miniCarStep;
    }
    for (let i = 0; i < armPartNodes.length; i++) {
      armPartNodes[i].visible = activity === 'robotic_arm_ik' || i < armAssemblyStep;
    }
    for (let i = 0; i < roverPartMeshes.length; i++) {
      roverPartMeshes[i].visible = i < roverStep;
    }
  };

  const selectActivity = (id: EngineeringActivityId) => {
    activity = id;
    miniCarTestMode = false;
    roverTestMode = false;
    if (id === 'mini_car') {
      rcCarRoot.position.set(0, 0.92, 0);
      rcCarRoot.rotation.set(0, 0, 0);
      statusNote = 'Assemble all 8 Mini Car components, then launch the RC Test Track!';
    } else if (id === 'robotic_arm_assembly') {
      statusNote = 'Assemble all 7 Robotic Arm mechanical & electronic modules!';
    } else if (id === 'robotic_arm_ik') {
      armAssemblyStep = ARM_PARTS.length;
      statusNote = 'Control X/Y/Z axes with real IK! Move over the yellow cube, Close Gripper, transport to the green pad & Open Gripper.';
    } else if (id === 'electronics') {
      statusNote = 'Build and power 4 interactive breadboard & microcontroller circuits!';
    } else if (id === 'rc_robot') {
      roverRoot.position.set(0, 0.92, 0);
      roverRoot.rotation.set(0, 0, 0);
      statusNote = 'Assemble the 4WD RC Robot, then test it in the Obstacle Course!';
    } else {
      statusNote = 'Choose any Rapid Tech engineering station to begin!';
    }
    syncVisibility();
    renderUI();
  };

  const toggleArmGripper = () => {
    armGripperOpen = !armGripperOpen;
    // Compute current end-effector world position relative to ORIGIN
    const eeWorld = new THREE.Vector3();
    gripperGroup.getWorldPosition(eeWorld);
    eeWorld.sub(ORIGIN);

    if (!armGripperOpen && !armHoldingObj) {
      const d = eeWorld.distanceTo(pickObjPos);
      if (d < 0.36) {
        armHoldingObj = true;
        statusNote = '🤖 Object gripped! Move arm over the green Drop Pad and Open Gripper.';
      } else {
        statusNote = `Gripper closed (${d.toFixed(2)}m from object — move closer to pick up).`;
      }
    } else if (armGripperOpen && armHoldingObj) {
      armHoldingObj = false;
      const dDrop = Math.hypot(eeWorld.x - dropPadPos.x, eeWorld.z - dropPadPos.z);
      if (dDrop < 0.38) {
        armScore += 100;
        totalPoints += 100;
        completedActivities.add('robotic_arm_ik');
        xpCb?.(40, `Robotic Arm Pick & Place Level ${armChallengeLevel}`);
        statusNote = `🎉 Pick-and-Place Level ${armChallengeLevel} Complete! (+100 pts) Advancing to Level ${armChallengeLevel + 1}!`;
        resetPickAndPlace(armChallengeLevel + 1);
      } else {
        pickObjPos.set(eeWorld.x, 0.99, eeWorld.z);
        pickObject.position.copy(pickObjPos);
        statusNote = 'Released object — try dropping it directly onto the green pad!';
      }
    }
    renderUI();
  };

  const renderUI = () => {
    const root = ensureUiRoot();
    if (!active) {
      root.innerHTML = '';
      return;
    }

    let bodyHtml = '';
    if (activity === 'hub') {
      const cards: Array<{ id: EngineeringActivityId; icon: string; title: string; desc: string }> = [
        { id: 'mini_car', icon: '🏎️', title: '1. Mini Car Assembly + RC Track', desc: 'Build an 8-part RC mini car & drive it on the workshop test track.' },
        { id: 'robotic_arm_assembly', icon: '🦾', title: '2. Robotic Arm Assembly', desc: 'Construct a 6-DOF industrial robotic arm from base to gripper.' },
        { id: 'robotic_arm_ik', icon: '🎯', title: '3. Robotic Arm X/Y/Z IK Control', desc: 'Control X, Y, Z coordinates with real IK & solve Pick-and-Place challenges.' },
        { id: 'electronics', icon: '⚡', title: '4. Electronics & Circuit Lab', desc: 'Wire LEDs, switches, traffic lights & ultrasonic motor circuits on a breadboard.' },
        { id: 'rc_robot', icon: '🤖', title: '5. RC Robot + Obstacle Course', desc: 'Assemble a 4WD ultrasonic rover & navigate the obstacle arena.' },
      ];
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;padding:14px;border-radius:18px;background:rgba(12,18,36,0.92);border:1.5px solid rgba(56,182,255,0.6);backdrop-filter:blur(10px);pointer-events:auto;">
          ${cards
            .map(
              (c) => `
            <button class="interactive" data-eng-act="${c.id}" style="text-align:left;padding:12px;border-radius:14px;border:1.5px solid ${completedActivities.has(c.id) ? '#58e88c' : 'rgba(56,182,255,0.42)'};background:rgba(24,38,68,0.72);color:#fff;cursor:pointer;display:flex;flex-direction:column;gap:5px;">
              <div style="font-size:14px;font-weight:800;">${c.icon} ${c.title}</div>
              <div style="font-size:11.5px;color:#cfe2ff;line-height:1.35;">${c.desc}</div>
              ${completedActivities.has(c.id) ? `<span style="font-size:10px;font-weight:800;color:#9cf5be;">✓ COMPLETED</span>` : ''}
            </button>`
            )
            .join('')}
        </div>
      `;
    } else if (activity === 'mini_car') {
      const done = miniCarStep >= MINI_CAR_PARTS.length;
      const nextPart = MINI_CAR_PARTS[miniCarStep];
      bodyHtml = `
        <div style="padding:14px;border-radius:18px;background:rgba(12,18,36,0.92);border:1.5px solid rgba(56,182,255,0.6);color:#fff;pointer-events:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:15px;">🏎️ Mini Car Assembly (${miniCarStep}/${MINI_CAR_PARTS.length})${miniCarTestMode ? ' · RC TEST TRACK LIVE' : ''}</strong>
            <button class="interactive" id="eng-back-hub" style="padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">← Hub</button>
          </div>
          ${
            !done
              ? `<div style="font-size:12.5px;color:#dbeaff;margin-bottom:10px;">Next Part: <strong>${nextPart.name}</strong> — ${nextPart.detail}</div>
                 <button class="interactive" id="eng-car-attach" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #80d4ff;background:linear-gradient(135deg,#1268d6,#26a0f5);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🔧 ATTACH ${nextPart.name.toUpperCase()}</button>`
              : miniCarTestMode
                ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                     <span style="font-size:12.5px;color:#9cf5be;">🎮 Drive with <strong>WASD / Arrow Keys</strong> around the cones & ramp! Speed: ${Math.abs(rcCarSpeed * 12).toFixed(0)} km/h</span>
                     <button class="interactive" id="eng-car-stop-test" style="padding:8px 14px;border-radius:10px;border:1px solid #ffd89a;background:rgba(232,140,44,0.85);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">🔧 Back to Workbench</button>
                   </div>`
                : `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                     <button class="interactive" id="eng-car-start-test" style="flex:1;min-height:44px;border-radius:12px;border:1.5px solid #9cf5be;background:linear-gradient(135deg,#1e9e5e,#2ec97a);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🏁 LAUNCH RC TEST TRACK</button>
                     <button class="interactive" id="eng-car-reset" style="min-height:44px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.1);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Rebuild</button>
                   </div>`
          }
        </div>
      `;
    } else if (activity === 'robotic_arm_assembly') {
      const done = armAssemblyStep >= ARM_PARTS.length;
      const nextPart = ARM_PARTS[armAssemblyStep];
      bodyHtml = `
        <div style="padding:14px;border-radius:18px;background:rgba(12,18,36,0.92);border:1.5px solid rgba(242,139,36,0.65);color:#fff;pointer-events:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:15px;">🦾 Robotic Arm Assembly (${armAssemblyStep}/${ARM_PARTS.length})</strong>
            <button class="interactive" id="eng-back-hub" style="padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">← Hub</button>
          </div>
          ${
            !done
              ? `<div style="font-size:12.5px;color:#dbeaff;margin-bottom:10px;">Next Module: <strong>${nextPart.name}</strong> — ${nextPart.detail}</div>
                 <button class="interactive" id="eng-arm-attach" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #ffd08a;background:linear-gradient(135deg,#d96b1c,#f29b24);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🔩 MOUNT ${nextPart.name.toUpperCase()}</button>`
              : `<button class="interactive" id="eng-arm-launch-ik" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #9cf5be;background:linear-gradient(135deg,#1e9e5e,#2ec97a);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🎯 LAUNCH X/Y/Z AXIS IK CONTROL & PICK-AND-PLACE →</button>`
          }
        </div>
      `;
    } else if (activity === 'robotic_arm_ik') {
      bodyHtml = `
        <div style="padding:14px;border-radius:18px;background:rgba(12,18,36,0.94);border:1.5px solid rgba(56,182,255,0.65);color:#fff;pointer-events:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:14.5px;">🎯 Robotic Arm X/Y/Z IK Control · Level ${armChallengeLevel} · Score: ${armScore}</strong>
            <div style="display:flex;gap:6px;">
              <button class="interactive" id="eng-ik-home" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Home</button>
              <button class="interactive" id="eng-back-hub" style="padding:5px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">← Hub</button>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px;">
            <label style="font-size:11.5px;font-weight:800;color:#ff8080;">X: ${armTargetX.toFixed(2)}m
              <input class="interactive" id="ik-slider-x" type="range" min="-1.1" max="1.1" step="0.02" value="${armTargetX}" style="width:100%;" />
            </label>
            <label style="font-size:11.5px;font-weight:800;color:#80ffaa;">Y: ${armTargetY.toFixed(2)}m
              <input class="interactive" id="ik-slider-y" type="range" min="0.06" max="1.25" step="0.02" value="${armTargetY}" style="width:100%;" />
            </label>
            <label style="font-size:11.5px;font-weight:800;color:#80c4ff;">Z: ${armTargetZ.toFixed(2)}m
              <input class="interactive" id="ik-slider-z" type="range" min="-1.1" max="1.1" step="0.02" value="${armTargetZ}" style="width:100%;" />
            </label>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span style="font-size:11px;color:${armOutOfReach ? '#ff8080' : '#cfe2ff'};">${armOutOfReach ? '⚠️ Target outside arm reach — clamped to workspace!' : `Joints: J1 ${(curJ1 * 57.3).toFixed(0)}° · J2 ${(curJ2 * 57.3).toFixed(0)}° · J3 ${(curJ3 * 57.3).toFixed(0)}°`}</span>
            <button class="interactive" id="eng-ik-gripper" style="min-height:40px;padding:6px 16px;border-radius:10px;border:1.5px solid #ffd08a;background:${armGripperOpen ? 'linear-gradient(135deg,#1268d6,#26a0f5)' : 'linear-gradient(135deg,#d96b1c,#f29b24)'};color:#fff;font-size:12.5px;font-weight:900;cursor:pointer;">${armGripperOpen ? '🤏 CLOSE GRIPPER (PICK)' : '🖐️ OPEN GRIPPER (DROP)'}</button>
          </div>
        </div>
      `;
    } else if (activity === 'electronics') {
      const ch = CIRCUIT_CHALLENGES[circuitIdx];
      const nextStepLabel = ch.steps[circuitStep];
      bodyHtml = `
        <div style="padding:14px;border-radius:18px;background:rgba(12,18,36,0.92);border:1.5px solid rgba(72,224,132,0.65);color:#fff;pointer-events:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong style="font-size:14.5px;">⚡ ${ch.title} (${circuitStep}/${ch.steps.length})</strong>
            <button class="interactive" id="eng-back-hub" style="padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">← Hub</button>
          </div>
          <div style="font-size:12px;color:#cfe2ff;margin-bottom:10px;">${ch.goal}</div>
          ${
            !circuitPowered
              ? `<button class="interactive" id="eng-elec-wire" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #9cf5be;background:linear-gradient(135deg,#1a8f52,#2ec97a);color:#fff;font-size:13.5px;font-weight:900;cursor:pointer;">🔌 ${nextStepLabel.toUpperCase()}</button>`
              : `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                   <span style="font-size:12.5px;color:#9cf5be;font-weight:800;">✅ Circuit Powered! 5.0V · 22mA · Continuity Verified</span>
                   <button class="interactive" id="eng-elec-next" style="min-height:40px;padding:6px 16px;border-radius:10px;border:1.5px solid #ffe7a8;background:linear-gradient(135deg,#1268d6,#26a0f5);color:#fff;font-size:12.5px;font-weight:800;cursor:pointer;">Next Circuit Challenge →</button>
                 </div>`
          }
        </div>
      `;
    } else if (activity === 'rc_robot') {
      const done = roverStep >= RC_ROBOT_PARTS.length;
      const nextPart = RC_ROBOT_PARTS[roverStep];
      bodyHtml = `
        <div style="padding:14px;border-radius:18px;background:rgba(12,18,36,0.92);border:1.5px solid rgba(56,182,255,0.65);color:#fff;pointer-events:auto;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:15px;">🤖 RC Robot Builder (${roverStep}/${RC_ROBOT_PARTS.length})${roverTestMode ? ' · OBSTACLE COURSE LIVE' : ''}</strong>
            <button class="interactive" id="eng-back-hub" style="padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">← Hub</button>
          </div>
          ${
            !done
              ? `<div style="font-size:12.5px;color:#dbeaff;margin-bottom:10px;">Next Module: <strong>${nextPart.name}</strong> — ${nextPart.detail}</div>
                 <button class="interactive" id="eng-rover-attach" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #80d4ff;background:linear-gradient(135deg,#1268d6,#26a0f5);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🔧 INSTALL ${nextPart.name.toUpperCase()}</button>`
              : roverTestMode
                ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                     <span style="font-size:12.5px;color:#9cf5be;">🎮 Drive with <strong>WASD / Arrows</strong> · Ultrasonic Sensor: <strong>${roverObstacleDist.toFixed(1)}m</strong></span>
                     <button class="interactive" id="eng-rover-stop-test" style="padding:8px 14px;border-radius:10px;border:1px solid #ffd89a;background:rgba(232,140,44,0.85);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">🔧 Back to Bench</button>
                   </div>`
                : `<button class="interactive" id="eng-rover-start-test" style="width:100%;min-height:44px;border-radius:12px;border:1.5px solid #9cf5be;background:linear-gradient(135deg,#1e9e5e,#2ec97a);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">🏁 LAUNCH OBSTACLE COURSE TEST</button>`
          }
        </div>
      `;
    }

    root.innerHTML = `
      <div style="position:fixed;top:14px;left:14px;right:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;pointer-events:none;">
        <div style="pointer-events:auto;padding:10px 14px;border-radius:14px;background:rgba(12,18,36,0.9);border:1.5px solid rgba(56,182,255,0.65);color:#fff;backdrop-filter:blur(10px);">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#5ce1ff;">🤖 RAPID TECH · ENGINEERING MINI-GAME HUB</div>
          <div style="font-size:13px;font-weight:800;">Points: ${totalPoints} · Completed Stations: ${completedActivities.size}/5</div>
        </div>
        <button class="interactive" id="eng-exit-btn" style="pointer-events:auto;min-height:42px;padding:6px 14px;border-radius:10px;border:1.5px solid rgba(255,155,155,0.7);background:rgba(182,42,58,0.88);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">← Return to Rapid Tech</button>
      </div>

      <div style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);width:min(780px,95vw);display:flex;flex-direction:column;gap:8px;pointer-events:none;">
        <div style="align-self:center;padding:6px 14px;border-radius:999px;background:rgba(12,18,36,0.88);border:1px solid rgba(56,182,255,0.32);color:#9fe8ff;font-size:12px;font-weight:700;">${statusNote}</div>
        ${bodyHtml}
      </div>
    `;

    root.querySelector('#eng-exit-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      exit();
    });
    root.querySelector('#eng-back-hub')?.addEventListener('click', (e) => {
      e.stopPropagation();
      selectActivity('hub');
    });
    root.querySelectorAll<HTMLButtonElement>('[data-eng-act]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectActivity(btn.dataset.engAct as EngineeringActivityId);
      });
    });

    root.querySelector('#eng-car-attach')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniCarStep = Math.min(MINI_CAR_PARTS.length, miniCarStep + 1);
      if (miniCarStep === MINI_CAR_PARTS.length) {
        totalPoints += 80;
        completedActivities.add('mini_car');
        xpCb?.(35, 'Assembled Rapid Tech RC Mini Car');
        statusNote = '🎉 Mini Car Assembly Complete! Launch the RC Test Track to drive it!';
      }
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-car-reset')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniCarStep = 0;
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-car-start-test')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniCarTestMode = true;
      rcCarPos.set(-3.2, 0.08, 0);
      rcCarYaw = Math.PI / 2;
      rcCarSpeed = 0;
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-car-stop-test')?.addEventListener('click', (e) => {
      e.stopPropagation();
      miniCarTestMode = false;
      rcCarRoot.position.set(0, 0.92, 0);
      rcCarRoot.rotation.set(0, 0, 0);
      syncVisibility();
      renderUI();
    });

    root.querySelector('#eng-arm-attach')?.addEventListener('click', (e) => {
      e.stopPropagation();
      armAssemblyStep = Math.min(ARM_PARTS.length, armAssemblyStep + 1);
      if (armAssemblyStep === ARM_PARTS.length) {
        totalPoints += 90;
        completedActivities.add('robotic_arm_assembly');
        xpCb?.(35, 'Assembled 6-DOF Robotic Arm');
        statusNote = '🎉 Robotic Arm Complete! Unlocked X/Y/Z IK Control!';
      }
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-arm-launch-ik')?.addEventListener('click', (e) => {
      e.stopPropagation();
      selectActivity('robotic_arm_ik');
    });

    root.querySelector('#eng-ik-home')?.addEventListener('click', (e) => {
      e.stopPropagation();
      armTargetX = 0.55;
      armTargetY = 0.55;
      armTargetZ = 0.0;
      renderUI();
    });
    root.querySelector('#eng-ik-gripper')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleArmGripper();
    });
    root.querySelector<HTMLInputElement>('#ik-slider-x')?.addEventListener('input', (e) => {
      armTargetX = Number((e.target as HTMLInputElement).value);
    });
    root.querySelector<HTMLInputElement>('#ik-slider-y')?.addEventListener('input', (e) => {
      armTargetY = Number((e.target as HTMLInputElement).value);
    });
    root.querySelector<HTMLInputElement>('#ik-slider-z')?.addEventListener('input', (e) => {
      armTargetZ = Number((e.target as HTMLInputElement).value);
    });

    root.querySelector('#eng-elec-wire')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const ch = CIRCUIT_CHALLENGES[circuitIdx];
      circuitStep += 1;
      if (circuitStep >= ch.steps.length) {
        circuitPowered = true;
        totalPoints += 75;
        completedActivities.add('electronics');
        xpCb?.(30, `Completed Circuit: ${ch.title}`);
        statusNote = `⚡ ${ch.title} powered & verified!`;
      }
      renderUI();
    });
    root.querySelector('#eng-elec-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      circuitIdx = (circuitIdx + 1) % CIRCUIT_CHALLENGES.length;
      circuitStep = 0;
      circuitPowered = false;
      renderUI();
    });

    root.querySelector('#eng-rover-attach')?.addEventListener('click', (e) => {
      e.stopPropagation();
      roverStep = Math.min(RC_ROBOT_PARTS.length, roverStep + 1);
      if (roverStep === RC_ROBOT_PARTS.length) {
        totalPoints += 85;
        completedActivities.add('rc_robot');
        xpCb?.(35, 'Built 4WD Ultrasonic RC Robot');
        statusNote = '🎉 4WD RC Robot Built! Launch the Obstacle Course to test it!';
      }
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-rover-start-test')?.addEventListener('click', (e) => {
      e.stopPropagation();
      roverTestMode = true;
      roverPos.set(-3.4, 0.08, 0);
      roverYaw = Math.PI / 2;
      roverSpeed = 0;
      syncVisibility();
      renderUI();
    });
    root.querySelector('#eng-rover-stop-test')?.addEventListener('click', (e) => {
      e.stopPropagation();
      roverTestMode = false;
      roverRoot.position.set(0, 0.92, 0);
      roverRoot.rotation.set(0, 0, 0);
      syncVisibility();
      renderUI();
    });
  };

  const enter = (camera: THREE.PerspectiveCamera, onExit: () => void, onXp?: (xp: number, reason: string) => void) => {
    active = true;
    exitCb = onExit;
    xpCb = onXp;
    group.visible = true;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    selectActivity('hub');
    camera.position.set(ORIGIN.x + 2.6, ORIGIN.y + 2.4, ORIGIN.z + 3.2);
    camera.lookAt(ORIGIN.x, ORIGIN.y + 1.1, ORIGIN.z);
  };

  const exit = () => {
    if (!active) return;
    active = false;
    group.visible = false;
    keys.clear();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    if (uiRoot) uiRoot.innerHTML = '';
    const cb = exitCb;
    exitCb = null;
    cb?.();
  };

  const update = (dt: number, elapsed: number, camera: THREE.PerspectiveCamera) => {
    if (!active) return;
    const clampedDt = Math.min(dt, 0.05);

    // 1. Mini Car RC Test Track Physics
    if (activity === 'mini_car' && miniCarTestMode) {
      let thr = 0;
      let str = 0;
      if (keys.has('w') || keys.has('arrowup')) thr += 1;
      if (keys.has('s') || keys.has('arrowdown')) thr -= 1;
      if (keys.has('a') || keys.has('arrowleft')) str += 1;
      if (keys.has('d') || keys.has('arrowright')) str -= 1;
      rcCarSpeed = THREE.MathUtils.lerp(rcCarSpeed, thr * 4.8, Math.min(1, clampedDt * 5.0));
      if (Math.abs(rcCarSpeed) > 0.1) rcCarYaw += str * (rcCarSpeed >= 0 ? 1 : -1) * 2.4 * clampedDt;
      rcCarPos.x = THREE.MathUtils.clamp(rcCarPos.x + Math.sin(rcCarYaw) * rcCarSpeed * clampedDt, -4.6, 4.6);
      rcCarPos.z = THREE.MathUtils.clamp(rcCarPos.z + Math.cos(rcCarYaw) * rcCarSpeed * clampedDt, -3.2, 3.2);
      rcCarRoot.position.copy(rcCarPos);
      rcCarRoot.rotation.set(0, rcCarYaw, 0);
      for (const w of rcWheelMeshes) w.rotation.x += rcCarSpeed * clampedDt * 6.0;
      camera.position.lerp(new THREE.Vector3(ORIGIN.x, ORIGIN.y + 5.2, ORIGIN.z + 6.2), Math.min(1, clampedDt * 5));
      camera.lookAt(ORIGIN.x + rcCarPos.x * 0.4, ORIGIN.y + 0.3, ORIGIN.z + rcCarPos.z * 0.4);
      return;
    }

    // 2. RC Robot Obstacle Course Physics + Ultrasonic Sensor Distance
    if (activity === 'rc_robot' && roverTestMode) {
      let thr = 0;
      let str = 0;
      if (keys.has('w') || keys.has('arrowup')) thr += 1;
      if (keys.has('s') || keys.has('arrowdown')) thr -= 1;
      if (keys.has('a') || keys.has('arrowleft')) str += 1;
      if (keys.has('d') || keys.has('arrowright')) str -= 1;
      roverSpeed = THREE.MathUtils.lerp(roverSpeed, thr * 3.6, Math.min(1, clampedDt * 5.0));
      roverYaw += str * 2.1 * clampedDt;
      const nx = THREE.MathUtils.clamp(roverPos.x + Math.sin(roverYaw) * roverSpeed * clampedDt, -4.6, 4.6);
      const nz = THREE.MathUtils.clamp(roverPos.z + Math.cos(roverYaw) * roverSpeed * clampedDt, -3.2, 3.2);
      let blocked = false;
      let minObs = 5.0;
      for (const obs of arenaObstacles) {
        const d = Math.hypot(nx - obs.x, nz - obs.z);
        minObs = Math.min(minObs, Math.max(0.1, d - obs.r));
        if (d < obs.r + 0.42) blocked = true;
      }
      roverObstacleDist = minObs;
      if (!blocked) {
        roverPos.x = nx;
        roverPos.z = nz;
      }
      roverRoot.position.copy(roverPos);
      roverRoot.rotation.set(0, roverYaw, 0);
      camera.position.lerp(new THREE.Vector3(ORIGIN.x, ORIGIN.y + 5.2, ORIGIN.z + 6.2), Math.min(1, clampedDt * 5));
      camera.lookAt(ORIGIN.x + roverPos.x * 0.4, ORIGIN.y + 0.3, ORIGIN.z + roverPos.z * 0.4);
      return;
    }

    // 3. Analytic 3D Inverse Kinematics for Robotic Arm X/Y/Z Control
    if (activity === 'robotic_arm_ik') {
      const L1 = 0.72;
      const L2 = 0.68;
      const j1 = Math.atan2(armTargetX, armTargetZ);
      const planarR = Math.hypot(armTargetX, armTargetZ);
      const yRel = armTargetY - 0.27;
      const dist = Math.hypot(planarR, yRel);
      const maxReach = L1 + L2 - 0.04;
      armOutOfReach = dist > maxReach || dist < 0.16;
      const clampedD = THREE.MathUtils.clamp(dist, 0.18, maxReach);
      const cosElbow = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - clampedD * clampedD) / (2 * L1 * L2), -1, 1);
      const elbowAngle = Math.PI - Math.acos(cosElbow);
      const alpha = Math.atan2(yRel, Math.max(0.01, planarR));
      const cosBeta = THREE.MathUtils.clamp((L1 * L1 + clampedD * clampedD - L2 * L2) / (2 * L1 * clampedD), -1, 1);
      const shoulderAngle = Math.PI / 2 - (alpha + Math.acos(cosBeta));

      curJ1 = THREE.MathUtils.lerp(curJ1, j1, Math.min(1, clampedDt * 7.5));
      curJ2 = THREE.MathUtils.lerp(curJ2, shoulderAngle, Math.min(1, clampedDt * 7.5));
      curJ3 = THREE.MathUtils.lerp(curJ3, elbowAngle, Math.min(1, clampedDt * 7.5));
      curJ4 = THREE.MathUtils.lerp(curJ4, Math.PI - curJ2 - curJ3, Math.min(1, clampedDt * 7.5));

      j1Turret.rotation.y = curJ1;
      j2Shoulder.rotation.x = curJ2;
      j3Elbow.rotation.x = curJ3;
      j4Wrist.rotation.x = curJ4;

      const jawTarget = armGripperOpen ? 0.07 : 0.032;
      jawL.position.x = THREE.MathUtils.lerp(jawL.position.x, -jawTarget, Math.min(1, clampedDt * 10));
      jawR.position.x = THREE.MathUtils.lerp(jawR.position.x, jawTarget, Math.min(1, clampedDt * 10));

      if (armHoldingObj) {
        const ee = new THREE.Vector3();
        gripperGroup.getWorldPosition(ee);
        ee.sub(ORIGIN);
        pickObject.position.copy(ee);
      }
    }

    // 4. Electronics Circuit Animation (glowing LEDs + spinning DC motor)
    if (activity === 'electronics') {
      if (circuitPowered) {
        if (circuitIdx === 2) {
          // Traffic light cycle
          const phase = Math.floor(elapsed * 1.2) % 3;
          ledMats.forEach((m, i) => {
            m.emissiveIntensity = i === phase ? 3.2 : 0.05;
          });
        } else {
          ledMats.forEach((m, i) => {
            m.emissiveIntensity = i === (circuitIdx === 0 ? 2 : 0) ? 3.2 : 0.2;
          });
        }
        if (circuitIdx === 3) {
          elecMotor.rotation.x += clampedDt * 14;
        }
      } else {
        ledMats.forEach((m) => {
          m.emissiveIntensity = 0;
        });
      }
    }

    // Smooth workbench inspection orbit camera
    const orbitAngle = activity === 'hub' ? elapsed * 0.25 : 0.55;
    const camGoal = new THREE.Vector3(
      ORIGIN.x + Math.sin(orbitAngle) * 2.85,
      ORIGIN.y + 2.35,
      ORIGIN.z + Math.cos(orbitAngle) * 2.85
    );
    camera.position.lerp(camGoal, Math.min(1, clampedDt * 5.5));
    camera.lookAt(ORIGIN.x, ORIGIN.y + 1.15, ORIGIN.z);
  };

  return {
    group,
    isActive: () => active,
    enter,
    exit,
    selectActivity,
    update,
    getDebugState: () => ({
      active,
      activity,
      miniCarStep,
      miniCarTestMode,
      armAssemblyStep,
      armTarget: { x: armTargetX, y: armTargetY, z: armTargetZ },
      armChallengeLevel,
      armScore,
      circuitIdx,
      circuitPowered,
      roverStep,
      roverTestMode,
      completedActivities: Array.from(completedActivities),
      totalPoints,
    }),
    dispose() {
      exit();
      uiRoot?.remove();
      uiRoot = null;
    },
  };
}
