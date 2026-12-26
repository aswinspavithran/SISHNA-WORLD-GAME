import {
  EXPLORE_CATEGORIES,
  EXPLORE_WORLDS,
  EXPLORE_WORLD_BY_ID,
  UNIVERSE_OVERVIEW_INFO,
  type ExploreWorldCategory,
  type ExploreWorldDef,
} from './exploreCatalog';
import type { LobbyModal } from './types';

export interface ExploreUIState {
  selectedWorldId: string | null;
  hoveredWorldId: string | null;
  searchQuery: string;
  favouritesOnly: boolean;
  favouriteWorldIds: string[];
  activeCategory: ExploreWorldCategory;
  mapViewMode: boolean;
  autoRotate: boolean;
  crystalOverviewOpen: boolean;
  openPlaceholderWorldId: string | null;
  isDeveloper: boolean;
}

export interface ExploreUICallbacks {
  onBackToLobby(): void;
  onNavigateSection(section: LobbyModal): void;
  onSelectWorld(worldId: string | null): void;
  onHoverWorld(worldId: string | null): void;
  onSearchChange(query: string): void;
  onToggleFavouritesOnly(): void;
  onToggleFavouriteWorld(worldId: string): void;
  onSelectCategory(cat: ExploreWorldCategory): void;
  onToggleMapView(): void;
  onCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset'): void;
  onOpenWorldMap(worldId: string): void;
  onCloseWorldMap(): void;
  onToggleCrystalOverview(open: boolean): void;
  onStepWorld(dir: -1 | 1): void;
}

const COMPASS_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#F4CA6E" stroke-width="1.6" fill="rgba(22, 18, 44, 0.72)"/>
  <circle cx="20" cy="20" r="13.5" stroke="rgba(244, 202, 110, 0.36)" stroke-width="1" stroke-dasharray="2.5 2.5"/>
  <path d="M20 5L23.2 16.8L35 20L23.2 23.2L20 35L16.8 23.2L5 20L16.8 16.8L20 5Z" fill="url(#expCompGrad)"/>
  <circle cx="20" cy="20" r="2.8" fill="#FFF7DF"/>
  <defs>
    <linearGradient id="expCompGrad" x1="20" y1="5" x2="20" y2="35" gradientUnits="userSpaceOnUse">
      <stop stop-color="#FFF5CF"/>
      <stop offset="0.55" stop-color="#F2C464"/>
      <stop offset="1" stop-color="#B07420"/>
    </linearGradient>
  </defs>
</svg>`;

const TITLE_STAR_SVG = `<svg width="24" height="24" viewBox="0 0 28 28" fill="none">
  <circle cx="14" cy="14" r="11" stroke="rgba(244, 202, 110, 0.55)" stroke-width="1.2"/>
  <path d="M14 2L16.4 11.6L26 14L16.4 16.4L14 26L11.6 16.4L2 14L11.6 11.6L14 2Z" fill="#FFE8A8"/>
</svg>`;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getFilteredExploreWorlds(state: ExploreUIState): ExploreWorldDef[] {
  const q = state.searchQuery.trim().toLowerCase();
  const favSet = new Set(state.favouriteWorldIds);
  return EXPLORE_WORLDS.filter((w) => {
    if (state.favouritesOnly && !favSet.has(w.id)) return false;
    if (state.activeCategory !== 'all' && w.category !== state.activeCategory) return false;
    if (q) {
      const hay = `${w.index} ${w.name} ${w.tagline} ${w.description} ${w.categoryLabel}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function buildPlaceholderMapScreenHtml(world: ExploreWorldDef, isFav: boolean): string {
  return `
    <div class="exp-map-placeholder-backdrop interactive" id="exp-map-placeholder">
      <div class="exp-map-placeholder-card interactive">
        <div class="exp-mp-top">
          <div class="exp-mp-title-group">
            <span class="exp-mp-num">${world.index}</span>
            <div>
              <div class="exp-mp-kicker">STAGE 2 · WORLD MAP DESTINATION</div>
              <h2 class="exp-mp-title">${escapeHtml(world.name)}</h2>
              <div class="exp-mp-tagline">${escapeHtml(world.tagline)}</div>
            </div>
          </div>
          <div class="exp-mp-top-actions">
            <button class="exp-icon-pill interactive ${isFav ? 'active' : ''}" id="exp-mp-fav" title="Toggle Favourite">
              <span>${isFav ? '♥' : '♡'}</span>
              <span>${isFav ? 'Favourited' : 'Favourite'}</span>
            </button>
            <button class="close-btn interactive" id="exp-mp-close" aria-label="Back to Explore Universe">✕</button>
          </div>
        </div>

        <div class="exp-mp-body">
          <div class="exp-mp-canvas-slot">
            <img class="exp-mp-preview-bg" src="${world.portalPreviewImage}" alt="${escapeHtml(world.name)}" />
            <div class="exp-mp-slot-scrim">
              <div class="exp-mp-slot-badge">🗺️ AWAITING APPROVED GEOGRAPHICAL MAP</div>
              <div class="exp-mp-slot-heading">Ready for Official ${escapeHtml(world.name)} World Map</div>
              <p class="exp-mp-slot-text">
                This destination screen is wired and ready to display the approved geographical map image for
                <strong>${escapeHtml(world.name)}</strong> (<code>${world.id}</code>). Once provided, sublocations,
                location previews, and the playable 3D realm will connect directly here.
              </p>
              <div class="exp-mp-pipeline">
                <div class="exp-mp-step done"><span>✓</span> Stage 1: Explore Portal</div>
                <div class="exp-mp-step pending"><span>◎</span> Stage 2: Official World Map</div>
                <div class="exp-mp-step pending"><span>◎</span> Stage 3–5: Sublocations & 3D World</div>
              </div>
            </div>
          </div>

          <div class="exp-mp-footer">
            <button class="exp-mp-back-btn interactive" id="exp-mp-back">← Back to Explore Universe</button>
            <button class="exp-mp-lobby-btn interactive" id="exp-mp-lobby">🏠 Return to Lobby</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildExploreScreenHtml(state: ExploreUIState): string {
  const filtered = getFilteredExploreWorlds(state);
  const filteredIds = new Set(filtered.map((w) => w.id));
  const favSet = new Set(state.favouriteWorldIds);
  const selectedWorld = state.selectedWorldId ? EXPLORE_WORLD_BY_ID.get(state.selectedWorldId) ?? null : null;
  const openMapWorld = state.openPlaceholderWorldId
    ? EXPLORE_WORLD_BY_ID.get(state.openPlaceholderWorldId) ?? null
    : null;

  const detailCardHtml = selectedWorld
    ? `
      <aside class="exp-detail-card interactive" aria-label="Selected World Details">
        <div class="exp-dc-header">
          <div class="exp-dc-title-row">
            <span class="exp-dc-pin" style="--accent:${selectedWorld.accentHex};">${selectedWorld.index}</span>
            <h2 class="exp-dc-name">${escapeHtml(selectedWorld.name.toUpperCase())}</h2>
          </div>
          <button class="exp-dc-close interactive" id="exp-dc-close" aria-label="Close world preview">✕</button>
        </div>
        <div class="exp-dc-tagline">${escapeHtml(selectedWorld.tagline)}</div>
        <div class="exp-dc-preview-wrap">
          <img class="exp-dc-preview-img" src="${selectedWorld.portalPreviewImage}" alt="${escapeHtml(selectedWorld.name)}" />
          <span class="exp-dc-cat-badge">${escapeHtml(selectedWorld.categoryLabel)}</span>
          <button class="exp-dc-fav-btn interactive ${favSet.has(selectedWorld.id) ? 'active' : ''}" id="exp-dc-fav" data-fav-world="${selectedWorld.id}" title="Toggle Favourite">
            ${favSet.has(selectedWorld.id) ? '♥' : '♡'}
          </button>
        </div>
        <p class="exp-dc-desc">${escapeHtml(selectedWorld.description)}</p>
        <button class="exp-dc-enter-btn interactive" id="exp-dc-enter" data-open-world="${selectedWorld.id}">
          <span>OPEN WORLD MAP</span>
          <span class="exp-dc-arrow">→</span>
        </button>
      </aside>
    `
    : '';

  const crystalModalHtml = state.crystalOverviewOpen
    ? `
      <aside class="exp-detail-card exp-crystal-card interactive" aria-label="Universe Overview">
        <div class="exp-dc-header">
          <div class="exp-dc-title-row">
            <span class="exp-dc-pin" style="--accent:#7ceeff;">✦</span>
            <h2 class="exp-dc-name">${escapeHtml(UNIVERSE_OVERVIEW_INFO.title.toUpperCase())}</h2>
          </div>
          <button class="exp-dc-close interactive" id="exp-crystal-close" aria-label="Close overview">✕</button>
        </div>
        <div class="exp-dc-tagline">${escapeHtml(UNIVERSE_OVERVIEW_INFO.subtitle)}</div>
        <p class="exp-dc-desc">${escapeHtml(UNIVERSE_OVERVIEW_INFO.description)}</p>
        <div class="exp-crystal-stats">
          ${UNIVERSE_OVERVIEW_INFO.stats
            .map(
              (st) => `
            <div class="exp-cs-box">
              <div class="exp-cs-val">${escapeHtml(st.value)}</div>
              <div class="exp-cs-lbl">${escapeHtml(st.label)}</div>
            </div>`
            )
            .join('')}
        </div>
        <button class="exp-dc-enter-btn interactive" id="exp-crystal-explore-first">
          <span>INSPECT ASWIN'S SPECIAL SURPRISE</span>
          <span class="exp-dc-arrow">→</span>
        </button>
      </aside>
    `
    : '';

  const pillsHtml = EXPLORE_WORLDS.map((w) => {
    const isSelected = state.selectedWorldId === w.id;
    const isHovered = state.hoveredWorldId === w.id;
    const isMatch = filteredIds.has(w.id);
    const isFav = favSet.has(w.id);
    return `
      <button
        class="exp-world-pill interactive ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''} ${!isMatch ? 'dimmed' : ''}"
        data-world-pill="${w.id}"
        style="--pill-accent:${w.accentHex};"
        title="${escapeHtml(w.name)} — ${escapeHtml(w.tagline)}"
      >
        <span class="exp-pill-num">${w.index}</span>
        <span class="exp-pill-name">${escapeHtml(w.name.toUpperCase())}</span>
        ${isFav ? '<span class="exp-pill-fav">♥</span>' : ''}
      </button>
    `;
  }).join('');

  return `
    <div id="explore-screen" class="${state.mapViewMode ? 'map-view-active' : ''}">
      <!-- Floating 3D-projected World Pills Layer -->
      <div class="exp-pills-layer" id="exp-pills-layer">
        ${pillsHtml}
      </div>

      <!-- TOP HEADER BAR -->
      <header class="exp-top-bar">
        <div class="exp-brand-block interactive" id="exp-brand-reset" title="Reset Universe View">
          <div class="exp-brand-emblem">${COMPASS_EMBLEM_SVG}</div>
          <div class="exp-brand-text">
            <div class="exp-brand-title">SISHNA-WORLD</div>
            <div class="exp-brand-sub">EXPLORE • LEARN • DREAM • BELONG</div>
          </div>
        </div>

        <div class="exp-center-title">
          <div class="exp-main-heading">
            <span>EXPLORE</span>
            <span class="exp-heading-star">${TITLE_STAR_SVG}</span>
            <span>UNIVERSE</span>
          </div>
          <div class="exp-main-sub">13 WORLDS • ENDLESS POSSIBILITIES</div>
        </div>

        <div class="exp-top-controls interactive">
          <div class="exp-search-wrap">
            <span class="exp-search-icon">🔍</span>
            <input
              type="text"
              id="exp-search-input"
              class="exp-search-input"
              placeholder="Search worlds..."
              value="${escapeHtml(state.searchQuery)}"
              autocomplete="off"
            />
            ${
              state.searchQuery
                ? '<button class="exp-search-clear" id="exp-search-clear" aria-label="Clear search">✕</button>'
                : ''
            }
          </div>
          <button class="exp-top-btn ${state.favouritesOnly ? 'active' : ''}" id="exp-fav-filter" title="Filter Favourites">
            <span class="exp-btn-ico">${state.favouritesOnly ? '♥' : '♡'}</span>
            <span class="exp-btn-lbl">Favourites</span>
          </button>
          <button class="exp-top-btn ${state.mapViewMode ? 'active' : ''}" id="exp-map-toggle" title="Toggle Overhead Map View">
            <span class="exp-btn-ico">🗺️</span>
            <span class="exp-btn-lbl">${state.mapViewMode ? '3D Vista' : 'Map View'}</span>
          </button>
          <button class="exp-top-btn exp-lobby-btn" id="exp-back-lobby" title="Return to Royal Palace Lobby">
            <span class="exp-btn-ico">🏠</span>
            <span class="exp-btn-lbl">Back to Lobby</span>
          </button>
        </div>
      </header>

      <!-- SUB-NAV ROW: Game Sections + Category Filter + Poetic Quote -->
      <div class="exp-sub-row">
        <div class="exp-left-stack">
          <div class="exp-quote-badge">
            <em>“Different Worlds<br/>A Brighter You”</em>
          </div>
          <nav class="exp-quick-nav interactive" aria-label="Game Sections">
            <button class="exp-qnav-btn" data-exp-nav="none">🏠 Lobby</button>
            <button class="exp-qnav-btn active" data-exp-nav="explore">🧭 Explore</button>
            <button class="exp-qnav-btn" data-exp-nav="profile">👤 Profile</button>
            <button class="exp-qnav-btn" data-exp-nav="wardrobe">👗 Wardrobe</button>
            <button class="exp-qnav-btn" data-exp-nav="settings">⚙️ Settings</button>
            ${state.isDeveloper ? '<button class="exp-qnav-btn" data-exp-nav="developer">🛠️ Dev</button>' : ''}
          </nav>
        </div>

        <div class="exp-cat-strip interactive" role="tablist" aria-label="World Categories">
          ${EXPLORE_CATEGORIES.map(
            (c) => `
            <button class="exp-cat-pill ${state.activeCategory === c.id ? 'active' : ''}" data-exp-cat="${c.id}">
              ${escapeHtml(c.label)}
            </button>`
          ).join('')}
        </div>
      </div>

      <!-- RIGHT-HAND SELECTED WORLD CARD OR CRYSTAL OVERVIEW -->
      ${detailCardHtml || crystalModalHtml}

      <!-- RIGHT-SIDE VERTICAL CAMERA CONTROLS (Matching Reference) -->
      <div class="exp-cam-dock interactive" aria-label="Camera Controls">
        <button class="exp-cam-btn" data-exp-cam="zoom_in" title="Zoom In">
          <span class="exp-cam-glyph">＋</span>
          <span class="exp-cam-lbl">Zoom In</span>
        </button>
        <button class="exp-cam-btn" data-exp-cam="zoom_out" title="Zoom Out">
          <span class="exp-cam-glyph">−</span>
          <span class="exp-cam-lbl">Zoom Out</span>
        </button>
        <button class="exp-cam-btn ${state.autoRotate ? 'active' : ''}" data-exp-cam="rotate" title="Toggle Smooth Orbit">
          <span class="exp-cam-glyph">↻</span>
          <span class="exp-cam-lbl">Rotate</span>
        </button>
        <button class="exp-cam-btn" data-exp-cam="reset" title="Reset Universe View">
          <span class="exp-cam-glyph">⌖</span>
          <span class="exp-cam-lbl">Reset View</span>
        </button>
      </div>

      <!-- BOTTOM FOOTER BAR -->
      <footer class="exp-bottom-bar">
        <div class="exp-footer-left">
          <span class="exp-footer-compass">✦</span>
          <span>THIRTEEN DESTINATIONS • A UNIVERSE OF EXPERIENCES</span>
        </div>

        <div class="exp-stepper interactive">
          <button class="exp-step-btn" id="exp-step-prev" title="Previous World">‹</button>
          <span class="exp-step-label" id="exp-step-label">
            ${
              selectedWorld
                ? `${selectedWorld.index} / 13 · ${escapeHtml(selectedWorld.name)}`
                : `${filtered.length} / 13 Worlds · Select a Destination`
            }
          </span>
          <button class="exp-step-btn" id="exp-step-next" title="Next World">›</button>
        </div>

        <div class="exp-footer-right">Explore Beyond Boundaries</div>
      </footer>

      ${openMapWorld ? buildPlaceholderMapScreenHtml(openMapWorld, favSet.has(openMapWorld.id)) : ''}
    </div>
  `;
}

export function bindExploreScreenEvents(root: HTMLElement, cb: ExploreUICallbacks): void {
  root.querySelector('#exp-back-lobby')?.addEventListener('click', () => cb.onBackToLobby());
  root.querySelector('#exp-brand-reset')?.addEventListener('click', () => cb.onCameraAction('reset'));

  root.querySelectorAll<HTMLButtonElement>('[data-exp-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.expNav as LobbyModal;
      if (target === 'explore') return;
      cb.onNavigateSection(target);
    });
  });

  const searchInput = root.querySelector<HTMLInputElement>('#exp-search-input');
  searchInput?.addEventListener('input', () => {
    cb.onSearchChange(searchInput.value);
  });
  root.querySelector('#exp-search-clear')?.addEventListener('click', () => cb.onSearchChange(''));

  root.querySelector('#exp-fav-filter')?.addEventListener('click', () => cb.onToggleFavouritesOnly());
  root.querySelector('#exp-map-toggle')?.addEventListener('click', () => cb.onToggleMapView());

  root.querySelectorAll<HTMLButtonElement>('[data-exp-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onSelectCategory(btn.dataset.expCat as ExploreWorldCategory);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-world-pill]').forEach((btn) => {
    const wid = btn.dataset.worldPill!;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      cb.onSelectWorld(wid);
    });
    btn.addEventListener('mouseenter', () => cb.onHoverWorld(wid));
    btn.addEventListener('mouseleave', () => cb.onHoverWorld(null));
  });

  root.querySelectorAll<HTMLButtonElement>('[data-exp-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onCameraAction(btn.dataset.expCam as 'zoom_in' | 'zoom_out' | 'rotate' | 'reset');
    });
  });

  root.querySelector('#exp-dc-close')?.addEventListener('click', () => cb.onSelectWorld(null));
  root.querySelector('#exp-dc-fav')?.addEventListener('click', (e) => {
    const wid = (e.currentTarget as HTMLElement).dataset.favWorld;
    if (wid) cb.onToggleFavouriteWorld(wid);
  });
  root.querySelector('#exp-dc-enter')?.addEventListener('click', (e) => {
    const wid = (e.currentTarget as HTMLElement).dataset.openWorld;
    if (wid) cb.onOpenWorldMap(wid);
  });

  root.querySelector('#exp-crystal-close')?.addEventListener('click', () => cb.onToggleCrystalOverview(false));
  root.querySelector('#exp-crystal-explore-first')?.addEventListener('click', () => {
    cb.onToggleCrystalOverview(false);
    cb.onSelectWorld('aswins_special_surprise');
  });

  root.querySelector('#exp-step-prev')?.addEventListener('click', () => cb.onStepWorld(-1));
  root.querySelector('#exp-step-next')?.addEventListener('click', () => cb.onStepWorld(1));

  // Placeholder World Map modal bindings
  root.querySelector('#exp-mp-close')?.addEventListener('click', () => cb.onCloseWorldMap());
  root.querySelector('#exp-mp-back')?.addEventListener('click', () => cb.onCloseWorldMap());
  root.querySelector('#exp-mp-lobby')?.addEventListener('click', () => {
    cb.onCloseWorldMap();
    cb.onBackToLobby();
  });
  root.querySelector('#exp-mp-fav')?.addEventListener('click', () => {
    const openId = root.querySelector('#exp-dc-enter')?.getAttribute('data-open-world');
    if (openId) cb.onToggleFavouriteWorld(openId);
  });
}
