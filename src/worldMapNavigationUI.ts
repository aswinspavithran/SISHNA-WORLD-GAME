import {
  getGalaxyOverviewNodes,
  getWorldMapDefinition,
  type NavTravelMode,
  type WorldMapDefinition,
} from './worldMapCatalog';
import type { ActiveVisitPointer, AutoModeStatus } from './autoNavigationController';
import type { GalaxyDestinationId } from './worlds/galaxy_zone/galaxyTypes';
import { clearHudSlot, getHudSlot, setHudLayoutContext } from './hudLayoutManager';

export interface MinimapHudSnapshot {
  visible: boolean;
  worldKey: string | null;
  activeGalaxyDestId: GalaxyDestinationId | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  travelMode: NavTravelMode;
  companions: Array<{ id: 'aswin' | 'sahishna'; x: number; z: number }>;
  vehicles: Array<{ id: string; name: string; domain: string; x: number; z: number }>;
  skyTrainPos: { x: number; z: number; yaw: number } | null;
  pointer: ActiveVisitPointer | null;
  autoStatus: AutoModeStatus;
}

export interface WorldMapNavigationCallbacks {
  onTagPoint(worldX: number, worldZ: number, explicitName?: string): { ok: boolean; reason?: string };
  onTagGalaxyPlanet(destId: GalaxyDestinationId, planetName: string): { ok: boolean; message: string };
  onClearPointer(): void;
  onToggleAutoMode(): void;
  onFeedback(msg: string): void;
}

const TUTORIAL_STORAGE_KEY = 'sishna_world_nav_tutorial_seen_v1';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTravelModeDisplay(mode: NavTravelMode): { icon: string; label: string } {
  switch (mode) {
    case 'land':
      return { icon: '🚘', label: 'Auto-Drive' };
    case 'water':
      return { icon: '🚤', label: 'Auto-Boat' };
    case 'snow':
      return { icon: '🛷', label: 'Auto-Snow' };
    case 'underwater':
      return { icon: '🤿', label: 'Auto-Sub' };
    case 'space':
      return { icon: '🚀', label: 'Auto-Flight' };
    case 'sky_train':
      return { icon: '🚆', label: 'Sky Train' };
    case 'ski_lift':
      return { icon: '🚡', label: 'Ski Lift' };
    default:
      return { icon: '🚶', label: 'Auto-Walk' };
  }
}

/**
 * Renders and manages:
 *  - Upper-Right Small Square Minimap (cached static base canvas + fast dynamic overlay)
 *  - Full-Screen Interactive World Map (zoom, pan, reset, search, Visit Pointer, Galaxy 2-level switcher)
 *  - Smooth HUD Navigation Arrow (pointing along safe route waypoints)
 *  - Right-Side AUTO MODE button (visible only when a destination is tagged)
 *  - Dismissible first-time tutorial tip
 */
export class WorldMapNavigationUI {
  private hudRoot: HTMLDivElement | null = null;
  private fullMapRoot: HTMLDivElement | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private staticBaseCache = new Map<string, HTMLCanvasElement>();

  private fullMapOpen = false;
  private galaxyMapLevel: 1 | 2 = 2;
  private mapZoom = 1.0;
  private mapPanX = 0;
  private mapPanY = 0;
  private mapSearchQuery = '';
  private draggingMap = false;
  private dragMoved = false;
  private lastDragX = 0;
  private lastDragY = 0;

  private lastSnapshot: MinimapHudSnapshot | null = null;
  private callbacks: WorldMapNavigationCallbacks;
  private lastHudDomHash = '';
  private minimapRedrawAccum = 0;
  private tutorialDismissed = false;
  private fullMapCanvas: HTMLCanvasElement | null = null;

  constructor(callbacks: WorldMapNavigationCallbacks) {
    this.callbacks = callbacks;
    try {
      this.tutorialDismissed = window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === '1';
    } catch {
      this.tutorialDismissed = false;
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.fullMapOpen) {
          this.closeFullMap();
        }
      });
    }
  }

  private ensureHudRoot(): HTMLDivElement {
    if (this.hudRoot && document.body.contains(this.hudRoot)) return this.hudRoot;
    const el = document.createElement('div');
    el.id = 'world-map-nav-hud-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:55;';
    document.body.appendChild(el);
    this.hudRoot = el;
    return el;
  }

  private ensureFullMapRoot(): HTMLDivElement {
    if (this.fullMapRoot && document.body.contains(this.fullMapRoot)) return this.fullMapRoot;
    const el = document.createElement('div');
    el.id = 'world-map-fullscreen-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:82;';
    document.body.appendChild(el);
    this.fullMapRoot = el;
    return el;
  }

  isFullMapOpen(): boolean {
    return this.fullMapOpen;
  }

  openFullMap(): void {
    if (!this.lastSnapshot?.worldKey) return;
    this.fullMapOpen = true;
    this.mapZoom = 1.0;
    this.mapPanX = 0;
    this.mapPanY = 0;
    this.mapSearchQuery = '';
    this.galaxyMapLevel = this.lastSnapshot.worldKey === 'galaxy_zone' ? 2 : 2;
    this.renderFullMapModal();
  }

  closeFullMap(): void {
    this.fullMapOpen = false;
    this.fullMapCanvas = null;
    if (this.fullMapRoot) this.fullMapRoot.innerHTML = '';
  }

  setGalaxyMapLevel(level: 1 | 2): void {
    this.galaxyMapLevel = level;
    this.mapZoom = 1.0;
    this.mapPanX = 0;
    this.mapPanY = 0;
    if (this.fullMapOpen) this.renderFullMapModal();
  }

  /**
   * Builds (and caches) an offscreen 512x512 static terrain/road/rail/landmark map canvas
   * per world so the minimap never rebuilds world geometry every frame.
   */
  private getOrBakeStaticBase(def: WorldMapDefinition): HTMLCanvasElement {
    const key = def.isGalaxyZone ? `${def.worldKey}:${def.activeGalaxyDestId ?? 'u'}` : def.worldKey;
    const existing = this.staticBaseCache.get(key);
    if (existing) return existing;

    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return c;

    const { minX, maxX, minZ, maxZ } = def.bounds;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const toX = (wx: number) => ((wx - minX) / spanX) * size;
    const toY = (wz: number) => ((wz - minZ) / spanZ) * size;

    // 1. Background & soft terrain radial contour
    ctx.fillStyle = def.theme.bg;
    ctx.fillRect(0, 0, size, size);

    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.48);
    grad.addColorStop(0, def.theme.terrain);
    grad.addColorStop(1, def.theme.bg);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let g = 64; g < size; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(size, g);
      ctx.stroke();
    }

    // 2. Polylines (water, roads, paths, rail tracks, cableways)
    for (const pl of def.polylines) {
      if (pl.points.length < 2) continue;
      ctx.save();
      ctx.beginPath();
      pl.points.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = toY(pt.z);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (pl.closed) ctx.closePath();

      if (pl.kind === 'water') {
        ctx.strokeStyle = def.theme.water;
        ctx.lineWidth = Math.max(4, pl.width * 1.4);
        ctx.setLineDash([8, 6]);
      } else if (pl.kind === 'rail') {
        ctx.strokeStyle = def.theme.rail;
        ctx.lineWidth = 5;
        ctx.shadowColor = def.theme.rail;
        ctx.shadowBlur = 8;
      } else if (pl.kind === 'cable') {
        ctx.strokeStyle = '#ffe49c';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
      } else if (pl.kind === 'spaceway') {
        ctx.strokeStyle = def.theme.road;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([10, 5]);
      } else if (pl.kind === 'road') {
        ctx.strokeStyle = def.theme.road;
        ctx.lineWidth = Math.max(4.5, pl.width * 1.25);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      } else {
        ctx.strokeStyle = def.theme.path;
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Solid building footprints / obstacles
    for (const obs of def.obstacles) {
      const rx = (obs.radius / spanX) * size;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toX(obs.x), toY(obs.z), Math.max(4, rx), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Named landmark nodes
    for (const lm of def.landmarks) {
      const lx = toX(lm.x);
      const ly = toY(lm.z);
      ctx.fillStyle =
        lm.category === 'station'
          ? '#ff6ae8'
          : lm.category === 'dock'
            ? '#46e6ff'
            : lm.category === 'pad'
              ? '#b983ff'
              : def.theme.accent;
      ctx.beginPath();
      ctx.arc(lx, ly, lm.category === 'station' ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090c1e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    this.staticBaseCache.set(key, c);
    return c;
  }

  update(dt: number, snap: MinimapHudSnapshot): void {
    this.lastSnapshot = snap;
    const root = this.ensureHudRoot();

    if (!snap.visible || !snap.worldKey) {
      if (this.lastHudDomHash !== 'hidden') {
        root.innerHTML = '';
        clearHudSlot('hud-slot-auto-mode');
        this.minimapCanvas = null;
        this.lastHudDomHash = 'hidden';
      }
      if (this.fullMapOpen) this.closeFullMap();
      return;
    }

    const def = getWorldMapDefinition(snap.worldKey, snap.activeGalaxyDestId);
    const hasPointer = Boolean(snap.pointer);
    const modeInfo = getTravelModeDisplay(snap.travelMode);
    const arrowDeg = snap.pointer ? Math.round((snap.pointer.relativeArrowAngleRad * 180) / Math.PI) : 0;

    const hash = [
      snap.worldKey,
      snap.activeGalaxyDestId ?? '',
      hasPointer ? snap.pointer!.targetName : '',
      hasPointer ? snap.pointer!.remainingDistanceM : '',
      hasPointer ? snap.pointer!.turnHint : '',
      snap.autoStatus,
      snap.travelMode,
      this.tutorialDismissed ? '1' : '0',
      this.fullMapOpen ? '1' : '0',
    ].join('|');

    if (hash !== this.lastHudDomHash) {
      this.lastHudDomHash = hash;
      this.renderHudOverlay(root, def, snap, modeInfo, arrowDeg);
    } else if (hasPointer) {
      // Smoothly rotate the navigation arrow every frame without rebuilding DOM!
      const arrowSvg = root.querySelector<HTMLElement>('#nav-arrow-rotator');
      if (arrowSvg) {
        arrowSvg.style.transform = `rotate(${-arrowDeg}deg)`;
      }
    }

    // Throttle minimap dynamic canvas redraws to ~20 Hz for silky performance
    this.minimapRedrawAccum += dt;
    if (this.minimapRedrawAccum >= 0.05) {
      this.minimapRedrawAccum = 0;
      this.drawMinimapCanvas(def, snap);
      if (this.fullMapOpen) {
        this.drawFullMapCanvas(def, snap);
      }
    }
  }

  private renderHudOverlay(
    root: HTMLDivElement,
    def: WorldMapDefinition,
    snap: MinimapHudSnapshot,
    modeInfo: { icon: string; label: string },
    arrowDeg: number
  ): void {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 900;
    const mapPx = isNarrow ? 96 : 128;

    const autoStateText =
      snap.autoStatus === 'active'
        ? '● Active'
        : snap.autoStatus === 'paused'
          ? 'Paused'
          : snap.autoStatus === 'blocked'
            ? 'Blocked'
            : modeInfo.label;

    const autoStateClass =
      snap.autoStatus === 'active'
        ? 'hud-rail-btn--active'
        : snap.autoStatus === 'blocked'
          ? 'hud-rail-btn--warn'
          : 'hud-rail-btn--accent';

    const navArrowHtml = snap.pointer
      ? `
        <div
          id="hud-nav-arrow-card"
          class="hud-top-center-banner interactive"
          style="border-color:${def.theme.border};"
        >
          <div style="width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid ${def.theme.accent}66;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <div id="nav-arrow-rotator" style="width:20px;height:20px;display:flex;align-items:center;justify-content:center;transition:transform 0.08s linear;transform:rotate(${-arrowDeg}deg);">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M12 2 L20 20 L12 16 L4 20 Z" fill="${def.theme.accent}" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>
              </svg>
            </div>
          </div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:9.5px;font-weight:900;letter-spacing:0.08em;color:${def.theme.accent};text-transform:uppercase;">
              ${escapeHtml(snap.pointer.turnHint)} · ${snap.pointer.remainingDistanceM}m
            </div>
            <div style="font-size:12px;font-weight:800;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              📍 ${escapeHtml(snap.pointer.targetName)}
            </div>
          </div>
          <button
            type="button"
            id="btn-nav-cancel"
            class="interactive"
            title="Cancel Navigation"
            aria-label="Cancel Navigation"
            style="width:26px;height:26px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#eef4ff;font-size:11px;font-weight:800;cursor:pointer;flex-shrink:0;"
          >✕</button>
        </div>
      `
      : '';

    // Mount AUTO MODE into shared right HUD rail (Slot 1) ONLY when a valid destination is tagged
    const autoSlot = getHudSlot('hud-slot-auto-mode');
    if (snap.pointer) {
      autoSlot.innerHTML = `
        <button
          type="button"
          id="btn-hud-auto-mode"
          class="hud-rail-btn hud-rail-btn--right ${autoStateClass} interactive"
          aria-label="Toggle Auto Mode Navigation"
          title="Auto Mode — ${escapeHtml(autoStateText)}"
        >
          <span class="hud-rail-icon" aria-hidden="true">${modeInfo.icon}</span>
          <span class="hud-rail-copy">
            <span class="hud-rail-label">AUTO MODE</span>
            <span class="hud-rail-sub">${escapeHtml(autoStateText)}</span>
          </span>
        </button>
      `;
      autoSlot.querySelector('#btn-hud-auto-mode')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onToggleAutoMode();
      });
    } else {
      clearHudSlot('hud-slot-auto-mode');
    }

    const tutorialHtml =
      !this.tutorialDismissed && !this.fullMapOpen
        ? `
          <div
            id="hud-nav-tutorial-tip"
            style="position:fixed;right:var(--safe-right);bottom:calc(var(--safe-bottom) + 58px);pointer-events:auto;width:min(270px,80vw);padding:10px 12px;border-radius:14px;background:linear-gradient(160deg,rgba(16,20,46,0.92),rgba(10,12,28,0.95));backdrop-filter:blur(10px);border:1px solid rgba(246,210,122,0.5);box-shadow:0 12px 32px rgba(0,0,0,0.6);color:#eef3ff;font-size:11px;line-height:1.42;z-index:58;"
          >
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
              <strong style="color:#f6d27a;font-size:10.5px;letter-spacing:0.08em;text-transform:uppercase;">🧭 Quick Navigation Guide</strong>
              <button type="button" id="btn-dismiss-nav-tip" class="interactive" style="padding:2px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.1);color:#fff;font-size:10px;font-weight:800;cursor:pointer;">Got it</button>
            </div>
            <div>• Click the <strong>upper-right minimap</strong> to open the Full World Map.</div>
            <div>• Tap any location to place a <strong>Visit Pointer</strong> &amp; see the navigation arrow.</div>
            <div>• Press <strong>AUTO MODE</strong> on the right to auto-walk or auto-drive!</div>
            <div>• Open <strong>Personal Vehicle</strong> on the left for live 3D vehicle previews.</div>
          </div>
        `
        : '';

    root.innerHTML = `
      ${navArrowHtml}
      <div
        id="hud-square-minimap-wrap"
        class="hud-minimap-box interactive"
        role="button"
        tabindex="0"
        aria-label="Open Full Interactive World Map"
        title="Click to open Full Interactive World Map"
        style="border-color:${def.theme.border};"
      >
        <canvas id="hud-square-minimap-canvas" width="${mapPx * 2}" height="${mapPx * 2}" style="width:100%;height:100%;display:block;"></canvas>
        <div style="position:absolute;left:5px;top:4px;padding:1px 6px;border-radius:6px;background:rgba(6,10,24,0.78);color:#ffe4a8;font-size:9px;font-weight:900;letter-spacing:0.04em;max-width:calc(100% - 28px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;">
          ${escapeHtml(def.title)}
        </div>
        <div style="position:absolute;right:5px;top:4px;font-size:9px;font-weight:900;color:#9cf5ff;background:rgba(6,10,24,0.75);padding:1px 4px;border-radius:5px;pointer-events:none;">N</div>
        <div style="position:absolute;left:0;right:0;bottom:0;padding:2px 5px;background:linear-gradient(0deg,rgba(6,10,24,0.86),transparent);text-align:center;font-size:8.5px;font-weight:800;color:#dce8ff;pointer-events:none;">
          🗺️ TAP FULL MAP
        </div>
      </div>
      ${tutorialHtml}
    `;

    this.minimapCanvas = root.querySelector<HTMLCanvasElement>('#hud-square-minimap-canvas');

    root.querySelector('#hud-square-minimap-wrap')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openFullMap();
    });
    root.querySelector('#btn-nav-cancel')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onClearPointer();
    });
    root.querySelector('#btn-dismiss-nav-tip')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.tutorialDismissed = true;
      try {
        window.localStorage.setItem(TUTORIAL_STORAGE_KEY, '1');
      } catch {
        // ignore storage errors
      }
      this.lastHudDomHash = '';
    });

    this.drawMinimapCanvas(def, snap);
  }

  private drawMinimapCanvas(def: WorldMapDefinition, snap: MinimapHudSnapshot): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const base = this.getOrBakeStaticBase(def);

    const { minX, maxX, minZ, maxZ } = def.bounds;
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const toBaseX = (wx: number) => ((wx - minX) / spanX) * base.width;
    const toBaseY = (wz: number) => ((wz - minZ) / spanZ) * base.height;

    // Zoomed local view centered around Sishna on the cached static base canvas
    const viewHalfBase = 115;
    const pbx = toBaseX(snap.playerX);
    const pby = toBaseY(snap.playerZ);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = def.theme.bg;
    ctx.fillRect(0, 0, w, h);

    const sx = pbx - viewHalfBase;
    const sy = pby - viewHalfBase;
    const sSize = viewHalfBase * 2;
    ctx.drawImage(base, sx, sy, sSize, sSize, 0, 0, w, h);

    const worldToMini = (wx: number, wz: number) => ({
      x: ((toBaseX(wx) - sx) / sSize) * w,
      y: ((toBaseY(wz) - sy) / sSize) * h,
    });

    // Active route polyline
    if (snap.pointer && snap.pointer.waypoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe46a';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      const startPt = worldToMini(snap.playerX, snap.playerZ);
      ctx.moveTo(startPt.x, startPt.y);
      for (let i = snap.pointer.waypointIndex; i < snap.pointer.waypoints.length; i++) {
        const pt = worldToMini(snap.pointer.waypoints[i].x, snap.pointer.waypoints[i].z);
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
      ctx.restore();

      // Visit Pointer pin
      const destPt = worldToMini(snap.pointer.targetX, snap.pointer.targetZ);
      const clampedX = Math.max(10, Math.min(w - 10, destPt.x));
      const clampedY = Math.max(10, Math.min(h - 10, destPt.y));
      ctx.fillStyle = '#ff5278';
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Parked vehicles (compact dots)
    for (const v of snap.vehicles) {
      const vp = worldToMini(v.x, v.z);
      if (vp.x < -8 || vp.x > w + 8 || vp.y < -8 || vp.y > h + 8) continue;
      ctx.fillStyle = '#9cf5be';
      ctx.fillRect(vp.x - 3, vp.y - 3, 6, 6);
    }

    // Moving Sky Train indicator in Neon City
    if (snap.skyTrainPos) {
      const tp = worldToMini(snap.skyTrainPos.x, snap.skyTrainPos.z);
      ctx.fillStyle = '#ff6ae8';
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Nearby companions (Aswin cyan, Sahishna pink)
    for (const c of snap.companions) {
      const cp = worldToMini(c.x, c.z);
      ctx.fillStyle = c.id === 'aswin' ? '#66d4ff' : '#ff96c4';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0a0e22';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Sishna's directional arrow at center
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    // In Three.js +Z is south (down on canvas), +X is right, yaw=0 faces +Z
    ctx.rotate(-snap.playerYaw + Math.PI);
    ctx.fillStyle = '#d48cff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderFullMapModal(): void {
    const root = this.ensureFullMapRoot();
    const snap = this.lastSnapshot;
    if (!this.fullMapOpen || !snap?.worldKey) {
      root.innerHTML = '';
      return;
    }

    const def = getWorldMapDefinition(snap.worldKey, snap.activeGalaxyDestId);
    const isGalaxy = Boolean(def.isGalaxyZone);
    const q = this.mapSearchQuery.trim().toLowerCase();

    const listItemsHtml =
      isGalaxy && this.galaxyMapLevel === 1
        ? getGalaxyOverviewNodes()
            .filter((n) => !q || n.name.toLowerCase().includes(q) || n.category.toLowerCase().includes(q))
            .map((n) => {
              const isCurrent = snap.activeGalaxyDestId === n.id;
              return `<button type="button" class="interactive fm-pick-planet" data-planet-id="${n.id}" data-planet-name="${escapeHtml(n.name)}" style="width:100%;text-align:left;padding:7px 9px;border-radius:10px;border:1px solid ${isCurrent ? '#9cf5be' : 'rgba(255,255,255,0.14)'};background:${isCurrent ? 'rgba(34,158,92,0.24)' : 'rgba(255,255,255,0.05)'};color:#fff;cursor:pointer;display:flex;flex-direction:column;gap:2px;">
                <span style="font-size:12px;font-weight:800;">🪐 ${escapeHtml(n.name)} ${isCurrent ? '(Here)' : ''}</span>
                <span style="font-size:10px;color:#b8c8f0;">${escapeHtml(n.category)}</span>
              </button>`;
            })
            .join('')
        : def.landmarks
            .filter((lm) => !q || lm.name.toLowerCase().includes(q) || lm.category.toLowerCase().includes(q))
            .map((lm) => {
              const dist = Math.round(Math.hypot(lm.x - snap.playerX, lm.z - snap.playerZ));
              const isTagged = snap.pointer?.targetName === lm.name;
              return `<button type="button" class="interactive fm-pick-landmark" data-lx="${lm.entranceX ?? lm.x}" data-lz="${lm.entranceZ ?? lm.z}" data-lname="${escapeHtml(lm.name)}" style="width:100%;text-align:left;padding:7px 9px;border-radius:10px;border:1px solid ${isTagged ? '#ffe49c' : 'rgba(255,255,255,0.14)'};background:${isTagged ? 'rgba(156,78,236,0.34)' : 'rgba(255,255,255,0.05)'};color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="font-size:12px;font-weight:800;">${lm.icon} ${escapeHtml(lm.name)}</span>
                <span style="font-size:10.5px;color:#c9d6f8;flex-shrink:0;">${dist}m</span>
              </button>`;
            })
            .join('');

    const galaxyLevelTabsHtml = isGalaxy
      ? `<div style="display:flex;gap:6px;margin-top:6px;">
          <button type="button" id="btn-fm-gal-l1" class="interactive" style="min-height:32px;padding:4px 11px;border-radius:10px;border:1px solid ${this.galaxyMapLevel === 1 ? '#ffe49c' : 'rgba(255,255,255,0.22)'};background:${this.galaxyMapLevel === 1 ? 'linear-gradient(135deg,rgba(156,78,236,0.9),rgba(36,168,225,0.88))' : 'rgba(255,255,255,0.08)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">🌌 Level 1: Galaxy Overview (10 Planets)</button>
          <button type="button" id="btn-fm-gal-l2" class="interactive" style="min-height:32px;padding:4px 11px;border-radius:10px;border:1px solid ${this.galaxyMapLevel === 2 ? '#ffe49c' : 'rgba(255,255,255,0.22)'};background:${this.galaxyMapLevel === 2 ? 'linear-gradient(135deg,rgba(156,78,236,0.9),rgba(36,168,225,0.88))' : 'rgba(255,255,255,0.08)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">🗺️ Level 2: Planet Local Map</button>
        </div>`
      : '';

    const pointerBannerHtml = snap.pointer
      ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;border-radius:12px;background:rgba(156,78,236,0.24);border:1px solid #ffe49c;margin-top:8px;">
          <div style="font-size:12.5px;font-weight:800;color:#fff;">
            📍 VISIT POINTER: <span style="color:#ffe49c;">${escapeHtml(snap.pointer.targetName)}</span> · ${snap.pointer.remainingDistanceM}m
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="btn-fm-clear-ptr" class="interactive" style="min-height:34px;padding:4px 10px;border-radius:9px;border:1px solid rgba(255,155,165,0.55);background:rgba(176,46,66,0.45);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">Clear Pointer</button>
            <button type="button" id="btn-fm-go-close" class="interactive" style="min-height:34px;padding:4px 12px;border-radius:9px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(44,178,108,0.94),rgba(28,136,158,0.94));color:#fff;font-size:11.5px;font-weight:900;cursor:pointer;">✓ Close &amp; Navigate</button>
          </div>
        </div>`
      : `<div style="margin-top:8px;padding:7px 11px;border-radius:10px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);font-size:11.5px;color:#c9d6f8;">
          👆 Click any landmark, road, station, or planet on the map to place a <strong>VISIT POINTER</strong> and enable <strong>AUTO MODE</strong>.
        </div>`;

    root.innerHTML = `
      <div
        id="full-world-map-backdrop"
        class="interactive"
        style="position:fixed;inset:0;background:rgba(6,8,20,0.78);backdrop-filter:blur(10px);pointer-events:auto;display:flex;align-items:center;justify-content:center;padding:12px;"
      >
        <div
          style="width:min(1020px,96vw);max-height:92dvh;display:flex;flex-direction:column;border-radius:24px;background:linear-gradient(165deg,rgba(16,20,44,0.98),rgba(8,10,24,0.99));border:2px solid ${def.theme.border};box-shadow:0 24px 68px rgba(0,0,0,0.82);color:#fff;padding:14px 16px;overflow:hidden;"
        >
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.12);">
            <div>
              <div style="font-size:10px;font-weight:900;letter-spacing:0.12em;color:${def.theme.accent};text-transform:uppercase;">INTERACTIVE WORLD MAP</div>
              <div style="font-size:18px;font-weight:900;color:#fff;margin-top:1px;">🗺️ ${escapeHtml(def.title)}</div>
              <div style="font-size:11.5px;color:#b8c8f0;">${escapeHtml(def.subtitle)}</div>
              ${galaxyLevelTabsHtml}
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="btn-fm-zoom-in" class="interactive" title="Zoom In" style="min-width:36px;min-height:36px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-size:16px;font-weight:900;cursor:pointer;">+</button>
              <button type="button" id="btn-fm-zoom-out" class="interactive" title="Zoom Out" style="min-width:36px;min-height:36px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#fff;font-size:16px;font-weight:900;cursor:pointer;">−</button>
              <button type="button" id="btn-fm-reset" class="interactive" title="Reset View" style="min-height:36px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#eef4ff;font-size:11.5px;font-weight:800;cursor:pointer;">Reset</button>
              <button type="button" id="btn-fm-close" class="interactive" aria-label="Close Full World Map" style="min-width:38px;min-height:38px;border-radius:50%;border:1px solid rgba(255,255,255,0.25);background:rgba(255,255,255,0.12);color:#fff;font-size:14px;font-weight:800;cursor:pointer;">✕</button>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:minmax(0,1fr) min(260px,32vw);gap:12px;margin-top:10px;flex:1;min-height:320px;overflow:hidden;">
            <div style="position:relative;border-radius:16px;overflow:hidden;border:1.5px solid rgba(255,255,255,0.16);background:${def.theme.bg};min-height:320px;">
              <canvas id="full-world-map-canvas" width="760" height="520" style="width:100%;height:100%;display:block;cursor:crosshair;touch-action:none;"></canvas>
              <div style="position:absolute;left:10px;bottom:8px;display:flex;gap:10px;flex-wrap:wrap;padding:4px 9px;border-radius:999px;background:rgba(8,10,24,0.82);border:1px solid rgba(255,255,255,0.16);font-size:10px;color:#dce6ff;pointer-events:none;">
                <span>🟣 Sishna</span>
                <span>🔵 Aswin</span>
                <span>🩷 Sahishna</span>
                <span>🟩 Vehicles</span>
                <span>📍 Visit Pointer</span>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:7px;overflow:hidden;">
              <input
                id="fm-search-input"
                type="text"
                value="${escapeHtml(this.mapSearchQuery)}"
                placeholder="Search landmarks, stations…"
                class="interactive"
                style="width:100%;box-sizing:border-box;min-height:36px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#fff;font-size:12px;outline:none;"
              />
              <div style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:5px;padding-right:2px;">
                ${listItemsHtml || '<div style="font-size:11.5px;color:#94a3c8;padding:8px;">No matching locations.</div>'}
              </div>
            </div>
          </div>

          ${pointerBannerHtml}
        </div>
      </div>
    `;

    this.fullMapCanvas = root.querySelector<HTMLCanvasElement>('#full-world-map-canvas');
    this.bindFullMapEvents(root, def, snap);
    this.drawFullMapCanvas(def, snap);
  }

  private bindFullMapEvents(root: HTMLDivElement, def: WorldMapDefinition, snap: MinimapHudSnapshot): void {
    root.querySelector('#btn-fm-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeFullMap();
    });
    root.querySelector('#btn-fm-go-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeFullMap();
    });
    root.querySelector('#btn-fm-clear-ptr')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onClearPointer();
      this.renderFullMapModal();
    });
    root.querySelector('#btn-fm-zoom-in')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mapZoom = Math.min(3.5, this.mapZoom * 1.28);
      this.drawFullMapCanvas(def, this.lastSnapshot ?? snap);
    });
    root.querySelector('#btn-fm-zoom-out')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mapZoom = Math.max(0.75, this.mapZoom / 1.28);
      this.drawFullMapCanvas(def, this.lastSnapshot ?? snap);
    });
    root.querySelector('#btn-fm-reset')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mapZoom = 1.0;
      this.mapPanX = 0;
      this.mapPanY = 0;
      this.drawFullMapCanvas(def, this.lastSnapshot ?? snap);
    });
    root.querySelector('#btn-fm-gal-l1')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setGalaxyMapLevel(1);
    });
    root.querySelector('#btn-fm-gal-l2')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setGalaxyMapLevel(2);
    });

    const searchInput = root.querySelector<HTMLInputElement>('#fm-search-input');
    searchInput?.addEventListener('input', () => {
      this.mapSearchQuery = searchInput.value;
      this.renderFullMapModal();
    });

    root.querySelectorAll<HTMLButtonElement>('.fm-pick-landmark').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const lx = Number(btn.dataset.lx);
        const lz = Number(btn.dataset.lz);
        const name = btn.dataset.lname ?? 'Destination';
        if (!Number.isNaN(lx) && !Number.isNaN(lz)) {
          const res = this.callbacks.onTagPoint(lx, lz, name);
          if (!res.ok && res.reason) this.callbacks.onFeedback(`⚠️ ${res.reason}`);
          else this.callbacks.onFeedback(`📍 Visit Pointer set: ${name}`);
          this.renderFullMapModal();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.fm-pick-planet').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const pid = btn.dataset.planetId as GalaxyDestinationId | undefined;
        const pname = btn.dataset.planetName ?? 'Planet';
        if (pid) {
          const res = this.callbacks.onTagGalaxyPlanet(pid, pname);
          this.callbacks.onFeedback(res.message);
          this.renderFullMapModal();
        }
      });
    });

    const canvas = this.fullMapCanvas;
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.draggingMap = true;
      this.dragMoved = false;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.draggingMap) return;
      e.stopPropagation();
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.mapPanX += dx;
      this.mapPanY += dy;
      this.drawFullMapCanvas(def, this.lastSnapshot ?? snap);
    });
    canvas.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      const wasDrag = this.dragMoved;
      this.draggingMap = false;
      if (wasDrag) return;

      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;

      // Galaxy Zone Level 1: clicking a planet selects interplanetary destination
      if (def.isGalaxyZone && this.galaxyMapLevel === 1) {
        const nodes = getGalaxyOverviewNodes();
        for (const n of nodes) {
          const nx = n.nx * canvas.width;
          const ny = n.nz * canvas.height;
          if (Math.hypot(cx - nx, cy - ny) < 34) {
            const res = this.callbacks.onTagGalaxyPlanet(n.id, n.name);
            this.callbacks.onFeedback(res.message);
            this.renderFullMapModal();
            return;
          }
        }
        return;
      }

      // Convert canvas click back to real world (x, z)
      const worldPt = this.canvasToWorld(cx, cy, canvas.width, canvas.height, def);
      const res = this.callbacks.onTagPoint(worldPt.x, worldPt.z);
      if (!res.ok) {
        this.callbacks.onFeedback(`⚠️ ${res.reason ?? 'Location is not accessible.'}`);
      } else {
        this.callbacks.onFeedback(`📍 Visit Pointer placed — close map & press AUTO MODE to travel!`);
      }
      this.renderFullMapModal();
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this.mapZoom = Math.max(0.75, Math.min(3.5, this.mapZoom * factor));
        this.drawFullMapCanvas(def, this.lastSnapshot ?? snap);
      },
      { passive: false }
    );
  }

  private worldToCanvas(
    wx: number,
    wz: number,
    w: number,
    h: number,
    def: WorldMapDefinition
  ): { x: number; y: number } {
    const { minX, maxX, minZ, maxZ } = def.bounds;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = (Math.min(w, h) * 0.88 * this.mapZoom) / span;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    return {
      x: w * 0.5 + (wx - cx) * scale + this.mapPanX,
      y: h * 0.5 + (wz - cz) * scale + this.mapPanY,
    };
  }

  private canvasToWorld(
    px: number,
    py: number,
    w: number,
    h: number,
    def: WorldMapDefinition
  ): { x: number; z: number } {
    const { minX, maxX, minZ, maxZ } = def.bounds;
    const span = Math.max(maxX - minX, maxZ - minZ, 1);
    const scale = (Math.min(w, h) * 0.88 * this.mapZoom) / span;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    return {
      x: cx + (px - w * 0.5 - this.mapPanX) / scale,
      z: cz + (py - h * 0.5 - this.mapPanY) / scale,
    };
  }

  private drawFullMapCanvas(def: WorldMapDefinition, snap: MinimapHudSnapshot): void {
    const canvas = this.fullMapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = def.theme.bg;
    ctx.fillRect(0, 0, w, h);

    // GALAXY ZONE LEVEL 1: INTERPLANETARY OVERVIEW MAP
    if (def.isGalaxyZone && this.galaxyMapLevel === 1) {
      const nodes = getGalaxyOverviewNodes();
      // Cosmic orbital lanes connecting Spaceport to all planets
      const hub = nodes[0];
      ctx.strokeStyle = 'rgba(130,170,255,0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      for (let i = 1; i < nodes.length; i++) {
        ctx.beginPath();
        ctx.moveTo(hub.nx * w, hub.nz * h);
        ctx.lineTo(nodes[i].nx * w, nodes[i].nz * h);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const n of nodes) {
        const x = n.nx * w;
        const y = n.nz * h;
        const isCurrent = snap.activeGalaxyDestId === n.id;
        const isTarget = snap.pointer?.interplanetaryTargetDestId === n.id;

        ctx.fillStyle = n.accentHex;
        ctx.beginPath();
        ctx.arc(x, y, isCurrent || isTarget ? 15 : 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isTarget ? '#ff5278' : isCurrent ? '#9cf5be' : '#ffffff';
        ctx.lineWidth = isCurrent || isTarget ? 3.5 : 1.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n.name, x, y + 26);
      }
      return;
    }

    // STANDARD / LEVEL 2 WORLD MAP: draw cached static map transformed by zoom & pan
    const base = this.getOrBakeStaticBase(def);
    const tl = this.worldToCanvas(def.bounds.minX, def.bounds.minZ, w, h, def);
    const br = this.worldToCanvas(def.bounds.maxX, def.bounds.maxZ, w, h, def);
    ctx.drawImage(base, tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // World boundary frame
    ctx.strokeStyle = def.theme.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);

    // Readable landmark labels (screen-space decluttered so labels never stack on top of each other)
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const placedBoxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    for (const lm of def.landmarks) {
      const p = this.worldToCanvas(lm.x, lm.z, w, h, def);
      if (p.x < -40 || p.x > w + 40 || p.y < -20 || p.y > h + 20) continue;
      const txt = lm.shortName;
      const tw = ctx.measureText(txt).width + 10;
      const x0 = p.x - tw * 0.5;
      const y0 = p.y - 22;
      const x1 = x0 + tw;
      const y1 = y0 + 16;
      const collides = placedBoxes.some((b) => !(x1 + 3 < b.x0 || x0 - 3 > b.x1 || y1 + 2 < b.y0 || y0 - 2 > b.y1));
      if (collides) continue;
      placedBoxes.push({ x0, y0, x1, y1 });
      ctx.fillStyle = 'rgba(8,10,24,0.82)';
      ctx.fillRect(x0, y0, tw, 15);
      ctx.fillStyle = '#eef4ff';
      ctx.fillText(txt, p.x, p.y - 11);
    }

    // Parked vehicles
    for (const v of snap.vehicles) {
      const vp = this.worldToCanvas(v.x, v.z, w, h, def);
      ctx.fillStyle = '#9cf5be';
      ctx.fillRect(vp.x - 4, vp.y - 4, 8, 8);
    }

    // Moving Sky Train
    if (snap.skyTrainPos) {
      const tp = this.worldToCanvas(snap.skyTrainPos.x, snap.skyTrainPos.z, w, h, def);
      ctx.fillStyle = '#ff6ae8';
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Active route & Visit Pointer
    if (snap.pointer && snap.pointer.waypoints.length > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe46a';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      const sPt = this.worldToCanvas(snap.playerX, snap.playerZ, w, h, def);
      ctx.moveTo(sPt.x, sPt.y);
      for (let i = snap.pointer.waypointIndex; i < snap.pointer.waypoints.length; i++) {
        const wp = this.worldToCanvas(snap.pointer.waypoints[i].x, snap.pointer.waypoints[i].z, w, h, def);
        ctx.lineTo(wp.x, wp.y);
      }
      ctx.stroke();
      ctx.restore();

      const dp = this.worldToCanvas(snap.pointer.targetX, snap.pointer.targetZ, w, h, def);
      ctx.fillStyle = '#ff5278';
      ctx.beginPath();
      ctx.arc(dp.x, dp.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Companions
    for (const c of snap.companions) {
      const cp = this.worldToCanvas(c.x, c.z, w, h, def);
      ctx.fillStyle = c.id === 'aswin' ? '#66d4ff' : '#ff96c4';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090c1e';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Sishna player marker
    const sp = this.worldToCanvas(snap.playerX, snap.playerZ, w, h, def);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-snap.playerYaw + Math.PI);
    ctx.fillStyle = '#d48cff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  dispose(): void {
    this.closeFullMap();
    if (this.hudRoot) {
      this.hudRoot.remove();
      this.hudRoot = null;
    }
    if (this.fullMapRoot) {
      this.fullMapRoot.remove();
      this.fullMapRoot = null;
    }
    this.staticBaseCache.clear();
  }
}
