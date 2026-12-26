import type {
  CarnivalHUDState,
  CarnivalMiniGameId,
  CarnivalModalKind,
  CarnivalSpawnLocation,
} from './carnivalTypes';

export interface CarnivalUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onCollectTicketPass(): void;
  onOrderTreat(treatName: string): void;
  onPickSouvenir(souvenirName: string): void;
  onPlayGame(game: CarnivalMiniGameId): void;
  onRedeemPrize(prizeName: string, cost: number): void;
  onExitRideOrView(): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: CarnivalSpawnLocation): void;
  onAerialWalkToDest(destId: CarnivalSpawnLocation): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MINI_GAME_META: Record<
  CarnivalMiniGameId,
  { icon: string; title: string; desc: string; button: string }
> = {
  ring_toss: {
    icon: '🎯',
    title: 'Ring Toss Challenge',
    desc: 'Toss a glowing golden ring onto the carnival bottles to win Carnival Tokens!',
    button: '🎯 Toss Golden Ring!',
  },
  balloon_dart: {
    icon: '🎈',
    title: 'Balloon Darts Challenge',
    desc: 'Aim for the glowing festival balloons to pop and win Carnival Tokens!',
    button: '🎈 Throw Carnival Dart!',
  },
  basketball: {
    icon: '🏀',
    title: 'Basketball Shootout',
    desc: 'Swish a 3-pointer through the neon carnival hoop for bonus Tokens!',
    button: '🏀 Take the Shot!',
  },
  can_knockdown: {
    icon: '🥫',
    title: 'Can Knockdown',
    desc: 'Topple the entire pyramid of painted carnival cans in one crisp throw!',
    button: '⚾ Throw Baseball!',
  },
  milk_bottle: {
    icon: '🍼',
    title: 'Milk Bottle Knockdown',
    desc: 'Knock down all weighted carnival milk bottles off the pedestal!',
    button: '🥎 Toss at Bottles!',
  },
  fishing_game: {
    icon: '🎣',
    title: 'Carnival Fishing Pond',
    desc: 'Hook a glowing golden duck from the swirling carnival water pond!',
    button: '🎣 Cast Fishing Line!',
  },
  lucky_wheel: {
    icon: '🎡',
    title: 'Lucky Wheel Spin',
    desc: 'Spin the glittering golden prize wheel to win big Carnival Tokens!',
    button: '✨ Spin Lucky Wheel!',
  },
  strength_tester: {
    icon: '🔨',
    title: 'Strength Tester Tower',
    desc: 'Swing the mallet to launch the puck and ring the glowing high-striker bell!',
    button: '🔨 Swing Mallet!',
  },
};

function buildCarnivalModalHtml(state: CarnivalHUDState): string {
  const modal: CarnivalModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'ticket_booth') {
    return `
      <div class="harbour-modal-backdrop interactive" id="carnival-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">GRAND CARNIVAL ENTRANCE · TICKET BOOTH</div>
              <h2 class="harbour-modal-title">Dream Carnival All-Access Pass</h2>
            </div>
            <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Dream Carnival</strong>, Sishna! Collect your complimentary All-Access Carnival Pass for unlimited rides on the <strong>Ferris Wheel</strong>, <strong>Sky Thrill Roller Coaster</strong>, <strong>Royal Carousel</strong>, <strong>Tea Cups</strong>, and <strong>Flying Chairs</strong>!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🎡 Giant Ferris Wheel</strong><span>Board a glowing panoramic gondola overlooking the bay</span></div>
              <div class="harbour-info-chip"><strong>🎢 Sky Thrill Coaster</strong><span>Ride the looping red-and-white roller coaster track</span></div>
              <div class="harbour-info-chip"><strong>🎠 Royal Carousel &amp; Rides</strong><span>Spin on sculpted horses, Tea Cups &amp; Flying Chairs</span></div>
              <div class="harbour-info-chip"><strong>🪙 Carnival Tokens</strong><span>Balance: ${state.carnivalTokens} Tokens</span></div>
            </div>
            ${
              state.ticketsCollected
                ? `<div class="harbour-pass-banner">✓ All-Access Dream Carnival Pass Active! Enjoy every attraction in the park!</div>`
                : `<div style="margin-top:12px;"><button class="exp-mp-back-btn interactive" id="carnival-collect-pass">🎟️ Collect All-Access Pass (+25 Tokens)</button></div>`
            }
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Explore Dream Carnival</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'food_counter') {
    const treats = [
      { ico: '🍿', name: 'Golden Butter & Caramel Popcorn', desc: 'Freshly popped warm carnival kettle corn in a striped tub.' },
      { ico: '🍭', name: 'Pink Cloud Cotton Candy', desc: 'Fluffy strawberry-vanilla spun sugar glowing under festival lights.' },
      { ico: '🍨', name: 'Starlight Berry Gelato Sundae', desc: 'Creamy double-scoop carnival ice cream with berry drizzle.' },
      { ico: '🍕', name: 'Wood-Fired Margherita Pizza Slice', desc: 'Crisp hot carnival slice with fresh basil and melted mozzarella.' },
      { ico: '🍹', name: 'Tropical Mango-Berry Fresh Juice', desc: 'Chilled freshly pressed fruit cooler served over crushed ice.' },
      { ico: '🧇', name: 'Belgian Choco-Waffles & Churros', desc: 'Warm golden waffles dusted with cinnamon sugar & chocolate dip.' },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="carnival-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">FOOD &amp; REFRESHMENT STREET · CARNIVAL TREATS</div>
              <h2 class="harbour-modal-title">Carnival Food &amp; Drink Counter</h2>
            </div>
            <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">Pick your favourite carnival treat, then relax under the warm lantern pergola!</p>
            <div class="harbour-route-list">
              ${treats
                .map(
                  (t) => `
                <button class="harbour-route-btn interactive ${state.lastTreatLabel === t.name ? 'active' : ''}" data-carnival-treat="${escapeHtml(t.name)}">
                  <div class="harbour-route-name">${t.ico} ${escapeHtml(t.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(t.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastTreatLabel ? `<div class="harbour-pass-banner">✨ Enjoying: <strong>${escapeHtml(state.lastTreatLabel)}</strong></div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Back to Food Street</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'shopping_counter') {
    const items = [
      { ico: '🧸', name: 'Starlight Teddy Plushie', desc: 'Soft pastel-lavender carnival bear with a golden ribbon.' },
      { ico: '👑', name: 'Glowing Neon Star Tiara', desc: 'Shimmering festival crown illuminated with warm fairy LEDs.' },
      { ico: '🎭', name: 'Royal Masquerade Mask', desc: 'Velvet magenta-and-gold festival keepsake mask.' },
      { ico: '👗', name: 'Dream Carnival Festival Cape', desc: 'Sparkling midnight-purple starry carnival souvenir wrap.' },
      { ico: '💎', name: 'Twilight Starlight Bracelet', desc: 'Handcrafted golden charm bracelet from Carnival Jewellery.' },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="carnival-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">CARNIVAL SHOPPING LANE · SOUVENIRS &amp; BOUTIQUES</div>
              <h2 class="harbour-modal-title">Dream Carnival Shopping Lane</h2>
            </div>
            <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">Browse handcrafted carnival souvenirs, plush toys, masks, and jewellery:</p>
            <div class="harbour-route-list">
              ${items
                .map(
                  (it) => `
                <button class="harbour-route-btn interactive ${state.lastSouvenirLabel === it.name ? 'active' : ''}" data-carnival-souvenir="${escapeHtml(it.name)}">
                  <div class="harbour-route-name">${it.ico} ${escapeHtml(it.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(it.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastSouvenirLabel ? `<div class="harbour-pass-banner">🛍️ Collected: <strong>${escapeHtml(state.lastSouvenirLabel)}</strong></div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Continue Shopping</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal.startsWith('game_') && modal !== 'game_prize_booth') {
    const gameId = modal.replace(/^game_/, '') as CarnivalMiniGameId;
    const meta = MINI_GAME_META[gameId] ?? MINI_GAME_META.ring_toss;
    return `
      <div class="harbour-modal-backdrop interactive" id="carnival-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">FUN GAMES ARENA · PLAY · WIN · SMILE</div>
              <h2 class="harbour-modal-title">${meta.icon} ${escapeHtml(meta.title)}</h2>
            </div>
            <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              ${escapeHtml(meta.desc)}
              <br/><strong>Your Token Balance:</strong> 🪙 ${state.carnivalTokens} Tokens
            </p>
            <button class="exp-mp-back-btn interactive" id="carnival-play-game" data-game="${gameId}">
              ${escapeHtml(meta.button)}
            </button>
            ${state.lastGameResult ? `<div class="harbour-pass-banner" style="margin-top:12px;">${escapeHtml(state.lastGameResult)}</div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Back to Games Arena</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'game_prize_booth') {
    const prizes = [
      { ico: '🦄', name: 'Giant Galaxy Unicorn Plush', cost: 40 },
      { ico: '🌟', name: 'Golden Carnival Trophy Star', cost: 25 },
      { ico: '🎀', name: 'Neon Glow Festival Ribbon', cost: 15 },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="carnival-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">FUN GAMES ARENA · PRIZE REDEMPTION</div>
              <h2 class="harbour-modal-title">Prize Redemption Counter (🪙 ${state.carnivalTokens} Tokens)</h2>
            </div>
            <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <div class="harbour-route-list">
              ${prizes
                .map(
                  (p) => `
                <button class="harbour-route-btn interactive" data-prize-name="${escapeHtml(p.name)}" data-prize-cost="${p.cost}">
                  <div class="harbour-route-name">${p.ico} ${escapeHtml(p.name)}</div>
                  <div class="harbour-route-time">Cost: 🪙 ${p.cost} Tokens</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastGameResult ? `<div class="harbour-pass-banner">${escapeHtml(state.lastGameResult)}</div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Close Prize Counter</button>
          </div>
        </div>
      </div>
    `;
  }

  // fantasy_kiosk
  return `
    <div class="harbour-modal-backdrop interactive" id="carnival-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">FANTASY RIDE STREET · ATTRACTIONS GUIDE</div>
            <h2 class="harbour-modal-title">Fantasy Rides Info &amp; Souvenirs</h2>
          </div>
          <button class="close-btn interactive" id="carnival-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            Explore all four distinct attractions along <strong>Fantasy Ride Street</strong> — tap Spinning Tea Cups or Flying Chairs to board and ride!
          </p>
          <div class="harbour-info-grid">
            <div class="harbour-info-chip"><strong>☕ Spinning Tea Cups</strong><span>Boardable whirling pastel cups around a golden teapot</span></div>
            <div class="harbour-info-chip"><strong>🎠 Flying Chairs Ride</strong><span>Boardable tilted carousel swinging high above the street</span></div>
            <div class="harbour-info-chip"><strong>🎈 Fantasy Airships</strong><span>Orbiting hot-air balloons glowing over the boulevard</span></div>
            <div class="harbour-info-chip"><strong>🎢 Mini Roller Ride</strong><span>Bright neon mini-coaster racing around its oval track</span></div>
          </div>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="carnival-modal-done">Explore Fantasy Street</button>
        </div>
      </div>
    </div>
  `;
}

function getRideExitPrompt(ride: CarnivalHUDState['activeRide']): string {
  switch (ride) {
    case 'ferris_wheel':
      return 'Exit Ferris Wheel Ride';
    case 'carousel':
      return 'Exit Royal Carousel';
    case 'coaster':
      return 'Exit Sky Thrill Coaster';
    case 'teacups':
      return 'Exit Spinning Tea Cups';
    case 'flying_chairs':
      return 'Exit Flying Chairs Ride';
    default:
      return '';
  }
}

export function buildCarnivalHUDHtml(state: CarnivalHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.isViewingFireworks && !state.activeModal;

  const promptText = state.isViewingFireworks || isAerial
    ? ''
    : state.activeRide
      ? getRideExitPrompt(state.activeRide)
      : state.isDancing
        ? 'Stop Dancing'
        : state.isSeated
          ? `Stand Up (${state.seatedLabel})`
          : state.nearestInteractable
            ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
            : '';

  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  return `
    <div id="carnival-hud">
      <!-- DREAM CARNIVAL AERIAL VIEW OVERLAY (10 LIVE DESTINATION MARKERS) -->
      <div id="carnival-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="carnival-aerial-pin-${m.id}"
            data-carnival-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(255,118,196,0.95),rgba(164,62,216,0.95))' : 'rgba(18,12,42,0.86)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : 'rgba(255,168,224,0.68)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(255,212,110,0.26);color:#ffe48c;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="carnival-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff5e8e,#c92a6a);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(201,42,106,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(16,12,38,0.88);backdrop-filter:blur(10px);border:1px solid rgba(255,156,220,0.48);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="carnival-aerial-zoom-in" title="Zoom In" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="carnival-aerial-zoom-out" title="Zoom Out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="carnival-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(255,156,220,0.52);background:rgba(128,44,148,0.42);color:#fff0fb;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Carnival</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="carnival-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(206,142,38,0.92),rgba(148,88,20,0.94));color:#fff9ec;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="carnival-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- FIREWORKS PANORAMA VIEW OVERLAY -->
      <div id="carnival-fireworks-overlay" class="${state.isViewingFireworks ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:8px 18px;border-radius:999px;background:rgba(16,12,38,0.84);border:1px solid rgba(255,204,110,0.58);color:#fff6dc;font-size:13px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,0.48);">
          <span>🎆</span>
          <span>Dream Carnival Fireworks Panorama</span>
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;pointer-events:auto;">
          <div style="padding:8px 14px;border-radius:12px;background:rgba(16,12,38,0.80);border:1px solid rgba(255,255,255,0.18);color:#f0e4ff;font-size:12px;font-weight:600;">
            Drag to look across the night skyline
          </div>
          <button class="interactive" id="carnival-fw-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(255,204,110,0.78);background:linear-gradient(135deg,rgba(196,112,42,0.92),rgba(138,52,82,0.94));color:#fff9ec;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit Fireworks View (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isViewingFireworks ? 'hidden' : ''}" id="carnival-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="carnival-back-map" title="Return to Dream Carnival World Map">
            <span>←</span>
            <span>Dream Carnival Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="carnival-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="carnival-zone-label">🎡 ${escapeHtml(state.zoneName)} · 🪙 ${state.carnivalTokens}</span>
          </div>
          <button class="harbour-back-btn interactive" id="carnival-cam-toggle" title="Toggle Dream Carnival Aerial View (V)">
            <span id="carnival-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="carnival-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any destination pin · Drag to orbit · +/- to zoom'
                : 'Click any destination pin · Drag: Orbit · WASD: Pan Park · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap bridges, rides, benches or stalls · Drag to orbit'
                : 'Click bridges, rides, benches or stalls · WASD: Move · Drag: Orbit · Scroll: Zoom · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="carnival-nav-feedback" style="position:fixed;bottom:118px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(20,12,44,0.88);border:1px solid rgba(255,156,220,0.52);color:#fff2fb;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION / EXIT RIDE PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="carnival-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="carnival-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="carnival-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildCarnivalModalHtml(state)}
    </div>
  `;
}

export function updateCarnivalHUDLive(root: HTMLElement, state: CarnivalHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingFireworks && !state.activeModal;

  const aerialOverlay = root.querySelector('#carnival-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#carnival-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(255,118,196,0.95),rgba(164,62,216,0.95))'
            : 'rgba(18,12,42,0.86)';
          pin.style.borderColor = active ? '#fff2c2' : 'rgba(255,168,224,0.68)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#carnival-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#carnival-aerial-walk-btn');
      if (walkBtn) {
        const sel = state.selectedAerialDest
          ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
          : null;
        walkBtn.classList.toggle('hidden', !sel);
        if (sel) {
          walkBtn.dataset.walkDest = sel.id;
          walkBtn.textContent = `🚶 Walk to ${sel.label}`;
        }
      }
    }
  }

  const fwOverlay = root.querySelector('#carnival-fireworks-overlay');
  if (fwOverlay) fwOverlay.classList.toggle('hidden', !state.isViewingFireworks);
  const topBar = root.querySelector('#carnival-top-bar');
  if (topBar) topBar.classList.toggle('hidden', state.isViewingFireworks);

  const titleEl = root.querySelector('#carnival-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#carnival-zone-label');
  if (zoneEl) zoneEl.textContent = `🎡 ${state.zoneName} · 🪙 ${state.carnivalTokens}`;
  const camLbl = root.querySelector('#carnival-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const fbEl = root.querySelector('#carnival-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#carnival-prompt-wrap');
  const promptTextEl = root.querySelector('#carnival-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = state.isViewingFireworks || isAerial
      ? ''
      : state.activeRide
        ? getRideExitPrompt(state.activeRide)
        : state.isDancing
          ? 'Stop Dancing'
          : state.isSeated
            ? `Stand Up (${state.seatedLabel})`
            : state.nearestInteractable
              ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
              : '';
    promptWrap.classList.toggle('hidden', !promptText || state.activeModal !== null);
    promptTextEl.textContent = promptText;
  }
}

export function bindCarnivalHUDEvents(root: HTMLElement, cb: CarnivalUICallbacks): void {
  root.querySelector('#carnival-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#carnival-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#carnival-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#carnival-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#carnival-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#carnival-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#carnival-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as CarnivalSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-carnival-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.carnivalAerialDest as CarnivalSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#carnival-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#carnival-fw-exit-btn')?.addEventListener('click', () => cb.onExitRideOrView());
  root.querySelector('#carnival-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#carnival-modal-done')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#carnival-collect-pass')?.addEventListener('click', () => cb.onCollectTicketPass());

  root.querySelectorAll<HTMLButtonElement>('[data-carnival-treat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const treat = btn.dataset.carnivalTreat;
      if (treat) cb.onOrderTreat(treat);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-carnival-souvenir]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.dataset.carnivalSouvenir;
      if (item) cb.onPickSouvenir(item);
    });
  });

  root.querySelector('#carnival-play-game')?.addEventListener('click', (e) => {
    const game = (e.currentTarget as HTMLButtonElement).dataset.game as CarnivalMiniGameId | undefined;
    if (game) cb.onPlayGame(game);
  });

  root.querySelectorAll<HTMLButtonElement>('[data-prize-name]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.prizeName;
      const cost = Number(btn.dataset.prizeCost ?? 0);
      if (name) cb.onRedeemPrize(name, cost);
    });
  });
}
