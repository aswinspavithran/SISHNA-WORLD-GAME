import type { GectFacultyDialogueState } from './gectFacultyData';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders the local GECT Faculty / Background Campus NPC dialogue panel.
 * STRICT NO-COMPANION RULE: Zero companion options ("Invite", "Follow", "Take along") are ever rendered.
 */
export function buildGectFacultyDialogueHtml(
  dialogue: GectFacultyDialogueState | null,
  hidden: boolean
): string {
  if (!dialogue || hidden) return '';

  const topicsHtml = dialogue.topics
    .map((topic, idx) => {
      const isGoodbye = idx === dialogue.topics.length - 1;
      const active = dialogue.activeTopicIndex === idx;
      return `
        <button
          class="interactive"
          data-gect-faculty-topic="${idx}"
          style="min-height:34px;padding:5px 11px;border-radius:999px;border:1px solid ${
            isGoodbye
              ? 'rgba(255,148,148,0.58)'
              : active
                ? '#ffe8a4'
                : 'rgba(246,210,122,0.42)'
          };background:${
            isGoodbye
              ? 'rgba(156,42,56,0.48)'
              : active
                ? 'linear-gradient(135deg,rgba(232,126,56,0.92),rgba(188,68,94,0.92))'
                : 'rgba(255,255,255,0.08)'
          };color:#fff8ea;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;"
        >${escapeHtml(topic)}</button>
      `;
    })
    .join('');

  const avatarEl = dialogue.portraitPath
    ? `<img
         src="${dialogue.portraitPath}"
         alt="${escapeHtml(dialogue.speakerName)}"
         style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid rgba(246,210,122,0.88);flex-shrink:0;"
       />`
    : `<div style="width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#2a4a78,#4a3268);border:2px solid rgba(246,210,122,0.75);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#ffe6a2;flex-shrink:0;">${escapeHtml(dialogue.speakerName.slice(0, 1).toUpperCase())}</div>`;

  const badgeBg =
    dialogue.npcKind === 'faculty'
      ? 'rgba(218,164,54,0.28);border:1px solid rgba(246,210,122,0.55);color:#ffeab0;'
      : 'rgba(82,152,232,0.24);border:1px solid rgba(130,190,255,0.45);color:#cfe6ff;';

  return `
    <div
      id="gect-faculty-dialogue-panel"
      class="interactive"
      style="position:fixed;bottom:140px;left:50%;transform:translateX(-50%);width:min(580px,calc(100vw - 24px));padding:14px 16px;border-radius:18px;background:rgba(14,20,38,0.94);backdrop-filter:blur(12px);border:1.5px solid rgba(246,210,122,0.72);box-shadow:0 14px 36px rgba(0,0,0,0.58);color:#fff7e8;z-index:26;pointer-events:auto;"
    >
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
        ${avatarEl}
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:15px;font-weight:800;color:#ffe6a2;">${escapeHtml(dialogue.speakerName)}</span>
            <span style="padding:2px 8px;border-radius:999px;background:${badgeBg}font-size:10px;font-weight:700;">${escapeHtml(dialogue.departmentTag)}</span>
            <span style="padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.09);color:#e6dcc8;font-size:10px;font-weight:600;">${escapeHtml(dialogue.activityLabel)}</span>
          </div>
          <div style="font-size:11px;color:#b8c4da;margin-top:2px;">${escapeHtml(dialogue.subtitle)}</div>
        </div>
        <button
          class="interactive"
          id="gect-faculty-dialogue-close"
          aria-label="End conversation"
          style="min-width:34px;min-height:34px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.09);color:#fff;font-size:14px;font-weight:700;cursor:pointer;"
        >✕</button>
      </div>

      <p
        id="gect-faculty-dialogue-text"
        style="margin:0 0 12px 0;font-size:14px;line-height:1.48;color:#fffaf0;background:rgba(255,255,255,0.06);padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,0.10);"
      >“${escapeHtml(dialogue.text)}”</p>

      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        ${topicsHtml}
      </div>
    </div>
  `;
}

export function bindGectFacultyDialogueEvents(
  root: HTMLElement,
  cb: {
    onSelectTopic: (topicIndex: number) => void;
    onClose: () => void;
  }
): void {
  root.querySelector('#gect-faculty-dialogue-close')?.addEventListener('click', (e) => {
    e.stopPropagation();
    cb.onClose();
  });
  root.querySelectorAll<HTMLButtonElement>('[data-gect-faculty-topic]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.gectFacultyTopic);
      if (Number.isFinite(idx)) {
        cb.onSelectTopic(idx);
      }
    });
  });
}
