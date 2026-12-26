import * as THREE from 'three';
import { NpcNameLabelSystem } from './worlds/aswins_surprise/npcNameLabelSystem';
import { universalInteraction } from './interactionSystem';

export type WorldNpcArchetype =
  | 'human_casual'
  | 'human_tech'
  | 'human_cafe'
  | 'human_island'
  | 'human_neon'
  | 'human_winter'
  | 'human_diver'
  | 'human_astronaut'
  | 'aquatic_merfolk'
  | 'alien_zylarion'
  | 'alien_vexari'
  | 'alien_korrath'
  | 'alien_nymphaea';

export interface WorldNpcSpec {
  id: string;
  name: string;
  roleTag: string;
  archetype: WorldNpcArchetype;
  x: number;
  z: number;
  patrolRadius: number;
  shirtHex: number;
  pantsHex: number;
  skinHex?: number;
  accentHex?: string;
  greeting: string;
  dialogue: string;
}

interface ActiveNpcRuntime {
  spec: WorldNpcSpec;
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  headGroup: THREE.Object3D;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  speed: number;
  walkPhase: number;
  talkTimer: number;
}

function buildArticulatedNpcRig(spec: WorldNpcSpec): {
  root: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  headGroup: THREE.Object3D;
} {
  const root = new THREE.Group();
  root.name = `WorldNpc_${spec.id}`;
  root.userData.worldNpcId = spec.id;

  const isAlien = spec.archetype.startsWith('alien_');
  const isZylarion = spec.archetype === 'alien_zylarion';
  const isVexari = spec.archetype === 'alien_vexari';
  const isKorrath = spec.archetype === 'alien_korrath';
  const isNymphaea = spec.archetype === 'alien_nymphaea';
  const isDiver = spec.archetype === 'human_diver';
  const isAstronaut = spec.archetype === 'human_astronaut';
  const isWinter = spec.archetype === 'human_winter';
  const isNeon = spec.archetype === 'human_neon';
  const isMerfolk = spec.archetype === 'aquatic_merfolk';

  const heightScale = isZylarion ? 1.18 : isKorrath ? 1.06 : isNymphaea ? 0.96 : 1.0;
  root.scale.setScalar(heightScale);

  const skinColor =
    spec.skinHex ??
    (isZylarion
      ? 0xb59cff
      : isVexari
        ? 0x58c9b9
        : isKorrath
          ? 0xd68a48
          : isNymphaea
            ? 0x8ad8ff
            : isMerfolk
              ? 0x76e0d6
              : 0xd9a57c);

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: isAlien ? 0.38 : 0.62,
    metalness: isZylarion ? 0.25 : 0.04,
    emissive: isNymphaea ? 0x164a6a : isZylarion ? 0x221044 : 0x000000,
    emissiveIntensity: isNymphaea || isZylarion ? 0.32 : 0,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: spec.shirtHex,
    roughness: isAstronaut || isDiver ? 0.34 : 0.72,
    metalness: isAstronaut || isNeon ? 0.32 : 0.05,
  });

  const pantsMat = new THREE.MeshStandardMaterial({
    color: spec.pantsHex,
    roughness: 0.78,
  });

  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x202430, roughness: 0.6 });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.76, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.76, 0);

  if (isMerfolk) {
    // Graceful luminous aquatic tail fin
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.92, 10), shirtMat);
    tail.rotation.x = Math.PI;
    tail.position.set(0, 0.45, 0);
    root.add(tail);
  } else {
    for (const lg of [leftLeg, rightLeg]) {
      const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.56, 6, 8), pantsMat);
      limb.position.y = -0.35;
      limb.castShadow = true;
      lg.add(limb);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
      foot.position.set(0, -0.71, 0.04);
      lg.add(foot);
      root.add(lg);
    }
  }

  // Torso (wider/bulkier for winter parkas, astronauts, and Korrath engineers)
  const torsoW = isWinter || isAstronaut || isKorrath ? 0.44 : 0.36;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.56, 0.24), shirtMat);
  torso.position.set(0, 1.06, 0);
  torso.castShadow = true;
  root.add(torso);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-(torsoW * 0.5 + 0.07), 1.28, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(torsoW * 0.5 + 0.07, 1.28, 0);
  for (const arm of [leftArm, rightArm]) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.44, 6, 8), shirtMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    hand.position.y = -0.50;
    arm.add(hand);
    root.add(arm);
  }

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  const headGeo = isZylarion
    ? new THREE.SphereGeometry(0.145, 12, 10)
    : isKorrath
      ? new THREE.BoxGeometry(0.26, 0.26, 0.24)
      : new THREE.SphereGeometry(0.14, 14, 12);
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  if (isZylarion) headMesh.scale.set(0.9, 1.22, 0.95);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Eyes (distinct glowing alien eyes vs human eyes)
  const eyeMat = new THREE.MeshStandardMaterial({
    color: isAlien ? 0x62f8ff : 0x161820,
    emissive: isAlien ? 0x38d8ff : 0x000000,
    emissiveIntensity: isAlien ? 1.1 : 0,
  });
  for (const ex of [-0.052, 0.052]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(isAlien ? 0.028 : 0.018, 8, 8), eyeMat);
    eye.position.set(ex, 0.02, 0.125);
    headGroup.add(eye);
  }

  // Species / Environment Accessories
  if (isVexari) {
    // Twin luminous antennae
    const antMat = new THREE.MeshStandardMaterial({ color: 0x74ffea, emissive: 0x26c8b8, emissiveIntensity: 0.7 });
    for (const ax of [-0.07, 0.07]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 6), antMat);
      stalk.position.set(ax, 0.20, 0);
      stalk.rotation.z = ax < 0 ? 0.28 : -0.28;
      headGroup.add(stalk);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), antMat);
      tip.position.set(ax * 1.65, 0.30, 0);
      headGroup.add(tip);
    }
  } else if (isNymphaea) {
    // Floating bioluminescent halo crest
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 8, 20),
      new THREE.MeshStandardMaterial({ color: 0x90f2ff, emissive: 0x38d6ff, emissiveIntensity: 1.2 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.24, 0);
    headGroup.add(halo);
  } else if (isZylarion) {
    // Crystalline crown spire
    const crest = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.22, 5),
      new THREE.MeshStandardMaterial({ color: 0xe6b8ff, emissive: 0x9850ff, emissiveIntensity: 0.8 })
    );
    crest.position.set(0, 0.24, -0.02);
    headGroup.add(crest);
  } else if (isDiver || isAstronaut) {
    // Transparent oxygen/space helmet + backpack tank
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 14),
      new THREE.MeshPhysicalMaterial({
        color: isDiver ? 0x9ef4ff : 0xc8e0ff,
        transparent: true,
        opacity: 0.36,
        roughness: 0.08,
        metalness: 0.15,
      })
    );
    headGroup.add(glass);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.026, 8, 18),
      new THREE.MeshStandardMaterial({
        color: isDiver ? 0x35d6f5 : 0xe4ecff,
        emissive: isDiver ? 0x10708a : 0x305898,
        emissiveIntensity: 0.45,
        metalness: 0.6,
      })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.14, 0);
    headGroup.add(collar);

    const tank = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.36, 0.14),
      new THREE.MeshStandardMaterial({ color: isDiver ? 0xf2c230 : 0xd8e2f5, metalness: 0.45, roughness: 0.32 })
    );
    tank.position.set(0, 1.08, -0.19);
    root.add(tank);
  } else if (isWinter) {
    // Insulated winter hood / beanie + scarf
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0xe8f0f8, roughness: 0.88 });
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hoodMat);
    beanie.position.set(0, 0.02, 0);
    headGroup.add(beanie);
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.04, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd9485f, roughness: 0.9 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, -0.14, 0);
    headGroup.add(scarf);
  } else {
    // Natural hair cap
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1b1616, roughness: 0.82 })
    );
    hair.position.set(0, 0.02, -0.01);
    headGroup.add(hair);
    if (isNeon) {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.045, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x3ef5ff, emissive: 0x18e0ff, emissiveIntensity: 1.2 })
      );
      visor.position.set(0, 0.02, 0.125);
      headGroup.add(visor);
    }
  }

  root.add(headGroup);
  return { root, leftLeg, rightLeg, leftArm, rightArm, headGroup };
}

/**
 * Authoritative world-specific NPC rosters.
 * Sishna's Mansion is intentionally omitted (0 random NPCs — family only!).
 * GECT & Jyothi already have dedicated named student/faculty/crowd managers.
 */
function getNpcRosterForWorld(worldKey: string): WorldNpcSpec[] {
  if (worldKey === 'sishnas_mansion' || worldKey === 'gec_thrissur' || worldKey === 'jyothi_engineering_college') {
    return [];
  }

  if (worldKey === 'rapid_tech') {
    return [
      { id: 'rt_arjun', name: 'Arjun Nair', roleTag: 'Robotics Lead', archetype: 'human_tech', x: -3.5, z: -4.0, patrolRadius: 4.5, shirtHex: 0x2b5a9e, pantsHex: 0x252a36, greeting: 'Welcome to Rapid Tech, Sishna!', dialogue: 'We are calibrating an autonomous line-follower and ESP32 telemetry module right now!' },
      { id: 'rt_meera', name: 'Meera Krishnan', roleTag: 'Embedded Engineer', archetype: 'human_tech', x: 4.2, z: -6.5, patrolRadius: 4.0, shirtHex: 0x1f7a72, pantsHex: 0x232833, greeting: 'Hi Sishna! Checking out the lab?', dialogue: 'Our STM32 sensor fusion board just passed bench testing—feel free to inspect the workbenches.' },
      { id: 'rt_rohan', name: 'Rohan Mathew', roleTag: 'Project Trainee', archetype: 'human_tech', x: -6.0, z: 3.5, patrolRadius: 5.0, shirtHex: 0x4b589e, pantsHex: 0x2c3340, greeting: 'Hey! Working on your final-year project?', dialogue: 'I am debugging the ultrasonic obstacle-avoidance firmware for our rover prototype.' },
      { id: 'rt_devika', name: 'Devika Varma', roleTag: 'PCB & Hardware Intern', archetype: 'human_tech', x: 5.5, z: 4.0, patrolRadius: 4.5, shirtHex: 0x8f3f6c, pantsHex: 0x262a34, greeting: 'Hello Sishna!', dialogue: 'Just finished soldering the motor-driver shield. Robotics labs always smell like warm solder and coffee!' },
      { id: 'rt_karthik', name: 'Karthik S.', roleTag: 'Workshop Technician', archetype: 'human_tech', x: 0.5, z: 7.5, patrolRadius: 5.5, shirtHex: 0x3b6e52, pantsHex: 0x242830, greeting: 'Need any sensors or tools?', dialogue: 'We have LiDAR kits, servo arms, and Arduino/Raspberry Pi kits stocked at the technical counter.' },
    ];
  }

  if (worldKey === 'huggamug_cafe') {
    return [
      { id: 'hm_afsal', name: 'Afsal', roleTag: 'Head Barista & Cashier', archetype: 'human_cafe', x: -1.8, z: -4.2, patrolRadius: 2.2, shirtHex: 0x5c3a28, pantsHex: 0x222024, greeting: 'Welcome to Hugga Mug Cafe!', dialogue: 'Fresh cardamom chai, cold brew, and warm brownies are ready at the counter!' },
      { id: 'hm_fathima', name: 'Fathima', roleTag: 'Cafe Server', archetype: 'human_cafe', x: 3.4, z: -1.5, patrolRadius: 4.5, shirtHex: 0x7a4832, pantsHex: 0x282428, greeting: 'Hi Sishna! Take any table you like.', dialogue: 'Let me know once you and your friends pick a cozy table—our masala tea is a favourite here.' },
      { id: 'hm_nandana', name: 'Nandana', roleTag: 'Cafe Guest', archetype: 'human_casual', x: -4.8, z: 2.8, patrolRadius: 3.5, shirtHex: 0xb8527a, pantsHex: 0x2e3548, greeting: 'Hey! Lovely evening for tea!', dialogue: 'My friends and I love meeting at Hugga Mug after college classes.' },
      { id: 'hm_vishnu', name: 'Vishnu', roleTag: 'Regular Customer', archetype: 'human_casual', x: 4.6, z: 3.8, patrolRadius: 3.8, shirtHex: 0x34648c, pantsHex: 0x262b36, greeting: 'Hey there!', dialogue: 'The iced coffee and club sandwiches here are unbeatable.' },
      { id: 'hm_diya', name: 'Diya', roleTag: 'College Visitor', archetype: 'human_casual', x: 0.8, z: 6.2, patrolRadius: 4.2, shirtHex: 0x7652a8, pantsHex: 0x2b3042, greeting: 'Hi Sishna!', dialogue: 'Waiting for my order—the warm lights here make it so relaxing.' },
    ];
  }

  if (worldKey === 'paradise_island') {
    return [
      { id: 'pi_kailash', name: 'Kailash', roleTag: 'Island Tour Guide', archetype: 'human_island', x: 6.5, z: 12.0, patrolRadius: 6.5, shirtHex: 0x1ea896, pantsHex: 0xd8c39e, greeting: 'Welcome to Paradise Island, Sishna!', dialogue: 'Explore Crystal Beach, Hidden Lagoon, the Horse Riding Trail, or take a speedboat out on the bay!' },
      { id: 'pi_lakshmi', name: 'Lakshmi', roleTag: 'Resort Concierge', archetype: 'human_island', x: -8.0, z: 8.5, patrolRadius: 5.0, shirtHex: 0xf0785a, pantsHex: 0xeee4d2, greeting: 'Warm tropical greetings!', dialogue: 'Our beachside restaurant and harbour lounges are open all day with fresh coconut water.' },
      { id: 'pi_elena', name: 'Elena', roleTag: 'Island Tourist', archetype: 'human_island', x: 14.0, z: -6.0, patrolRadius: 7.0, shirtHex: 0xf2c14e, pantsHex: 0x3b6e9c, greeting: 'Isn’t this turquoise water magical?', dialogue: 'I just came back from the hilltop viewpoint—the view of the harbour is breathtaking!' },
      { id: 'pi_marcus', name: 'Marcus', roleTag: 'Beach Explorer', archetype: 'human_island', x: -16.0, z: -10.0, patrolRadius: 7.5, shirtHex: 0x3b8ea5, pantsHex: 0xc2b280, greeting: 'Hey! Great day for a beach buggy ride!', dialogue: 'We spotted dolphins near the outer reef earlier this morning.' },
      { id: 'pi_priya', name: 'Priya', roleTag: 'Resort Guest', archetype: 'human_island', x: 2.0, z: -14.0, patrolRadius: 6.0, shirtHex: 0xe06d94, pantsHex: 0xf4eee0, greeting: 'Hi Sishna!', dialogue: 'The garden breeze and palm shadows make this island feel like a dream.' },
    ];
  }

  if (worldKey === 'neon_city') {
    return [
      { id: 'nc_zara', name: 'Zara K.', roleTag: 'Cyber-Tech Architect', archetype: 'human_neon', x: 6.0, z: 8.0, patrolRadius: 6.5, shirtHex: 0x262048, pantsHex: 0x141628, accentHex: '#62f5ff', greeting: 'Welcome to Neon City, Sishna!', dialogue: 'The holographic skyline runs on zero-emission quantum grids—try driving a hover taxi or electric sports car!' },
      { id: 'nc_kenji', name: 'Kenji Sato', roleTag: 'Neon Arcade Host', archetype: 'human_neon', x: -8.5, z: 4.0, patrolRadius: 6.0, shirtHex: 0x481a54, pantsHex: 0x181c2e, accentHex: '#ff7be5', greeting: 'Ready for the neon nightlife?', dialogue: 'Our rooftop lounge and cyber arcade have the brightest holographic displays in the district.' },
      { id: 'nc_mira', name: 'Mira Vance', roleTag: 'Holo-Boutique Keeper', archetype: 'human_neon', x: 12.0, z: -9.0, patrolRadius: 5.5, shirtHex: 0x184c66, pantsHex: 0x1a1e30, accentHex: '#70e8ff', greeting: 'Welcome to Cyber Plaza!', dialogue: 'Everything from luminous streetwear to hoverboards is charged up and ready.' },
      { id: 'nc_dax', name: 'Dax', roleTag: 'Street Courier', archetype: 'human_neon', x: -12.0, z: -11.0, patrolRadius: 7.5, shirtHex: 0x2e2e4a, pantsHex: 0x161826, accentHex: '#ffd166', greeting: 'Zipping through Neon City!', dialogue: 'The maglev line and skyway lanes are super smooth tonight.' },
      { id: 'nc_aanya', name: 'Aanya', roleTag: 'City Visitor', archetype: 'human_neon', x: 0.0, z: 16.0, patrolRadius: 6.0, shirtHex: 0x5c2458, pantsHex: 0x1e2236, accentHex: '#ff90d8', greeting: 'Hi Sishna! Love the neon reflections!', dialogue: 'The reflections on the boulevard after sunset look straight out of the future.' },
    ];
  }

  if (worldKey === 'ice_land') {
    return [
      { id: 'il_astrid', name: 'Dr. Astrid Lind', roleTag: 'Glaciologist', archetype: 'human_winter', x: 5.5, z: 7.0, patrolRadius: 5.5, shirtHex: 0x2d6aa6, pantsHex: 0x1e2b3c, accentHex: '#a8e8ff', greeting: 'Bundle up! Welcome to Ice Land!', dialogue: 'Our arctic research station is studying the glowing aurora crystals beneath the frozen lake.' },
      { id: 'il_vivek', name: 'Dr. Vivek Rao', roleTag: 'Polar Scientist', archetype: 'human_winter', x: -7.5, z: 4.5, patrolRadius: 5.0, shirtHex: 0xc2493a, pantsHex: 0x222c3a, accentHex: '#ffd09c', greeting: 'Hello Sishna! Stay warm out here!', dialogue: 'Try taking a snowmobile or the tracked snow exploration vehicle to reach the ice caves!' },
      { id: 'il_tenzin', name: 'Tenzin', roleTag: 'Expedition Guide', archetype: 'human_winter', x: 11.0, z: -8.0, patrolRadius: 7.0, shirtHex: 0x2b7a68, pantsHex: 0x1f2834, accentHex: '#9cf5d8', greeting: 'The snow trails are crisp today!', dialogue: 'Watch the northern sky—the aurora ribbons shimmer brightest from the frozen ridge.' },
      { id: 'il_freya', name: 'Freya', roleTag: 'Winter Explorer', archetype: 'human_winter', x: -11.0, z: -9.5, patrolRadius: 6.5, shirtHex: 0x6e489e, pantsHex: 0x232638, accentHex: '#dab8ff', greeting: 'Hi! Isn’t the snow peaceful?', dialogue: 'Hot cocoa inside the timber research shelter is waiting whenever you want to warm up.' },
    ];
  }

  if (worldKey === 'underwater_world') {
    return [
      { id: 'uw_ananya', name: 'Dr. Ananya Menon', roleTag: 'Marine Biologist (Diver)', archetype: 'human_diver', x: 6.0, z: 6.5, patrolRadius: 6.0, shirtHex: 0x1a5e82, pantsHex: 0x102838, accentHex: '#7ef4ff', greeting: 'Oxygen check green! Welcome underwater, Sishna!', dialogue: 'All human researchers here wear full oxygen diving helmets—look at the bioluminescent coral reef!' },
      { id: 'uw_vikram', name: 'Capt. Vikram', roleTag: 'Submarine Engineer', archetype: 'human_diver', x: -7.5, z: 5.0, patrolRadius: 5.5, shirtHex: 0xd48a28, pantsHex: 0x162432, accentHex: '#ffe294', greeting: 'Submarine bay is operational!', dialogue: 'You can pilot our personal mini-submarine, glass-dome sub, or an underwater scooter across the reef.' },
      { id: 'uw_coral', name: 'Maya', roleTag: 'Deep-Sea Explorer', archetype: 'human_diver', x: 10.5, z: -8.5, patrolRadius: 6.5, shirtHex: 0x208882, pantsHex: 0x122634, accentHex: '#88ffe8', greeting: 'Hi Sishna! Loving the deep blue?', dialogue: 'Check your oxygen helmet gauge—the glowing kelp forest ahead is full of gentle manta rays.' },
      { id: 'uw_nerissa', name: 'Nerissa', roleTag: 'Aquatic Reef Guardian', archetype: 'aquatic_merfolk', x: -10.0, z: -9.0, patrolRadius: 7.0, shirtHex: 0x26c6da, pantsHex: 0x0e5e72, accentHex: '#96ffff', greeting: 'Welcome to the Sunken Kingdom, Sishna.', dialogue: 'The singing sea-turtles and coral sanctuaries always welcome gentle explorers.' },
    ];
  }

  if (worldKey === 'galaxy_zone') {
    // Balanced, diverse mixture of Human Space Explorers/Scientists AND 4 Original Alien Species!
    return [
      { id: 'gz_aarav', name: 'Cmdr. Aarav', roleTag: 'Human Space Explorer', archetype: 'human_astronaut', x: 5.5, z: 6.0, patrolRadius: 6.0, shirtHex: 0xe6ecf8, pantsHex: 0xc2cde0, accentHex: '#9ed8ff', greeting: 'Welcome to Galaxy Zone, Sishna!', dialogue: 'Our orbital station links human research outposts with friendly alien settlements across the nebula.' },
      { id: 'gz_helena', name: 'Dr. Helena Vance', roleTag: 'Astrophysicist', archetype: 'human_astronaut', x: -6.5, z: 7.5, patrolRadius: 5.5, shirtHex: 0xdbe6f6, pantsHex: 0x2d4468, accentHex: '#b8dcff', greeting: 'Greetings, starfarer!', dialogue: 'Sensors show clear hyperlanes—try the Space Rover, Personal Spacecraft, or Alien Hover Vehicle!' },
      { id: 'gz_tariq', name: 'Eng. Tariq', roleTag: 'Spaceport Technician', archetype: 'human_astronaut', x: 11.5, z: 2.0, patrolRadius: 5.0, shirtHex: 0xe89838, pantsHex: 0x2a3346, accentHex: '#ffd898', greeting: 'All thrusters green!', dialogue: 'Both human shuttles and Zylarion star-skiffs dock right at this intergalactic trading concourse.' },
      { id: 'gz_zyra', name: 'Zyra-9', roleTag: 'Zylarion Luminarian', archetype: 'alien_zylarion', x: -9.5, z: -4.0, patrolRadius: 6.5, shirtHex: 0x5c2e9c, pantsHex: 0x2e1658, accentHex: '#e2b6ff', greeting: 'Starlight greet your spirit, Sishna of Earth!', dialogue: 'We Zylarions weave crystalline star-energy into luminous habitats across the outer nebula.' },
      { id: 'gz_vextal', name: "Vex'tal", roleTag: 'Vexari Scholar', archetype: 'alien_vexari', x: 8.5, z: -9.5, patrolRadius: 6.0, shirtHex: 0x1c6e68, pantsHex: 0x10383a, accentHex: '#7efce8', greeting: 'Fascinating! A visitor from the blue planet!', dialogue: 'My twin antennae sense harmonious frequencies whenever humans and aliens trade ideas here.' },
      { id: 'gz_korrthak', name: 'Korr-Thak', roleTag: 'Korrath Star-Engineer', archetype: 'alien_korrath', x: -2.0, z: -12.0, patrolRadius: 6.0, shirtHex: 0x8f4624, pantsHex: 0x3b2216, accentHex: '#ffc285', greeting: 'Ho, friend! Admiring the propulsion bays?', dialogue: 'Korrath hover-drives glide effortlessly over lunar dust and crystal plains alike!' },
      { id: 'gz_lumaia', name: 'Lumaia', roleTag: 'Nymphaea Diplomat', archetype: 'alien_nymphaea', x: 1.5, z: 12.5, patrolRadius: 6.5, shirtHex: 0x26689e, pantsHex: 0x163458, accentHex: '#9cf2ff', greeting: 'Peace across every constellation, Sishna.', dialogue: 'May your journeys with Aswin and Sahishna shine across every star in Galaxy Zone.' },
    ];
  }

  // Dream Carnival, Mystery Forest, and Final Realms (Moonlit Castle, Royal Garden, Starlight Beach, Grand Night Bazaar)
  return [
    { id: `${worldKey}_guide`, name: 'Aaradhya', roleTag: 'Realm Host', archetype: 'human_casual', x: 5.5, z: 6.5, patrolRadius: 5.5, shirtHex: 0x9c4690, pantsHex: 0x262840, greeting: 'Welcome, Sishna!', dialogue: 'There is so much to discover here—take your time exploring every path and landmark.' },
    { id: `${worldKey}_visitor1`, name: 'Siddharth', roleTag: 'Traveller', archetype: 'human_casual', x: -7.0, z: 5.0, patrolRadius: 6.5, shirtHex: 0x32689c, pantsHex: 0x242a38, greeting: 'What a gorgeous atmosphere!', dialogue: 'The lighting and architecture here feel like stepping into a storybook.' },
    { id: `${worldKey}_visitor2`, name: 'Nivedita', roleTag: 'Explorer', archetype: 'human_casual', x: 8.5, z: -7.5, patrolRadius: 6.0, shirtHex: 0xd47644, pantsHex: 0x2e2a38, greeting: 'Hi Sishna!', dialogue: 'Have you tried inviting both Aswin and Sahishna along on the Companion Phone?' },
  ];
}

export interface WorldNpcSystemHandle {
  group: THREE.Group;
  setWorld(worldKey: string | null, sampleY: (x: number, z: number) => number | null): void;
  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    sampleY: (x: number, z: number) => number | null,
    isAerial?: boolean
  ): void;
  handleTap(
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect,
    onFeedback: (msg: string) => void
  ): boolean;
  setLabelsEnabled(enabled: boolean): void;
  getCount(): number;
  getWorldKey(): string | null;
  dispose(): void;
}

export function createWorldNpcSystem(): WorldNpcSystemHandle {
  const group = new THREE.Group();
  group.name = 'GlobalWorldNpcPopulationGroup';

  const nameLabels = new NpcNameLabelSystem();
  group.add(nameLabels.group);

  let currentWorldKey: string | null = null;
  let npcs: ActiveNpcRuntime[] = [];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const clearCurrent = () => {
    for (const n of npcs) {
      group.remove(n.root);
      nameLabels.unregister(n.spec.id);
    }
    npcs = [];
    currentWorldKey = null;
  };

  const setWorld = (worldKey: string | null, sampleY: (x: number, z: number) => number | null) => {
    if (worldKey === currentWorldKey) return;
    clearCurrent();
    currentWorldKey = worldKey;
    if (!worldKey) return;

    const specs = getNpcRosterForWorld(worldKey);
    for (const spec of specs) {
      const rig = buildArticulatedNpcRig(spec);
      const y = sampleY(spec.x, spec.z) ?? 0;
      rig.root.position.set(spec.x, y, spec.z);
      group.add(rig.root);

      const rt: ActiveNpcRuntime = {
        spec,
        ...rig,
        homeX: spec.x,
        homeZ: spec.z,
        targetX: spec.x,
        targetZ: spec.z,
        waitTimer: 1.5 + Math.random() * 3.5,
        speed: 0,
        walkPhase: Math.random() * Math.PI * 2,
        talkTimer: 0,
      };
      npcs.push(rt);

      nameLabels.register({
        id: spec.id,
        displayName: spec.name,
        roleTag: spec.roleTag,
        accentColor: spec.accentHex ?? '#ffe6a2',
        getHeadWorldPos: (out) => {
          out.set(rt.root.position.x, rt.root.position.y + 1.72 * rt.root.scale.y, rt.root.position.z);
        },
        isNpcVisible: () => rt.root.visible,
      });
    }
  };

  const update = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    sampleY: (x: number, z: number) => number | null,
    isAerial = false
  ) => {
    if (npcs.length === 0) return;
    const clampedDt = Math.min(dt, 0.05);

    let frameTick = Math.floor(elapsed * 60);
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      const distPlayer = Math.hypot(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);

      // Distance culling & LOD update throttling for performance in large open worlds
      n.root.visible = distPlayer < 95;
      if (!n.root.visible) continue;
      if (distPlayer > 36 && (frameTick + i) % 3 !== 0) continue;
      const stepDt = distPlayer > 36 ? Math.min(0.15, clampedDt * 3) : clampedDt;

      if (n.talkTimer > 0) {
        n.talkTimer = Math.max(0, n.talkTimer - stepDt);
      }

      if (distPlayer < 3.6 || n.talkTimer > 0) {
        // Pause & face Sishna politely
        n.speed = THREE.MathUtils.lerp(n.speed, 0, Math.min(1, clampedDt * 8));
        const desiredRot = Math.atan2(playerPos.x - n.root.position.x, playerPos.z - n.root.position.z);
        let diff = desiredRot - n.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.root.rotation.y += diff * Math.min(1, clampedDt * 5);
      } else {
        const dx = n.targetX - n.root.position.x;
        const dz = n.targetZ - n.root.position.z;
        const distT = Math.hypot(dx, dz);
        if (distT > 0.45) {
          n.speed = THREE.MathUtils.lerp(n.speed, 1.35, Math.min(1, clampedDt * 4));
          const step = Math.min(distT, n.speed * clampedDt);
          const nx = n.root.position.x + (dx / distT) * step;
          const nz = n.root.position.z + (dz / distT) * step;
          const ny = sampleY(nx, nz);
          if (ny !== null) {
            n.root.position.set(nx, ny, nz);
          } else {
            n.targetX = n.homeX;
            n.targetZ = n.homeZ;
          }
          const rot = Math.atan2(dx, dz);
          let diff = rot - n.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          n.root.rotation.y += diff * Math.min(1, clampedDt * 6);
        } else {
          n.speed = THREE.MathUtils.lerp(n.speed, 0, Math.min(1, clampedDt * 8));
          n.waitTimer -= clampedDt;
          if (n.waitTimer <= 0) {
            n.waitTimer = 2.8 + Math.random() * 4.2;
            const ang = Math.random() * Math.PI * 2;
            const r = Math.random() * n.spec.patrolRadius;
            n.targetX = n.homeX + Math.cos(ang) * r;
            n.targetZ = n.homeZ + Math.sin(ang) * r;
          }
        }
      }

      // Procedural walk & idle animations
      if (n.speed > 0.12) {
        n.walkPhase += clampedDt * n.speed * 4.8;
        const swing = Math.sin(n.walkPhase) * 0.48;
        n.leftLeg.rotation.x = swing;
        n.rightLeg.rotation.x = -swing;
        n.leftArm.rotation.x = -swing * 0.7;
        n.rightArm.rotation.x = swing * 0.7;
      } else {
        n.leftLeg.rotation.x = THREE.MathUtils.lerp(n.leftLeg.rotation.x, 0, clampedDt * 8);
        n.rightLeg.rotation.x = THREE.MathUtils.lerp(n.rightLeg.rotation.x, 0, clampedDt * 8);
        const talkWave = n.talkTimer > 0 ? Math.sin(elapsed * 6.0) * 0.35 : 0;
        n.leftArm.rotation.x = THREE.MathUtils.lerp(n.leftArm.rotation.x, talkWave, clampedDt * 6);
        n.rightArm.rotation.x = THREE.MathUtils.lerp(n.rightArm.rotation.x, -talkWave, clampedDt * 6);
      }

      // Gentle aquatic/alien hover bob for merfolk & Nymphaea aliens
      if (n.spec.archetype === 'aquatic_merfolk' || n.spec.archetype === 'alien_nymphaea') {
        n.headGroup.position.y = 1.48 + Math.sin(elapsed * 2.6 + i) * 0.04;
      }
    }

    nameLabels.update(camera, isAerial);
  };

  const handleTap = (
    clientX: number,
    clientY: number,
    camera: THREE.PerspectiveCamera,
    rect: DOMRect,
    onFeedback: (msg: string) => void
  ): boolean => {
    if (npcs.length === 0) return false;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const roots = npcs.filter((n) => n.root.visible).map((n) => n.root);
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length === 0) return false;

    let obj: THREE.Object3D | null = hits[0].object;
    let npcId: string | undefined;
    while (obj) {
      if (obj.userData?.worldNpcId) {
        npcId = obj.userData.worldNpcId as string;
        break;
      }
      obj = obj.parent;
    }
    if (!npcId) return false;
    const npc = npcs.find((n) => n.spec.id === npcId);
    if (!npc) return false;

    // Universal Two-Step Interaction: selecting an NPC opens Talk / Greet confirmation first!
    universalInteraction.open({
      id: `npc_${npc.spec.id}`,
      title: npc.spec.name,
      subtitle: npc.spec.roleTag,
      categoryIcon: npc.spec.archetype.startsWith('alien_') ? '👽' : '💬',
      options: [
        {
          id: 'talk',
          label: 'Talk',
          icon: '💬',
          primary: true,
          onConfirm: () => {
            npc.talkTimer = 4.5;
            onFeedback(`${npc.spec.name}: "${npc.spec.dialogue}"`);
          },
        },
        {
          id: 'greet',
          label: 'Greet',
          icon: '👋',
          onConfirm: () => {
            npc.talkTimer = 2.8;
            onFeedback(`${npc.spec.name}: "${npc.spec.greeting}"`);
          },
        },
      ],
    });
    return true;
  };

  return {
    group,
    setWorld,
    update,
    handleTap,
    setLabelsEnabled(enabled: boolean) {
      nameLabels.setEnabled(enabled);
    },
    getCount: () => npcs.length,
    getWorldKey: () => currentWorldKey,
    dispose() {
      clearCurrent();
      nameLabels.dispose();
    },
  };
}
