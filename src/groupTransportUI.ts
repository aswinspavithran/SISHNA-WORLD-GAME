import {
  MEMBER_METADATA,
  areVehicleDomainsCompatible,
  assignRolesForGroup,
  buildArrangementPlan,
  formatPlanSummary,
  getAvailableArrangements,
  getWorldDisplayName,
  isVehicleSuitableForMember,
  pickBestVehicle,
  validateTravelPlan,
  type ActiveCompanionFlags,
  type TransportVehicleSummary,
  type TravelArrangementId,
  type TravelPlan,
  type VehicleCategoryBucket,
} from './groupTransportTypes';
import { VehiclePreviewStudio, type PreviewCameraPreset } from './vehiclePreview3D';
import { clearHudSlot, getHudSlot } from './hudLayoutManager';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function getDomainIcon(domain: TransportVehicleSummary['domain']): string {
  switch (domain) {
    case 'water':
      return '🚤';
    case 'underwater':
      return '🤿';
    case 'space':
      return '🚀';
    case 'snow':
      return '🛷';
    default:
      return '🚘';
  }
}

function buildVehiclePreviewSvg(v: TransportVehicleSummary): string {
  const p = hexToCss(v.primaryHex);
  const a = hexToCss(v.accentHex);
  if (v.domain === 'water') {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <path d="M10 26 L74 26 L82 18 L54 18 L48 11 L26 11 L20 18 L10 22 Z" fill="${p}" stroke="${a}" stroke-width="2"/>
      <path d="M6 32 Q22 28 38 32 T70 32 T84 32" fill="none" stroke="#62d9ff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  if (v.domain === 'space' || v.kind.includes('hover')) {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <ellipse cx="44" cy="24" rx="32" ry="9" fill="${p}" stroke="${a}" stroke-width="2"/>
      <path d="M26 22 Q44 6 62 22 Z" fill="#9fe8ff" opacity="0.72"/>
      <line x1="18" y1="34" x2="70" y2="34" stroke="${a}" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
    </svg>`;
  }
  if (v.domain === 'underwater') {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <rect x="14" y="14" width="54" height="18" rx="9" fill="${p}" stroke="${a}" stroke-width="2"/>
      <circle cx="58" cy="23" r="6" fill="#a2f3ff" opacity="0.8"/>
      <rect x="34" y="8" width="12" height="6" rx="2" fill="${a}"/>
    </svg>`;
  }
  if (v.kind === 'tandem_bicycle') {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <circle cx="18" cy="30" r="8" fill="none" stroke="#d8e4ff" stroke-width="2.5"/>
      <circle cx="70" cy="30" r="8" fill="none" stroke="#d8e4ff" stroke-width="2.5"/>
      <path d="M18 30 L34 18 L58 18 L70 30 M34 18 L34 30 L56 30 L58 18 M30 12 L38 12 M52 12 L60 12 M65 11 L70 15" fill="none" stroke="${p}" stroke-width="2.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (
    v.kind === 'bicycle' ||
    v.kind === 'scooter' ||
    v.kind === 'motorcycle' ||
    v.kind === 'commuter_motorcycle' ||
    v.kind === 'sport_motorcycle'
  ) {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <circle cx="24" cy="30" r="8" fill="none" stroke="#d8e4ff" stroke-width="3"/>
      <circle cx="64" cy="30" r="8" fill="none" stroke="#d8e4ff" stroke-width="3"/>
      <path d="M24 30 L42 18 L60 18 L64 30 M42 18 L38 11 M56 12 L64 14" fill="none" stroke="${p}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }
  if (v.kind === 'golf_cart' || v.kind === 'campus_buggy' || v.kind === 'electric_buggy' || v.kind === 'golf_buggy') {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <rect x="12" y="20" width="64" height="12" rx="4" fill="${p}" stroke="${a}" stroke-width="1.6"/>
      <path d="M18 20 L20 9 L68 9 L70 20" fill="none" stroke="${a}" stroke-width="2.2"/>
      <line x1="18" y1="9" x2="70" y2="9" stroke="#f5e9d2" stroke-width="3" stroke-linecap="round"/>
      <circle cx="24" cy="33" r="6" fill="#181c24" stroke="#cbd5e1" stroke-width="2"/>
      <circle cx="64" cy="33" r="6" fill="#181c24" stroke="#cbd5e1" stroke-width="2"/>
    </svg>`;
  }
  if (v.kind === 'horse' || v.kind === 'horse_carriage') {
    return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
      <ellipse cx="46" cy="22" rx="18" ry="8" fill="${p}" stroke="${a}" stroke-width="1.8"/>
      <path d="M58 18 L68 9 L75 13 L68 18 Z" fill="${p}" stroke="${a}" stroke-width="1.5"/>
      <line x1="34" y1="28" x2="32" y2="39" stroke="${p}" stroke-width="3" stroke-linecap="round"/>
      <line x1="56" y1="28" x2="58" y2="39" stroke="${p}" stroke-width="3" stroke-linecap="round"/>
      ${v.kind === 'horse_carriage' ? `<rect x="8" y="13" width="22" height="16" rx="3" fill="${a}" stroke="#f5d98c" stroke-width="1.6"/><circle cx="19" cy="34" r="6" fill="none" stroke="#f5d98c" stroke-width="2"/>` : ''}
    </svg>`;
  }
  return `<svg viewBox="0 0 88 44" width="64" height="32" aria-hidden="true">
    <rect x="10" y="18" width="68" height="14" rx="5" fill="${p}" stroke="${a}" stroke-width="1.8"/>
    <path d="M22 18 L30 9 L58 9 L66 18 Z" fill="#a8e4ff" opacity="0.72"/>
    <circle cx="24" cy="33" r="6" fill="#181c24" stroke="#cbd5e1" stroke-width="2"/>
    <circle cx="64" cy="33" r="6" fill="#181c24" stroke="#cbd5e1" stroke-width="2"/>
  </svg>`;
}

function buildMemberAvatarHtml(memberId: 'sishna' | 'aswin' | 'sahishna', size = 34): string {
  const meta = MEMBER_METADATA[memberId];
  if (meta.portraitPath) {
    return `<div style="width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;border:2px solid ${meta.badgeColor};flex-shrink:0;background:#1a1834;">
      <img src="${meta.portraitPath}" alt="${escapeHtml(meta.name)}" style="width:100%;height:100%;object-fit:cover;" />
    </div>`;
  }
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;border:2px solid ${meta.badgeColor};background:linear-gradient(135deg,#8d4be8,#e87b44);color:#fff;font-size:${Math.round(size * 0.44)}px;font-weight:900;flex-shrink:0;">S</div>`;
}

export interface VehicleSelectionUIState {
  worldKey: string;
  vehicles: TransportVehicleSummary[];
  selectedVehicleId: string;
  activeCompanions: ActiveCompanionFlags;
  currentPlan: TravelPlan;
  arrangementSaved: boolean;
  setVehiclesOpen: boolean;
  draftPlan: TravelPlan | null;
  hasActiveVehicle: boolean;
  activeCategoryFilter: VehicleCategoryBucket | 'All';
}

export interface VehicleSelectionUICallbacks {
  onConfirmJourney(plan: TravelPlan): void;
  onCallVehicle?(vehicleId: string): void;
  onReturnVehicles?(): void;
  onCancel(): void;
  onFeedback(msg: string): void;
}

export interface ConvoyHudState {
  phase: 'idle' | 'boarding' | 'ready_to_depart' | 'traveling' | 'swimming';
  statusText: string;
  planSummary: string;
  primaryVehicleName: string;
  speedKmh: number;
  companionIndicators: Array<{
    name: string;
    vehicleName: string;
    role: string;
    distanceM: number | null;
    inSameVehicle: boolean;
    waiting: boolean;
  }>;
  scenicStopActive: boolean;
  supportsInteriorCam?: boolean;
  interiorCamActive?: boolean;
  /** Optional vertical thrust/depth HUD controls for Flying Taxi & Underwater vehicles */
  verticalMode?: 'flight' | 'depth' | null;
  altitudeOrDepthM?: number;
  /** Optional autonomous transit stations (Maglev Sky Train / Mountain Ski Lift) */
  transitInfo?: {
    modeLabel: string;
    currentStationName: string;
    nextStationName?: string;
    destinationStationId: string;
    atPlatform: boolean;
    stopRequested: boolean;
    stations: Array<{ id: string; shortName: string }>;
    /** Dedicated Neon City Sky Train interactive passenger experience */
    isSkyTrain?: boolean;
    trainViewMode?: 'interior' | 'exterior';
    exteriorCamAngleLabel?: string;
    carriageNumber?: 1 | 2 | 3;
    sishnaSeatedInTrain?: boolean;
    sishnaSeatLabel?: string;
    nearestSeatLabel?: string | null;
    nearestObjectLabel?: string | null;
  } | null;
}

export interface ConvoyHudCallbacks {
  onDepartNow(): void;
  onCancelBoarding(): void;
  onGroupPhoto(): void;
  onToggleScenicStop(): void;
  onGroupChat(): void;
  onReorganise(): void;
  onExitVehicle(): void;
  onToggleInteriorCam?(): void;
  onSetTrainViewMode?(mode: 'interior' | 'exterior'): void;
  onCycleTrainExteriorAngle?(): void;
  onTrainToggleSitStand?(): void;
  onTrainInteractObject?(): void;
  onVerticalNudge?(dir: 1 | -1): void;
  onSelectTransitStation?(stationId: string): void;
  onRequestIntermediateStop?(): void;
}

export interface PersonalVehicleBtnState {
  visible: boolean;
  worldKey: string | null;
  vehicleCount: number;
  activeVehicleName: string | null;
  onOpenManager: () => void;
  companionPhoneVisible?: boolean;
  companionBadgeLabel?: string;
  onOpenCompanionPhone?: () => void;
}

/**
 * Manages:
 *  1. The Permanent Extreme-Left "COMPANION PHONE" & "PERSONAL VEHICLE" buttons in gameplay worlds
 *  2. The Visual Personal Vehicle Manager with live 3D Vehicle Showroom Preview & Seating Assignment
 *  3. The Left-Side "SET VEHICLES" companion convoy planner
 *  4. The Boarding & Active Traveling Convoy HUD
 */
export class GroupTransportUIController {
  private personalBtnRoot: HTMLDivElement | null = null;
  private selectionRoot: HTMLDivElement | null = null;
  private hudRoot: HTMLDivElement | null = null;
  private state: VehicleSelectionUIState | null = null;
  private callbacks: VehicleSelectionUICallbacks | null = null;
  private hudCallbacks: ConvoyHudCallbacks | null = null;
  private lastHudHash = '';
  private lastPersonalBtnHash = '';
  private personalBtnHandler: (() => void) | null = null;
  private companionPhoneHandler: (() => void) | null = null;
  private previewStudio = new VehiclePreviewStudio();

  private ensurePersonalBtnRoot(): HTMLDivElement {
    if (this.personalBtnRoot && document.body.contains(this.personalBtnRoot)) {
      return this.personalBtnRoot;
    }
    const el = document.createElement('div');
    el.id = 'personal-vehicle-btn-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:52;';
    document.body.appendChild(el);
    this.personalBtnRoot = el;
    return el;
  }

  private ensureSelectionRoot(): HTMLDivElement {
    if (this.selectionRoot && document.body.contains(this.selectionRoot)) {
      return this.selectionRoot;
    }
    const el = document.createElement('div');
    el.id = 'group-transport-selection-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:82;';
    document.body.appendChild(el);
    this.selectionRoot = el;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state) {
        if (this.state.setVehiclesOpen) {
          this.closeSetVehiclesPanel(false);
        } else {
          this.closeSelection(true);
        }
      }
    });

    return el;
  }

  private ensureHudRoot(): HTMLDivElement {
    if (this.hudRoot && document.body.contains(this.hudRoot)) {
      return this.hudRoot;
    }
    const el = document.createElement('div');
    el.id = 'group-transport-hud-root';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:54;';
    document.body.appendChild(el);
    this.hudRoot = el;
    return el;
  }

  /** Renders or updates the Left-Side PERSONAL VEHICLE (Slot 1) and COMPANION PHONE (Slot 7) buttons during gameplay. */
  syncPersonalVehicleButton(cfg: PersonalVehicleBtnState): void {
    this.personalBtnHandler = cfg.onOpenManager;
    this.companionPhoneHandler = cfg.onOpenCompanionPhone ?? null;
    const showVehicleBtn = cfg.visible && cfg.vehicleCount > 0 && !this.state;
    const showPhoneBtn = Boolean(cfg.companionPhoneVisible && cfg.onOpenCompanionPhone && !this.state);
    const hash = `${showVehicleBtn}|${showPhoneBtn}|${cfg.worldKey}|${cfg.vehicleCount}|${cfg.activeVehicleName ?? ''}|${cfg.companionBadgeLabel ?? ''}`;
    if (hash === this.lastPersonalBtnHash) return;
    this.lastPersonalBtnHash = hash;

    if (this.personalBtnRoot) {
      this.personalBtnRoot.innerHTML = '';
    }

    const vehicleSlot = getHudSlot('hud-slot-personal-vehicle');
    if (!showVehicleBtn) {
      clearHudSlot('hud-slot-personal-vehicle');
    } else {
      const subText = cfg.activeVehicleName ? '● Active' : `${cfg.vehicleCount} Ready`;
      vehicleSlot.innerHTML = `
        <button
          type="button"
          id="btn-personal-vehicle-hud"
          class="hud-rail-btn interactive ${cfg.activeVehicleName ? 'hud-rail-btn--active' : ''}"
          aria-label="Open Personal Vehicle Manager"
          title="Personal Vehicle — Summon or Switch Vehicles"
        >
          <span class="hud-rail-icon" aria-hidden="true">🚘</span>
          <span class="hud-rail-copy">
            <span class="hud-rail-label">PERSONAL VEHICLE</span>
            <span class="hud-rail-sub">${escapeHtml(subText)}</span>
          </span>
        </button>
      `;
      vehicleSlot.querySelector('#btn-personal-vehicle-hud')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.personalBtnHandler?.();
      });
    }

    const phoneSlot = getHudSlot('hud-slot-companion-phone');
    if (!showPhoneBtn) {
      clearHudSlot('hud-slot-companion-phone');
    } else {
      const phoneBadge = escapeHtml(cfg.companionBadgeLabel || 'Invite');
      phoneSlot.innerHTML = `
        <button
          type="button"
          id="btn-companion-phone-hud"
          class="hud-rail-btn interactive"
          aria-label="Open Companion Mobile Phone"
          title="Companion Phone — Invite Aswin, Sahishna, or Both"
        >
          <span class="hud-rail-icon" aria-hidden="true">📱</span>
          <span class="hud-rail-copy">
            <span class="hud-rail-label">COMPANION PHONE</span>
            <span class="hud-rail-sub">${phoneBadge}</span>
          </span>
        </button>
      `;
      phoneSlot.querySelector('#btn-companion-phone-hud')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.companionPhoneHandler?.();
      });
    }
  }

  isSelectionOpen(): boolean {
    return this.state !== null;
  }

  isSetVehiclesOpen(): boolean {
    return Boolean(this.state?.setVehiclesOpen);
  }

  getCurrentPlan(): TravelPlan | null {
    return this.state ? this.state.currentPlan : null;
  }

  getUIStateSnapshot(): {
    open: boolean;
    personalVehicleButtonVisible: boolean;
    setVehiclesButtonVisible: boolean;
    setVehiclesOpen: boolean;
    selectedVehicleId: string | null;
    arrangementId: TravelArrangementId | null;
    arrangementSaved: boolean;
    groups: TravelPlan['groups'];
  } {
    const hasComp = Boolean(this.state && (this.state.activeCompanions.aswin || this.state.activeCompanions.sahishna));
    return {
      open: this.state !== null,
      personalVehicleButtonVisible: Boolean(document.getElementById('btn-personal-vehicle-hud')),
      setVehiclesButtonVisible: hasComp,
      setVehiclesOpen: Boolean(this.state?.setVehiclesOpen),
      selectedVehicleId: this.state?.selectedVehicleId ?? null,
      arrangementId: this.state?.currentPlan.arrangementId ?? null,
      arrangementSaved: Boolean(this.state?.arrangementSaved),
      groups: this.state ? this.state.currentPlan.groups : [],
    };
  }

  openSelection(
    worldKey: string,
    vehicles: TransportVehicleSummary[],
    initialVehicleId: string,
    activeCompanions: ActiveCompanionFlags,
    callbacks: VehicleSelectionUICallbacks,
    existingPlan?: TravelPlan | null,
    hasActiveVehicle = false
  ): void {
    const selectedVehicle = vehicles.find((v) => v.id === initialVehicleId) ?? vehicles[0];
    if (!selectedVehicle) return;

    const hasAswin = activeCompanions.aswin;
    const hasSahishna = activeCompanions.sahishna;

    let plan: TravelPlan | null = null;
    let arrangementSaved = false;

    if (
      existingPlan &&
      existingPlan.worldKey === worldKey &&
      existingPlan.groups[0]?.vehicleId === selectedVehicle.id
    ) {
      const check = validateTravelPlan(existingPlan, vehicles);
      if (check.valid) {
        plan = existingPlan;
        arrangementSaved = true;
      }
    }

    if (!plan) {
      if (hasAswin && hasSahishna) {
        if (selectedVehicle.capacity >= 3) {
          plan = buildArrangementPlan(worldKey, 'all_one', selectedVehicle.id, vehicles, activeCompanions);
        } else if (selectedVehicle.capacity === 2) {
          // Automatically place Sahishna in a suitable follower vehicle so nobody is left behind!
          plan =
            buildArrangementPlan(worldKey, 'sishna_aswin_plus_sahishna', selectedVehicle.id, vehicles, activeCompanions) ??
            buildArrangementPlan(worldKey, 'only_aswin', selectedVehicle.id, vehicles, activeCompanions);
        } else {
          // Single-seat vehicle: automatically assign companion convoy vehicles so everyone travels together!
          plan =
            buildArrangementPlan(worldKey, 'all_separate', selectedVehicle.id, vehicles, activeCompanions) ??
            buildArrangementPlan(worldKey, 'sishna_plus_aswin_sahishna', selectedVehicle.id, vehicles, activeCompanions) ??
            buildArrangementPlan(worldKey, 'solo', selectedVehicle.id, vehicles, activeCompanions);
        }
      } else if (hasAswin || hasSahishna) {
        if (selectedVehicle.capacity >= 2) {
          plan = buildArrangementPlan(worldKey, 'pair_one', selectedVehicle.id, vehicles, activeCompanions);
        } else {
          plan =
            buildArrangementPlan(worldKey, 'pair_separate', selectedVehicle.id, vehicles, activeCompanions) ??
            buildArrangementPlan(worldKey, 'solo', selectedVehicle.id, vehicles, activeCompanions);
        }
      } else {
        plan = buildArrangementPlan(worldKey, 'solo', selectedVehicle.id, vehicles, activeCompanions);
      }
    }

    if (!plan) return;

    this.callbacks = callbacks;
    this.state = {
      worldKey,
      vehicles,
      selectedVehicleId: selectedVehicle.id,
      activeCompanions: { ...activeCompanions },
      currentPlan: plan,
      arrangementSaved,
      setVehiclesOpen: false,
      draftPlan: null,
      hasActiveVehicle,
      activeCategoryFilter: 'All',
    };

    // Hide the floating left button while the full Personal Vehicle Manager modal is open
    if (this.personalBtnRoot) {
      this.personalBtnRoot.innerHTML = '';
      this.lastPersonalBtnHash = '';
    }
    this.renderSelection();
  }

  syncActiveCompanions(activeCompanions: ActiveCompanionFlags): void {
    if (!this.state) return;
    if (
      this.state.activeCompanions.aswin === activeCompanions.aswin &&
      this.state.activeCompanions.sahishna === activeCompanions.sahishna
    ) {
      return;
    }
    this.state.activeCompanions = { ...activeCompanions };
    const anyComp = activeCompanions.aswin || activeCompanions.sahishna;
    if (!anyComp) {
      this.state.setVehiclesOpen = false;
      this.state.draftPlan = null;
      this.state.arrangementSaved = false;
      const solo = buildArrangementPlan(
        this.state.worldKey,
        'solo',
        this.state.selectedVehicleId,
        this.state.vehicles,
        activeCompanions
      );
      if (solo) this.state.currentPlan = solo;
    } else {
      const fallbackArr: TravelArrangementId =
        activeCompanions.aswin && activeCompanions.sahishna ? 'all_one' : 'pair_one';
      const rebuilt =
        buildArrangementPlan(
          this.state.worldKey,
          fallbackArr,
          this.state.selectedVehicleId,
          this.state.vehicles,
          activeCompanions
        ) ??
        buildArrangementPlan(
          this.state.worldKey,
          'solo',
          this.state.selectedVehicleId,
          this.state.vehicles,
          activeCompanions
        );
      if (rebuilt) {
        this.state.currentPlan = rebuilt;
        if (this.state.setVehiclesOpen) {
          this.state.draftPlan = structuredClone(rebuilt);
        }
      }
    }
    this.renderSelection();
  }

  /** Lets Sishna choose whether Sishna or Aswin drives Vehicle 1 (never Sahishna on adult motor vehicles). */
  setPrimaryVehicleDriver(driverId: 'sishna' | 'aswin'): boolean {
    if (!this.state || this.state.currentPlan.groups.length === 0) return false;
    const g0 = this.state.currentPlan.groups[0];
    const veh = this.state.vehicles.find((v) => v.id === g0.vehicleId);
    if (!veh) return false;
    const memberIds = g0.members.map((m) => m.memberId);
    if (!memberIds.includes(driverId)) return false;
    g0.members = assignRolesForGroup(memberIds, veh, driverId);
    this.state.arrangementSaved = true;
    this.callbacks?.onFeedback(
      `🛞 ${MEMBER_METADATA[driverId].name} assigned as ${g0.members[0].seatLabel} of ${veh.name}.`
    );
    this.renderSelection();
    return true;
  }

  /** Places a companion inside Sishna's primary vehicle if a suitable seat is available. */
  assignCompanionToMainVehicle(memberId: 'aswin' | 'sahishna'): boolean {
    if (!this.state || this.state.currentPlan.groups.length === 0) return false;
    const plan = this.state.currentPlan;
    const g0 = plan.groups[0];
    const mainVeh = this.state.vehicles.find((v) => v.id === g0.vehicleId);
    if (!mainVeh) return false;
    if (g0.members.some((m) => m.memberId === memberId)) return true;
    if (g0.members.length >= mainVeh.capacity) {
      this.callbacks?.onFeedback(
        `⚠️ ${mainVeh.name} is full (${g0.members.length}/${mainVeh.capacity} seats). Use FOLLOW MY VEHICLE to assign a separate vehicle!`
      );
      return false;
    }

    // Remove companion from any separate group or waiting list
    plan.waitingCompanions = plan.waitingCompanions.filter((w) => w !== memberId);
    for (let i = plan.groups.length - 1; i >= 1; i--) {
      plan.groups[i].members = plan.groups[i].members.filter((m) => m.memberId !== memberId);
      if (plan.groups[i].members.length === 0) {
        plan.groups.splice(i, 1);
      } else {
        const gv = this.state.vehicles.find((v) => v.id === plan.groups[i].vehicleId);
        if (gv) {
          plan.groups[i].members = assignRolesForGroup(
            plan.groups[i].members.map((m) => m.memberId),
            gv
          );
        }
      }
    }
    plan.groups.forEach((g, idx) => {
      g.vehicleIndex = idx + 1;
    });

    const newIds = [...g0.members.map((m) => m.memberId), memberId];
    g0.members = assignRolesForGroup(newIds, mainVeh);
    this.state.arrangementSaved = true;
    this.callbacks?.onFeedback(`💺 ${MEMBER_METADATA[memberId].name} will ride inside ${mainVeh.name} with Sishna!`);
    this.renderSelection();
    return true;
  }

  /**
   * One-click "FOLLOW MY VEHICLE" (or explicit vehicle choice):
   * Automatically assigns a suitable compatible vehicle from the current world's inventory
   * (or the user-chosen vehicleId) so the companion follows Sishna in a coordinated convoy.
   */
  assignCompanionFollowMyVehicle(memberId: 'aswin' | 'sahishna', explicitVehicleId?: string): boolean {
    if (!this.state || this.state.currentPlan.groups.length === 0) return false;
    const plan = this.state.currentPlan;
    const g0 = plan.groups[0];
    const leadVeh = this.state.vehicles.find((v) => v.id === g0.vehicleId);
    if (!leadVeh) return false;

    // Collect currently used vehicle IDs (excluding any solo group already belonging solely to this companion)
    const usedIds = new Set<string>();
    for (const g of plan.groups) {
      const onlyThisMember = g.members.length === 1 && g.members[0].memberId === memberId;
      if (!onlyThisMember) usedIds.add(g.vehicleId);
    }

    let chosen: TransportVehicleSummary | null = null;
    if (explicitVehicleId) {
      const cand = this.state.vehicles.find((v) => v.id === explicitVehicleId) ?? null;
      if (!cand) return false;
      const check = isVehicleSuitableForMember(cand, memberId, 1, leadVeh);
      if (!check.ok) {
        this.callbacks?.onFeedback(`⚠️ ${check.reason ?? 'Vehicle is not compatible.'}`);
        return false;
      }
      if (usedIds.has(cand.id)) {
        this.callbacks?.onFeedback(`⚠️ ${cand.name} is already assigned to another vehicle in the convoy.`);
        return false;
      }
      chosen = cand;
    } else {
      chosen = pickBestVehicle(
        this.state.vehicles,
        1,
        usedIds,
        memberId === 'sahishna',
        undefined,
        leadVeh
      );
      if (chosen && !isVehicleSuitableForMember(chosen, memberId, 1, leadVeh).ok) {
        // Fallback to any compatible vehicle in domain
        chosen =
          this.state.vehicles.find(
            (v) => !usedIds.has(v.id) && isVehicleSuitableForMember(v, memberId, 1, leadVeh).ok
          ) ?? null;
      }
    }

    if (!chosen) {
      this.callbacks?.onFeedback(
        `⚠️ No separate compatible ${leadVeh.domain} vehicle available for ${MEMBER_METADATA[memberId].name} right now.`
      );
      return false;
    }

    // Remove companion from primary group, other follower groups, or waiting list
    plan.waitingCompanions = plan.waitingCompanions.filter((w) => w !== memberId);
    g0.members = assignRolesForGroup(
      g0.members.map((m) => m.memberId).filter((id) => id !== memberId),
      leadVeh
    );
    for (let i = plan.groups.length - 1; i >= 1; i--) {
      plan.groups[i].members = plan.groups[i].members.filter((m) => m.memberId !== memberId);
      if (plan.groups[i].members.length === 0) {
        plan.groups.splice(i, 1);
      } else {
        const gv = this.state.vehicles.find((v) => v.id === plan.groups[i].vehicleId);
        if (gv) {
          plan.groups[i].members = assignRolesForGroup(
            plan.groups[i].members.map((m) => m.memberId),
            gv
          );
        }
      }
    }

    plan.groups.push({
      vehicleIndex: plan.groups.length + 1,
      vehicleId: chosen.id,
      members: assignRolesForGroup([memberId], chosen),
    });
    plan.groups.forEach((g, idx) => {
      g.vehicleIndex = idx + 1;
    });

    this.state.arrangementSaved = true;
    this.callbacks?.onFeedback(
      `🚘 ${MEMBER_METADATA[memberId].name} assigned to ${chosen.name} — will follow Sishna's ${leadVeh.name} in convoy!`
    );
    this.renderSelection();
    return true;
  }

  openSetVehiclesPanel(): boolean {
    if (!this.state) return false;
    const { aswin, sahishna } = this.state.activeCompanions;
    if (!aswin && !sahishna) return false;

    let seed = structuredClone(this.state.currentPlan);
    const available = getAvailableArrangements(this.state.vehicles, this.state.activeCompanions);
    if (available.length > 0 && !available.some((a) => a.id === seed.arrangementId)) {
      const rebuilt = buildArrangementPlan(
        this.state.worldKey,
        available[0].id,
        this.state.selectedVehicleId,
        this.state.vehicles,
        this.state.activeCompanions
      );
      if (rebuilt) seed = rebuilt;
    }
    this.state.draftPlan = seed;
    this.state.setVehiclesOpen = true;
    this.renderSelection();
    return true;
  }

  selectDraftArrangement(arrangementId: TravelArrangementId): boolean {
    if (!this.state || !this.state.setVehiclesOpen) return false;
    const next = buildArrangementPlan(
      this.state.worldKey,
      arrangementId,
      this.state.selectedVehicleId,
      this.state.vehicles,
      this.state.activeCompanions
    );
    if (!next) return false;
    this.state.draftPlan = next;
    this.renderSelection();
    return true;
  }

  assignDraftGroupVehicle(groupIdx: number, vehicleId: string): boolean {
    if (!this.state || !this.state.draftPlan) return false;
    const group = this.state.draftPlan.groups[groupIdx];
    const vehicle = this.state.vehicles.find((v) => v.id === vehicleId);
    if (!group || !vehicle) return false;
    if (group.members.length > vehicle.capacity) return false;

    const conflict = this.state.draftPlan.groups.find((g, idx) => idx !== groupIdx && g.vehicleId === vehicleId);
    if (conflict) {
      const oldVehicle = this.state.vehicles.find((v) => v.id === group.vehicleId);
      if (!oldVehicle || conflict.members.length > oldVehicle.capacity) {
        this.callbacks?.onFeedback(`⚠️ ${vehicle.name} is already assigned to Vehicle ${conflict.vehicleIndex}.`);
        return false;
      }
      conflict.vehicleId = oldVehicle.id;
      conflict.members = assignRolesForGroup(
        conflict.members.map((m) => m.memberId),
        oldVehicle
      );
    }

    group.vehicleId = vehicle.id;
    group.members = assignRolesForGroup(
      group.members.map((m) => m.memberId),
      vehicle
    );
    this.renderSelection();
    return true;
  }

  closeSetVehiclesPanel(save: boolean): boolean {
    if (!this.state || !this.state.setVehiclesOpen) return false;
    if (save && this.state.draftPlan) {
      const check = validateTravelPlan(this.state.draftPlan, this.state.vehicles);
      if (!check.valid) {
        this.callbacks?.onFeedback(`⚠️ ${check.error ?? 'Invalid vehicle arrangement.'}`);
        return false;
      }
      this.state.currentPlan = structuredClone(this.state.draftPlan);
      this.state.selectedVehicleId = this.state.currentPlan.groups[0]?.vehicleId ?? this.state.selectedVehicleId;
      this.state.arrangementSaved = true;
      this.callbacks?.onFeedback('✅ Travel arrangement saved — click Confirm & Board when ready!');
    }
    this.state.setVehiclesOpen = false;
    this.state.draftPlan = null;
    this.renderSelection();
    return true;
  }

  confirmJourney(): boolean {
    if (!this.state || !this.callbacks) return false;
    const check = validateTravelPlan(this.state.currentPlan, this.state.vehicles);
    if (!check.valid) {
      this.callbacks.onFeedback(`⚠️ ${check.error ?? 'Cannot start journey with this arrangement.'}`);
      return false;
    }
    const plan = structuredClone(this.state.currentPlan);
    const cb = this.callbacks;
    this.closeSelection(false);
    cb.onConfirmJourney(plan);
    return true;
  }

  closeSelection(triggerCancel = false): void {
    const cb = this.callbacks;
    this.previewStudio.unmount();
    this.state = null;
    this.callbacks = null;
    if (this.selectionRoot) {
      this.selectionRoot.innerHTML = '';
    }
    if (triggerCancel) {
      cb?.onCancel();
    }
  }

  getPreviewStudioState() {
    return this.previewStudio.getState();
  }

  updateConvoyHud(hud: ConvoyHudState, callbacks: ConvoyHudCallbacks): void {
    this.hudCallbacks = callbacks;
    const root = this.ensureHudRoot();
    if (hud.phase === 'idle') {
      if (this.lastHudHash !== 'idle') {
        root.innerHTML = '';
        this.lastHudHash = 'idle';
      }
      return;
    }

    const hash = JSON.stringify({
      p: hud.phase,
      s: hud.statusText,
      v: hud.primaryVehicleName,
      spd: Math.round(hud.speedKmh),
      sc: hud.scenicStopActive,
      ic: Boolean(hud.interiorCamActive),
      vm: hud.verticalMode ?? '',
      alt: Math.round(hud.altitudeOrDepthM ?? 0),
      tr: hud.transitInfo
        ? `${hud.transitInfo.currentStationName}|${hud.transitInfo.nextStationName ?? ''}|${hud.transitInfo.destinationStationId}|${hud.transitInfo.atPlatform}|${hud.transitInfo.stopRequested}|${hud.transitInfo.trainViewMode ?? ''}|${hud.transitInfo.exteriorCamAngleLabel ?? ''}|${hud.transitInfo.carriageNumber ?? 1}|${hud.transitInfo.sishnaSeatedInTrain ? 1 : 0}|${hud.transitInfo.sishnaSeatLabel ?? ''}|${hud.transitInfo.nearestSeatLabel ?? ''}|${hud.transitInfo.nearestObjectLabel ?? ''}`
        : '',
      ind: hud.companionIndicators.map((c) => `${c.name}:${c.distanceM ?? 'in'}:${c.waiting}`),
    });
    if (hash === this.lastHudHash) return;
    this.lastHudHash = hash;

    if (hud.phase === 'swimming') {
      root.innerHTML = `
        <div style="position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom,22px));transform:translateX(-50%);pointer-events:auto;width:min(440px,92vw);border-radius:18px;background:linear-gradient(165deg,rgba(10,46,72,0.94),rgba(8,26,48,0.96));backdrop-filter:blur(12px);border:1.5px solid rgba(90,224,255,0.72);box-shadow:0 16px 40px rgba(0,0,0,0.62);color:#eefaff;padding:13px 18px;text-align:center;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;color:#78ecff;text-transform:uppercase;">
            🏊 SWIMMING TO NEAREST SHORE
          </div>
          <div style="font-size:14px;font-weight:700;color:#fff;margin-top:4px;">${escapeHtml(hud.statusText)}</div>
        </div>
      `;
      return;
    }

    if (hud.phase === 'boarding' || hud.phase === 'ready_to_depart') {
      const ready = hud.phase === 'ready_to_depart';
      root.innerHTML = `
        <div style="position:fixed;left:50%;bottom:max(22px,env(safe-area-inset-bottom,22px));transform:translateX(-50%);pointer-events:auto;width:min(480px,92vw);border-radius:20px;background:linear-gradient(165deg,rgba(18,20,46,0.96),rgba(10,12,28,0.97));backdrop-filter:blur(14px);border:1.5px solid rgba(246,210,122,0.72);box-shadow:0 18px 46px rgba(0,0,0,0.68);color:#f5f7ff;padding:15px 18px;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;text-transform:uppercase;">
            ${ready ? 'ALL PASSENGERS SEATED · READY TO DEPART' : 'BOARDING SEQUENCE IN PROGRESS'}
          </div>
          <div style="font-size:15px;font-weight:800;color:#fff;margin-top:4px;">${escapeHtml(hud.statusText)}</div>
          <div style="font-size:12px;color:#c8d4f5;margin-top:4px;line-height:1.4;">${escapeHtml(hud.planSummary)}</div>
          <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap;">
            ${
              ready
                ? `<button id="btn-depart-now" class="interactive" style="flex:1 1 160px;min-height:44px;padding:9px 16px;border-radius:12px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(164,86,232,0.96),rgba(232,126,64,0.95));color:#fff;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 6px 20px rgba(164,86,232,0.36);">🚀 Depart Now</button>`
                : `<div style="flex:1 1 160px;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);font-size:12.5px;font-weight:700;color:#ffe4a8;">🚶 Walking to vehicles…</div>`
            }
            <button id="btn-cancel-boarding" class="interactive" style="min-height:44px;padding:9px 14px;border-radius:12px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.09);color:#e2e8ff;font-size:13px;font-weight:700;cursor:pointer;">Cancel</button>
          </div>
        </div>
      `;
      root.querySelector('#btn-depart-now')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hudCallbacks?.onDepartNow();
      });
      root.querySelector('#btn-cancel-boarding')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.hudCallbacks?.onCancelBoarding();
      });
      return;
    }

    const indicatorsHtml = hud.companionIndicators
      .map((c) => {
        const status = c.waiting
          ? 'Waiting safely'
          : c.inSameVehicle
            ? `In Cabin · ${c.role}`
            : `${c.vehicleName} · ${c.distanceM !== null ? `${c.distanceM}m` : 'Nearby'}`;
        return `<div style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(16,18,40,0.84);border:1px solid rgba(246,210,122,0.42);font-size:11.5px;color:#eef3ff;">
          <span style="font-weight:800;color:#f6d27a;">${escapeHtml(c.name)}</span>
          <span style="color:#c8d5f5;">${escapeHtml(status)}</span>
        </div>`;
      })
      .join('');

    const isSkyTrain = Boolean(hud.transitInfo?.isSkyTrain);
    const trainMode = hud.transitInfo?.trainViewMode ?? (hud.interiorCamActive ? 'interior' : 'exterior');

    const camBtnHtml = isSkyTrain
      ? `<div style="display:inline-flex;align-items:center;gap:4px;padding:2px 4px;border-radius:10px;background:rgba(20,38,78,0.68);border:1px solid rgba(110,230,255,0.48);">
          <button id="btn-train-view-interior" class="interactive" style="min-height:34px;padding:5px 10px;border-radius:8px;border:1px solid ${trainMode === 'interior' ? '#80f0ff' : 'transparent'};background:${trainMode === 'interior' ? 'linear-gradient(135deg,rgba(36,158,218,0.85),rgba(132,72,226,0.85))' : 'rgba(255,255,255,0.06)'};color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">🚶 INTERIOR VIEW</button>
          <button id="btn-train-view-exterior" class="interactive" style="min-height:34px;padding:5px 10px;border-radius:8px;border:1px solid ${trainMode === 'exterior' ? '#80f0ff' : 'transparent'};background:${trainMode === 'exterior' ? 'linear-gradient(135deg,rgba(36,158,218,0.85),rgba(132,72,226,0.85))' : 'rgba(255,255,255,0.06)'};color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">🚆 EXTERIOR VIEW</button>
          ${
            trainMode === 'exterior'
              ? `<button id="btn-train-ext-angle" class="interactive" title="Cycle Exterior Camera Angle" style="min-height:34px;padding:5px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.1);color:#d8f2ff;font-size:11px;font-weight:700;cursor:pointer;">🎥 ${escapeHtml(hud.transitInfo?.exteriorCamAngleLabel ?? 'Rear Follow')}</button>`
              : ''
          }
        </div>`
      : hud.supportsInteriorCam
        ? `<button id="btn-convoy-cam" class="interactive" style="min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid ${hud.interiorCamActive ? '#80e5ff' : 'rgba(255,255,255,0.2)'};background:${hud.interiorCamActive ? 'rgba(34,130,196,0.52)' : 'rgba(255,255,255,0.1)'};color:#fff;font-size:12px;font-weight:700;cursor:pointer;">🎥 ${hud.interiorCamActive ? 'Exterior Cam' : 'Interior Cam'}</button>`
        : '';

    const trainInteriorBarHtml =
      isSkyTrain && trainMode === 'interior'
        ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;padding:6px 11px;border-radius:12px;background:rgba(16,24,52,0.92);border:1px solid rgba(154,120,255,0.55);color:#eef4ff;font-size:11.5px;">
            <span style="font-weight:800;color:#d6b4ff;">Car ${hud.transitInfo?.carriageNumber ?? 1} · ${hud.transitInfo?.sishnaSeatedInTrain ? `Seated (${escapeHtml(hud.transitInfo?.sishnaSeatLabel ?? 'Window')})` : 'Walking Free (WASD)'}</span>
            <button id="btn-train-sit-stand" class="interactive" style="min-height:32px;padding:4px 10px;border-radius:8px;border:1px solid #ffe49c;background:rgba(156,78,236,0.45);color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${hud.transitInfo?.sishnaSeatedInTrain ? '🧍 Stand Up & Walk' : `💺 Sit (${escapeHtml(hud.transitInfo?.nearestSeatLabel ?? 'Seat')})`}</button>
            ${
              hud.transitInfo?.nearestObjectLabel
                ? `<button id="btn-train-interact-obj" class="interactive" style="min-height:32px;padding:4px 10px;border-radius:8px;border:1px solid rgba(120,236,255,0.55);background:rgba(30,136,196,0.36);color:#fff;font-size:11px;font-weight:800;cursor:pointer;">✨ ${escapeHtml(hud.transitInfo.nearestObjectLabel)}</button>`
                : ''
            }
          </div>`
        : '';

    const verticalHtml = hud.verticalMode
      ? `<div style="display:inline-flex;align-items:center;gap:5px;padding:2px 6px;border-radius:10px;background:rgba(34,170,225,0.16);border:1px solid rgba(90,224,255,0.42);">
          <span style="font-size:11px;font-weight:800;color:#8cf0ff;">${hud.verticalMode === 'flight' ? `Alt ${Math.round(hud.altitudeOrDepthM ?? 0)}m` : `Depth ${Math.max(0, Math.round(-(hud.altitudeOrDepthM ?? 0)))}m`}</span>
          <button id="btn-vert-up" class="interactive" style="min-height:32px;padding:4px 8px;border-radius:8px;border:1px solid rgba(140,240,255,0.55);background:rgba(36,168,225,0.34);color:#fff;font-size:11px;font-weight:800;cursor:pointer;">⬆ ${hud.verticalMode === 'flight' ? 'Climb' : 'Ascend'}</button>
          <button id="btn-vert-down" class="interactive" style="min-height:32px;padding:4px 8px;border-radius:8px;border:1px solid rgba(140,240,255,0.55);background:rgba(36,168,225,0.34);color:#fff;font-size:11px;font-weight:800;cursor:pointer;">⬇ ${hud.verticalMode === 'flight' ? 'Descend' : 'Dive'}</button>
        </div>`
      : '';

    const transitHtml = hud.transitInfo
      ? `<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;padding:7px 12px;border-radius:14px;background:linear-gradient(165deg,rgba(12,24,54,0.94),rgba(8,14,34,0.96));backdrop-filter:blur(12px);border:1px solid rgba(90,224,255,0.58);box-shadow:0 10px 26px rgba(0,0,0,0.55);color:#eaf8ff;">
          <span style="font-size:11px;font-weight:900;color:#78ecff;letter-spacing:0.06em;">${escapeHtml(hud.transitInfo.modeLabel)}: ${escapeHtml(hud.transitInfo.currentStationName)}${hud.transitInfo.nextStationName && !hud.transitInfo.atPlatform ? ` → ${escapeHtml(hud.transitInfo.nextStationName)}` : ''} ${hud.transitInfo.atPlatform ? '· 🟢 Doors Open (Platform)' : '· 🚆 Autonomous Transit'}</span>
          ${hud.transitInfo.stations
            .map((st, idx) => {
              const sel = st.id === hud.transitInfo!.destinationStationId;
              const isHere = st.shortName === hud.transitInfo!.currentStationName;
              return `${idx > 0 ? '<span style="opacity:0.45;font-size:10px;">›</span>' : ''}<button type="button" class="interactive btn-transit-dest" data-station-id="${escapeHtml(st.id)}" style="min-height:30px;padding:4px 9px;border-radius:8px;border:1px solid ${sel ? '#ffe7a8' : isHere ? '#78ffbe' : 'rgba(130,228,255,0.38)'};background:${sel ? 'linear-gradient(135deg,rgba(156,78,236,0.92),rgba(36,184,236,0.92))' : isHere ? 'rgba(34,158,92,0.38)' : 'rgba(255,255,255,0.09)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${isHere ? '● ' : ''}${escapeHtml(st.shortName)}</button>`;
            })
            .join('')}
          ${
            !hud.transitInfo.atPlatform
              ? `<button id="btn-transit-stop-next" type="button" class="interactive" style="min-height:30px;padding:4px 9px;border-radius:8px;border:1px solid #ffd87a;background:${hud.transitInfo.stopRequested ? 'rgba(232,162,48,0.55)' : 'rgba(255,216,122,0.18)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${hud.transitInfo.stopRequested ? '🛑 Next Stop Requested' : '🛎️ Stop at Next Station'}</button>`
              : ''
          }
        </div>`
      : '';

    root.innerHTML = `
      <div style="position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom,14px));transform:translateX(-50%);pointer-events:auto;max-width:96vw;display:flex;flex-direction:column;align-items:center;gap:6px;">
        ${transitHtml}
        ${trainInteriorBarHtml}
        ${indicatorsHtml ? `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">${indicatorsHtml}</div>` : ''}
        <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;justify-content:center;padding:8px 12px;border-radius:16px;background:linear-gradient(165deg,rgba(16,18,40,0.92),rgba(10,12,28,0.94));backdrop-filter:blur(12px);border:1px solid rgba(246,210,122,0.52);box-shadow:0 12px 32px rgba(0,0,0,0.55);color:#fff;">
          <span style="font-size:12px;font-weight:800;color:#ffe4a8;padding:0 4px;">${escapeHtml(hud.primaryVehicleName)} · ${Math.round(hud.speedKmh)} km/h</span>
          ${verticalHtml}
          ${camBtnHtml}
          <button id="btn-convoy-scenic" class="interactive" style="min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid ${hud.scenicStopActive ? '#9cf5be' : 'rgba(255,255,255,0.2)'};background:${hud.scenicStopActive ? 'rgba(34,158,92,0.45)' : 'rgba(255,255,255,0.1)'};color:#fff;font-size:12px;font-weight:700;cursor:pointer;">🔭 ${hud.scenicStopActive ? 'Resume' : 'Scenic Stop'}</button>
          <button id="btn-convoy-photo" class="interactive" style="min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.1);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">📸 Photo</button>
          <button id="btn-convoy-chat" class="interactive" style="min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.1);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">💬 Chat</button>
          <button id="btn-convoy-reorg" class="interactive" style="min-height:38px;padding:6px 11px;border-radius:10px;border:1px solid rgba(246,210,122,0.45);background:rgba(246,210,122,0.14);color:#ffe4a8;font-size:12px;font-weight:700;cursor:pointer;">🚘 Plan</button>
          <button id="btn-convoy-exit" class="interactive" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,155,165,0.6);background:rgba(176,46,66,0.75);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">🚪 Exit</button>
        </div>
      </div>
    `;

    root.querySelector('#btn-vert-up')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onVerticalNudge?.(1);
    });
    root.querySelector('#btn-vert-down')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onVerticalNudge?.(-1);
    });
    root.querySelectorAll('.btn-transit-dest').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const stId = (btn as HTMLElement).dataset.stationId;
        if (stId) this.hudCallbacks?.onSelectTransitStation?.(stId);
      });
    });
    root.querySelector('#btn-transit-stop-next')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onRequestIntermediateStop?.();
    });
    root.querySelector('#btn-train-view-interior')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onSetTrainViewMode?.('interior');
    });
    root.querySelector('#btn-train-view-exterior')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onSetTrainViewMode?.('exterior');
    });
    root.querySelector('#btn-train-ext-angle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onCycleTrainExteriorAngle?.();
    });
    root.querySelector('#btn-train-sit-stand')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onTrainToggleSitStand?.();
    });
    root.querySelector('#btn-train-interact-obj')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onTrainInteractObject?.();
    });
    root.querySelector('#btn-convoy-cam')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onToggleInteriorCam?.();
    });
    root.querySelector('#btn-convoy-scenic')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onToggleScenicStop();
    });
    root.querySelector('#btn-convoy-photo')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onGroupPhoto();
    });
    root.querySelector('#btn-convoy-chat')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onGroupChat();
    });
    root.querySelector('#btn-convoy-reorg')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onReorganise();
    });
    root.querySelector('#btn-convoy-exit')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hudCallbacks?.onExitVehicle();
    });
  }

  private renderSelection(): void {
    const root = this.ensureSelectionRoot();
    const st = this.state;
    if (!st) {
      root.innerHTML = '';
      return;
    }

    const { aswin, sahishna } = st.activeCompanions;
    const hasAnyCompanion = aswin || sahishna;
    const totalInvitedParty = 1 + (aswin ? 1 : 0) + (sahishna ? 1 : 0);
    const selectedVehicle = st.vehicles.find((v) => v.id === st.selectedVehicleId) ?? st.vehicles[0];
    const domains = Array.from(new Set(st.vehicles.map((v) => v.domain)));
    const insufficientCapacity =
      hasAnyCompanion && selectedVehicle.capacity < totalInvitedParty && st.currentPlan.groups.length === 1;
    const largerSuggestions = insufficientCapacity
      ? st.vehicles.filter((v) => v.capacity >= totalInvitedParty)
      : [];

    // Left-Side "SET VEHICLES" button (visible ONLY when at least one companion is active)
    const leftSetVehiclesBtnHtml = hasAnyCompanion
      ? `
        <button
          type="button"
          id="btn-set-vehicles"
          class="interactive"
          aria-label="Set Vehicles for Sishna and Companions"
          style="position:fixed;left:max(14px,env(safe-area-inset-left,14px));top:50%;transform:translateY(-50%);pointer-events:auto;z-index:64;min-height:56px;padding:12px 16px;border-radius:18px;border:2px solid #ffe49c;background:linear-gradient(155deg,rgba(148,74,232,0.96),rgba(228,118,58,0.95));color:#ffffff;font-size:13.5px;font-weight:900;letter-spacing:0.06em;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;box-shadow:0 12px 32px rgba(0,0,0,0.6),0 0 22px rgba(246,210,122,0.34);text-align:center;max-width:136px;"
        >
          <span style="font-size:20px;line-height:1;">🚘👥</span>
          <span>SET VEHICLES</span>
          <span style="font-size:10px;font-weight:700;opacity:0.92;letter-spacing:0.02em;">${aswin && sahishna ? '3 Travellers' : '2 Travellers'}</span>
        </button>
      `
      : '';

    const quickModes: Array<{ id: TravelArrangementId; label: string; enabled: boolean }> = [];
    if (aswin && sahishna) {
      quickModes.push(
        { id: 'solo', label: 'Travel Alone', enabled: true },
        { id: 'only_aswin', label: 'Same Vehicle · Aswin', enabled: selectedVehicle.capacity >= 2 },
        { id: 'only_sahishna', label: 'Same Vehicle · Sahishna', enabled: selectedVehicle.capacity >= 2 },
        { id: 'all_one', label: 'Same Vehicle · All 3', enabled: selectedVehicle.capacity >= 3 },
        { id: 'all_separate', label: 'Different Vehicles', enabled: st.vehicles.length >= 3 }
      );
    } else if (aswin) {
      quickModes.push(
        { id: 'solo', label: 'Travel Alone', enabled: true },
        { id: 'pair_one', label: 'Same Vehicle (with Aswin)', enabled: selectedVehicle.capacity >= 2 },
        { id: 'pair_separate', label: 'Different Vehicles', enabled: st.vehicles.length >= 2 }
      );
    } else if (sahishna) {
      quickModes.push(
        { id: 'solo', label: 'Travel Alone', enabled: true },
        { id: 'pair_one', label: 'Same Vehicle (with Sahishna)', enabled: selectedVehicle.capacity >= 2 },
        { id: 'pair_separate', label: 'Different Vehicles', enabled: st.vehicles.length >= 2 }
      );
    }

    // Direct Per-Companion Assignment Rows (In My Vehicle / FOLLOW MY VEHICLE / Any Suitable World Vehicle)
    const activeCompanionList: Array<'aswin' | 'sahishna'> = [];
    if (aswin) activeCompanionList.push('aswin');
    if (sahishna) activeCompanionList.push('sahishna');

    const primaryGroup = st.currentPlan.groups[0];
    const primaryVeh = st.vehicles.find((v) => v.id === primaryGroup?.vehicleId) ?? selectedVehicle;
    const primaryHasOpenSeat = (primaryGroup?.members.length ?? 1) < primaryVeh.capacity;

    const companionRowsHtml = activeCompanionList
      .map((cid) => {
        const meta = MEMBER_METADATA[cid];
        const inPrimary = primaryGroup?.members.some((m) => m.memberId === cid) ?? false;
        const separateGroup = st.currentPlan.groups.find((g, idx) => idx > 0 && g.members.some((m) => m.memberId === cid));
        const separateVeh = separateGroup ? st.vehicles.find((v) => v.id === separateGroup.vehicleId) : null;
        const isWaiting = st.currentPlan.waitingCompanions.includes(cid);

        const usedByOthers = new Set<string>();
        for (const g of st.currentPlan.groups) {
          const onlyThis = g.members.length === 1 && g.members[0].memberId === cid;
          if (!onlyThis) usedByOthers.add(g.vehicleId);
        }

        const compatibleChoices = st.vehicles.filter(
          (v) =>
            !usedByOthers.has(v.id) &&
            areVehicleDomainsCompatible(primaryVeh.domain, v.domain, primaryVeh.kind, v.kind) &&
            isVehicleSuitableForMember(v, cid, 1, primaryVeh).ok
        );

        const statusBadge = inPrimary
          ? `<span style="font-size:10.5px;font-weight:800;color:#9cf5be;">💺 Inside ${escapeHtml(primaryVeh.name)}</span>`
          : separateVeh
            ? `<span style="font-size:10.5px;font-weight:800;color:#78ecff;">🚘 Following in ${escapeHtml(separateVeh.name)}</span>`
            : isWaiting
              ? `<span style="font-size:10.5px;font-weight:800;color:#ffd27a;">⏳ Waiting (Assign a vehicle!)</span>`
              : '';

        const optionsHtml = [
          `<option value="">— Choose Follow Vehicle —</option>`,
          ...compatibleChoices.map(
            (cv) =>
              `<option value="${cv.id}" ${separateVeh?.id === cv.id ? 'selected' : ''}>${escapeHtml(cv.name)} (${cv.capacity} seat${cv.capacity > 1 ? 's' : ''}${cv.kidSafe ? ' · Kid-Safe' : ''})</option>`
          ),
        ].join('');

        const compAssignedVeh = inPrimary ? primaryVeh : separateVeh;
        const compPreviewMini = compAssignedVeh
          ? `<div style="width:46px;height:26px;border-radius:7px;background:rgba(10,12,28,0.75);border:1px solid rgba(255,255,255,0.16);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${buildVehiclePreviewSvg(compAssignedVeh)}</div>`
          : '';

        return `
          <div style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid ${separateVeh ? 'rgba(120,236,255,0.48)' : inPrimary ? 'rgba(156,245,190,0.42)' : 'rgba(255,210,122,0.45)'};">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="display:flex;align-items:center;gap:8px;">
                ${buildMemberAvatarHtml(cid, 28)}
                ${compPreviewMini}
                <div>
                  <div style="font-size:12.5px;font-weight:800;color:#fff;">${escapeHtml(meta.name)}</div>
                  <div>${statusBadge}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button
                  type="button"
                  class="interactive vt-comp-in-main"
                  data-member-id="${cid}"
                  ${inPrimary || !primaryHasOpenSeat ? 'disabled' : ''}
                  style="min-height:32px;padding:4px 9px;border-radius:9px;border:1px solid ${inPrimary ? '#9cf5be' : 'rgba(255,255,255,0.22)'};background:${inPrimary ? 'rgba(34,158,92,0.4)' : 'rgba(255,255,255,0.09)'};color:${inPrimary || primaryHasOpenSeat ? '#fff' : '#8d96b2'};opacity:${!inPrimary && !primaryHasOpenSeat ? '0.48' : '1'};font-size:11px;font-weight:800;cursor:${inPrimary || !primaryHasOpenSeat ? 'not-allowed' : 'pointer'};"
                >💺 In My Vehicle</button>
                <button
                  type="button"
                  class="interactive vt-comp-follow-me"
                  data-member-id="${cid}"
                  style="min-height:32px;padding:4px 10px;border-radius:9px;border:1px solid #78ecff;background:${separateVeh ? 'linear-gradient(135deg,rgba(36,158,218,0.88),rgba(132,72,226,0.88))' : 'rgba(36,168,225,0.28)'};color:#fff;font-size:11px;font-weight:900;cursor:pointer;"
                >🚘 FOLLOW MY VEHICLE</button>
              </div>
            </div>
            ${
              compatibleChoices.length > 0
                ? `<select class="interactive vt-comp-veh-select" data-member-id="${cid}" style="width:100%;min-height:34px;padding:4px 9px;border-radius:9px;border:1px solid rgba(130,228,255,0.34);background:#141834;color:#eef4ff;font-size:11.5px;font-weight:700;cursor:pointer;">${optionsHtml}</select>`
                : ''
            }
          </div>
        `;
      })
      .join('');

    const quickModeHtml =
      quickModes.length > 0
        ? `
          <div style="margin-top:10px;">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#f6d27a;margin-bottom:6px;text-transform:uppercase;">C · COMPANION ASSIGNMENTS (RIDE TOGETHER OR FOLLOW IN CONVOY)</div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
              ${quickModes
                .map((m) => {
                  const active = st.currentPlan.arrangementId === m.id;
                  return `<button
                    type="button"
                    class="interactive vt-quick-mode"
                    data-arrangement-id="${m.id}"
                    ${m.enabled ? '' : 'disabled'}
                    style="min-height:36px;padding:5px 10px;border-radius:10px;border:1px solid ${active ? '#ffe7a8' : 'rgba(255,255,255,0.20)'};background:${active ? 'linear-gradient(135deg,rgba(156,78,236,0.92),rgba(232,126,64,0.90))' : 'rgba(255,255,255,0.08)'};color:${m.enabled ? '#fff' : '#8d96b2'};opacity:${m.enabled ? '1' : '0.52'};font-size:11px;font-weight:800;cursor:${m.enabled ? 'pointer' : 'not-allowed'};"
                  >${escapeHtml(m.label)}</button>`;
                })
                .join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${companionRowsHtml}
            </div>
          </div>
        `
        : '';

    // Section D: Seat & Position Assignment visual diagram for Primary Vehicle
    const primaryHasAswin = primaryGroup?.members.some((m) => m.memberId === 'aswin');
    const primaryHasSishna = primaryGroup?.members.some((m) => m.memberId === 'sishna');
    const currentDriverId = primaryGroup?.members[0]?.memberId ?? 'sishna';

    const seatCardsHtml = primaryVeh.seatLabels
      .map((label, idx) => {
        const occ = primaryGroup?.members.find((m) => m.seatIndex === idx);
        return `
          <div style="padding:7px 9px;border-radius:10px;border:1px solid ${occ ? 'rgba(246,210,122,0.55)' : 'rgba(255,255,255,0.14)'};background:${occ ? 'rgba(156,78,236,0.22)' : 'rgba(255,255,255,0.04)'};display:flex;align-items:center;justify-content:space-between;gap:6px;flex:1 1 130px;">
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:800;color:#f6d27a;text-transform:uppercase;">${escapeHtml(label)}</div>
              <div style="font-size:12px;font-weight:800;color:${occ ? '#fff' : '#8e9ab8'};">${occ ? escapeHtml(MEMBER_METADATA[occ.memberId].name) : 'Open Seat'}</div>
            </div>
            ${occ ? buildMemberAvatarHtml(occ.memberId, 24) : '<span style="font-size:12px;opacity:0.4;">💺</span>'}
          </div>
        `;
      })
      .join('');

    const driverToggleHtml =
      primaryHasAswin && primaryHasSishna
        ? `
          <div style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:11px;font-weight:700;color:#c9d6f8;">Choose Driver:</span>
            <button type="button" class="interactive vt-set-driver" data-driver-id="sishna" style="min-height:32px;padding:4px 10px;border-radius:9px;border:1px solid ${currentDriverId === 'sishna' ? '#ffe49c' : 'rgba(255,255,255,0.2)'};background:${currentDriverId === 'sishna' ? 'rgba(156,78,236,0.65)' : 'rgba(255,255,255,0.08)'};color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">Sishna Drives</button>
            <button type="button" class="interactive vt-set-driver" data-driver-id="aswin" style="min-height:32px;padding:4px 10px;border-radius:9px;border:1px solid ${currentDriverId === 'aswin' ? '#ffe49c' : 'rgba(255,255,255,0.2)'};background:${currentDriverId === 'aswin' ? 'rgba(54,142,226,0.65)' : 'rgba(255,255,255,0.08)'};color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">Aswin Drives (Sishna Passenger)</button>
          </div>
        `
        : '';

    const capacityWarningHtml = insufficientCapacity
      ? `
        <div id="vehicle-capacity-warning" style="margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(235,148,46,0.16);border:1px solid rgba(255,204,112,0.55);color:#ffe7be;font-size:12px;line-height:1.45;">
          <strong>Passenger Limit:</strong> ${escapeHtml(selectedVehicle.name)} seats ${selectedVehicle.capacity}, while ${totalInvitedParty} travellers are active.
          ${
            largerSuggestions.length > 0
              ? `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                  <span>Try larger:</span>
                  ${largerSuggestions
                    .map(
                      (lv) => `<button type="button" class="interactive vt-pick-vehicle" data-vehicle-id="${lv.id}" style="min-height:32px;padding:4px 10px;border-radius:8px;border:1px solid #ffe49c;background:rgba(246,210,122,0.2);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">${escapeHtml(lv.name)} (${lv.capacity} seats)</button>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `
      : '';

    const statusBadgeColor = (s: TransportVehicleSummary['status']) => {
      if (s === 'Active' || s === 'In Use') return '#9cf5be';
      if (s === 'Assigned' || s === 'Following') return '#ffe49c';
      if (s === 'Returning' || s === 'Parked') return '#90d8ff';
      if (s === 'Unavailable') return '#ff9ca8';
      return '#cbd5f5';
    };

    const availableBuckets = Array.from(new Set(st.vehicles.map((v) => v.categoryBucket)));
    const activeFilter =
      st.activeCategoryFilter !== 'All' && availableBuckets.includes(st.activeCategoryFilter)
        ? st.activeCategoryFilter
        : 'All';
    const filteredVehicles =
      activeFilter === 'All'
        ? st.vehicles
        : st.vehicles.filter((v) => v.categoryBucket === activeFilter);

    const categoryTabsHtml =
      availableBuckets.length > 1
        ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
            ${(['All', ...availableBuckets] as Array<'All' | VehicleCategoryBucket>)
              .map((cat) => {
                const isAct = cat === activeFilter;
                const count = cat === 'All' ? st.vehicles.length : st.vehicles.filter((v) => v.categoryBucket === cat).length;
                return `<button type="button" class="interactive vt-cat-tab" data-cat="${escapeHtml(cat)}" style="min-height:32px;padding:4px 10px;border-radius:999px;border:1px solid ${isAct ? '#ffe49c' : 'rgba(255,255,255,0.18)'};background:${isAct ? 'linear-gradient(135deg,rgba(156,78,236,0.88),rgba(232,126,64,0.84))' : 'rgba(255,255,255,0.06)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${escapeHtml(cat)} (${count})</button>`;
              })
              .join('')}
          </div>`
        : '';

    const vehicleCardsHtml = filteredVehicles
      .map((v) => {
        const isSelected = v.id === selectedVehicle.id;
        const sc = statusBadgeColor(v.status);
        return `
          <div
            style="display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:14px;border:1.5px solid ${isSelected ? '#ffe49c' : 'rgba(255,255,255,0.14)'};background:${isSelected ? 'linear-gradient(135deg,rgba(146,84,224,0.34),rgba(232,144,72,0.28))' : 'rgba(255,255,255,0.05)'};color:#fff;flex:1 1 196px;min-width:186px;box-shadow:${isSelected ? '0 0 18px rgba(246,210,122,0.22)' : 'none'};"
          >
            <button
              type="button"
              class="interactive vt-pick-vehicle"
              data-vehicle-id="${v.id}"
              style="display:flex;align-items:center;gap:9px;width:100%;text-align:left;background:none;border:none;color:inherit;cursor:pointer;padding:0;"
            >
              <div style="flex-shrink:0;width:68px;height:40px;border-radius:10px;background:radial-gradient(circle at 50% 45%,rgba(44,58,118,0.55),rgba(10,12,28,0.88));border:1px solid ${isSelected ? 'rgba(255,228,156,0.55)' : 'rgba(255,255,255,0.16)'};display:flex;align-items:center;justify-content:center;">
                ${buildVehiclePreviewSvg(v)}
              </div>
              <div style="min-width:0;flex:1;">
                <div style="font-size:12.5px;font-weight:800;color:#fff;line-height:1.2;">${escapeHtml(v.name)}</div>
                <div style="font-size:10.5px;color:#c9d6f8;margin-top:2px;">
                  ${getDomainIcon(v.domain)} ${escapeHtml(v.categoryLabel)} · ${v.capacity} Seat${v.capacity > 1 ? 's' : ''}
                </div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:2px;">
                  <span style="font-size:10px;font-weight:800;color:${sc};">● ${escapeHtml(v.status)}</span>
                  ${v.kidSafe ? '<span style="font-size:9.5px;font-weight:800;color:#9cf5be;background:rgba(36,158,92,0.24);padding:0 5px;border-radius:999px;">Kid-Safe</span>' : ''}
                </div>
              </div>
            </button>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-top:4px;border-top:1px solid rgba(255,255,255,0.08);">
              <span style="font-size:10px;color:#aebce4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(v.categoryBucket)}</span>
              <button
                type="button"
                class="interactive vt-call-vehicle"
                data-vehicle-id="${v.id}"
                title="Call ${escapeHtml(v.name)} to Sishna"
                style="flex-shrink:0;min-height:28px;padding:3px 10px;border-radius:8px;border:1px solid rgba(246,210,122,0.52);background:rgba(246,210,122,0.18);color:#ffe4a8;font-size:10.5px;font-weight:800;cursor:pointer;"
              >📍 Call</button>
            </div>
          </div>
        `;
      })
      .join('');

    const planSummaryText = formatPlanSummary(st.currentPlan, st.vehicles);
    const selectedStatusColor = statusBadgeColor(selectedVehicle.status);

    const setVehiclesPanelHtml =
      st.setVehiclesOpen && st.draftPlan
        ? this.buildSetVehiclesPanelHtml(st.draftPlan, st.vehicles, st.activeCompanions)
        : '';

    root.innerHTML = `
      <div
        id="vehicle-selection-backdrop"
        class="interactive"
        style="position:fixed;inset:0;background:rgba(8,10,24,0.68);backdrop-filter:blur(9px);pointer-events:auto;display:flex;align-items:center;justify-content:center;padding:12px 12px 12px ${hasAnyCompanion ? 'min(156px, 22vw)' : '12px'};"
      >
        ${leftSetVehiclesBtnHtml}

        <div
          id="vehicle-selection-card"
          class="interactive"
          style="width:min(960px,96vw);max-height:92dvh;overflow-y:auto;border-radius:24px;background:linear-gradient(165deg,rgba(18,22,48,0.97),rgba(10,12,28,0.98));border:2px solid rgba(246,210,122,0.68);box-shadow:0 24px 64px rgba(0,0,0,0.78);color:#f5f7ff;padding:15px 18px;"
        >
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.12);">
            <div>
              <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;">PERSONAL VEHICLE MANAGER · ${escapeHtml(getWorldDisplayName(st.worldKey).toUpperCase())}</div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px;">
                <span style="font-size:19px;font-weight:900;color:#fff;">${escapeHtml(selectedVehicle.name)}</span>
                <span style="font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:999px;background:rgba(255,255,255,0.1);color:${selectedStatusColor};border:1px solid ${selectedStatusColor}55;">● ${escapeHtml(selectedVehicle.status)}</span>
                <span style="font-size:10.5px;font-weight:800;padding:2px 9px;border-radius:999px;background:rgba(246,210,122,0.16);color:#ffe4a8;">${getDomainIcon(selectedVehicle.domain)} ${escapeHtml(selectedVehicle.categoryBucket)} · ${selectedVehicle.capacity} Seat${selectedVehicle.capacity > 1 ? 's' : ''}</span>
              </div>
            </div>
            <button type="button" id="btn-close-vehicle-x" class="interactive" aria-label="Close vehicle manager" style="min-width:40px;min-height:40px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">✕</button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-top:12px;align-items:start;">
            <!-- LEFT COLUMN: LIVE INTERACTIVE 3D VEHICLE SHOWROOM -->
            <div style="display:flex;flex-direction:column;gap:9px;">
              <div style="position:relative;width:100%;height:230px;border-radius:18px;overflow:hidden;border:1.5px solid rgba(114,220,255,0.42);background:radial-gradient(circle at 50% 35%,#1a234d,#0b0f24);box-shadow:inset 0 0 36px rgba(0,0,0,0.55);">
                <canvas id="vehicle-3d-preview-canvas" style="width:100%;height:100%;display:block;cursor:grab;touch-action:none;"></canvas>
                <div style="position:absolute;left:10px;top:10px;padding:3px 9px;border-radius:999px;background:rgba(10,14,32,0.78);border:1px solid rgba(246,210,122,0.45);font-size:10px;font-weight:800;color:#ffe4a8;pointer-events:none;">
                  🔄 Drag to Rotate 360° · Scroll to Zoom
                </div>
                <div style="position:absolute;right:10px;top:10px;display:flex;gap:4px;">
                  <button type="button" id="btn-preview-zoom-in" class="interactive" title="Zoom In" style="width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">+</button>
                  <button type="button" id="btn-preview-zoom-out" class="interactive" title="Zoom Out" style="width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#fff;font-size:14px;font-weight:900;cursor:pointer;">−</button>
                </div>
                <div style="position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-wrap:wrap;gap:4px;justify-content:center;">
                  <button type="button" class="interactive vt-cam-preset" data-preset="three_quarter" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#eef4ff;font-size:10.5px;font-weight:800;cursor:pointer;">3/4</button>
                  <button type="button" class="interactive vt-cam-preset" data-preset="front" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#eef4ff;font-size:10.5px;font-weight:800;cursor:pointer;">Front</button>
                  <button type="button" class="interactive vt-cam-preset" data-preset="side" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#eef4ff;font-size:10.5px;font-weight:800;cursor:pointer;">Side</button>
                  <button type="button" class="interactive vt-cam-preset" data-preset="rear" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#eef4ff;font-size:10.5px;font-weight:800;cursor:pointer;">Rear</button>
                  ${selectedVehicle.supportsInteriorCam ? `<button type="button" class="interactive vt-cam-preset" data-preset="interior" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(114,220,255,0.52);background:rgba(28,118,176,0.68);color:#fff;font-size:10.5px;font-weight:800;cursor:pointer;">💺 Interior</button>` : ''}
                  <button type="button" id="btn-preview-doors" class="interactive" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(246,210,122,0.5);background:rgba(246,210,122,0.2);color:#ffe4a8;font-size:10.5px;font-weight:800;cursor:pointer;">🚪 Doors</button>
                  <button type="button" id="btn-preview-spin" class="interactive" style="padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.24);background:rgba(10,14,32,0.82);color:#d7e4ff;font-size:10.5px;font-weight:800;cursor:pointer;">⟳ Spin</button>
                </div>
              </div>

              <div style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);font-size:12px;color:#d6e2ff;line-height:1.45;">
                <div style="font-weight:800;color:#ffe4a8;margin-bottom:3px;">${escapeHtml(selectedVehicle.categoryLabel)} · Available in ${escapeHtml(getWorldDisplayName(st.worldKey))}</div>
                <div>${escapeHtml(selectedVehicle.description)}</div>
                <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px;">
                  <button type="button" class="interactive vt-call-vehicle" data-vehicle-id="${selectedVehicle.id}" style="min-height:36px;padding:5px 12px;border-radius:10px;border:1px solid rgba(246,210,122,0.6);background:rgba(246,210,122,0.18);color:#ffe4a8;font-size:12px;font-weight:800;cursor:pointer;">📍 Call Vehicle Here</button>
                </div>
              </div>

              <div id="vehicle-seat-assignment" style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.05);border:1px solid ${st.arrangementSaved ? '#9cf5be' : 'rgba(246,210,122,0.34)'};">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:${st.arrangementSaved ? '#9cf5be' : '#f6d27a'};text-transform:uppercase;">
                    SEATING ARRANGEMENT · ${escapeHtml(primaryVeh.name)}
                  </span>
                  <span style="font-size:11px;color:#c7d3f5;">${primaryGroup?.members.length ?? 1}/${primaryVeh.capacity} Seated</span>
                </div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                  ${seatCardsHtml}
                </div>
                ${driverToggleHtml}
                <div style="font-size:11px;color:#aebce4;margin-top:7px;">${escapeHtml(planSummaryText)}</div>
              </div>
            </div>

            <!-- RIGHT COLUMN: WORLD-FILTERED VISUAL VEHICLE CARDS & COMPANION ASSIGNMENTS -->
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div>
                <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#c9d6f8;margin-bottom:6px;text-transform:uppercase;">WORLD VEHICLES (${st.vehicles.length} AVAILABLE IN ${escapeHtml(getWorldDisplayName(st.worldKey).toUpperCase())})</div>
                ${categoryTabsHtml}
                <div style="display:flex;flex-wrap:wrap;gap:7px;max-height:290px;overflow-y:auto;padding-right:3px;">
                  ${vehicleCardsHtml}
                </div>
              </div>

              ${quickModeHtml}
              ${capacityWarningHtml}
            </div>
          </div>

          <div style="margin-top:13px;display:flex;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);">
            <button
              type="button"
              id="btn-confirm-journey"
              class="interactive"
              style="flex:1 1 190px;min-height:46px;padding:10px 16px;border-radius:14px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(164,86,232,0.96),rgba(232,126,64,0.95));color:#fff;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 8px 24px rgba(164,86,232,0.38);"
            >✨ Select &amp; Board Vehicle</button>
            <button
              type="button"
              id="btn-return-vehicles"
              class="interactive"
              style="min-height:46px;padding:10px 13px;border-radius:14px;border:1px solid rgba(144,216,255,0.45);background:rgba(44,116,178,0.28);color:#d8f0ff;font-size:12.5px;font-weight:800;cursor:pointer;"
            >🅿️ Return Parked</button>
            <button
              type="button"
              id="btn-cancel-vehicle-selection"
              class="interactive"
              style="min-height:46px;padding:10px 14px;border-radius:14px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.09);color:#e4ebff;font-size:13px;font-weight:700;cursor:pointer;"
            >Close</button>
          </div>
        </div>

        ${setVehiclesPanelHtml}
      </div>
    `;

    this.bindSelectionEvents(root);

    // Mount live interactive 3D showroom preview for the selected vehicle
    const previewCanvas = root.querySelector<HTMLCanvasElement>('#vehicle-3d-preview-canvas');
    if (previewCanvas) {
      this.previewStudio.mount(previewCanvas, selectedVehicle);
    }
  }

  private buildSetVehiclesPanelHtml(
    draft: TravelPlan,
    vehicles: TransportVehicleSummary[],
    active: ActiveCompanionFlags
  ): string {
    const arrangements = getAvailableArrangements(vehicles, active);

    const arrBtnsHtml = arrangements
      .map((a) => {
        const isCurrent = draft.arrangementId === a.id;
        return `
          <button
            type="button"
            class="interactive sv-arrangement-btn"
            data-sv-arrangement="${a.id}"
            style="width:100%;text-align:left;padding:9px 12px;border-radius:12px;border:1.5px solid ${isCurrent ? '#ffe49c' : 'rgba(255,255,255,0.16)'};background:${isCurrent ? 'linear-gradient(135deg,rgba(156,78,236,0.42),rgba(232,126,64,0.34))' : 'rgba(255,255,255,0.05)'};color:#fff;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:48px;"
          >
            <span style="width:28px;height:28px;border-radius:8px;background:${isCurrent ? '#f6d27a' : 'rgba(255,255,255,0.12)'};color:${isCurrent ? '#14162e' : '#fff'};font-size:13px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${a.code}</span>
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:800;color:#fff;">${escapeHtml(a.title)}</div>
              <div style="font-size:11px;color:#cdd8f8;margin-top:1px;">${escapeHtml(a.subtitle)}</div>
            </div>
          </button>
        `;
      })
      .join('');

    const groupsHtml = draft.groups
      .map((g, idx) => {
        const veh = vehicles.find((v) => v.id === g.vehicleId);
        const compatibleVehicles = vehicles.filter((v) => v.capacity >= g.members.length);
        const optionsHtml = compatibleVehicles
          .map(
            (cv) => `<option value="${cv.id}" ${cv.id === g.vehicleId ? 'selected' : ''}>${escapeHtml(cv.name)} (${cv.capacity} seat${cv.capacity > 1 ? 's' : ''}${cv.kidSafe ? ' · Kid-Safe' : ''})</option>`
          )
          .join('');

        const membersRowsHtml = g.members
          .map(
            (m) => `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,0.06);">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  ${buildMemberAvatarHtml(m.memberId, 32)}
                  <div>
                    <div style="font-size:13px;font-weight:800;color:#fff;">${escapeHtml(MEMBER_METADATA[m.memberId].name)}</div>
                    <div style="font-size:10.5px;color:#b8c7ee;">${escapeHtml(m.seatLabel)}</div>
                  </div>
                </div>
                <span style="font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;background:rgba(246,210,122,0.18);border:1px solid rgba(246,210,122,0.45);color:#ffe4a8;white-space:nowrap;">${escapeHtml(m.role)}</span>
              </div>
            `
          )
          .join('');

        return `
          <div style="padding:11px 12px;border-radius:15px;background:rgba(255,255,255,0.05);border:1px solid rgba(246,210,122,0.34);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
              <strong style="font-size:13px;color:#f6d27a;">Vehicle ${g.vehicleIndex}</strong>
              <span style="font-size:11px;color:#c7d4f6;">Capacity: ${g.members.length}/${veh?.capacity ?? '?'}</span>
            </div>
            <select
              class="interactive sv-vehicle-select"
              data-group-idx="${idx}"
              style="width:100%;min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:#151836;color:#ffffff;font-size:12.5px;font-weight:700;margin-bottom:8px;cursor:pointer;"
            >
              ${optionsHtml}
            </select>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${membersRowsHtml}
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div
        id="set-vehicles-modal-backdrop"
        class="interactive"
        style="position:fixed;inset:0;z-index:68;background:rgba(6,8,20,0.78);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;"
      >
        <div
          id="set-vehicles-panel"
          class="interactive"
          style="width:min(540px,95vw);max-height:90dvh;overflow-y:auto;border-radius:24px;background:linear-gradient(165deg,rgba(22,20,52,0.98),rgba(11,13,32,0.99));border:2px solid #f6d27a;box-shadow:0 24px 64px rgba(0,0,0,0.78);color:#fff;padding:18px;"
        >
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid rgba(255,255,255,0.14);">
            <div>
              <div style="font-size:10.5px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;">COMPANION VEHICLE ASSIGNMENT</div>
              <div style="font-size:18px;font-weight:900;color:#fff;margin-top:2px;">🚘 Set Vehicles &amp; Seating</div>
            </div>
            <button type="button" id="btn-sv-close-x" class="interactive" style="min-width:40px;min-height:40px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-size:14px;font-weight:700;cursor:pointer;">✕</button>
          </div>

          <div style="margin-top:12px;">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#c9d6f8;margin-bottom:6px;text-transform:uppercase;">SAME VEHICLE OR DIFFERENT VEHICLES</div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${arrBtnsHtml}
            </div>
          </div>

          <div style="margin-top:14px;">
            <div style="font-size:10.5px;font-weight:800;letter-spacing:0.1em;color:#c9d6f8;margin-bottom:6px;text-transform:uppercase;">ASSIGNED VEHICLES &amp; ROLES</div>
            <div style="display:flex;flex-direction:column;gap:9px;">
              ${groupsHtml}
            </div>
          </div>

          <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
            <button
              type="button"
              id="btn-save-arrangement"
              class="interactive"
              style="flex:1 1 180px;min-height:46px;padding:10px 16px;border-radius:14px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(44,178,108,0.95),rgba(28,136,158,0.95));color:#fff;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 8px 22px rgba(44,178,108,0.34);"
            >✓ SAVE ARRANGEMENT</button>
            <button
              type="button"
              id="btn-cancel-arrangement"
              class="interactive"
              style="min-height:46px;padding:10px 16px;border-radius:14px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.09);color:#e4ebff;font-size:13.5px;font-weight:700;cursor:pointer;"
            >CANCEL</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindSelectionEvents(root: HTMLDivElement): void {
    root.querySelector('#btn-set-vehicles')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openSetVehiclesPanel();
    });

    root.querySelector('#btn-close-vehicle-x')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSelection(true);
    });
    root.querySelector('#btn-cancel-vehicle-selection')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSelection(true);
    });
    root.querySelector('#btn-confirm-journey')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.confirmJourney();
    });
    root.querySelector('#btn-return-vehicles')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks?.onReturnVehicles?.();
      this.closeSelection(false);
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-cat-tab').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.state) return;
        const cat = (btn.dataset.cat ?? 'All') as VehicleCategoryBucket | 'All';
        this.state.activeCategoryFilter = cat;
        this.renderSelection();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-cam-preset').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const preset = btn.dataset.preset as PreviewCameraPreset | undefined;
        if (preset) this.previewStudio.setCameraPreset(preset);
      });
    });

    root.querySelector('#btn-preview-zoom-in')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.previewStudio.nudgeZoom(-0.18);
    });
    root.querySelector('#btn-preview-zoom-out')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.previewStudio.nudgeZoom(0.18);
    });
    root.querySelector('#btn-preview-doors')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = this.previewStudio.toggleDoors();
      this.callbacks?.onFeedback(open ? '🚪 Doors / canopy opened for interior inspection.' : '🚪 Doors / canopy closed.');
    });
    root.querySelector('#btn-preview-spin')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.previewStudio.toggleAutoRotate();
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-call-vehicle').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vid = btn.dataset.vehicleId;
        if (vid) {
          this.callbacks?.onCallVehicle?.(vid);
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-set-driver').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const did = btn.dataset.driverId as 'sishna' | 'aswin' | undefined;
        if (did) this.setPrimaryVehicleDriver(did);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-pick-vehicle').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.state) return;
        const vid = btn.dataset.vehicleId;
        if (!vid) return;
        const veh = this.state.vehicles.find((v) => v.id === vid);
        if (!veh) return;
        this.state.selectedVehicleId = vid;
        this.state.arrangementSaved = false;

        const { aswin, sahishna } = this.state.activeCompanions;
        let rebuilt: TravelPlan | null = null;
        if (aswin && sahishna) {
          if (veh.capacity >= 3) {
            rebuilt = buildArrangementPlan(this.state.worldKey, 'all_one', vid, this.state.vehicles, this.state.activeCompanions);
          } else if (veh.capacity === 2) {
            rebuilt =
              buildArrangementPlan(this.state.worldKey, 'sishna_aswin_plus_sahishna', vid, this.state.vehicles, this.state.activeCompanions) ??
              buildArrangementPlan(this.state.worldKey, 'only_aswin', vid, this.state.vehicles, this.state.activeCompanions);
          } else {
            rebuilt =
              buildArrangementPlan(this.state.worldKey, 'all_separate', vid, this.state.vehicles, this.state.activeCompanions) ??
              buildArrangementPlan(this.state.worldKey, 'sishna_plus_aswin_sahishna', vid, this.state.vehicles, this.state.activeCompanions) ??
              buildArrangementPlan(this.state.worldKey, 'solo', vid, this.state.vehicles, this.state.activeCompanions);
          }
        } else if (aswin || sahishna) {
          rebuilt =
            veh.capacity >= 2
              ? buildArrangementPlan(this.state.worldKey, 'pair_one', vid, this.state.vehicles, this.state.activeCompanions)
              : (buildArrangementPlan(this.state.worldKey, 'pair_separate', vid, this.state.vehicles, this.state.activeCompanions) ??
                buildArrangementPlan(this.state.worldKey, 'solo', vid, this.state.vehicles, this.state.activeCompanions));
        } else {
          rebuilt = buildArrangementPlan(this.state.worldKey, 'solo', vid, this.state.vehicles, this.state.activeCompanions);
        }
        if (rebuilt) this.state.currentPlan = rebuilt;
        this.renderSelection();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-comp-in-main').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = btn.dataset.memberId as 'aswin' | 'sahishna' | undefined;
        if (mid) this.assignCompanionToMainVehicle(mid);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-comp-follow-me').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = btn.dataset.memberId as 'aswin' | 'sahishna' | undefined;
        if (mid) this.assignCompanionFollowMyVehicle(mid);
      });
    });

    root.querySelectorAll<HTMLSelectElement>('.vt-comp-veh-select').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        e.stopPropagation();
        const mid = sel.dataset.memberId as 'aswin' | 'sahishna' | undefined;
        if (mid && sel.value) {
          this.assignCompanionFollowMyVehicle(mid, sel.value);
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.vt-quick-mode').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.state) return;
        const arrId = btn.dataset.arrangementId as TravelArrangementId | undefined;
        if (!arrId) return;
        const rebuilt = buildArrangementPlan(
          this.state.worldKey,
          arrId,
          this.state.selectedVehicleId,
          this.state.vehicles,
          this.state.activeCompanions
        );
        if (rebuilt) {
          this.state.currentPlan = rebuilt;
          this.state.arrangementSaved = false;
          this.renderSelection();
        }
      });
    });

    root.querySelector('#btn-sv-close-x')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSetVehiclesPanel(false);
    });
    root.querySelector('#btn-cancel-arrangement')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSetVehiclesPanel(false);
    });
    root.querySelector('#btn-save-arrangement')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeSetVehiclesPanel(true);
    });
    root.querySelectorAll<HTMLButtonElement>('.sv-arrangement-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const arrId = btn.dataset.svArrangement as TravelArrangementId | undefined;
        if (arrId) this.selectDraftArrangement(arrId);
      });
    });
    root.querySelectorAll<HTMLSelectElement>('.sv-vehicle-select').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        e.stopPropagation();
        const idx = Number(sel.dataset.groupIdx);
        if (!Number.isNaN(idx)) {
          this.assignDraftGroupVehicle(idx, sel.value);
        }
      });
    });
  }

  dispose(): void {
    this.closeSelection(false);
    this.previewStudio.dispose();
    if (this.personalBtnRoot) {
      this.personalBtnRoot.remove();
      this.personalBtnRoot = null;
    }
    if (this.selectionRoot) {
      this.selectionRoot.remove();
      this.selectionRoot = null;
    }
    if (this.hudRoot) {
      this.hudRoot.remove();
      this.hudRoot = null;
    }
  }
}
