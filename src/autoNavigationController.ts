import * as THREE from 'three';
import {
  computeSafeRoute,
  getWorldMapDefinition,
  validateAndResolveMapTarget,
  type ComputedRouteResult,
  type NavTravelMode,
  type RouteWaypoint,
  type WorldMapDefinition,
} from './worldMapCatalog';
import type { GalaxyDestinationId } from './worlds/galaxy_zone/galaxyTypes';

export type AutoModeStatus = 'idle' | 'available' | 'active' | 'paused' | 'blocked' | 'arrived';

export interface ActiveVisitPointer {
  worldKey: string;
  targetX: number;
  targetZ: number;
  targetName: string;
  waypoints: RouteWaypoint[];
  waypointIndex: number;
  totalDistanceM: number;
  remainingDistanceM: number;
  /** Bearing angle (radians) from player to next safe waypoint */
  nextWaypointBearingRad: number;
  /** Relative arrow angle (radians) compared to Sishna's current facing direction */
  relativeArrowAngleRad: number;
  turnHint: string;
  recommendedStationId?: string;
  interplanetaryTargetDestId?: GalaxyDestinationId;
  interplanetaryStage?: 'to_spaceport' | 'traveling_planet' | 'local_nav';
}

export interface AutoNavTickContext {
  dt: number;
  worldKey: string;
  activeGalaxyDestId: GalaxyDestinationId | null;
  playerPos: THREE.Vector3;
  playerRotY: number;
  isDrivingVehicle: boolean;
  activeVehicle: {
    id: string;
    name: string;
    kind: string;
    domain: 'land' | 'water' | 'snow' | 'underwater' | 'space';
    x: number;
    y: number;
    z: number;
    yaw: number;
    speed: number;
    transitAtPlatform?: boolean;
  } | null;
  hasManualInput: boolean;
  vehicleColliders: Array<{ id: string; x: number; z: number; radius: number }>;
  onWalkToPoint: (x: number, z: number) => boolean;
  onSetVehicleAutoPilot: (cmd: { throttle: number; steer: number; verticalInput?: number } | null) => void;
  onSelectSkyTrainStation: (stationId: string) => void;
  onTriggerGalaxyPlanetTravel?: (destId: GalaxyDestinationId) => boolean;
  onFeedback: (msg: string) => void;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Intelligent Auto-Walk & Vehicle Auto-Travel controller shared across all explorable worlds.
 * Uses real world routes, collision-aware steering, anti-stuck recovery, Sky Train routing,
 * Galaxy Zone interplanetary transitions, and immediate manual-control override.
 */
export class AutoNavigationController {
  private pointer: ActiveVisitPointer | null = null;
  private status: AutoModeStatus = 'idle';
  private walkCommandCooldown = 0;
  private stuckTimer = 0;
  private stuckCheckX = 0;
  private stuckCheckZ = 0;
  private stuckAttempts = 0;
  private lastRouteWorldKey: string | null = null;
  private manualKeysHeld = new Set<string>();
  private keyListenerBound = false;

  constructor() {
    this.bindManualOverrideKeys();
  }

  private bindManualOverrideKeys(): void {
    if (this.keyListenerBound || typeof window === 'undefined') return;
    this.keyListenerBound = true;
    const navKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (navKeys.has(k)) this.manualKeysHeld.add(k);
    });
    window.addEventListener('keyup', (e) => {
      this.manualKeysHeld.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.manualKeysHeld.clear();
    });
  }

  getPointer(): ActiveVisitPointer | null {
    return this.pointer;
  }

  getStatus(): AutoModeStatus {
    return this.status;
  }

  clearDestination(notify?: (msg: string) => void): void {
    this.pointer = null;
    this.status = 'idle';
    this.stuckTimer = 0;
    this.stuckAttempts = 0;
    notify?.('🧭 Navigation cancelled.');
  }

  onWorldChanged(newWorldKey: string | null, activeGalaxyDestId?: GalaxyDestinationId | null): void {
    // If transitioning planets inside Galaxy Zone for an active interplanetary route, keep & continue local nav!
    if (
      newWorldKey === 'galaxy_zone' &&
      this.pointer?.worldKey === 'galaxy_zone' &&
      this.pointer.interplanetaryTargetDestId &&
      activeGalaxyDestId === this.pointer.interplanetaryTargetDestId
    ) {
      const def = getWorldMapDefinition('galaxy_zone', activeGalaxyDestId);
      const firstLandmark = def.landmarks[0];
      if (firstLandmark) {
        this.pointer.targetX = firstLandmark.x;
        this.pointer.targetZ = firstLandmark.z;
        this.pointer.targetName = firstLandmark.name;
        this.pointer.waypoints = [{ x: firstLandmark.x, z: firstLandmark.z, label: firstLandmark.name }];
        this.pointer.waypointIndex = 0;
        this.pointer.interplanetaryStage = 'local_nav';
        return;
      }
    }
    if (newWorldKey !== this.lastRouteWorldKey) {
      this.lastRouteWorldKey = newWorldKey;
      this.pointer = null;
      this.status = 'idle';
      this.stuckTimer = 0;
      this.stuckAttempts = 0;
    }
  }

  getTravelMode(isDriving: boolean, vehicle: AutoNavTickContext['activeVehicle']): NavTravelMode {
    if (!isDriving || !vehicle) return 'foot';
    if (vehicle.kind === 'maglev_train') return 'sky_train';
    if (vehicle.kind === 'ski_lift') return 'ski_lift';
    return vehicle.domain;
  }

  tagDestination(
    worldKey: string,
    rawX: number,
    rawZ: number,
    playerX: number,
    playerZ: number,
    travelMode: NavTravelMode,
    activeGalaxyDestId?: GalaxyDestinationId | null,
    explicitName?: string
  ): { ok: boolean; route?: ComputedRouteResult; reason?: string } {
    const def: WorldMapDefinition = getWorldMapDefinition(worldKey, activeGalaxyDestId);
    const resolved = validateAndResolveMapTarget(def, rawX, rawZ);
    if (!resolved.ok) {
      return { ok: false, reason: resolved.reason ?? 'Destination is not accessible.' };
    }
    const finalName = explicitName ?? resolved.name;
    const route = computeSafeRoute(def, playerX, playerZ, resolved.x, resolved.z, finalName, travelMode);
    if (!route.valid) {
      return { ok: false, reason: route.reason ?? 'No safe route available.' };
    }

    this.lastRouteWorldKey = worldKey;
    this.pointer = {
      worldKey,
      targetX: route.targetX,
      targetZ: route.targetZ,
      targetName: route.targetName,
      waypoints: route.waypoints,
      waypointIndex: 0,
      totalDistanceM: route.totalDistanceM,
      remainingDistanceM: route.totalDistanceM,
      nextWaypointBearingRad: Math.atan2(route.waypoints[0].x - playerX, route.waypoints[0].z - playerZ),
      relativeArrowAngleRad: 0,
      turnHint: 'Head Forward',
      recommendedStationId: route.recommendedStationId,
    };
    this.status = 'available';
    this.stuckTimer = 0;
    this.stuckAttempts = 0;
    return { ok: true, route };
  }

  /**
   * Tags an interplanetary destination on Galaxy Zone Level 1 Overview Map.
   * Routes Sishna to the local Spaceport / Spacecraft Boarding Pad first, then triggers interplanetary flight.
   */
  tagGalaxyInterplanetaryDestination(
    currentDestId: GalaxyDestinationId | null,
    targetDestId: GalaxyDestinationId,
    targetPlanetName: string,
    playerX: number,
    playerZ: number
  ): { ok: boolean; message: string } {
    const def = getWorldMapDefinition('galaxy_zone', currentDestId);
    const pad = def.landmarks.find((l) => l.category === 'pad') ?? def.landmarks[0];
    const px = pad?.x ?? 0;
    const pz = pad?.z ?? -18;
    const route = computeSafeRoute(def, playerX, playerZ, px, pz, `Spaceport → ${targetPlanetName}`, 'foot');

    this.lastRouteWorldKey = 'galaxy_zone';
    this.pointer = {
      worldKey: 'galaxy_zone',
      targetX: px,
      targetZ: pz,
      targetName: `🚀 ${targetPlanetName}`,
      waypoints: route.waypoints,
      waypointIndex: 0,
      totalDistanceM: route.totalDistanceM,
      remainingDistanceM: route.totalDistanceM,
      nextWaypointBearingRad: Math.atan2(px - playerX, pz - playerZ),
      relativeArrowAngleRad: 0,
      turnHint: 'Head to Spaceport Pad',
      interplanetaryTargetDestId: targetDestId,
      interplanetaryStage: 'to_spaceport',
    };
    this.status = 'available';
    this.stuckTimer = 0;
    this.stuckAttempts = 0;
    return {
      ok: true,
      message: `🚀 Interplanetary Visit Pointer set for ${targetPlanetName}! Activate AUTO MODE to head to the spaceport & board spacecraft.`,
    };
  }

  toggleAutoMode(onFeedback: (msg: string) => void): AutoModeStatus {
    if (!this.pointer) {
      this.status = 'idle';
      return this.status;
    }
    if (this.status === 'active') {
      this.status = 'paused';
      onFeedback('⏸️ Auto Mode paused — you have full manual control.');
    } else {
      this.status = 'active';
      this.stuckTimer = 0;
      this.stuckAttempts = 0;
      this.walkCommandCooldown = 0;
      onFeedback(`🧭 Auto Mode activated — heading to ${this.pointer.targetName}.`);
    }
    return this.status;
  }

  pauseAutoMode(reason?: string, onFeedback?: (msg: string) => void): void {
    if (this.status === 'active') {
      this.status = 'paused';
      if (reason && onFeedback) onFeedback(reason);
    }
  }

  update(ctx: AutoNavTickContext): void {
    if (!this.pointer || this.pointer.worldKey !== ctx.worldKey) {
      ctx.onSetVehicleAutoPilot(null);
      return;
    }

    const posX = ctx.isDrivingVehicle && ctx.activeVehicle ? ctx.activeVehicle.x : ctx.playerPos.x;
    const posZ = ctx.isDrivingVehicle && ctx.activeVehicle ? ctx.activeVehicle.z : ctx.playerPos.z;
    const headingYaw = ctx.isDrivingVehicle && ctx.activeVehicle ? ctx.activeVehicle.yaw : ctx.playerRotY;

    // Immediate manual control override: never trap the player in Auto Mode!
    const manualPressed = ctx.hasManualInput || this.manualKeysHeld.size > 0;
    if (manualPressed && this.status === 'active') {
      this.status = 'paused';
      ctx.onSetVehicleAutoPilot(null);
      ctx.onFeedback('🕹️ Manual control detected — Auto Mode paused.');
    }

    // Advance waypoints as Sishna / vehicle reaches each intermediate node
    const arrivalThresh = ctx.isDrivingVehicle ? 5.2 : 2.6;
    while (this.pointer.waypointIndex < this.pointer.waypoints.length - 1) {
      const wp = this.pointer.waypoints[this.pointer.waypointIndex];
      if (Math.hypot(wp.x - posX, wp.z - posZ) <= arrivalThresh + 1.5) {
        this.pointer.waypointIndex++;
      } else {
        break;
      }
    }

    const activeWp = this.pointer.waypoints[this.pointer.waypointIndex] ?? {
      x: this.pointer.targetX,
      z: this.pointer.targetZ,
    };

    // Compute remaining route distance
    let rem = Math.hypot(activeWp.x - posX, activeWp.z - posZ);
    for (let i = this.pointer.waypointIndex; i < this.pointer.waypoints.length - 1; i++) {
      const a = this.pointer.waypoints[i];
      const b = this.pointer.waypoints[i + 1];
      rem += Math.hypot(b.x - a.x, b.z - a.z);
    }
    this.pointer.remainingDistanceM = Math.max(0, Math.round(rem));

    // Update smooth navigation arrow bearing relative to player's facing direction
    const desiredBearing = Math.atan2(activeWp.x - posX, activeWp.z - posZ);
    this.pointer.nextWaypointBearingRad = desiredBearing;
    const relAngle = normalizeAngle(desiredBearing - headingYaw);
    this.pointer.relativeArrowAngleRad = relAngle;

    if (this.pointer.interplanetaryTargetDestId && this.pointer.interplanetaryStage === 'to_spaceport') {
      this.pointer.turnHint = 'To Spaceport Pad';
    } else if (Math.abs(relAngle) < 0.28) {
      this.pointer.turnHint = 'Straight Ahead';
    } else if (relAngle > 0.28 && relAngle < 1.35) {
      this.pointer.turnHint = 'Turn Left';
    } else if (relAngle < -0.28 && relAngle > -1.35) {
      this.pointer.turnHint = 'Turn Right';
    } else {
      this.pointer.turnHint = 'Turn Around';
    }

    // Check arrival at final destination
    const finalDist = Math.hypot(this.pointer.targetX - posX, this.pointer.targetZ - posZ);
    if (finalDist <= arrivalThresh) {
      // Interplanetary stage transition: board spacecraft to travel to destination planet!
      if (
        this.pointer.interplanetaryTargetDestId &&
        this.pointer.interplanetaryStage === 'to_spaceport' &&
        ctx.onTriggerGalaxyPlanetTravel
      ) {
        this.pointer.interplanetaryStage = 'traveling_planet';
        ctx.onSetVehicleAutoPilot(null);
        const launched = ctx.onTriggerGalaxyPlanetTravel(this.pointer.interplanetaryTargetDestId);
        if (launched) {
          ctx.onFeedback(`🚀 Boarding spacecraft for ${this.pointer.targetName}!`);
          return;
        }
      }

      const arrivedName = this.pointer.targetName;
      ctx.onSetVehicleAutoPilot(null);
      this.pointer = null;
      this.status = 'arrived';
      ctx.onFeedback(
        ctx.isDrivingVehicle
          ? `🅿️ Arrived & parked safely at ${arrivedName}! You and your companions may exit.`
          : `✨ Arrived at ${arrivedName}!`
      );
      return;
    }

    if (this.status !== 'active') {
      ctx.onSetVehicleAutoPilot(null);
      return;
    }

    // Anti-stuck detection & recovery
    this.stuckTimer += ctx.dt;
    if (this.stuckTimer >= 2.0) {
      const moved = Math.hypot(posX - this.stuckCheckX, posZ - this.stuckCheckZ);
      this.stuckCheckX = posX;
      this.stuckCheckZ = posZ;
      this.stuckTimer = 0;

      if (moved < 0.45 && !(ctx.activeVehicle?.kind === 'maglev_train' && ctx.activeVehicle.transitAtPlatform)) {
        this.stuckAttempts++;
        if (this.stuckAttempts >= 3) {
          this.status = 'blocked';
          ctx.onSetVehicleAutoPilot(null);
          ctx.onFeedback('⚠️ Route blocked — Auto Mode paused. Try steering around or picking a nearby point.');
          return;
        }
        // Recalculate route with a lateral recovery offset waypoint
        const def = getWorldMapDefinition(ctx.worldKey, ctx.activeGalaxyDestId);
        const mode = this.getTravelMode(ctx.isDrivingVehicle, ctx.activeVehicle);
        const perpAng = desiredBearing + (this.stuckAttempts % 2 === 1 ? Math.PI * 0.45 : -Math.PI * 0.45);
        const recoverWp: RouteWaypoint = {
          x: posX + Math.sin(perpAng) * 5.5,
          z: posZ + Math.cos(perpAng) * 5.5,
        };
        const recalc = computeSafeRoute(
          def,
          recoverWp.x,
          recoverWp.z,
          this.pointer.targetX,
          this.pointer.targetZ,
          this.pointer.targetName,
          mode
        );
        if (recalc.valid) {
          this.pointer.waypoints = [recoverWp, ...recalc.waypoints];
          this.pointer.waypointIndex = 0;
          ctx.onFeedback('🔄 Obstacle detected — recalculating safe route…');
        }
      } else {
        this.stuckAttempts = 0;
      }
    }

    // ACTIVE NAVIGATION EXECUTION
    if (ctx.isDrivingVehicle && ctx.activeVehicle) {
      const veh = ctx.activeVehicle;
      // Autonomous Sky Train: select target station directly
      if (veh.kind === 'maglev_train' && this.pointer.recommendedStationId) {
        ctx.onSelectSkyTrainStation(this.pointer.recommendedStationId);
        return;
      }

      // Compute collision-aware steering toward next waypoint
      let steerYawTarget = desiredBearing;

      // Dynamic obstacle avoidance around parked vehicles
      for (const col of ctx.vehicleColliders) {
        if (col.id === veh.id) continue;
        const ox = col.x - posX;
        const oz = col.z - posZ;
        const dist = Math.hypot(ox, oz);
        const safeDist = col.radius + 4.8;
        if (dist < safeDist && dist > 0.2) {
          const obsBearing = Math.atan2(ox, oz);
          const diffObs = normalizeAngle(obsBearing - steerYawTarget);
          if (Math.abs(diffObs) < 0.78) {
            steerYawTarget += diffObs >= 0 ? -0.65 : 0.65;
          }
        }
      }

      const yawErr = normalizeAngle(steerYawTarget - veh.yaw);
      const steerCmd = THREE.MathUtils.clamp(yawErr * 1.45, -1, 1);
      const sharpTurnSlow = Math.abs(yawErr) > 0.9 ? 0.38 : Math.abs(yawErr) > 0.45 ? 0.68 : 1.0;
      const approachSlow = rem < 14 ? THREE.MathUtils.clamp(rem / 14, 0.28, 1.0) : 1.0;
      const throttleCmd = Math.max(0.25, sharpTurnSlow * approachSlow);

      let verticalCmd = 0;
      if (veh.domain === 'space' || veh.kind === 'flying_taxi') {
        const desiredAlt = rem > 18 ? 9.0 : 1.0;
        if (veh.y < desiredAlt - 1.2) verticalCmd = 0.7;
        else if (veh.y > desiredAlt + 1.5) verticalCmd = -0.7;
      } else if (veh.domain === 'underwater') {
        const desiredDepth = -4.5;
        if (veh.y < desiredDepth - 1.5) verticalCmd = 0.6;
        else if (veh.y > desiredDepth + 1.5) verticalCmd = -0.6;
      }

      ctx.onSetVehicleAutoPilot({
        throttle: throttleCmd,
        steer: steerCmd,
        verticalInput: verticalCmd,
      });
    } else {
      // ON-FOOT AUTO-WALK: feed next safe waypoint into the active world's real walkToPoint()
      ctx.onSetVehicleAutoPilot(null);
      this.walkCommandCooldown -= ctx.dt;
      if (this.walkCommandCooldown <= 0) {
        this.walkCommandCooldown = 0.45;
        ctx.onWalkToPoint(activeWp.x, activeWp.z);
      }
    }
  }

  getDebugState(): Record<string, unknown> {
    return {
      status: this.status,
      pointer: this.pointer
        ? {
            worldKey: this.pointer.worldKey,
            targetName: this.pointer.targetName,
            targetX: this.pointer.targetX,
            targetZ: this.pointer.targetZ,
            remainingDistanceM: this.pointer.remainingDistanceM,
            waypointCount: this.pointer.waypoints.length,
            waypointIndex: this.pointer.waypointIndex,
            turnHint: this.pointer.turnHint,
            interplanetaryTargetDestId: this.pointer.interplanetaryTargetDestId ?? null,
          }
        : null,
    };
  }
}
