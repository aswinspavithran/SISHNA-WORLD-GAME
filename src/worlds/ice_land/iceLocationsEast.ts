import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { IceLandMaterials } from './iceMaterials';
import { sampleIceTerrainHeight } from './iceTerrain';
import type {
  IceBoxCollider,
  IceCircleCollider,
  IceInteractable,
} from './iceTypes';
import type { IceLocationsHandle } from './iceLocationsWest';

/**
 * Helper: builds a detailed two-story alpine half-timbered snow cottage (Collage 04).
 */
function createSnowVillageCottage(mats: IceLandMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.4, 4.2), mats.bridgeStone);
  stoneBase.position.y = 0.7;
  stoneBase.castShadow = true;
  stoneBase.receiveShadow = true;
  g.add(stoneBase);

  const upperTimber = new THREE.Mesh(new THREE.BoxGeometry(5.3, 2.5, 4.5), mats.alpineWood);
  upperTimber.position.y = 2.65;
  upperTimber.castShadow = true;
  g.add(upperTimber);

  // Steep snow-blanketed gable roof
  const roofGeo = new THREE.ConeGeometry(4.1, 3.0, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roof = new THREE.Mesh(roofGeo, mats.snowRoof);
  roof.position.y = 5.35;
  roof.scale.set(1.1, 1.0, 0.96);
  roof.castShadow = true;
  g.add(roof);

  // Stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.3, 0.68), mats.bridgeStone);
  chimney.position.set(-1.3, 5.7, -0.7);
  g.add(chimney);

  // Cozy front wooden balcony
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 0.95), mats.darkTimber);
  balcony.position.set(0, 1.85, 2.6);
  g.add(balcony);

  // Warm golden doorway & glowing windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.14), mats.warmWindowGlow);
  door.position.set(0, 1.05, 2.14);
  g.add(door);

  for (const wx of [-1.45, 0, 1.45]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.85, 0.14), mats.warmWindowGlow);
    win.position.set(wx, 2.8, 2.28);
    g.add(win);
  }
  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 1.2), mats.warmWindowGlow);
    sw.position.set(side * 2.68, 2.8, 0);
    g.add(sw);
  }

  return g;
}

/**
 * Helper: builds an ornate carved translucent ice arch crowned with a crystalline snowflake crest (Collage 03!).
 */
function createOrnateIceArch(mats: IceLandMaterials, span = 4.6, height = 5.2): THREE.Group {
  const g = new THREE.Group();

  for (const side of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, height * 0.72, 8), mats.polishedSculptureIce);
    col.position.set(side * span * 0.5, height * 0.36, 0);
    g.add(col);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 6), mats.clearTransparentIce);
    spire.position.set(side * span * 0.5, height * 0.72 + 0.9, 0);
    g.add(spire);
  }

  const arch = new THREE.Mesh(new THREE.TorusGeometry(span * 0.5, 0.32, 8, 20, Math.PI), mats.polishedSculptureIce);
  arch.position.set(0, height * 0.68, 0);
  g.add(arch);

  // Snowflake star crest atop the arch
  const crest = new THREE.Group();
  crest.position.set(0, height * 0.68 + span * 0.5 + 0.55, 0);
  for (let i = 0; i < 3; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.55, 0.12), mats.clearTransparentIce);
    ray.rotation.z = (i * Math.PI) / 3;
    crest.add(ray);
  }
  g.add(crest);

  // Hanging icicles along inner arch curve
  for (let i = -2; i <= 2; i++) {
    const ang = Math.PI * 0.5 + i * 0.35;
    const ih = 0.65 - Math.abs(i) * 0.08;
    const ic = new THREE.Mesh(new THREE.ConeGeometry(0.08, ih, 4), mats.icicleIce);
    ic.rotation.x = Math.PI;
    ic.position.set(Math.cos(ang) * (span * 0.48), height * 0.68 + Math.sin(ang) * (span * 0.48) - ih * 0.5, 0);
    g.add(ic);
  }

  return g;
}

/**
 * Helper: builds a Giant Carved Snowflake Monolith ice sculpture.
 */
function createSnowflakeMonolith(mats: IceLandMaterials, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.8, 8), mats.thickGlacierIce);
  ped.position.y = 0.4;
  g.add(ped);

  const star = new THREE.Group();
  star.position.y = 2.65;
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.2, 0.22), mats.polishedSculptureIce);
    arm.rotation.z = (i * Math.PI) / 3;
    star.add(arm);
  }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), mats.clearTransparentIce);
  star.add(core);
  g.add(star);

  return g;
}

function addBench(
  parent: THREE.Group,
  mats: IceLandMaterials,
  interactables: IceInteractable[],
  id: string,
  label: string,
  x: number,
  y: number,
  z: number,
  rotY: number
): void {
  const bench = new THREE.Group();
  bench.position.set(x, y, z);
  bench.rotation.y = rotY;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.62), mats.alpineWood);
  seat.position.y = 0.48;
  bench.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.1), mats.alpineWood);
  back.position.set(0, 0.78, -0.26);
  bench.add(back);
  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.56), mats.darkTimber);
    leg.position.set(lx, 0.24, 0);
    bench.add(leg);
  }
  parent.add(bench);

  const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  interactables.push({
    id,
    kind: 'sit',
    label,
    actionVerb: 'Sit',
    position: new THREE.Vector3(x, y + 0.5, z),
    radius: 2.6,
    seatPosition: new THREE.Vector3(x, y + 0.52, z),
    seatRotationY: rotY,
    exitPosition: new THREE.Vector3(x + forward.x * 1.15, y, z + forward.z * 1.15),
  });
}

/**
 * Loads a Blender-sculpted .glb ice sculpture and applies our museum-grade polishedSculptureIce material
 * with automatic ground normalization (minY = 0).
 */
function loadSculptedIceGLB(
  loader: GLTFLoader,
  url: string,
  targetHeight: number,
  mat: THREE.Material,
  parent: THREE.Group,
  pos: THREE.Vector3,
  rotY: number
): void {
  loader.load(
    url,
    (gltf) => {
      const root = gltf.scene;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.material = mat;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.01 ? targetHeight / size.y : 1.0;
      root.scale.setScalar(scale);

      const scaledBox = new THREE.Box3().setFromObject(root);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);
      root.position.set(pos.x - center.x, pos.y - scaledBox.min.y, pos.z - center.z);
      root.rotation.y = rotY;
      parent.add(root);
    },
    undefined,
    () => {
      // Graceful fallback only if GLB fails to fetch
      const fallback = new THREE.Mesh(new THREE.OctahedronGeometry(targetHeight * 0.35), mat);
      fallback.position.set(pos.x, pos.y + targetHeight * 0.45, pos.z);
      parent.add(fallback);
    }
  );
}

/**
 * Builds Ice Land Locations 04, 06, 07, 08 (Eastern & Front-Center Half):
 * - 04 Crystal Ice Palace (Giant Glowing Faceted Crystal Dome, blue-violet spires, courtyard fountain, hall & terraces)
 * - 06 Ice Sculpture Garden (Blender-sculpted Grand Ice Pegasus centerpiece, Ice Wolf, Ice Dancer, Ornate Ice Arches, Snowflake Monolith)
 * - 07 Snow Village (Alpine cottages, Tall Church Spire, festive square, lanterns along flowing stream)
 * - 08 Glacier Bridge (Four glowing ice-and-stone bridge turrets, snowflake deck medallion & abutment benches)
 */
export function buildIceLocationsEast(
  mats: IceLandMaterials,
  interactables: IceInteractable[],
  boxColliders: IceBoxCollider[],
  circleColliders: IceCircleCollider[]
): IceLocationsHandle {
  const group = new THREE.Group();
  group.name = 'IceLocationsEast';
  const walkTargets: THREE.Object3D[] = [];
  const gltfLoader = new GLTFLoader();
  const rotatingAccents: THREE.Object3D[] = [];

  // =========================================================================
  // LOCATION 04 · CRYSTAL ICE PALACE (Upper-Right Terrace: +60, -42, Y: 12.8m)
  // =========================================================================
  {
    const px = 60;
    const pz = -42;
    const py = 12.8;
    const palace = new THREE.Group();
    palace.position.set(px, py, pz);

    // Grand circular terraced crystalline courtyard (walkable!)
    const baseTerrace = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 19.8, 1.2, 16), mats.frostedWhiteIce);
    baseTerrace.position.y = -0.6;
    baseTerrace.receiveShadow = true;
    palace.add(baseTerrace);
    walkTargets.push(baseTerrace);

    // Reflective interior crystal palace hall floor
    const hallFloor = new THREE.Mesh(new THREE.CircleGeometry(11.5, 24), mats.clearTransparentIce);
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(0, 0.08, -2.0);
    palace.add(hallFloor);
    walkTargets.push(hallFloor);

    // SIGNATURE LANDMARK: GIANT GLOWING FACETED CRYSTAL DOME (Collage 02!)
    const domeDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 10.2, 6.4, 16, 1, true, Math.PI * 0.22, Math.PI * 1.56),
      mats.crystallinePalaceIce
    );
    domeDrum.position.set(0, 3.2, -2.0);
    palace.add(domeDrum);

    const crystalDome = new THREE.Mesh(
      new THREE.SphereGeometry(9.8, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      mats.crystallinePalaceIce
    );
    crystalDome.position.set(0, 6.2, -2.0);
    palace.add(crystalDome);

    // Faceted wireframe lattice ribs over the Crystal Dome for unmistakable faceted brilliance
    const domeRibs = new THREE.Mesh(
      new THREE.SphereGeometry(9.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshBasicMaterial({ color: 0xc2f6ff, wireframe: true, transparent: true, opacity: 0.42 })
    );
    domeRibs.position.set(0, 6.2, -2.0);
    palace.add(domeRibs);

    // Crystal Lantern Spire crowning the Giant Dome
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 2.8, 8), mats.polishedSculptureIce);
    crownBase.position.set(0, 16.6, -2.0);
    palace.add(crownBase);
    const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6.2, 8), mats.crystallinePalaceIce);
    crownSpire.position.set(0, 21.1, -2.0);
    palace.add(crownSpire);

    // Shimmering Blue-Violet Flanking Crystal Spires & Colonnades
    const spireCoords: Array<[number, number, number, number]> = [
      [-11.8, -5.5, 1.8, 12.5],
      [11.8, -5.5, 1.8, 12.5],
      [-9.5, 5.2, 1.5, 9.8],
      [9.5, 5.2, 1.5, 9.8],
      [-14.5, 1.5, 1.4, 8.8],
      [14.5, 1.5, 1.4, 8.8],
    ];
    for (let i = 0; i < spireCoords.length; i++) {
      const [sx, sz, rad, h] = spireCoords[i];
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad, h, 8), mats.crystallinePalaceIce);
      shaft.position.set(sx, h * 0.5, sz);
      palace.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.12, h * 0.55, 8), mats.polishedSculptureIce);
      tip.position.set(sx, h + h * 0.275, sz);
      palace.add(tip);
      circleColliders.push({ id: `palace_spire_${i}`, x: px + sx, z: pz + sz, radius: rad + 0.35 });
    }

    // Grand Royal Pointed-Arch Entrance facing South toward the Grand Crystal Staircase
    const royalArch = createOrnateIceArch(mats, 5.8, 6.8);
    royalArch.position.set(0, 0, 7.6);
    palace.add(royalArch);

    // Interior Hanging Crystal Chandelier & Central Glowing Ice Fountain in Courtyard
    const palaceChandelier = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 1), mats.clearTransparentIce);
    palaceChandelier.position.set(0, 10.5, -2.0);
    palace.add(palaceChandelier);
    rotatingAccents.push(palaceChandelier);

    // Glowing Ice Fountain in front courtyard (z = +11.5)
    const ftnBasin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.75, 12), mats.thickGlacierIce);
    ftnBasin.position.set(0, 0.38, 11.2);
    palace.add(ftnBasin);
    const ftnCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mats.crystallinePalaceIce);
    ftnCrystal.position.set(0, 1.95, 11.2);
    palace.add(ftnCrystal);
    rotatingAccents.push(ftnCrystal);
    circleColliders.push({ id: 'palace_courtyard_fountain', x: px, z: pz + 11.2, radius: 3.1 });

    // Crystal Palace back arc colliders so player can freely enter the hall from south
    circleColliders.push({ id: 'palace_back_l', x: px - 7.8, z: pz - 8.5, radius: 2.2 });
    circleColliders.push({ id: 'palace_back_c', x: px, z: pz - 11.6, radius: 2.4 });
    circleColliders.push({ id: 'palace_back_r', x: px + 7.8, z: pz - 8.5, radius: 2.2 });

    group.add(palace);

    interactables.push({
      id: 'crystal_palace_heart',
      kind: 'ice_crystal',
      label: 'Crystal Ice Palace Heart',
      actionVerb: 'Attune Crystal',
      position: new THREE.Vector3(px, py + 1.5, pz - 2.0),
      radius: 4.0,
    });
    addBench(group, mats, interactables, 'sit_palace_terrace', 'Palace Mountain Terrace Bench', px - 12.2, py, pz + 7.5, 0.6);
  }

  // =========================================================================
  // LOCATION 06 · ICE SCULPTURE GARDEN (Right-Mid Terrace: +62, -2, Y: 5.2m)
  // =========================================================================
  {
    const gx = 62;
    const gz = -2;
    const gy = sampleIceTerrainHeight(gx, gz).y;
    const garden = new THREE.Group();
    garden.position.set(gx, gy, gz);

    // Circular illuminated ice gallery plaza & tiered fountain pedestal for Grand Ice Pegasus!
    const outerPlaza = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 0.36, 28), mats.frostedWhiteIce);
    outerPlaza.position.y = 0.18;
    outerPlaza.receiveShadow = true;
    garden.add(outerPlaza);
    walkTargets.push(outerPlaza);

    const innerIceRing = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.48, 24), mats.clearTransparentIce);
    innerIceRing.position.y = 0.36;
    garden.add(innerIceRing);

    const pegasusPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.4, 1.35, 16), mats.thickGlacierIce);
    pegasusPlinth.position.y = 1.05;
    garden.add(pegasusPlinth);
    circleColliders.push({ id: 'pegasus_plinth', x: gx, z: gz, radius: 3.6 });

    // CENTERPIECE: BLENDER-SCULPTED GRAND ICE PEGASUS (Winged Horse from Collage 03!)
    loadSculptedIceGLB(
      gltfLoader,
      'assets/models/ice_land/ice_pegasus.glb',
      6.4,
      mats.polishedSculptureIce,
      garden,
      new THREE.Vector3(0, 1.72, 0),
      -Math.PI * 0.35
    );

    interactables.push({
      id: 'inspect_ice_pegasus',
      kind: 'sculpture_inspect',
      label: 'Grand Ice Pegasus Sculpture',
      actionVerb: 'Admire Sculpture',
      position: new THREE.Vector3(gx, gy + 2.2, gz),
      radius: 6.2,
    });

    // Ornate Carved Ice Arches framing the garden entrances (West, North, South, East)
    const archConfigs: Array<[number, number, number]> = [
      [-11.2, 0, Math.PI / 2],
      [0, -11.2, 0],
      [0, 11.2, 0],
      [11.2, 0, Math.PI / 2],
    ];
    for (const [ax, az, ary] of archConfigs) {
      const arch = createOrnateIceArch(mats, 4.8, 5.4);
      arch.position.set(ax, 0.2, az);
      arch.rotation.y = ary;
      garden.add(arch);
    }

    // Companion Sculptures from Collage 03 ("Variety of Ice Sculptures"):
    // 1. Arctic Ice Wolf (Blender .glb) on NW plinth
    const wolfPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.8, 10), mats.thickGlacierIce);
    wolfPlinth.position.set(-7.4, 0.55, -7.2);
    garden.add(wolfPlinth);
    loadSculptedIceGLB(
      gltfLoader,
      'assets/models/ice_land/ice_wolf.glb',
      3.1,
      mats.polishedSculptureIce,
      garden,
      new THREE.Vector3(-7.4, 0.95, -7.2),
      0.7
    );
    circleColliders.push({ id: 'sculpture_wolf', x: gx - 7.4, z: gz - 7.2, radius: 1.9 });

    // 2. Graceful Ice Dancer / Ballerina (Blender .glb) on SW plinth
    const dancerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.8, 10), mats.thickGlacierIce);
    dancerPlinth.position.set(-7.4, 0.55, 7.2);
    garden.add(dancerPlinth);
    loadSculptedIceGLB(
      gltfLoader,
      'assets/models/ice_land/ice_dancer.glb',
      3.2,
      mats.polishedSculptureIce,
      garden,
      new THREE.Vector3(-7.4, 0.95, 7.2),
      2.2
    );
    circleColliders.push({ id: 'sculpture_dancer', x: gx - 7.4, z: gz + 7.2, radius: 1.8 });

    // 3. Giant Carved Snowflake Monoliths on NE & SE plinths
    const monoNE = createSnowflakeMonolith(mats, 1.15);
    monoNE.position.set(7.6, 0.35, -7.2);
    garden.add(monoNE);
    rotatingAccents.push(monoNE);
    circleColliders.push({ id: 'sculpture_snowflake_ne', x: gx + 7.6, z: gz - 7.2, radius: 1.5 });

    const monoSE = createSnowflakeMonolith(mats, 1.05);
    monoSE.position.set(7.6, 0.35, 7.2);
    garden.add(monoSE);
    rotatingAccents.push(monoSE);
    circleColliders.push({ id: 'sculpture_snowflake_se', x: gx + 7.6, z: gz + 7.2, radius: 1.5 });

    // Warm bronze braziers contrasting with the cool translucent blue ice sculptures
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const bx = Math.cos(ang) * 9.8;
      const bz = Math.sin(ang) * 9.8;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.25, 8), mats.darkTimber);
      stand.position.set(bx, 0.8, bz);
      garden.add(stand);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), mats.brazierFireGlow);
      flame.position.set(bx, 1.58, bz);
      garden.add(flame);
    }

    group.add(garden);
    addBench(group, mats, interactables, 'sit_sculpture_garden', 'Pegasus Gallery Bench', gx - 4.5, gy + 0.36, gz + 5.8, -0.75);
  }

  // =========================================================================
  // LOCATION 07 · SNOW VILLAGE (Right-Lower Alpine Hamlet: +58, +36)
  // =========================================================================
  {
    const vx = 58;
    const vz = 36;
    const vy = sampleIceTerrainHeight(vx, vz).y;

    // Tall Alpine Village Church with Steep Spire (Collage 04 signature landmark!)
    const church = new THREE.Group();
    const churchX = 64;
    const churchZ = 29;
    const churchY = sampleIceTerrainHeight(churchX, churchZ).y;
    church.position.set(churchX, churchY - 0.1, churchZ);
    church.rotation.y = -0.3;

    const nave = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.6, 9.2), mats.alpineWood);
    nave.position.y = 2.3;
    nave.castShadow = true;
    church.add(nave);

    const naveRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.6, 4), mats.snowRoof);
    naveRoof.rotation.y = Math.PI / 4;
    naveRoof.position.y = 6.35;
    naveRoof.scale.set(0.95, 1.0, 1.35);
    church.add(naveRoof);

    // Tall stone-and-timber Bell Tower & Steep Spire
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 9.8, 3.2), mats.bridgeStone);
    tower.position.set(0, 4.9, 3.6);
    tower.castShadow = true;
    church.add(tower);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.35, 7.6, 4), mats.snowRoof);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 13.5, 3.6);
    church.add(spire);

    const churchDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.2), mats.warmWindowGlow);
    churchDoor.position.set(0, 1.25, 5.25);
    church.add(churchDoor);

    const roseWin = new THREE.Mesh(new THREE.CircleGeometry(0.95, 14), mats.warmWindowGlow);
    roseWin.position.set(0, 6.2, 5.24);
    church.add(roseWin);

    group.add(church);
    boxColliders.push({ id: 'snow_village_church', minX: churchX - 4.2, maxX: churchX + 4.2, minZ: churchZ - 5.2, maxZ: churchZ + 5.8 });

    // Cozy Two-Story Alpine Cottages surrounding Snow Village Square & Stream
    const cottages: Array<[number, number, number, number]> = [
      [48, 28, 0.45, 0.96],
      [74, 34, -0.85, 1.02],
      [44, 48, 0.25, 0.92],
      [71, 51, -0.55, 0.98],
      [56, 22, 0.1, 0.90],
    ];
    for (let i = 0; i < cottages.length; i++) {
      const [cx, cz, ry, sc] = cottages[i];
      const cy = sampleIceTerrainHeight(cx, cz).y;
      const cot = createSnowVillageCottage(mats, sc);
      cot.position.set(cx, cy - 0.1, cz);
      cot.rotation.y = ry;
      group.add(cot);
      boxColliders.push({
        id: `snow_village_cottage_${i}`,
        minX: cx - 2.9 * sc,
        maxX: cx + 2.9 * sc,
        minZ: cz - 2.5 * sc,
        maxZ: cz + 2.5 * sc,
      });
    }

    // Festive Lantern-Lit Village Square Pine Tree
    const sqTree = new THREE.Group();
    sqTree.position.set(57, vy, 35);
    const tCone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 6.2, 10), new THREE.MeshStandardMaterial({ color: 0x1a5440, roughness: 0.8 }));
    tCone.position.y = 3.6;
    sqTree.add(tCone);
    const tStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), mats.lanternGlow);
    tStar.position.y = 6.9;
    sqTree.add(tStar);
    group.add(sqTree);
    circleColliders.push({ id: 'village_square_tree', x: 57, z: 35, radius: 2.1 });

    addBench(group, mats, interactables, 'sit_snow_village', 'Snow Village Square Bench', 53.5, vy, 35.5, 1.3);
  }

  // =========================================================================
  // LOCATION 08 · GLACIER BRIDGE DETAILS (Front-Center Viaduct: 0, +38)
  // =========================================================================
  {
    // Four Monumental Glowing Ice-and-Stone Bridge Turrets at the piers & entrances (Collage 04!)
    const turretXs = [-25.5, -8.5, 8.5, 25.5];
    for (const tx of turretXs) {
      const tNorm = (tx + 28) / 56;
      const deckY = 7.4 + Math.sin(tNorm * Math.PI) * 3.0;
      for (const side of [-1, 1]) {
        const tz = 38 + side * 3.35;
        const turret = new THREE.Group();
        turret.position.set(tx, deckY, tz);

        const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.2, 1.5), mats.translucentArchitecturalIce);
        body.position.y = 2.1;
        turret.add(body);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.2, 6), mats.polishedSculptureIce);
        cap.position.y = 5.3;
        turret.add(cap);

        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.65, 0.5), mats.lanternGlow);
        lamp.position.y = 3.8;
        turret.add(lamp);

        if (Math.abs(tx) > 20) {
          const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.1), mats.snowflakeBanner);
          banner.position.set(0, 2.2, -side * 0.82);
          turret.add(banner);
        }
        group.add(turret);
      }
    }

    // Glowing Snowflake Medallion inlaid at the center of Glacier Bridge deck (0, 10.45, 38)
    const medMat = new THREE.MeshBasicMaterial({
      map: mats.snowflakeMedallionTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const medallion = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), medMat);
    medallion.rotation.x = -Math.PI / 2;
    medallion.position.set(0, 10.46, 38);
    group.add(medallion);

    // Scenic Bench at Glacier Bridge West Abutment overlooking the misty chasm
    addBench(group, mats, interactables, 'sit_glacier_bridge', 'Glacier Bridge Overlook Bench', -29.5, 7.4, 34.2, 0.3);
  }

  return {
    group,
    walkTargets,
    update(elapsed: number) {
      for (let i = 0; i < rotatingAccents.length; i++) {
        rotatingAccents[i].rotation.y = elapsed * 0.4 + i;
      }
    },
  };
}
