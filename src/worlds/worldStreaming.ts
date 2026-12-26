import * as THREE from 'three';

export interface StreamedRegionConfig {
  id: string;
  name: string;
  centerX: number;
  centerZ: number;
  /** Region stays visible when player is within loadRadius of center */
  loadRadius: number;
  /** Optional high-detail sub-group shown only within detailRadius */
  detailRadius?: number;
  group: THREE.Group;
  detailGroup?: THREE.Group;
  onUpdate?: (dt: number, elapsed: number) => void;
}

/**
 * Lightweight distance-based region streamer & LOD culler for expanded open worlds.
 * Toggles region visibility & ticks per-region animations only when within range,
 * never adding or removing lights so WebGL2 shaders never recompile mid-gameplay.
 */
export class OpenWorldRegionStreamer {
  private readonly regions: StreamedRegionConfig[] = [];
  private readonly discovered = new Set<string>();
  private activeCount = 0;

  register(region: StreamedRegionConfig): void {
    this.regions.push(region);
  }

  update(playerX: number, playerZ: number, dt: number, elapsed: number): string | null {
    let newlyDiscovered: string | null = null;
    let active = 0;

    for (let i = 0; i < this.regions.length; i++) {
      const r = this.regions[i];
      const dist = Math.hypot(playerX - r.centerX, playerZ - r.centerZ);
      const shouldShow = dist <= r.loadRadius;
      if (r.group.visible !== shouldShow) {
        r.group.visible = shouldShow;
      }
      if (shouldShow) {
        active++;
        if (r.detailGroup && r.detailRadius !== undefined) {
          const showDetail = dist <= r.detailRadius;
          if (r.detailGroup.visible !== showDetail) {
            r.detailGroup.visible = showDetail;
          }
        }
        if (r.onUpdate) {
          r.onUpdate(dt, elapsed);
        }
        if (dist <= Math.min(42, r.loadRadius * 0.35) && !this.discovered.has(r.id)) {
          this.discovered.add(r.id);
          newlyDiscovered = r.name;
        }
      }
    }

    this.activeCount = active;
    return newlyDiscovered;
  }

  getStats(): { total: number; active: number; discovered: number } {
    return {
      total: this.regions.length,
      active: this.activeCount,
      discovered: this.discovered.size,
    };
  }

  dispose(): void {
    this.regions.length = 0;
    this.discovered.clear();
  }
}
