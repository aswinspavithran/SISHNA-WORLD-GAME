import * as THREE from 'three';
import type { CampusMaterialLibrary } from './campusMaterials';
import {
  RAPID_TECH_ZONES,
  type AnimatedCampusDoor,
  type BuiltCampusWorld,
  type CampusBoxCollider,
  type CampusCircleCollider,
  type CampusInteractable,
  type CampusZoneDef,
} from './campusTypes';

function createKeralaDaySkyDome(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x2768b4) },
      uMid: { value: new THREE.Color(0x6eb2e6) },
      uHorizon: { value: new THREE.Color(0xe6edf0) },
      uSun: { value: new THREE.Color(0xfff2cc) },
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
        vec3 sunDir = normalize(vec3(0.45, 0.44, 0.76));
        float g = pow(max(dot(d, sunDir), 0.0), 10.0);
        col += uSun * g * 0.38;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(220, 28, 18), mat);
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOscilloscopeTex(): THREE.CanvasTexture {
  return makeCanvasTex(256, 160, (ctx, w, h) => {
    ctx.fillStyle = '#081a1c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(54, 198, 162, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Channel 1 bright green sine wave
    ctx.strokeStyle = '#3cff8f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const y = h * 0.45 + Math.sin(x * 0.075) * 32;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Channel 2 electric-blue PWM square wave
    ctx.strokeStyle = '#38c8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const y = ((Math.floor(x / 28) % 2) === 0 ? h * 0.72 : h * 0.86);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
}

function createDemoScreenTex(): THREE.CanvasTexture {
  return makeCanvasTex(512, 288, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0a1930');
    grad.addColorStop(1, '#102d54');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#38b6ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#5ce1ff';
    ctx.font = '800 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RAPID TECH · LIVE PROJECT DEMO', w / 2, 56);
    ctx.fillStyle = '#e8f4ff';
    ctx.font = '600 20px monospace';
    ctx.textAlign = 'left';
    const lines = [
      '▶ Autonomous Obstacle-Avoiding Rover v2.4',
      '▶ 6-DOF Pick & Place Robotic Arm (STM32)',
      '▶ Smart Kerala Agro IoT Irrigation Node',
      '▶ Dual-Channel Telemetry & Firmware Bus',
    ];
    lines.forEach((l, i) => ctx.fillText(l, 38, 114 + i * 38));
  });
}

function createLineTrackMatTex(): THREE.CanvasTexture {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dde3ea';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1d222a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.roundRect(76, 76, w - 152, h - 152, 84);
    ctx.stroke();
    ctx.strokeStyle = '#1b82e6';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  });
}

/**
 * Builds the playable 3D Rapid Tech Robotics & Embedded Systems Project Centre
 * (practical 2-story Kerala engineering project centre with white & electric-blue facade,
 * parked car & bikes, and full walkable interior with 6 specialized engineering spaces).
 */
export function buildRapidTechWorld(
  mats: CampusMaterialLibrary,
  interactables: CampusInteractable[],
  boxColliders: CampusBoxCollider[],
  circleColliders: CampusCircleCollider[]
): BuiltCampusWorld {
  const group = new THREE.Group();
  group.name = 'RapidTechProjectCentreWorld';

  const walkTargets: THREE.Object3D[] = [];
  const doors: AnimatedCampusDoor[] = [];

  group.add(createKeralaDaySkyDome());

  // ==================== CUSTOM RAPID TECH MATERIALS ====================
  const electricBlueMat = new THREE.MeshStandardMaterial({
    color: 0x0e7ae6,
    roughness: 0.34,
    metalness: 0.22,
  });
  const electricBlueGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38b6ff,
    emissive: 0x1692ff,
    emissiveIntensity: 0.95,
    roughness: 0.24,
  });
  const cleanWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.64,
  });
  const glassEntranceMat = new THREE.MeshStandardMaterial({
    color: 0x62a8dc,
    roughness: 0.14,
    metalness: 0.24,
    transparent: true,
    opacity: 0.34,
  });
  const labBenchTopMat = new THREE.MeshStandardMaterial({
    color: 0x2c3644,
    roughness: 0.48,
    metalness: 0.18,
  });
  const pcbGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1e7d45,
    roughness: 0.42,
    metalness: 0.15,
  });
  const ledCeilingMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    emissive: 0xe6f2ff,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });
  const oscScreenMat = new THREE.MeshStandardMaterial({
    map: createOscilloscopeTex(),
    emissive: 0x145242,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const demoScreenMat = new THREE.MeshStandardMaterial({
    map: createDemoScreenTex(),
    emissive: 0x123a6a,
    emissiveIntensity: 0.55,
    roughness: 0.22,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    map: createLineTrackMatTex(),
    roughness: 0.72,
  });

  // ==================== 1. GROUNDS, STREET & PAVED FORECOURT ====================
  const grassGround = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mats.grassMat);
  grassGround.rotation.x = -Math.PI / 2;
  grassGround.position.y = -0.05;
  grassGround.receiveShadow = true;
  group.add(grassGround);

  // Thrissur approach road in front
  const road = new THREE.Mesh(new THREE.BoxGeometry(110, 0.08, 9), mats.asphaltMat);
  road.position.set(0, -0.01, 21.5);
  road.receiveShadow = true;
  group.add(road);

  // Paved forecourt & parking apron
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(34, 0.1, 14), mats.paverMat);
  forecourt.position.set(0, 0.0, 10.5);
  forecourt.receiveShadow = true;
  group.add(forecourt);
  walkTargets.push(forecourt);

  // Low compound wall along left/right edges
  for (const wx of [-17.5, 17.5]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.5, 34), cleanWhiteMat);
    wall.position.set(wx, 0.75, 0.5);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);
    boxColliders.push({
      id: `rt_compound_${wx > 0 ? 'east' : 'west'}`,
      minX: wx - 0.35,
      maxX: wx + 0.35,
      minZ: -17,
      maxZ: 18,
    });
  }

  // Tropical Kerala palm accents outside
  const palmCoords: Array<[number, number]> = [
    [-15.2, 13.5],
    [15.2, 13.5],
    [-15.4, 4.5],
    [15.4, 4.5],
    [-15.0, -14.0],
    [15.0, -14.0],
  ];
  for (let i = 0; i < palmCoords.length; i++) {
    const [px, pz] = palmCoords[i];
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 5.4, 8), mats.trunkMat);
    trunk.position.set(px, 2.7, pz);
    trunk.castShadow = true;
    group.add(trunk);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), mats.leafMat);
    crown.scale.set(1.2, 0.65, 1.2);
    crown.position.set(px, 5.5, pz);
    crown.castShadow = true;
    group.add(crown);
    circleColliders.push({ id: `rt_palm_${i}`, x: px, z: pz, radius: 0.45 });
  }

  // ==================== 2. BUILDING SHELL (PRACTICAL 2-STORY WHITE & ELECTRIC-BLUE) ====================
  // Interior bright ceramic tile floor (walkable: x -12.5..+12.5, z -15..+4.2)
  const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.14, 19.6), mats.corridorFloorMat);
  interiorFloor.position.set(0, 0.02, -5.4);
  interiorFloor.receiveShadow = true;
  group.add(interiorFloor);
  walkTargets.push(interiorFloor);

  // Exterior walls (ground floor height = 4.0m, upper floor = 3.8m)
  // Back wall (z = -15.2) + crisp electric-blue interior dado stripe
  const bBackWall = new THREE.Mesh(new THREE.BoxGeometry(25.6, 8.0, 0.4), cleanWhiteMat);
  bBackWall.position.set(0, 4.0, -15.2);
  bBackWall.castShadow = true;
  bBackWall.receiveShadow = true;
  group.add(bBackWall);
  const backDado = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.22, 0.06), electricBlueMat);
  backDado.position.set(0, 1.05, -14.96);
  group.add(backDado);
  boxColliders.push({ id: 'rt_wall_back', minX: -13, maxX: 13, minZ: -15.6, maxZ: -14.9 });

  // Left & Right side walls (x = -12.8, +12.8)
  for (const sx of [-12.8, 12.8]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.0, 19.8), cleanWhiteMat);
    sideWall.position.set(sx, 4.0, -5.4);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);
    boxColliders.push({
      id: `rt_wall_${sx > 0 ? 'east' : 'west'}`,
      minX: sx - 0.35,
      maxX: sx + 0.35,
      minZ: -15.6,
      maxZ: 4.7,
    });
  }

  // Front facade left & right glass-wall flanks (leaving a wide 5.2m central entrance x: -2.6..+2.6 at z = +4.4)
  for (const side of [-1, 1]) {
    const fx = side * 7.7;
    // Lower knee wall
    const knee = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 0.36), cleanWhiteMat);
    knee.position.set(fx, 0.45, 4.4);
    knee.castShadow = true;
    group.add(knee);
    // Glass storefront window
    const win = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.8, 0.12), glassEntranceMat);
    win.position.set(fx, 2.3, 4.4);
    group.add(win);
    // Electric-blue vertical architectural fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 7.9, 0.65), electricBlueMat);
    fin.position.set(side * 12.6, 3.95, 4.55);
    fin.castShadow = true;
    group.add(fin);

    boxColliders.push({
      id: `rt_front_${side < 0 ? 'left' : 'right'}`,
      minX: fx - 5.1,
      maxX: fx + 5.1,
      minZ: 4.05,
      maxZ: 4.75,
    });
  }

  // Entrance canopy & electric-blue fascia ribbon
  const entryCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.32, 2.6), electricBlueMat);
  entryCanopy.position.set(0, 3.88, 5.4);
  entryCanopy.castShadow = true;
  group.add(entryCanopy);

  // Upper 2nd floor front facade (clean modern white + blue strip + glass ribbon window)
  const upperFront = new THREE.Mesh(new THREE.BoxGeometry(25.6, 3.9, 0.42), cleanWhiteMat);
  upperFront.position.set(0, 6.05, 4.4);
  upperFront.castShadow = true;
  group.add(upperFront);

  const upperRibbonWin = new THREE.Mesh(new THREE.BoxGeometry(20.5, 1.65, 0.14), mats.windowGlassMat);
  upperRibbonWin.position.set(0, 6.15, 4.58);
  group.add(upperRibbonWin);

  const blueRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(26.2, 0.38, 20.4), electricBlueMat);
  blueRoofTrim.position.set(0, 8.1, -5.4);
  group.add(blueRoofTrim);

  // Ground floor ceiling (y = 4.05) + bright LED ceiling panels inside
  const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(25.4, 0.2, 19.6), cleanWhiteMat);
  ceilingSlab.position.set(0, 4.05, -5.4);
  group.add(ceilingSlab);
  for (const lx of [-8, 0, 8]) {
    for (const lz of [-11, -3, 1.8]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 0.9), ledCeilingMat);
      panel.position.set(lx, 3.92, lz);
      group.add(panel);
    }
  }

  // Main Illuminated Signboard: "RAPID TECH — Robotics & Embedded Systems"
  const mainSignMat = mats.createSignMaterial(
    ['RAPID TECH', 'ROBOTICS & EMBEDDED SYSTEMS PROJECT CENTRE'],
    '#0d47a1',
    '#0b2c68',
    '#5ce1ff',
    '#ffffff',
    768,
    176
  );
  const mainSign = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.55, 0.22), mainSignMat);
  mainSign.position.set(0, 4.68, 4.75);
  group.add(mainSign);

  // Animated glass entrance doors (default open so Sishna can walk right in effortlessly!)
  const makeGlassDoor = (id: string, pivotX: number, dir: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(pivotX, 0.08, 4.4);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.9, 0.08), glassEntranceMat);
    pane.position.set(dir * 0.6, 1.45, 0);
    pivot.add(pane);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), mats.metalSteelMat);
    handle.position.set(dir * 1.05, 1.25, 0.08);
    pivot.add(handle);
    const openRot = dir * -Math.PI * 0.48;
    pivot.rotation.y = openRot;
    group.add(pivot);
    doors.push({
      id,
      pivot,
      colliderId: `${id}_col`,
      closedRotY: 0,
      openRotY: openRot,
      isOpen: true,
      currentRotY: openRot,
    });
  };
  makeGlassDoor('rt_door_left', -2.5, 1);
  makeGlassDoor('rt_door_right', 2.5, -1);

  // ==================== 3. EXTERIOR PARKED CAR & KERALA BIKES ====================
  // Compact hatchback car parked neatly on the left forecourt
  const car = new THREE.Group();
  car.position.set(-9.5, 0.06, 11.4);
  car.rotation.y = 0.12;
  group.add(car);
  const carBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b78b8, roughness: 0.28, metalness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.85 });
  const carLower = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.68, 3.85), carBodyMat);
  carLower.position.y = 0.54;
  carLower.castShadow = true;
  car.add(carLower);
  const carCabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), mats.windowGlassMat);
  carCabin.position.set(0, 1.12, -0.15);
  carCabin.castShadow = true;
  car.add(carCabin);
  const carRoof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.92), carBodyMat);
  carRoof.position.set(0, 1.42, -0.15);
  car.add(carRoof);
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-1.22, 1.22]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      car.add(wheel);
    }
  }
  boxColliders.push({ id: 'rt_parked_car', minX: -10.8, maxX: -8.2, minZ: 9.2, maxZ: 13.6 });

  // Two parked Kerala commuter bikes/scooters on the right forecourt
  const bikeColors = [0xd6362c, 0x242830];
  for (let b = 0; b < 2; b++) {
    const bike = new THREE.Group();
    bike.position.set(7.8 + b * 1.9, 0.06, 10.8);
    bike.rotation.y = -0.25;
    group.add(bike);
    const bMat = new THREE.MeshStandardMaterial({ color: bikeColors[b], roughness: 0.35, metalness: 0.45 });
    for (const wz of [-0.62, 0.62]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.28, wz);
      bike.add(w);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 1.35), bMat);
    frame.position.set(0, 0.62, 0);
    frame.castShadow = true;
    bike.add(frame);
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.68, 8), mats.metalSteelMat);
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(0, 0.96, 0.48);
    bike.add(handleBar);
    circleColliders.push({ id: `rt_bike_${b}`, x: 7.8 + b * 1.9, z: 10.8, radius: 0.85 });
  }

  // ==================== 4. INTERIOR ZONE 1: RECEPTION & ENTRANCE ====================
  const recDesk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.85), cleanWhiteMat);
  recDesk.position.set(-4.6, 0.56, 1.6);
  recDesk.castShadow = true;
  recDesk.receiveShadow = true;
  group.add(recDesk);
  const recTrim = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.16, 0.88), electricBlueMat);
  recTrim.position.set(-4.6, 0.98, 1.6);
  group.add(recTrim);
  const recMonitor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.05), mats.screenGlowMat);
  recMonitor.position.set(-4.6, 1.36, 1.55);
  group.add(recMonitor);
  boxColliders.push({ id: 'rt_reception_desk', minX: -6.4, maxX: -2.8, minZ: 1.1, maxZ: 2.1 });

  // Visitor waiting bench on right side of entrance
  const waitBench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.48, 0.62), electricBlueMat);
  waitBench.position.set(5.4, 0.28, 2.2);
  waitBench.castShadow = true;
  group.add(waitBench);
  boxColliders.push({ id: 'rt_wait_bench', minX: 4.1, maxX: 6.7, minZ: 1.85, maxZ: 2.55 });
  interactables.push({
    id: 'rt_sit_reception',
    kind: 'sit',
    label: 'Reception Waiting Bench',
    actionVerb: 'Sit Down',
    position: new THREE.Vector3(5.4, 0.08, 1.1),
    radius: 2.1,
    seatPosition: new THREE.Vector3(5.4, 0.52, 2.2),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(5.4, 0.08, 1.1),
  });

  // ==================== 5. INTERIOR ZONE 2: ROBOTICS WORK AREA (WEST) ====================
  // Autonomous Rover test mat with line-follower track
  const roverMat = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.04, 4.4), trackMat);
  roverMat.position.set(-7.6, 0.09, -2.6);
  roverMat.receiveShadow = true;
  group.add(roverMat);

  // Animated 4-wheeled Autonomous Rover prototype
  const roverGroup = new THREE.Group();
  roverGroup.position.set(-7.6, 0.11, -2.6);
  group.add(roverGroup);
  const roverChassis = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 1.02), electricBlueMat);
  roverChassis.position.y = 0.22;
  roverChassis.castShadow = true;
  roverGroup.add(roverChassis);
  const roverPcb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.56), pcbGreenMat);
  roverPcb.position.y = 0.32;
  roverGroup.add(roverPcb);
  const roverSensor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.1), electricBlueGlowMat);
  roverSensor.position.set(0, 0.36, 0.46);
  roverGroup.add(roverSensor);
  for (const wx of [-0.42, 0.42]) {
    for (const wz of [-0.34, 0.34]) {
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), tireMat);
      rw.rotation.z = Math.PI / 2;
      rw.position.set(wx, 0.14, wz);
      roverGroup.add(rw);
    }
  }

  // 6-DOF Robotic Arm Prototype on workbench against west wall
  const armBench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 3.2), labBenchTopMat);
  armBench.position.set(-11.4, 0.48, -2.6);
  armBench.castShadow = true;
  group.add(armBench);
  boxColliders.push({ id: 'rt_arm_bench', minX: -12.3, maxX: -10.5, minZ: -4.3, maxZ: -0.9 });

  const robotArmBase = new THREE.Group();
  robotArmBase.position.set(-11.3, 0.94, -2.6);
  group.add(robotArmBase);
  const armPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.18, 14), mats.darkFrameMat);
  armPedestal.position.y = 0.09;
  robotArmBase.add(armPedestal);
  const armLower = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), mats.robotOrangeMat);
  armLower.position.set(0, 0.56, 0);
  robotArmBase.add(armLower);
  const armElbowPivot = new THREE.Group();
  armElbowPivot.position.set(0, 0.96, 0);
  robotArmBase.add(armElbowPivot);
  const armUpper = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.72, 0.13), mats.robotOrangeMat);
  armUpper.position.set(0.26, 0.24, 0);
  armUpper.rotation.z = -Math.PI * 0.34;
  armElbowPivot.add(armUpper);
  const armGripper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.22), mats.metalSteelMat);
  armGripper.position.set(0.58, 0.42, 0);
  armElbowPivot.add(armGripper);

  // ==================== 6. INTERIOR ZONE 3: EMBEDDED SYSTEMS WORKBENCHES (EAST) ====================
  const buildEmbeddedWorkbench = (id: string, bx: number, bz: number) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.88, 1.25), labBenchTopMat);
    bench.position.set(bx, 0.48, bz);
    bench.castShadow = true;
    bench.receiveShadow = true;
    group.add(bench);
    boxColliders.push({
      id,
      minX: bx - 2.35,
      maxX: bx + 2.35,
      minZ: bz - 0.68,
      maxZ: bz + 0.68,
    });

    // Oscilloscope with glowing sine-wave screen
    const oscBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.36), cleanWhiteMat);
    oscBody.position.set(bx - 1.35, 1.14, bz - 0.2);
    group.add(oscBody);
    const oscScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.28), oscScreenMat);
    oscScreen.position.set(bx - 1.35, 1.16, bz - 0.01);
    group.add(oscScreen);

    // Soldering station + yellow-blue controller box
    const solderBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.26), electricBlueMat);
    solderBox.position.set(bx - 0.2, 1.02, bz - 0.15);
    group.add(solderBox);

    // Microcontroller breadboard kit (green PCB + white breadboard)
    const kit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.38), pcbGreenMat);
    kit.position.set(bx + 0.65, 0.94, bz + 0.15);
    group.add(kit);

    // Lab laptop
    const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.36), mats.darkFrameMat);
    lapBase.position.set(bx + 1.55, 0.94, bz + 0.12);
    group.add(lapBase);
    const lapScreen = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.03), mats.screenGlowMat);
    lapScreen.position.set(bx + 1.55, 1.12, bz - 0.06);
    lapScreen.rotation.x = -0.18;
    group.add(lapScreen);
  };

  buildEmbeddedWorkbench('rt_emb_bench_1', 8.6, -1.2);
  buildEmbeddedWorkbench('rt_emb_bench_2', 8.6, -4.6);

  // Lab stool for sitting at Embedded Systems workbench
  const labStool = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.52, 12), mats.darkFrameMat);
  labStool.position.set(8.6, 0.3, -2.7);
  group.add(labStool);
  interactables.push({
    id: 'rt_sit_embedded',
    kind: 'sit',
    label: 'Embedded Workbench Stool',
    actionVerb: 'Sit at Workbench',
    position: new THREE.Vector3(8.6, 0.08, -2.7),
    radius: 2.0,
    seatPosition: new THREE.Vector3(8.6, 0.54, -2.7),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(6.2, 0.08, -2.7),
  });

  // ==================== 7. INTERIOR ZONE 4: 3D PRINTING & PROTOTYPING CORNER (NW) ====================
  const printerTable = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.88, 1.4), labBenchTopMat);
  printerTable.position.set(-9.2, 0.48, -11.8);
  printerTable.castShadow = true;
  group.add(printerTable);
  boxColliders.push({ id: 'rt_printer_table', minX: -11.7, maxX: -6.7, minZ: -12.6, maxZ: -11.0 });

  const printHeads: THREE.Mesh[] = [];
  for (let p = 0; p < 2; p++) {
    const px = -10.5 + p * 2.4;
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0.94, -11.8);
    group.add(pGroup);
    // Enclosed FDM 3D Printer frame
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.95), mats.darkFrameMat);
    pBase.position.y = 0.07;
    pGroup.add(pBase);
    const pEnclosure = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), glassEntranceMat);
    pEnclosure.position.y = 0.58;
    pGroup.add(pEnclosure);
    const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.96), electricBlueMat);
    pTop.position.y = 1.06;
    pGroup.add(pTop);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), mats.robotOrangeMat);
    head.position.set(0, 0.55, 0);
    pGroup.add(head);
    printHeads.push(head);
  }

  // ==================== 8. INTERIOR ZONE 5: COMPONENT STORAGE RACKS (NE) ====================
  const binColors = [0x0e7ae6, 0xe85a2a, 0xf2c94c, 0x2ecc71];
  for (let r = 0; r < 2; r++) {
    const rx = 8.4 + r * 2.6;
    const rack = new THREE.Group();
    rack.position.set(rx, 0.06, -12.6);
    group.add(rack);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.5, 0.72), mats.metalSteelMat);
    frame.position.y = 1.25;
    frame.castShadow = true;
    rack.add(frame);
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let b = 0; b < 4; b++) {
        const bin = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 0.34, 0.52),
          new THREE.MeshStandardMaterial({ color: binColors[(shelf + b) % binColors.length], roughness: 0.48 })
        );
        bin.position.set(-0.66 + b * 0.44, 0.42 + shelf * 0.54, 0.12);
        rack.add(bin);
      }
    }
    boxColliders.push({
      id: `rt_storage_rack_${r}`,
      minX: rx - 1.05,
      maxX: rx + 1.05,
      minZ: -13.1,
      maxZ: -12.1,
    });
  }

  // ==================== 9. INTERIOR ZONE 6: PROJECT DEMONSTRATION SPACE (NORTH-CENTER) ====================
  const demoScreen = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.14), demoScreenMat);
  demoScreen.position.set(0, 2.35, -14.85);
  group.add(demoScreen);

  const demoTable = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.86, 1.3), cleanWhiteMat);
  demoTable.position.set(0, 0.46, -11.4);
  demoTable.castShadow = true;
  group.add(demoTable);
  const demoTrim = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.1, 1.34), electricBlueMat);
  demoTrim.position.set(0, 0.88, -11.4);
  group.add(demoTrim);
  boxColliders.push({ id: 'rt_demo_table', minX: -2.0, maxX: 2.0, minZ: -12.15, maxZ: -10.65 });

  // Student project prototypes on the demo table (IoT greenhouse node + quadcopter drone frame)
  const iotBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.42), pcbGreenMat);
  iotBox.position.set(-1.1, 1.08, -11.4);
  group.add(iotBox);
  const dronePivot = new THREE.Group();
  dronePivot.position.set(1.05, 1.06, -11.4);
  group.add(dronePivot);
  const droneBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.32), electricBlueMat);
  dronePivot.add(droneBody);
  for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.04), mats.darkFrameMat);
    arm.rotation.y = ang;
    dronePivot.add(arm);
  }

  // Grounded demo seating bench facing the Project Demo Space
  const demoBench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.46, 0.58), mats.woodDeskMat);
  demoBench.position.set(0, 0.26, -8.4);
  demoBench.castShadow = true;
  group.add(demoBench);
  boxColliders.push({ id: 'rt_demo_bench', minX: -1.65, maxX: 1.65, minZ: -8.75, maxZ: -8.05 });
  interactables.push({
    id: 'rt_sit_demo',
    kind: 'sit',
    label: 'Project Demo Seating Bench',
    actionVerb: 'Sit for Demo',
    position: new THREE.Vector3(0, 0.08, -7.2),
    radius: 2.2,
    seatPosition: new THREE.Vector3(0, 0.5, -8.4),
    seatRotationY: Math.PI,
    exitPosition: new THREE.Vector3(0, 0.08, -7.2),
  });

  // ==================== 10. INTERACTABLES ====================
  interactables.push(
    {
      id: 'rt_directory',
      kind: 'directory_open',
      label: 'Rapid Tech Project Centre Guide',
      actionVerb: 'Open Guide',
      position: new THREE.Vector3(-4.2, 0.08, 3.0),
      radius: 2.6,
      xpReward: 15,
    },
    {
      id: 'rt_robotics_demo',
      kind: 'equipment_use',
      label: 'Autonomous Rover & 6-DOF Robotic Arm',
      actionVerb: 'Run Robotics Demo',
      position: new THREE.Vector3(-7.6, 0.08, 0.2),
      radius: 3.0,
      xpReward: 25,
    },
    {
      id: 'rt_embedded_inspect',
      kind: 'computer_use',
      label: 'Embedded Systems Oscilloscope & MCU Bench',
      actionVerb: 'Inspect Workbench',
      position: new THREE.Vector3(6.2, 0.08, -1.2),
      radius: 2.8,
      xpReward: 25,
    },
    {
      id: 'rt_3d_printer_run',
      kind: 'equipment_use',
      label: 'FDM 3D Printing & Prototyping Corner',
      actionVerb: 'Inspect 3D Printer',
      position: new THREE.Vector3(-8.8, 0.08, -9.6),
      radius: 2.8,
      xpReward: 25,
    },
    {
      id: 'rt_storage_browse',
      kind: 'dept_inspect',
      label: 'Electronic Component Storage Racks',
      actionVerb: 'Inspect Components',
      position: new THREE.Vector3(9.4, 0.08, -10.6),
      radius: 2.8,
      xpReward: 20,
    },
    {
      id: 'rt_live_project_demo',
      kind: 'stage_event',
      label: 'Student Robotics & IoT Project Demo',
      actionVerb: 'Start Live Demo',
      position: new THREE.Vector3(0, 0.08, -9.8),
      radius: 2.8,
      xpReward: 25,
    }
  );

  // ==================== 11. WALKABLE Y & ZONE LOOKUP ====================
  const sampleWalkableY = (x: number, z: number): number | null => {
    if (x < -16.8 || x > 16.8 || z < -14.8 || z > 17.2) return null;
    if (z <= 4.6 && (x < -12.4 || x > 12.4)) return null;
    return z <= 4.4 ? 0.09 : 0.05;
  };

  const getZoneInfo = (x: number, z: number): CampusZoneDef => {
    if (z > 4.4) return RAPID_TECH_ZONES[0]; // Exterior Forecourt & Parking
    if (z > -0.2) return RAPID_TECH_ZONES[1]; // Reception & Entrance
    if (z <= -7.2) {
      if (x < -4.2) return RAPID_TECH_ZONES[4]; // 3D Printing & Prototyping Corner
      if (x > 4.2) return RAPID_TECH_ZONES[5]; // Component Storage Racks
      return RAPID_TECH_ZONES[6]; // Project Demonstration Space
    }
    if (x < 0) return RAPID_TECH_ZONES[2]; // Robotics Work Area
    return RAPID_TECH_ZONES[3]; // Embedded Systems Workbenches
  };

  let demoBoostTimer = 0;

  const onCustomAction = (action: string) => {
    if (action === 'boost_demo') {
      demoBoostTimer = 6.0;
    }
  };

  const updateDynamic = (dt: number, elapsed: number) => {
    if (demoBoostTimer > 0) demoBoostTimer = Math.max(0, demoBoostTimer - dt);
    const spd = demoBoostTimer > 0 ? 2.4 : 1.0;

    // Smoothly articulate the 6-DOF robotic arm
    robotArmBase.rotation.y = Math.sin(elapsed * 0.85 * spd) * 0.95;
    armElbowPivot.rotation.z = Math.sin(elapsed * 1.35 * spd) * 0.35;

    // Autonomous rover glides smoothly around the painted line-follower loop
    const rAng = elapsed * 0.65 * spd;
    const rx = -7.6 + Math.cos(rAng) * 1.45;
    const rz = -2.6 + Math.sin(rAng) * 1.05;
    roverGroup.position.set(rx, 0.11, rz);
    roverGroup.rotation.y = -rAng;

    // 3D printer heads trace precision layer paths
    printHeads.forEach((h, idx) => {
      h.position.x = Math.sin(elapsed * (1.8 + idx * 0.5) * spd) * 0.26;
      h.position.z = Math.cos(elapsed * (1.4 + idx * 0.4) * spd) * 0.24;
    });

    // Subtle rotation on demo drone showcase
    dronePivot.rotation.y = elapsed * 0.7;
  };

  return {
    group,
    zones: RAPID_TECH_ZONES,
    walkTargets,
    doors,
    sampleWalkableY,
    getZoneInfo,
    bounds: { minX: -16.8, maxX: 16.8, minZ: -14.8, maxZ: 17.2 },
    defaultAerialTarget: new THREE.Vector3(0, 2.5, -2.5),
    defaultAerialDist: 42,
    navCellSize: 1.0,
    defaultCamDist: 6.8,
    updateDynamic,
    onCustomAction,
  };
}
