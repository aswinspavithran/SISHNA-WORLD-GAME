import type {
  CompanionCommand,
  CompanionDialogueState,
  CompanionMode,
} from './campusTypes';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface CompanionPanelCallbacks {
  onCompanionCommand(cmd: CompanionCommand): void;
  onCompanionDialogueTopic(topicIndex: number): void;
  onCompanionDialogueClose(): void;
}

/**
 * Shared sleek Aswin Companion Command Bar & Friendly Conversation Card
 * used across all SISHNA-WORLD destinations (Jyothi, GEC Thrissur, Rapid Tech,
 * Huggamug Cafe, and Final Realms).
 */
export function buildAswinCompanionPanelHtml(
  mode: CompanionMode,
  dialogue: CompanionDialogueState | null,
  hidden: boolean,
  companionName?: string
): string {
  const showBar = !hidden && mode !== 'off';
  const showDlg = showBar && dialogue !== null;
  const labelName = (companionName || dialogue?.speaker || 'ASWIN').toUpperCase();
  const roleSub = labelName === 'SAHISHNA' ? 'LITTLE SISTER · COMPANION' : 'FRIEND & COMPANION';
  const activeStyle =
    'background:linear-gradient(135deg,rgba(232,126,56,0.92),rgba(196,64,78,0.92));border-color:#ffe7a8;color:#fff;';
  const idleStyle =
    'background:rgba(255,255,255,0.08);border-color:rgba(255,255,255,0.20);color:#f3f6ff;';

  const btn = (cmd: CompanionCommand, label: string, isActive: boolean) => `
    <button
      class="interactive"
      data-aswin-cmd="${cmd}"
      style="min-height:36px;padding:5px 11px;border-radius:999px;border:1px solid;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;transition:transform 0.12s ease;${isActive ? activeStyle : idleStyle}"
    >${label}</button>`;

  return `
    <!-- COMPANION DIALOGUE CARD -->
    <div
      id="aswin-dialogue-card"
      class="${showDlg ? '' : 'hidden'}"
      style="position:fixed;bottom:76px;left:50%;transform:translateX(-50%);width:min(540px,92vw);padding:14px 16px;border-radius:18px;background:rgba(14,20,38,0.94);backdrop-filter:blur(12px);border:1px solid rgba(246,210,122,0.58);box-shadow:0 12px 32px rgba(0,0,0,0.58);color:#f5f7ff;pointer-events:auto;z-index:24;"
    >
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#3a6ea5,#1d3557);border:1px solid rgba(246,210,122,0.75);font-size:13px;">💬</span>
          <span style="font-weight:800;font-size:13px;letter-spacing:0.04em;color:#ffe6a3;">${escapeHtml(labelName)} · ${roleSub}</span>
        </div>
        <button
          class="interactive"
          id="aswin-dialogue-close"
          style="min-width:30px;min-height:30px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.10);color:#fff;font-size:12px;font-weight:700;cursor:pointer;"
        >✕</button>
      </div>
      <p id="aswin-dialogue-text" style="margin:0 0 10px 0;font-size:13.5px;line-height:1.45;color:#eef2ff;">
        ${dialogue ? escapeHtml(dialogue.text) : ''}
      </p>
      <div id="aswin-dialogue-topics" style="display:flex;flex-wrap:wrap;gap:6px;">
        ${
          dialogue
            ? dialogue.topics
                .map(
                  (t, idx) => `
          <button
            class="interactive"
            data-aswin-topic="${idx}"
            style="min-height:34px;padding:5px 12px;border-radius:12px;border:1px solid ${dialogue.activeTopicIndex === idx ? '#ffe7a8' : 'rgba(130,175,255,0.45)'};background:${dialogue.activeTopicIndex === idx ? 'rgba(232,126,56,0.35)' : 'rgba(54,84,142,0.34)'};color:#fff;font-size:12px;font-weight:600;cursor:pointer;"
          >✦ ${escapeHtml(t)}</button>`
                )
                .join('')
            : ''
        }
      </div>
    </div>

    <!-- COMPANION COMMAND BAR -->
    <div
      id="aswin-companion-bar"
      class="${showBar ? '' : 'hidden'}"
      style="position:fixed;bottom:16px;left:50%;transform:translateX(-50%);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:6px;max-width:94vw;padding:7px 11px;border-radius:16px;background:rgba(14,20,38,0.88);backdrop-filter:blur(10px);border:1px solid rgba(246,210,122,0.46);box-shadow:0 8px 24px rgba(0,0,0,0.48);pointer-events:auto;z-index:22;"
    >
      <span style="font-size:11px;font-weight:800;letter-spacing:0.05em;color:#ffe6a3;padding:0 4px;">${escapeHtml(labelName)}</span>
      ${btn('beside', '🤝 Beside', mode === 'beside')}
      ${btn('follow', '🚶 Follow', mode === 'follow')}
      ${btn('explore', '🧭 Explore', mode === 'explore')}
      ${btn('come', '🏃 Come', false)}
      ${btn('wait', '⏳ Wait', mode === 'wait')}
      ${mode === 'sit' ? btn('stand', '🧍 Stand', false) : btn('sit', '🪑 Sit', false)}
      ${btn('talk', '💬 Talk', showDlg)}
      ${btn('dismiss', '✕', false)}
    </div>
  `;
}

export function bindAswinCompanionPanelEvents(
  root: HTMLElement,
  cb: CompanionPanelCallbacks
): void {
  root.querySelectorAll<HTMLButtonElement>('[data-aswin-cmd]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cmd = btn.dataset.aswinCmd as CompanionCommand | undefined;
      if (cmd) cb.onCompanionCommand(cmd);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-aswin-topic]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.aswinTopic);
      if (Number.isFinite(idx)) cb.onCompanionDialogueTopic(idx);
    });
  });

  root.querySelector('#aswin-dialogue-close')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onCompanionDialogueClose();
  });
}
