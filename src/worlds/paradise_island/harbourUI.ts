import type {
  HarbourHUDState,
  HarbourModalKind,
  HorseCareAction,
  HorseGait,
  ParadiseSpawnLocation,
  RestaurantDishId,
} from './harbourTypes';

export interface HarbourUICallbacks {
  onReturnToWorldMap(): void;
  onTriggerInteract(): void;
  onCloseModal(): void;
  onIssueTicket(destination: string): void;
  onTouchMove(x: number, z: number, run: boolean): void;
  onToggleCameraMode(): void;
  onAerialZoom?(delta: number): void;
  onAerialReset?(): void;
  onAerialFocusDest?(destId: ParadiseSpawnLocation): void;
  onAerialWalkToDest?(destId: ParadiseSpawnLocation): void;
  onHorseAction?(action: HorseCareAction, horseId?: string): void;
  onSetHorseGait?(gait: HorseGait): void;
  onDismountHorse?(): void;
  onExitBinoculars?(): void;
  onOrderDish?(dishId: RestaurantDishId): void;
  onOpenRestaurantMenu?(): void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHarbourModalHtml(state: HarbourHUDState): string {
  const modal: HarbourModalKind = state.activeModal;
  if (!modal) return '';

  if (modal === 'ticket_counter') {
    const routes = [
      { id: 'Crystal Beach Express', time: 'Departs every 15 mins · Pier A', desc: 'Scenic coastal cruise to powdery white Crystal Beach.' },
      { id: 'Sunset Pier Ferry', time: 'Departs at Golden Hour · Pier B', desc: 'Direct harbour shuttle to the lantern-lit Sunset Pier.' },
      { id: 'Full Island Panorama Tour', time: '45 min guided voyage · Pier A', desc: 'Circles Hidden Lagoon, Waterfall Valley cliffs & offshore sea stacks.' },
    ];
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · MAIN TERMINAL RECEPTION</div>
              <h2 class="harbour-modal-title">Harbour Ticket Counter</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Island Arrival Harbour</strong>, Sishna! Choose a boat route to collect your complimentary Paradise Island Boarding Pass.
            </p>
            <div class="harbour-route-list">
              ${routes
                .map(
                  (r) => `
                <button class="harbour-route-btn interactive ${state.ticketIssued && state.selectedDestination === r.id ? 'active' : ''}" data-ticket-dest="${escapeHtml(r.id)}">
                  <div class="harbour-route-name">⛴️ ${escapeHtml(r.id)}</div>
                  <div class="harbour-route-time">${escapeHtml(r.time)}</div>
                  <div class="harbour-route-desc">${escapeHtml(r.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${
              state.ticketIssued
                ? `<div class="harbour-pass-banner">✓ Boarding Pass Issued for <strong>${escapeHtml(state.selectedDestination)}</strong> — Head out to Pier A to board the Paradise Express!</div>`
                : ''
            }
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Continue Exploring Harbour</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'boarding_gate') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PIER A · MARINE BOARDING CHECKPOINT</div>
              <h2 class="harbour-modal-title">Passenger Boarding Gate</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            ${
              state.ticketIssued
                ? `<div class="harbour-pass-banner">✓ Pass Verified: <strong>${escapeHtml(state.selectedDestination)}</strong>. Welcome aboard! Walk down Pier A to board the moored <strong>Paradise Express</strong>.</div>`
                : `<p class="harbour-modal-intro">You are at the <strong>Pier A Boarding Gate</strong>. You can walk straight onto the pier to admire or board the <strong>Paradise Express</strong>, or visit the Terminal Ticket Counter inside to collect an official boarding pass first.</p>`
            }
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Proceed to Pier</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'info_board') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card harbour-modal-wide interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · INTERACTIVE WAYFINDING KIOSK</div>
              <h2 class="harbour-modal-title">Paradise Island Guide Map</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <div class="harbour-map-preview">
              <img src="assets/explore/paradise_island_map_ref.png" alt="Paradise Island Aerial Map" />
              <span class="harbour-map-you-badge">📍 YOU ARE HERE · 1. ISLAND ARRIVAL HARBOUR</span>
            </div>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>Phase 1 (Live 3D)</strong><span>Island Arrival Harbour · Terminal, Lounge, Piers &amp; Boats</span></div>
              <div class="harbour-info-chip"><strong>North Bridge Path</strong><span>Connects toward Palm Tree Resort &amp; Waterfall Valley</span></div>
              <div class="harbour-info-chip"><strong>West &amp; East Coves</strong><span>Coastal paths toward Crystal Beach &amp; Beachside Restaurant</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Close Map</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'cb_reception') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">CRYSTAL BEACH · WELCOME PAVILION</div>
              <h2 class="harbour-modal-title">Crystal Beach Information &amp; Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Crystal Beach</strong>, Sishna! Stroll along the powdery crescent shoreline, relax beneath our thatched cabanas, or visit our beachside facilities.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🍽️ Beachside Restaurant &amp; Bar</strong><span>North-East Promenade · Tropical drinks &amp; dining</span></div>
              <div class="harbour-info-chip"><strong>🏄 Equipment Rental Kiosk</strong><span>North Cove · Surfboards, kayaks &amp; snorkel gear</span></div>
              <div class="harbour-info-chip"><strong>🚿 Changing Rooms &amp; Showers</strong><span>East Promenade · Freshwater outdoor rinse shower</span></div>
              <div class="harbour-info-chip"><strong>🛟 Lifeguard Tower</strong><span>Central Sand · Calm turquoise swimming bay</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Crystal Beach</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'cb_restaurant') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">CRYSTAL BEACH · TROPICAL DINING</div>
              <h2 class="harbour-modal-title">Beachside Restaurant &amp; Bar</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Fresh island refreshments served beneath warm rattan lanterns overlooking the turquoise bay:
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🥥 Chilled Tender Coconut</strong><span>Freshly harvested from Paradise Island palms</span></div>
              <div class="harbour-info-chip"><strong>🍹 Sunset Mango Cooler</strong><span>Tropical mango, passionfruit &amp; sparkling lime</span></div>
              <div class="harbour-info-chip"><strong>🍍 Coastal Fruit Platter</strong><span>Pineapple, dragonfruit, papaya &amp; mint</span></div>
              <div class="harbour-info-chip"><strong>🪑 Open-Air Deck Seating</strong><span>Tap any wooden dining chair on the deck to sit!</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Enjoy the Breeze</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'cb_rental') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">CRYSTAL BEACH · WATER SPORTS</div>
              <h2 class="harbour-modal-title">Beach Equipment Rental Kiosk</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Complimentary Paradise Island beach gear ready for your coastal adventure:
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏄 Coastal Longboards</strong><span>Beginner-friendly boards for gentle cove swells</span></div>
              <div class="harbour-info-chip"><strong>🛶 Glass-Bottom Kayaks</strong><span>Glide over shallow coral reefs &amp; turquoise shallows</span></div>
              <div class="harbour-info-chip"><strong>🤿 Reef Snorkel Kits</strong><span>Crystal-clear visibility around the sea-stack islet</span></div>
              <div class="harbour-info-chip"><strong>⛱️ Shade Cabanas</strong><span>Three open-sided thatched cabanas on the crescent sand</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Back to Beach</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'cb_lifeguard') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">CRYSTAL BEACH · COASTAL SAFETY STATION</div>
              <h2 class="harbour-modal-title">Lifeguard Observation Tower</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              <strong>Flag Status:</strong> 🟡 Yellow Caution Flag — Gentle coastal breeze &amp; calm shallows<br/>
              <strong>Water Temperature:</strong> 28°C · Crystal-clear visibility (12m)<br/>
              <strong>Tide:</strong> Mid-tide · Ankle-deep shoreline wading open across the entire crescent bay.
            </p>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Stay Safe</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'ptr_reception') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PALM TREE RESORT · MAIN LOBBY &amp; CONCIERGE</div>
              <h2 class="harbour-modal-title">Welcome to Palm Tree Resort</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Palm Tree Resort</strong>, Sishna! Stroll between our Lagoon Swimming Pool, six tropical guest villas, Pool Pavilion Bar, and connected pathways to both <strong>Crystal Beach</strong> and <strong>Island Arrival Harbour</strong>.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏊 Lagoon Swimming Pool</strong><span>Central palm island, sun loungers &amp; two garden gazebos</span></div>
              <div class="harbour-info-chip"><strong>🍹 Pool Pavilion Bar</strong><span>East pool deck · Fresh tropical mocktails &amp; bar seating</span></div>
              <div class="harbour-info-chip"><strong>🏡 Enterable Guest Villas</strong><span>Sunset Breeze Villa (West) &amp; Hibiscus Garden Villa (East)</span></div>
              <div class="harbour-info-chip"><strong>🗺️ 3-Way Island Paths</strong><span>South Bridge → Harbour · West Garden Path → Crystal Beach</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Palm Tree Resort</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'ptr_pool_bar') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PALM TREE RESORT · POOLSIDE REFRESHMENTS</div>
              <h2 class="harbour-modal-title">Pool Pavilion Bar</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Complimentary island refreshments served beneath our octagonal thatched pavilion overlooking the lagoon pool:
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🥥 Palm Paradise Elixir</strong><span>Chilled tender coconut, lime zest &amp; crushed mint</span></div>
              <div class="harbour-info-chip"><strong>🌺 Hibiscus Breeze Cooler</strong><span>Sparkling island hibiscus tea &amp; sweet passionfruit</span></div>
              <div class="harbour-info-chip"><strong>🥭 Golden Mango Colada</strong><span>Alphonso mango, coconut cream &amp; pineapple wedge</span></div>
              <div class="harbour-info-chip"><strong>🪑 Bar &amp; Terrace Seating</strong><span>Tap any bar stool or poolside lounger to relax!</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Back to Poolside</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'ptr_villa_info') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PALM TREE RESORT · PRIVATE SUITE</div>
              <h2 class="harbour-modal-title">Luxury Tropical Guest Villa</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Handcrafted teak architecture, a breezy thatched roof, four-poster canopy bed, warm rattan lanterns, and a private garden veranda overlooking Palm Tree Resort.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🛏️ Four-Poster Suite</strong><span>Breezy island linens &amp; carved teak craftsmanship</span></div>
              <div class="harbour-info-chip"><strong>🌿 Private Veranda</strong><span>Step outside to sit on the shaded veranda chair</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'wf_info_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · NORTHERN MOUNTAIN CASCADES</div>
              <h2 class="harbour-modal-title">Waterfall Valley Trail Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Waterfall Valley</strong>, Sishna! Explore tiered mountain waterfalls, natural turquoise plunge pools, rustic timber bridges, and elevated cliffside viewing decks connected directly to <strong>Palm Tree Resort</strong>.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🌉 Twin Wooden Bridges</strong><span>Large Main Waterfall Bridge &amp; East Stream Crossing Bridge</span></div>
              <div class="harbour-info-chip"><strong>🏔️ Cliffside Viewing Decks</strong><span>Climb the West &amp; East stone staircases for panoramic cascade views</span></div>
              <div class="harbour-info-chip"><strong>🏡 Resting Gazebo Shelter</strong><span>Thatched woodland shelter with interactive wooden benches</span></div>
              <div class="harbour-info-chip"><strong>🪨 Stepping Stone Crossing</strong><span>Cross the shallow southwest turquoise inlet over mossy stones</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Waterfall Valley</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'tf_info_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · NORTHEAST RAINFOREST SANCTUARY</div>
              <h2 class="harbour-modal-title">Tropical Forest Trail Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Tropical Forest</strong>, Sishna! Wander beneath towering rainforest canopies and flowering red flame trees, cross timber stream bridges, and climb to the elevated canopy viewpoint.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>← Waterfall Valley</strong><span>West trail through the Forest Entrance Gate &amp; East Stream Bridge</span></div>
              <div class="harbour-info-chip"><strong>↑ Canopy Viewing Platform</strong><span>Climb the wooden staircase from the Central Clearing for panoramic vistas</span></div>
              <div class="harbour-info-chip"><strong>🏡 Thatched Forest Gazebo</strong><span>Follow the east stone steps to rest beneath the palm-thatch shelter</span></div>
              <div class="harbour-info-chip"><strong>🌉 Twin Forest Bridges</strong><span>Main Rope-Railing Walking Bridge &amp; Upper Stream Crossing Loop</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Tropical Forest</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'hrt_info_board') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · EASTERN HEADLAND EQUESTRIAN SANCTUARY</div>
              <h2 class="harbour-modal-title">Horse Riding Trail Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Horse Riding Trail</strong>, Sishna! Meet six friendly island horses in the sunlit paddock and stables, care for them, mount up, and ride along the scenic coastal ridge loops.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🐴 Six Island Horses</strong><span>Amber (Chestnut), Midnight (Black), Cloud (White-Grey), Mahogany (Dark Bay), Sahara (Buckskin) &amp; Patches (Pinto)</span></div>
              <div class="harbour-info-chip"><strong>💚 Care &amp; Bonding</strong><span>Approach any horse to Pet, Feed, Brush, Mount, or invite them to Follow you</span></div>
              <div class="harbour-info-chip"><strong>🏇 Riding Gaits</strong><span>Switch smoothly between Walk (1), Trot (2), and Canter (3 / Shift) with WASD or Tap-to-Ride</span></div>
              <div class="harbour-info-chip"><strong>🌉 Scenic Coastal Loop</strong><span>Ride over the wooden stream bridge, past the open-air stables, and out to the Clifftop Ocean Overlook</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Start Riding</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'iv_info_board') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">PARADISE ISLAND · NORTHWEST HEADLAND PANORAMA (14.8m ELEVATION)</div>
              <h2 class="harbour-modal-title">Island Viewpoint Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Island Viewpoint</strong>, Sishna! Ascend the lantern-lit stone staircases and cliffside walkways to the elevated thatched lookout gazebo for sweeping 360° vistas over <strong>Crystal Beach</strong>, <strong>Palm Tree Resort</strong>, <strong>Waterfall Valley</strong>, and the open turquoise sea.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏛️ Summit Panoramic Gazebo</strong><span>Octagonal thatched pavilion with timber &amp; stone benches and twin viewing binoculars</span></div>
              <div class="harbour-info-chip"><strong>🔭 Viewing Binoculars</strong><span>Interactive optical stations overlooking Crystal Beach, sea-stacks &amp; the ocean horizon</span></div>
              <div class="harbour-info-chip"><strong>🪵 Secondary Cliffside Decks</strong><span>Crystal Bay Cliffside Deck &amp; Mid-Slope Resting Terrace cantilevered over the cliffs</span></div>
              <div class="harbour-info-chip"><strong>🗺️ Seamless Island Network</strong><span>Connected directly down the ridge to Crystal Beach &amp; Palm Tree Resort</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Climb to the Summit</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'br_menu_stand' || modal === 'br_outdoor_bar') {
    const dishes: { id: RestaurantDishId; ico: string; name: string; desc: string }[] = [
      { id: 'seafood_platter', ico: '🍤', name: 'Grilled Island Seafood Platter', desc: 'Char-grilled coastal catch with island herbs & fresh lime.' },
      { id: 'coastal_curry', ico: '🍛', name: 'Kerala Coastal Curry & Rice', desc: 'Aromatic coconut-spiced coastal curry served in terracotta with steamed rice.' },
      { id: 'fruit_bowl', ico: '🍍', name: 'Tropical Fruit & Mango Bowl', desc: 'Sun-ripened pineapple, Alphonso mango, passionfruit & mint.' },
      { id: 'tender_coconut', ico: '🥥', name: 'Chilled Tender Coconut', desc: 'Freshly harvested Paradise Island green coconut with bamboo straw.' },
      { id: 'hibiscus_mocktail', ico: '🍹', name: 'Sunset Hibiscus Mocktail', desc: 'Sparkling crimson hibiscus blossom cooler with citrus garnish.' },
    ];
    const isSeatedAtTable = Boolean(state.isSeated && state.seatedTableId);
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">BEACHSIDE RESTAURANT · TROPICAL CUISINE &amp; OCEAN VIEWS</div>
              <h2 class="harbour-modal-title">${modal === 'br_outdoor_bar' ? 'Circular Tropical Beach Bar' : 'Beachside Restaurant Menu'}</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              ${
                isSeatedAtTable
                  ? `You are seated at <strong>${escapeHtml(state.seatedLabel)}</strong>! Tap any tropical dish or drink below to have it served right to your table.`
                  : `Browse our fresh oceanfront menu! Sit at any indoor table, ocean-facing deck table, private cabana, or bar stool to order and dine.`
              }
            </p>
            <div class="harbour-route-list">
              ${dishes
                .map(
                  (d) => `
                <button class="harbour-route-btn interactive ${state.servedDishLabel === d.name ? 'active' : ''}" data-br-dish="${d.id}">
                  <div class="harbour-route-name">${d.ico} ${escapeHtml(d.name)}</div>
                  <div class="harbour-route-desc">${escapeHtml(d.desc)}</div>
                </button>`
                )
                .join('')}
            </div>
            ${
              state.servedDishLabel
                ? `<div class="harbour-pass-banner">🍽️ Served at your table: <strong>${escapeHtml(state.servedDishLabel)}</strong> — Enjoy the ocean breeze!</div>`
                : ''
            }
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Back to Restaurant</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'br_reception') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">BEACHSIDE RESTAURANT · MAIN ENTRANCE &amp; HOST DESK</div>
              <h2 class="harbour-modal-title">Welcome to Beachside Restaurant</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome, Sishna! Choose your favourite oceanfront table across our thatched timber dining hall, wrap-around deck, private cove cabanas, or sandy beach loungers.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🏛️ Main Thatched Hall</strong><span>2-seater, 4-seater &amp; grand family tables under woven pendant lamps</span></div>
              <div class="harbour-info-chip"><strong>⛱️ Ocean-Facing Deck</strong><span>Umbrella tables, East Covered Pavilion &amp; Circular Tropical Bar</span></div>
              <div class="harbour-info-chip"><strong>🏡 Private Cove Cabanas</strong><span>Two intimate thatched ocean-view cabanas above the sandy cove</span></div>
              <div class="harbour-info-chip"><strong>🌊 Sandy Cove &amp; Pier</strong><span>Descend the timber stairs to relax on beach loungers or stroll the pier</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Restaurant</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'hl_info_board') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">HIDDEN LAGOON · NATURAL COASTAL SANCTUARY</div>
              <h2 class="harbour-modal-title">Hidden Lagoon Sanctuary Map</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to Paradise Island's secluded turquoise lagoon! Carved between mossy limestone cliffs and dense rainforest, the lagoon opens to the eastern sea through a natural rock arch.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>💦 Twin Cascades &amp; Platform</strong><span>Follow the north rim trail behind the falls to the cantilevered Lagoon Viewing Platform</span></div>
              <div class="harbour-info-chip"><strong>🕳️ North Sea Cave Grotto</strong><span>Overhanging mossy cavern sheltering a quiet golden-sand tidal cove</span></div>
              <div class="harbour-info-chip"><strong>🌉 Boardwalk &amp; Ocean Pier</strong><span>Cross the rope-lashed lagoon mouth bridge or stroll out onto the T-shaped Ocean Pier</span></div>
              <div class="harbour-info-chip"><strong>🏖️ Sandy Cove &amp; Gazebo</strong><span>Descend the south stone steps to the shoreline, stepping stones, and thatched resting shelter</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Hidden Lagoon</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'hl_direction_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">HIDDEN LAGOON · TRAILHEAD DIRECTIONS</div>
              <h2 class="harbour-modal-title">Lagoon &amp; Island Connections</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Hidden Lagoon connects seamlessly into the Paradise Island walking network:
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>→ East · Ocean Viewing Pier</strong><span>T-shaped timber observation deck overlooking the natural rock sea arch</span></div>
              <div class="harbour-info-chip"><strong>↑ North · Sea Cave &amp; Horse Trail</strong><span>Cross the boardwalk bridge and ascend the north ridge toward Horse Riding Trail</span></div>
              <div class="harbour-info-chip"><strong>← West · Sandy Cove &amp; Gazebo</strong><span>Follow the south rim past the Stone Terrace, Resting Gazebo, and SW Bridge</span></div>
              <div class="harbour-info-chip"><strong>↙ Southwest · Beachside Restaurant</strong><span>Exit the Timber Entrance Gate and follow the coastal path south to Beachside Restaurant</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'sp_info_board') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">SUNSET PIER · DESTINATION 10 OF PARADISE ISLAND</div>
              <h2 class="harbour-modal-title">Sunset Pier Waterfront Guide</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Welcome to <strong>Sunset Pier</strong>, Sishna! Stroll beneath the lantern-lit timber entrance arch along our weathered boardwalk stretching into the golden-hour turquoise sea.
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🪵 Side Pergola Decks</strong><span>Two shaded left &amp; right observation platforms with built-in cushioned sofas</span></div>
              <div class="harbour-info-chip"><strong>⛵ Lower Boat-Landing Deck</strong><span>Descend the wooden stairs to the waterline mooring deck &amp; moored island skiffs</span></div>
              <div class="harbour-info-chip"><strong>🏡 Thatched Sunset Gazebo</strong><span>Panoramic overwater pavilion with L-shaped lounge seating &amp; deck loungers</span></div>
              <div class="harbour-info-chip"><strong>🌅 Watch Sunset Panorama</strong><span>Step up to the front brass overlook medallion to pause and enjoy the sunset</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Explore Sunset Pier</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'sp_direction_sign') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">SUNSET PIER · SOUTHEASTERN COASTAL TRAILHEAD</div>
              <h2 class="harbour-modal-title">Paradise Island Connections</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Sunset Pier completes the 10-destination Paradise Island continuous walking network:
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>→ East-Southeast · Sunset Pier</strong><span>Timber arch, wooden walkway, side pergolas, boat landing &amp; Sunset Gazebo</span></div>
              <div class="harbour-info-chip"><strong>← Northwest · Beachside Restaurant</strong><span>Follow the stone coastal path directly to Beachside Restaurant's pier &amp; dining deck</span></div>
              <div class="harbour-info-chip"><strong>↖ West · Island Arrival Harbour</strong><span>Continue past Beachside Restaurant across the East Timber Pier to the Harbour</span></div>
              <div class="harbour-info-chip"><strong>↑ North · Hidden Lagoon</strong><span>Head north from Beachside Restaurant's forecourt into Hidden Lagoon Sanctuary</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  if (modal === 'br_kitchen_counter') {
    return `
      <div class="harbour-modal-backdrop interactive" id="harbour-modal">
        <div class="harbour-modal-card interactive">
          <div class="harbour-modal-head">
            <div>
              <div class="harbour-modal-kicker">BEACHSIDE RESTAURANT · CHEF'S KITCHEN &amp; DISPLAY</div>
              <h2 class="harbour-modal-title">Chef's Open Kitchen &amp; Specials</h2>
            </div>
            <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
          </div>
          <div class="harbour-modal-body">
            <p class="harbour-modal-intro">
              Every tropical dish is freshly prepared in our stainless-steel island kitchen behind the serving counter — feel free to step through the east service doorway to inspect the cooking station, prep table, and display!
            </p>
            <div class="harbour-info-grid">
              <div class="harbour-info-chip"><strong>🔥 Cooking &amp; Prep Line</strong><span>Commercial range, stainless prep table &amp; fresh island spices</span></div>
              <div class="harbour-info-chip"><strong>🥐 Glass Food Display</strong><span>Warm coastal pastries, grilled platters &amp; tropical fruit bowls</span></div>
            </div>
          </div>
          <div class="harbour-modal-foot">
            <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Continue Exploring</button>
          </div>
        </div>
      </div>
    `;
  }

  // office_desk
  return `
    <div class="harbour-modal-backdrop interactive" id="harbour-modal">
      <div class="harbour-modal-card interactive">
        <div class="harbour-modal-head">
          <div>
            <div class="harbour-modal-kicker">EAST WING · HARBOUR MASTER OFFICE</div>
            <h2 class="harbour-modal-title">Harbour Operations Logbook</h2>
          </div>
          <button class="close-btn interactive" id="harbour-modal-close" aria-label="Close">✕</button>
        </div>
        <div class="harbour-modal-body">
          <p class="harbour-modal-intro">
            <strong>Weather:</strong> Clear Tropical Sunshine · Gentle Sea Breeze (8 knots)<br/>
            <strong>Vessels Moored:</strong> Paradise Express (Pier A), Island Voyager (Pier B), Coral Runabout (West Pier)<br/>
            <strong>Island Network:</strong> All 10 Destinations Connected — Harbour ↔ Crystal Beach ↔ Island Viewpoint ↔ Palm Tree Resort ↔ Waterfall Valley ↔ Tropical Forest ↔ Horse Riding Trail ↔ Hidden Lagoon ↔ Beachside Restaurant ↔ Sunset Pier, united by the continuous Waterfall-to-Sea River!
          </p>
        </div>
        <div class="harbour-modal-foot">
          <button class="exp-mp-back-btn interactive" id="harbour-modal-done">Close Logbook</button>
        </div>
      </div>
    </div>
  `;
}

export function buildHarbourHUDHtml(state: HarbourHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isAerial = state.cameraMode === 'aerial' && !state.isUsingBinoculars && !state.activeModal;

  const promptText = state.isUsingBinoculars || isAerial
    ? ''
    : state.isMounted
      ? ''
      : state.isOnBoat
        ? `Disembark ${state.boardedBoatName}`
        : state.isSeated
          ? `Stand Up (${state.seatedLabel})`
          : state.nearestHorse
            ? ''
            : state.nearestInteractable
              ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
              : '';

  const showHorseCare = !state.isUsingBinoculars && !isAerial && !state.isMounted && !state.isMountingTransition && state.nearestHorse !== null && state.activeModal === null;
  const showHorseRide = !state.isUsingBinoculars && !isAerial && state.isMounted && state.activeModal === null;

  const selectedAerialMarker = state.selectedAerialDest
    ? state.aerialMarkers.find((m) => m.id === state.selectedAerialDest) ?? null
    : null;

  return `
    <div id="harbour-hud">
      <!-- COMPLETE PARADISE ISLAND AERIAL VIEW OVERLAY (10 LIVE DESTINATION MARKERS + CONTROLS) -->
      <div id="aerial-view-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        <!-- 10 Projected 3D Destination Pins -->
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive aerial-dest-pin"
            id="aerial-pin-${m.id}"
            data-aerial-dest="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:${state.selectedAerialDest === m.id ? 'linear-gradient(135deg,rgba(244,188,72,0.95),rgba(196,120,28,0.95))' : 'rgba(10,20,36,0.82)'};border:1px solid ${state.selectedAerialDest === m.id ? '#fff2c2' : 'rgba(110,235,230,0.62)'};color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.02em;white-space:nowrap;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.42);backdrop-filter:blur(6px);"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(62,245,230,0.22);color:#9efcf4;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}

        <!-- Live Sishna Position Pin -->
        <div
          id="aerial-player-pin"
          style="position:fixed;left:${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%;top:${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%;transform:translate(-50%,-100%);display:${state.aerialPlayerPin.visible ? 'flex' : 'none'};align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:linear-gradient(135deg,#ff5e8e,#c92a6a);border:1.5px solid #fff;color:#fff;font-size:11px;font-weight:800;box-shadow:0 4px 14px rgba(201,42,106,0.55);pointer-events:none;"
        >
          <span>📍 Sishna</span>
        </div>

        <!-- Bottom Aerial Camera Controls Bar -->
        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(10,18,32,0.86);backdrop-filter:blur(10px);border:1px solid rgba(110,235,230,0.42);box-shadow:0 10px 28px rgba(0,0,0,0.48);pointer-events:auto;">
          <button class="interactive" id="aerial-zoom-in" title="Zoom In" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">＋</button>
          <button class="interactive" id="aerial-zoom-out" title="Zoom Out" style="min-height:40px;min-width:40px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-weight:700;font-size:14px;cursor:pointer;">－</button>
          <button class="interactive" id="aerial-reset-btn" title="Reset to Complete Island Overview" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(110,235,230,0.48);background:rgba(36,124,136,0.34);color:#e6ffff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Full Island</button>
          <button class="interactive ${selectedAerialMarker ? '' : 'hidden'}" id="aerial-walk-dest-btn" data-walk-dest="${selectedAerialMarker?.id ?? ''}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(206,142,38,0.92),rgba(148,88,20,0.94));color:#fff9ec;font-weight:700;font-size:12px;cursor:pointer;">🚶 Walk to ${selectedAerialMarker ? escapeHtml(selectedAerialMarker.label) : ''}</button>
          <button class="interactive" id="aerial-return-btn" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(176,48,62,0.52);color:#fff5f5;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- BINOCULAR / SCENIC PANORAMA VIEWFINDER OVERLAY -->
      <div id="iv-binocular-overlay" class="${state.isUsingBinoculars ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:26;background:radial-gradient(ellipse 48% 54% at 50% 50%, transparent 66%, rgba(4,10,18,0.88) 100%);">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:8px 18px;border-radius:999px;background:rgba(10,18,32,0.82);border:1px solid rgba(246,210,122,0.52);color:#fff6dc;font-size:13px;font-weight:700;letter-spacing:0.04em;box-shadow:0 8px 24px rgba(0,0,0,0.45);">
          <span>${state.binocularLabel.includes('Sunset') ? '🌅' : '🔭'}</span>
          <span id="iv-bino-label">${escapeHtml(state.binocularLabel || 'Panoramic Binoculars')}</span>
          <span style="color:#7ceeff;" id="iv-bino-bearing">${escapeHtml(state.binocularBearing || 'SW · Ocean Horizon')}</span>
          <span style="color:#ffd87a;" id="iv-bino-zoom">${escapeHtml(state.binocularZoom || '2.0×')}</span>
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;pointer-events:auto;">
          <div style="padding:8px 14px;border-radius:12px;background:rgba(10,18,32,0.78);border:1px solid rgba(255,255,255,0.18);color:#e4f4ff;font-size:12px;font-weight:600;">
            ${isCoarse ? 'Drag to pan · Pinch to zoom' : 'Drag or WASD to pan · Scroll to zoom'}
          </div>
          <button class="interactive" id="iv-bino-exit-btn" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(246,210,122,0.75);background:linear-gradient(135deg,rgba(196,136,42,0.92),rgba(138,82,20,0.94));color:#fff9ec;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.4);">
            ✕ Exit Scenic View (E / Esc)
          </button>
        </div>
      </div>

      <!-- TOP BAR -->
      <header class="harbour-top-bar ${state.isUsingBinoculars ? 'hidden' : ''}" id="harbour-top-bar">
        <div class="harbour-loc-block">
          <button class="harbour-back-btn interactive" id="harbour-back-map" title="Return to Paradise Island World Map">
            <span>←</span>
            <span>Paradise Island Map</span>
          </button>
          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="harbour-title-main">${escapeHtml(state.locationTitle)}</span>
            <span class="harbour-zone-sub" id="harbour-zone-label">📍 ${escapeHtml(state.zoneName)}</span>
          </div>
          <button class="harbour-back-btn interactive" id="harbour-cam-toggle" title="Toggle Complete Island Aerial View / Third-Person Follow (V)">
            <span id="harbour-cam-toggle-label">${state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Island Aerial View'}</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="harbour-controls-hint">
          ${
            state.cameraMode === 'aerial'
              ? isCoarse
                ? 'Tap any destination pin · Drag to orbit · Pinch or +/- to zoom'
                : 'Click any destination pin · Drag: Orbit · WASD: Pan Island · Scroll: Zoom · V/Esc: Return'
              : isCoarse
                ? 'Tap trails, benches, binoculars or objects · Drag to orbit'
                : 'Click trails, benches, binoculars or objects · WASD: Move · Drag: Orbit · Scroll: Zoom · V: Aerial View'
          }
        </div>
      </header>

      <!-- LIVE NAVIGATION / INTERACTION FEEDBACK -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="harbour-nav-feedback" style="position:fixed;bottom:132px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(14,24,42,0.86);border:1px solid rgba(110,235,230,0.45);color:#eefcff;font-size:13px;font-weight:600;letter-spacing:0.02em;pointer-events:none;z-index:20;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- HORSE CARE & MOUNT INTERACTION BAR (when near a horse) -->
      <div id="horse-care-bar" class="${showHorseCare ? '' : 'hidden'}" style="position:fixed;bottom:22px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 14px;border-radius:18px;background:rgba(16,24,40,0.86);backdrop-filter:blur(10px);border:1px solid rgba(240,196,118,0.52);box-shadow:0 10px 28px rgba(0,0,0,0.42);z-index:22;pointer-events:auto;">
        <div style="display:flex;align-items:center;gap:10px;color:#fff5dc;font-size:13px;font-weight:700;letter-spacing:0.03em;">
          <span>🐴</span>
          <span id="horse-care-name">${state.nearestHorse ? escapeHtml(state.nearestHorse.name) : ''}</span>
          <span id="horse-care-coat" style="color:#d8c49a;font-weight:500;font-size:12px;">${state.nearestHorse ? escapeHtml(state.nearestHorse.coatLabel) : ''}</span>
          <span id="horse-care-bond" style="color:#ff94b8;font-size:12px;">${state.nearestHorse ? '♥'.repeat(state.nearestHorse.bondLevel) : ''}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;">
          <button class="interactive" data-horse-action="mount" style="min-height:40px;padding:6px 14px;border-radius:12px;border:1px solid #f4c974;background:linear-gradient(135deg,#c98b32,#9c5e18);color:#fff9ec;font-weight:700;font-size:13px;cursor:pointer;">🏇 Mount</button>
          <button class="interactive" data-horse-action="pet" style="min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#f7f2e8;font-weight:600;font-size:13px;cursor:pointer;">🤚 Pet</button>
          <button class="interactive" data-horse-action="feed" style="min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#f7f2e8;font-weight:600;font-size:13px;cursor:pointer;">🥕 Feed</button>
          <button class="interactive" data-horse-action="brush" style="min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#f7f2e8;font-weight:600;font-size:13px;cursor:pointer;">🪮 Brush</button>
          <button class="interactive" id="horse-follow-btn" data-horse-action="follow" style="min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(110,235,230,0.35);background:rgba(48,140,148,0.26);color:#dcfbff;font-weight:600;font-size:13px;cursor:pointer;">${state.nearestHorse?.isFollowing ? '✋ Stay' : '🐾 Follow'}</button>
          <button class="interactive" data-horse-action="return_stable" style="min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.20);background:rgba(255,255,255,0.08);color:#e6dfd0;font-weight:600;font-size:12px;cursor:pointer;">🏡 Stable</button>
        </div>
      </div>

      <!-- MOUNTED RIDING CONTROLS BAR (Walk / Trot / Canter + Dismount) -->
      <div id="horse-ride-bar" class="${showHorseRide ? '' : 'hidden'}" style="position:fixed;bottom:22px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:8px;padding:10px 14px;border-radius:18px;background:rgba(16,24,40,0.88);backdrop-filter:blur(10px);border:1px solid rgba(244,201,116,0.58);box-shadow:0 10px 28px rgba(0,0,0,0.45);z-index:22;pointer-events:auto;">
        <div style="color:#fff4d4;font-size:13px;font-weight:700;padding-right:6px;">
          🏇 <span id="horse-ride-name">${escapeHtml(state.mountedHorseName)}</span>
        </div>
        <button class="interactive" data-horse-gait="walk" style="min-height:40px;padding:6px 12px;border-radius:10px;border:1px solid ${state.ridingGait === 'walk' ? '#6ef0e4' : 'rgba(255,255,255,0.22)'};background:${state.ridingGait === 'walk' ? 'rgba(62,214,200,0.30)' : 'rgba(255,255,255,0.09)'};color:#fff;font-weight:600;font-size:13px;cursor:pointer;">1 · Walk</button>
        <button class="interactive" data-horse-gait="trot" style="min-height:40px;padding:6px 12px;border-radius:10px;border:1px solid ${state.ridingGait === 'trot' ? '#6ef0e4' : 'rgba(255,255,255,0.22)'};background:${state.ridingGait === 'trot' ? 'rgba(62,214,200,0.30)' : 'rgba(255,255,255,0.09)'};color:#fff;font-weight:600;font-size:13px;cursor:pointer;">2 · Trot</button>
        <button class="interactive" data-horse-gait="canter" style="min-height:40px;padding:6px 12px;border-radius:10px;border:1px solid ${state.ridingGait === 'canter' ? '#f4c974' : 'rgba(255,255,255,0.22)'};background:${state.ridingGait === 'canter' ? 'rgba(244,186,78,0.34)' : 'rgba(255,255,255,0.09)'};color:#fff;font-weight:600;font-size:13px;cursor:pointer;">3 · Canter</button>
        <button class="interactive" id="horse-dismount-btn" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,134,134,0.58);background:rgba(186,46,54,0.48);color:#fff2f2;font-weight:700;font-size:13px;cursor:pointer;">⬇ Dismount (E)</button>
      </div>

      <!-- CONTEXTUAL INTERACTION PROMPT -->
      <div class="harbour-prompt-wrap ${promptText && !state.activeModal ? '' : 'hidden'}" id="harbour-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap;">
        <button class="harbour-prompt-btn interactive" id="harbour-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="harbour-prompt-text">${escapeHtml(promptText)}</span>
        </button>
        <button class="harbour-prompt-btn interactive ${state.isSeated && state.seatedTableId && !state.activeModal ? '' : 'hidden'}" id="br-order-menu-btn" style="border-color:rgba(255,196,104,0.75);background:linear-gradient(135deg,rgba(196,112,32,0.92),rgba(136,68,18,0.94));">
          <span>🍽️</span>
          <span id="br-order-menu-label">${state.servedDishLabel ? `Order Another (${escapeHtml(state.servedDishLabel)})` : 'Order Tropical Dish'}</span>
        </button>
      </div>

      ${buildHarbourModalHtml(state)}
    </div>
  `;
}

export function updateHarbourHUDLive(root: HTMLElement, state: HarbourHUDState): void {
  const isAerial = state.cameraMode === 'aerial' && !state.isUsingBinoculars && !state.activeModal;

  const aerialOverlay = root.querySelector('#aerial-view-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#aerial-pin-${m.id}`);
        if (!pin) continue;
        pin.style.display = m.visible ? 'flex' : 'none';
        if (m.visible) {
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
          const active = state.selectedAerialDest === m.id;
          pin.style.background = active
            ? 'linear-gradient(135deg,rgba(244,188,72,0.95),rgba(196,120,28,0.95))'
            : 'rgba(10,20,36,0.82)';
          pin.style.borderColor = active ? '#fff2c2' : 'rgba(110,235,230,0.62)';
        }
      }
      const pPin = root.querySelector<HTMLElement>('#aerial-player-pin');
      if (pPin) {
        pPin.style.display = state.aerialPlayerPin.visible ? 'flex' : 'none';
        if (state.aerialPlayerPin.visible) {
          pPin.style.left = `${(state.aerialPlayerPin.screenX * 100).toFixed(2)}%`;
          pPin.style.top = `${(state.aerialPlayerPin.screenY * 100).toFixed(2)}%`;
        }
      }
      const walkBtn = root.querySelector<HTMLButtonElement>('#aerial-walk-dest-btn');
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

  const binoOverlay = root.querySelector('#iv-binocular-overlay');
  if (binoOverlay) {
    binoOverlay.classList.toggle('hidden', !state.isUsingBinoculars);
    const bLabel = root.querySelector('#iv-bino-label');
    const bBearing = root.querySelector('#iv-bino-bearing');
    const bZoom = root.querySelector('#iv-bino-zoom');
    if (bLabel) bLabel.textContent = state.binocularLabel || 'Panoramic Binoculars';
    if (bBearing) bBearing.textContent = state.binocularBearing || 'SW · Ocean Horizon';
    if (bZoom) bZoom.textContent = state.binocularZoom || '2.0×';
  }
  const topBar = root.querySelector('#harbour-top-bar');
  if (topBar) {
    topBar.classList.toggle('hidden', state.isUsingBinoculars);
  }

  const titleEl = root.querySelector('#harbour-title-main');
  if (titleEl) {
    titleEl.textContent = state.locationTitle;
  }
  const zoneEl = root.querySelector('#harbour-zone-label');
  if (zoneEl) {
    zoneEl.textContent = `📍 ${state.zoneName}`;
  }
  const camLbl = root.querySelector('#harbour-cam-toggle-label');
  if (camLbl) {
    camLbl.textContent = state.cameraMode === 'aerial' ? '🚶 Return to Sishna' : '🛰️ Island Aerial View';
  }
  const fbEl = root.querySelector('#harbour-nav-feedback');
  if (fbEl) {
    fbEl.classList.toggle('hidden', !state.navFeedback);
    fbEl.textContent = state.navFeedback;
  }

  // Live Horse Care Bar update
  const careBar = root.querySelector('#horse-care-bar');
  if (careBar) {
    const showCare =
      !state.isUsingBinoculars &&
      !isAerial &&
      !state.isMounted &&
      !state.isMountingTransition &&
      state.nearestHorse !== null &&
      state.activeModal === null;
    careBar.classList.toggle('hidden', !showCare);
    if (state.nearestHorse) {
      const nameEl = root.querySelector('#horse-care-name');
      const coatEl = root.querySelector('#horse-care-coat');
      const bondEl = root.querySelector('#horse-care-bond');
      const followEl = root.querySelector('#horse-follow-btn');
      if (nameEl) nameEl.textContent = state.nearestHorse.name;
      if (coatEl) coatEl.textContent = state.nearestHorse.coatLabel;
      if (bondEl) bondEl.textContent = '♥'.repeat(state.nearestHorse.bondLevel);
      if (followEl) followEl.textContent = state.nearestHorse.isFollowing ? '✋ Stay' : '🐾 Follow';
    }
  }

  // Live Mounted Riding Controls update
  const rideBar = root.querySelector('#horse-ride-bar');
  if (rideBar) {
    const showRide = !state.isUsingBinoculars && !isAerial && state.isMounted && state.activeModal === null;
    rideBar.classList.toggle('hidden', !showRide);
    const rName = root.querySelector('#horse-ride-name');
    if (rName) rName.textContent = state.mountedHorseName;
    root.querySelectorAll<HTMLButtonElement>('[data-horse-gait]').forEach((btn) => {
      const g = btn.dataset.horseGait;
      const active = g === state.ridingGait;
      btn.style.borderColor = active ? (g === 'canter' ? '#f4c974' : '#6ef0e4') : 'rgba(255,255,255,0.22)';
      btn.style.background = active
        ? g === 'canter'
          ? 'rgba(244,186,78,0.34)'
          : 'rgba(62,214,200,0.30)'
        : 'rgba(255,255,255,0.09)';
    });
  }

  const promptWrap = root.querySelector('#harbour-prompt-wrap');
  const promptTextEl = root.querySelector('#harbour-prompt-text');
  if (promptWrap && promptTextEl) {
    const promptText = state.isUsingBinoculars || isAerial
      ? ''
      : state.isMounted
        ? ''
        : state.isOnBoat
          ? `Disembark ${state.boardedBoatName}`
          : state.isSeated
            ? `Stand Up (${state.seatedLabel})`
            : state.nearestHorse
              ? ''
              : state.nearestInteractable
                ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
                : '';
    promptWrap.classList.toggle('hidden', !promptText || state.activeModal !== null);
    promptTextEl.textContent = promptText;
  }

  const orderBtn = root.querySelector('#br-order-menu-btn');
  const orderLbl = root.querySelector('#br-order-menu-label');
  if (orderBtn) {
    const showOrder = Boolean(!isAerial && state.isSeated && state.seatedTableId && !state.activeModal);
    orderBtn.classList.toggle('hidden', !showOrder);
    if (orderLbl) {
      orderLbl.textContent = state.servedDishLabel
        ? `Order Another (${state.servedDishLabel})`
        : 'Order Tropical Dish';
    }
  }
}

export function bindHarbourHUDEvents(root: HTMLElement, cb: HarbourUICallbacks): void {
  root.querySelector('#harbour-back-map')?.addEventListener('click', () => cb.onReturnToWorldMap());
  root.querySelector('#harbour-cam-toggle')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#aerial-return-btn')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelector('#aerial-reset-btn')?.addEventListener('click', () => cb.onAerialReset?.());
  root.querySelector('#aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom?.(-600));
  root.querySelector('#aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom?.(600));
  root.querySelector('#aerial-walk-dest-btn')?.addEventListener('click', (e) => {
    const dest = (e.currentTarget as HTMLButtonElement).dataset.walkDest as ParadiseSpawnLocation | undefined;
    if (dest) cb.onAerialWalkToDest?.(dest);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-aerial-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.aerialDest as ParadiseSpawnLocation | undefined;
      if (dest) cb.onAerialFocusDest?.(dest);
    });
  });

  root.querySelector('#harbour-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#harbour-modal-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#harbour-modal-done')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#iv-bino-exit-btn')?.addEventListener('click', () => cb.onExitBinoculars?.());
  root.querySelector('#br-order-menu-btn')?.addEventListener('click', () => cb.onOpenRestaurantMenu?.());

  root.querySelectorAll<HTMLButtonElement>('[data-br-dish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dish = btn.dataset.brDish as RestaurantDishId | undefined;
      if (dish) cb.onOrderDish?.(dish);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-horse-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.horseAction as HorseCareAction | undefined;
      if (act) cb.onHorseAction?.(act);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-horse-gait]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = btn.dataset.horseGait as HorseGait | undefined;
      if (g) cb.onSetHorseGait?.(g);
    });
  });

  root.querySelector('#horse-dismount-btn')?.addEventListener('click', () => cb.onDismountHorse?.());

  root.querySelectorAll<HTMLButtonElement>('[data-ticket-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = btn.dataset.ticketDest;
      if (dest) cb.onIssueTicket(dest);
    });
  });

  // Mobile D-pad touch handlers
  const dirMap: Record<string, [number, number]> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  };
  root.querySelectorAll<HTMLButtonElement>('[data-hdir]').forEach((btn) => {
    const dir = dirMap[btn.dataset.hdir ?? ''];
    if (!dir) return;
    const start = (e: Event) => {
      e.preventDefault();
      cb.onTouchMove(dir[0], dir[1], false);
    };
    const stop = (e: Event) => {
      e.preventDefault();
      cb.onTouchMove(0, 0, false);
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  });
}
