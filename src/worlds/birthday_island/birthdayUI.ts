import {
  BIRTHDAY_ZONES,
  type BirthdayHUDState,
  type BirthdayLightingMode,
  type SpecialCakeRecipientId,
} from './birthdayTypes';

export interface BirthdayHUDCallbacks {
  onExitToLobby(): void;
  onInteract(): void;
  onStartCeremony(): void;
  onConfirmWishAndBlow(): void;
  onCutCake(): void;
  onGiveCakeTo(id: SpecialCakeRecipientId): void;
  onReceiveCakeFrom(id: SpecialCakeRecipientId): void;
  onServeGuests(): void;
  onOpenGift(index: number): void;
  onStartPhoto(kind: 'solo' | 'family' | 'friends' | 'companions'): void;
  onExitPhoto(): void;
  onStartDance(kind: 'solo' | 'companion' | 'group'): void;
  onStopDance(): void;
  onAddWish(text: string): void;
  onToggleFireworks(): void;
  onLaunchFireworkSalvo(): void;
  onToggleLanterns(): void;
  onSetLighting(mode: BirthdayLightingMode): void;
  onStandUp(): void;
  onCloseModal(): void;
  onWalkToZone(zoneId: string): void;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildBirthdayHUDHtml(state: BirthdayHUDState): string {
  const modalHtml = buildBirthdayModalHtml(state);

  const stageActionBar =
    state.activeSharingAction
      ? `<div class="bday-pill" style="background:rgba(32,14,48,0.86);border-color:rgba(255,214,132,0.82);color:#fff6dc;font-weight:800;">🍰 ${esc(state.activeSharingAction)}</div>`
      : state.ceremonyStage === 'ready_to_cut'
        ? `<button class="bday-primary-cta interactive" id="bday-cut-cake-btn">🔪 CUT BIRTHDAY CAKE</button>`
        : state.ceremonyStage === 'special_sharing' && state.activeModal !== 'cake_sharing'
          ? `<button class="bday-primary-cta interactive" id="bday-open-sharing-btn">🍰 SHARE CAKE WITH FAMILY &amp; COMPANIONS</button>`
          : state.nearestPrompt && !state.activeModal
            ? `<button class="bday-primary-cta interactive" id="bday-interact-btn">✨ ${esc(state.nearestPrompt.actionVerb)} · ${esc(state.nearestPrompt.label)}</button>`
            : '';

  const activityExitPill = state.photoModeLabel
    ? `<button class="bday-pill interactive" id="bday-exit-photo-btn">📸 Exit ${esc(state.photoModeLabel)}</button>`
    : state.isDancing
      ? `<button class="bday-pill interactive" id="bday-stop-dance-btn">💃 Stop ${esc(state.danceModeLabel)}</button>`
      : state.isSeated
        ? `<button class="bday-pill interactive" id="bday-stand-up-btn">🪑 Stand Up (${esc(state.seatedLabel)})</button>`
        : '';

  return `
    <div id="birthday-hud-wrap" class="birthday-hud-wrap">
      <!-- Top Bar -->
      <div class="bday-top-bar">
        <div class="bday-top-left">
          <button class="bday-back-btn interactive" id="bday-exit-lobby-btn" title="Return to Royal Palace Lobby">
            <span>←</span><span>LOBBY</span>
          </button>
          <div class="bday-zone-card">
            <div class="bday-zone-kicker">🎂 SISHNA'S BIRTHDAY SURPRISE · 27 DEC</div>
            <div class="bday-zone-title" id="bday-zone-name">${esc(state.zoneName)}</div>
            <div class="bday-zone-sub" id="bday-zone-sub">${esc(state.zoneSubtitle)}</div>
          </div>
        </div>

        <div class="bday-top-controls interactive">
          <button class="bday-mini-btn ${state.lightingMode === 'evening' ? 'active' : ''}" data-bday-light="evening" title="Rose-Gold Evening">🌆</button>
          <button class="bday-mini-btn ${state.lightingMode === 'night' ? 'active' : ''}" data-bday-light="night" title="Starlight Night">🌙</button>
          <button class="bday-mini-btn ${state.lightingMode === 'daylight' ? 'active' : ''}" data-bday-light="daylight" title="Sunny Daylight">☀️</button>
          <button class="bday-mini-btn ${state.fireworksActive ? 'active' : ''}" id="bday-fw-toggle-btn" title="Toggle Fireworks Display">🎆</button>
          <button class="bday-mini-btn ${state.lanternsGlowing ? 'active' : ''}" id="bday-lantern-toggle-btn" title="Toggle Lanterns">🏮</button>
        </div>
      </div>

      ${state.bannerText ? `<div class="bday-banner" id="bday-banner">${esc(state.bannerText)}</div>` : ''}
      ${state.feedbackText ? `<div class="bday-feedback" id="bday-feedback">${esc(state.feedbackText)}</div>` : ''}

      <!-- Quick Celebration Destination Bar (Bottom Left) -->
      <div class="bday-quick-nav interactive" aria-label="Birthday Island Destinations">
        ${BIRTHDAY_ZONES.slice(1, 7)
          .map(
            (z) => `<button class="bday-quick-btn" data-bday-zone="${z.id}" title="${esc(z.name)}"><span>${z.icon}</span><span>${esc(z.name.split(' ')[0])}</span></button>`
          )
          .join('')}
      </div>

      <!-- Bottom Center Primary Interaction / Ceremony Prompt -->
      <div class="bday-bottom-center">
        ${activityExitPill}
        ${stageActionBar}
      </div>

      ${modalHtml}
    </div>
  `;
}

function buildBirthdayModalHtml(state: BirthdayHUDState): string {
  if (!state.activeModal) return '';

  if (state.activeModal === 'ceremony_wish') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card">
          <div class="bday-modal-badge">🕯️ BIRTHDAY WISH CEREMONY · 27 DECEMBER</div>
          <h2 class="bday-modal-title">Make Your Birthday Wish, Sishna</h2>
          <p class="bday-modal-desc">
            Amma (Swapna), Achan (Mohanan), Sahishna, Aswin, and all your friends are singing and clapping around your cake.
            Close your eyes and make a private birthday wish—your wish stays completely private with you.
          </p>
          <div class="bday-modal-actions">
            <button class="bday-primary-cta interactive" id="bday-confirm-wish-btn">🌬️ MAKE WISH &amp; BLOW OUT CANDLES</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'cake_sharing') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card bday-modal-wide">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">🍰 SPECIAL FIRST CAKE SHARING</div>
              <h2 class="bday-modal-title">Share Birthday Cake with Family &amp; Companions</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <p class="bday-modal-desc">
            Choose individually when to offer cake to your four special recipients—Mother, Father, Sahishna, and Aswin—or let them offer a piece back to you.
          </p>
          <div class="bday-sharing-grid">
            ${state.specialRecipients
              .map(
                (r) => `
                <div class="bday-sharing-card" style="border-color:${r.accentColor}66;">
                  <div class="bday-sharing-name" style="color:${r.accentColor};">${esc(r.name)}</div>
                  <div class="bday-sharing-role">${esc(r.roleLabel)}</div>
                  <div class="bday-sharing-btns">
                    <button class="bday-action-sm interactive ${r.givenToThem ? 'done' : ''}" data-give-cake="${r.id}">
                      ${r.givenToThem ? '✓ Gave Cake' : `🍰 Give Cake to ${esc(r.name.split(' ')[0])}`}
                    </button>
                    <button class="bday-action-sm interactive ${r.receivedFromThem ? 'done' : ''}" data-recv-cake="${r.id}">
                      ${r.receivedFromThem ? '✓ Received Cake' : `💖 ${esc(r.name.split(' ')[0])} Gives to Sishna`}
                    </button>
                  </div>
                </div>`
              )
              .join('')}
          </div>
          <div class="bday-modal-actions" style="margin-top:14px;">
            <button class="bday-primary-cta interactive" id="bday-serve-guests-btn">
              ${state.guestsServedCake ? '🎉 Cake Served to All Guests · Launch Fireworks!' : '🎉 SERVE CAKE TO NIRANJAN, ANTONY, SNEHA & ALL GUESTS'}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'photo_booth') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">📸 BIRTHDAY PHOTO GARDEN</div>
              <h2 class="bday-modal-title">Choose a Birthday Photo Pose</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <div class="bday-activity-grid">
            <button class="bday-action-sm interactive" data-photo-kind="family">👨‍👩‍👧‍👧 Family Photo (Amma, Achan, Sahishna &amp; Aswin)</button>
            <button class="bday-action-sm interactive" data-photo-kind="friends">👯 Friends Group Photo (Niranjan, Antony, Sneha &amp; Friends)</button>
            <button class="bday-action-sm interactive" data-photo-kind="companions">✨ Companion Photo (Sahishna &amp; Aswin)</button>
            <button class="bday-action-sm interactive" data-photo-kind="solo">👑 Solo Birthday Portrait</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'gift_area') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card bday-modal-wide">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">🎁 ROYAL GIFT PAVILION</div>
              <h2 class="bday-modal-title">Sishna's Birthday Presents</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <div class="bday-sharing-grid">
            ${state.gifts
              .map(
                (g) => `
                <div class="bday-sharing-card" style="border-color:${g.colorHex}88;">
                  <div class="bday-sharing-name" style="color:${g.colorHex};">${g.opened ? '✨ ' : '🎁 '}${esc(g.title)}</div>
                  <div class="bday-sharing-role">${esc(g.fromLabel)}</div>
                  <p style="font-size:12px;color:#eee3f8;margin:6px 0 8px;line-height:1.4;">${g.opened ? esc(g.description) : 'Wrapped with a shimmering golden ribbon. Tap to unwrap!'}</p>
                  <button class="bday-action-sm interactive ${g.opened ? 'done' : ''}" data-open-gift="${g.index}">
                    ${g.opened ? '✓ Opened' : '🎀 Unwrap Gift'}
                  </button>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'dance_area') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">💃 STARLIGHT DANCE FLOOR</div>
              <h2 class="bday-modal-title">Celebrate with Music &amp; Dance</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <div class="bday-activity-grid">
            <button class="bday-action-sm interactive" data-dance-kind="solo">✨ Solo Starlight Dance</button>
            <button class="bday-action-sm interactive" data-dance-kind="companion">💫 Dance with Companions</button>
            <button class="bday-action-sm interactive" data-dance-kind="group">🎉 Group Celebration Dance (Everyone!)</button>
            <button class="bday-action-sm interactive" id="bday-modal-fw-btn">🎆 Launch Celebration Fireworks</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'refreshments') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">🧁 REFRESHMENT &amp; BANQUET TERRACE</div>
              <h2 class="bday-modal-title">Birthday Treats &amp; Drinks</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <p class="bday-modal-desc">
            Enjoy slices of Sishna’s Birthday Cake, Rose-Cardamom Mocktails, Fruit Tartlets, and warm festive snacks with your guests.
          </p>
          <div class="bday-activity-grid">
            <button class="bday-action-sm interactive" id="bday-ref-serve-btn">🍰 Serve Cake &amp; Refreshments to Guests</button>
            <button class="bday-action-sm interactive" id="bday-close-modal-btn-2">✨ Return to Terrace</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'wishes_board') {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card bday-modal-wide">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge">✨ MAGICAL BIRTHDAY WISHES TREE</div>
              <h2 class="bday-modal-title">Birthday Wishes Display</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <div class="bday-wish-list">
            ${state.wishes
              .slice(0, 6)
              .map(
                (w) => `
                <div class="bday-wish-card" style="border-left:4px solid ${w.color};">
                  <div style="font-size:11px;font-weight:800;color:${w.color};">${esc(w.author)}</div>
                  <div style="font-size:13px;color:#fff6fb;margin-top:3px;">${esc(w.text)}</div>
                </div>`
              )
              .join('')}
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <input type="text" id="bday-wish-input" maxlength="140" placeholder="Write a birthday wish card to hang on the tree…" style="flex:1;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,210,160,0.45);background:rgba(16,12,34,0.85);color:#fff;font-size:13px;" />
            <button class="bday-primary-cta interactive" id="bday-add-wish-btn" style="padding:10px 16px;">✨ HANG WISH</button>
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeModal === 'npc_dialogue' && state.dialogue) {
    return `
      <div class="bday-modal-backdrop interactive">
        <div class="bday-modal-card">
          <div class="bday-modal-header">
            <div>
              <div class="bday-modal-badge" style="color:${state.dialogue.accentColor};">${esc(state.dialogue.roleLabel)}</div>
              <h2 class="bday-modal-title">${esc(state.dialogue.name)}</h2>
            </div>
            <button class="bday-close-btn interactive" id="bday-close-modal-btn">✕</button>
          </div>
          <p class="bday-modal-desc" style="font-size:15px;color:#fff7fc;">“${esc(state.dialogue.text)}”</p>
          <div class="bday-modal-actions">
            <button class="bday-primary-cta interactive" id="bday-close-modal-btn-2">💖 Thank You!</button>
          </div>
        </div>
      </div>
    `;
  }

  return '';
}

export function bindBirthdayHUDEvents(root: HTMLElement, cb: BirthdayHUDCallbacks): void {
  root.querySelector('#bday-exit-lobby-btn')?.addEventListener('click', () => cb.onExitToLobby());
  root.querySelector('#bday-interact-btn')?.addEventListener('click', () => cb.onInteract());
  root.querySelector('#bday-cut-cake-btn')?.addEventListener('click', () => cb.onCutCake());
  root.querySelector('#bday-open-sharing-btn')?.addEventListener('click', () => cb.onInteract());
  root.querySelector('#bday-confirm-wish-btn')?.addEventListener('click', () => cb.onConfirmWishAndBlow());
  root.querySelector('#bday-serve-guests-btn')?.addEventListener('click', () => cb.onServeGuests());
  root.querySelector('#bday-ref-serve-btn')?.addEventListener('click', () => cb.onServeGuests());
  root.querySelector('#bday-fw-toggle-btn')?.addEventListener('click', () => cb.onToggleFireworks());
  root.querySelector('#bday-modal-fw-btn')?.addEventListener('click', () => cb.onLaunchFireworkSalvo());
  root.querySelector('#bday-lantern-toggle-btn')?.addEventListener('click', () => cb.onToggleLanterns());
  root.querySelector('#bday-exit-photo-btn')?.addEventListener('click', () => cb.onExitPhoto());
  root.querySelector('#bday-stop-dance-btn')?.addEventListener('click', () => cb.onStopDance());
  root.querySelector('#bday-stand-up-btn')?.addEventListener('click', () => cb.onStandUp());
  root.querySelector('#bday-close-modal-btn')?.addEventListener('click', () => cb.onCloseModal());
  root.querySelector('#bday-close-modal-btn-2')?.addEventListener('click', () => cb.onCloseModal());

  root.querySelectorAll<HTMLButtonElement>('[data-bday-light]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onSetLighting(btn.dataset.bdayLight as BirthdayLightingMode);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-bday-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const zid = btn.dataset.bdayZone;
      if (zid) cb.onWalkToZone(zid);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-give-cake]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.giveCake as SpecialCakeRecipientId;
      if (id) cb.onGiveCakeTo(id);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-recv-cake]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.recvCake as SpecialCakeRecipientId;
      if (id) cb.onReceiveCakeFrom(id);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-open-gift]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onOpenGift(Number(btn.dataset.openGift));
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-photo-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onStartPhoto(btn.dataset.photoKind as 'solo' | 'family' | 'friends' | 'companions');
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-dance-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cb.onStartDance(btn.dataset.danceKind as 'solo' | 'companion' | 'group');
    });
  });

  root.querySelector('#bday-add-wish-btn')?.addEventListener('click', () => {
    const inp = root.querySelector<HTMLInputElement>('#bday-wish-input');
    if (inp && inp.value.trim()) {
      cb.onAddWish(inp.value);
      inp.value = '';
    }
  });
}
