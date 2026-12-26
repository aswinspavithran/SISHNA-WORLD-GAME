import {
  buildCompanionPhoneRoster,
  getActiveCompanions,
  type CompanionPersistenceState,
  type GlobalCompanionId,
  type SingleCompanionId,
} from './companionState';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface CompanionPhoneCallbacks {
  onInvite(id: SingleCompanionId): void;
  onDismiss(id?: SingleCompanionId): void;
  onInviteBoth?: () => void;
  onDismissAll?: () => void;
  onClose(): void;
}

/**
 * Companion Phone Modal — strictly lists ONLY Sahishna and Aswin with real portraits,
 * unlock status, individual Invite/Dismiss buttons, AND Dual-Companion ("Invite Both Together"
 * / "Dismiss All") controls when both are unlocked.
 * Swapna (Mother) and Mohanan (Father) are NEVER shown in the Companion Phone.
 */
export interface CompanionPhoneModalOptions {
  aswinLocked?: boolean;
}

export function buildCompanionPhoneModalHtml(
  state: CompanionPersistenceState,
  options?: CompanionPhoneModalOptions
): string {
  const aswinLocked = Boolean(options?.aswinLocked);
  const roster = buildCompanionPhoneRoster(state).map((c) =>
    c.id === 'aswin' && aswinLocked ? { ...c, unlocked: true, active: true } : c
  );
  const baseActive = getActiveCompanions(state);
  const active = {
    aswin: aswinLocked ? true : baseActive.aswin,
    sahishna: baseActive.sahishna,
  };
  const bothUnlocked = state.sahishnaUnlocked && (state.aswinGlobalUnlocked || aswinLocked);
  const bothActive = active.aswin && active.sahishna;
  const anyActive = active.aswin || active.sahishna;
  const canDismissAny = active.sahishna || (active.aswin && !aswinLocked);

  const activeSummaryText = bothActive
    ? 'Aswin & Sahishna ✨'
    : active.sahishna
      ? 'Sahishna ✨'
      : active.aswin
        ? aswinLocked
          ? 'Aswin (Always With You ✨)'
          : 'Aswin ✨'
        : 'Exploring Solo';

  const cardsHtml = roster
    .map(
      (c) => {
        const lockedHere = c.id === 'aswin' && aswinLocked;
        return `
      <div
        class="cp-card"
        data-companion-card="${c.id}"
        style="display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:16px;background:${c.active ? 'linear-gradient(135deg,rgba(146,84,224,0.32),rgba(232,144,72,0.28))' : 'rgba(255,255,255,0.06)'};border:1px solid ${c.active ? '#f6d27a' : c.unlocked ? 'rgba(246,210,122,0.42)' : 'rgba(255,255,255,0.14)'};transition:all 0.16s ease;"
      >
        <div style="position:relative;flex-shrink:0;width:64px;height:64px;border-radius:50%;overflow:hidden;border:2px solid ${c.active ? '#f6d27a' : c.unlocked ? 'rgba(202,164,255,0.75)' : 'rgba(255,255,255,0.22)'};background:#1a1630;">
          <img src="${c.portraitPath}" alt="${escapeHtml(c.name)}" style="width:100%;height:100%;object-fit:cover;filter:${c.unlocked ? 'none' : 'grayscale(0.7) brightness(0.65)'};" />
          ${
            c.active
              ? `<span style="position:absolute;bottom:0;left:0;right:0;text-align:center;font-size:9px;font-weight:800;letter-spacing:0.06em;background:rgba(28,168,94,0.92);color:#fff;padding:1px 0;">ACTIVE</span>`
              : ''
          }
        </div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:15px;font-weight:800;color:#fff;">${escapeHtml(c.name)}</span>
            <span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.10);color:#d7dff8;">${escapeHtml(c.roleLabel)}</span>
          </div>
          <div style="font-size:12px;line-height:1.4;margin-top:4px;color:${c.unlocked ? '#dde4ff' : '#aeb6cf'};">
            ${c.unlocked ? escapeHtml(c.bio) : `🔒 ${escapeHtml(c.lockHint)}`}
          </div>
          <div style="margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${
              lockedHere
                ? `<span style="font-size:11.5px;font-weight:800;color:#9cf5be;padding:5px 10px;border-radius:10px;background:rgba(28,168,94,0.22);border:1px solid rgba(156,245,190,0.45);">✦ Accompanying Sishna · Permanent in Aswin's Special Surprise</span>`
                : c.unlocked
                  ? c.active
                    ? `<button class="interactive" data-cp-dismiss="${c.id}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid rgba(255,155,155,0.65);background:rgba(182,48,68,0.65);color:#fff;font-size:12px;font-weight:700;cursor:pointer;">👋 Dismiss ${escapeHtml(c.name)}</button>
                       <span style="font-size:11px;font-weight:700;color:#9cf5be;">✦ Accompanying Sishna</span>`
                    : `<button class="interactive" data-cp-invite="${c.id}" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(164,86,232,0.95),rgba(232,126,64,0.92));color:#fff;font-size:12px;font-weight:700;cursor:pointer;">✨ Invite ${escapeHtml(c.name)}</button>
                       <span style="font-size:11px;font-weight:600;color:#c9d6ff;">Available</span>`
                  : `<span style="font-size:11px;font-weight:700;color:#ffd08a;padding:4px 10px;border-radius:8px;background:rgba(255,208,138,0.12);border:1px solid rgba(255,208,138,0.32);">Locked</span>`
            }
          </div>
        </div>
      </div>`;
      }
    )
    .join('');

  const dualBarHtml =
    bothUnlocked || canDismissAny
      ? `
        <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px;">
          ${
            bothUnlocked && !bothActive
              ? `<button class="interactive" id="cp-invite-both" style="flex:1 1 180px;min-height:44px;padding:8px 14px;border-radius:12px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(156,78,236,0.96),rgba(236,128,62,0.94));color:#fff;font-size:13px;font-weight:800;cursor:pointer;box-shadow:0 6px 18px rgba(156,78,236,0.34);">✨ Invite Both Together</button>`
              : ''
          }
          ${
            canDismissAny
              ? `<button class="interactive" id="cp-dismiss-all" style="flex:1 1 140px;min-height:44px;padding:8px 14px;border-radius:12px;border:1px solid rgba(255,155,155,0.55);background:rgba(164,44,64,0.55);color:#fff;font-size:13px;font-weight:700;cursor:pointer;">${aswinLocked ? '👋 Dismiss Sahishna Only' : '🧭 Explore Alone'}</button>`
              : ''
          }
        </div>
      `
      : '';

  return `
    <div
      id="companion-phone-backdrop"
      class="interactive"
      style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,10,24,0.72);backdrop-filter:blur(10px);z-index:60;pointer-events:auto;"
    >
      <div
        id="companion-phone-modal"
        class="interactive"
        style="width:min(460px,94vw);max-height:88dvh;overflow-y:auto;border-radius:26px;background:linear-gradient(165deg,rgba(20,22,48,0.98),rgba(12,14,32,0.98));border:2px solid rgba(246,210,122,0.62);box-shadow:0 20px 56px rgba(0,0,0,0.68);color:#f5f7ff;padding:18px 18px 16px;"
      >
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.12);">
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;">📱 SISHNA'S COMPANION PHONE</div>
            <div style="font-size:18px;font-weight:800;color:#fff;margin-top:2px;">Dual Travel Companions</div>
          </div>
          <button
            class="interactive"
            id="companion-phone-close"
            style="min-width:40px;min-height:40px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-size:14px;font-weight:700;cursor:pointer;"
          >✕</button>
        </div>

        <div style="margin-bottom:12px;padding:9px 12px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);font-size:12.5px;color:#dbe4ff;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span>Accompanying Sishna:</span>
          <strong style="color:${anyActive ? '#9cf5be' : '#ffd89a'};">${activeSummaryText}</strong>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          ${cardsHtml}
        </div>

        ${dualBarHtml}

        <div style="margin-top:12px;font-size:11px;line-height:1.45;color:#9ea9c9;text-align:center;">
          Amma (Swapna) and Achan (Mohanan) stay warmly at home inside Sishna's Mansion.
        </div>
      </div>
    </div>
  `;
}

export function bindCompanionPhoneEvents(root: HTMLElement, cb: CompanionPhoneCallbacks): void {
  root.querySelector('#companion-phone-close')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onClose();
  });
  root.querySelector('#companion-phone-backdrop')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      cb.onClose();
    }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-cp-invite]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.cpInvite as SingleCompanionId | undefined;
      if (id) cb.onInvite(id);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-cp-dismiss]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.dataset.cpDismiss as SingleCompanionId | undefined;
      cb.onDismiss(id);
    });
  });
  root.querySelector('#cp-invite-both')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onInviteBoth?.();
  });
  root.querySelector('#cp-dismiss-all')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (cb.onDismissAll) cb.onDismissAll();
    else cb.onDismiss();
  });
}

export type ExitChoiceKind = 'mansion_sahishna' | 'surprise_aswin';

export interface ExitChoiceCallbacks {
  onConfirmYes(): void;
  onConfirmNo(): void;
}

export function buildExitChoiceModalHtml(kind: ExitChoiceKind): string {
  const isSahishna = kind === 'mansion_sahishna';
  const portrait = isSahishna
    ? 'assets/textures/portraits/sahishna_portrait.png'
    : 'assets/textures/portraits/aswin_portrait.png';
  const kicker = isSahishna
    ? "LEAVING SISHNA'S MANSION · COMPANION CHOICE"
    : "ASWIN'S SPECIAL SURPRISE · COMPANION CHOICE";
  const question = isSahishna
    ? 'Would you like Sahishna to come with you?'
    : 'Would you like Aswin to accompany you outside?';
  const subtitle = isSahishna
    ? 'Sahishna is ready to explore Sishna-World with you, or she can stay safely at home with Amma and Achan.'
    : 'Invite Aswin as a global companion across Sishna-World, or let him stay here in his Special Surprise memory world.';
  const yesLabel = isSahishna ? '✨ Take Sahishna Along' : '✨ YES – Take Aswin With You';
  const noLabel = isSahishna ? '🏡 Explore Alone' : '🏛️ NO – Let Aswin Stay Here';

  return `
    <div
      id="exit-choice-backdrop"
      class="interactive"
      style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,10,24,0.78);backdrop-filter:blur(12px);z-index:70;pointer-events:auto;"
    >
      <div
        id="exit-choice-modal"
        data-exit-choice="${kind}"
        class="interactive"
        style="width:min(460px,94vw);border-radius:24px;background:linear-gradient(165deg,rgba(24,22,52,0.98),rgba(12,14,34,0.98));border:2px solid rgba(246,210,122,0.68);box-shadow:0 24px 64px rgba(0,0,0,0.72);color:#fff;padding:24px 22px;text-align:center;"
      >
        <div style="width:84px;height:84px;margin:0 auto 14px;border-radius:50%;overflow:hidden;border:3px solid #f6d27a;box-shadow:0 8px 24px rgba(246,210,122,0.32);">
          <img src="${portrait}" alt="${isSahishna ? 'Sahishna' : 'Aswin'}" style="width:100%;height:100%;object-fit:cover;" />
        </div>
        <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#f6d27a;margin-bottom:6px;">${kicker}</div>
        <h2 style="margin:0 0 8px;font-size:21px;line-height:1.3;font-weight:800;color:#fff;">${question}</h2>
        <p style="margin:0 0 20px;font-size:13.5px;line-height:1.5;color:#d6defa;">${subtitle}</p>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <button
            class="interactive"
            id="exit-choice-yes"
            style="min-height:46px;padding:10px 18px;border-radius:14px;border:1px solid #ffe7a8;background:linear-gradient(135deg,rgba(166,86,236,0.96),rgba(232,126,64,0.94));color:#fff;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 6px 20px rgba(166,86,236,0.38);"
          >${yesLabel}</button>
          <button
            class="interactive"
            id="exit-choice-no"
            style="min-height:44px;padding:10px 18px;border-radius:14px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.10);color:#eef2ff;font-size:13.5px;font-weight:700;cursor:pointer;"
          >${noLabel}</button>
        </div>
      </div>
    </div>
  `;
}

export function bindExitChoiceEvents(root: HTMLElement, cb: ExitChoiceCallbacks): void {
  root.querySelector('#exit-choice-yes')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onConfirmYes();
  });
  root.querySelector('#exit-choice-no')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onConfirmNo();
  });
}

export function getCompanionBadgeLabel(activeId: GlobalCompanionId): string {
  if (activeId === 'both') return '📱 Aswin & Sahishna';
  if (activeId === 'sahishna') return '📱 Sahishna';
  if (activeId === 'aswin') return '📱 Aswin';
  return '📱 Companions';
}
