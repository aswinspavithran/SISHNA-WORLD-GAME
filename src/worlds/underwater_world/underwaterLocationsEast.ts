import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { UnderwaterMaterials } from './underwaterMaterials';
import { buildCoralCluster, buildGeodesicDome, type UnderwaterLocationsHandle } from './underwaterLocationsWest';
import type {
  UnderwaterBoxCollider,
  UnderwaterCircleCollider,
  UnderwaterInteractable,
} from './underwaterTypes';

/**
 * Builds Eastern & Southern Underwater Locations:
 *   - Location 05: MARINE LIFE SANCTUARY (54, -12.0, -34)
 *   - Location 06: DEEP OCEAN ZONE (80, -22.5, -2) — Abyssal Trench, Cave & Hydrothermal Vents
 *   - Location 08: CORAL GARDEN (6, -14.0, 26) — Radiant Coral-Tree Fountain & Colorful Reefs
 *   - Location 09: SUNKEN RUINS (44, -13.5, 6) — Crumbling Arches, Fallen Pillars & Giant Sea-God Statue (.glb)
 *   - Location 10: OCEAN OBSERVATORY (66, -11.5, 42) — Cliff-Perched Glass Sphere, Glowing Blue Core & Lounge
 */
export function buildUnderwaterLocationsEast(
  mats: UnderwaterMaterials,
  interactables: UnderwaterInteractable[],
  _boxColliders: UnderwaterBoxCollider[],
  circleColliders: UnderwaterCircleCollider[]
): UnderwaterLocationsHandle {
  const group = new THREE.Group();
  group.name = 'UnderwaterLocationsEast';
  const walkTargets: THREE.Object3D[] = [];
  const animatedCores: THREE.Object3D[] = [];
  const ventPlumes: THREE.Points[] = [];

  const gltfLoader = new GLTFLoader();

  // =========================================================================
  // LOCATION 05 — MARINE LIFE SANCTUARY (54, -12.0, -34)
  // =========================================================================
  {
    const sx = 54;
    const sy = -12.0;
    const sz = -34;
    const sancGrp = new THREE.Group();
    sancGrp.position.set(sx, sy, sz);
    group.add(sancGrp);

    // Natural sunlit stone reef arches framing the sanctuary
    const archSpecs: Array<[number, number, number, number]> = [
      [-7.5, -3.5, 0.35, 5.2],
      [7.8, -5.0, -0.45, 5.6],
      [0.5, 7.5, 0.12, 4.8],
    ];
    for (const [ax, az, rotY, rad] of archSpecs) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(rad, 1.15, 8, 18, Math.PI),
        mats.ruinsStone
      );
      arch.position.set(ax, 0.5, az);
      arch.rotation.y = rotY;
      sancGrp.add(arch);
    }

    // Rich coral beds & swaying kelp sea plants
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 7.5 + (i % 4) * 3.2;
      const coral = buildCoralCluster(mats, i, 1.35 + (i % 3) * 0.35);
      coral.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
      sancGrp.add(coral);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.3;
      const r = 5.5 + (i % 3) * 3.8;
      const kelp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 3.8 + (i % 3) * 1.1, 6), mats.seaPlantMat);
      kelp.position.set(Math.cos(a) * r, 1.8, Math.sin(a) * r);
      kelp.rotation.z = Math.sin(i) * 0.18;
      sancGrp.add(kelp);
    }

    // Sanctuary Observation Deck & Seating
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.45, 16), mats.pathStone);
    deck.position.set(-2.5, 0.15, 4.5);
    sancGrp.add(deck);
    walkTargets.push(deck);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.8), mats.seatFabric);
    bench.position.set(-2.5, 0.55, 5.5);
    sancGrp.add(bench);
    interactables.push({
      id: 'sanctuary_bench',
      kind: 'sit',
      label: 'Marine Sanctuary Reef Bench',
      actionVerb: 'Sit',
      position: new THREE.Vector3(sx - 2.5, sy, sz + 5.5),
      radius: 3.0,
      seatPosition: new THREE.Vector3(sx - 2.5, sy + 0.82, sz + 5.5),
      seatRotationY: Math.PI,
      exitPosition: new THREE.Vector3(sx - 2.5, sy + 0.25, sz + 3.8),
    });

    // Sanctuary Pearl Relic
    const relic = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), mats.pearlOrb);
    relic.position.set(2.5, 1.3, -2.5);
    sancGrp.add(relic);
    animatedCores.push(relic);
    interactables.push({
      id: 'pearl_sanctuary',
      kind: 'pearl_relic',
      label: 'Sanctuary Tide Pearl',
      actionVerb: 'Attune Pearl',
      position: new THREE.Vector3(sx + 2.5, sy, sz - 2.5),
      radius: 3.2,
    });
  }

  // =========================================================================
  // LOCATION 06 — DEEP OCEAN ZONE (80, -22.5, -2) — ABYSSAL TRENCH & CAVE
  // =========================================================================
  {
    const dx = 80;
    const dy = -22.5;
    const dz = -2;
    const deepGrp = new THREE.Group();
    deepGrp.position.set(dx, dy, dz);
    group.add(deepGrp);

    // Towering jagged volcanic abyssal cliffs enclosing the trench
    const cragSpecs: Array<[number, number, number, number]> = [
      [-10, -14, 15, 4.6],
      [2, -16, 18, 5.2],
      [13, -12, 17, 4.8],
      [15, 2, 16, 5.0],
      [12, 13, 14, 4.5],
      [-2, 16, 13, 4.4],
    ];
    for (const [cx, cz, ch, cr] of cragSpecs) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(cr, ch, 7), mats.abyssRock);
      spire.position.set(cx, ch * 0.45, cz);
      deepGrp.add(spire);
      circleColliders.push({ id: `abyss_crag_${cx}_${cz}`, x: dx + cx, z: dz + cz, radius: cr * 0.78 });
    }

    // Mysterious Deep-Sea Cave Entrance with hanging stalactites & bioluminescent interior glow
    const caveArch = new THREE.Mesh(
      new THREE.TorusGeometry(6.2, 2.2, 8, 16, Math.PI),
      mats.abyssRock
    );
    caveArch.position.set(7.5, 0.4, -7.5);
    caveArch.rotation.y = -Math.PI * 0.35;
    deepGrp.add(caveArch);

    for (let i = 0; i < 6; i++) {
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.4, 6), mats.abyssRock);
      stal.position.set(5.5 + i * 0.9, 5.6 - Math.abs(i - 2.5) * 0.4, -8.5 + i * 0.35);
      stal.rotation.x = Math.PI;
      deepGrp.add(stal);
    }

    // Glowing Hydrothermal Vents with rising thermal plume particles
    const ventCoords: Array<[number, number]> = [
      [2.5, 4.5],
      [-4.5, -5.5],
      [6.5, 6.2],
    ];
    for (const [vx, vz] of ventCoords) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.65, 3.8, 9), mats.abyssRock);
      chimney.position.set(vx, 1.8, vz);
      deepGrp.add(chimney);
      const magma = new THREE.Mesh(new THREE.CircleGeometry(0.62, 10), mats.violetGlow);
      magma.rotation.x = -Math.PI / 2;
      magma.position.set(vx, 3.74, vz);
      deepGrp.add(magma);
      circleColliders.push({ id: `vent_${vx}_${vz}`, x: dx + vx, z: dz + vz, radius: 1.5 });

      const pCount = 32;
      const pGeo = new THREE.BufferGeometry();
      const pPos = new Float32Array(pCount * 3);
      for (let k = 0; k < pCount; k++) {
        pPos[k * 3] = vx + (Math.random() - 0.5) * 0.9;
        pPos[k * 3 + 1] = 3.8 + Math.random() * 8.0;
        pPos[k * 3 + 2] = vz + (Math.random() - 0.5) * 0.9;
      }
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0x7c9eff,
        size: 0.45,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const pts = new THREE.Points(pGeo, pMat);
      deepGrp.add(pts);
      ventPlumes.push(pts);
    }
  }

  // =========================================================================
  // LOCATION 08 — CORAL GARDEN (6, -14.0, 26) — RADIANT CORAL-TREE FOUNTAIN
  // =========================================================================
  {
    const gx = 6;
    const gy = -14.0;
    const gz = 26;
    const garGrp = new THREE.Group();
    garGrp.position.set(gx, gy, gz);
    group.add(garGrp);

    // Circular illuminated garden promenade ring
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(11.8, 12.6, 0.5, 28), mats.pathStone);
    plaza.position.y = -0.25;
    plaza.receiveShadow = true;
    garGrp.add(plaza);
    walkTargets.push(plaza);

    // CENTRAL RADIANT CORAL-TREE FOUNTAIN (Iconic Reference Centerpiece!)
    const basin = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.42, 8, 28), mats.pearlMarble);
    basin.rotation.x = Math.PI / 2;
    basin.position.y = 0.42;
    garGrp.add(basin);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.6, 24), mats.cyanGlow);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.35;
    garGrp.add(pool);
    circleColliders.push({ id: 'coral_fountain_basin', x: gx, z: gz, radius: 4.1 });

    // Glowing sculptural coral trunk & multi-tier radiant umbrella canopy
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.35, 5.2, 10), mats.coralOrange);
    trunk.position.y = 2.6;
    garGrp.add(trunk);

    const canopyTiers: Array<[number, number, number, THREE.Material]> = [
      [0, 5.6, 4.6, mats.coralPurple],
      [-2.4, 4.6, 2.5, mats.coralPink],
      [2.4, 4.8, 2.6, mats.coralBlue],
      [0, 4.5, 2.4, mats.coralOrange],
    ];
    for (const [cx, cy, cr, cMat] of canopyTiers) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 0.45, 0.72, 14), cMat);
      cap.position.set(cx, cy, 0);
      garGrp.add(cap);
    }
    // Cascading luminous water curtains from the coral canopy
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stream = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 5.2), mats.waterfallMat);
      stream.position.set(Math.cos(a) * 2.5, 2.8, Math.sin(a) * 2.5);
      stream.rotation.y = -a + Math.PI * 0.5;
      garGrp.add(stream);
    }

    // Lush colorful coral garden beds (pink, orange, purple, blue, red)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 12.5 + (i % 3) * 2.4;
      const coral = buildCoralCluster(mats, i, 1.45 + (i % 2) * 0.5);
      coral.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
      garGrp.add(coral);
    }

    // Garden resting bench facing the radiant fountain
    const gBench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.55, 0.8), mats.seatFabric);
    gBench.position.set(0, 0.28, 7.6);
    garGrp.add(gBench);
    interactables.push({
      id: 'coral_garden_bench',
      kind: 'sit',
      label: 'Coral Garden Fountain Bench',
      actionVerb: 'Sit',
      position: new THREE.Vector3(gx, gy, gz + 7.6),
      radius: 2.8,
      seatPosition: new THREE.Vector3(gx, gy + 0.52, gz + 7.6),
      seatRotationY: Math.PI,
      exitPosition: new THREE.Vector3(gx, gy, gz + 9.0),
    });
  }

  // =========================================================================
  // LOCATION 09 — SUNKEN RUINS (44, -13.5, 6) — ARCHES & GIANT SEA-GOD STATUE
  // =========================================================================
  {
    const rx = 44;
    const ry = -13.5;
    const rz = 6;
    const ruinsGrp = new THREE.Group();
    ruinsGrp.position.set(rx, ry, rz);
    group.add(ruinsGrp);

    // Ancient weathered stepped temple floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 18), mats.ruinsStone);
    floor.position.y = -0.3;
    floor.receiveShadow = true;
    ruinsGrp.add(floor);
    walkTargets.push(floor);

    // Crumbling ancient stone arches
    const ruinArches: Array<[number, number, number]> = [
      [-7.2, 5.2, 0.25],
      [7.2, 4.8, -0.30],
      [-8.0, -4.5, 1.35],
    ];
    for (const [ax, az, rotY] of ruinArches) {
      const aGrp = new THREE.Group();
      aGrp.position.set(ax, 0, az);
      aGrp.rotation.y = rotY;
      for (const sx of [-2.4, 2.4]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.6, 1.1), mats.ruinsStone);
        p.position.set(sx, 2.3, 0);
        aGrp.add(p);
      }
      const lintel = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.55, 7, 14, Math.PI), mats.ruinsStone);
      lintel.position.y = 4.6;
      aGrp.add(lintel);
      ruinsGrp.add(aGrp);
    }

    // Fallen ancient fluted pillars & warm glowing underwater lanterns
    for (const [fx, fz, rotY] of [
      [-4.2, 2.2, 0.6],
      [6.4, -2.5, -0.8],
    ]) {
      const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 4.4, 10), mats.ruinsStone);
      fallen.position.set(fx, 0.55, fz);
      fallen.rotation.z = Math.PI * 0.48;
      fallen.rotation.y = rotY;
      ruinsGrp.add(fallen);
    }
    for (const [lx, lz] of [
      [-4.2, 6.8],
      [4.2, 6.8],
      [-5.2, -1.5],
      [5.2, -1.5],
    ]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.6, 8), mats.ruinsStone);
      post.position.set(lx, 0.8, lz);
      ruinsGrp.add(post);
      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mats.goldGlow);
      lantern.position.set(lx, 1.85, lz);
      ruinsGrp.add(lantern);
    }

    // Load Sculpted Giant Sea-God Statue holding Golden Trident (.glb from Blender!)
    const statueAnchor = new THREE.Group();
    statueAnchor.position.set(0, 0.0, -3.8);
    ruinsGrp.add(statueAnchor);
    circleColliders.push({ id: 'sea_god_statue', x: rx, z: rz - 3.8, radius: 2.6 });

    gltfLoader.load(
      'assets/models/underwater_world/sea_god_statue.glb',
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.38);
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        statueAnchor.add(model);
      },
      undefined,
      (err) => {
        console.warn('Could not load sea_god_statue.glb:', err);
      }
    );

    interactables.push({
      id: 'inspect_sea_god',
      kind: 'statue_inspect',
      label: 'Giant Sea-God Statue',
      actionVerb: 'Examine Statue',
      position: new THREE.Vector3(rx, ry, rz - 0.5),
      radius: 4.5,
    });
  }

  // =========================================================================
  // LOCATION 10 — OCEAN OBSERVATORY (66, -11.5, 42) — GLASS SPHERE & BLUE CORE
  // =========================================================================
  {
    const ox = 66;
    const oy = -11.5;
    const oz = 42;
    const obsGrp = new THREE.Group();
    obsGrp.position.set(ox, oy, oz);
    group.add(obsGrp);

    // Dramatic cliff foundation buttress supporting the sphere
    const cliffBase = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 13.8, 6.2, 16), mats.ruinsStone);
    cliffBase.position.y = -3.1;
    obsGrp.add(cliffBase);

    // Transparent Geodesic Glass Sphere Dome
    const sphereDome = buildGeodesicDome(10.2, mats, { glassMat: mats.observatoryGlass });
    obsGrp.add(sphereDome.group);
    walkTargets.push(sphereDome.floor);

    // GLOWING BLUE HOLOGRAPHIC OCEAN CORE CENTERPIECE!
    const corePed = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.4, 0.9, 18), mats.stationMetal);
    corePed.position.y = 0.45;
    obsGrp.add(corePed);
    circleColliders.push({ id: 'obs_blue_core', x: ox, z: oz, radius: 2.3 });

    const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.85, 2), mats.cyanGlow);
    coreOrb.position.y = 3.6;
    obsGrp.add(coreOrb);
    animatedCores.push(coreOrb);

    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.55 + r * 0.55, 0.08, 6, 32),
        r === 1 ? mats.violetGlow : mats.cyanGlow
      );
      ring.position.y = 3.6;
      ring.rotation.set(0.45 * (r + 1), 0.7 * r, 0.35 * r);
      obsGrp.add(ring);
      animatedCores.push(ring);
    }

    // Interior Observation Lounge Curved Seating & Consoles
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const d = 6.2;
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.0), mats.seatFabric);
      sofa.position.set(Math.cos(a) * d, 0.32, Math.sin(a) * d);
      sofa.lookAt(0, 0.32, 0);
      obsGrp.add(sofa);

      const consoleStand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.15, 0.55), mats.stationMetal);
      consoleStand.position.set(Math.cos(a) * 8.2, 0.58, Math.sin(a) * 8.2);
      consoleStand.lookAt(0, 0.58, 0);
      obsGrp.add(consoleStand);
    }

    // Panoramic Ocean Observatory Vista Interactable
    interactables.push({
      id: 'observatory_vista',
      kind: 'observatory_vista',
      label: 'Ocean Observatory Panoramic Lounge',
      actionVerb: 'Gaze Through Dome',
      position: new THREE.Vector3(ox + 4.8, oy, oz - 3.6),
      radius: 3.6,
      viewOrigin: new THREE.Vector3(ox + 2.5, oy + 4.2, oz - 2.0),
      viewLookAt: new THREE.Vector3(44, -10, -24),
    });

    // Observatory Pearl Relic
    interactables.push({
      id: 'pearl_observatory',
      kind: 'pearl_relic',
      label: 'Abyssal Observatory Pearl',
      actionVerb: 'Attune Pearl',
      position: new THREE.Vector3(ox - 4.2, oy, oz + 3.8),
      radius: 3.2,
    });
  }

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      for (let i = 0; i < animatedCores.length; i++) {
        animatedCores[i].rotation.y = elapsed * (0.5 + (i % 3) * 0.22);
        animatedCores[i].rotation.x += 0.004 * ((i % 2) ? 1 : -1);
      }
      for (const pts of ventPlumes) {
        const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) + 0.045;
          if (y > 12.2) y = 3.8;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
