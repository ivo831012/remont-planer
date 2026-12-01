// Всички сигнали (събития) на проекта в един списък: проблеми, внимание, добри новини.
import { html } from '../vendor/preact-htm.js';
import { roomLabel } from './model.js?v=2612011542';
import { Modal, I } from './ui.js?v=2612011542';

const KINDS = [
  { k: 'bad', name: 'Проблеми', tl: 'r', ic: 'info' },
  { k: 'wa', name: 'Внимание', tl: 'a', ic: 'bell' },
  { k: 'ok', name: 'Добри новини', tl: 'g', ic: 'arrowD' },
];
const kindOf = (s) => (KINDS.some((x) => x.k === s.kind) ? s.kind : 'wa');

export function SignalsModal({ doc, signals, onClose, onOpen }) {
  const groups = KINDS.map((g) => ({ ...g, rows: signals.filter((s) => kindOf(s) === g.k) })).filter((g) => g.rows.length);
  const where = (s) => {
    const it = s.item && doc.items.find((i) => i.id === s.item);
    const r = doc.rooms.find((x) => x.id === (s.room || (it && it.roomId)));
    return r ? roomLabel(doc, r) : it ? 'Целия апартамент' : s.kind === 'bad' && !s.item ? 'Бюджет' : '';
  };
  return html`<${Modal} title=${`Сигнали (${signals.length})`} onClose=${onClose} footer=${html`<button class="btn pri" onClick=${onClose}>Затвори</button>`}>
    ${!signals.length ? html`<div class="sig-empty"><span class="tl lg">${I.check()}</span><span>Всичко изглежда наред. Тук ще се появяват закъснели доставки, застъпени мебели, превишен бюджет и промени в цените.</span></div>` : null}
    <div class="sig-list">
      ${groups.map((g) => html`<div class="sig-g">
        <div class="sig-gh"><span>${g.name}</span><span class="mu">${g.rows.length}</span></div>
        ${g.rows.map((s) => { const w = where(s); return html`<button class=${'sig-r ' + g.k} onClick=${() => onOpen(s)}>
          <span class=${'tl ' + g.tl}>${(I[g.ic] || I.info)()}</span>
          <span class="sig-t">${s.text}${w ? html`<small class="mu">${w}</small>` : null}</span>
          <span class="sig-go">${I.chevr()}</span>
        </button>`; })}
      </div>`)}
    </div>
  <//>`;
}
