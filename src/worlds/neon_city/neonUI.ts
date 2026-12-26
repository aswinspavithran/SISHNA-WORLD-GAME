import type {
  NeonArcadeGameId,
  NeonCityHUDState,
  NeonCitySpawnLocation,
  NeonModalKind,
} from './neonTypes';

export interface NeonCityUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onBuyShopItem(itemName: string): void;
  onOrderRefreshment(itemName: string): void;
  onPlayArcade(game: NeonArcadeGameId): void;
  onRedeemArcadePrize(prizeName: string, cost: number): void;
  onActivateMetroPass(): void;
  onExitVehicleOrView(): void;
  onResetRaceCar(): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(destId: NeonCitySpawnLocation): void;
  onAerialWalkToDest(destId: NeonCitySpawnLocation): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatLap(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

function buildNeonModalHtml(state: NeonCityHUDState): string {
  const modal: NeonModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'info_kiosk') {
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">NEON CITY · SMART HOLOGRAM DIRECTORY</div>
              <h2 class="harbour-modal-title">Welcome to Neon City, Sishna!</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Explore all <strong>10 connected archipelago districts</strong> across curved neon bridges, press <strong>V</strong> for <strong>Aerial View</strong>, test-drive hyper-realistic sports cars at <strong>07 Vehicle Garage</strong> &amp; <strong>04 Racing Circuit</strong>, or cruise the harbour in a <strong>Luxury Yacht</strong> from <strong>08 Night Street</strong>!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏎️ 07 Vehicle Garage (E)</strong><span>Neon Motors Showroom, Workshop, EV Chargers &amp; Test-Drive Cars</span></div>
              <div class="harbour-info-chip"><strong>🍜 08 Night Street (SW)</strong><span>Neon Bites, Luna Café, Sky Bar, Neon Mart &amp; Luxury Yachts</span></div>
              <div class="harbour-info-chip"><strong>🎤 09 Entertainment Plaza (S)</strong><span>Waterfront Concert Stage, Holographic Globe &amp; Triple Fountains</span></div>
              <div class="harbour-info-chip"><strong>🌉 10 Skybridge District (SE)</strong><span>Glass-and-Neon Towers Linked by Elevated Skybridges &amp; Telescopes</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Explore Neon City</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'shopping_mall') {
    const items = [
      { ico: '👗', name: 'Nova Style Holographic Jacket', desc: 'Iridescent cyber-silk jacket from Nova Style Fashion.' },
      { ico: '👟', name: 'Stride Neon-Sole Sneakers', desc: 'Light-up athletic trainers from Stride Footwear.' },
      { ico: '💎', name: 'Lumière Starlight Pendant', desc: 'Sapphire-crystal necklace from Lumière Jewellery.' },
      { ico: '🎧', name: 'Tech Zone Holo-Headphones', desc: 'Spatial cyber audio headset from Tech Zone Electronics.' },
      { ico: '✨', name: 'Glow Beauty Prism Lip Gloss', desc: 'Shimmering pearl-rose gloss from Glow Beauty.' },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">02 SHOPPING DISTRICT · NEON MALL ATRIUM</div>
              <h2 class="harbour-modal-title">Neon Mall Boutiques &amp; Retail</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">Browse signature pieces across Fashion, Footwear, Jewellery, Electronics &amp; Beauty:</p>
            <div class="harbour-route-list">
              ${items
                .map(
                  (it) => `
                <button class="harbour-route-btn interactive ${state.lastPurchaseLabel === it.name ? 'active' : ''}" data-neon-shop="${escapeHtml(it.name)}">
                  <div class="harbour-route-name">${it.ico} ${escapeHtml(it.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(it.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastPurchaseLabel ? `<div class="harbour-pass-banner">🛍️ Selected: <strong>${escapeHtml(state.lastPurchaseLabel)}</strong></div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Back to Neon Mall</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'vehicle_garage_hub') {
    const trims = [
      { ico: '⚡', name: 'Hyperion Aero Body Kit', desc: 'Carbon splitter, active rear wing & cyan underglow tune.' },
      { ico: '🔥', name: 'Crimson GT Twin-Turbo Upgrade', desc: 'Performance exhaust & racing suspension calibration.' },
      { ico: '🌟', name: 'Solaris EV Quantum Battery Pack', desc: 'Instant torque boost for cruising Neon City bridges.' },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">07 VEHICLE GARAGE · NEON MOTORS SHOWROOM</div>
              <h2 class="harbour-modal-title">DRIVE • CUSTOMIZE • EXPLORE</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Walk right outside to the <strong>Neon Motors Forecourt</strong> and press <strong>E</strong> or tap any of the <strong>3 drivable sports cars</strong> to cruise across Neon City’s curved roads, bridges &amp; Racing Circuit!
            </p>
            <div class="harbour-route-list">
              ${trims
                .map(
                  (t) => `
                <button class="harbour-route-btn interactive ${state.lastPurchaseLabel === t.name ? 'active' : ''}" data-neon-shop="${escapeHtml(t.name)}">
                  <div class="harbour-route-name">${t.ico} ${escapeHtml(t.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(t.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastPurchaseLabel ? `<div class="harbour-pass-banner">🔧 Selected Workshop Spec: <strong>${escapeHtml(state.lastPurchaseLabel)}</strong></div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Head to Test-Drive Lot</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'ev_charging') {
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">07 VEHICLE GARAGE · EV SUPERCHARGER BAY</div>
              <h2 class="harbour-modal-title">Neon Motors Fast Charging</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Supercharge the Neon Motors electric fleet and claim a complimentary <strong>Eco-Driver Credit Bonus</strong>!
            </p>
            ${
              state.evChargeReady
                ? `<div class="harbour-pass-banner">⚡ Fleet Supercharged to 100%! Ready for test-drive across Neon City!</div>`
                : `<button class="exp-mp-back-btn interactive" id="neon-metro-pass-btn">⚡ Activate EV Supercharge (+25 Credits)</button>`
            }
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Back to Vehicle Garage</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'rooftop_cafe' || modal === 'night_street_cafe') {
    const isRooftop = modal === 'rooftop_cafe';
    const menu = isRooftop
      ? [
          { ico: '🍹', name: 'Sapphire Skyline Mocktail', desc: 'Sparkling blue citrus cooler crafted for panoramic rooftop views.' },
          { ico: '🥭', name: 'Golden Sunset Fresh Juice', desc: 'Cold-pressed mango, passionfruit & mint refresher.' },
          { ico: '🍰', name: 'Neon Berry Velvet Dessert', desc: 'Layered violet berry mousse with edible gold shimmer.' },
        ]
      : [
          { ico: '🍜', name: 'Neon Bites Midnight Ramen & Bao', desc: 'Signature street-food bowl from Neon Bites.' },
          { ico: '☕', name: 'Luna Café Starlight Espresso', desc: 'Velvety roasted latte & warm pastries at Luna Café.' },
          { ico: '🍸', name: 'Sky Bar Violet Breeze Cooler', desc: 'Sparkling berry & citrus mocktail from Sky Bar terrace.' },
          { ico: '🍡', name: 'Neon Mart Glow Snacks Box', desc: 'Late-night sweet & savoury treats from 24/7 Neon Mart.' },
        ];
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">${isRooftop ? '05 ROOFTOP LOUNGE · SKY TERRACE BAR' : '08 NIGHT STREET · GOOD FOOD GREAT PEOPLE'}</div>
              <h2 class="harbour-modal-title">${isRooftop ? 'Juices, Mocktails & Desserts' : 'Neon Bites, Luna Café & Sky Bar'}</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <div class="harbour-route-list">
              ${menu
                .map(
                  (m) => `
                <button class="harbour-route-btn interactive ${state.lastRefreshmentLabel === m.name ? 'active' : ''}" data-neon-drink="${escapeHtml(m.name)}">
                  <div class="harbour-route-name">${m.ico} ${escapeHtml(m.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(m.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${state.lastRefreshmentLabel ? `<div class="harbour-pass-banner">✨ Enjoying: <strong>${escapeHtml(state.lastRefreshmentLabel)}</strong></div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Relax &amp; Enjoy</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'arcade_cyber_racer' || modal === 'arcade_neon_rhythm' || modal === 'arcade_vr_arena') {
    const gameId: NeonArcadeGameId =
      modal === 'arcade_cyber_racer' ? 'cyber_racer' : modal === 'arcade_neon_rhythm' ? 'neon_rhythm' : 'vr_arena';
    const meta =
      gameId === 'cyber_racer'
        ? { ico: '🏎️', title: 'Cyber Racer Simulator', desc: 'Hit apex corners in the Neon Grand Prix sim pod to earn Neon Credits!', btn: '🏎️ Launch Race Sim!' }
        : gameId === 'neon_rhythm'
          ? { ico: '🎵', title: 'Neon Rhythm Dance Pad', desc: 'Nail a perfect synthwave combo on the glowing arcade floor!', btn: '🎵 Start Rhythm Combo!' }
          : { ico: '🥽', title: 'Hyper VR Arena Pod', desc: 'Step into the holographic VR arena and clear the cyber target wave!', btn: '🥽 Enter VR Arena!' };
    return `
      <div class="harbour-modal-backdrop interactive" id="neon-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">09 ENTERTAINMENT PLAZA · CYBER ARCADE</div>
              <h2 class="harbour-modal-title">${meta.ico} ${meta.title}</h2>
            </div>
            <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">${meta.desc}<br/><strong>Neon Credits:</strong> ⚡ ${state.neonCredits}</p>
            <button class="exp-mp-back-btn interactive" id="neon-play-arcade" data-game="${gameId}">${meta.btn}</button>
            ${state.lastArcadeResult ? `<div class="harbour-pass-banner" style="margin-top:12px;">${escapeHtml(state.lastArcadeResult)}</div>` : ''}
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="neon-modal-done">Back to Entertainment Plaza</button>
          </div>
        </div>
      </div>
    `;
  }

  // arcade_prize
  const prizes = [
    { ico: '🤖', name: 'Mini Cyber Drone Companion', cost: 40 },
    { ico: '🌟', name: 'Holographic Neon Crown', cost: 25 },
    { ico: '🎮', name: 'Glowing Arcade Keychain', cost: 15 },
  ];
  return `
    <div class="harbour-modal-backdrop interactive" id="neon-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">09 ENTERTAINMENT PLAZA · PRIZE COUNTER</div>
            <h2 class="harbour-modal-title">Redeem Neon Credits (⚡ ${state.neonCredits})</h2>
          </div>
          <button class="close-btn interactive" id="neon-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <div class="harbour-route-list">
            ${prizes
              .map(
                (p) => `
              <button class="harbour-route-btn interactive" data-neon-prize="${escapeHtml(p.name)}" data-neon-cost="${p.cost}">
                <div class="harbour-route-name">${p.ico} ${escapeHtml(p.name)}</div>
                <div class="harbour-route-time">Cost: ⚡ ${p.cost} Credits</div>
              </button>`
              )
              .join('')}
          </div>
          ${state.lastArcadeResult ? `<div class="harbour-pass-banner">${escapeHtml(state.lastArcadeResult)}</div>` : ''}
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="neon-modal-done">Close Prize Desk</button>
        </div>
      </div>
    </div>
  `;
}

export function buildNeonCityHUDHtml(state: NeonCityHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.isViewingTelescope && !state.activeModal;
  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  const promptText = state.isViewingTelescope || isAerial
    ? ''
    : state.isDrivingCar
      ? `Exit ${state.carName || 'Sports Car'}`
      : state.isRidingBoat
        ? 'Exit Luxury Yacht'
        : state.isDancing
          ? 'Stop Dancing'
          : state.isSeated
            ? `Stand Up (${state.seatedLabel})`
            : state.nearestInteractable
              ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
              : '';

  return `
    <div id="neon-hud">
      <!-- AERIAL VIEW OVERLAY (10 LIVE VERIFIED ARCHIPELAGO MARKERS) -->
      <div id="neon-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="neon-aerial-pin-${m.id}"
            data-neon-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(48,208,255,0.95),rgba(164,62,236,0.95))' : 'rgba(10,16,42,0.88)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : 'rgba(72,230,255,0.68)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.48);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(72,230,255,0.24);color:#8af2ff;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <div
          id="neon-aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff5e9e,#8a2be2);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(138,43,226,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(10,16,42,0.90);backdrop-filter:blur(10px);border:1px solid rgba(72,230,255,0.50);box-shadow:0 10px 28px rgba(0,0,0,0.52);pointer-events:auto;">
          <button class="interactive" id="neon-aerial-zoom-in" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="neon-aerial-zoom-out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="neon-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(72,230,255,0.52);background:rgba(24,84,148,0.45);color:#e8fbff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Neon City</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="neon-aerial-walk-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(42,168,218,0.92),rgba(128,48,208,0.94));color:#ffffff;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="neon-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- DRIVING TELEMETRY HUD -->
      <div id="neon-race-hud" class="${state.isDrivingCar ? '' : 'hidden'}" style="position:fixed;bottom:84px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:8px 18px;border-radius:14px;background:rgba(10,14,38,0.88);border:1px solid rgba(72,230,255,0.62);color:#e8fbff;font-size:13px;font-weight:700;z-index:22;pointer-events:auto;">
        <span id="neon-race-speed">🏎️ ${Math.round(state.carSpeedKmh)} km/h</span>
        <span id="neon-race-lap">⏱️ Lap ${state.lapCount + 1}: ${formatLap(state.lapTimeSec)}</span>
        <span id="neon-race-best">${state.bestLapSec !== null ? `🏆 Best: ${formatLap(state.bestLapSec)}` : 'W/S: Gas/Brake · A/D: Steer'}</span>
        <button class="interactive" id="neon-race-reset-btn" style="padding:4px 10px;border-radius:8px;border:1px solid rgba(255,204,110,0.65);background:rgba(180,100,28,0.45);color:#fff5dc;font-size:12px;font-weight:700;cursor:pointer;">⟲ Reset Car (R)</button>
      </div>

      <!-- TELESCOPE PANORAMA OVERLAY -->
      <div id="neon-telescope-overlay" class="${state.isViewingTelescope ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(10,16,42,0.86);border:1px solid rgba(72,230,255,0.62);color:#e8fbff;font-size:13px;font-weight:700;">
          🔭 Skybridge District Telescope · Drag to Scan Neon City Archipelago
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="neon-tele-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(72,230,255,0.78);background:rgba(16,44,96,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
            ✕ Exit Telescope (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isViewingTelescope ? 'hidden' : ''}" id="neon-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="neon-back-map" title="Return to Neon City World Map">
            <span>←</span>
            <span>Neon City Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="neon-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="neon-zone-label">🌆 ${escapeHtml(state.zoneName)} · ⚡ ${state.neonCredits}</span>
          </div>
          <button class="harbour-back-btn interactive" id="neon-cam-toggle" title="Toggle Neon City Aerial View (V)">
            <span id="neon-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="neon-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any district pin · Drag to orbit · +/- to zoom'
                : 'Click any district pin · Drag: Orbit · WASD: Pan City · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap roads, sports cars, shops or yachts · Drag to orbit'
                : 'Click roads, sports cars, shops or yachts · WASD: Move/Drive · Drag: Orbit · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="neon-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(10,16,42,0.90);border:1px solid rgba(72,230,255,0.55);color:#e8fbff;font-size:13px;font-weight:600;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION / EXIT PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="neon-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="neon-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="neon-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      ${buildNeonModalHtml(state)}
    </div>
  `;
}

export function updateNeonCityHUDLive(root: HTMLElement, state: NeonCityHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingTelescope && !state.activeModal;
  const aerialOverlay = root.querySelector('#neon-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#neon-aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(48,208,255,0.95),rgba(164,62,236,0.95))'
            : 'rgba(10,16,42,0.88)';
          pin.style.borderColor = active ? '#fff2c2' : 'rgba(72,230,255,0.68)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#neon-aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#neon-aerial-walk-btn');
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

  const raceHud = root.querySelector('#neon-race-hud');
  if (raceHud) {
    raceHud.classList.toggle('hidden', !state.isDrivingCar);
    if (state.isDrivingCar) {
      const sp = root.querySelector('#neon-race-speed');
      if (sp) sp.textContent = `🏎️ ${Math.round(state.carSpeedKmh)} km/h`;
      const lp = root.querySelector('#neon-race-lap');
      if (lp) lp.textContent = `⏱️ Lap ${state.lapCount + 1}: ${formatLap(state.lapTimeSec)}`;
      const bs = root.querySelector('#neon-race-best');
      if (bs) {
        bs.textContent =
          state.bestLapSec !== null
            ? `🏆 Best: ${formatLap(state.bestLapSec)}`
            : 'W/S: Gas/Brake · A/D: Steer';
      }
    }
  }

  const teleOverlay = root.querySelector('#neon-telescope-overlay');
  if (teleOverlay) teleOverlay.classList.toggle('hidden', !state.isViewingTelescope);
  const topBar = root.querySelector('#neon-top-bar');
  if (topBar) topBar.classList.toggle('hidden', state.isViewingTelescope);

  const titleEl = root.querySelector('#neon-title-main');
  if (titleEl) titleEl.textContent = state.locationTitle;
  const zoneEl = root.querySelector('#neon-zone-label');
  if (zoneEl) zoneEl.textContent = `🌆 ${state.zoneName} · ⚡ ${state.neonCredits}`;
  const camLbl = root.querySelector('#neon-cam-toggle-label');
  if (camLbl) camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Aerial View (V)';

  const fbEl = root.querySelector('#neon-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  const promptWrap = root.querySelector('#neon-prompt-wrap');
  const promptTextEl = root.querySelector('#neon-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = state.isViewingTelescope || isAerial
      ? ''
      : state.isDrivingCar
        ? `Exit ${state.carName || 'Sports Car'}`
        : state.isRidingBoat
          ? 'Exit Luxury Yacht'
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

export function bindNeonCityHUDEvents(root: HTMLElement, cb: NeonCityUICallbacks): void {
  root.querySelector('#neon-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#neon-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#neon-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#neon-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#neon-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-450));
  root.querySelector('#neon-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(450));
  root.querySelector('#neon-aerial-walk-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as NeonCitySpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-neon-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.neonAerialDest as NeonCitySpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest(dest);
    });
  });

  root.querySelector('#neon-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#neon-race-reset-btn')?.addEventListener('click', () => cb.onResetRaceCar());
  root.querySelector('#neon-tele-exit-btn')?.addEventListener('click', () => cb.onExitVehicleOrView());
  root.querySelector('#neon-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#neon-modal-done')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#neon-metro-pass-btn')?.addEventListener('click', () => cb.onActivateMetroPass());

  root.querySelectorAll<HTMLButtonElement>('[data-neon-shop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.dataset.neonShop;
      if (item) cb.onBuyShopItem(item);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-neon-drink]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.dataset.neonDrink;
      if (item) cb.onOrderRefreshment(item);
    });
  });
  root.querySelector('#neon-play-arcade')?.addEventListener('click', (e) => {
    const game = (e.currentTarget as HTMLButtonElement).dataset.game as NeonArcadeGameId | undefined;
    if (game) cb.onPlayArcade(game);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-neon-prize]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.neonPrize;
      const cost = Number(btn.dataset.neonCost ?? 0);
      if (name) cb.onRedeemArcadePrize(name, cost);
    });
  });
}
