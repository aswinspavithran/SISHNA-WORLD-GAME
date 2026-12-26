import * as THREE from 'three';

export interface LobbySceneHandle {
  group: THREE.Group;
  avatarCenter: THREE.Vector3;
  cameraPosition: THREE.Vector3;
  cameraTarget: THREE.Vector3;
  update(dt: number, elapsed: number): void;
}

function createWaterPedestalShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x1f5366) },
      uShallow: { value: new THREE.Color(0x6ec6d8) },
      uGold: { value: new THREE.Color(0xffe9b5) },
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
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uGold;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float ripple = sin(r * 16.0 - uTime * 2.2) * 0.5 + 0.5;
        float caustic = sin(angle * 6.0 + r * 8.0 + uTime * 1.4) * sin(angle * 4.0 - r * 10.0 - uTime * 1.1);
        caustic = smoothstep(0.25, 0.95, caustic * 0.5 + 0.5);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.15, 0.98, r));
        col += uShallow * ripple * 0.14;
        col += uGold * caustic * 0.16 * (1.0 - r * 0.5);
        // Subtle recessed inner rim shadow
        col *= 1.0 - smoothstep(0.80, 1.0, r) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createFountainSprayShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        float fadeY = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
        float streak = sin(vUv.x * 38.0 + uTime * 2.0) * 0.5 + 0.5;
        float flow = sin(vUv.y * 14.0 - uTime * 6.5) * 0.5 + 0.5;
        float alpha = fadeY * (0.10 + 0.16 * streak * flow);
        gl_FragColor = vec4(0.84, 0.95, 1.0, alpha);
      }
    `,
  });
}

function createWaterfallShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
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
      varying vec2 vUv;
      void main() {
        float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float topF = smoothstep(1.0, 0.85, vUv.y);
        float wave = sin(vUv.x * 16.0) * 0.25 + sin(vUv.y * 18.0 + uTime * 5.0) * 0.35 + 0.5;
        float foam = smoothstep(0.28, 0.0, vUv.y) * 0.45;
        vec3 col = vec3(0.76, 0.91, 1.0) + vec3(foam * 0.3);
        gl_FragColor = vec4(col, edge * topF * (0.32 + 0.38 * wave));
      }
    `,
  });
}

export function buildLobbyScene(
  propsLib: Map<string, THREE.Object3D>,
  marbleTex: THREE.Texture,
  stoneTex: THREE.Texture,
  skyTex: THREE.Texture
): LobbySceneHandle {
  const group = new THREE.Group();
  group.name = 'LobbySceneGroup';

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

  // 1. Panoramic 360° Twilight Sunset Palace Sky Dome (Reference C!)
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(76, 40, 28),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false })
  );
  skyDome.rotation.y = Math.PI * 0.5;
  group.add(skyDome);

  // 2. Grand Polished Veined Marble Palace Courtyard Floor
  const floorTex = marbleTex.clone();
  floorTex.needsUpdate = true;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(10, 10);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xf4ece0,
    roughness: 0.36,
    metalness: 0.06,
  });
  const terraceFloor = new THREE.Mesh(new THREE.CircleGeometry(15.0, 56), floorMat);
  terraceFloor.rotation.x = -Math.PI / 2;
  terraceFloor.position.y = -0.005;
  terraceFloor.receiveShadow = true;
  group.add(terraceFloor);

  // Subtle decorative marble border ring around courtyard perimeter
  const borderRing = new THREE.Mesh(
    new THREE.RingGeometry(13.6, 14.9, 56),
    new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xdfd3c0, roughness: 0.34, metalness: 0.08 })
  );
  borderRing.rotation.x = -Math.PI / 2;
  borderRing.position.y = 0.002;
  group.add(borderRing);

  // 3. Central Recessed Circular Glass & Turquoise Water Pedestal (Reference C!)
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(0, 0, 0);

  // Outer brushed-gold brass rim
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.56, 56),
    new THREE.MeshStandardMaterial({ color: 0xc9a354, roughness: 0.24, metalness: 0.86 })
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.006;
  pedestalGroup.add(outerRing);

  // Veined marble inlay ring
  const midRing = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.42, 56),
    new THREE.MeshStandardMaterial({ map: floorTex, color: 0xe6dccb, roughness: 0.28, metalness: 0.12 })
  );
  midRing.rotation.x = -Math.PI / 2;
  midRing.position.y = 0.004;
  pedestalGroup.add(midRing);

  // Inner glowing brushed-gold bezel
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.11, 1.19, 56),
    new THREE.MeshStandardMaterial({
      color: 0xe0ba62,
      emissive: 0x6e4e16,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.88,
    })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.008;
  pedestalGroup.add(innerRing);

  // Animated recessed turquoise-water glass showcase disk (Sishna stands cleanly at y = 0!)
  const waterPedestalMat = createWaterPedestalShader();
  const glassDisk = new THREE.Mesh(new THREE.CircleGeometry(1.12, 56), waterPedestalMat);
  glassDisk.rotation.x = -Math.PI / 2;
  glassDisk.position.y = 0.002;
  glassDisk.receiveShadow = true;
  pedestalGroup.add(glassDisk);

  // Subtle curved golden rotation arrows around feet (Ref C "DRAG TO ROTATE" ring)
  const rotCueGroup = new THREE.Group();
  rotCueGroup.position.y = 0.014;
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c8,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  for (const startAng of [0.25, Math.PI + 0.25]) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.72, 24, 1, startAng, Math.PI * 0.68), arcMat);
    arc.rotation.x = -Math.PI / 2;
    rotCueGroup.add(arc);
  }
  pedestalGroup.add(rotCueGroup);
  group.add(pedestalGroup);

  // 4. Ornate Arched Marble Colonnades with Hanging Lanterns & Vines (Left & Right, Ref C)
  const archPositions = [
    { x: -6.4, z: -1.8, ry: Math.PI * 0.44 },
    { x: -5.4, z: -5.6, ry: Math.PI * 0.36 },
    { x: 6.4, z: -1.8, ry: -Math.PI * 0.44 },
    { x: 5.4, z: -5.6, ry: -Math.PI * 0.36 },
    // Back-side colonnade wings so 360° orbit always feels enclosed in a royal palace courtyard!
    { x: -6.2, z: 4.8, ry: Math.PI * 0.58 },
    { x: 6.2, z: 4.8, ry: -Math.PI * 0.58 },
  ];
  for (const ap of archPositions) {
    const a = cloneProp('prop_palace_arch');
    if (a) {
      a.position.set(ap.x, 0, ap.z);
      a.rotation.y = ap.ry;
      group.add(a);
    }
  }

  // 5. Twin 3-Tiered Sculpted Marble Fountains Left & Right (Ref C!)
  const sprayMat = createFountainSprayShader();
  const fountainJets: THREE.Mesh[] = [];
  for (const fx of [-3.65, 3.65]) {
    const f = cloneProp('prop_fountain');
    if (f) {
      f.position.set(fx, 0, -1.5);
      f.scale.setScalar(0.78);
      group.add(f);
    }
    // Delicate animated fountain spray plume (replaces sharp white cone!)
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.38, 1.05, 16, 1, true), sprayMat);
    jet.position.set(fx, 2.38, -1.5);
    group.add(jet);
    fountainJets.push(jet);
  }

  // 6. Carved Marble Balustrades framing the Courtyard (Full 360°!)
  const balLayout = [
    { x: -3.0, z: -7.8, ry: 0.12 },
    { x: 3.0, z: -7.8, ry: -0.12 },
    { x: -4.4, z: 1.8, ry: 0.48 },
    { x: 4.4, z: 1.8, ry: -0.48 },
    // Rear balustrades behind camera so rotating 180° looks lush & intentional
    { x: -3.4, z: 8.6, ry: -0.18 },
    { x: 0.0, z: 9.2, ry: 0.0 },
    { x: 3.4, z: 8.6, ry: 0.18 },
  ];
  for (const bl of balLayout) {
    const b = cloneProp('prop_balustrade');
    if (b) {
      b.position.set(bl.x, 0, bl.z);
      b.rotation.y = bl.ry;
      group.add(b);
    }
  }

  // 7. Luxury Terrace Wicker Lounge Sofas & Carved Marble Bench (Ref C!)
  const sofaR = cloneProp('prop_lounge_sofa');
  if (sofaR) {
    sofaR.position.set(3.8, 0.0, -5.2);
    sofaR.rotation.y = -0.35;
    group.add(sofaR);
  }
  const sofaL = cloneProp('prop_lounge_sofa');
  if (sofaL) {
    sofaL.position.set(-4.1, 0.0, -4.8);
    sofaL.rotation.y = 0.42;
    group.add(sofaL);
  }
  const benchR = cloneProp('prop_marble_bench');
  if (benchR) {
    benchR.position.set(3.9, 0.0, 2.2);
    benchR.rotation.y = -0.75;
    group.add(benchR);
  }

  // 8. Lush Flowering Garden Beds (Replaces ugly green dodecahedron blobs!)
  const flowerBeds = [
    { x: -3.2, z: 0.4, s: 0.92, r: 0.4 },
    { x: -3.9, z: 2.3, s: 1.05, r: 1.3 },
    { x: 3.2, z: 0.4, s: 0.92, r: -0.6 },
    { x: 3.9, z: 2.8, s: 1.0, r: 2.1 },
    { x: -2.4, z: -6.4, s: 0.88, r: 0.9 },
    { x: 2.4, z: -6.4, s: 0.88, r: -1.2 },
    { x: -3.8, z: 7.4, s: 1.15, r: 0.5 },
    { x: 3.8, z: 7.4, s: 1.15, r: -0.8 },
    { x: 0.0, z: 8.2, s: 1.2, r: 1.7 },
  ];
  for (const fb of flowerBeds) {
    const bush = cloneProp('prop_flower_bush');
    if (bush) {
      bush.position.set(fb.x, 0, fb.z);
      bush.scale.setScalar(fb.s);
      bush.rotation.y = fb.r;
      group.add(bush);
    }
  }

  // 9. Graceful Curved Tropical Palm Trees & Warm Palace Lanterns
  const palms = [
    { x: -5.8, z: -9.8, s: 1.18, r: 0.4 },
    { x: 6.0, z: -9.8, s: 1.22, r: -0.9 },
    { x: -9.4, z: -3.8, s: 1.08, r: 1.6 },
    { x: 9.4, z: -3.8, s: 1.08, r: -1.8 },
    { x: -7.5, z: 7.8, s: 1.12, r: 2.5 },
    { x: 7.5, z: 7.8, s: 1.12, r: -2.4 },
  ];
  for (const p of palms) {
    const obj = cloneProp('prop_palm_tree');
    if (obj) {
      obj.position.set(p.x, 0, p.z);
      obj.scale.setScalar(p.s);
      obj.rotation.y = p.r;
      group.add(obj);
    }
  }

  const lanternCoords = [
    [-2.0, 0, -7.2],
    [2.0, 0, -7.2],
    [-4.8, 0, -3.2],
    [4.8, 0, -3.2],
    [-2.4, 0, 8.2],
    [2.4, 0, 8.2],
  ];
  for (const [lx, ly, lz] of lanternCoords) {
    const l = cloneProp('prop_lantern');
    if (l) {
      l.position.set(lx, ly, lz);
      l.scale.setScalar(0.86);
      group.add(l);
    }
  }

  // 10. Scenic Background Vista: Royal Palace Domes, Arched Stone Bridge & Cascading Waterfall (Ref C!)
  const domeRight = cloneProp('prop_palace_dome');
  if (domeRight) {
    domeRight.position.set(6.5, -0.5, -26);
    domeRight.scale.setScalar(1.35);
    domeRight.rotation.y = -0.18;
    group.add(domeRight);
  }
  const domeLeft = cloneProp('prop_palace_dome');
  if (domeLeft) {
    domeLeft.position.set(-7.2, -0.8, -28);
    domeLeft.scale.setScalar(1.05);
    domeLeft.rotation.y = 0.28;
    group.add(domeLeft);
  }

  // Reflective twilight river / lake behind courtyard
  const valleyWater = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 30),
    new THREE.MeshStandardMaterial({
      color: 0x3b5276,
      roughness: 0.10,
      metalness: 0.55,
      emissive: 0x1a2640,
      emissiveIntensity: 0.4,
    })
  );
  valleyWater.rotation.x = -Math.PI / 2;
  valleyWater.position.set(0, -1.4, -20);
  group.add(valleyWater);

  // Arched stone bridge spanning the river (Ref C center background!)
  const bgBridge = cloneProp('prop_stone_bridge');
  if (bgBridge) {
    bgBridge.position.set(-0.4, -1.4, -18.2);
    bgBridge.scale.setScalar(0.95);
    group.add(bgBridge);
  }

  // Animated cascading waterfall on the right-center hillside (Ref C!)
  const wfMat = createWaterfallShader();
  const distWf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.8), wfMat);
  distWf.position.set(4.5, 0.9, -19.0);
  distWf.rotation.y = -0.15;
  group.add(distWf);

  // 11. Soft Floating Golden Ambient Motes
  const mCount = 85;
  const mPos = new Float32Array(mCount * 3);
  for (let i = 0; i < mCount; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * 15;
    mPos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
    mPos[i * 3 + 2] = (Math.random() - 0.5) * 15;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const motes = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({ color: 0xffe6a8, size: 0.08, transparent: true, opacity: 0.65 })
  );
  group.add(motes);

  return {
    group,
    avatarCenter: new THREE.Vector3(0, 0, 0),
    cameraPosition: new THREE.Vector3(0, 1.52, 4.05),
    cameraTarget: new THREE.Vector3(0, 0.96, 0),
    update(dt: number, elapsed: number) {
      rotCueGroup.rotation.y = elapsed * 0.45;
      waterPedestalMat.uniforms.uTime.value = elapsed;
      sprayMat.uniforms.uTime.value = elapsed;
      wfMat.uniforms.uTime.value = elapsed;
      for (let i = 0; i < fountainJets.length; i++) {
        fountainJets[i].scale.y = 0.94 + Math.sin(elapsed * 4.5 + i * 1.4) * 0.08;
      }
      const attr = mGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < mCount; i++) {
        const y = attr.getY(i) + dt * 0.14;
        attr.setY(i, y > 5.0 ? 0.4 : y);
      }
      attr.needsUpdate = true;
    },
  };
}
