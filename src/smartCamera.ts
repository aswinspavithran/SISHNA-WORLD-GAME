import * as THREE from 'three';

export type SmartCameraMode =
  | 'CharacterFollow'
  | 'CompanionAwareFollow'
  | 'VehicleBoarding'
  | 'VehicleFollow'
  | 'TrainFollow'
  | 'TrainInteriorFollow'
  | 'SwimmingFollow'
  | 'AnimalRideFollow'
  | 'SpacecraftFollow'
  | 'SubmarineFollow'
  | 'InteriorCockpit'
  | 'AerialOverview';

export interface SmartCameraVehicleParams {
  mode: SmartCameraMode;
  pivotPos: THREE.Vector3;
  desiredCamPos: THREE.Vector3;
  desiredLookAt: THREE.Vector3;
  collisionRoots?: THREE.Object3D[];
  excludeObject?: THREE.Object3D | null;
  sampleFloorY?: (x: number, z: number) => number | null;
  isUnderwater?: boolean;
  isInterior?: boolean;
  posLambda?: number;
  rotLambda?: number;
  minSafeDist?: number;
}

export interface SmartCameraCharacterParams {
  sishnaPos: THREE.Vector3;
  sishnaRotY: number;
  companionPositions?: Array<{ x: number; y: number; z: number }>;
  collisionRoots?: THREE.Object3D[];
  excludeObjects?: THREE.Object3D[];
  sampleFloorY?: (x: number, z: number) => number | null;
  isUnderwater?: boolean;
  isSeated?: boolean;
}

export interface SmartCameraDebugState {
  mode: SmartCameraMode;
  primaryTarget: 'sishna';
  collisionActive: boolean;
  companionAwareActive: boolean;
  currentDist: number;
  desiredDist: number;
  pos: { x: number; y: number; z: number };
  pivot: { x: number; y: number; z: number };
}

function expDamp(lambda: number, dt: number): number {
  return 1 - Math.exp(-Math.max(0.01, lambda) * Math.min(dt, 0.05));
}

function shouldIgnoreForCameraCollision(obj: THREE.Object3D, excludeSet: Set<THREE.Object3D>): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (excludeSet.has(cur)) return true;
    if (!cur.visible) return true;
    const n = cur.name;
    if (
      n &&
      (n.includes('Sky') ||
        n.includes('Water') ||
        n.includes('Ocean') ||
        n.includes('Cloud') ||
        n.includes('Nebula') ||
        n.includes('Star') ||
        n.includes('Shadow') ||
        n.includes('Marker') ||
        n.includes('Wake') ||
        n.includes('Particle') ||
        n.includes('Bubble') ||
        n.includes('Fish') ||
        n.includes('HitTarget') ||
        n.includes('Sishna') ||
        n.includes('Aswin') ||
        n.includes('Sahishna') ||
        n.includes('NPC_'))
    ) {
      return true;
    }
    cur = cur.parent;
  }
  if (obj instanceof THREE.Mesh) {
    const mat = obj.material;
    if (Array.isArray(mat)) {
      if (mat.every((m) => m.transparent && (m.opacity ?? 1) < 0.75)) return true;
    } else if (mat && mat.transparent && (mat.opacity ?? 1) < 0.75) {
      return true;
    }
  }
  return false;
}

/**
 * Authoritative Master Third-Person Smart Camera Controller for SISHNA-WORLD.
 * - Sishna is ALWAYS the primary camera target across walking, running, sitting,
 *   swimming, animal riding, boarding, driving, trains, submarines & spacecraft.
 * - Frame-rate-independent exponential position damping + quaternion slerp rotation.
 * - Multi-ray sphere-approximated collision/occlusion avoidance + ground clearance.
 * - Subtle companion-aware framing when Aswin/Sahishna walk nearby without ever
 *   pulling focus away from Sishna.
 */
export class SmartThirdPersonCamera {
  private mode: SmartCameraMode = 'CharacterFollow';
  private initialized = false;
  private currentPos = new THREE.Vector3();
  private currentPivot = new THREE.Vector3();
  private currentLook = new THREE.Vector3();
  private currentQuat = new THREE.Quaternion();
  private currentDist = 7.0;
  private desiredDist = 7.0;
  private collisionActive = false;
  private companionAwareActive = false;
  private collisionCheckAccum = 0;
  private cachedCollisionFraction = 1.0;

  // Scratch objects (zero per-frame GC allocations)
  private readonly raycaster = new THREE.Raycaster();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpOrigin = new THREE.Vector3();
  private readonly tmpDesiredPos = new THREE.Vector3();
  private readonly tmpDesiredLook = new THREE.Vector3();
  private readonly tmpPivot = new THREE.Vector3();
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);

  public reset(camera: THREE.PerspectiveCamera, pivotPos?: THREE.Vector3): void {
    this.initialized = true;
    this.currentPos.copy(camera.position);
    this.currentQuat.copy(camera.quaternion);
    if (pivotPos) {
      this.currentPivot.copy(pivotPos);
      this.currentLook.copy(pivotPos);
      this.currentDist = Math.max(1.8, camera.position.distanceTo(pivotPos));
      this.desiredDist = this.currentDist;
    }
    this.collisionActive = false;
    this.companionAwareActive = false;
    this.cachedCollisionFraction = 1.0;
  }

  public setAerialMode(): void {
    this.mode = 'AerialOverview';
    this.collisionActive = false;
    this.companionAwareActive = false;
  }

  public getMode(): SmartCameraMode {
    return this.mode;
  }

  public getDebugState(): SmartCameraDebugState {
    return {
      mode: this.mode,
      primaryTarget: 'sishna',
      collisionActive: this.collisionActive,
      companionAwareActive: this.companionAwareActive,
      currentDist: Number(this.currentDist.toFixed(2)),
      desiredDist: Number(this.desiredDist.toFixed(2)),
      pos: {
        x: Number(this.currentPos.x.toFixed(2)),
        y: Number(this.currentPos.y.toFixed(2)),
        z: Number(this.currentPos.z.toFixed(2)),
      },
      pivot: {
        x: Number(this.currentPivot.x.toFixed(2)),
        y: Number(this.currentPivot.y.toFixed(2)),
        z: Number(this.currentPivot.z.toFixed(2)),
      },
    };
  }

  private computeOcclusionFraction(
    camera: THREE.PerspectiveCamera,
    pivot: THREE.Vector3,
    desiredPos: THREE.Vector3,
    collisionRoots: THREE.Object3D[] | undefined,
    excludeSet: Set<THREE.Object3D>,
    minSafeDist: number
  ): number {
    if (!collisionRoots || collisionRoots.length === 0) return 1.0;

    this.tmpDir.subVectors(desiredPos, pivot);
    const fullDist = this.tmpDir.length();
    if (fullDist <= minSafeDist + 0.05) return 1.0;
    this.tmpDir.divideScalar(fullDist);

    // Collect only visible opaque solid Meshes (skipping Sprites, Points, Lines, transparent glass/water)
    const solidMeshes: THREE.Object3D[] = [];
    for (let r = 0; r < collisionRoots.length; r++) {
      collisionRoots[r].traverseVisible((obj) => {
        if (obj instanceof THREE.Mesh && !shouldIgnoreForCameraCollision(obj, excludeSet)) {
          solidMeshes.push(obj);
        }
      });
    }
    if (solidMeshes.length === 0) return 1.0;

    // Build lateral whisker offset to approximate a 0.28m camera collision sphere
    this.tmpRight.crossVectors(this.tmpDir, this.worldUp);
    if (this.tmpRight.lengthSq() < 1e-4) this.tmpRight.set(1, 0, 0);
    else this.tmpRight.normalize();

    const offsets = [0, -0.28, 0.28];
    let minHitDist = fullDist;

    this.raycaster.camera = camera;
    this.raycaster.near = 0.25;
    this.raycaster.far = fullDist;

    for (let i = 0; i < offsets.length; i++) {
      this.tmpOrigin.copy(pivot).addScaledVector(this.tmpRight, offsets[i]);
      this.raycaster.set(this.tmpOrigin, this.tmpDir);
      const hits = this.raycaster.intersectObjects(solidMeshes, false);
      if (hits.length > 0 && hits[0].distance < minHitDist) {
        const safeHit = Math.max(minSafeDist, hits[0].distance - 0.42);
        if (safeHit < minHitDist) {
          minHitDist = safeHit;
        }
      }
    }

    return THREE.MathUtils.clamp(minHitDist / fullDist, minSafeDist / fullDist, 1.0);
  }

  private applyFloorClearance(
    pos: THREE.Vector3,
    sampleFloorY: ((x: number, z: number) => number | null) | undefined,
    isUnderwater: boolean
  ): void {
    if (!sampleFloorY) return;
    const gy = sampleFloorY(pos.x, pos.z);
    if (gy !== null && Number.isFinite(gy)) {
      const minY = gy + (isUnderwater ? 0.55 : 0.45);
      if (pos.y < minY) {
        pos.y = minY;
      }
    }
  }

  /**
   * Authoritative camera update for all vehicle, boarding, train, swimming,
   * animal ride, submarine, and spacecraft modes.
   */
  public applyVehicleCamera(
    camera: THREE.PerspectiveCamera,
    dt: number,
    params: SmartCameraVehicleParams
  ): void {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
    const modeChanged = this.mode !== params.mode;
    this.mode = params.mode;
    this.companionAwareActive = false;

    if (!this.initialized) {
      this.reset(camera, params.pivotPos);
    }

    // Interior cockpit & walkable Sky Train interior views track smoothly inside cabin without external occlusion pull-in
    if (params.isInterior || params.mode === 'InteriorCockpit' || params.mode === 'TrainInteriorFollow') {
      const isWalkableInterior = params.mode === 'TrainInteriorFollow';
      const posL = isWalkableInterior ? (params.posLambda ?? 14) : 24;
      const rotL = isWalkableInterior ? (params.rotLambda ?? 15) : 22;
      this.collisionActive = false;
      this.currentPivot.copy(params.pivotPos);
      this.currentPos.lerp(params.desiredCamPos, expDamp(posL, clampedDt));
      this.currentLook.lerp(params.desiredLookAt, expDamp(rotL, clampedDt));
      camera.position.copy(this.currentPos);
      this.tmpMat.lookAt(this.currentPos, this.currentLook, this.worldUp);
      this.tmpQuat.setFromRotationMatrix(this.tmpMat);
      this.currentQuat.slerp(this.tmpQuat, expDamp(rotL, clampedDt));
      camera.quaternion.copy(this.currentQuat);
      this.currentDist = isWalkableInterior ? params.desiredCamPos.distanceTo(params.pivotPos) : 0.5;
      this.desiredDist = this.currentDist;
      return;
    }

    const excludeSet = new Set<THREE.Object3D>();
    if (params.excludeObject) excludeSet.add(params.excludeObject);

    const minSafeDist = params.minSafeDist ?? 2.2;
    this.desiredDist = Math.max(minSafeDist, params.desiredCamPos.distanceTo(params.pivotPos));

    // Throttled multi-ray occlusion check (30 Hz) for smooth performance
    this.collisionCheckAccum += clampedDt;
    if (this.collisionCheckAccum >= 0.033 || modeChanged) {
      this.collisionCheckAccum = 0;
      this.cachedCollisionFraction = this.computeOcclusionFraction(
        camera,
        params.pivotPos,
        params.desiredCamPos,
        params.collisionRoots,
        excludeSet,
        minSafeDist
      );
    }

    const targetDist = this.desiredDist * this.cachedCollisionFraction;
    this.collisionActive = this.cachedCollisionFraction < 0.96;

    // Fast pull-in when obstructed, gentle pull-out when clear (zero jitter!)
    const distLambda = targetDist < this.currentDist ? 16.0 : 4.8;
    this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, expDamp(distLambda, clampedDt));

    // Reconstruct collision-safe desired camera position along pivot -> desiredCamPos ray
    this.tmpDir.subVectors(params.desiredCamPos, params.pivotPos);
    const rawLen = this.tmpDir.length();
    if (rawLen > 0.001) {
      this.tmpDir.divideScalar(rawLen);
      this.tmpDesiredPos.copy(params.pivotPos).addScaledVector(this.tmpDir, this.currentDist);
    } else {
      this.tmpDesiredPos.copy(params.desiredCamPos);
    }

    this.applyFloorClearance(this.tmpDesiredPos, params.sampleFloorY, Boolean(params.isUnderwater));

    const posLambda =
      params.posLambda ??
      (params.mode === 'SpacecraftFollow' || params.mode === 'SubmarineFollow'
        ? 6.5
        : params.mode === 'TrainFollow'
          ? 7.2
          : params.mode === 'VehicleBoarding'
            ? 6.2
            : 8.2);
    const rotLambda = params.rotLambda ?? 9.5;

    this.currentPivot.lerp(params.pivotPos, expDamp(posLambda + 2.0, clampedDt));
    this.currentPos.lerp(this.tmpDesiredPos, expDamp(posLambda, clampedDt));
    this.currentLook.lerp(params.desiredLookAt, expDamp(rotLambda, clampedDt));

    camera.position.copy(this.currentPos);
    this.tmpMat.lookAt(this.currentPos, this.currentLook, this.worldUp);
    this.tmpQuat.setFromRotationMatrix(this.tmpMat);
    this.currentQuat.slerp(this.tmpQuat, expDamp(rotLambda, clampedDt));
    camera.quaternion.copy(this.currentQuat);
  }

  /**
   * Authoritative post-processing pass for on-foot third-person character follow
   * across all playable worlds. Preserves the scene's manual orbit/zoom input while
   * upgrading it with:
   *  - Sishna-priority pivot anchoring
   *  - Companion-aware subtle framing (Aswin / Sahishna)
   *  - Multi-ray wall/building/tree collision & occlusion prevention
   *  - Floor/ground clearance (never goes underground)
   *  - Frame-rate-independent exponential damping + quaternion slerp
   */
  public refineCharacterFollowCamera(
    camera: THREE.PerspectiveCamera,
    dt: number,
    params: SmartCameraCharacterParams
  ): void {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
    const pivotHeight = params.isSeated ? 1.05 : 1.38;
    this.tmpPivot.set(params.sishnaPos.x, params.sishnaPos.y + pivotHeight, params.sishnaPos.z);

    // Capture the scene's desired camera position (which already reflects player's manual orbit & zoom!)
    this.tmpDesiredPos.copy(camera.position);

    // Safety guard: if camera was far away (scene switch or teleport > 24m), snap cleanly once
    if (!this.initialized || this.currentPos.distanceTo(this.tmpDesiredPos) > 24.0) {
      this.reset(camera, this.tmpPivot);
      this.mode = 'CharacterFollow';
      return;
    }

    // Companion-aware subtle framing (Sishna ALWAYS remains primary target; max bias 0.42m)
    let biasX = 0;
    let biasZ = 0;
    let nearbyCount = 0;
    if (params.companionPositions && params.companionPositions.length > 0) {
      for (const cp of params.companionPositions) {
        const dx = cp.x - params.sishnaPos.x;
        const dz = cp.z - params.sishnaPos.z;
        const d = Math.hypot(dx, dz);
        if (d >= 1.1 && d <= 8.5) {
          biasX += dx;
          biasZ += dz;
          nearbyCount++;
        }
      }
    }
    if (nearbyCount > 0) {
      this.companionAwareActive = true;
      this.mode = 'CompanionAwareFollow';
      biasX = THREE.MathUtils.clamp((biasX / nearbyCount) * 0.16, -0.42, 0.42);
      biasZ = THREE.MathUtils.clamp((biasZ / nearbyCount) * 0.16, -0.42, 0.42);
    } else {
      this.companionAwareActive = false;
      this.mode = 'CharacterFollow';
    }

    this.tmpDesiredLook.set(
      this.tmpPivot.x + biasX,
      this.tmpPivot.y,
      this.tmpPivot.z + biasZ
    );

    const excludeSet = new Set<THREE.Object3D>();
    if (params.excludeObjects) {
      for (const obj of params.excludeObjects) excludeSet.add(obj);
    }

    const minSafeDist = 1.65;
    const rawVec = this.tmpDir.subVectors(this.tmpDesiredPos, this.tmpPivot);
    const rawDist = Math.max(minSafeDist, rawVec.length());
    this.desiredDist = rawDist + (this.companionAwareActive ? 0.45 : 0);

    // Multi-ray occlusion test between Sishna pivot and desired camera position
    this.collisionCheckAccum += clampedDt;
    if (this.collisionCheckAccum >= 0.033) {
      this.collisionCheckAccum = 0;
      this.cachedCollisionFraction = this.computeOcclusionFraction(
        camera,
        this.tmpPivot,
        this.tmpDesiredPos,
        params.collisionRoots,
        excludeSet,
        minSafeDist
      );
    }

    const targetDist = this.desiredDist * this.cachedCollisionFraction;
    this.collisionActive = this.cachedCollisionFraction < 0.96;
    const distLambda = targetDist < this.currentDist ? 18.0 : 5.0;
    this.currentDist = THREE.MathUtils.lerp(this.currentDist, targetDist, expDamp(distLambda, clampedDt));

    if (rawDist > 0.001) {
      this.tmpDir.subVectors(this.tmpDesiredPos, this.tmpPivot).normalize();
      this.tmpDesiredPos.copy(this.tmpPivot).addScaledVector(this.tmpDir, this.currentDist);
    }

    this.applyFloorClearance(this.tmpDesiredPos, params.sampleFloorY, Boolean(params.isUnderwater));

    this.currentPivot.lerp(this.tmpPivot, expDamp(12.0, clampedDt));
    this.currentPos.lerp(this.tmpDesiredPos, expDamp(10.5, clampedDt));
    this.currentLook.lerp(this.tmpDesiredLook, expDamp(12.0, clampedDt));

    camera.position.copy(this.currentPos);
    this.tmpMat.lookAt(this.currentPos, this.currentLook, this.worldUp);
    this.tmpQuat.setFromRotationMatrix(this.tmpMat);
    this.currentQuat.slerp(this.tmpQuat, expDamp(12.0, clampedDt));
    camera.quaternion.copy(this.currentQuat);
  }
}
