import * as THREE from 'three';
import type { HarbourBoxCollider, HarbourCircleCollider } from './harbourTypes';

export interface NavWaypoint {
  x: number;
  z: number;
}

export interface HarbourNavGridOptions {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cellSize: number;
  agentRadius: number;
  sampleWalkableY: (x: number, z: number) => number | null;
  boxColliders: HarbourBoxCollider[];
  circleColliders: HarbourCircleCollider[];
}

/**
 * 2D Grid A* Pathfinder with Line-of-Sight string-pulling and dynamic door updates
 * for Avakin Life-style tap-to-move navigation across Island Arrival Harbour.
 */
export class HarbourNavGrid {
  private readonly minX: number;
  private readonly minZ: number;
  private readonly cellSize: number;
  private readonly cols: number;
  private readonly rows: number;
  private readonly agentRadius: number;
  private readonly sampleWalkableY: (x: number, z: number) => number | null;
  private readonly boxColliders: HarbourBoxCollider[];
  private readonly circleColliders: HarbourCircleCollider[];
  private readonly walkable: Uint8Array;

  // Scratch buffers for zero-GC A* searches
  private readonly gScore: Float32Array;
  private readonly fScore: Float32Array;
  private readonly cameFrom: Int32Array;
  private readonly closedStamp: Int32Array;
  private readonly openStamp: Int32Array;
  private searchStamp = 1;

  constructor(opts: HarbourNavGridOptions) {
    this.minX = opts.minX;
    this.minZ = opts.minZ;
    this.cellSize = opts.cellSize;
    this.agentRadius = opts.agentRadius;
    this.sampleWalkableY = opts.sampleWalkableY;
    this.boxColliders = opts.boxColliders;
    this.circleColliders = opts.circleColliders;
    this.cols = Math.ceil((opts.maxX - opts.minX) / opts.cellSize);
    this.rows = Math.ceil((opts.maxZ - opts.minZ) / opts.cellSize);

    const total = this.cols * this.rows;
    this.walkable = new Uint8Array(total);
    this.gScore = new Float32Array(total);
    this.fScore = new Float32Array(total);
    this.cameFrom = new Int32Array(total);
    this.closedStamp = new Int32Array(total);
    this.openStamp = new Int32Array(total);

    this.rebuildAll();
  }

  private worldToCell(x: number, z: number): [number, number] {
    const cx = Math.floor((x - this.minX) / this.cellSize);
    const cz = Math.floor((z - this.minZ) / this.cellSize);
    return [cx, cz];
  }

  private cellToWorld(cx: number, cz: number): NavWaypoint {
    return {
      x: this.minX + (cx + 0.5) * this.cellSize,
      z: this.minZ + (cz + 0.5) * this.cellSize,
    };
  }

  private inBounds(cx: number, cz: number): boolean {
    return cx >= 0 && cx < this.cols && cz >= 0 && cz < this.rows;
  }

  private idx(cx: number, cz: number): number {
    return cz * this.cols + cx;
  }

  private evaluateCellWalkable(cx: number, cz: number): boolean {
    const { x, z } = this.cellToWorld(cx, cz);
    if (this.sampleWalkableY(x, z) === null) return false;

    const r = this.agentRadius;
    for (let i = 0; i < this.boxColliders.length; i++) {
      const b = this.boxColliders[i];
      if (b.enabled === false) continue;
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
        return false;
      }
    }
    for (let i = 0; i < this.circleColliders.length; i++) {
      const c = this.circleColliders[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.radius + r;
      if (dx * dx + dz * dz < minD * minD) {
        return false;
      }
    }
    return true;
  }

  rebuildAll(): void {
    for (let cz = 0; cz < this.rows; cz++) {
      for (let cx = 0; cx < this.cols; cx++) {
        this.walkable[this.idx(cx, cz)] = this.evaluateCellWalkable(cx, cz) ? 1 : 0;
      }
    }
  }

  /** Re-evaluates only the grid cells overlapping a dynamic collider (e.g. door toggle). */
  rebuildRegion(minX: number, maxX: number, minZ: number, maxZ: number): void {
    const pad = this.agentRadius + this.cellSize;
    const [c0, r0] = this.worldToCell(minX - pad, minZ - pad);
    const [c1, r1] = this.worldToCell(maxX + pad, maxZ + pad);
    const startC = Math.max(0, c0);
    const endC = Math.min(this.cols - 1, c1);
    const startR = Math.max(0, r0);
    const endR = Math.min(this.rows - 1, r1);
    for (let cz = startR; cz <= endR; cz++) {
      for (let cx = startC; cx <= endC; cx++) {
        this.walkable[this.idx(cx, cz)] = this.evaluateCellWalkable(cx, cz) ? 1 : 0;
      }
    }
  }

  private findNearestWalkableCell(cx: number, cz: number, maxRadiusCells: number): [number, number] | null {
    if (this.inBounds(cx, cz) && this.walkable[this.idx(cx, cz)] === 1) {
      return [cx, cz];
    }
    let bestC = -1;
    let bestR = -1;
    let bestD2 = Infinity;
    for (let r = 1; r <= maxRadiusCells; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nc = cx + dx;
          const nr = cz + dz;
          if (!this.inBounds(nc, nr)) continue;
          if (this.walkable[this.idx(nc, nr)] !== 1) continue;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestC = nc;
            bestR = nr;
          }
        }
      }
      if (bestC >= 0) return [bestC, bestR];
    }
    return null;
  }

  private hasLineOfSight(x0: number, z0: number, x1: number, z1: number): boolean {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(dist / (this.cellSize * 0.45)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + (x1 - x0) * t;
      const sz = z0 + (z1 - z0) * t;
      const [cx, cz] = this.worldToCell(sx, sz);
      if (!this.inBounds(cx, cz) || this.walkable[this.idx(cx, cz)] === 0) {
        return false;
      }
    }
    return true;
  }

  /** Returns true if world position (x, z) falls on a walkable nav cell. */
  isWalkableWorld(x: number, z: number): boolean {
    const [cx, cz] = this.worldToCell(x, z);
    return this.inBounds(cx, cz) && this.walkable[this.idx(cx, cz)] === 1;
  }

  /**
   * Finds the nearest valid walkable world position within maxRadiusMeters
   * without teleporting the character across the island.
   */
  findNearestWalkableWorld(x: number, z: number, maxRadiusMeters = 4.5): NavWaypoint | null {
    const [cx, cz] = this.worldToCell(x, z);
    const maxCells = Math.max(1, Math.ceil(maxRadiusMeters / this.cellSize));
    const found = this.findNearestWalkableCell(cx, cz, maxCells);
    if (!found) return null;
    return this.cellToWorld(found[0], found[1]);
  }

  /**
   * Computes a collision-free smoothed path from (startX, startZ) to (goalX, goalZ).
   * Returns null if destination is unreachable or outside walkable zones.
   */
  findPath(
    startX: number,
    startZ: number,
    goalX: number,
    goalZ: number,
    snapRadiusMeters = 2.2
  ): NavWaypoint[] | null {
    const [scRaw, srRaw] = this.worldToCell(startX, startZ);
    const [gcRaw, grRaw] = this.worldToCell(goalX, goalZ);

    const startCell = this.findNearestWalkableCell(scRaw, srRaw, 6);
    const maxGoalSnap = Math.max(1, Math.round(snapRadiusMeters / this.cellSize));
    const goalCell = this.findNearestWalkableCell(gcRaw, grRaw, maxGoalSnap);
    if (!startCell || !goalCell) return null;

    const [sc, sr] = startCell;
    const [gc, gr] = goalCell;
    const exactGoal =
      gc === gcRaw && gr === grRaw && this.sampleWalkableY(goalX, goalZ) !== null
        ? { x: goalX, z: goalZ }
        : this.cellToWorld(gc, gr);

    // Fast path: direct clear line of sight
    if (this.hasLineOfSight(startX, startZ, exactGoal.x, exactGoal.z)) {
      return [exactGoal];
    }

    const startIdx = this.idx(sc, sr);
    const goalIdx = this.idx(gc, gr);
    if (startIdx === goalIdx) return [exactGoal];

    this.searchStamp++;
    if (this.searchStamp >= 0x7ffffff0) {
      this.closedStamp.fill(0);
      this.openStamp.fill(0);
      this.searchStamp = 1;
    }
    const stamp = this.searchStamp;

    // Binary min-heap storing cell indices sorted by fScore
    const heap: number[] = [startIdx];
    this.gScore[startIdx] = 0;
    this.fScore[startIdx] = Math.hypot(gc - sc, gr - sr) * 1.04;
    this.cameFrom[startIdx] = -1;
    this.openStamp[startIdx] = stamp;

    const heapPush = (node: number) => {
      heap.push(node);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.fScore[heap[p]] <= this.fScore[heap[i]]) break;
        const tmp = heap[p];
        heap[p] = heap[i];
        heap[i] = tmp;
        i = p;
      }
    };

    const heapPop = (): number => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        const n = heap.length;
        while (true) {
          let smallest = i;
          const l = (i << 1) + 1;
          const r = l + 1;
          if (l < n && this.fScore[heap[l]] < this.fScore[heap[smallest]]) smallest = l;
          if (r < n && this.fScore[heap[r]] < this.fScore[heap[smallest]]) smallest = r;
          if (smallest === i) break;
          const tmp = heap[i];
          heap[i] = heap[smallest];
          heap[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    const dirs: [number, number, number][] = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.4142],
      [-1, 1, 1.4142],
      [1, -1, 1.4142],
      [-1, -1, 1.4142],
    ];

    let found = false;
    let expansions = 0;
    const MAX_EXPANSIONS = 120000;

    while (heap.length > 0 && expansions < MAX_EXPANSIONS) {
      const current = heapPop();
      if (this.closedStamp[current] === stamp) continue;
      if (current === goalIdx) {
        found = true;
        break;
      }
      this.closedStamp[current] = stamp;
      expansions++;

      const cx = current % this.cols;
      const cz = (current - cx) / this.cols;
      const baseG = this.gScore[current];

      for (let d = 0; d < 8; d++) {
        const [dx, dz, cost] = dirs[d];
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this.inBounds(nx, nz)) continue;
        const nIdx = this.idx(nx, nz);
        if (this.walkable[nIdx] === 0 || this.closedStamp[nIdx] === stamp) continue;

        // Prevent diagonal corner-cutting through solid obstacles
        if (dx !== 0 && dz !== 0) {
          if (this.walkable[this.idx(cx + dx, cz)] === 0 || this.walkable[this.idx(cx, cz + dz)] === 0) {
            continue;
          }
        }

        const tentativeG = baseG + cost;
        if (this.openStamp[nIdx] !== stamp || tentativeG < this.gScore[nIdx]) {
          this.cameFrom[nIdx] = current;
          this.gScore[nIdx] = tentativeG;
          this.fScore[nIdx] = tentativeG + Math.hypot(gc - nx, gr - nz);
          this.openStamp[nIdx] = stamp;
          heapPush(nIdx);
        }
      }
    }

    if (!found) return null;

    // Reconstruct raw path from start to goal
    const raw: NavWaypoint[] = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
      const cx = cur % this.cols;
      const cz = (cur - cx) / this.cols;
      raw.push(this.cellToWorld(cx, cz));
      cur = this.cameFrom[cur];
    }
    raw.reverse();
    if (raw.length > 0) {
      raw[raw.length - 1] = exactGoal;
    } else {
      raw.push(exactGoal);
    }

    // String-pull smoothing using grid line-of-sight
    const smoothed: NavWaypoint[] = [];
    let anchorX = startX;
    let anchorZ = startZ;
    let i = 0;
    while (i < raw.length) {
      let furthest = i;
      for (let j = raw.length - 1; j > i; j--) {
        if (this.hasLineOfSight(anchorX, anchorZ, raw[j].x, raw[j].z)) {
          furthest = j;
          break;
        }
      }
      smoothed.push(raw[furthest]);
      anchorX = raw[furthest].x;
      anchorZ = raw[furthest].z;
      i = furthest + 1;
    }

    return smoothed;
  }
}

export interface DestinationMarkerHandle {
  group: THREE.Group;
  show(x: number, y: number, z: number, style: 'move' | 'interact' | 'blocked'): void;
  hide(): void;
  update(dt: number, elapsed: number): void;
  dispose(): void;
}

/**
 * Elegant Avakin Life-style animated ground destination ring + floating chevron marker.
 */
export function createDestinationMarker(): DestinationMarkerHandle {
  const group = new THREE.Group();
  group.name = 'HarbourDestinationMarker';
  group.visible = false;

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x3ef5e6,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x3ef5e6,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0.92,
  });

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 32), outerMat);
  outerRing.rotation.x = -Math.PI / 2;
  group.add(outerRing);

  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.20, 28), innerMat);
  innerRing.rotation.x = -Math.PI / 2;
  group.add(innerRing);

  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.65, 20, 1, true), beamMat);
  beam.position.y = 0.33;
  group.add(beam);

  const chevron = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), chevronMat);
  chevron.scale.set(0.85, 1.45, 0.85);
  chevron.position.y = 0.68;
  group.add(chevron);

  let mode: 'move' | 'interact' | 'blocked' = 'move';
  let blockedTimer = 0;

  return {
    group,
    show(x: number, y: number, z: number, style: 'move' | 'interact' | 'blocked') {
      mode = style;
      group.position.set(x, y + 0.035, z);
      group.visible = true;
      blockedTimer = style === 'blocked' ? 0.65 : 0;

      if (style === 'interact') {
        outerMat.color.setHex(0xffd666);
        beamMat.color.setHex(0xffc940);
        chevronMat.color.setHex(0xfff1a8);
        chevron.visible = true;
        beam.visible = true;
      } else if (style === 'blocked') {
        outerMat.color.setHex(0xff5a68);
        beamMat.color.setHex(0xff5a68);
        chevron.visible = false;
        beam.visible = false;
      } else {
        outerMat.color.setHex(0x3ef5e6);
        beamMat.color.setHex(0x3ef5e6);
        chevronMat.color.setHex(0xb8fff8);
        chevron.visible = true;
        beam.visible = true;
      }
    },
    hide() {
      group.visible = false;
      blockedTimer = 0;
    },
    update(dt: number, elapsed: number) {
      if (!group.visible) return;
      if (mode === 'blocked') {
        blockedTimer -= dt;
        const t = Math.max(0, blockedTimer / 0.65);
        outerRing.scale.setScalar(1.0 + (1 - t) * 0.45);
        outerMat.opacity = t * 0.85;
        innerMat.opacity = t * 0.55;
        if (blockedTimer <= 0) {
          group.visible = false;
        }
        return;
      }
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      outerRing.scale.setScalar(0.92 + pulse * 0.22);
      innerRing.scale.setScalar(1.05 - pulse * 0.16);
      outerMat.opacity = 0.55 + pulse * 0.35;
      innerMat.opacity = 0.48 + (1 - pulse) * 0.35;
      beamMat.opacity = 0.14 + pulse * 0.12;
      chevron.position.y = 0.64 + Math.sin(elapsed * 4.5) * 0.10;
      chevron.rotation.y = elapsed * 2.4;
    },
    dispose() {
      outerRing.geometry.dispose();
      innerRing.geometry.dispose();
      beam.geometry.dispose();
      chevron.geometry.dispose();
      outerMat.dispose();
      innerMat.dispose();
      beamMat.dispose();
      chevronMat.dispose();
    },
  };
}
