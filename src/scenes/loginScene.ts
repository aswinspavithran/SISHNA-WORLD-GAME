import * as THREE from 'three';

export interface LoginSceneHandle {
  group: THREE.Group;
  avatarSeatPosition: THREE.Vector3;
  avatarSeatRotationY: number;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  update(dt: number, elapsed: number): void;
}

function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorTop: { value: new THREE.Color(0xbce8ff) },
      uColorBot: { value: new THREE.Color(0x6eb8f0) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorTop;
      uniform vec3 uColorBot;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float topFade = smoothstep(1.0, 0.88, vUv.y);
        float botMist = smoothstep(0.0, 0.22, vUv.y);
        float s1 = noise(vec2(vUv.x * 9.0, vUv.y * 5.0 + uTime * 2.4));
        float s2 = noise(vec2(vUv.x * 18.0 + 3.1, vUv.y * 9.0 + uTime * 3.8));
        float streaks = 0.45 + 0.55 * (s1 * 0.6 + s2 * 0.4);
        float foam = smoothstep(0.32, 0.0, vUv.y) * 0.55;
        vec3 col = mix(uColorBot, uColorTop, vUv.y) + vec3(foam * 0.6);
        float alpha = edge * topFade * (0.28 + 0.52 * streaks) * (0.55 + 0.45 * botMist);
        gl_FragColor = vec4(col, alpha * 0.82);
      }
    `,
  });
}

function createMoonGlowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xcfdcff) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 4.2) * 0.65;
        gl_FragColor = vec4(uColor, glow);
      }
    `,
  });
}

export function buildLoginScene(
  propsLib: Map<string, THREE.Object3D>,
  marbleTex: THREE.Texture,
  stoneTex: THREE.Texture,
  skyTex: THREE.Texture
): LoginSceneHandle {
  const group = new THREE.Group();
  group.name = 'LoginSceneGroup';

  const cloneProp = (name: string): THREE.Object3D | null => {
    const src = propsLib.get(name);
    if (!src) return null;
    const c = src.clone(true);
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return c;
  };

  // 1. Panoramic Starry Moonlit Fantasy Sky Dome (Reference B)
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(76, 40, 28),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false })
  );
  skyDome.rotation.y = Math.PI * 0.55;
  group.add(skyDome);

  // Twinkling Starfield accents
  const starCount = 340;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 64;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 4;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xfff4d6, size: 0.34, transparent: true, opacity: 0.85 });
  group.add(new THREE.Points(starGeo, starMat));

  // Luminous Full Moon + Atmospheric Halo (upper-right sky, Reference B)
  const moonGroup = new THREE.Group();
  moonGroup.position.set(8.6, 11.4, -36);
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.15, 28, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff8eb })
  );
  moonGroup.add(moonMesh);
  const moonHalo = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 13.5), createMoonGlowMaterial());
  moonHalo.position.z = 0.2;
  moonGroup.add(moonHalo);
  group.add(moonGroup);

  // 2. Foreground Carved Marble Steps & Terrace on the Left (where Sishna sits)
  const stepTex = marbleTex.clone();
  stepTex.needsUpdate = true;
  stepTex.wrapS = stepTex.wrapT = THREE.RepeatWrapping;
  stepTex.repeat.set(2.5, 2.5);

  const marbleFloorMat = new THREE.MeshStandardMaterial({
    map: stepTex,
    color: 0xf4ece0,
    roughness: 0.24,
    metalness: 0.08,
  });
  const marbleTrimMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xe6dac8,
    roughness: 0.36,
    metalness: 0.06,
  });

  // Main upper marble terrace platform (top at y = 0.56 — Sishna sits cleanly on this!)
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.56, 5.2), marbleFloorMat);
  terrace.position.set(-2.6, 0.28, -0.35);
  terrace.receiveShadow = true;
  group.add(terrace);

  // Ornamental carved step edge molding
  const lip0 = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.07, 0.14), marbleTrimMat);
  lip0.position.set(-2.6, 0.54, 2.24);
  group.add(lip0);

  // Middle step (top at y = 0.28, tread from z=2.25 to z=2.76 — Sishna's left sneaker rests cleanly here!)
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.54), marbleFloorMat);
  step1.position.set(-2.1, 0.14, 2.49);
  step1.receiveShadow = true;
  group.add(step1);

  const lip1 = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.06, 0.10), marbleTrimMat);
  lip1.position.set(-2.1, 0.27, 2.75);
  group.add(lip1);

  // Lower step (top at y = 0.0, tread from z=2.76 to z=3.70 — Sishna's right sneaker rests cleanly here!)
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.28, 1.04), marbleFloorMat);
  step2.position.set(-1.8, -0.14, 3.24);
  step2.receiveShadow = true;
  group.add(step2);

  // Carved marble balustrades behind Sishna on the left (Reference B)
  const bal1 = cloneProp('prop_balustrade');
  if (bal1) {
    bal1.position.set(-3.2, 0.56, -1.65);
    bal1.rotation.y = 0.18;
    group.add(bal1);
  }
  const bal2 = cloneProp('prop_balustrade');
  if (bal2) {
    bal2.position.set(-5.3, 0.56, -0.35);
    bal2.rotation.y = Math.PI * 0.45;
    group.add(bal2);
  }

  // Lush flowering garden bushes along balustrade & bottom-right foreground (Reference B!)
  const bushSpots = [
    { x: -4.2, y: 0.56, z: -1.4, s: 0.85, r: 0.3 },
    { x: -3.8, y: 0.56, z: 0.8, s: 0.68, r: 1.2 },
    { x: 1.8, y: -0.35, z: 2.3, s: 1.15, r: -0.5 },
    { x: 3.4, y: -0.25, z: 2.6, s: 1.25, r: 0.8 },
    { x: 0.4, y: -0.45, z: 2.8, s: 0.95, r: 2.1 },
    { x: -1.8, y: -1.35, z: -12.5, s: 1.8, r: 0.4 },
    { x: 4.8, y: -1.35, z: -12.0, s: 1.6, r: -1.1 },
  ];
  for (const bs of bushSpots) {
    const b = cloneProp('prop_flower_bush');
    if (b) {
      b.position.set(bs.x, bs.y, bs.z);
      b.scale.setScalar(bs.s);
      b.rotation.y = bs.r;
      group.add(b);
    }
  }

  // 3. Reflective Moonlit Lake & Central Glowing Fountain
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x162c54,
    roughness: 0.08,
    metalness: 0.62,
    emissive: 0x0e1d40,
    emissiveIntensity: 0.65,
  });
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(96, 64), lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(2, -1.65, -20);
  lake.receiveShadow = true;
  group.add(lake);

  // Shimmering moonlight reflection path on the lake
  const shimmerMat = new THREE.MeshBasicMaterial({
    color: 0x8ec5ff,
    transparent: true,
    opacity: 0.20,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moonReflect = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 22), shimmerMat);
  moonReflect.rotation.x = -Math.PI / 2;
  moonReflect.position.set(2.4, -1.62, -16);
  group.add(moonReflect);

  // Soft glowing fountain spray in the lake (Reference B)
  const wfMat = createWaterfallMaterial();
  const lakeJet = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.42, 2.2, 16, 1, true), wfMat);
  lakeJet.position.set(2.1, -0.55, -13.0);
  group.add(lakeJet);

  // Arched Stone Bridge over the lake (Reference B right-center!)
  const bridge = cloneProp('prop_stone_bridge');
  if (bridge) {
    bridge.position.set(4.8, -1.65, -15.2);
    bridge.scale.setScalar(0.92);
    bridge.rotation.y = -0.18;
    group.add(bridge);
  }

  // 4. Illuminated Fairytale Castle on Cliff + Animated Cascading Waterfalls (Ref B)
  const cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 10.6, 3.8, 20),
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x2c2e48, roughness: 0.85 })
  );
  cliff.position.set(0.4, -0.9, -26.5);
  group.add(cliff);

  const castle = cloneProp('prop_fairy_castle');
  if (castle) {
    castle.position.set(0.4, 0.95, -26.5);
    castle.scale.setScalar(1.06);
    group.add(castle);
  }

  // Warm golden glow halo behind castle entrance
  const castleGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 4.5),
    new THREE.MeshBasicMaterial({
      color: 0xffc66e,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  castleGlow.position.set(0.4, 3.0, -24.0);
  group.add(castleGlow);

  // Two animated cascading waterfalls pouring from castle cliff into lake
  const wf1 = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.8), wfMat);
  wf1.position.set(-2.5, -0.2, -20.5);
  wf1.rotation.y = 0.22;
  group.add(wf1);

  const wf2 = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.5), wfMat);
  wf2.position.set(5.6, -0.25, -21.2);
  wf2.rotation.y = -0.24;
  group.add(wf2);

  // 5. Illuminated Rotating Ferris Wheel (right-mid distance, Ref B)
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(9.4, 4.4, -28);
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.8, 0.10, 10, 42),
    new THREE.MeshBasicMaterial({ color: 0xffe09e })
  );
  ferrisGroup.add(wheelRim);
  const innerRim = new THREE.Mesh(
    new THREE.TorusGeometry(3.0, 0.06, 8, 42),
    new THREE.MeshBasicMaterial({ color: 0xff9ec8 })
  );
  ferrisGroup.add(innerRim);
  const hubGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff0c4 })
  );
  ferrisGroup.add(hubGlow);

  const spokeMat = new THREE.MeshBasicMaterial({ color: 0xfce6ba });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 7.6, 6), spokeMat);
    spoke.rotation.z = a;
    ferrisGroup.add(spoke);
    const cabin = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe296 : 0xff9ad6 })
    );
    cabin.position.set(Math.cos(a) * 3.8, Math.sin(a) * 3.8, 0);
    ferrisGroup.add(cabin);
  }
  group.add(ferrisGroup);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x3b3559, roughness: 0.5 });
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.0, 8), legMat);
    leg.position.set(9.4 + sx * 1.3, 1.3, -28);
    leg.rotation.z = sx * 0.22;
    group.add(leg);
  }

  // 6. Floating Multi-Band Hot-Air Balloons (Ref B)
  const balloons: Array<{ obj: THREE.Object3D; baseY: number; speed: number; phase: number }> = [];
  const balloonCoords = [
    { x: -5.4, y: 6.4, z: -26, scale: 0.65, speed: 0.7, phase: 0 },
    { x: 5.5, y: 7.4, z: -27, scale: 0.78, speed: 0.55, phase: 1.8 },
    { x: 3.1, y: 5.6, z: -32, scale: 0.44, speed: 0.8, phase: 3.4 },
  ];
  for (const bc of balloonCoords) {
    const b = cloneProp('prop_hot_air_balloon');
    if (b) {
      b.position.set(bc.x, bc.y, bc.z);
      b.scale.setScalar(bc.scale);
      group.add(b);
      balloons.push({ obj: b, baseY: bc.y, speed: bc.speed, phase: bc.phase });
    }
  }

  // 7. Graceful Curved Tropical Palm Trees & Warm Palace Lanterns
  const palmPlacements = [
    { x: -5.3, y: 0.4, z: -3.2, s: 1.05, r: 0.6 },
    { x: 8.4, y: -0.9, z: -11.5, s: 0.95, r: -1.2 },
    { x: -7.8, y: -0.6, z: -12.5, s: 1.12, r: 2.1 },
  ];
  for (const pp of palmPlacements) {
    const palm = cloneProp('prop_palm_tree');
    if (palm) {
      palm.position.set(pp.x, pp.y, pp.z);
      palm.scale.setScalar(pp.s);
      palm.rotation.y = pp.r;
      group.add(palm);
    }
  }

  const lanternPositions = [
    [-4.1, 0.56, -1.25],
    [1.6, -1.55, -13.4],
    [7.2, -1.55, -13.4],
  ];
  for (const [lx, ly, lz] of lanternPositions) {
    const l = cloneProp('prop_lantern');
    if (l) {
      l.position.set(lx, ly, lz);
      l.scale.setScalar(0.82);
      group.add(l);
    }
  }

  // 8. Magical Golden Firefly / Stardust Particles
  const pCount = 120;
  const pPos = new Float32Array(pCount * 3);
  const pPhase = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 24;
    pPos[i * 3 + 1] = Math.random() * 9.5;
    pPos[i * 3 + 2] = -2 - Math.random() * 20;
    pPhase[i] = Math.random() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xffe49e,
    size: 0.14,
    transparent: true,
    opacity: 0.8,
  });
  const magicParticles = new THREE.Points(pGeo, pMat);
  group.add(magicParticles);

  return {
    group,
    // Sishna sits flush near the edge of the upper left marble terrace (y = 0.56), sneakers on step1 & step2
    avatarSeatPosition: new THREE.Vector3(-1.08, 0.56, 1.98),
    avatarSeatRotationY: 0.40,
    cameraPosition: new THREE.Vector3(0.35, 1.32, 5.15),
    cameraTarget: new THREE.Vector3(-0.06, 0.80, -1.5),
    update(dt: number, elapsed: number) {
      ferrisGroup.rotation.z -= dt * 0.18;
      wfMat.uniforms.uTime.value = elapsed;
      shimmerMat.opacity = 0.18 + Math.sin(elapsed * 2.1) * 0.04;
      for (const b of balloons) {
        b.obj.position.y = b.baseY + Math.sin(elapsed * b.speed + b.phase) * 0.42;
        b.obj.rotation.y = Math.sin(elapsed * 0.3 + b.phase) * 0.25;
      }
      lakeJet.scale.y = 0.94 + Math.sin(elapsed * 4.2) * 0.08;

      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pCount; i++) {
        const y = attr.getY(i) + dt * 0.22;
        attr.setY(i, y > 10 ? 0.4 : y);
        attr.setX(i, attr.getX(i) + Math.sin(elapsed + pPhase[i]) * dt * 0.08);
      }
      attr.needsUpdate = true;
    },
  };
}
