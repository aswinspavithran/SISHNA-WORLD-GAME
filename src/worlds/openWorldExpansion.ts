import * as THREE from 'three';
import { OpenWorldRegionStreamer } from './worldStreaming';

export type ExpandableWorldId =
  | 'underwater_world'
  | 'ice_land'
  | 'neon_city'
  | 'paradise_island'
  | 'sishnas_mansion'
  | 'jyothi_engineering_college'
  | 'gec_thrissur'
  | 'rapid_tech'
  | 'huggamug_cafe';

export interface OpenWorldExpansionHandle {
  group: THREE.Group;
  streamer: OpenWorldRegionStreamer;
  update(playerX: number, playerZ: number, dt: number, elapsed: number): string | null;
  dispose(): void;
}

/**
 * Builds an additive, distance-streamed outer-ring open-world expansion for any of the 9
 * terrestrial / marine / campus worlds without altering or replacing existing approved interiors,
 * NPC placements, colliders, or landmark coordinates.
 */
export function buildOpenWorldExpansion(worldId: ExpandableWorldId): OpenWorldExpansionHandle {
  const group = new THREE.Group();
  group.name = `OpenWorldExpansion_${worldId}`;
  const streamer = new OpenWorldRegionStreamer();
  const disposables: Array<{ dispose(): void }> = [];
  const animRotators: THREE.Object3D[] = [];

  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // ==================== UNDERWATER WORLD (km-scale deep ocean frontier) ====================
  if (worldId === 'underwater_world') {
    const seabedMat = track(new THREE.MeshStandardMaterial({ color: 0x184864, roughness: 0.92, metalness: 0.05 }));
    const coralGlowMat = track(new THREE.MeshStandardMaterial({ color: 0x48f2ff, emissive: 0x26c8e8, emissiveIntensity: 1.35, roughness: 0.3 }));
    const kelpMat = track(new THREE.MeshStandardMaterial({ color: 0x1e8a5c, roughness: 0.8 }));
    const domeGlassMat = track(new THREE.MeshPhysicalMaterial({ color: 0x9ceeff, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.15 }));
    const hullMat = track(new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.88 }));
    const metalMat = track(new THREE.MeshStandardMaterial({ color: 0x3b5870, roughness: 0.4, metalness: 0.6 }));

    // Extended deep-ocean outer seabed ring (r = 115m -> 460m at y = -18.5m)
    const seabedGeo = track(new THREE.RingGeometry(110, 460, 64, 3));
    seabedGeo.rotateX(-Math.PI / 2);
    const seabed = new THREE.Mesh(seabedGeo, seabedMat);
    seabed.position.y = -18.5;
    seabed.receiveShadow = true;
    group.add(seabed);

    // Illuminated Submarine Navigation Ring Corridor (r = 225m, glowing guide hoops)
    const navRingGeo = track(new THREE.TorusGeometry(225, 0.38, 8, 96));
    const navRing = new THREE.Mesh(navRingGeo, coralGlowMat);
    navRing.rotation.x = Math.PI / 2;
    navRing.position.y = -17.2;
    group.add(navRing);

    const outposts: Array<{ id: string; name: string; angle: number; radius: number; kind: 'kelp' | 'shipwreck' | 'vents' | 'dome' }> = [
      { id: 'uw_kelp_forest', name: 'Abyssal Kelp Forest', angle: -Math.PI * 0.5, radius: 225, kind: 'kelp' },
      { id: 'uw_shipwreck', name: 'Sunken Galleon Shipwreck', angle: 0, radius: 235, kind: 'shipwreck' },
      { id: 'uw_thermal_caves', name: 'Bioluminescent Thermal Caves', angle: Math.PI * 0.5, radius: 225, kind: 'vents' },
      { id: 'uw_research_dome', name: 'Deep-Sea Glass Research Dome & Sub Dock', angle: Math.PI, radius: 235, kind: 'dome' },
    ];

    for (const op of outposts) {
      const ox = Math.cos(op.angle) * op.radius;
      const oz = Math.sin(op.angle) * op.radius;
      const rGroup = new THREE.Group();
      group.add(rGroup);

      // Glowing submarine docking ring beacon
      const dock = new THREE.Mesh(track(new THREE.TorusGeometry(10.5, 0.45, 8, 32)), coralGlowMat);
      dock.rotation.x = Math.PI / 2;
      dock.position.set(ox, -17.6, oz);
      rGroup.add(dock);

      if (op.kind === 'kelp') {
        for (let k = 0; k < 22; k++) {
          const ka = (k / 22) * Math.PI * 2;
          const kr = 12 + (k % 5) * 9;
          const h = 9 + (k % 4) * 4;
          const stalk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.45, h, 7)), kelpMat);
          stalk.position.set(ox + Math.cos(ka) * kr, -18.5 + h * 0.5, oz + Math.sin(ka) * kr);
          rGroup.add(stalk);
        }
      } else if (op.kind === 'shipwreck') {
        const hull = new THREE.Mesh(track(new THREE.BoxGeometry(10, 5.5, 28)), hullMat);
        hull.position.set(ox, -15.8, oz);
        hull.rotation.set(0.12, 0.4, -0.18);
        rGroup.add(hull);
        const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.35, 0.5, 16, 8)), hullMat);
        mast.position.set(ox + 1.5, -9.2, oz - 2);
        mast.rotation.z = -0.22;
        rGroup.add(mast);
      } else if (op.kind === 'vents') {
        for (let v = 0; v < 7; v++) {
          const va = (v / 7) * Math.PI * 2;
          const vr = 8 + (v % 3) * 8;
          const vent = new THREE.Mesh(track(new THREE.ConeGeometry(3.2, 10 + (v % 3) * 4, 8)), seabedMat);
          vent.position.set(ox + Math.cos(va) * vr, -13.5, oz + Math.sin(va) * vr);
          rGroup.add(vent);
          const cap = new THREE.Mesh(track(new THREE.SphereGeometry(1.1, 10, 8)), coralGlowMat);
          cap.position.set(ox + Math.cos(va) * vr, -8.5 + (v % 3) * 2, oz + Math.sin(va) * vr);
          rGroup.add(cap);
        }
      } else {
        const base = new THREE.Mesh(track(new THREE.CylinderGeometry(14, 15.5, 2.2, 24)), metalMat);
        base.position.set(ox, -17.4, oz);
        rGroup.add(base);
        const dome = new THREE.Mesh(track(new THREE.SphereGeometry(13.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52)), domeGlassMat);
        dome.position.set(ox, -16.4, oz);
        rGroup.add(dome);
      }

      streamer.register({
        id: op.id,
        name: op.name,
        centerX: ox,
        centerZ: oz,
        loadRadius: 380,
        group: rGroup,
      });
    }
  }

  // ==================== ICE LAND (expanded snowy valleys, caves & snowmobile highway) ====================
  else if (worldId === 'ice_land') {
    const snowMat = track(new THREE.MeshStandardMaterial({ color: 0xe8f4ff, roughness: 0.88 }));
    const iceMat = track(new THREE.MeshPhysicalMaterial({ color: 0x7ce4ff, emissive: 0x2688c8, emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.1 }));
    const pineMat = track(new THREE.MeshStandardMaterial({ color: 0x224a42, roughness: 0.85 }));
    const timberMat = track(new THREE.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.85 }));
    const trailMat = track(new THREE.MeshStandardMaterial({ color: 0xc2d8ee, roughness: 0.78 }));

    // Wide outer snowy valley plateau (r = 125m -> 370m)
    const outerSnowGeo = track(new THREE.RingGeometry(120, 370, 64, 3));
    outerSnowGeo.rotateX(-Math.PI / 2);
    const outerSnow = new THREE.Mesh(outerSnowGeo, snowMat);
    outerSnow.position.y = 0.05;
    outerSnow.receiveShadow = true;
    group.add(outerSnow);

    // Groomed Outer Snowmobile Highway Loop (r = 185m..197m)
    const trailGeo = track(new THREE.RingGeometry(184, 198, 72));
    trailGeo.rotateX(-Math.PI / 2);
    const trail = new THREE.Mesh(trailGeo, trailMat);
    trail.position.y = 0.12;
    group.add(trail);

    const regions: Array<{ id: string; name: string; angle: number; radius: number; kind: 'cave' | 'chalet' | 'forest' | 'rescue' }> = [
      { id: 'ice_glacier_cave', name: 'Glacier Ice Cave Sanctuary', angle: -Math.PI * 0.5, radius: 192, kind: 'cave' },
      { id: 'ice_ski_resort', name: 'Alpine Ski Resort & Slalom Run', angle: 0, radius: 192, kind: 'chalet' },
      { id: 'ice_pine_valley', name: 'Deep Snow Pine Valley', angle: Math.PI * 0.5, radius: 192, kind: 'forest' },
      { id: 'ice_rescue_post', name: 'Snow Rescue & Expedition Outpost', angle: Math.PI, radius: 192, kind: 'rescue' },
    ];

    for (const reg of regions) {
      const rx = Math.cos(reg.angle) * reg.radius;
      const rz = Math.sin(reg.angle) * reg.radius;
      const rGroup = new THREE.Group();
      group.add(rGroup);

      if (reg.kind === 'cave') {
        const arch = new THREE.Mesh(track(new THREE.TorusGeometry(11, 2.8, 10, 22, Math.PI)), iceMat);
        arch.position.set(rx, 0.2, rz);
        rGroup.add(arch);
      } else if (reg.kind === 'chalet' || reg.kind === 'rescue') {
        const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(12, 5.5, 9)), timberMat);
        cabin.position.set(rx, 2.8, rz);
        rGroup.add(cabin);
        const roof = new THREE.Mesh(track(new THREE.ConeGeometry(9.2, 4.2, 4)), snowMat);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.set(rx, 7.5, rz);
        rGroup.add(roof);
      }
      // Varied snow-covered pine grove around every outer region
      for (let t = 0; t < 12; t++) {
        const ta = (t / 12) * Math.PI * 2;
        const tr = 16 + (t % 3) * 8;
        const h = 6.5 + (t % 4) * 2.2;
        const tree = new THREE.Mesh(track(new THREE.ConeGeometry(2.3, h, 7)), pineMat);
        tree.position.set(rx + Math.cos(ta) * tr, h * 0.5, rz + Math.sin(ta) * tr);
        rGroup.add(tree);
      }

      streamer.register({
        id: reg.id,
        name: reg.name,
        centerX: rx,
        centerZ: rz,
        loadRadius: 340,
        group: rGroup,
      });
    }
  }

  // ==================== NEON CITY (expanded outer futuristic districts & hover plazas) ====================
  else if (worldId === 'neon_city') {
    const roadMat = track(new THREE.MeshStandardMaterial({ color: 0x1a2034, roughness: 0.72, metalness: 0.2 }));
    const cyanNeon = track(new THREE.MeshStandardMaterial({ color: 0x48f0ff, emissive: 0x38d8ff, emissiveIntensity: 1.5, roughness: 0.2 }));
    const magentaNeon = track(new THREE.MeshStandardMaterial({ color: 0xff5ce0, emissive: 0xe842cc, emissiveIntensity: 1.45, roughness: 0.2 }));
    const towerMat = track(new THREE.MeshStandardMaterial({ color: 0x1f2842, roughness: 0.35, metalness: 0.65 }));

    // Outer Elevated Ring Highway (r = 168m..182m) connecting new futuristic districts
    const ringGeo = track(new THREE.RingGeometry(168, 182, 72));
    ringGeo.rotateX(-Math.PI / 2);
    const ringRoad = new THREE.Mesh(ringGeo, roadMat);
    ringRoad.position.y = 1.65;
    group.add(ringRoad);

    for (const [r, m] of [[168.2, cyanNeon], [181.8, magentaNeon]] as Array<[number, THREE.Material]>) {
      const rail = new THREE.Mesh(track(new THREE.TorusGeometry(r, 0.24, 8, 96)), m);
      rail.rotation.x = Math.PI / 2;
      rail.position.y = 1.85;
      group.add(rail);
    }

    const districts = [
      { id: 'nc_tech_district', name: 'Tech Innovation District', angle: -Math.PI * 0.5, radius: 185 },
      { id: 'nc_spaceport_district', name: 'Neon Spaceport & Landing Pads', angle: 0, radius: 185 },
      { id: 'nc_hover_plaza', name: 'Hoverboard Neon Skate Plaza', angle: Math.PI * 0.5, radius: 185 },
      { id: 'nc_observation_district', name: 'Observation Tower Waterfront', angle: Math.PI, radius: 185 },
    ];

    for (const d of districts) {
      const dx = Math.cos(d.angle) * d.radius;
      const dz = Math.sin(d.angle) * d.radius;
      const dGroup = new THREE.Group();
      group.add(dGroup);

      const deck = new THREE.Mesh(track(new THREE.CylinderGeometry(24, 26, 2.2, 24)), roadMat);
      deck.position.set(dx, 0.6, dz);
      dGroup.add(deck);

      for (let b = 0; b < 5; b++) {
        const ba = (b / 5) * Math.PI * 2;
        const h = 18 + (b % 3) * 12;
        const tw = new THREE.Mesh(track(new THREE.BoxGeometry(6.5, h, 6.5)), towerMat);
        tw.position.set(dx + Math.cos(ba) * 14, 1.6 + h * 0.5, dz + Math.sin(ba) * 14);
        dGroup.add(tw);
        const strip = new THREE.Mesh(track(new THREE.BoxGeometry(6.7, 0.45, 6.7)), b % 2 === 0 ? cyanNeon : magentaNeon);
        strip.position.set(tw.position.x, 1.6 + h * 0.82, tw.position.z);
        dGroup.add(strip);
      }

      streamer.register({
        id: d.id,
        name: d.name,
        centerX: dx,
        centerZ: dz,
        loadRadius: 340,
        group: dGroup,
      });
    }
  }

  // ==================== PARADISE ISLAND (outer tropical atolls, lighthouse & yacht buoys) ====================
  else if (worldId === 'paradise_island') {
    const sandMat = track(new THREE.MeshStandardMaterial({ color: 0xf2dca6, roughness: 0.9 }));
    const palmLeafMat = track(new THREE.MeshStandardMaterial({ color: 0x2d8a4e, roughness: 0.8 }));
    const ruinStoneMat = track(new THREE.MeshStandardMaterial({ color: 0x9b9282, roughness: 0.9 }));
    const lighthouseMat = track(new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 }));
    const beaconMat = track(new THREE.MeshStandardMaterial({ color: 0xffe48a, emissive: 0xffc84a, emissiveIntensity: 1.6 }));

    const atolls: Array<{ id: string; name: string; angle: number; radius: number; kind: 'lighthouse' | 'ruins' | 'atoll' | 'harbour_buoys' }> = [
      { id: 'pi_lighthouse_isle', name: 'Outer Lighthouse Point Atoll', angle: -Math.PI * 0.25, radius: 225, kind: 'lighthouse' },
      { id: 'pi_ancient_ruins', name: 'Outer Ancient Ruins Sanctuary', angle: Math.PI * 0.25, radius: 220, kind: 'ruins' },
      { id: 'pi_coral_atoll', name: 'Emerald Coral Atoll', angle: Math.PI * 0.75, radius: 225, kind: 'atoll' },
      { id: 'pi_yacht_channel', name: 'Open-Ocean Yacht Channel', angle: -Math.PI * 0.75, radius: 220, kind: 'harbour_buoys' },
    ];

    for (const a of atolls) {
      const ax = Math.cos(a.angle) * a.radius;
      const az = Math.sin(a.angle) * a.radius;
      const aGroup = new THREE.Group();
      group.add(aGroup);

      if (a.kind !== 'harbour_buoys') {
        const isle = new THREE.Mesh(track(new THREE.CylinderGeometry(20, 26, 2.8, 22)), sandMat);
        isle.position.set(ax, 0.2, az);
        aGroup.add(isle);
      }

      if (a.kind === 'lighthouse') {
        const tower = new THREE.Mesh(track(new THREE.CylinderGeometry(2.2, 3.6, 22, 14)), lighthouseMat);
        tower.position.set(ax, 12.2, az);
        aGroup.add(tower);
        const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 12, 10)), beaconMat);
        lamp.position.set(ax, 24.0, az);
        aGroup.add(lamp);
      } else if (a.kind === 'ruins') {
        for (let p = 0; p < 6; p++) {
          const pa = (p / 6) * Math.PI * 2;
          const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.1, 7.5 + (p % 2) * 2, 10)), ruinStoneMat);
          col.position.set(ax + Math.cos(pa) * 9, 5.0, az + Math.sin(pa) * 9);
          aGroup.add(col);
        }
      } else if (a.kind === 'atoll') {
        for (let p = 0; p < 8; p++) {
          const pa = (p / 8) * Math.PI * 2;
          const crown = new THREE.Mesh(track(new THREE.DodecahedronGeometry(3.2, 1)), palmLeafMat);
          crown.position.set(ax + Math.cos(pa) * 10, 5.4, az + Math.sin(pa) * 10);
          aGroup.add(crown);
        }
      } else {
        for (let b = 0; b < 6; b++) {
          const ba = (b / 6) * Math.PI * 2;
          const buoy = new THREE.Mesh(track(new THREE.ConeGeometry(1.1, 3.4, 8)), beaconMat);
          buoy.position.set(ax + Math.cos(ba) * 28, 1.2, az + Math.sin(ba) * 28);
          aGroup.add(buoy);
        }
      }

      streamer.register({
        id: a.id,
        name: a.name,
        centerX: ax,
        centerZ: az,
        loadRadius: 360,
        group: aGroup,
      });
    }
  }

  // ==================== SISHNA'S MANSION, COLLEGES, RAPID TECH & HUGGA MUG CAFE ====================
  else {
    const roadMat = track(new THREE.MeshStandardMaterial({ color: 0x3b404c, roughness: 0.82 }));
    const gardenMat = track(new THREE.MeshStandardMaterial({ color: 0x3a7a48, roughness: 0.9 }));
    const pavilionMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.55 }));
    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: worldId === 'rapid_tech' ? 0x48e8ff : 0xf6c96e,
        emissive: worldId === 'rapid_tech' ? 0x26b8e8 : 0xd49638,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      })
    );

    const ringR =
      worldId === 'gec_thrissur'
        ? 245
        : worldId === 'jyothi_engineering_college'
          ? 145
          : worldId === 'sishnas_mansion'
            ? 125
            : 88;

    // Scenic outer vehicle & pedestrian ring boulevard so vehicles always have generous turning & cruising space
    const ringGeo = track(new THREE.RingGeometry(ringR - 4.5, ringR + 4.5, 64));
    ringGeo.rotateX(-Math.PI / 2);
    const ringRoad = new THREE.Mesh(ringGeo, roadMat);
    ringRoad.position.y = 0.04;
    ringRoad.receiveShadow = true;
    group.add(ringRoad);

    // 4 themed outer pavilions / activity lawns along the perimeter boulevard
    const labels: Record<string, [string, string, string, string]> = {
      sishnas_mansion: ['Grand Palm Turning Circle', 'Reflection Fountain Garden', 'Guest Villa Courtyard', 'Coastal Promenade Lawn'],
      jyothi_engineering_college: ['Campus Ring Entrance Boulevard', 'Student Amphitheatre Lawn', 'East Sports Pavilion', 'Botanical Study Courtyard'],
      gec_thrissur: ['GECT Perimeter Ring Plaza', 'Botanical Study Grove', 'North Campus Shuttle Bay', 'Engineering Alumni Park'],
      rapid_tech: ['Outdoor RC Car Test Track', 'Mobile Robot Obstacle Arena', 'Drone Flight Demonstration Cage', 'Tech Exhibition Courtyard'],
      huggamug_cafe: ['Twilight Garden Seating Grove', 'Scenic Roadside Parking Loop', 'Lantern-Lit Spice Walk', 'Tea Terrace Viewpoint'],
    };
    const names = labels[worldId] ?? ['North Lawn', 'East Plaza', 'South Courtyard', 'West Garden'];

    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI * 0.5) + Math.PI * 0.25;
      const px = Math.cos(ang) * (ringR + 12);
      const pz = Math.sin(ang) * (ringR + 12);
      const pGroup = new THREE.Group();
      group.add(pGroup);

      const lawn = new THREE.Mesh(track(new THREE.CylinderGeometry(12, 13, 0.25, 20)), gardenMat);
      lawn.position.set(px, 0.08, pz);
      pGroup.add(lawn);

      const gazebo = new THREE.Mesh(track(new THREE.CylinderGeometry(4.2, 4.6, 0.35, 12)), pavilionMat);
      gazebo.position.set(px, 0.3, pz);
      pGroup.add(gazebo);

      const roof = new THREE.Mesh(track(new THREE.ConeGeometry(4.8, 2.2, 12)), accentMat);
      roof.position.set(px, 4.4, pz);
      pGroup.add(roof);

      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2;
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 3.2, 8)), pavilionMat);
        post.position.set(px + Math.cos(ca) * 3.4, 1.9, pz + Math.sin(ca) * 3.4);
        pGroup.add(post);
      }

      streamer.register({
        id: `${worldId}_outer_${i}`,
        name: names[i],
        centerX: px,
        centerZ: pz,
        loadRadius: ringR + 180,
        group: pGroup,
      });
    }
  }

  return {
    group,
    streamer,
    update(playerX, playerZ, dt, elapsed) {
      for (let i = 0; i < animRotators.length; i++) {
        animRotators[i].rotation.y += dt * 0.4;
      }
      return streamer.update(playerX, playerZ, dt, elapsed);
    },
    dispose() {
      streamer.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
