// Нова стая след като вече има стаи: размери и до коя стая да застане (в общия план).
import { html, useState } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import { Modal, NumIn } from './ui.js?v=2611290020';
import { newRoom } from './model.js?v=2611290020';
import { layoutRooms } from './overview.js?v=2611290020';
=======
import { Modal, NumIn } from './ui.js?v=2611290020';
import { newRoom } from './model.js?v=2611290020';
import { layoutRooms } from './overview.js?v=2611290020';
>>>>>>> svetlina-3d

const T = 14;
const SIDES = [['e', 'вдясно'], ['w', 'вляво'], ['n', 'отгоре'], ['s', 'отдолу']];

export function AddRoomModal({ doc, room, onClose, onAdd, onImport }) {
  const [o, setO] = useState({ name: `Стая ${doc.rooms.length + 1}`, w: 350, d: 300, h: room ? room.h || 260 : 260, next: room ? room.id : '', side: 'e' });
  const S = (p) => setO((x) => ({ ...x, ...p }));
  const go = () => {
    const r = newRoom(o.name.trim() || 'Нова стая', Math.round(o.w), Math.round(o.d)); r.h = Math.round(o.h) || 260;
    const lay = layoutRooms(doc.rooms), q = lay[o.next], nb = doc.rooms.find((x) => x.id === o.next);
    let x, y;
    if (q && nb) {
      if (o.side === 'e') { x = q.x + nb.w + T; y = q.y; }
      else if (o.side === 'w') { x = q.x - T - r.w; y = q.y; }
      else if (o.side === 'n') { x = q.x; y = q.y - T - r.d; }
      else { x = q.x; y = q.y + nb.d + T; }
    } else { // най-вдясно от всички
      x = Math.max(0, ...doc.rooms.map((z) => lay[z.id].x + z.w)) + T * 2 + 60; y = 0;
    }
    // да не застъпва друга стая: бутам я по-нататък в същата посока
    const hitOf = () => doc.rooms.find((z) => { const p = lay[z.id]; return x < p.x + z.w + T - 1 && p.x < x + r.w + T - 1 && y < p.y + z.d + T - 1 && p.y < y + r.d + T - 1; });
    for (let k = 0, h; k < 50 && (h = hitOf()); k++) { const p = lay[h.id];
      if (o.side === 'w' && o.next) x = p.x - T - r.w; else if (o.side === 'n' && o.next) y = p.y - T - r.d; else if (o.side === 's' && o.next) y = p.y + h.d + T; else x = p.x + h.w + T; }
    onAdd(r, lay, Math.round(x), Math.round(y));
  };
  return html`<${Modal} title="Нова стая" onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Отказ</button><button class="btn pri" onClick=${go}>Добави стаята</button>`}>
    <label class="fld"><span>Име</span><input class="in" value=${o.name} onInput=${(e) => S({ name: e.target.value })}/></label>
    <div class="grid3">
      <label class="fld"><span>Ширина</span><${NumIn} value=${o.w} min=${50} suf="см" onChange=${(v) => S({ w: v })}/></label>
      <label class="fld"><span>Дължина</span><${NumIn} value=${o.d} min=${50} suf="см" onChange=${(v) => S({ d: v })}/></label>
      <label class="fld"><span>Височина</span><${NumIn} value=${o.h} min=${150} suf="см" onChange=${(v) => S({ h: v })}/></label>
    </div>
    ${doc.rooms.length ? html`<div class="grid2">
      <label class="fld"><span>Постави я до</span><select class="in" value=${o.next} onChange=${(e) => S({ next: e.target.value })}><option value="">след всички стаи</option>${doc.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select></label>
      ${o.next ? html`<label class="fld"><span>От коя страна</span><div class="chips">${SIDES.map(([k, n]) => html`<button class=${'chip' + (o.side === k ? ' on' : '')} onClick=${() => S({ side: k })}>${n}</button>`)}</div></label>` : null}
    </div>` : null}
    <span class="mu" style="font-size:12.5px">Стаята е правоъгълна. После с „Промени формата“ можеш да ѝ местиш ъглите и стените, да добавяш ъгли и да я наместиш спрямо съседните.</span>
    ${onImport ? html`<button class="link" style="justify-self:start" onClick=${onImport}>Или я очертай върху схемата (качи снимка или PDF)</button>` : null}
  <//>`;
}
