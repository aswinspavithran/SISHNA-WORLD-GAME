/**
 * Shared Responsive HUD Layout Manager for SISHNA-WORLD.
 *
 * Provides one unified set of edge-anchored, safe-area-aware HUD containers
 * so every left-side button, right-side button, and top-right utility control
 * automatically aligns with equal spacing, consistent dimensions, zero overlap,
 * and zero empty gaps when individual buttons are hidden.
 */

export type LeftRailSlotId =
  | 'hud-slot-personal-vehicle'
  | 'hud-slot-companion-animations'
  | 'hud-slot-walk-together'
  | 'hud-slot-wardrobe'
  | 'hud-slot-birthday-celebration'
  | 'hud-slot-birthday-surprise'
  | 'hud-slot-companion-phone';

export type RightRailSlotId =
  | 'hud-slot-auto-mode'
  | 'hud-slot-birthday-letter';

export type TopRightUtilSlotId = 'hud-slot-fullscreen';

export type HudSlotId = LeftRailSlotId | RightRailSlotId | TopRightUtilSlotId;

const LEFT_SLOT_ORDER: LeftRailSlotId[] = [
  'hud-slot-personal-vehicle',
  'hud-slot-companion-animations',
  'hud-slot-walk-together',
  'hud-slot-wardrobe',
  'hud-slot-birthday-celebration',
  'hud-slot-birthday-surprise',
  'hud-slot-companion-phone',
];

const RIGHT_SLOT_ORDER: RightRailSlotId[] = [
  'hud-slot-auto-mode',
  'hud-slot-birthday-letter',
];

const TOP_RIGHT_SLOT_ORDER: TopRightUtilSlotId[] = ['hud-slot-fullscreen'];

function ensureRailContainer(
  id: string,
  className: string,
  slotIds: readonly string[],
  ariaLabel: string
): HTMLDivElement {
  let rail = document.getElementById(id) as HTMLDivElement | null;
  if (!rail) {
    rail = document.createElement('div');
    rail.id = id;
    rail.className = className;
    rail.setAttribute('role', 'region');
    rail.setAttribute('aria-label', ariaLabel);
    document.body.appendChild(rail);
  }
  slotIds.forEach((slotId, index) => {
    let slot = document.getElementById(slotId) as HTMLDivElement | null;
    if (!slot) {
      slot = document.createElement('div');
      slot.id = slotId;
      slot.className = 'hud-rail-slot';
      slot.style.order = String(index + 1);
      rail!.appendChild(slot);
    } else if (slot.parentElement !== rail) {
      slot.style.order = String(index + 1);
      rail!.appendChild(slot);
    }
  });
  return rail;
}

/** Ensures all shared HUD dock containers and ordered slots exist in document.body. */
export function ensureSharedHudLayout(): {
  leftRail: HTMLDivElement;
  rightRail: HTMLDivElement;
  topRightUtils: HTMLDivElement;
} {
  const leftRail = ensureRailContainer(
    'hud-left-rail',
    'hud-side-rail hud-left-rail',
    LEFT_SLOT_ORDER,
    'Left Game Controls'
  );
  const rightRail = ensureRailContainer(
    'hud-right-rail',
    'hud-side-rail hud-right-rail',
    RIGHT_SLOT_ORDER,
    'Right Game Controls'
  );
  const topRightUtils = ensureRailContainer(
    'hud-top-right-utils',
    'hud-top-right-utils',
    TOP_RIGHT_SLOT_ORDER,
    'Top Right Utility Controls'
  );
  return { leftRail, rightRail, topRightUtils };
}

/** Returns the ordered slot element for a specific HUD control. */
export function getHudSlot(slotId: HudSlotId): HTMLDivElement {
  ensureSharedHudLayout();
  const slot = document.getElementById(slotId) as HTMLDivElement | null;
  if (!slot) {
    const fallback = document.createElement('div');
    fallback.id = slotId;
    fallback.className = 'hud-rail-slot';
    document.body.appendChild(fallback);
    return fallback;
  }
  return slot;
}

/** Clears a specific HUD slot so `:empty` collapses it with zero layout gap. */
export function clearHudSlot(slotId: HudSlotId): void {
  const slot = document.getElementById(slotId);
  if (slot && slot.innerHTML !== '') {
    slot.innerHTML = '';
  }
}

/** Updates body layout context classes (e.g., whether the upper-right minimap is visible). */
export function setHudLayoutContext(opts: {
  inPlayableWorld: boolean;
  minimapVisible?: boolean;
}): void {
  document.body.classList.toggle('in-playable-world', opts.inPlayableWorld);
  document.body.classList.toggle(
    'world-minimap-active',
    opts.minimapVisible ?? opts.inPlayableWorld
  );
  if (opts.inPlayableWorld) {
    // Clear lobby-only birthday rail slots when inside a playable world
    clearHudSlot('hud-slot-birthday-celebration');
    clearHudSlot('hud-slot-birthday-surprise');
  }
}
