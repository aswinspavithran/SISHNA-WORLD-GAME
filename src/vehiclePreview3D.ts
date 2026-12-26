import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { TransportVehicleSummary } from './groupTransportTypes';

export type PreviewCameraPreset = 'three_quarter' | 'front' | 'side' | 'rear' | 'interior';

interface PreviewRigParts {
  root: THREE.Group;
  doors: Array<{
    node: THREE.Object3D;
    side: -1 | 1;
    isGullwing: boolean;
    isSlide: boolean;
    baseRotY: number;
    baseRotX: number;
    baseRotZ: number;
    basePosZ: number;
  }>;
  rotors: THREE.Object3D[];
  props: THREE.Object3D[];
  canopyFallback: THREE.Object3D | null;
  canopyBaseY: number;
  radius: number;
  centerY: number;
}

const gltfLoader = new GLTFLoader();
const gltfSceneCache = new Map<string, Promise<THREE.Group | null>>();
const thumbnailDataUrlCache = new Map<string, string>();

function loadVehicleGlbTemplate(modelPath: string): Promise<THREE.Group | null> {
  let cached = gltfSceneCache.get(modelPath);
  if (!cached) {
    cached = gltfLoader
      .loadAsync(modelPath)
      .then((gltf) => gltf.scene)
      .catch(() => null);
    gltfSceneCache.set(modelPath, cached);
  }
  return cached;
}

function buildFallbackPreviewMesh(v: TransportVehicleSummary): THREE.Group {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: v.primaryHex,
    metalness: 0.52,
    roughness: 0.28,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: v.accentHex,
    emissive: v.domain === 'space' || v.kind.includes('neon') || v.kind.includes('hover') ? v.accentHex : 0x000000,
    emissiveIntensity: v.domain === 'space' || v.kind.includes('neon') || v.kind.includes('hover') ? 0.75 : 0,
    metalness: 0.4,
    roughness: 0.3,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaee6ff,
    transparent: true,
    opacity: 0.45,
    roughness: 0.08,
    metalness: 0.12,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.85 });

  if (v.domain === 'water') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 4.4), bodyMat);
    hull.position.y = 0.4;
    root.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.8), glassMat);
    cabin.name = 'CanopyRoof';
    cabin.position.set(0, 0.92, -0.2);
    root.add(cabin);
  } else if (v.domain === 'underwater') {
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 2.4, 8, 16), bodyMat);
    hull.rotation.x = Math.PI / 2;
    hull.position.y = 1.0;
    root.add(hull);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 12), glassMat);
    dome.name = 'CanopyRoof';
    dome.position.set(0, 1.05, 1.1);
    root.add(dome);
  } else if (v.domain === 'space') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 4.4), bodyMat);
    hull.position.y = 0.78;
    root.add(hull);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat);
    dome.name = 'CanopyRoof';
    dome.scale.set(1, 0.7, 1.5);
    dome.position.set(0, 1.1, 0.1);
    root.add(dome);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 4.2), accentMat);
    trim.position.y = 0.6;
    root.add(trim);
  } else {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 3.9), bodyMat);
    chassis.position.y = 0.64;
    root.add(chassis);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 2.1), glassMat);
    cabin.name = 'CanopyRoof';
    cabin.position.set(0, 1.24, -0.15);
    root.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 2.15), bodyMat);
    roof.position.set(0, 1.62, -0.15);
    root.add(roof);
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wx of [-0.95, 0.95]) {
      for (const wz of [-1.25, 1.25]) {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(wx, 0.36, wz);
        root.add(wheel);
      }
    }
  }
  return root;
}

function normalizeAndRigPreviewModel(raw: THREE.Group): PreviewRigParts {
  const wrapper = new THREE.Group();
  wrapper.add(raw);

  // Measure bounding box and center cleanly on Y = 0
  const box = new THREE.Box3().setFromObject(raw);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.5);
  const targetMax = 3.8;
  const scale = maxDim > 0.01 ? targetMax / maxDim : 1;
  raw.scale.multiplyScalar(scale);

  box.setFromObject(raw);
  box.getCenter(center);
  box.getSize(size);
  raw.position.x -= center.x;
  raw.position.z -= center.z;
  raw.position.y -= box.min.y;

  const doors: PreviewRigParts['doors'] = [];
  const rotors: THREE.Object3D[] = [];
  const props: THREE.Object3D[] = [];
  let canopyFallback: THREE.Object3D | null = null;

  raw.traverse((obj) => {
    const n = obj.name.toLowerCase();
    if (n.includes('door') || n.includes('hatch') || n.includes('canopy') || n.includes('tailgate')) {
      const isSlide = n.includes('slide');
      const isGullwing = n.includes('gull') || n.includes('canopy') || n.includes('hatch');
      const side: -1 | 1 = n.includes('left') || n.includes('_l') || obj.position.x < 0 ? -1 : 1;
      doors.push({
        node: obj,
        side,
        isGullwing,
        isSlide,
        baseRotY: obj.rotation.y,
        baseRotX: obj.rotation.x,
        baseRotZ: obj.rotation.z,
        basePosZ: obj.position.z,
      });
    }
    if (n.includes('rotor') || n.includes('blade') || n.includes('fan')) {
      rotors.push(obj);
    }
    if (n.includes('prop') || n.includes('turbine')) {
      props.push(obj);
    }
    if (!canopyFallback && (n.includes('roof') || n.includes('cabin') || n.includes('glass') || n.includes('dome'))) {
      canopyFallback = obj;
    }
  });

  const radius = Math.max(1.4, Math.hypot(size.x, size.z) * 0.52);
  const centerY = Math.max(0.55, size.y * 0.44);

  return {
    root: wrapper,
    doors,
    rotors,
    props,
    canopyFallback,
    canopyBaseY: canopyFallback ? (canopyFallback as THREE.Object3D).position.y : 0,
    radius,
    centerY,
  };
}

/**
 * Interactive 3D Vehicle Showroom renderer embedded inside the Personal Vehicle Manager.
 * Uses a single lightweight WebGLRenderer to render both the live rotatable 3D preview
 * AND cached 3D thumbnails of actual in-game GLB models (preventing WebGL context exhaustion).
 */
export class VehiclePreviewStudio {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pedestalGroup: THREE.Group;
  private currentModel: PreviewRigParts | null = null;
  private currentVehicleId: string | null = null;
  private loadToken = 0;

  private yaw = 0.65;
  private pitch = 0.28;
  private zoom = 1.0;
  private targetYaw = 0.65;
  private targetPitch = 0.28;
  private targetZoom = 1.0;
  private autoRotate = true;
  private doorsOpen = false;
  private doorProgress = 0;
  private interiorMode = false;

  private mountedCanvas: HTMLCanvasElement | null = null;
  private rafId: number | null = null;
  private lastTime = 0;
  private dragging = false;
  private lastPtrX = 0;
  private lastPtrY = 0;
  private envTex: THREE.Texture | null = null;

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1229);

    this.camera = new THREE.PerspectiveCamera(38, 16 / 10, 0.1, 60);

    // Balanced 3-point showroom lighting
    const hemi = new THREE.HemisphereLight(0xb8d4ff, 0x262040, 1.35);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
    key.position.set(4.5, 6.8, 5.2);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x64d6ff, 1.15);
    rim.position.set(-5.0, 4.2, -4.5);
    this.scene.add(rim);

    // Sleek glowing turntable pedestal
    this.pedestalGroup = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 2.65, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0x161b36, metalness: 0.65, roughness: 0.28 })
    );
    base.position.y = -0.07;
    this.pedestalGroup.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.42, 0.032, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf6d27a,
        emissive: 0xd9a84e,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
    this.pedestalGroup.add(ring);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.016, 8, 40),
      new THREE.MeshStandardMaterial({
        color: 0x62d9ff,
        emissive: 0x38b6ff,
        emissiveIntensity: 0.7,
        roughness: 0.25,
      })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.006;
    this.pedestalGroup.add(innerRing);

    this.scene.add(this.pedestalGroup);
  }

  private ensureRenderer(canvas: HTMLCanvasElement): THREE.WebGLRenderer {
    if (this.renderer && this.mountedCanvas === canvas) {
      return this.renderer;
    }
    this.unmount();
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    if (!this.envTex) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = 0.55;
      pmrem.dispose();
    }

    this.renderer = renderer;
    this.mountedCanvas = canvas;
    this.bindCanvasInput(canvas);
    this.resizeToContainer();
    this.startLoop();
    return renderer;
  }

  private bindCanvasInput(canvas: HTMLCanvasElement): void {
    const onDown = (e: PointerEvent) => {
      e.stopPropagation();
      this.dragging = true;
      this.autoRotate = false;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!this.dragging) return;
      e.stopPropagation();
      const dx = e.clientX - this.lastPtrX;
      const dy = e.clientY - this.lastPtrY;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
      this.targetYaw -= dx * 0.011;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.008, 0.06, 1.12);
      this.interiorMode = false;
    };
    const onUp = (e: PointerEvent) => {
      this.dragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + Math.sign(e.deltaY) * 0.12, 0.45, 1.85);
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  mount(canvas: HTMLCanvasElement, vehicle: TransportVehicleSummary): void {
    this.ensureRenderer(canvas);
    if (this.currentVehicleId !== vehicle.id) {
      void this.showVehicle(vehicle);
    }
  }

  async showVehicle(vehicle: TransportVehicleSummary): Promise<void> {
    this.currentVehicleId = vehicle.id;
    const token = ++this.loadToken;
    this.doorsOpen = false;
    this.doorProgress = 0;
    this.interiorMode = false;
    this.autoRotate = true;
    this.targetYaw = 0.68;
    this.targetPitch = 0.27;
    this.targetZoom = 1.0;

    let rawGroup: THREE.Group | null = null;
    if (vehicle.modelPath) {
      const tmpl = await loadVehicleGlbTemplate(vehicle.modelPath);
      if (tmpl) rawGroup = tmpl.clone(true);
    }
    if (token !== this.loadToken) return;

    if (!rawGroup) {
      rawGroup = buildFallbackPreviewMesh(vehicle);
    }

    this.clearCurrentModel();
    const rigged = normalizeAndRigPreviewModel(rawGroup);
    this.scene.add(rigged.root);
    this.currentModel = rigged;

    // Also opportunistically capture a crisp cached thumbnail for this vehicle card if missing
    if (this.renderer && !thumbnailDataUrlCache.has(vehicle.id)) {
      this.updateCameraInstant();
      this.renderer.render(this.scene, this.camera);
    }
  }

  private clearCurrentModel(): void {
    if (!this.currentModel) return;
    this.scene.remove(this.currentModel.root);
    this.currentModel = null;
  }

  setCameraPreset(preset: PreviewCameraPreset): void {
    this.autoRotate = false;
    this.interiorMode = preset === 'interior';
    switch (preset) {
      case 'front':
        this.targetYaw = 0;
        this.targetPitch = 0.22;
        this.targetZoom = 0.95;
        break;
      case 'side':
        this.targetYaw = Math.PI * 0.5;
        this.targetPitch = 0.2;
        this.targetZoom = 1.02;
        break;
      case 'rear':
        this.targetYaw = Math.PI;
        this.targetPitch = 0.24;
        this.targetZoom = 0.98;
        break;
      case 'interior':
        this.targetYaw = 0.35;
        this.targetPitch = 0.42;
        this.targetZoom = 0.48;
        this.doorsOpen = true;
        break;
      case 'three_quarter':
      default:
        this.targetYaw = 0.68;
        this.targetPitch = 0.28;
        this.targetZoom = 1.0;
        this.autoRotate = true;
        break;
    }
  }

  nudgeZoom(delta: number): void {
    this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + delta, 0.45, 1.85);
  }

  toggleDoors(): boolean {
    this.doorsOpen = !this.doorsOpen;
    return this.doorsOpen;
  }

  toggleAutoRotate(): boolean {
    this.autoRotate = !this.autoRotate;
    return this.autoRotate;
  }

  getState(): {
    vehicleId: string | null;
    doorsOpen: boolean;
    autoRotate: boolean;
    zoom: number;
    yaw: number;
    pitch: number;
    interiorMode: boolean;
    mounted: boolean;
  } {
    return {
      vehicleId: this.currentVehicleId,
      doorsOpen: this.doorsOpen,
      autoRotate: this.autoRotate,
      zoom: Number(this.zoom.toFixed(2)),
      yaw: Number(this.yaw.toFixed(2)),
      pitch: Number(this.pitch.toFixed(2)),
      interiorMode: this.interiorMode,
      mounted: this.mountedCanvas !== null,
    };
  }

  resizeToContainer(): void {
    if (!this.renderer || !this.mountedCanvas) return;
    const parent = this.mountedCanvas.parentElement;
    const w = Math.max(220, Math.floor(parent?.clientWidth || 380));
    const h = Math.max(170, Math.floor(parent?.clientHeight || 240));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private updateCameraInstant(): void {
    const r = this.currentModel?.radius ?? 2.2;
    const cy = this.currentModel?.centerY ?? 0.95;
    const dist = (r * 2.55 + 0.9) * this.zoom;
    const cosP = Math.cos(this.pitch);
    this.camera.position.set(
      Math.sin(this.yaw) * cosP * dist,
      cy + Math.sin(this.pitch) * dist,
      Math.cos(this.yaw) * cosP * dist
    );
    this.camera.lookAt(0, cy, 0);
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.renderer || !this.mountedCanvas || !document.body.contains(this.mountedCanvas)) {
        this.unmount();
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.autoRotate && !this.dragging) {
        this.targetYaw += dt * 0.48;
      }
      const k = Math.min(1, dt * 8.5);
      this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, k);
      this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, k);
      this.zoom = THREE.MathUtils.lerp(this.zoom, this.targetZoom, k);

      // Animate doors / canopy & rotors / propellers
      const targetDoor = this.doorsOpen ? 1 : 0;
      this.doorProgress = THREE.MathUtils.lerp(this.doorProgress, targetDoor, Math.min(1, dt * 6));
      if (this.currentModel) {
        for (const d of this.currentModel.doors) {
          if (d.isSlide) {
            d.node.position.z = d.basePosZ - this.doorProgress * 0.65;
          } else if (d.isGullwing) {
            d.node.rotation.x = d.baseRotX - this.doorProgress * 0.72;
          } else {
            d.node.rotation.y = d.baseRotY + d.side * this.doorProgress * 0.95;
          }
        }
        if (this.currentModel.doors.length === 0 && this.currentModel.canopyFallback) {
          this.currentModel.canopyFallback.position.y =
            this.currentModel.canopyBaseY + this.doorProgress * 0.62;
        }
        for (const rot of this.currentModel.rotors) {
          rot.rotation.y += dt * 7.5;
        }
        for (const pr of this.currentModel.props) {
          pr.rotation.z += dt * 9.0;
        }
      }

      this.updateCameraInstant();
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  unmount(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    this.mountedCanvas = null;
  }

  dispose(): void {
    this.unmount();
    this.clearCurrentModel();
    if (this.envTex) {
      this.envTex.dispose();
      this.envTex = null;
    }
  }
}
