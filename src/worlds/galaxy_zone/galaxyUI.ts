import {
  GALAXY_DESTINATION_BY_ID,
  GALAXY_DESTINATIONS,
  type GalaxyDestinationDef,
  type GalaxyDestinationId,
  type GalaxyHUDState,
  type SpacecraftTravelStage,
} from './galaxyTypes';

export interface GalaxyZoneUICallbacks {
  onReturnToUniverseMap(): void;
  onOpenSpacecraftConsole(): void;
  onSelectSpacecraftDest(destId: GalaxyDestinationId): void;
  onStartSpacecraftTravel(destId: GalaxyDestinationId): void;
  onReturnToGalaxyZone(): void;
  onSkipTravel(): void;
  onOpenLocalWorldMap(): void;
  onSelectLocalSubArea(subAreaId: string): void;
  onTravelToLocalSubArea(subAreaId: string): void;
  onCloseModal(): void;
  onTriggerInteract(): void;
  onExitVista(): void;
  onToggleCameraMode(): void;
  onAerialZoom(delta: number): void;
  onAerialReset(): void;
  onAerialFocusDest(id: string): void;
}

const SPACECRAFT_ICON_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path d="M12 2.5C14.8 5.2 16.5 9.2 16.5 13.5L19.5 16.5V19L15.2 17.6L12 20.5L8.8 17.6L4.5 19V16.5L7.5 13.5C7.5 9.2 9.2 5.2 12 2.5Z" stroke="#62F2FF" stroke-width="1.7" fill="rgba(98,242,255,0.22)" stroke-linejoin="round"/>
  <circle cx="12" cy="10.2" r="2.1" fill="#E8FBFF"/>
  <path d="M10.4 20.8L12 22.8L13.6 20.8" stroke="#FFD87E" stroke-width="1.6" stroke-linecap="round"/>
</svg>`;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTravelStageCopy(stage: SpacecraftTravelStage, targetName: string, isReturning: boolean): { kicker: string; title: string } {
  const destLabel = isReturning ? 'GALAXY ZONE' : targetName.toUpperCase();
  switch (stage) {
    case 'confirm':
      return { kicker: 'NAVIGATION LOCKED · COURSE CONFIRMED', title: `DESTINATION: ${destLabel}` };
    case 'boarding':
      return { kicker: 'STAGE 2 · BOARDING SEQUENCE', title: 'Sishna Boarding Personal Spacecraft…' };
    case 'takeoff':
      return { kicker: 'STAGE 3 · THRUSTERS ENGAGED', title: 'Liftoff into Deep Space' };
    case 'acceleration':
      return { kicker: 'STAGE 4 · WARP DRIVE CHARGING', title: 'Accelerating Toward Light Speed…' };
    case 'lightspeed':
      return { kicker: 'STAGE 5 · HYPERSPACE TRANSIT', title: `Light-Speed Jump to ${destLabel}` };
    case 'approach':
      return { kicker: 'STAGE 6 · EXITING HYPERSPACE', title: `Approaching ${destLabel}` };
    case 'arrival':
      return { kicker: 'STAGE 7 · DOCKING & LANDING', title: `Touching Down at ${destLabel}` };
    case 'welcome':
      return { kicker: 'ARRIVAL COMPLETE', title: isReturning ? 'WELCOME BACK TO GALAXY ZONE' : `WELCOME TO ${destLabel}` };
    default:
      return { kicker: '', title: '' };
  }
}

function buildLocalMapSvgShape(def: GalaxyDestinationDef): string {
  const accent = def.accentHex;
  switch (def.mapShape) {
    case 'ring':
    case 'viewpoint_ring':
      return `
        <circle cx="50" cy="50" r="39" fill="rgba(26,48,88,0.52)" stroke="${accent}" stroke-width="1.2" stroke-dasharray="2 1.5"/>
        <circle cx="50" cy="50" r="24" fill="rgba(42,82,140,0.42)" stroke="${accent}" stroke-width="0.9"/>
        <circle cx="50" cy="50" r="9" fill="rgba(92,232,255,0.38)" stroke="#ffffff" stroke-width="0.9"/>
      `;
    case 'nebula_ring':
      return `
        <ellipse cx="50" cy="50" rx="44" ry="38" fill="rgba(168,46,196,0.24)" stroke="rgba(232,110,255,0.45)" stroke-width="0.8"/>
        <circle cx="50" cy="50" r="21" fill="rgba(68,26,118,0.45)" stroke="${accent}" stroke-width="1.3"/>
      `;
    case 'spaceport':
      return `
        <rect x="12" y="10" width="76" height="80" rx="8" fill="rgba(24,42,74,0.55)" stroke="${accent}" stroke-width="1.1"/>
        <rect x="18" y="14" width="12" height="72" rx="2" fill="rgba(122,216,255,0.18)" stroke="${accent}" stroke-width="0.6" stroke-dasharray="2 2"/>
        <rect x="70" y="14" width="12" height="72" rx="2" fill="rgba(122,216,255,0.18)" stroke="${accent}" stroke-width="0.6" stroke-dasharray="2 2"/>
      `;
    case 'crater_moon':
      return `
        <circle cx="50" cy="50" r="41" fill="rgba(104,114,132,0.34)" stroke="${accent}" stroke-width="1.1"/>
        <circle cx="24" cy="36" r="10" fill="rgba(40,46,60,0.52)" stroke="rgba(220,232,255,0.45)" stroke-width="0.8"/>
        <circle cx="72" cy="34" r="7" fill="rgba(40,46,60,0.42)" stroke="rgba(220,232,255,0.35)" stroke-width="0.6"/>
      `;
    case 'alien_valley':
      return `
        <ellipse cx="50" cy="50" rx="42" ry="40" fill="rgba(128,36,114,0.34)" stroke="${accent}" stroke-width="1.1"/>
        <path d="M10 52 Q 35 46, 50 52 T 90 52" fill="none" stroke="#5ce8ff" stroke-width="3.2" stroke-opacity="0.58"/>
      `;
    case 'crystal_crown':
      return `
        <polygon points="50,8 84,26 90,62 66,90 34,90 10,62 16,26" fill="rgba(38,62,138,0.44)" stroke="${accent}" stroke-width="1.2"/>
        <polygon points="50,24 68,48 50,70 32,48" fill="rgba(122,210,255,0.28)" stroke="#d8f4ff" stroke-width="0.8"/>
      `;
    default:
      return `
        <ellipse cx="50" cy="50" rx="41" ry="39" fill="rgba(32,54,86,0.46)" stroke="${accent}" stroke-width="1.1"/>
      `;
  }
}

function buildSpacecraftConsoleModal(state: GalaxyHUDState): string {
  const selected = GALAXY_DESTINATION_BY_ID.get(state.selectedSpacecraftDestId) ?? GALAXY_DESTINATIONS[0];
  const isCurrent = state.mode === 'destination' && state.activeDestinationId === selected.id;

  return `
    <div id="gz-spacecraft-modal" class="interactive" style="position:fixed;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(4,8,24,0.82);backdrop-filter:blur(12px);">
      <div style="width:min(1040px,96vw);max-height:92dvh;display:flex;flex-direction:column;border-radius:20px;background:linear-gradient(160deg,rgba(10,18,46,0.97),rgba(18,14,44,0.97));border:1.5px solid rgba(98,242,255,0.48);box-shadow:0 22px 64px rgba(0,0,0,0.75);overflow:hidden;color:#eef6ff;">
        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-bottom:1px solid rgba(98,242,255,0.24);background:rgba(8,14,38,0.85);">
          <div style="display:flex;align-items:center;gap:10px;">
            ${SPACECRAFT_ICON_SVG}
            <div>
              <div style="font-size:10px;letter-spacing:0.16em;color:#7deeff;font-weight:800;">GALAXY ZONE · INTERPLANETARY NAVIGATION SYSTEM</div>
              <h2 style="margin:2px 0 0;font-size:19px;font-weight:800;letter-spacing:0.04em;color:#ffffff;">PERSONAL SPACECRAFT</h2>
            </div>
          </div>
          <button id="gz-sc-back" class="interactive" style="min-height:40px;padding:6px 16px;border-radius:10px;border:1px solid rgba(255,255,255,0.26);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">← BACK</button>
        </div>

        <!-- Body: Left 10-destination list + Right Large Destination Preview -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;padding:16px 20px;overflow-y:auto;flex:1;">
          <!-- Left: All 10 Destinations -->
          <div style="display:flex;flex-direction:column;gap:8px;max-height:62dvh;overflow-y:auto;padding-right:4px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;color:#a8c4e8;margin-bottom:2px;">SELECT DESTINATION (10 WORLDS)</div>
            ${GALAXY_DESTINATIONS.map((d) => {
              const active = d.id === selected.id;
              const here = state.mode === 'destination' && state.activeDestinationId === d.id;
              return `
                <button
                  class="interactive gz-dest-row"
                  data-gz-select-dest="${d.id}"
                  style="display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:8px 10px;border-radius:12px;cursor:pointer;border:1.5px solid ${active ? d.accentHex : 'rgba(130,170,220,0.22)'};background:${active ? 'linear-gradient(135deg,rgba(24,58,108,0.88),rgba(52,28,96,0.86))' : 'rgba(14,24,54,0.72)'};color:#fff;transition:all 0.15s ease;"
                >
                  <img src="${d.previewImage}" alt="${escapeHtml(d.name)}" style="width:52px;height:38px;object-fit:cover;border-radius:8px;border:1px solid rgba(255,255,255,0.2);flex-shrink:0;" />
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,0.14);color:${d.accentHex};font-size:10px;font-weight:800;flex-shrink:0;">${String(d.index).padStart(2, '0')}</span>
                      <span style="font-size:13px;font-weight:800;white-space:normal;">${escapeHtml(d.name)}</span>
                      ${here ? '<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(98,242,255,0.25);color:#8cf8ff;font-weight:700;">HERE</span>' : ''}
                    </div>
                    <div style="font-size:11px;color:#b2c8e8;margin-top:2px;">${escapeHtml(d.category)} · ${d.subAreas.length} Sub-Areas</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <!-- Right: Large Selected Destination Preview + Travel Action -->
          <div style="display:flex;flex-direction:column;gap:12px;background:rgba(8,14,34,0.78);border:1px solid rgba(120,190,255,0.26);border-radius:16px;padding:14px;">
            <div style="position:relative;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,0.18);aspect-ratio:16/9;background:#060a1e;">
              <img src="${selected.previewImage}" alt="${escapeHtml(selected.name)}" style="width:100%;height:100%;object-fit:cover;display:block;" />
              <div style="position:absolute;inset:auto 0 0 0;padding:10px 12px;background:linear-gradient(to top,rgba(4,8,24,0.94),transparent);">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:${selected.accentHex};">DESTINATION ${String(selected.index).padStart(2, '0')} · ${escapeHtml(selected.category.toUpperCase())}</div>
                <div style="font-size:19px;font-weight:800;color:#fff;">${escapeHtml(selected.name)}</div>
              </div>
            </div>

            <p style="margin:0;font-size:13px;line-height:1.52;color:#d6e6ff;">${escapeHtml(selected.description)}</p>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div style="padding:8px 10px;border-radius:10px;background:rgba(20,34,68,0.65);border:1px solid rgba(120,180,255,0.2);">
                <div style="font-size:10px;color:#8cb2dc;font-weight:700;">ARRIVAL ENTRANCE</div>
                <div style="font-size:12.5px;font-weight:800;color:#fff;margin-top:2px;">${escapeHtml(selected.entranceName)}</div>
              </div>
              <div style="padding:8px 10px;border-radius:10px;background:rgba(20,34,68,0.65);border:1px solid rgba(120,180,255,0.2);">
                <div style="font-size:10px;color:#8cb2dc;font-weight:700;">LOCAL MAP SUB-AREAS</div>
                <div style="font-size:12.5px;font-weight:800;color:${selected.accentHex};margin-top:2px;">${selected.subAreas.length} Explorable Areas</div>
              </div>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
              <button
                id="gz-sc-travel-btn"
                data-travel-dest="${selected.id}"
                class="interactive"
                style="flex:1;min-height:46px;padding:10px 18px;border-radius:12px;border:1.5px solid #8ef8ff;background:linear-gradient(135deg,#1898e8,#7838e8);color:#ffffff;font-size:15px;font-weight:800;letter-spacing:0.06em;cursor:pointer;box-shadow:0 8px 24px rgba(48,162,255,0.45);"
              >
                🚀 ${isCurrent ? 'RE-LAUNCH TO ' : 'TRAVEL TO '}${escapeHtml(selected.name.toUpperCase())}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildLocalWorldMapModal(state: GalaxyHUDState): string {
  if (!state.activeDestinationId) return '';
  const def = GALAXY_DESTINATION_BY_ID.get(state.activeDestinationId);
  if (!def) return '';
  const selectedSub =
    def.subAreas.find((s) => s.id === state.selectedLocalSubAreaId) ?? def.subAreas[0];
  const entrance = def.subAreas.find((s) => s.isEntrance) ?? def.subAreas[0];

  const pathLinesSvg = def.subAreas
    .filter((s) => s.id !== entrance.id)
    .map(
      (s) =>
        `<line x1="${entrance.mapX}" y1="${entrance.mapY}" x2="${s.mapX}" y2="${s.mapY}" stroke="${def.accentHex}" stroke-width="0.65" stroke-opacity="0.45" stroke-dasharray="1.5 1.2"/>`
    )
    .join('');

  return `
    <div id="gz-local-map-modal" class="interactive" style="position:fixed;inset:0;z-index:44;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(4,8,22,0.82);backdrop-filter:blur(10px);">
      <div style="width:min(1020px,96vw);max-height:92dvh;display:flex;flex-direction:column;border-radius:20px;background:linear-gradient(160deg,rgba(10,18,44,0.97),rgba(16,14,42,0.97));border:1.5px solid ${def.accentHex};box-shadow:0 22px 64px rgba(0,0,0,0.75);overflow:hidden;color:#eef6ff;">
        <!-- Header -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 18px;border-bottom:1px solid rgba(255,255,255,0.14);background:rgba(6,12,30,0.88);">
          <div>
            <div style="font-size:10px;letter-spacing:0.15em;color:${def.accentHex};font-weight:800;">INDIVIDUAL WORLD MAP · EXPLORE THIS WORLD</div>
            <h2 style="margin:2px 0 0;font-size:18px;font-weight:800;color:#fff;">${escapeHtml(def.name)} — ${def.subAreas.length} Local Sub-Areas</h2>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button id="gz-lm-aerial" class="interactive" style="min-height:38px;padding:6px 12px;border-radius:10px;border:1px solid rgba(98,242,255,0.5);background:rgba(20,62,102,0.72);color:#e6fbff;font-weight:700;font-size:12px;cursor:pointer;">🛰️ 3D Aerial View</button>
            <button id="gz-lm-close" class="interactive" style="min-height:38px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">✕ Close Map</button>
          </div>
        </div>

        <!-- Body: Interactive Geographical Map + Selected Sub-Area Detail -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;padding:16px 18px;overflow-y:auto;flex:1;">
          <!-- Interactive Geographical Map Canvas -->
          <div style="position:relative;aspect-ratio:1/1;max-height:58dvh;width:100%;margin:0 auto;border-radius:16px;background:radial-gradient(circle at 50% 45%,rgba(22,36,78,0.92),rgba(6,10,26,0.98));border:1px solid rgba(130,190,255,0.3);overflow:hidden;">
            <svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%;">
              ${buildLocalMapSvgShape(def)}
              ${pathLinesSvg}
            </svg>

            <!-- Live Sishna Pin -->
            <div style="position:absolute;left:${state.playerNormX.toFixed(1)}%;top:${state.playerNormY.toFixed(1)}%;transform:translate(-50%,-100%);z-index:6;pointer-events:none;padding:2px 7px;border-radius:999px;background:linear-gradient(135deg,#ff62a8,#34b8ff);border:1.5px solid #fff;color:#fff;font-size:10px;font-weight:800;box-shadow:0 4px 12px rgba(0,0,0,0.5);">📍 Sishna</div>

            <!-- All Sub-Area Interactive Pins -->
            ${def.subAreas
              .map((s) => {
                const isSel = selectedSub?.id === s.id;
                return `
                  <button
                    class="interactive gz-local-pin"
                    data-gz-subarea="${s.id}"
                    title="${escapeHtml(s.name)}"
                    style="position:absolute;left:${s.mapX}%;top:${s.mapY}%;transform:translate(-50%,-50%);z-index:${isSel ? 5 : 3};display:flex;align-items:center;gap:4px;padding:3px 8px 3px 5px;border-radius:999px;cursor:pointer;border:1.5px solid ${isSel ? '#ffffff' : def.accentHex};background:${isSel ? 'linear-gradient(135deg,#1898e8,#7e38e8)' : 'rgba(8,16,38,0.90)'};color:#fff;font-size:10.5px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.55);"
                  >
                    <span style="display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;background:rgba(255,255,255,0.18);color:${isSel ? '#fff' : def.accentHex};font-size:9.5px;font-weight:800;">${s.index}</span>
                    <span>${escapeHtml(s.name)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>

          <!-- Right: Sub-Area List & GO / TRAVEL TO LOCATION -->
          <div style="display:flex;flex-direction:column;gap:10px;max-height:58dvh;overflow-y:auto;">
            ${
              selectedSub
                ? `
              <div style="padding:14px;border-radius:14px;background:rgba(14,24,56,0.88);border:1.5px solid ${def.accentHex};">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.14em;color:${def.accentHex};">SELECTED SUB-AREA ${String(selectedSub.index).padStart(2, '0')}${selectedSub.isEntrance ? ' · MAIN ENTRANCE' : ''}</div>
                <div style="font-size:18px;font-weight:800;color:#fff;margin-top:3px;">${selectedSub.icon} ${escapeHtml(selectedSub.name)}</div>
                <p style="margin:6px 0 12px;font-size:13px;line-height:1.5;color:#d6e6ff;">${escapeHtml(selectedSub.description)}</p>
                <button
                  id="gz-lm-go-btn"
                  data-gz-go-subarea="${selectedSub.id}"
                  class="interactive"
                  style="width:100%;min-height:44px;padding:9px 16px;border-radius:11px;border:1.5px solid #96f8ff;background:linear-gradient(135deg,#1898e8,#7838e8);color:#fff;font-size:14px;font-weight:800;letter-spacing:0.04em;cursor:pointer;"
                >
                  ✨ GO / TRAVEL TO ${escapeHtml(selectedSub.name.toUpperCase())}
                </button>
              </div>
            `
                : ''
            }

            <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;color:#9ebce0;margin-top:2px;">ALL ${def.subAreas.length} SUB-AREAS IN ${escapeHtml(def.name.toUpperCase())}</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:6px;">
              ${def.subAreas
                .map((s) => {
                  const isSel = selectedSub?.id === s.id;
                  return `
                    <button
                      class="interactive"
                      data-gz-subarea="${s.id}"
                      style="display:flex;align-items:center;gap:6px;padding:7px 9px;border-radius:10px;text-align:left;cursor:pointer;border:1px solid ${isSel ? def.accentHex : 'rgba(120,160,210,0.22)'};background:${isSel ? 'rgba(36,72,132,0.85)' : 'rgba(12,20,46,0.72)'};color:#fff;font-size:11.5px;font-weight:700;"
                    >
                      <span style="color:${def.accentHex};font-weight:800;">${String(s.index).padStart(2, '0')}</span>
                      <span style="white-space:normal;">${escapeHtml(s.name)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function buildGalaxyZoneHUDHtml(state: GalaxyHUDState): string {
  const isCoarse =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860);

  const isTraveling = state.travelStage !== 'idle';
  const travelCopy = getTravelStageCopy(state.travelStage, state.travelTargetName, state.travelIsReturning);
  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal && !isTraveling;

  const promptText =
    isTraveling || state.isViewingVista || isAerial || state.activeModal
      ? ''
      : state.isSeated
        ? `Stand Up (${state.seatedLabel})`
        : state.nearestInteractable
          ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
          : '';

  return `
    <div id="gz-hud">
      <!-- SPACECRAFT TRAVEL CINEMATIC TELEMETRY OVERLAY -->
      <div id="gz-travel-overlay" class="${isTraveling ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:40;display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:24px 16px;">
        <div style="text-align:center;padding:12px 24px;border-radius:16px;background:rgba(6,12,32,0.84);backdrop-filter:blur(10px);border:1.5px solid rgba(98,242,255,0.65);box-shadow:0 12px 36px rgba(0,0,0,0.65);">
          <div id="gz-travel-kicker" style="font-size:11px;letter-spacing:0.18em;color:#78f0ff;font-weight:800;">${escapeHtml(travelCopy.kicker)}</div>
          <div id="gz-travel-title" style="font-size:20px;font-weight:800;color:#ffffff;margin-top:3px;letter-spacing:0.05em;">${escapeHtml(travelCopy.title)}</div>
          <div style="width:min(340px,74vw);height:6px;border-radius:999px;background:rgba(255,255,255,0.14);margin:10px auto 0;overflow:hidden;">
            <div id="gz-travel-bar" style="width:${Math.round(state.travelProgress * 100)}%;height:100%;background:linear-gradient(90deg,#3ce4ff,#a45eff,#ffd87e);transition:width 0.1s linear;"></div>
          </div>
        </div>
        <button id="gz-travel-skip" class="interactive" style="pointer-events:auto;min-height:40px;padding:8px 18px;border-radius:999px;border:1px solid rgba(255,255,255,0.3);background:rgba(10,18,44,0.82);color:#e6f6ff;font-size:12px;font-weight:700;cursor:pointer;">Skip Flight ⏭</button>
      </div>

      <!-- CINEMATIC ARRIVAL WELCOME BANNER -->
      <div id="gz-welcome-banner" class="${!isTraveling && state.welcomeBannerText ? '' : 'hidden'}" style="position:fixed;top:86px;left:50%;transform:translateX(-50%);z-index:30;pointer-events:none;padding:11px 26px;border-radius:999px;background:linear-gradient(135deg,rgba(12,24,62,0.92),rgba(52,20,92,0.92));border:1.5px solid #86f4ff;color:#ffffff;font-size:16px;font-weight:800;letter-spacing:0.12em;box-shadow:0 10px 30px rgba(0,0,0,0.58);white-space:nowrap;">
        ✨ ${escapeHtml(state.welcomeBannerText)}
      </div>

      <!-- AERIAL 3D OVERLAY -->
      <div id="gz-aerial-overlay" class="${isAerial ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:21;">
        ${state.aerialMarkers
          .map(
            (m) => `
          <button
            class="interactive"
            id="gz-aerial-pin-${m.id}"
            data-gz-aerial-id="${m.id}"
            style="position:fixed;left:${(m.screenX * 100).toFixed(2)}%;top:${(m.screenY * 100).toFixed(2)}%;transform:translate(-50%,-50%);display:${m.visible ? 'flex' : 'none'};align-items:center;gap:5px;padding:4px 10px 4px 6px;border-radius:999px;background:rgba(8,18,44,0.90);border:1px solid rgba(98,242,255,0.72);color:#fff;font-size:11px;font-weight:700;white-space:nowrap;cursor:pointer;"
          >
            <span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(98,242,255,0.22);color:#9cf8ff;font-size:10px;font-weight:800;">${m.index}</span>
            <span>${escapeHtml(m.label)}</span>
          </button>`
          )
          .join('')}
        <div style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:8px 14px;border-radius:16px;background:rgba(8,18,44,0.92);border:1px solid rgba(98,242,255,0.52);pointer-events:auto;">
          <button class="interactive" id="gz-aerial-zoom-in" style="min-height:40px;min-width:40px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;cursor:pointer;">＋</button>
          <button class="interactive" id="gz-aerial-zoom-out" style="min-height:40px;min-width:40px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-weight:700;cursor:pointer;">－</button>
          <button class="interactive" id="gz-aerial-reset" style="min-height:40px;padding:6px 13px;border-radius:10px;border:1px solid rgba(98,242,255,0.5);background:rgba(20,64,112,0.65);color:#fff;font-weight:700;font-size:12px;cursor:pointer;">⟲ Reset View</button>
          <button class="interactive" id="gz-aerial-return" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,150,150,0.58);background:rgba(168,48,62,0.56);color:#fff;font-weight:700;font-size:12px;cursor:pointer;">✕ Return to Sishna</button>
        </div>
      </div>

      <!-- TELESCOPE / PANORAMIC VISTA OVERLAY -->
      <div id="gz-vista-overlay" class="${state.isViewingVista ? '' : 'hidden'}" style="position:fixed;inset:0;pointer-events:none;z-index:25;">
        <div style="position:fixed;top:18px;left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(8,16,42,0.92);border:1px solid rgba(98,242,255,0.65);color:#e8fbff;font-size:13px;font-weight:700;">
          🔭 ${escapeHtml(state.vistaTitle)} · Drag to Gaze Across the Cosmos
        </div>
        <div style="position:fixed;bottom:24px;left:50%;transform:translateX(-50%);pointer-events:auto;">
          <button class="interactive" id="gz-vista-exit" style="min-height:44px;padding:8px 18px;border-radius:12px;border:1px solid rgba(98,242,255,0.78);background:rgba(14,42,82,0.92);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">✕ Exit Cosmic View (E / Esc)</button>
        </div>
      </div>

      <!-- TOP HUD BAR -->
      <header class="harbour-top-bar ${isTraveling || state.isViewingVista ? 'hidden' : ''}" id="gz-top-bar">
        <div class="harbour-loc-block" style="flex-wrap:wrap;">
          ${
            state.mode === 'destination'
              ? `
            <button class="harbour-back-btn interactive" id="gz-return-galaxy-btn" style="background:linear-gradient(135deg,rgba(48,30,104,0.92),rgba(20,76,128,0.92));border-color:rgba(146,232,255,0.68);">
              <span>🚀</span>
              <span>RETURN TO GALAXY ZONE</span>
            </button>
          `
              : `
            <button class="harbour-back-btn interactive" id="gz-back-universe-btn" title="Back to Galaxy Zone Overview Map">
              <span>←</span>
              <span>Universe Map</span>
            </button>
          `
          }

          <div class="harbour-title-pill">
            <span class="harbour-title-main" id="gz-title-main">${escapeHtml(state.destinationName.toUpperCase())}</span>
            <span class="harbour-zone-sub" id="gz-zone-label">${escapeHtml(state.currentSubAreaName)}</span>
          </div>

          ${
            state.mode === 'destination'
              ? `
            <button class="harbour-back-btn interactive" id="gz-explore-world-btn" style="background:linear-gradient(135deg,rgba(18,128,216,0.92),rgba(116,46,214,0.92));border-color:#98f6ff;color:#fff;font-weight:800;">
              <span>🗺️</span>
              <span>EXPLORE THIS WORLD</span>
            </button>
          `
              : ''
          }

          <!-- PROMINENT PERSONAL SPACECRAFT BUTTON -->
          <button
            class="harbour-back-btn interactive"
            id="gz-personal-spacecraft-btn"
            style="background:linear-gradient(135deg,rgba(18,148,224,0.95),rgba(128,48,228,0.95));border:1.5px solid #96f8ff;color:#ffffff;font-weight:800;box-shadow:0 4px 18px rgba(64,196,255,0.45);"
          >
            ${SPACECRAFT_ICON_SVG}
            <span>PERSONAL SPACECRAFT</span>
          </button>
        </div>

        <div class="harbour-controls-hint" id="gz-controls-hint">
          ${
            isCoarse
              ? 'Tap ground to walk · Drag to orbit · Tap Personal Spacecraft to travel'
              : 'Click ground to walk · WASD: Move · Drag: Orbit · V: 3D Aerial View'
          }
        </div>
      </header>

      <!-- LIVE FEEDBACK TOAST -->
      <div class="harbour-nav-feedback ${state.navFeedback ? '' : 'hidden'}" id="gz-nav-feedback" style="position:fixed;bottom:130px;left:50%;transform:translateX(-50%);padding:6px 15px;border-radius:999px;background:rgba(8,18,44,0.92);border:1px solid rgba(98,242,255,0.65);color:#e8fbff;font-size:13px;font-weight:600;pointer-events:none;z-index:22;">
        ${escapeHtml(state.navFeedback)}
      </div>

      <!-- CONTEXTUAL INTERACTION PROMPT -->
      <div class="harbour-prompt-wrap ${promptText ? '' : 'hidden'}" id="gz-prompt-wrap" style="display:flex;align-items:center;gap:10px;justify-content:center;">
        <button class="harbour-prompt-btn interactive" id="gz-interact-btn">
          <span class="harbour-key-cap">${isCoarse ? 'TAP' : 'E'}</span>
          <span id="gz-prompt-text">${escapeHtml(promptText)}</span>
        </button>
      </div>

      <!-- LANDMARK INFO MODAL -->
      ${
        state.activeModal === 'info_console'
          ? `
        <div class="harbour-modal-backdrop interactive" id="gz-info-modal">
          <div class="harbour-modal-card interactive">
            <div class="harbour-modal-head">
              <div>
                <div class="harbour-modal-kicker">${escapeHtml(state.destinationName.toUpperCase())} · SUB-AREA LANDMARK</div>
                <h2 class="harbour-modal-title">${escapeHtml(state.infoModalTitle)}</h2>
              </div>
              <button class="close-btn interactive" id="gz-info-close" aria-label="Close">✕</button>
            </div>
            <div class="harbour-modal-body">
              <p class="harbour-modal-intro">${escapeHtml(state.infoModalBody)}</p>
            </div>
            <div class="harbour-modal-foot">
              <button class="exp-mp-back-btn interactive" id="gz-info-done">Continue Exploring</button>
            </div>
          </div>
        </div>
      `
          : ''
      }

      ${state.activeModal === 'spacecraft_console' ? buildSpacecraftConsoleModal(state) : ''}
      ${state.activeModal === 'local_map' ? buildLocalWorldMapModal(state) : ''}
    </div>
  `;
}

export function updateGalaxyZoneHUDLive(root: HTMLElement, state: GalaxyHUDState): void {
  const isTraveling = state.travelStage !== 'idle';
  const travelOverlay = root.querySelector('#gz-travel-overlay');
  if (travelOverlay) {
    travelOverlay.classList.toggle('hidden', !isTraveling);
    if (isTraveling) {
      const copy = getTravelStageCopy(state.travelStage, state.travelTargetName, state.travelIsReturning);
      const kicker = root.querySelector('#gz-travel-kicker');
      const title = root.querySelector('#gz-travel-title');
      const bar = root.querySelector<HTMLElement>('#gz-travel-bar');
      if (kicker) kicker.textContent = copy.kicker;
      if (title) title.textContent = copy.title;
      if (bar) bar.style.width = `${Math.round(state.travelProgress * 100)}%`;
    }
  }

  const welcome = root.querySelector('#gz-welcome-banner');
  if (welcome) {
    const show = !isTraveling && Boolean(state.welcomeBannerText);
    welcome.classList.toggle('hidden', !show);
    if (show) welcome.textContent = `✨ ${state.welcomeBannerText}`;
  }

  const topBar = root.querySelector('#gz-top-bar');
  if (topBar) topBar.classList.toggle('hidden', isTraveling || state.isViewingVista);

  const titleEl = root.querySelector('#gz-title-main');
  if (titleEl) titleEl.textContent = state.destinationName.toUpperCase();

  const subEl = root.querySelector('#gz-zone-label');
  if (subEl) subEl.textContent = state.currentSubAreaName;

  const fb = root.querySelector('#gz-nav-feedback');
  if (fb) {
    fb.classList.toggle('hidden', !state.navFeedback);
    if (state.navFeedback) fb.textContent = state.navFeedback;
  }

  const isAerial = state.cameraMode === 'aerial' && !state.isViewingVista && !state.activeModal && !isTraveling;
  const aerialOverlay = root.querySelector('#gz-aerial-overlay');
  if (aerialOverlay) {
    aerialOverlay.classList.toggle('hidden', !isAerial);
    if (isAerial) {
      for (const m of state.aerialMarkers) {
        const pin = root.querySelector<HTMLElement>(`#gz-aerial-pin-${m.id}`);
        if (pin) {
          pin.style.display = m.visible ? 'flex' : 'none';
          pin.style.left = `${(m.screenX * 100).toFixed(2)}%`;
          pin.style.top = `${(m.screenY * 100).toFixed(2)}%`;
        }
      }
    }
  }

  const vistaOverlay = root.querySelector('#gz-vista-overlay');
  if (vistaOverlay) vistaOverlay.classList.toggle('hidden', !state.isViewingVista);

  const promptWrap = root.querySelector('#gz-prompt-wrap');
  const promptTextEl = root.querySelector('#gz-prompt-text');
  const promptText =
    isTraveling || state.isViewingVista || isAerial || state.activeModal
      ? ''
      : state.isSeated
        ? `Stand Up (${state.seatedLabel})`
        : state.nearestInteractable
          ? `${state.nearestInteractable.actionVerb} — ${state.nearestInteractable.label}`
          : '';
  if (promptWrap) promptWrap.classList.toggle('hidden', !promptText);
  if (promptTextEl && promptText) promptTextEl.textContent = promptText;
}

export function bindGalaxyZoneHUDEvents(root: HTMLElement, cb: GalaxyZoneUICallbacks): void {
  root.querySelector('#gz-back-universe-btn')?.addEventListener('click', () => cb.onReturnToUniverseMap());
  root.querySelector('#gz-return-galaxy-btn')?.addEventListener('click', () => cb.onReturnToGalaxyZone());
  root.querySelector('#gz-personal-spacecraft-btn')?.addEventListener('click', () => cb.onOpenSpacecraftConsole());
  root.querySelector('#gz-explore-world-btn')?.addEventListener('click', () => cb.onOpenLocalWorldMap());
  root.querySelector('#gz-interact-btn')?.addEventListener('click', () => cb.onTriggerInteract());
  root.querySelector('#gz-vista-exit')?.addEventListener('click', () => cb.onExitVista());
  root.querySelector('#gz-travel-skip')?.addEventListener('click', () => cb.onSkipTravel());

  // Spacecraft console modal
  root.querySelector('#gz-sc-back')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelectorAll<HTMLButtonElement>('[data-gz-select-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.gzSelectDest as GalaxyDestinationId | undefined;
      if (id) cb.onSelectSpacecraftDest(id);
    });
  });
  root.querySelector('#gz-sc-travel-btn')?.addEventListener('click', (e) => {
    const id = (e.currentTarget as HTMLButtonElement).dataset.travelDest as GalaxyDestinationId | undefined;
    if (id) cb.onStartSpacecraftTravel(id);
  });

  // Local World Map modal
  root.querySelector('#gz-lm-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#gz-lm-aerial')?.addEventListener('click', () => {
    cb.onCloseModal();
    cb.onToggleCameraMode();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-gz-subarea]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.gzSubarea;
      if (id) cb.onSelectLocalSubArea(id);
    });
  });
  root.querySelector('#gz-lm-go-btn')?.addEventListener('click', (e) => {
    const id = (e.currentTarget as HTMLButtonElement).dataset.gzGoSubarea;
    if (id) cb.onTravelToLocalSubArea(id);
  });

  // Landmark info modal
  root.querySelector('#gz-info-close')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#gz-info-done')?.addEventListener('click', () => cb.onCloseModal());

  // Aerial controls
  root.querySelector('#gz-aerial-zoom-in')?.addEventListener('click', () => cb.onAerialZoom(-140));
  root.querySelector('#gz-aerial-zoom-out')?.addEventListener('click', () => cb.onAerialZoom(140));
  root.querySelector('#gz-aerial-reset')?.addEventListener('click', () => cb.onAerialReset());
  root.querySelector('#gz-aerial-return')?.addEventListener('click', () => cb.onToggleCameraMode());
  root.querySelectorAll<HTMLButtonElement>('[data-gz-aerial-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.gzAerialId;
      if (id) cb.onAerialFocusDest(id);
    });
  });
}
