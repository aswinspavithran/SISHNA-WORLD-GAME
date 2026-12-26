import * as THREE from 'three';
import type { CampusMaterialLibrary } from './campusMaterials';
import type {
  AnimatedCampusDoor,
  CampusBoxCollider,
  CampusCircleCollider,
  CampusInteractable,
} from './campusTypes';

export type GectDeptKey = 'ece' | 'cse' | 'production' | 'chemical' | 'eee' | 'mechanical' | 'civil';

export interface GectDepartmentSpec {
  key: GectDeptKey;
  zoneId: string;
  name: string;
  shortName: string;
  subtitle: string;
  x: number;
  z: number;
  wallAccentMat?: 'white' | 'cream';
  westLabTitle: string;
  eastLabTitle: string;
  westExperimentLabel: string;
  eastExperimentLabel: string;
  westExperimentFeedback: string[];
  eastExperimentFeedback: string[];
}

export interface DepartmentDynamicState {
  interiorGroups: Array<{ group: THREE.Group; cx: number; cz: number }>;
  fans: Array<{ id: string; blades: THREE.Object3D; on: boolean; speed: number }>;
  lightStrips: Array<{ id: string; meshes: THREE.Mesh[]; on: boolean }>;
  swings: Array<{
    id: string;
    pivot: THREE.Group;
    seatAnchor: THREE.Object3D;
    phase: number;
    amplitude: number;
    targetAmplitude: number;
    occupied: boolean;
  }>;
  waterStreams: Array<{ id: string; mesh: THREE.Mesh; timer: number }>;
  labRotors: Array<{ id: string; mesh: THREE.Object3D; axis: 'x' | 'y' | 'z'; activeTimer: number; baseSpeed: number }>;
  cupboardDoors: Array<{ id: string; pivot: THREE.Group; isOpen: boolean; currentRot: number }>;
  boardStates: Map<string, { written: boolean; chalkOverlay: THREE.Mesh }>;
  experimentStep: Map<string, number>;
  handleAction(actionId: string): string | null;
  setSwingOccupied(swingId: string, occupied: boolean): void;
  update(dt: number, elapsed: number, playerPos?: THREE.Vector3): void;
}

export function createDepartmentDynamicRegistry(): DepartmentDynamicState {
  const interiorGroups: DepartmentDynamicState['interiorGroups'] = [];
  const fans: DepartmentDynamicState['fans'] = [];
  const lightStrips: DepartmentDynamicState['lightStrips'] = [];
  const swings: DepartmentDynamicState['swings'] = [];
  const waterStreams: DepartmentDynamicState['waterStreams'] = [];
  const labRotors: DepartmentDynamicState['labRotors'] = [];
  const cupboardDoors: DepartmentDynamicState['cupboardDoors'] = [];
  const boardStates = new Map<string, { written: boolean; chalkOverlay: THREE.Mesh }>();
  const experimentStep = new Map<string, number>();

  const actionHandlers = new Map<string, () => string>();

  const registry: DepartmentDynamicState & { registerAction: (id: string, fn: () => string) => void } = {
    interiorGroups,
    fans,
    lightStrips,
    swings,
    waterStreams,
    labRotors,
    cupboardDoors,
    boardStates,
    experimentStep,
    registerAction(id: string, fn: () => string) {
      actionHandlers.set(id, fn);
    },
    handleAction(actionId: string): string | null {
      const fn = actionHandlers.get(actionId);
      if (fn) return fn();
      return null;
    },
    setSwingOccupied(swingId: string, occupied: boolean) {
      const sw = swings.find((s) => s.id === swingId);
      if (sw) {
        sw.occupied = occupied;
        sw.targetAmplitude = occupied ? 0.42 : 0.05;
      }
    },
    update(dt: number, elapsed: number, playerPos?: THREE.Vector3) {
      // Distance-based LOD culling for detailed department interiors (zero lights inside -> zero recompiles)
      if (playerPos) {
        for (let i = 0; i < interiorGroups.length; i++) {
          const entry = interiorGroups[i];
          const dist = Math.hypot(playerPos.x - entry.cx, playerPos.z - entry.cz);
          entry.group.visible = dist < 145;
        }
      }

      // Rotating ceiling fans
      for (let i = 0; i < fans.length; i++) {
        const f = fans[i];
        const targetSpd = f.on ? 7.5 : 0;
        f.speed = THREE.MathUtils.lerp(f.speed, targetSpd, Math.min(1, dt * 3.5));
        if (f.speed > 0.02) {
          f.blades.rotation.y += f.speed * dt;
        }
      }

      // Interactive tree swings pendulum physics
      for (let i = 0; i < swings.length; i++) {
        const sw = swings[i];
        sw.amplitude = THREE.MathUtils.lerp(sw.amplitude, sw.targetAmplitude, Math.min(1, dt * 2.4));
        sw.phase += dt * (sw.occupied ? 2.25 : 1.35);
        sw.pivot.rotation.x = Math.sin(sw.phase) * sw.amplitude;
      }

      // Animated water purifier & washbasin streams
      for (let i = 0; i < waterStreams.length; i++) {
        const ws = waterStreams[i];
        if (ws.timer > 0) {
          ws.timer = Math.max(0, ws.timer - dt);
          ws.mesh.visible = ws.timer > 0;
          ws.mesh.scale.x = 0.88 + Math.sin(elapsed * 22 + i) * 0.14;
        }
      }

      // Animated lab machinery rotors (motors, CNC spindles, lathes, process gauges)
      for (let i = 0; i < labRotors.length; i++) {
        const lr = labRotors[i];
        if (lr.activeTimer > 0) {
          lr.activeTimer = Math.max(0, lr.activeTimer - dt);
        }
        const spd = lr.activeTimer > 0 ? lr.baseSpeed * 4.5 : lr.baseSpeed;
        if (spd > 0.01) {
          lr.mesh.rotation[lr.axis] += spd * dt;
        }
      }

      // Smooth cupboard doors
      for (let i = 0; i < cupboardDoors.length; i++) {
        const cd = cupboardDoors[i];
        const target = cd.isOpen ? -1.45 : 0;
        cd.currentRot = THREE.MathUtils.lerp(cd.currentRot, target, Math.min(1, dt * 8));
        cd.pivot.rotation.y = cd.currentRot;
      }
    },
  };

  return registry;
}

export const GECT_DEPARTMENTS: GectDepartmentSpec[] = [
  {
    key: 'ece',
    zoneId: 'gec_ece_dept',
    name: 'ECE DEPARTMENT',
    shortName: 'ECE',
    subtitle: 'ELECTRONICS & COMMUNICATION ENGINEERING',
    x: 116,
    z: -124,
    westLabTitle: 'ELECTRONICS & DIGITAL CIRCUITS LAB',
    eastLabTitle: 'COMMUNICATION & MICROPROCESSOR LAB',
    westExperimentLabel: 'ECE Oscilloscope & Function Generator',
    eastExperimentLabel: 'ECE Communication & Microcontroller Rig',
    westExperimentFeedback: [
      'Oscilloscope active: 1 kHz Sine Wave · 5.0 Vpp locked cleanly on Channel 1.',
      'Function Generator switched to 4.5 kHz Square Wave · Digital gate timing verified.',
      'Regulated Power Supply measured +5.00 V / +12.00 V across breadboard circuit.',
    ],
    eastExperimentFeedback: [
      'AM/FM Communication Trainer tuned: Carrier 455 kHz · Modulation Index 0.65.',
      'Microcontroller Board flashing LED sequence & SPI waveform output verified.',
      'Spectrum Analyzer displaying clean baseband & sideband signal peaks.',
    ],
  },
  {
    key: 'cse',
    zoneId: 'gec_cse_dept',
    name: 'CSE DEPARTMENT',
    shortName: 'CSE',
    subtitle: 'COMPUTER SCIENCE & ENGINEERING',
    x: 38,
    z: -124,
    westLabTitle: 'PROGRAMMING & SOFTWARE DEV LAB',
    eastLabTitle: 'COMPUTER NETWORKS & DATABASE LAB',
    westExperimentLabel: 'CSE Programming Workstation',
    eastExperimentLabel: 'CSE Network Switch & Server Rack',
    westExperimentFeedback: [
      'CSE Terminal booted: Compiled C++ & Python algorithms — all test cases passed.',
      'Database SQL Lab query executed: 1,240 records indexed in 4.2 ms.',
      'Software Dev IDE running live simulation with zero syntax errors.',
    ],
    eastExperimentFeedback: [
      'Network Switch diagnostic: All 24 Gigabit LAN ports active · 0.4 ms ping.',
      'Router packet-routing table verified across campus VLANs.',
      'Department Server Rack status: CPU 28% · Cooling nominal.',
    ],
  },
  {
    key: 'production',
    zoneId: 'gec_production_dept',
    name: 'PRODUCTION ENGINEERING',
    shortName: 'PRODUCTION',
    subtitle: 'MANUFACTURING, CNC & METROLOGY',
    x: -40,
    z: -124,
    westLabTitle: 'CNC & MANUFACTURING PROCESSES LAB',
    eastLabTitle: 'METROLOGY & CAD/CAM LAB',
    westExperimentLabel: 'Production CNC Machining Centre',
    eastExperimentLabel: 'Production Metrology & CAD Station',
    westExperimentFeedback: [
      'CNC Spindle spinning at 2,400 RPM: Precision aluminum gear contour demo complete.',
      'Toolpath simulation verified with 0.01 mm dimensional tolerance.',
      'Automated feed cycle complete — manufactured component ready for inspection.',
    ],
    eastExperimentFeedback: [
      'Digital Vernier & Micrometer inspection: Tolerance ±0.005 mm within spec.',
      'CAD/CAM Workstation rendering 3D assembly and G-code toolpaths.',
      'Quality-Control surface roughness profile checked and logged.',
    ],
  },
  {
    key: 'chemical',
    zoneId: 'gec_chemical_dept',
    name: 'CHEMICAL ENGINEERING',
    shortName: 'CHEMICAL',
    subtitle: 'PROCESS CONTROL, FLUID & HEAT TRANSFER',
    x: -120,
    z: -158,
    westLabTitle: 'CHEMICAL PROCESS & DISTILLATION LAB',
    eastLabTitle: 'FLUID MECHANICS & HEAT TRANSFER LAB',
    westExperimentLabel: 'Chemical Distillation & Process Rig',
    eastExperimentLabel: 'Chemical Fluid & Heat-Exchanger Rig',
    westExperimentFeedback: [
      'Safe Process Demo: Distillation column reflux ratio stabilized at 2.4 : 1.',
      'Process Control Valve adjusted: Flow rate 1.8 L/min · Temperature 68°C.',
      'Titration & pH sensor simulation recorded neutral pH 7.02.',
    ],
    eastExperimentFeedback: [
      'Shell-and-Tube Heat Exchanger: Steady ΔT = 18.4°C across counter-flow tubes.',
      'Fluid Mechanics Venturimeter demo: Reynolds number 4,800 (turbulent flow).',
      'Pump head & pressure drop curve logged safely on lab console.',
    ],
  },
  {
    key: 'eee',
    zoneId: 'gec_eee_dept',
    name: 'EEE DEPARTMENT',
    shortName: 'EEE',
    subtitle: 'ELECTRICAL & ELECTRONICS ENGINEERING',
    x: 194,
    z: -124,
    westLabTitle: 'ELECTRICAL MACHINES LAB',
    eastLabTitle: 'POWER SYSTEMS & CONTROL LAB',
    westExperimentLabel: 'EEE Induction Motor & Transformer Rig',
    eastExperimentLabel: 'EEE Switchgear & Control Panel',
    westExperimentFeedback: [
      '3-Phase Induction Motor energized: Rotor spinning smoothly at 1,460 RPM.',
      'Transformer Open-Circuit Test: 230 V primary · Core loss measured cleanly.',
      'DC Shunt Generator terminal voltage regulated at 220.0 V.',
    ],
    eastExperimentFeedback: [
      'Switchgear Control Panel online: 3-Phase line voltage 415 V · Current 4.2 A.',
      'Power Electronics Inverter firing angle adjusted — clean sinusoidal output.',
      'Control Systems PID step-response stabilized with minimal overshoot.',
    ],
  },
  {
    key: 'mechanical',
    zoneId: 'gec_mech_dept',
    name: 'MECHANICAL ENGINEERING',
    shortName: 'MECHANICAL',
    subtitle: 'THERMAL, FLUID & MACHINE TOOLS',
    x: -218,
    z: -66,
    westLabTitle: 'MACHINE TOOLS & MATERIAL TESTING LAB',
    eastLabTitle: 'THERMAL & FLUID ENGINEERING LAB',
    westExperimentLabel: 'Mechanical Lathe & Material Tester',
    eastExperimentLabel: 'Mechanical Thermal & Fluid Rig',
    westExperimentFeedback: [
      'Centre Lathe spindle demo active: 900 RPM turning cycle verified safely.',
      'Universal Testing Machine: Mild steel tensile stress-strain curve recorded.',
      'Milling workbench & gear train backlash measured within tolerance.',
    ],
    eastExperimentFeedback: [
      'Thermal Engineering Rig: Steam pressure 3.2 bar · Efficiency 34.8%.',
      'Pelton Wheel Turbine demo: Flow velocity steady at 6.4 m/s.',
      'Internal Combustion Test Bed diagnostics logged smoothly.',
    ],
  },
  {
    key: 'civil',
    zoneId: 'gec_civil_dept',
    name: 'CIVIL ENGINEERING',
    shortName: 'CIVIL',
    subtitle: 'CONCRETE, SURVEYING & STRUCTURAL LAB',
    x: -322,
    z: -66,
    westLabTitle: 'CONCRETE & STRUCTURAL ENGG LAB',
    eastLabTitle: 'SURVEYING & SOIL MECHANICS LAB',
    westExperimentLabel: 'Civil Concrete Compression Tester',
    eastExperimentLabel: 'Civil Total Station & Soil Apparatus',
    westExperimentFeedback: [
      'Concrete Cube Compression Test: M30 grade reached 34.6 MPa compressive strength.',
      'Truss Bridge Structural Model load deflection measured at 1.2 mm.',
      'Steel reinforcement bar bend & tensile inspection complete.',
    ],
    eastExperimentFeedback: [
      'Total Station Survey locked: Bearing 142°18′ · Distance 48.62 m recorded.',
      'Soil Mechanics Triaxial & Sieve Analysis: Shear strength parameters logged.',
      'Auto-Level benchmark elevation verified across campus datum.',
    ],
  },
];

export function buildCompleteDepartment(
  spec: GectDepartmentSpec,
  parent: THREE.Group,
  mats: CampusMaterialLibrary,
  interactables: CampusInteractable[],
  boxColliders: CampusBoxCollider[],
  circleColliders: CampusCircleCollider[],
  walkTargets: THREE.Object3D[],
  doors: AnimatedCampusDoor[],
  registry: DepartmentDynamicState & { registerAction?: (id: string, fn: () => string) => void }
): void {
  const { x: cx, z: cz, key } = spec;
  const W = 54;
  const D = 34;
  const H_GROUND = 4.6;
  const H_TOTAL = 12.6; // 3-story Kerala engineering block exterior

  const wallMat = spec.wallAccentMat === 'cream' ? mats.creamWallMat : mats.whitePlasterMat;

  // Shared helpers
  const addBox = (
    target: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    colliderId?: string,
    castShadow = false
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    target.add(mesh);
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
    target: THREE.Group,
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
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), smat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    target.add(mesh);
    return mesh;
  };

  const addDoor = (
    target: THREE.Group,
    doorId: string,
    label: string,
    hx: number,
    hz: number,
    doorW: number,
    orientation: 'ew' | 'ns',
    openDir = 1
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(hx, 0, hz);
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(orientation === 'ew' ? doorW : 0.1, 2.35, orientation === 'ew' ? 0.1 : doorW),
      mats.woodDarkMat
    );
    leaf.position.set(
      orientation === 'ew' ? doorW / 2 : 0,
      1.175,
      orientation === 'ew' ? 0 : doorW / 2
    );
    pivot.add(leaf);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.12), mats.metalSteelMat);
    handle.position.set(
      orientation === 'ew' ? doorW - 0.18 : 0.06,
      1.05,
      orientation === 'ew' ? 0.06 : doorW - 0.18
    );
    pivot.add(handle);
    target.add(pivot);

    const colliderId = `${doorId}_col`;
    const cxDoor = orientation === 'ew' ? hx + doorW / 2 : hx;
    const czDoor = orientation === 'ew' ? hz : hz + doorW / 2;
    boxColliders.push({
      id: colliderId,
      minX: cxDoor - (orientation === 'ew' ? doorW / 2 : 0.14),
      maxX: cxDoor + (orientation === 'ew' ? doorW / 2 : 0.14),
      minZ: czDoor - (orientation === 'ew' ? 0.14 : doorW / 2),
      maxZ: czDoor + (orientation === 'ew' ? 0.14 : doorW / 2),
      enabled: false, // Start open so Sishna and NPCs can walk right in, and players can close/open!
    });

    const openRotY = openDir * 1.45;
    pivot.rotation.y = openRotY;
    doors.push({
      id: doorId,
      pivot,
      colliderId,
      closedRotY: 0,
      openRotY,
      isOpen: true,
      currentRotY: openRotY,
    });

    interactables.push({
      id: `${doorId}_toggle`,
      kind: 'door_toggle',
      label,
      actionVerb: 'Open / Close',
      doorId,
      position: new THREE.Vector3(cxDoor, 1.1, czDoor),
      radius: 2.2,
    });
  };

  // ==================== 1. FLOOR SLAB & VERANDAH (ALWAYS VISIBLE) ====================
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.12, D + 4.4), mats.corridorFloorMat);
  floor.position.set(cx, 0.06, cz + 2.0);
  floor.receiveShadow = true;
  parent.add(floor);
  walkTargets.push(floor);

  // ==================== 2. EXTERIOR ARCHITECTURE (ALWAYS VISIBLE) ====================
  // Ground-floor perimeter walls
  addBox(parent, cx - W / 2 + 0.3, H_GROUND / 2, cz, 0.6, H_GROUND, D, wallMat, `${key}_ext_w`, true);
  addBox(parent, cx + W / 2 - 0.3, H_GROUND / 2, cz, 0.6, H_GROUND, D, wallMat, `${key}_ext_e`, true);
  addBox(parent, cx, H_GROUND / 2, cz - D / 2 + 0.3, W, H_GROUND, 0.6, wallMat, `${key}_ext_n`, true);

  // South front wall with wide 8m central entrance opening
  const frontWingW = (W - 8.4) / 2;
  addBox(parent, cx - W / 2 + frontWingW / 2, H_GROUND / 2, cz + D / 2 - 0.3, frontWingW, H_GROUND, 0.6, wallMat, `${key}_ext_sw`, true);
  addBox(parent, cx + W / 2 - frontWingW / 2, H_GROUND / 2, cz + D / 2 - 0.3, frontWingW, H_GROUND, 0.6, wallMat, `${key}_ext_se`, true);
  // Entrance lintel
  addBox(parent, cx, H_GROUND - 0.55, cz + D / 2 - 0.3, 8.8, 1.1, 0.65, wallMat);

  // Upper 2 stories exterior shell (visual height & Kerala engineering college silhouette)
  const upperH = H_TOTAL - H_GROUND;
  addBox(parent, cx, H_GROUND + upperH / 2, cz, W, upperH, D, wallMat, undefined, true);
  // Subtle red/terracotta cornice slabs between floors
  for (const bandY of [H_GROUND, H_GROUND + 3.8, H_TOTAL]) {
    addBox(parent, cx, bandY, cz, W + 0.9, 0.32, D + 0.9, mats.gecRedMat);
  }
  // Exterior window bands on upper floors (front & back)
  for (const flY of [H_GROUND + 1.9, H_GROUND + 5.7]) {
    const fWin = new THREE.Mesh(new THREE.BoxGeometry(W - 3.0, 1.65, 0.14), mats.windowGlassMat);
    fWin.position.set(cx, flY, cz + D / 2 + 0.08);
    parent.add(fWin);
    const bWin = new THREE.Mesh(new THREE.BoxGeometry(W - 3.0, 1.65, 0.14), mats.windowGlassMat);
    bWin.position.set(cx, flY, cz - D / 2 - 0.08);
    parent.add(bWin);
  }
  // Ground-floor exterior window frames along North & South walls
  for (let wx = -22; wx <= 22; wx += 5.5) {
    const winN = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 0.16), mats.windowGlassMat);
    winN.position.set(cx + wx, 2.25, cz - D / 2 - 0.02);
    parent.add(winN);
    if (Math.abs(wx) > 5.5) {
      const winS = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 0.16), mats.windowGlassMat);
      winS.position.set(cx + wx, 2.25, cz + D / 2 + 0.02);
      parent.add(winS);
    }
  }

  // Pitched terracotta Kerala roof (rotate geometry before non-uniform scale to avoid diagonal shear)
  const roofGeo = new THREE.ConeGeometry(W * 0.72, 4.2, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, mats.terracottaRoofMat);
  roof.scale.set(1.0, 1, D / W);
  roof.position.set(cx, H_TOTAL + 2.05, cz);
  roof.castShadow = true;
  parent.add(roof);

  // Covered front verandah colonnade pillars & overhang
  const verandahRoof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.28, 4.2), mats.concreteMat);
  verandahRoof.position.set(cx, H_GROUND - 0.15, cz + D / 2 + 2.0);
  parent.add(verandahRoof);
  for (let px = -24; px <= 24; px += 6) {
    if (Math.abs(px) < 4) continue;
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, H_GROUND - 0.2, 0.42), wallMat);
    pil.position.set(cx + px, (H_GROUND - 0.2) / 2, cz + D / 2 + 3.6);
    pil.castShadow = true;
    parent.add(pil);
    circleColliders.push({ id: `${key}_vp_${px}`, x: cx + px, z: cz + D / 2 + 3.6, radius: 0.3 });
  }

  // Main Department Name Signboard above front entrance
  addSign(parent, [spec.name, spec.subtitle], cx, H_GROUND + 0.9, cz + D / 2 + 0.6, 14.5, 1.85, 0);
  // Verandah Department Noticeboard
  addSign(
    parent,
    [`${spec.shortName} NOTICE BOARD`, 'TIMETABLE · LAB BATCHES · SEMINARS'],
    cx - 7.5,
    2.1,
    cz + D / 2 + 0.35,
    3.2,
    1.25,
    0,
    '#1c3b2c',
    '#132a1f',
    '#e8cc7a',
    '#ffffff'
  );

  // ==================== 3. DETAILED CULLABLE INTERIOR GROUP ====================
  const interior = new THREE.Group();
  interior.name = `GectDeptInterior_${key}`;
  parent.add(interior);
  registry.interiorGroups.push({ group: interior, cx, cz });

  // Central Corridor ceiling light strips
  for (let lx = -20; lx <= 20; lx += 8) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.08, 0.22),
      new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
    );
    strip.position.set(cx + lx, H_GROUND - 0.15, cz);
    interior.add(strip);
  }

  // Helper to build a rotating ceiling fan
  const addCeilingFan = (fanId: string, fx: number, fz: number) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), mats.darkFrameMat);
    rod.position.set(fx, H_GROUND - 0.35, fz);
    interior.add(rod);
    const blades = new THREE.Group();
    blades.position.set(fx, H_GROUND - 0.62, fz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mats.whitePlasterMat);
    blades.add(hub);
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.025, 0.14), mats.creamWallMat);
      blade.position.set(Math.cos(ang) * 0.44, 0, Math.sin(ang) * 0.44);
      blade.rotation.y = -ang;
      blades.add(blade);
    }
    interior.add(blades);
    const fanEntry = { id: fanId, blades, on: true, speed: 6.5 };
    registry.fans.push(fanEntry);
    return fanEntry;
  };

  // Helper to build a classroom or office cupboard with openable door
  const addCupboard = (cupId: string, label: string, x: number, z: number, rotY = 0) => {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.56), mats.woodDarkMat);
    body.position.set(0, 1.025, 0);
    cg.add(body);
    // Books visible on inner shelves
    for (let s = 0; s < 3; s++) {
      const books = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.24, 0.28),
        s % 2 === 0 ? mats.machineBlueMat : mats.gecRedMat
      );
      books.position.set(0, 0.55 + s * 0.52, 0.06);
      cg.add(books);
    }
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.54, 0, 0.29);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.95, 0.05), mats.woodDeskMat);
    doorMesh.position.set(0.54, 1.02, 0);
    doorPivot.add(doorMesh);
    cg.add(doorPivot);
    interior.add(cg);

    const cupEntry = { id: cupId, pivot: doorPivot, isOpen: false, currentRot: 0 };
    registry.cupboardDoors.push(cupEntry);
    registry.registerAction?.(cupId, () => {
      cupEntry.isOpen = !cupEntry.isOpen;
      return `${label}: ${cupEntry.isOpen ? 'Opened — textbooks & lab registers inside' : 'Closed'}`;
    });
    interactables.push({
      id: cupId,
      kind: 'cupboard_toggle',
      label,
      actionVerb: 'Open / Close',
      customActionId: cupId,
      position: new THREE.Vector3(x, 1.0, z + Math.cos(rotY) * 0.7),
      radius: 2.1,
    });
  };

  // ==================== 4. FOUR DISTINCT YEAR-WISE CLASSROOMS (NORTH ROW) ====================
  // North row spans z in [cz - 16.5, cz - 2.4] (depth 14.1m). Corridor is z in [cz - 2.4, cz + 2.4].
  const yearCenters = [-21.0, -10.2, 0.6, 11.4]; // 4 distinct 10.8m-wide classrooms!
  const yearNames = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

  // Dividing walls between north rooms
  for (const divX of [-15.6, -4.8, 6.0, 16.8]) {
    addBox(interior, cx + divX, H_GROUND / 2, cz - 9.45, 0.26, H_GROUND, 13.8, mats.interiorWallMat, `${key}_ndiv_${divX}`);
  }

  yearCenters.forEach((relX, yIdx) => {
    const rx = cx + relX;
    const rz = cz - 9.45;
    const yearLabel = yearNames[yIdx];
    const roomId = `${key}_y${yIdx + 1}`;

    // Corridor partition wall with doorway (1.8m wide door at rx - 3.4)
    addBox(interior, rx - 4.5, H_GROUND / 2, cz - 2.4, 1.4, H_GROUND, 0.26, mats.interiorWallMat, `${roomId}_sw1`);
    addBox(interior, rx + 1.4, H_GROUND / 2, cz - 2.4, 7.6, H_GROUND, 0.26, mats.interiorWallMat, `${roomId}_sw2`);
    addBox(interior, rx - 3.0, H_GROUND - 0.9, cz - 2.4, 2.0, 1.8, 0.26, mats.interiorWallMat);
    addDoor(interior, `${roomId}_door`, `${spec.shortName} ${yearLabel} Classroom Door`, rx - 3.85, cz - 2.4, 1.5, 'ew', -1);

    // Year nameplate above classroom door
    addSign(
      interior,
      [`${spec.shortName} · ${yearLabel.toUpperCase()} CLASSROOM`],
      rx + 0.6,
      3.15,
      cz - 2.2,
      4.4,
      0.62,
      0,
      '#1e3b5c',
      '#142942',
      '#f4d378',
      '#ffffff'
    );

    // Front Writing Board (North wall) + Interactive Write / Erase
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.65, 0.08), mats.woodDarkMat);
    boardFrame.position.set(rx + 0.2, 2.05, cz - 16.15);
    interior.add(boardFrame);
    const boardFace = new THREE.Mesh(new THREE.BoxGeometry(4.95, 1.45, 0.1), mats.chalkboardMat);
    boardFace.position.set(rx + 0.2, 2.05, cz - 16.12);
    interior.add(boardFace);
    const chalkTex = mats.createSignMaterial(
      [`${spec.shortName} ${yearLabel} Lecture`, 'Equations · Diagrams · Notes'],
      '#1c4532',
      '#173a29',
      '#2c5c44',
      '#f4f8f0',
      512,
      160
    );
    const chalkOverlay = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.35), chalkTex);
    chalkOverlay.position.set(rx + 0.2, 2.05, cz - 16.05);
    chalkOverlay.visible = true;
    interior.add(chalkOverlay);
    registry.boardStates.set(`${roomId}_board`, { written: true, chalkOverlay });
    registry.registerAction?.(`${roomId}_board`, () => {
      const st = registry.boardStates.get(`${roomId}_board`)!;
      st.written = !st.written;
      st.chalkOverlay.visible = st.written;
      return st.written
        ? `Wrote ${spec.shortName} ${yearLabel} lecture notes on the writing board.`
        : `Erased the ${spec.shortName} ${yearLabel} writing board clean.`;
    });
    interactables.push({
      id: `${roomId}_board`,
      kind: 'board_write',
      label: `${spec.shortName} ${yearLabel} Writing Board`,
      actionVerb: 'Write / Erase',
      customActionId: `${roomId}_board`,
      position: new THREE.Vector3(rx + 0.2, 1.2, cz - 15.1),
      radius: 2.3,
    });

    // Staff Table & Staff Chair at front of classroom
    addBox(interior, rx - 3.1, 0.4, cz - 14.6, 1.7, 0.8, 0.85, mats.woodDarkMat, `${roomId}_staff_tbl`);
    const sChairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.52), mats.woodDeskMat);
    sChairSeat.position.set(rx - 3.1, 0.46, cz - 15.45);
    interior.add(sChairSeat);
    const sChairBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.07), mats.woodDeskMat);
    sChairBack.position.set(rx - 3.1, 0.72, cz - 15.68);
    interior.add(sChairBack);
    interactables.push({
      id: `${roomId}_staff_chair`,
      kind: 'sit',
      label: `${spec.shortName} ${yearLabel} Staff Chair`,
      actionVerb: 'Sit',
      position: new THREE.Vector3(rx - 3.1, 0.5, cz - 15.1),
      radius: 2.0,
      seatPosition: new THREE.Vector3(rx - 3.1, 0.06, cz - 15.45),
      seatRotationY: 0,
      exitPosition: new THREE.Vector3(rx - 2.0, 0.06, cz - 15.0),
    });

    // 4 Rows × 2 Columns of Long Student Benches & Desks (proper row spacing!)
    const rowZs = [cz - 12.2, cz - 9.8, cz - 7.4, cz - 5.0];
    rowZs.forEach((bz, rIdx) => {
      for (const colOffset of [-2.4, 2.4]) {
        const bx = rx + colOffset;
        // Desk
        const desk = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.76, 0.52), mats.woodDeskMat);
        desk.position.set(bx, 0.38, bz);
        interior.add(desk);
        // Long Student Bench behind desk
        const bench = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.44, 0.38), mats.woodDarkMat);
        bench.position.set(bx, 0.22, bz + 0.68);
        interior.add(bench);
        boxColliders.push({
          id: `${roomId}_desk_${rIdx}_${colOffset > 0 ? 'r' : 'l'}`,
          minX: bx - 1.78,
          maxX: bx + 1.78,
          minZ: bz - 0.3,
          maxZ: bz + 0.88,
        });
      }
      // Make front-left and mid-right benches directly interactive for Sishna to sit!
      if (rIdx === 0 || rIdx === 2) {
        const seatX = rIdx === 0 ? rx - 2.4 : rx + 2.4;
        interactables.push({
          id: `${roomId}_bench_${rIdx}`,
          kind: 'sit',
          label: `${spec.shortName} ${yearLabel} Student Bench`,
          actionVerb: 'Sit',
          position: new THREE.Vector3(seatX, 0.5, bz + 1.25),
          radius: 2.1,
          seatPosition: new THREE.Vector3(seatX, 0.06, bz + 0.68),
          seatRotationY: Math.PI,
          exitPosition: new THREE.Vector3(seatX, 0.06, bz + 1.38),
        });
      }
    });

    // Storage Cupboard + Waste Bin
    addCupboard(`${roomId}_cupboard`, `${spec.shortName} ${yearLabel} Cupboard`, rx + 4.45, cz - 15.65, 0);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.42, 8), mats.darkFrameMat);
    bin.position.set(rx - 4.6, 0.21, cz - 15.5);
    interior.add(bin);

    // 2 Rotating Ceiling Fans + Light Strips + Interactive Switchboard
    const f1 = addCeilingFan(`${roomId}_fan1`, rx - 2.2, cz - 9.0);
    const f2 = addCeilingFan(`${roomId}_fan2`, rx + 2.2, cz - 9.0);
    const lStrip1 = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.07, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xfff8e6 })
    );
    lStrip1.position.set(rx, H_GROUND - 0.14, cz - 6.0);
    const lStrip2 = lStrip1.clone();
    lStrip2.position.set(rx, H_GROUND - 0.14, cz - 12.2);
    interior.add(lStrip1, lStrip2);
    const lightEntry = { id: `${roomId}_lights`, meshes: [lStrip1, lStrip2], on: true };
    registry.lightStrips.push(lightEntry);

    const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.06), mats.whitePlasterMat);
    switchPlate.position.set(rx - 1.9, 1.35, cz - 2.58);
    interior.add(switchPlate);
    registry.registerAction?.(`${roomId}_switch`, () => {
      const next = !f1.on;
      f1.on = next;
      f2.on = next;
      lightEntry.on = next;
      lStrip1.visible = next;
      lStrip2.visible = next;
      return `${spec.shortName} ${yearLabel} Fans & Lights: ${next ? 'Switched ON' : 'Switched OFF'}`;
    });
    interactables.push({
      id: `${roomId}_switch`,
      kind: 'room_toggle',
      label: `${spec.shortName} ${yearLabel} Fans & Lights`,
      actionVerb: 'Switch On / Off',
      customActionId: `${roomId}_switch`,
      position: new THREE.Vector3(rx - 1.9, 1.2, cz - 2.9),
      radius: 2.0,
    });
  });

  // ==================== 5. SEPARATE HOD ROOM (NORTH-EAST ROOM) ====================
  const hodX = cx + 21.8;
  const hodZ = cz - 9.45;
  const hodId = `${key}_hod`;
  addBox(interior, hodX - 3.6, H_GROUND / 2, cz - 2.4, 2.8, H_GROUND, 0.26, mats.interiorWallMat, `${hodId}_sw1`);
  addBox(interior, hodX + 1.8, H_GROUND / 2, cz - 2.4, 5.6, H_GROUND, 0.26, mats.interiorWallMat, `${hodId}_sw2`);
  addBox(interior, hodX - 1.6, H_GROUND - 0.9, cz - 2.4, 1.8, 1.8, 0.26, mats.interiorWallMat);
  addDoor(interior, `${hodId}_door`, `${spec.shortName} HOD Office Door`, hodX - 2.25, cz - 2.4, 1.35, 'ew', -1);

  addSign(
    interior,
    [`HOD OFFICE · ${spec.shortName}`, 'HEAD OF DEPARTMENT'],
    hodX + 0.8,
    3.15,
    cz - 2.2,
    4.0,
    0.68,
    0,
    '#5e2018',
    '#3e140e',
    '#f6d880',
    '#ffffff'
  );

  // Executive HOD Desk, Computer Monitor, Keyboard, Files, HOD Chair, 2 Visitor Chairs
  addBox(interior, hodX + 0.4, 0.42, hodZ - 1.6, 2.6, 0.84, 1.15, mats.woodDarkMat, `${hodId}_desk`);
  const hodMon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.08), mats.screenGlowMat);
  hodMon.position.set(hodX + 0.9, 1.08, hodZ - 1.7);
  interior.add(hodMon);
  const hodKb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.16), mats.darkFrameMat);
  hodKb.position.set(hodX + 0.9, 0.86, hodZ - 1.35);
  interior.add(hodKb);
  const hodFiles = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.3), mats.machineBlueMat);
  hodFiles.position.set(hodX - 0.4, 0.91, hodZ - 1.6);
  interior.add(hodFiles);

  // HOD Chair
  const hodSeat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.58), mats.darkFrameMat);
  hodSeat.position.set(hodX + 0.4, 0.48, hodZ - 2.7);
  interior.add(hodSeat);
  const hodBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.65, 0.09), mats.darkFrameMat);
  hodBack.position.set(hodX + 0.4, 0.82, hodZ - 2.96);
  interior.add(hodBack);
  interactables.push({
    id: `${hodId}_chair`,
    kind: 'sit',
    label: `${spec.shortName} HOD Chair`,
    actionVerb: 'Sit',
    position: new THREE.Vector3(hodX + 0.4, 0.5, hodZ - 2.5),
    radius: 2.0,
    seatPosition: new THREE.Vector3(hodX + 0.4, 0.06, hodZ - 2.7),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(hodX - 1.2, 0.06, hodZ - 2.5),
  });

  // 2 Visitor Chairs
  for (const vx of [-0.45, 1.15]) {
    const vSeat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.5), mats.woodDeskMat);
    vSeat.position.set(hodX + vx, 0.46, hodZ + 0.15);
    interior.add(vSeat);
    const vBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.07), mats.woodDeskMat);
    vBack.position.set(hodX + vx, 0.72, hodZ + 0.38);
    interior.add(vBack);
  }
  interactables.push({
    id: `${hodId}_visitor`,
    kind: 'sit',
    label: `${spec.shortName} HOD Visitor Chair`,
    actionVerb: 'Sit',
    position: new THREE.Vector3(hodX - 0.45, 0.5, hodZ + 0.7),
    radius: 2.0,
    seatPosition: new THREE.Vector3(hodX - 0.45, 0.06, hodZ + 0.15),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(hodX - 0.45, 0.06, hodZ + 0.95),
  });

  // HOD Computer Interaction + Cupboard + Fan + Noticeboard
  registry.registerAction?.(`${hodId}_pc`, () => {
    return `${spec.shortName} HOD Computer: Viewing department timetable, lab inventory & student records.`;
  });
  interactables.push({
    id: `${hodId}_pc`,
    kind: 'computer_use',
    label: `${spec.shortName} HOD Computer`,
    actionVerb: 'Check Records',
    customActionId: `${hodId}_pc`,
    position: new THREE.Vector3(hodX + 0.9, 1.0, hodZ - 0.6),
    radius: 2.2,
    xpReward: 15,
  });
  addCupboard(`${hodId}_cupboard`, `${spec.shortName} HOD File Cupboard`, hodX + 3.6, hodZ - 4.8, 0);
  const hodFan = addCeilingFan(`${hodId}_fan`, hodX, hodZ);
  addSign(interior, [`${spec.shortName} DEPT BOARD`, 'FACULTY · PROJECTS · EVENTS'], hodX + 4.4, 2.0, hodZ, 2.2, 1.1, -Math.PI * 0.5, '#1c3b2c', '#132a1f', '#e8cc7a', '#ffffff');
  registry.registerAction?.(`${hodId}_switch`, () => {
    hodFan.on = !hodFan.on;
    return `${spec.shortName} HOD Office Fan: ${hodFan.on ? 'ON' : 'OFF'}`;
  });
  interactables.push({
    id: `${hodId}_switch`,
    kind: 'room_toggle',
    label: `${spec.shortName} HOD Fan Switch`,
    actionVerb: 'Toggle Fan',
    customActionId: `${hodId}_switch`,
    position: new THREE.Vector3(hodX - 3.2, 1.2, cz - 2.9),
    radius: 1.9,
  });

  // ==================== 6. SPECIALIZED DEPARTMENT LABORATORIES (SOUTH WING WEST & EAST) ====================
  // South Wing West Lab: x in [cx - 26.4, cx - 4.2], z in [cz + 2.4, cz + 16.5]
  // South Wing East Lab: x in [cx + 4.2, cx + 15.2], z in [cz + 2.4, cz + 16.5]
  // Partition walls separating entrance foyer (x in [-4.2, +4.2]) from West & East labs
  addBox(interior, cx - 4.2, H_GROUND / 2, cz + 9.45, 0.26, H_GROUND, 13.8, mats.interiorWallMat, `${key}_wlab_e`);
  addBox(interior, cx + 4.2, H_GROUND / 2, cz + 9.45, 0.26, H_GROUND, 13.8, mats.interiorWallMat, `${key}_elab_w`);
  addBox(interior, cx + 15.2, H_GROUND / 2, cz + 9.45, 0.26, H_GROUND, 13.8, mats.interiorWallMat, `${key}_elab_e`);

  // Corridor walls with wide lab entrances
  addBox(interior, cx - 19.6, H_GROUND / 2, cz + 2.4, 13.2, H_GROUND, 0.26, mats.interiorWallMat, `${key}_wlab_n1`);
  addBox(interior, cx - 7.4, H_GROUND / 2, cz + 2.4, 6.2, H_GROUND, 0.26, mats.interiorWallMat, `${key}_wlab_n2`);
  addDoor(interior, `${key}_wlab_door`, `${spec.shortName} West Lab Door`, cx - 12.8, cz + 2.4, 1.9, 'ew', 1);

  addBox(interior, cx + 11.4, H_GROUND / 2, cz + 2.4, 7.6, H_GROUND, 0.26, mats.interiorWallMat, `${key}_elab_n`);
  addDoor(interior, `${key}_elab_door`, `${spec.shortName} East Lab Door`, cx + 5.1, cz + 2.4, 1.8, 'ew', 1);

  addSign(interior, [spec.westLabTitle, 'SAFETY FIRST · LAB EQUIPMENT'], cx - 15.5, 3.15, cz + 2.2, 6.8, 0.72, Math.PI);
  addSign(interior, [spec.eastLabTitle], cx + 9.8, 3.15, cz + 2.2, 5.6, 0.72, Math.PI);

  // Build unique discipline-specific 3D equipment inside West & East Labs
  const wLabX = cx - 15.2;
  const wLabZ = cz + 9.5;
  const eLabX = cx + 9.7;
  const eLabZ = cz + 9.5;

  // Common lab ceiling lights & safety sign
  for (const lx of [wLabX - 4.5, wLabX + 4.5, eLabX]) {
    const ls = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 7.5), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }));
    ls.position.set(lx, H_GROUND - 0.14, wLabZ);
    interior.add(ls);
  }
  addCupboard(`${key}_lab_cup`, `${spec.shortName} Lab Equipment Cupboard`, wLabX - 9.8, wLabZ + 5.8, Math.PI);

  const registerLabExperiment = (
    expId: string,
    label: string,
    pos: THREE.Vector3,
    messages: string[],
    rotorId?: string
  ) => {
    registry.registerAction?.(expId, () => {
      const step = registry.experimentStep.get(expId) ?? 0;
      registry.experimentStep.set(expId, (step + 1) % messages.length);
      if (rotorId) {
        const r = registry.labRotors.find((lr) => lr.id === rotorId);
        if (r) r.activeTimer = 8.0;
      }
      return messages[step];
    });
    interactables.push({
      id: expId,
      kind: 'lab_experiment',
      label,
      actionVerb: 'Run Experiment',
      customActionId: expId,
      deptId: spec.zoneId,
      position: pos,
      radius: 3.0,
      xpReward: 25,
    });
  };

  if (key === 'ece') {
    // West: Electronics & Digital Lab benches with oscilloscopes, function generators, breadboards
    for (const bx of [wLabX - 5.2, wLabX + 2.2]) {
      addBox(interior, bx, 0.43, wLabZ, 1.6, 0.86, 8.2, mats.woodDeskMat, `${key}_wb_${bx}`);
      for (const sz of [-2.8, 0, 2.8]) {
        const scope = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.56), mats.screenGlowMat);
        scope.position.set(bx - 0.2, 1.05, wLabZ + sz);
        interior.add(scope);
        const bb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.46), mats.creamWallMat);
        bb.position.set(bx + 0.35, 0.88, wLabZ + sz);
        interior.add(bb);
      }
    }
    // East: Communication & Microprocessor Lab
    addBox(interior, eLabX, 0.43, eLabZ, 2.0, 0.86, 7.6, mats.woodDeskMat, `${key}_eb`);
    for (const sz of [-2.2, 0.2, 2.4]) {
      const comm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.62), mats.serverGlowMat);
      comm.position.set(eLabX, 1.08, eLabZ + sz);
      interior.add(comm);
    }
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ), spec.westExperimentFeedback);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX - 1.8, 1.0, eLabZ), spec.eastExperimentFeedback);
  } else if (key === 'cse') {
    // West: Rows of Desktop Computers
    for (const bx of [wLabX - 5.5, wLabX + 2.0]) {
      addBox(interior, bx, 0.4, wLabZ, 1.5, 0.8, 8.6, mats.woodDeskMat, `${key}_wb_${bx}`);
      for (const sz of [-3.0, -1.0, 1.0, 3.0]) {
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.64), mats.screenGlowMat);
        mon.position.set(bx, 1.04, wLabZ + sz);
        interior.add(mon);
      }
    }
    // East: Networking & Server Racks
    for (const sx of [-2.4, 0, 2.4]) {
      addBox(interior, eLabX + sx, 1.2, eLabZ + 3.6, 1.1, 2.4, 1.1, mats.serverGlowMat, `${key}_srv_${sx}`);
    }
    addBox(interior, eLabX, 0.4, eLabZ - 1.8, 3.8, 0.8, 1.2, mats.woodDeskMat, `${key}_net_desk`);
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.8, 1.0, wLabZ), spec.westExperimentFeedback);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX, 1.0, eLabZ + 0.5), spec.eastExperimentFeedback);
  } else if (key === 'production') {
    // West: CNC Machining Centres with spinning spindle rotors
    const spindle1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10), mats.metalSteelMat);
    for (const bx of [wLabX - 5.0, wLabX + 2.5]) {
      addBox(interior, bx, 1.15, wLabZ, 2.8, 2.3, 2.6, mats.creamWallMat, `${key}_cnc_${bx}`);
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.14), mats.windowGlassMat);
      win.position.set(bx, 1.38, wLabZ - 1.32);
      interior.add(win);
    }
    spindle1.position.set(wLabX - 5.0, 1.35, wLabZ);
    interior.add(spindle1);
    registry.labRotors.push({ id: `${key}_spindle`, mesh: spindle1, axis: 'y', activeTimer: 0, baseSpeed: 1.4 });
    // East: Metrology & CAD Workstations
    addBox(interior, eLabX, 0.43, eLabZ, 2.2, 0.86, 6.8, mats.woodDeskMat, `${key}_met_b`);
    for (const sz of [-1.8, 1.8]) {
      const cad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.45, 0.68), mats.screenGlowMat);
      cad.position.set(eLabX, 1.1, eLabZ + sz);
      interior.add(cad);
    }
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ - 2.5), spec.westExperimentFeedback, `${key}_spindle`);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX - 1.8, 1.0, eLabZ), spec.eastExperimentFeedback);
  } else if (key === 'chemical') {
    // West: Distillation Columns & Process Benches
    for (const bx of [-5.2, -1.6, 2.0]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 3.6, 12), mats.metalSteelMat);
      col.position.set(wLabX + bx, 1.8, wLabZ + 2.2);
      interior.add(col);
      circleColliders.push({ id: `${key}_col_${bx}`, x: wLabX + bx, z: wLabZ + 2.2, radius: 0.55 });
    }
    addBox(interior, wLabX - 1.5, 0.44, wLabZ - 2.6, 8.0, 0.88, 1.4, mats.woodDeskMat, `${key}_chem_b`);
    // East: Fluid Mechanics & Heat-Transfer Piping Rig
    addBox(interior, eLabX, 0.85, eLabZ + 1.5, 4.4, 1.7, 1.4, mats.machineBlueMat, `${key}_heat_rig`);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.6, 8), mats.robotOrangeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(eLabX, 2.1, eLabZ + 1.5);
    interior.add(pipe);
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ - 0.6), spec.westExperimentFeedback);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX, 1.0, eLabZ - 0.8), spec.eastExperimentFeedback);
  } else if (key === 'eee') {
    // West: Electrical Machines Lab (rotating induction motor + transformer)
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.45, 14), mats.machineBlueMat);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(wLabX - 4.2, 1.05, wLabZ);
    interior.add(motor);
    addBox(interior, wLabX - 4.2, 0.3, wLabZ, 2.2, 0.6, 1.4, mats.concreteMat, `${key}_motor_base`);
    const rotorShaft = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.65), mats.metalSteelMat);
    rotorShaft.position.set(wLabX - 3.35, 1.05, wLabZ);
    interior.add(rotorShaft);
    registry.labRotors.push({ id: `${key}_motor`, mesh: rotorShaft, axis: 'x', activeTimer: 0, baseSpeed: 1.8 });
    addBox(interior, wLabX + 2.4, 0.9, wLabZ, 1.8, 1.8, 1.5, mats.machineGreenMat, `${key}_tx`);
    // East: Switchgear & Control Panels
    addBox(interior, eLabX + 1.8, 1.2, eLabZ + 3.2, 4.8, 2.4, 0.85, mats.creamWallMat, `${key}_panel`);
    const meter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.6, 0.12), mats.screenGlowMat);
    meter.position.set(eLabX + 1.8, 1.55, eLabZ + 2.72);
    interior.add(meter);
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ - 2.2), spec.westExperimentFeedback, `${key}_motor`);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX + 1.2, 1.0, eLabZ + 1.0), spec.eastExperimentFeedback);
  } else if (key === 'mechanical') {
    // West: Lathe & Universal Material Testing Machine
    addBox(interior, wLabX - 4.6, 0.65, wLabZ, 3.8, 1.3, 1.4, mats.machineGreenMat, `${key}_lathe`);
    const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 10), mats.metalSteelMat);
    chuck.rotation.z = Math.PI / 2;
    chuck.position.set(wLabX - 5.2, 1.35, wLabZ);
    interior.add(chuck);
    registry.labRotors.push({ id: `${key}_chuck`, mesh: chuck, axis: 'x', activeTimer: 0, baseSpeed: 1.6 });
    addBox(interior, wLabX + 2.5, 1.25, wLabZ, 1.6, 2.5, 1.4, mats.metalSteelMat, `${key}_utm`);
    // East: Thermal & Fluid Rig
    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.9, 14), mats.machineBlueMat);
    boiler.position.set(eLabX + 0.5, 1.45, eLabZ + 1.5);
    interior.add(boiler);
    circleColliders.push({ id: `${key}_boiler`, x: eLabX + 0.5, z: eLabZ + 1.5, radius: 0.9 });
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ - 2.2), spec.westExperimentFeedback, `${key}_chuck`);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX - 0.8, 1.0, eLabZ - 0.5), spec.eastExperimentFeedback);
  } else {
    // Civil: West = Concrete Compression Tester & Truss Bridge Model; East = Total Station & Soil Lab
    addBox(interior, wLabX - 4.4, 1.25, wLabZ, 1.6, 2.5, 1.5, mats.metalSteelMat, `${key}_ctm`);
    addBox(interior, wLabX + 2.2, 0.45, wLabZ, 4.4, 0.9, 1.4, mats.woodDeskMat, `${key}_truss_tbl`);
    const truss = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.65, 0.5), mats.gecYellowMat);
    truss.position.set(wLabX + 2.2, 1.22, wLabZ);
    interior.add(truss);
    // East: Total Station Tripod + Soil bench
    const tripod = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.4, 3), mats.darkFrameMat);
    tripod.position.set(eLabX - 1.2, 0.7, eLabZ);
    interior.add(tripod);
    const tsHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), mats.gecYellowMat);
    tsHead.position.set(eLabX - 1.2, 1.55, eLabZ);
    interior.add(tsHead);
    addBox(interior, eLabX + 2.2, 0.43, eLabZ, 1.6, 0.86, 5.2, mats.woodDeskMat, `${key}_soil_b`);
    registerLabExperiment(`${key}_exp_w`, spec.westExperimentLabel, new THREE.Vector3(wLabX - 1.5, 1.0, wLabZ - 2.2), spec.westExperimentFeedback);
    registerLabExperiment(`${key}_exp_e`, spec.eastExperimentLabel, new THREE.Vector3(eLabX - 0.5, 1.0, eLabZ - 2.0), spec.eastExperimentFeedback);
  }

  // ==================== 7. SEPARATE MEN'S & WOMEN'S TOILET & WASH FACILITIES ====================
  // Enclosed zone: x in [cx + 15.2, cx + 26.6], z in [cz + 2.4, cz + 16.5]
  // Split into Men's (west half: x in [15.4, 20.9]) and Women's (east half: x in [21.1, 26.4])
  const bathFloor = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.04, 13.6), mats.bathTileMat);
  bathFloor.position.set(cx + 20.9, 0.13, cz + 9.45);
  interior.add(bathFloor);
  // Central dividing wall between Men's and Women's restrooms
  addBox(interior, cx + 21.0, H_GROUND / 2, cz + 9.45, 0.24, H_GROUND, 13.8, mats.interiorWallMat, `${key}_wc_mid`);
  // Privacy entrance walls along corridor (z = cz + 2.4)
  addBox(interior, cx + 17.5, H_GROUND / 2, cz + 2.4, 4.4, H_GROUND, 0.26, mats.interiorWallMat, `${key}_wc_mn`);
  addBox(interior, cx + 23.6, H_GROUND / 2, cz + 2.4, 4.8, H_GROUND, 0.26, mats.interiorWallMat, `${key}_wc_wn`);
  addDoor(interior, `${key}_wc_m_door`, `${spec.shortName} Men's Restroom Door`, cx + 19.8, cz + 2.4, 1.1, 'ew', 1);
  addDoor(interior, `${key}_wc_w_door`, `${spec.shortName} Women's Restroom Door`, cx + 21.3, cz + 2.4, 1.1, 'ew', 1);

  addSign(interior, ["MEN'S RESTROOM"], cx + 18.0, 3.1, cz + 2.2, 3.2, 0.55, Math.PI, '#1d4468', '#14304a', '#a8d4ff', '#ffffff');
  addSign(interior, ["WOMEN'S RESTROOM"], cx + 23.8, 3.1, cz + 2.2, 3.4, 0.55, Math.PI, '#6a2448', '#4a1832', '#ffc2df', '#ffffff');

  const buildRestroomFixtures = (side: 'm' | 'w', rx: number) => {
    // 2 Private Toilet Cubicles along south wall
    for (const cxOff of [-1.2, 1.2]) {
      const partWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 2.4), mats.creamWallMat);
      partWall.position.set(rx + cxOff - 1.1, 1.1, cz + 14.6);
      interior.add(partWall);
      const closet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.58), mats.porcelainMat);
      closet.position.set(rx + cxOff, 0.22, cz + 15.5);
      interior.add(closet);
      const cistern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.22), mats.porcelainMat);
      cistern.position.set(rx + cxOff, 0.72, cz + 15.85);
      interior.add(cistern);
    }
    // Washbasin Counter, Basin, Faucet Tap, Mirror & Soap Dispenser
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.82, 0.65), mats.bathTileMat);
    counter.position.set(rx, 0.41, cz + 7.2);
    interior.add(counter);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.16, 12), mats.porcelainMat);
    basin.position.set(rx, 0.86, cz + 7.2);
    interior.add(basin);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.06), mats.mirrorMat);
    mirror.position.set(rx, 1.72, cz + 7.52);
    interior.add(mirror);
    const tapStream = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.34, 6), mats.waterBlueMat);
    tapStream.position.set(rx, 0.96, cz + 7.2);
    tapStream.visible = false;
    interior.add(tapStream);
    const wsId = `${key}_wash_${side}`;
    registry.waterStreams.push({ id: wsId, mesh: tapStream, timer: 0 });
    registry.registerAction?.(wsId, () => {
      const ws = registry.waterStreams.find((w) => w.id === wsId);
      if (ws) ws.timer = 3.5;
      return `Used ${spec.shortName} ${side === 'm' ? "Men's" : "Women's"} washbasin & soap dispenser.`;
    });
    interactables.push({
      id: wsId,
      kind: 'wash_use',
      label: `${spec.shortName} ${side === 'm' ? "Men's" : "Women's"} Washbasin`,
      actionVerb: 'Wash Hands',
      customActionId: wsId,
      position: new THREE.Vector3(rx, 1.0, cz + 6.4),
      radius: 2.0,
    });
  };
  buildRestroomFixtures('m', cx + 18.1);
  buildRestroomFixtures('w', cx + 23.8);

  // ==================== 8. EXTERNAL DRINKING-WATER PURIFIER (OUTSIDE TOILET ZONE) ====================
  const wpX = cx + 21.0;
  const wpZ = cz + D / 2 + 1.1;
  const wpBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.65, 0.68), mats.metalSteelMat);
  wpBody.position.set(wpX, 0.825, wpZ);
  wpBody.castShadow = true;
  parent.add(wpBody);
  const wpPanel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.08), mats.machineBlueMat);
  wpPanel.position.set(wpX, 1.24, wpZ + 0.35);
  parent.add(wpPanel);
  const wpBasin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.36), mats.porcelainMat);
  wpBasin.position.set(wpX, 0.68, wpZ + 0.44);
  parent.add(wpBasin);
  const wpStream = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.36, 6), mats.waterBlueMat);
  wpStream.position.set(wpX, 0.88, wpZ + 0.44);
  wpStream.visible = false;
  parent.add(wpStream);
  addSign(parent, ['DRINKING WATER', 'PURIFIER'], wpX, 2.25, wpZ + 0.08, 2.2, 0.65, 0, '#125a8c', '#0d3f64', '#9ae4ff', '#ffffff');
  boxColliders.push({ id: `${key}_purifier_col`, minX: wpX - 0.65, maxX: wpX + 0.65, minZ: wpZ - 0.4, maxZ: wpZ + 0.55 });

  const purifierId = `${key}_purifier`;
  registry.waterStreams.push({ id: purifierId, mesh: wpStream, timer: 0 });
  registry.registerAction?.(purifierId, () => {
    const ws = registry.waterStreams.find((w) => w.id === purifierId);
    if (ws) ws.timer = 4.0;
    return `Collected cool purified drinking water at ${spec.shortName} Water Purifier!`;
  });
  interactables.push({
    id: purifierId,
    kind: 'water_drink',
    label: `${spec.shortName} Drinking Water Purifier`,
    actionVerb: 'Collect Water',
    customActionId: purifierId,
    position: new THREE.Vector3(wpX, 1.0, wpZ + 1.15),
    radius: 2.3,
    xpReward: 10,
  });

  // ==================== 9. DEPARTMENT OUTDOOR RECREATION AREA & INTERACTIVE TREE SWING ====================
  // Placed in a clear landscaped lawn area right beside each department's front-west verandah
  const swX = cx - 22.0;
  const swZ = cz + D / 2 + 8.5;

  // Tall shade tree supporting the swing
  const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 6.2, 9), mats.trunkMat);
  treeTrunk.position.set(swX - 2.2, 3.1, swZ);
  treeTrunk.castShadow = true;
  parent.add(treeTrunk);
  circleColliders.push({ id: `${key}_sw_tree`, x: swX - 2.2, z: swZ, radius: 0.72 });

  // Sturdy horizontal overhanging limb
  const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.8, 8), mats.trunkMat);
  limb.rotation.z = Math.PI / 2;
  limb.position.set(swX - 0.4, 4.35, swZ);
  limb.castShadow = true;
  parent.add(limb);

  // Broad lush tree canopy
  const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 1), mats.leafLightMat);
  canopy1.position.set(swX - 1.6, 6.8, swZ);
  canopy1.scale.set(1.25, 0.78, 1.15);
  canopy1.castShadow = true;
  parent.add(canopy1);
  const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), mats.leafMat);
  canopy2.position.set(swX + 0.6, 6.1, swZ - 0.8);
  parent.add(canopy2);

  // Animated Pendulum Tree Swing Pivot
  const swingPivot = new THREE.Group();
  swingPivot.position.set(swX + 0.2, 4.3, swZ);
  parent.add(swingPivot);

  for (const rx of [-0.55, 0.55]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.45, 6), mats.ropeMat);
    rope.position.set(rx, -1.725, 0);
    swingPivot.add(rope);
  }
  const swingSeat = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.48), mats.woodDeskMat);
  swingSeat.position.set(0, -3.45, 0);
  swingSeat.castShadow = true;
  swingPivot.add(swingSeat);

  // Seat anchor for Sishna to ride the moving swing smoothly!
  const seatAnchor = new THREE.Object3D();
  seatAnchor.position.set(0, -3.88, 0);
  swingPivot.add(seatAnchor);

  const swingId = `${key}_tree_swing`;
  registry.swings.push({
    id: swingId,
    pivot: swingPivot,
    seatAnchor,
    phase: cx * 0.13,
    amplitude: 0.05,
    targetAmplitude: 0.05,
    occupied: false,
  });

  interactables.push({
    id: swingId,
    kind: 'swing_sit',
    label: `${spec.shortName} Outdoor Tree Swing`,
    actionVerb: 'Swing',
    customActionId: swingId,
    position: new THREE.Vector3(swX + 0.2, 0.8, swZ + 1.2),
    radius: 2.6,
    seatPosition: new THREE.Vector3(swX + 0.2, 0.42, swZ),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(swX + 0.2, 0.08, swZ + 2.2),
    swingSeatObject: seatAnchor,
    xpReward: 15,
  });

  // Shaded outdoor recreation bench & flower border beside each department swing
  const benchG = new THREE.Group();
  benchG.position.set(swX + 4.4, 0, swZ + 0.4);
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.56), mats.woodDeskMat);
  bSeat.position.y = 0.46;
  benchG.add(bSeat);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.08), mats.woodDeskMat);
  bBack.position.set(0, 0.72, -0.24);
  benchG.add(bBack);
  parent.add(benchG);
  interactables.push({
    id: `${key}_rec_bench`,
    kind: 'sit',
    label: `${spec.shortName} Garden Bench`,
    actionVerb: 'Sit',
    position: new THREE.Vector3(swX + 4.4, 0.5, swZ + 1.1),
    radius: 2.2,
    seatPosition: new THREE.Vector3(swX + 4.4, 0.06, swZ + 0.4),
    seatRotationY: 0,
    exitPosition: new THREE.Vector3(swX + 4.4, 0.08, swZ + 1.5),
  });
}
