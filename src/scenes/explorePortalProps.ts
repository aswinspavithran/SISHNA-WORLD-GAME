import * as THREE from 'three';
import { createSoftGlowSpriteTexture } from './exploreShaders';
import { createBiomePbrMaterial, enhanceWorldScenePbrMaterials } from '../worlds/worldPbrMaterials';

type PortalUpdateFn = (dt: number, elapsed: number) => void;

let cachedPortalGlow: THREE.CanvasTexture | null = null;
function getPortalGlow(): THREE.CanvasTexture {
  if (!cachedPortalGlow) cachedPortalGlow = createSoftGlowSpriteTexture();
  return cachedPortalGlow;
}

function addMiniGlow(parent: THREE.Object3D, x: number, y: number, z: number, color: number, scale: number, opacity = 0.65): THREE.Sprite {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getPortalGlow(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sp.position.set(x, y, z);
  sp.scale.set(scale, scale, 1);
  parent.add(sp);
  return sp;
}

/**
 * Enhances all 13 world portals in the Explore 3D Universe so each island/floating world
 * visually reflects its own bespoke world's PBR materials, signature landmarks, and animated life.
 */
export function enhanceExploreUniversePortals(worldGroups: Map<string, THREE.Group>): PortalUpdateFn {
  const updaters: PortalUpdateFn[] = [];

  for (const [worldId, wg] of worldGroups.entries()) {
    // 1. Apply world-specific procedural PBR bump & roughness maps to each portal's existing meshes
    enhanceWorldScenePbrMaterials(wg, worldId);

    // 2. Attach bespoke miniature signature elements unique to each world
    if (worldId === 'paradise_island') {
      const teak = createBiomePbrMaterial('teak_wood');
      const boat = new THREE.Group();
      boat.position.set(-3.8, 0.25, 1.2);
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.55, 4, 6), teak);
      hull.rotation.x = Math.PI / 2;
      boat.add(hull);
      const sail = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.55, 3),
        createBiomePbrMaterial('woven_canopy', { color: 0xffe4b0 })
      );
      sail.position.y = 0.34;
      sail.scale.set(0.2, 1, 1);
      boat.add(sail);
      wg.add(boat);
      const tikiGlow = addMiniGlow(wg, 4.0, 1.35, 4.1, 0xffaa44, 1.3, 0.6);
      updaters.push((_dt, elapsed) => {
        boat.position.y = 0.25 + Math.sin(elapsed * 2.1) * 0.05;
        boat.rotation.z = Math.sin(elapsed * 1.6) * 0.08;
        tikiGlow.scale.setScalar(1.25 + Math.sin(elapsed * 8.0) * 0.14);
      });
    } else if (worldId === 'dream_carnival') {
      const fwGlowA = addMiniGlow(wg, -1.35, 4.4, -0.6, 0xff72c8, 1.9, 0.52);
      const fwGlowB = addMiniGlow(wg, 1.4, 4.2, -1.1, 0xffe066, 1.6, 0.48);
      updaters.push((_dt, elapsed) => {
        const s1 = 0.7 + ((elapsed * 0.7) % 1) * 1.5;
        const s2 = 0.7 + ((elapsed * 0.7 + 0.5) % 1) * 1.4;
        fwGlowA.scale.setScalar(s1);
        (fwGlowA.material as THREE.SpriteMaterial).opacity = Math.max(0.05, 0.65 - ((elapsed * 0.7) % 1) * 0.6);
        fwGlowB.scale.setScalar(s2);
        (fwGlowB.material as THREE.SpriteMaterial).opacity = Math.max(0.05, 0.65 - ((elapsed * 0.7 + 0.5) % 1) * 0.6);
      });
    } else if (worldId === 'neon_city') {
      const holoMat = new THREE.MeshStandardMaterial({
        color: 0x00f2ff,
        emissive: 0x00f2ff,
        emissiveIntensity: 1.8,
        transparent: true,
        opacity: 0.78,
      });
      const holoRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.045, 8, 28), holoMat);
      holoRing.position.set(0, 4.4, -0.2);
      holoRing.rotation.x = Math.PI * 0.42;
      wg.add(holoRing);
      const drone = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xff42cc, emissive: 0xff42cc, emissiveIntensity: 2.0 })
      );
      wg.add(drone);
      updaters.push((_dt, elapsed) => {
        holoRing.rotation.z = elapsed * 0.9;
        drone.position.set(Math.cos(elapsed * 1.2) * 2.6, 3.2 + Math.sin(elapsed * 2.0) * 0.3, Math.sin(elapsed * 1.2) * 2.2);
      });
    } else if (worldId === 'mystery_forest') {
      const runeMat = new THREE.MeshStandardMaterial({ color: 0x4effc2, emissive: 0x4effc2, emissiveIntensity: 1.65 });
      const runes: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), runeMat);
        crystal.position.set(Math.cos(a) * 2.3, 1.85, Math.sin(a) * 2.1);
        wg.add(crystal);
        runes.push(crystal);
      }
      updaters.push((_dt, elapsed) => {
        runes.forEach((r, i) => {
          r.position.y = 1.85 + Math.sin(elapsed * 1.8 + i * 1.4) * 0.22;
          r.rotation.y = elapsed * 1.1 + i;
        });
      });
    } else if (worldId === 'ice_land') {
      // Miniature shimmering Aurora Borealis ribbon arching above Ice Land portal
      const auroraMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vec3 p = position;
            p.z += sin(p.x * 0.9 + uTime * 1.2) * 0.45;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float b = sin(vUv.x * 16.0 + uTime * 1.6) * 0.5 + 0.5;
            float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y)
                       * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
            vec3 col = mix(vec3(0.2, 0.98, 0.78), vec3(0.55, 0.4, 1.0), vUv.y);
            gl_FragColor = vec4(col * 1.35, fade * (0.35 + 0.4 * b));
          }
        `,
      });
      const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.2, 18, 4), auroraMat);
      ribbon.position.set(0, 4.8, -1.6);
      wg.add(ribbon);
      updaters.push((_dt, elapsed) => {
        auroraMat.uniforms.uTime.value = elapsed;
      });
    } else if (worldId === 'underwater_world') {
      const jellyMat = new THREE.MeshStandardMaterial({
        color: 0x6ef6ff,
        emissive: 0x52e6ff,
        emissiveIntensity: 1.45,
        transparent: true,
        opacity: 0.8,
      });
      const jellies: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const j = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), jellyMat);
        j.position.set((i - 1) * 1.7, 2.4 + i * 0.4, (i % 2 - 0.5) * 1.5);
        wg.add(j);
        jellies.push(j);
      }
      updaters.push((_dt, elapsed) => {
        jellies.forEach((j, i) => {
          const p = Math.sin(elapsed * 2.2 + i * 1.7);
          j.position.y = 2.4 + i * 0.4 + p * 0.3;
          j.scale.set(1 + p * 0.1, 1 - p * 0.08, 1 + p * 0.1);
        });
      });
    } else if (worldId === 'galaxy_zone') {
      const titanium = createBiomePbrMaterial('titanium_hull', { metalness: 0.78, roughness: 0.25 });
      const sat = new THREE.Group();
      sat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 6), titanium));
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.24), createBiomePbrMaterial('cyber_chrome', { color: 0x2a66c4 }));
      sat.add(wing);
      wg.add(sat);
      updaters.push((_dt, elapsed) => {
        const a = elapsed * 0.72;
        sat.position.set(Math.cos(a) * 3.4, 2.8 + Math.sin(a * 1.6) * 0.45, Math.sin(a) * 3.2);
        sat.rotation.y = -a;
      });
    } else if (worldId === 'sishnas_mansion') {
      const marble = createBiomePbrMaterial('royal_marble', { roughness: 0.22 });
      for (const sx of [-1.8, 1.8]) {
        const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), marble);
        obelisk.position.set(sx, 1.45, 2.2);
        wg.add(obelisk);
      }
      const glow = addMiniGlow(wg, 0, 2.4, 0.2, 0xffe49e, 2.2, 0.42);
      updaters.push((_dt, elapsed) => {
        glow.scale.setScalar(2.1 + Math.sin(elapsed * 1.8) * 0.2);
      });
    } else if (worldId === 'aswins_special_surprise') {
      // Patrolling miniature Rapid Tech drone looping over the 4 Kerala landmarks
      const drone = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.1, 0.28),
        createBiomePbrMaterial('cyber_chrome', { metalness: 0.75 })
      );
      const beacon = addMiniGlow(drone, 0, 0.12, 0, 0x52f2ff, 0.85, 0.75);
      beacon.position.set(0, 0.12, 0);
      wg.add(drone);
      updaters.push((_dt, elapsed) => {
        const a = elapsed * 0.85;
        drone.position.set(Math.cos(a) * 2.4, 2.9 + Math.sin(elapsed * 2.8) * 0.2, Math.sin(a) * 1.9);
        drone.rotation.y = -a;
      });
    } else if (worldId === 'moonlit_castle') {
      const lanterns: THREE.Sprite[] = [];
      for (let i = 0; i < 6; i++) {
        const sp = addMiniGlow(wg, (i - 2.5) * 0.95, 2.2 + (i % 3) * 0.7, (i % 2 - 0.5) * 1.8, 0xffd880, 0.75, 0.65);
        lanterns.push(sp);
      }
      updaters.push((_dt, elapsed) => {
        lanterns.forEach((l, i) => {
          l.position.y = 2.0 + ((elapsed * 0.55 + i * 0.48) % 3.4);
        });
      });
    } else if (worldId === 'royal_garden') {
      const marble = createBiomePbrMaterial('royal_marble');
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.07, 8, 18, Math.PI), marble);
      arch.position.set(0, 1.3, 2.1);
      wg.add(arch);
      const glow = addMiniGlow(wg, 0, 2.2, 0.5, 0xffa6d2, 2.0, 0.4);
      updaters.push((_dt, elapsed) => {
        glow.scale.setScalar(1.9 + Math.sin(elapsed * 1.6) * 0.22);
      });
    } else if (worldId === 'starlight_beach') {
      const tideGlow = new THREE.Mesh(
        new THREE.RingGeometry(3.2, 3.85, 32),
        new THREE.MeshBasicMaterial({
          color: 0x4ef6ff,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tideGlow.rotation.x = -Math.PI / 2;
      tideGlow.position.y = 0.22;
      wg.add(tideGlow);
      updaters.push((_dt, elapsed) => {
        (tideGlow.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(elapsed * 2.2) * 0.12;
      });
    } else if (worldId === 'grand_night_bazaar') {
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xffcb64,
        emissive: 0xffa438,
        emissiveIntensity: 1.7,
      });
      const stars: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), lanternMat);
        lamp.position.set(Math.cos(a) * 2.1, 2.6, Math.sin(a) * 1.8);
        wg.add(lamp);
        stars.push(lamp);
      }
      updaters.push((_dt, elapsed) => {
        stars.forEach((s, i) => {
          s.rotation.y = elapsed * 1.2 + i;
          s.position.y = 2.6 + Math.sin(elapsed * 2.0 + i) * 0.1;
        });
      });
    }
  }

  return (dt: number, elapsed: number) => {
    for (const fn of updaters) fn(dt, elapsed);
  };
}
