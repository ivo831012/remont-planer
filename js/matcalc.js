// Калкулатор на материали: колко пакета/кофи/торби трябват за стаята, с фира, и добавяне като разход.
import { html, useState } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import { Modal, NumIn } from './ui.js?v=2611290020';
import { MATS, SURFS, calcNeed, surfBase, money, num } from './model.js?v=2611290020';
=======
import { Modal, NumIn } from './ui.js?v=2611290020';
import { MATS, SURFS, calcNeed, surfBase, money, num } from './model.js?v=2611290020';
>>>>>>> svetlina-3d

const fmt = (v) => num(Math.round(v * 10) / 10, 1);
const AMT = { area: 'м²', paint: 'л', mix: 'кг', len: 'м' };

// обяснение как е сметнато, на човешки език
export function calcText(c, r) {
  const n = calcNeed(c, r), m = MATS.find((x) => x.id === c.type) || {};
  const baseU = c.surf === 'perim' ? 'м' : 'м²';
  let how = `${SURFS[c.surf] || ''} ${fmt(n.base)} ${baseU}`;
  if (c.kind === 'paint') how += ` × ${c.coats} ${c.coats == 1 ? 'слой' : 'слоя'} ÷ ${c.rate} м²/л`;
  if (c.kind === 'mix') how += ` × ${c.rate} кг/м²${c.type === 'screed' ? ` × ${c.coats} мм` : c.coats > 1 ? ` × ${c.coats} слоя` : ''}`;
  how += ` + ${c.waste}% фира = ${fmt(n.amount)} ${AMT[c.kind] || ''}`;
  const PL = { пакет: 'пакета', кутия: 'кутии', кофа: 'кофи', торба: 'торби', ролка: 'ролки' };
  return { ...n, how, unit: n.packs === 1 ? m.unit || 'бр' : PL[m.unit] || m.unit || 'бр', packTxt: `${num(c.pack, 2)} ${AMT[c.kind] || ''} в ${m.unit || 'пакет'}` };
}

export function CalcModal({ doc, room, onClose, onAdd }) {
  const [rid, setRid] = useState(room ? room.id : doc.rooms[0] && doc.rooms[0].id);
  const [type, setType] = useState('laminate');
  const m0 = (t) => { const m = MATS.find((x) => x.id === t); return { type: t, surf: m.surf, kind: m.kind, waste: m.waste, pack: m.pack, rate: m.rate || 1, coats: m.coats || 1, price: m.price }; };
  const [c, setC] = useState(m0('laminate'));
  const S = (p) => setC((x) => ({ ...x, ...p }));
  const r = doc.rooms.find((x) => x.id === rid);
  const m = MATS.find((x) => x.id === type);
  const pick = (t) => { setType(t); setC(m0(t)); };
  const res = r ? calcText(c, r) : null;
  const item = () => ({ roomId: rid, cat: 'material', name: `${m.name}${r ? ' · ' + r.name : ''}`, unit: m.unit, price: c.price, placed: false, days: 3,
    calc: { type: c.type, surf: c.surf, kind: c.kind, waste: c.waste, pack: c.pack, rate: c.rate, coats: c.coats } });
  const labelRate = c.kind === 'paint' ? 'Разход' : c.type === 'screed' ? 'Разход за 1 мм' : 'Разход';
  return html`<${Modal} title="Калкулатор на материали" onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Затвори</button>
      <button class="btn" disabled=${!r} onClick=${() => onAdd([item()], true)}>Добави и още</button>
      <button class="btn pri" disabled=${!r} onClick=${() => onAdd([item()], false)}>Добави в разходите</button>`}>
    <label class="fld"><span>Стая</span><select class="in" value=${rid} onChange=${(e) => setRid(e.target.value)}>${doc.rooms.map((x) => html`<option value=${x.id}>${x.name}</option>`)}</select></label>
    <div class="chips">${MATS.map((x) => html`<button class=${'chip' + (type === x.id ? ' on' : '')} onClick=${() => pick(x.id)}>${x.name}</button>`)}</div>
    <div class="grid3">
      <label class="fld"><span>Повърхност</span><select class="in" value=${c.surf} onChange=${(e) => S({ surf: e.target.value })}>${Object.entries(SURFS).filter(([k]) => (c.kind === 'len') === (k === 'perim')).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label>
      <label class="fld"><span>Фира</span><${NumIn} value=${c.waste} min=${0} suf="%" onChange=${(v) => S({ waste: v })}/></label>
      <label class="fld"><span>В един ${m.unit === 'бр' ? 'брой' : m.unit}</span><${NumIn} value=${c.pack} min=${0.01} suf=${AMT[c.kind]} onChange=${(v) => S({ pack: v })}/></label>
      ${c.kind === 'paint' ? html`<label class="fld"><span>${labelRate}</span><${NumIn} value=${c.rate} min=${1} suf="м²/л" onChange=${(v) => S({ rate: v })}/></label>
        <label class="fld"><span>Слоеве</span><${NumIn} value=${c.coats} min=${1} onChange=${(v) => S({ coats: v })}/></label>` : null}
      ${c.kind === 'mix' ? html`<label class="fld"><span>${labelRate}</span><${NumIn} value=${c.rate} min=${0.05} suf="кг/м²" onChange=${(v) => S({ rate: v })}/></label>
        <label class="fld"><span>${c.type === 'screed' ? 'Дебелина' : 'Слоеве'}</span><${NumIn} value=${c.coats} min=${1} suf=${c.type === 'screed' ? 'мм' : ''} onChange=${(v) => S({ coats: v })}/></label>` : null}
      <label class="fld"><span>Цена за ${m.unit === 'бр' ? 'брой' : m.unit}</span><${NumIn} value=${c.price} min=${0} suf=${doc.currency} onChange=${(v) => S({ price: v })}/></label>
    </div>
    ${res ? html`<div class="calc-res">
      <div class="calc-big"><b class="num">${res.packs}</b><span>${res.unit}</span><span class="grow"></span><b class="num">${money(res.packs * (Number(c.price) || 0), doc)}</b></div>
      <span class="mu">${res.how} → по ${res.packTxt} = ${res.packs} ${res.unit}</span>
    </div>` : html`<div class="mu">Първо добави стая.</div>`}
    <span class="mu" style="font-size:12.5px">Количеството се пази свързано със стаята: ако промениш размерите ѝ или добавиш врата, броят се преизчислява сам. Стойностите по подразбиране са типични, провери ги на опаковката.</span>
  <//>`;
}
