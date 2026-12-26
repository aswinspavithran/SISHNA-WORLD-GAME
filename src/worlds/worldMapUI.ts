import type { WorldMapConfig, WorldSublocationDef } from './worldMapTypes';
import {
  SISHNAS_MANSION_INTERIOR_ROOMS,
  type MansionInteriorRoomDef,
} from './sishnasMansionData';
import {
  DEFAULT_LEMON_TEA_STATE,
  getAswinPrecinctById,
  type AswinSecondaryLocationDef,
  type LemonTeaOrderState,
} from './aswinsSpecialSurpriseData';

export interface WorldMapUIState {
  config: WorldMapConfig;
  selectedSubId: string | null;
  hoveredSubId: string | null;
  enteredSubId: string | null;
  mansionInteriorRoomId?: string;
  aswinSecondaryLocId?: string;
  aswinEnteredSecondaryId?: string | null;
  lemonTeaState?: LemonTeaOrderState;
  isFavourite: boolean;
  autoRotate: boolean;
}

export interface WorldMapUICallbacks {
  onBackToExplore(): void;
  onBackToLobby(): void;
  onToggleFavourite(): void;
  onSelectSublocation(subId: string | null): void;
  onHoverSublocation(subId: string | null): void;
  onEnterSublocation(subId: string): void;
  onCloseEnteredSublocation(): void;
  onSelectMansionRoom?(roomId: string): void;
  onOpenWardrobeFromMansion?(): void;
  onSelectAswinSecondary?(locId: string): void;
  onEnterAswinSecondary?(locId: string | null): void;
  onLemonTeaAction?(action: 'select_blend' | 'order' | 'sit' | 'enjoy' | 'reset', value?: string): void;
  onCameraAction(action: 'zoom_in' | 'zoom_out' | 'rotate' | 'reset'): void;
  onStepSublocation(dir: -1 | 1): void;
}

const PALM_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#F4CA6E" stroke-width="1.6" fill="rgba(16, 26, 46, 0.78)"/>
  <path d="M20 31C20 24 21 20 22.5 16" stroke="#F4CA6E" stroke-width="2.1" stroke-linecap="round"/>
  <path d="M22.5 16C18.5 13.5 14 14.2 11 17.5" stroke="#FFE7A6" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M22.5 16C19.5 11.5 15.5 10 12 11.2" stroke="#FFE7A6" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M22.5 16C25.5 12 29.5 12.5 31.5 16" stroke="#FFE7A6" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M22.5 16C24.5 10.5 28 9.2 30.5 10.8" stroke="#FFE7A6" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M12 31.5C15.5 29.5 24.5 29.5 28 31.5" stroke="#5CE8DE" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

const CARNIVAL_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#FF8CD4" stroke-width="1.6" fill="rgba(26, 16, 48, 0.84)"/>
  <path d="M20 9L10.5 23.5H29.5L20 9Z" stroke="#FFD978" stroke-width="1.7" fill="rgba(232, 62, 128, 0.35)"/>
  <path d="M20 9V23.5M15.5 16.5L13 23.5M24.5 16.5L27 23.5" stroke="#FFE8A8" stroke-width="1.3"/>
  <path d="M12 23.5V29.5H28V23.5" stroke="#FFD978" stroke-width="1.6"/>
  <path d="M18 29.5V25.5C18 24.4 22 24.4 22 25.5V29.5" stroke="#62E8FF" stroke-width="1.5"/>
  <circle cx="20" cy="7.2" r="1.7" fill="#FFE8A8"/>
</svg>`;

const NEON_CITY_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#5CE1FF" stroke-width="1.6" fill="rgba(12, 18, 46, 0.86)"/>
  <path d="M11 29V18H15.5V29M17.5 29V11.5L20 8.5L22.5 11.5V29M24.5 29V16H29V29" stroke="#5CE1FF" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M20 12V28" stroke="#FF64D8" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M9.5 29H30.5" stroke="#9EEFFF" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

const MYSTERY_FOREST_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#F4CA6E" stroke-width="1.6" fill="rgba(14, 28, 30, 0.86)"/>
  <path d="M20 30V18" stroke="#F4CA6E" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M15.5 30.5C17.5 28.5 22.5 28.5 24.5 30.5" stroke="#56F2A8" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="20" cy="14.5" r="5.5" stroke="#FFE7A6" stroke-width="1.5" fill="rgba(86, 242, 168, 0.25)"/>
  <circle cx="14.5" cy="17.5" r="3.6" stroke="#FFE7A6" stroke-width="1.3" fill="rgba(86, 242, 168, 0.2)"/>
  <circle cx="25.5" cy="17.5" r="3.6" stroke="#FFE7A6" stroke-width="1.3" fill="rgba(86, 242, 168, 0.2)"/>
  <circle cx="16.5" cy="21.5" r="1.2" fill="#FFD978"/>
  <circle cx="23.5" cy="21.5" r="1.2" fill="#FFD978"/>
</svg>`;

const ICE_LAND_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#8CE6FF" stroke-width="1.6" fill="rgba(12, 24, 52, 0.88)"/>
  <path d="M20 8.5V31.5M9.8 14.2L30.2 25.8M30.2 14.2L9.8 25.8" stroke="#A6EEFF" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M17.4 11.4L20 13.8L22.6 11.4M17.4 28.6L20 26.2L22.6 28.6" stroke="#E2FAFF" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="20" cy="20" r="3.2" stroke="#5EFFE0" stroke-width="1.4" fill="rgba(124, 228, 255, 0.28)"/>
</svg>`;

const UNDERWATER_WORLD_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#4EF2FF" stroke-width="1.6" fill="rgba(7, 30, 56, 0.88)"/>
  <path d="M20 9V31" stroke="#FFE6A2" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M13 13V17.5C13 20.8 16.2 22.5 20 22.5C23.8 22.5 27 20.8 27 17.5V13" stroke="#62F2FF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M11.2 14.2L13 11.6L14.8 14.2M18.2 11.4L20 8.4L21.8 11.4M25.2 14.2L27 11.6L28.8 14.2" stroke="#FFE8A8" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12.5 29.2C15.5 27.6 24.5 27.6 27.5 29.2" stroke="#46F5D2" stroke-width="1.4" stroke-linecap="round"/>
</svg>`;

const GALAXY_ZONE_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#B983FF" stroke-width="1.6" fill="rgba(10, 14, 42, 0.9)"/>
  <ellipse cx="20" cy="20" rx="13.5" ry="5.2" transform="rotate(-24 20 20)" stroke="#5CE8FF" stroke-width="1.5"/>
  <circle cx="20" cy="20" r="5.2" stroke="#FFE29A" stroke-width="1.5" fill="rgba(92, 232, 255, 0.25)"/>
  <path d="M20 8.5V12.5M20 27.5V31.5M8.5 20H12.5M27.5 20H31.5" stroke="#FFE6A8" stroke-width="1.3" stroke-linecap="round"/>
  <circle cx="20" cy="20" r="2" fill="#FFF4CC"/>
</svg>`;

const MANSION_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#F6D27A" stroke-width="1.6" fill="rgba(22, 18, 44, 0.9)"/>
  <path d="M13 13.5L15.2 16L20 11.2L24.8 16L27 13.5L25.5 18.5H14.5L13 13.5Z" fill="#FFE6A2" stroke="#F6D27A" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M10.5 22.5L20 17.5L29.5 22.5" stroke="#F6D27A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M12.5 22.5V29.5H27.5V22.5" stroke="#FFF4D4" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M18 29.5V24.8C18 23.6 22 23.6 22 24.8V29.5" stroke="#FF96D2" stroke-width="1.5"/>
</svg>`;

const ASWIN_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#F5C76B" stroke-width="1.6" fill="rgba(20, 24, 48, 0.9)"/>
  <path d="M20 10L31 15.5L20 21L9 15.5L20 10Z" fill="rgba(245, 199, 107, 0.28)" stroke="#FFE8A8" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M13.5 18.2V24.8C13.5 26.8 16.5 28.5 20 28.5C23.5 28.5 26.5 26.8 26.5 24.8V18.2" stroke="#F5C76B" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M30 16.2V24.5" stroke="#5CE1FF" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="30" cy="25.8" r="1.4" fill="#FFE8A8"/>
</svg>`;

const MOONLIT_CASTLE_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#9CB8FF" stroke-width="1.6" fill="rgba(14, 18, 46, 0.92)"/>
  <circle cx="26.2" cy="12.8" r="4.2" fill="#E8F0FF" stroke="#9CB8FF" stroke-width="1.1"/>
  <path d="M11 29V18.5L13.5 14.5L16 18.5V29M17.5 29V15.5L20 10.5L22.5 15.5V29M24 29V19.5L26.5 16L29 19.5V29" stroke="#F6D27A" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M9.5 29H30.5" stroke="#9CB8FF" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M18.6 29V24.5C18.6 23.4 21.4 23.4 21.4 24.5V29" stroke="#FFE7A6" stroke-width="1.4"/>
</svg>`;

const ROYAL_GARDEN_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#FF96D2" stroke-width="1.6" fill="rgba(34, 16, 44, 0.92)"/>
  <path d="M13 14.5L15.4 17.2L20 11.8L24.6 17.2L27 14.5L25.4 19.2H14.6L13 14.5Z" fill="#FFE6A2" stroke="#F6D27A" stroke-width="1.1" stroke-linejoin="round"/>
  <path d="M20 29.5C16.5 27.5 14.5 24.8 14.5 22.5C16.8 22.5 18.8 23.8 20 26C21.2 23.8 23.2 22.5 25.5 22.5C25.5 24.8 23.5 27.5 20 29.5Z" fill="rgba(255, 150, 210, 0.45)" stroke="#FF96D2" stroke-width="1.4" stroke-linejoin="round"/>
  <path d="M20 21.2C18.4 23 18.4 25.4 20 27.2C21.6 25.4 21.6 23 20 21.2Z" stroke="#FFE8A8" stroke-width="1.3"/>
</svg>`;

const STARLIGHT_BEACH_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#46F0E4" stroke-width="1.6" fill="rgba(10, 22, 48, 0.92)"/>
  <circle cx="26.5" cy="12.5" r="3.8" fill="#E8F4FF" stroke="#9CEEFF" stroke-width="1.0"/>
  <path d="M16.5 28.5C16.8 23.5 17.6 20 19.2 16.8" stroke="#F4CA6E" stroke-width="2.0" stroke-linecap="round"/>
  <path d="M19.2 16.8C15.8 14.8 12.2 15.6 10.2 18.2" stroke="#FFE7A6" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M19.2 16.8C17.2 13.0 13.8 11.8 11.2 12.8" stroke="#FFE7A6" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M19.2 16.8C22.2 13.8 25.6 14.4 27.4 17.2" stroke="#FFE7A6" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M10.5 29.2C14.2 26.8 19.5 31.2 23.8 28.6C26.2 27.2 28.2 27.6 30.2 28.8" stroke="#46F8FF" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;

const GRAND_NIGHT_BAZAAR_EMBLEM_SVG = `<svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="17.5" stroke="#FFAE4C" stroke-width="1.6" fill="rgba(28, 16, 36, 0.92)"/>
  <path d="M20 7.5V11M16.5 11.5H23.5L25.5 15.5L24 25.5L20 29.5L16 25.5L14.5 15.5L16.5 11.5Z" stroke="#FFD978" stroke-width="1.6" fill="rgba(255, 174, 76, 0.28)" stroke-linejoin="round"/>
  <path d="M20 15.5V24.5" stroke="#FFF4C8" stroke-width="1.6" stroke-linecap="round"/>
  <circle cx="20" cy="19.8" r="2.2" fill="#FFF3B8"/>
  <path d="M18 31.2H22" stroke="#FFAE4C" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

function getWorldEmblemSvg(worldId: string): string {
  if (worldId === 'dream_carnival') return CARNIVAL_EMBLEM_SVG;
  if (worldId === 'neon_city') return NEON_CITY_EMBLEM_SVG;
  if (worldId === 'mystery_forest') return MYSTERY_FOREST_EMBLEM_SVG;
  if (worldId === 'ice_land') return ICE_LAND_EMBLEM_SVG;
  if (worldId === 'underwater_world') return UNDERWATER_WORLD_EMBLEM_SVG;
  if (worldId === 'galaxy_zone') return GALAXY_ZONE_EMBLEM_SVG;
  if (worldId === 'sishnas_mansion') return MANSION_EMBLEM_SVG;
  if (worldId === 'aswins_special_surprise') return ASWIN_EMBLEM_SVG;
  if (worldId === 'moonlit_castle') return MOONLIT_CASTLE_EMBLEM_SVG;
  if (worldId === 'royal_garden') return ROYAL_GARDEN_EMBLEM_SVG;
  if (worldId === 'starlight_beach') return STARLIGHT_BEACH_EMBLEM_SVG;
  if (worldId === 'grand_night_bazaar') return GRAND_NIGHT_BAZAAR_EMBLEM_SVG;
  return PALM_EMBLEM_SVG;
}

function getWorldPreviewBadge(worldId: string): string {
  if (worldId === 'dream_carnival') return '🎡 PLAYABLE 3D CARNIVAL ZONE · COMING IN FUTURE UPDATE';
  if (worldId === 'neon_city') return '🌆 PLAYABLE 3D NEON CITY ZONE · COMING IN FUTURE UPDATE';
  if (worldId === 'mystery_forest') return '🌿 PLAYABLE 3D MYSTERY FOREST OPEN WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'ice_land') return '❄️ PLAYABLE 3D ICE LAND OPEN WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'underwater_world') return '🌊 PLAYABLE 3D UNDERWATER WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'galaxy_zone') return '🚀 PLAYABLE 3D SPACE UNIVERSE · 10 DESTINATIONS & PERSONAL SPACECRAFT';
  if (worldId === 'sishnas_mansion') return '🏡 PRIVATE MANSION GROUNDS · PLAYABLE 3D AREA COMING SOON';
  if (worldId === 'aswins_special_surprise') return '🎓 ASWIN’S SPECIAL SURPRISE · REAL-PLACE INTERNAL PRECINCT';
  if (worldId === 'moonlit_castle') return '🏰 PLAYABLE 3D MOONLIT CASTLE OPEN WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'royal_garden') return '🌸 PLAYABLE 3D ROYAL GARDEN OPEN WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'starlight_beach') return '✨ PLAYABLE 3D STARLIGHT BEACH OPEN WORLD · 10 CONNECTED LOCATIONS';
  if (worldId === 'grand_night_bazaar') return '🏮 PLAYABLE 3D GRAND NIGHT BAZAAR OPEN WORLD · 10 CONNECTED LOCATIONS';
  return '🌴 PLAYABLE 3D ENVIRONMENT · COMING IN FUTURE UPDATE';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMansionInteriorModalHtml(activeRoomId: string): string {
  const rooms = SISHNAS_MANSION_INTERIOR_ROOMS;
  const activeRoom: MansionInteriorRoomDef =
    rooms.find((r) => r.id === activeRoomId) ?? rooms[0];
  const activeIdx = rooms.findIndex((r) => r.id === activeRoom.id);
  const prevRoom = rooms[(activeIdx - 1 + rooms.length) % rooms.length];
  const nextRoom = rooms[(activeIdx + 1) % rooms.length];

  const roomNavHtml = rooms
    .map((room) => {
      const isActive = room.id === activeRoom.id;
      return `
        <button
          class="mi-room-tab interactive ${isActive ? 'active' : ''}"
          data-mi-room="${room.id}"
          style="--room-accent:${room.accentHex};"
        >
          <span class="mi-room-ico">${room.icon}</span>
          <span class="mi-room-tab-text">
            <span class="mi-room-tab-name">${escapeHtml(room.name)}</span>
            <span class="mi-room-tab-floor">${escapeHtml(room.floor)}${room.connectsToWardrobe ? ' · Wardrobe Link' : ''}</span>
          </span>
        </button>
      `;
    })
    .join('');

  const featuresHtml = activeRoom.furnitureFeatures
    .map((f) => `<span class="mi-chip">${escapeHtml(f)}</span>`)
    .join('');

  const actionsHtml = activeRoom.dailyLifeActions
    .map((a) => `<span class="mi-chip mi-chip-action">✦ ${escapeHtml(a)}</span>`)
    .join('');

  const wardrobeCtaHtml = activeRoom.connectsToWardrobe
    ? `
      <button class="mi-wardrobe-btn interactive" id="mi-open-wardrobe">
        <span>👗 OPEN SISHNA'S WARDROBE</span>
        <span class="exp-dc-arrow">→</span>
      </button>
    `
    : '';

  return `
    <div class="wm-enter-backdrop mi-backdrop interactive" id="mansion-interior-modal" aria-label="Sishna's Mansion Interior Navigation">
      <div class="mi-card interactive">
        <div class="mi-top">
          <div class="wm-enter-title-group">
            <span class="wm-enter-num" style="--accent:#f6d27a;">🏡</span>
            <div>
              <div class="wm-enter-kicker">SISHNA'S MANSION · PRIVATE INTERIOR NAVIGATION (7 ROOMS)</div>
              <h2 class="wm-enter-title">Main Mansion Interior</h2>
              <div class="wm-enter-sub">Navigate between Sishna's personal rooms or return to the coastal mansion map</div>
            </div>
          </div>
          <button class="close-btn interactive" id="wm-enter-close" aria-label="Back to Mansion Map">✕</button>
        </div>

        <div class="mi-body">
          <nav class="mi-sidebar interactive" aria-label="Mansion Interior Rooms">
            ${roomNavHtml}
          </nav>

          <section class="mi-stage">
            <div class="mi-preview-wrap">
              <img class="mi-preview-img" src="${activeRoom.previewImage}" alt="${escapeHtml(activeRoom.name)}" />
              <div class="mi-preview-gradient"></div>
              <div class="mi-preview-badges">
                <span class="mi-floor-badge">${escapeHtml(activeRoom.floor)}</span>
                <span class="mi-room-count-badge">Room ${activeRoom.index} of ${rooms.length}</span>
              </div>
              <div class="mi-preview-caption">
                <div class="mi-room-kicker">${activeRoom.icon} ${escapeHtml(activeRoom.tagline)}</div>
                <h3 class="mi-room-heading">${escapeHtml(activeRoom.name)}</h3>
              </div>
            </div>

            <div class="mi-details">
              <p class="mi-room-desc">${escapeHtml(activeRoom.description)}</p>

              <div class="mi-meta-grid">
                <div class="mi-meta-block">
                  <div class="mi-meta-label">Furnishings &amp; Interior Features</div>
                  <div class="mi-chip-row">${featuresHtml}</div>
                </div>
                <div class="mi-meta-block">
                  <div class="mi-meta-label">Daily-Life &amp; Companion Readiness</div>
                  <div class="mi-chip-row">${actionsHtml}</div>
                </div>
              </div>

              <div class="mi-action-row">
                ${wardrobeCtaHtml}
                <div class="mi-step-btns">
                  <button class="mi-step-btn interactive" data-mi-room="${prevRoom.id}" title="Previous Room: ${escapeHtml(prevRoom.name)}">
                    ‹ ${escapeHtml(prevRoom.name)}
                  </button>
                  <button class="mi-step-btn interactive" data-mi-room="${nextRoom.id}" title="Next Room: ${escapeHtml(nextRoom.name)}">
                    ${escapeHtml(nextRoom.name)} ›
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div class="mi-footer">
          <button class="exp-mp-back-btn interactive" id="wm-enter-back-map">← Back to Sishna's Mansion Map</button>
          <div class="mi-footer-right">
            <button class="exp-mp-lobby-btn interactive" id="mi-quick-wardrobe">👗 Wardrobe</button>
            <button class="exp-mp-lobby-btn interactive" id="wm-enter-back-explore">🧭 Back to Explore</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildLemonTeaExperienceHtml(tea: LemonTeaOrderState): string {
  const blends: LemonTeaOrderState['blend'][] = [
    'Classic Kerala Lemon Tea',
    'Ginger-Mint Lemon Tea',
    'Honey-Spiced Lemon Tea',
  ];
  const seats: LemonTeaOrderState['seating'][] = [
    'String-Light Stone Patio',
    'Corner Counter Bench',
  ];

  const stepNum =
    tea.stage === 'idle' ? 0 :
    tea.stage === 'selected' ? 1 :
    tea.stage === 'ordered' ? 2 :
    tea.stage === 'seated' ? 3 : 4;

  return `
    <div class="aswin-tea-box" id="aswin-lemon-tea-box">
      <div class="aswin-tea-head">
        <div>
          <div class="aswin-tea-kicker">🍋 HUGGAMUG SIGNATURE EXPERIENCE · LEMON TEA BETTER IDEAS</div>
          <div class="aswin-tea-title">Interactive Lemon Tea Service${tea.cupsEnjoyed > 0 ? ` · ${tea.cupsEnjoyed} Cup${tea.cupsEnjoyed > 1 ? 's' : ''} Enjoyed` : ''}</div>
        </div>
        <div class="aswin-tea-steps">
          <span class="aswin-tea-dot ${stepNum >= 1 ? 'done' : ''}">1. Select</span>
          <span class="aswin-tea-dot ${stepNum >= 2 ? 'done' : ''}">2. Order</span>
          <span class="aswin-tea-dot ${stepNum >= 3 ? 'done' : ''}">3. Sit</span>
          <span class="aswin-tea-dot ${stepNum >= 4 ? 'done' : ''}">4. Enjoy</span>
        </div>
      </div>

      <div class="aswin-tea-controls">
        <div class="aswin-tea-blends">
          ${blends
            .map(
              (b) => `
            <button
              class="aswin-tea-chip interactive ${tea.blend === b && stepNum >= 1 ? 'active' : ''}"
              data-tea-action="select_blend"
              data-tea-val="${escapeHtml(b)}"
            >🍋 ${escapeHtml(b)}</button>`
            )
            .join('')}
        </div>

        ${
          tea.stage === 'idle'
            ? `<div class="aswin-tea-status">Pick a Huggamug lemon tea blend above to start your order.</div>`
            : tea.stage === 'selected'
              ? `
                <div class="aswin-tea-row">
                  <div class="aswin-tea-status">Selected <strong>${escapeHtml(tea.blend)}</strong>. Ready to place your order at the counter!</div>
                  <button class="aswin-tea-cta interactive" data-tea-action="order">🧾 Order Lemon Tea</button>
                </div>`
              : tea.stage === 'ordered'
                ? `
                  <div class="aswin-tea-row">
                    <div class="aswin-tea-status">Fresh <strong>${escapeHtml(tea.blend)}</strong> is steaming hot! Choose where Sishna sits:</div>
                    <div class="aswin-tea-seat-btns">
                      ${seats
                        .map(
                          (st) => `
                        <button class="aswin-tea-cta interactive" data-tea-action="sit" data-tea-val="${escapeHtml(st)}">
                          🪑 Sit: ${escapeHtml(st)}
                        </button>`
                        )
                        .join('')}
                    </div>
                  </div>`
                : tea.stage === 'seated'
                  ? `
                    <div class="aswin-tea-row">
                      <div class="aswin-tea-status">Sishna is seated at the <strong>${escapeHtml(tea.seating)}</strong> with her steaming <strong>${escapeHtml(tea.blend)}</strong>.</div>
                      <button class="aswin-tea-cta aswin-tea-cta-warm interactive" data-tea-action="enjoy">✨ Sip &amp; Enjoy Lemon Tea</button>
                    </div>`
                  : `
                    <div class="aswin-tea-enjoying">
                      <div class="aswin-tea-cup-anim" aria-hidden="true">
                        <span class="aswin-steam s1">~</span>
                        <span class="aswin-steam s2">~</span>
                        <span class="aswin-cup-ico">🍵</span>
                      </div>
                      <div class="aswin-tea-enjoy-text">
                        <strong>Sishna is enjoying ${escapeHtml(tea.blend)}</strong> at the ${escapeHtml(tea.seating)}!
                        <span>Warm golden breeze, good vibes, and better ideas at Huggamug Cafe.</span>
                      </div>
                      <button class="mi-step-btn interactive" data-tea-action="reset">Order Another</button>
                    </div>`
        }
      </div>
    </div>
  `;
}

function buildAswinPrecinctModalHtml(
  destinationId: string,
  activeSecondaryId?: string,
  enteredSecondaryId?: string | null,
  lemonTeaState?: LemonTeaOrderState
): string {
  const precinct = getAswinPrecinctById(destinationId);
  if (!precinct) return '';

  const areas = precinct.secondaryLocations;
  const activeArea: AswinSecondaryLocationDef =
    areas.find((a) => a.id === activeSecondaryId) ?? areas[0];
  const activeIdx = areas.findIndex((a) => a.id === activeArea.id);
  const prevArea = areas[(activeIdx - 1 + areas.length) % areas.length];
  const nextArea = areas[(activeIdx + 1) % areas.length];
  const enteredArea = enteredSecondaryId
    ? areas.find((a) => a.id === enteredSecondaryId) ?? null
    : null;
  const tea = lemonTeaState ?? DEFAULT_LEMON_TEA_STATE;

  // Level 3: Secondary Location Entered View (with clear Back to Internal Map / Back to Overview / Back to Explore)
  if (enteredArea) {
    return `
      <div class="wm-enter-backdrop mi-backdrop interactive" id="aswin-secondary-entered-modal" aria-label="${escapeHtml(enteredArea.name)}">
        <div class="mi-card interactive">
          <div class="mi-top">
            <div class="wm-enter-title-group">
              <span class="wm-enter-num" style="--accent:${enteredArea.accentHex};">${enteredArea.icon}</span>
              <div>
                <div class="wm-enter-kicker">${escapeHtml(precinct.name.toUpperCase())} · ${escapeHtml(enteredArea.zoneLabel.toUpperCase())}</div>
                <h2 class="wm-enter-title">${escapeHtml(enteredArea.name)}</h2>
                <div class="wm-enter-sub">${escapeHtml(enteredArea.tagline)}</div>
              </div>
            </div>
            <button class="close-btn interactive" id="aswin-sec-back-internal" aria-label="Back to Internal Map">✕</button>
          </div>

          <div class="aswin-sec-entered-body">
            <div class="mi-preview-wrap aswin-sec-hero">
              <img class="mi-preview-img" src="${enteredArea.previewImage}" alt="${escapeHtml(enteredArea.name)}" />
              <div class="mi-preview-gradient"></div>
              <div class="mi-preview-badges">
                <span class="mi-floor-badge">${escapeHtml(precinct.realLocation)}</span>
                <span class="mi-room-count-badge">${enteredArea.isPriorityArea ? '★ Priority Department' : `Area ${enteredArea.index} of ${areas.length}`}</span>
              </div>
              <div class="mi-preview-caption">
                <div class="mi-room-kicker">${enteredArea.icon} Inside ${escapeHtml(precinct.name)}</div>
                <h3 class="mi-room-heading">${escapeHtml(enteredArea.name)}</h3>
              </div>
            </div>

            <p class="mi-room-desc">${escapeHtml(enteredArea.description)}</p>

            ${enteredArea.supportsLemonTea ? buildLemonTeaExperienceHtml(tea) : ''}

            <div class="mi-meta-grid">
              <div class="mi-meta-block">
                <div class="mi-meta-label">Architectural &amp; Space Highlights</div>
                <div class="mi-chip-row">
                  ${enteredArea.highlights.map((h) => `<span class="mi-chip">${escapeHtml(h)}</span>`).join('')}
                </div>
              </div>
              <div class="mi-meta-block">
                <div class="mi-meta-label">Prepared Future Interactions</div>
                <div class="mi-chip-row">
                  ${enteredArea.preparedActivities.map((a) => `<span class="mi-chip mi-chip-action">✦ ${escapeHtml(a)}</span>`).join('')}
                </div>
              </div>
            </div>

            <div class="aswin-placeholder-note">
              <span>ℹ</span>
              <span>${escapeHtml(enteredArea.placeholderNote)}</span>
            </div>
          </div>

          <div class="mi-footer">
            <button class="exp-mp-back-btn interactive" id="aswin-sec-back-internal-btn">← Back to ${escapeHtml(precinct.name)} Map</button>
            <div class="mi-footer-right">
              <button class="exp-mp-lobby-btn interactive" id="wm-enter-back-map">🗺️ Back to 4 Destinations</button>
              <button class="exp-mp-lobby-btn interactive" id="wm-enter-back-explore">🧭 Back to Explore</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Level 2: Destination Internal Map & Secondary Locations Navigation
  const sidebarHtml = areas
    .map((area) => {
      const isActive = area.id === activeArea.id;
      return `
        <button
          class="mi-room-tab interactive ${isActive ? 'active' : ''}"
          data-aswin-sec="${area.id}"
          style="--room-accent:${area.accentHex};"
        >
          <span class="mi-room-ico">${area.icon}</span>
          <span class="mi-room-tab-text">
            <span class="mi-room-tab-name">${area.index}. ${escapeHtml(area.name)}</span>
            <span class="mi-room-tab-floor">${escapeHtml(area.zoneLabel)}${area.isPriorityArea ? ' · ★ Priority' : ''}${area.supportsLemonTea ? ' · 🍋 Lemon Tea' : ''}</span>
          </span>
        </button>
      `;
    })
    .join('');

  return `
    <div class="wm-enter-backdrop mi-backdrop interactive" id="aswin-precinct-modal" aria-label="${escapeHtml(precinct.name)} Internal Map">
      <div class="mi-card interactive">
        <div class="mi-top">
          <div class="wm-enter-title-group">
            <span class="wm-enter-num" style="--accent:${precinct.accentHex};">${precinct.icon}</span>
            <div>
              <div class="wm-enter-kicker">ASWIN'S SPECIAL SURPRISE · ${escapeHtml(precinct.realLocation.toUpperCase())} (${areas.length} INTERNAL AREAS)</div>
              <h2 class="wm-enter-title">${escapeHtml(precinct.name)}</h2>
              <div class="wm-enter-sub">${escapeHtml(precinct.overviewNote)}</div>
            </div>
          </div>
          <button class="close-btn interactive" id="wm-enter-close" aria-label="Back to 4 Destinations">✕</button>
        </div>

        <div class="mi-body">
          <nav class="mi-sidebar interactive" aria-label="${escapeHtml(precinct.name)} Internal Locations">
            ${sidebarHtml}
          </nav>

          <section class="mi-stage">
            <div class="mi-preview-wrap">
              <img class="mi-preview-img" src="${activeArea.previewImage}" alt="${escapeHtml(activeArea.name)}" />
              <div class="mi-preview-gradient"></div>
              <div class="mi-preview-badges">
                <span class="mi-floor-badge">${escapeHtml(activeArea.zoneLabel)}</span>
                <span class="mi-room-count-badge">${activeArea.isPriorityArea ? '★ ECE Priority Wing' : `Area ${activeArea.index} of ${areas.length}`}</span>
              </div>
              <div class="mi-preview-caption">
                <div class="mi-room-kicker">${activeArea.icon} ${escapeHtml(activeArea.tagline)}</div>
                <h3 class="mi-room-heading">${escapeHtml(activeArea.name)}</h3>
              </div>
            </div>

            ${
              areas.some((a) => a.mapPin)
                ? `
                  <div class="aswin-campus-map-box" aria-label="${escapeHtml(precinct.name)} Interactive Campus Map">
                    <img class="aswin-campus-map-img" src="${precinct.internalMapImage}" alt="${escapeHtml(precinct.name)} Campus Map" />
                    <span class="aswin-campus-map-label">🗺️ CAMPUS MAP · CLICK ANY PIN</span>
                    ${areas
                      .filter((a) => a.mapPin)
                      .map(
                        (a) => `
                          <button
                            class="aswin-campus-pin interactive ${a.id === activeArea.id ? 'active' : ''}"
                            data-aswin-sec="${a.id}"
                            style="left:${a.mapPin!.xPct}%; top:${a.mapPin!.yPct}%; --pin-accent:${a.accentHex};"
                            title="${a.index}. ${escapeHtml(a.name)}"
                          >${a.index}</button>
                        `
                      )
                      .join('')}
                  </div>
                `
                : ''
            }

            <div class="mi-details">
              <p class="mi-room-desc">${escapeHtml(activeArea.description)}</p>

              ${activeArea.supportsLemonTea ? buildLemonTeaExperienceHtml(tea) : ''}

              <div class="mi-meta-grid">
                <div class="mi-meta-block">
                  <div class="mi-meta-label">Real-Place Features</div>
                  <div class="mi-chip-row">
                    ${activeArea.highlights.map((h) => `<span class="mi-chip">${escapeHtml(h)}</span>`).join('')}
                  </div>
                </div>
                <div class="mi-meta-block">
                  <div class="mi-meta-label">Prepared Activities</div>
                  <div class="mi-chip-row">
                    ${activeArea.preparedActivities.map((a) => `<span class="mi-chip mi-chip-action">✦ ${escapeHtml(a)}</span>`).join('')}
                  </div>
                </div>
              </div>

              <div class="mi-action-row">
                <button class="mi-wardrobe-btn interactive" id="aswin-enter-secondary" data-enter-sec="${activeArea.id}">
                  <span>ENTER LOCATION</span>
                  <span class="exp-dc-arrow">→</span>
                </button>
                <div class="mi-step-btns">
                  <button class="mi-step-btn interactive" data-aswin-sec="${prevArea.id}" title="Previous: ${escapeHtml(prevArea.name)}">
                    ‹ Prev
                  </button>
                  <button class="mi-step-btn interactive" data-aswin-sec="${nextArea.id}" title="Next: ${escapeHtml(nextArea.name)}">
                    Next ›
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>

        <div class="mi-footer">
          <button class="exp-mp-back-btn interactive" id="wm-enter-back-map">← Back to Aswin's Special Surprise (4 Destinations)</button>
          <div class="mi-footer-right">
            <button class="exp-mp-lobby-btn interactive" id="wm-enter-back-explore">🧭 Back to Explore</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildEnteredLocationModalHtml(
  config: WorldMapConfig,
  sub: WorldSublocationDef,
  mansionInteriorRoomId?: string,
  aswinSecondaryLocId?: string,
  aswinEnteredSecondaryId?: string | null,
  lemonTeaState?: LemonTeaOrderState
): string {
  // Main Mansion opens the dedicated 7-room Mansion Interior Navigation system
  if (config.worldId === 'sishnas_mansion' && sub.id === 'main_mansion') {
    return buildMansionInteriorModalHtml(mansionInteriorRoomId || 'living_room');
  }

  // Batch 9: Aswin's Special Surprise — each of the 4 main destinations opens its own Internal Precinct Navigation
  if (config.worldId === 'aswins_special_surprise') {
    return buildAswinPrecinctModalHtml(
      sub.id,
      aswinSecondaryLocId,
      aswinEnteredSecondaryId,
      lemonTeaState
    );
  }

  return `
    <div class="wm-enter-backdrop interactive" id="wm-enter-modal">
      <div class="wm-enter-card interactive">
        <div class="wm-enter-top">
          <div class="wm-enter-title-group">
            <span class="wm-enter-num" style="--accent:${sub.accentHex};">${sub.index}</span>
            <div>
              <div class="wm-enter-kicker">${escapeHtml(config.name.toUpperCase())} · STAGE 3 LOCATION PREVIEW</div>
              <h2 class="wm-enter-title">${escapeHtml(sub.name)}</h2>
              <div class="wm-enter-sub">${escapeHtml(sub.tagline)}</div>
            </div>
          </div>
          <button class="close-btn interactive" id="wm-enter-close" aria-label="Back to World Map">✕</button>
        </div>

        <div class="wm-enter-body">
          <div class="wm-enter-preview-box">
            <img class="wm-enter-preview-img" src="${sub.previewImage}" alt="${escapeHtml(sub.name)}" />
            <div class="wm-enter-scrim">
              <div class="wm-enter-badge">${getWorldPreviewBadge(config.worldId)}</div>
              <div class="wm-enter-heading">Preparing ${escapeHtml(sub.name)}</div>
              <p class="wm-enter-text">
                You have selected <strong>${escapeHtml(sub.name)}</strong> inside
                <strong>${escapeHtml(config.name)}</strong>. The full walkable 3D environment and interactive
                experiences for this sublocation will connect directly here once its detailed stage assets arrive.
              </p>
              <div class="exp-mp-pipeline">
                <div class="exp-mp-step done"><span>✓</span> Stage 1: Explore Portal</div>
                <div class="exp-mp-step done"><span>✓</span> Stage 2: 3D Geographical World Map</div>
                <div class="exp-mp-step pending"><span>◎</span> Stage 3: Playable 3D Sublocation</div>
              </div>
            </div>
          </div>

          <div class="wm-enter-footer">
            <button class="exp-mp-back-btn interactive" id="wm-enter-back-map">← Back to ${escapeHtml(config.name)} Map</button>
            <button class="exp-mp-lobby-btn interactive" id="wm-enter-back-explore">🧭 Back to Explore Universe</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildWorldMapScreenHtml(state: WorldMapUIState): string {
  const {
    config,
    selectedSubId,
    hoveredSubId,
    enteredSubId,
    mansionInteriorRoomId,
    aswinSecondaryLocId,
    aswinEnteredSecondaryId,
    lemonTeaState,
    isFavourite,
    autoRotate,
  } = state;
  const selectedSub = selectedSubId
    ? config.sublocations.find((s) => s.id === selectedSubId) ?? null
    : null;
  const enteredSub = enteredSubId
    ? config.sublocations.find((s) => s.id === enteredSubId) ?? null
    : null;

  const markersHtml = config.sublocations
    .map((sub) => {
      const isSelected = sub.id === selectedSubId;
      const isHovered = sub.id === hoveredSubId;
      return `
        <button
          class="wm-sub-marker interactive ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}"
          data-wm-marker="${sub.id}"
          style="--marker-accent:${sub.accentHex};"
          title="${sub.index}. ${escapeHtml(sub.name)} — ${escapeHtml(sub.tagline)}"
        >
          <span class="wm-marker-pin">${sub.index}</span>
          <span class="wm-marker-name">${escapeHtml(sub.name)}</span>
        </button>
      `;
    })
    .join('');

  const isMainMansion = config.worldId === 'sishnas_mansion' && selectedSub?.id === 'main_mansion';
  const isPlayableHarbour =
    config.worldId === 'paradise_island' && selectedSub?.id === 'island_arrival_harbour';
  const isPlayableCrystalBeach =
    config.worldId === 'paradise_island' && selectedSub?.id === 'crystal_beach';
  const isPlayablePalmTreeResort =
    config.worldId === 'paradise_island' && selectedSub?.id === 'palm_tree_resort';
  const isPlayableWaterfallValley =
    config.worldId === 'paradise_island' && selectedSub?.id === 'waterfall_valley';
  const isPlayableTropicalForest =
    config.worldId === 'paradise_island' && selectedSub?.id === 'tropical_forest';
  const isPlayableHorseRidingTrail =
    config.worldId === 'paradise_island' && selectedSub?.id === 'horse_riding_trail';
  const isPlayableIslandViewpoint =
    config.worldId === 'paradise_island' && selectedSub?.id === 'island_viewpoint';
  const isPlayableBeachsideRestaurant =
    config.worldId === 'paradise_island' && selectedSub?.id === 'beachside_restaurant';
  const isPlayableHiddenLagoon =
    config.worldId === 'paradise_island' && selectedSub?.id === 'hidden_lagoon';
  const isPlayableSunsetPier =
    config.worldId === 'paradise_island' && selectedSub?.id === 'sunset_pier';
  const isPlayableParadise =
    isPlayableHarbour ||
    isPlayableCrystalBeach ||
    isPlayablePalmTreeResort ||
    isPlayableWaterfallValley ||
    isPlayableTropicalForest ||
    isPlayableHorseRidingTrail ||
    isPlayableIslandViewpoint ||
    isPlayableBeachsideRestaurant ||
    isPlayableHiddenLagoon ||
    isPlayableSunsetPier;
  const isPlayableDreamCarnival =
    config.worldId === 'dream_carnival' && selectedSub !== null;
  const isPlayableNeonCity =
    config.worldId === 'neon_city' && selectedSub !== null;
  const isPlayableUnderwaterWorld =
    config.worldId === 'underwater_world' && selectedSub !== null;
  const isPlayableSishnasMansion =
    config.worldId === 'sishnas_mansion' && selectedSub !== null;
  const isPlayableCollegeCampus =
    config.worldId === 'aswins_special_surprise' &&
    (selectedSub?.id === 'jyothi_engineering_college' || selectedSub?.id === 'gec_thrissur');
  const isPlayable3D =
    isPlayableParadise ||
    isPlayableDreamCarnival ||
    isPlayableNeonCity ||
    isPlayableUnderwaterWorld ||
    isPlayableSishnasMansion ||
    isPlayableCollegeCampus;
  const detailCardHtml = selectedSub
    ? `
      <aside class="wm-detail-card interactive" aria-label="Selected Sublocation Details">
        <div class="exp-dc-header">
          <div class="exp-dc-title-row">
            <span class="exp-dc-pin" style="--accent:${selectedSub.accentHex};">${selectedSub.index}</span>
            <h2 class="exp-dc-name">${escapeHtml(selectedSub.name)}</h2>
          </div>
          <button class="exp-dc-close interactive" id="wm-dc-close" aria-label="Close location preview">✕</button>
        </div>
        <div class="exp-dc-tagline">${escapeHtml(selectedSub.tagline)}</div>
        <div class="exp-dc-preview-wrap">
          <img class="exp-dc-preview-img" src="${selectedSub.previewImage}" alt="${escapeHtml(selectedSub.name)}" />
          <span class="exp-dc-cat-badge">${
            isPlayableHarbour
              ? '✦ PLAYABLE 3D HARBOUR'
              : isPlayableCrystalBeach
                ? '✦ PLAYABLE 3D BEACH'
                : isPlayablePalmTreeResort
                  ? '✦ PLAYABLE 3D RESORT'
                  : isPlayableWaterfallValley
                    ? '✦ PLAYABLE 3D WATERFALL'
                    : isPlayableTropicalForest
                      ? '✦ PLAYABLE 3D FOREST'
                      : isPlayableHorseRidingTrail
                        ? '✦ PLAYABLE 3D RIDING TRAIL'
                        : isPlayableIslandViewpoint
                          ? '✦ PLAYABLE 3D VIEWPOINT'
                          : isPlayableBeachsideRestaurant
                            ? '✦ PLAYABLE 3D RESTAURANT'
                            : isPlayableHiddenLagoon
                              ? '✦ PLAYABLE 3D LAGOON'
                              : isPlayableSunsetPier
                                ? '✦ PLAYABLE 3D PIER'
                                : isPlayableDreamCarnival
                                  ? '✦ PLAYABLE 3D CARNIVAL'
                                  : isPlayableNeonCity
                                    ? '✦ PLAYABLE 3D NEON CITY'
                                    : isPlayableUnderwaterWorld
                                      ? '✦ PLAYABLE 3D UNDERWATER'
                                      : isPlayableSishnasMansion
                                        ? '✦ PLAYABLE 3D MANSION'
                                        : isPlayableCollegeCampus
                                          ? '✦ PLAYABLE 3D CAMPUS'
                                          : escapeHtml(selectedSub.category)
          }</span>
        </div>
        <p class="exp-dc-desc">${escapeHtml(selectedSub.description)}</p>
        <div class="wm-dc-actions">
          <button class="exp-dc-enter-btn interactive" id="wm-dc-enter" data-enter-sub="${selectedSub.id}">
            <span>${isPlayableCollegeCampus ? 'EXPLORE CAMPUS (3D)' : isPlayable3D ? 'ENTER LOCATION (3D)' : isMainMansion ? 'ENTER MANSION INTERIOR' : 'ENTER LOCATION'}</span>
            <span class="exp-dc-arrow">→</span>
          </button>
          <button class="wm-dc-back-btn interactive" id="wm-dc-back">Back</button>
        </div>
      </aside>
    `
    : '';

  const placeNoun = config.worldId === 'aswins_special_surprise' ? 'Main Destinations' : 'Sublocations';

  return `
    <div id="world-map-screen" data-world-id="${config.worldId}">
      <!-- Floating 3D-Projected Interactive Sublocation Markers -->
      <div class="wm-markers-layer" id="wm-markers-layer">
        ${markersHtml}
      </div>

      <!-- TOP HEADER BAR -->
      <header class="wm-top-bar">
        <div class="wm-title-block interactive" id="wm-title-reset" title="Reset World Map View">
          <div class="wm-emblem">${getWorldEmblemSvg(config.worldId)}</div>
          <div class="wm-title-text">
            <h1 class="wm-world-title">${escapeHtml(config.name.toUpperCase())}</h1>
            <div class="wm-world-sub">${escapeHtml(config.subtitle)}</div>
          </div>
        </div>

        <div class="wm-top-actions interactive">
          <button class="exp-top-btn ${isFavourite ? 'active' : ''}" id="wm-fav-btn" title="Toggle Favourite">
            <span class="exp-btn-ico">${isFavourite ? '♥' : '♡'}</span>
            <span class="exp-btn-lbl">${isFavourite ? 'Favourited' : 'Favourite'}</span>
          </button>
          <button class="exp-top-btn wm-back-explore-btn" id="wm-back-explore" title="Return to Explore Universe">
            <span class="exp-btn-ico">←</span>
            <span class="exp-btn-lbl">Back to Explore</span>
          </button>
        </div>
      </header>

      <!-- SELECTED SUBLOCATION DETAIL CARD -->
      ${detailCardHtml}

      <!-- RIGHT-SIDE VERTICAL CAMERA CONTROLS DOCK -->
      <div class="exp-cam-dock wm-cam-dock interactive" aria-label="Map Navigation Controls">
        <button class="exp-cam-btn" data-wm-cam="zoom_in" title="Zoom In">
          <span class="exp-cam-glyph">＋</span>
          <span class="exp-cam-lbl">Zoom In</span>
        </button>
        <button class="exp-cam-btn" data-wm-cam="zoom_out" title="Zoom Out">
          <span class="exp-cam-glyph">−</span>
          <span class="exp-cam-lbl">Zoom Out</span>
        </button>
        <button class="exp-cam-btn ${autoRotate ? 'active' : ''}" data-wm-cam="rotate" title="Toggle Smooth Orbit">
          <span class="exp-cam-glyph">↻</span>
          <span class="exp-cam-lbl">Rotate</span>
        </button>
        <button class="exp-cam-btn" data-wm-cam="reset" title="Reset Map View">
          <span class="exp-cam-glyph">⌖</span>
          <span class="exp-cam-lbl">Reset View</span>
        </button>
      </div>

      <!-- BOTTOM FOOTER BAR -->
      <footer class="exp-bottom-bar wm-bottom-bar">
        <div class="wm-quote-pill">${escapeHtml(config.poeticQuote)}</div>

        <div class="exp-stepper interactive">
          <button class="exp-step-btn" id="wm-step-prev" title="Previous Location">‹</button>
          <span class="exp-step-label" id="wm-step-label">
            ${
              selectedSub
                ? `${selectedSub.index} / ${config.sublocations.length} · ${escapeHtml(selectedSub.name)}`
                : `${config.sublocations.length} ${placeNoun} · Select a Place`
            }
          </span>
          <button class="exp-step-btn" id="wm-step-next" title="Next Location">›</button>
        </div>

        <div class="wm-nav-hint">Drag to Orbit · Scroll / Pinch to Zoom</div>
      </footer>

      ${
        enteredSub
          ? buildEnteredLocationModalHtml(
              config,
              enteredSub,
              mansionInteriorRoomId,
              aswinSecondaryLocId,
              aswinEnteredSecondaryId,
              lemonTeaState
            )
          : ''
      }
    </div>
  `;
}

export function bindWorldMapScreenEvents(root: HTMLElement, cb: WorldMapUICallbacks): void {
  root.querySelector('#wm-back-explore')?.addEventListener('click', () => cb.onBackToExplore());
  root.querySelector('#wm-title-reset')?.addEventListener('click', () => cb.onCameraAction('reset'));
  root.querySelector('#wm-fav-btn')?.addEventListener('click', () => cb.onToggleFavourite());

  root.querySelectorAll<HTMLButtonElement>('[data-wm-marker]').forEach((btn) => {
    const subId = btn.dataset.wmMarker!;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      cb.onSelectSublocation(subId);
    });
    btn.addEventListener('mouseenter', () => cb.onHoverSublocation(subId));
    btn.addEventListener('mouseleave', () => cb.onHoverSublocation(null));
  });

  root.querySelectorAll<HTMLButtonElement>('[data-wm-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onCameraAction(btn.dataset.wmCam as 'zoom_in' | 'zoom_out' | 'rotate' | 'reset');
    });
  });

  root.querySelector('#wm-dc-close')?.addEventListener('click', () => cb.onSelectSublocation(null));
  root.querySelector('#wm-dc-back')?.addEventListener('click', () => cb.onSelectSublocation(null));
  root.querySelector('#wm-dc-enter')?.addEventListener('click', (e) => {
    const subId = (e.currentTarget as HTMLElement).dataset.enterSub;
    if (subId) cb.onEnterSublocation(subId);
  });

  root.querySelector('#wm-step-prev')?.addEventListener('click', () => cb.onStepSublocation(-1));
  root.querySelector('#wm-step-next')?.addEventListener('click', () => cb.onStepSublocation(1));

  // Entered sublocation placeholder, Mansion Interior, and Batch 9 Precinct modal bindings
  root.querySelector('#wm-enter-close')?.addEventListener('click', () => cb.onCloseEnteredSublocation());
  root.querySelector('#wm-enter-back-map')?.addEventListener('click', () => cb.onCloseEnteredSublocation());
  root.querySelector('#wm-enter-back-explore')?.addEventListener('click', () => {
    cb.onCloseEnteredSublocation();
    cb.onBackToExplore();
  });

  // Mansion Interior room navigation & direct Wardrobe link
  root.querySelectorAll<HTMLButtonElement>('[data-mi-room]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rid = btn.dataset.miRoom;
      if (rid) cb.onSelectMansionRoom?.(rid);
    });
  });
  root.querySelector('#mi-open-wardrobe')?.addEventListener('click', () => {
    cb.onOpenWardrobeFromMansion?.();
  });
  root.querySelector('#mi-quick-wardrobe')?.addEventListener('click', () => {
    cb.onOpenWardrobeFromMansion?.();
  });

  // Batch 9: Aswin's Special Surprise secondary location navigation & Lemon Tea interactions
  root.querySelectorAll<HTMLButtonElement>('[data-aswin-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lid = btn.dataset.aswinSec;
      if (lid) cb.onSelectAswinSecondary?.(lid);
    });
  });
  root.querySelector('#aswin-enter-secondary')?.addEventListener('click', (e) => {
    const lid = (e.currentTarget as HTMLElement).dataset.enterSec;
    if (lid) cb.onEnterAswinSecondary?.(lid);
  });
  root.querySelector('#aswin-sec-back-internal')?.addEventListener('click', () => {
    cb.onEnterAswinSecondary?.(null);
  });
  root.querySelector('#aswin-sec-back-internal-btn')?.addEventListener('click', () => {
    cb.onEnterAswinSecondary?.(null);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-tea-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.teaAction as 'select_blend' | 'order' | 'sit' | 'enjoy' | 'reset';
      const val = btn.dataset.teaVal;
      cb.onLemonTeaAction?.(act, val);
    });
  });
}
