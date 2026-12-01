// Десният панел (детайли, график, пазаруване, майстори, още) и модалните прозорци.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import * as B from './backend.js?v=2612011459';
import { CATS, STATUSES, UNITS, PRESETS, catName, catColor, statusOf, eff, effQty, itemTotal, itemEta, roomArea, wallArea, money, num, fDate, fDateLong, daysFromNow, uid, todayStr, addDays, VFIELDS, STYLES, styleOf } from './model.js?v=2612011459';
import { I, toast, Modal, NumIn, TextIn } from './ui.js?v=2612011459';
import { parseDims, parsePrice } from './model.js?v=2612011459';
import { bookmarkletHref } from './bookmarklet.js?v=2612011459';
import { KINDS, guessKind, finishOf, roomWalls, wallOf, wallName, longestWalls, slopeRun, usableArea, slopeArea } from './model.js?v=2612011459';
import { roleName } from './app.js?v=2612011459';
import { sharedWall } from './fitrooms.js?v=2612011459';
import { TERRACE_RAIL, glazingArea, railLength, newItem, PTS, pointCount, floorsOf, floorOf, multiFloor, addFloor, roomLabel } from './model.js?v=2612011459';
import { Receipts } from './receipt.js?v=2612011459';
import { Offers } from './offers.js?v=2612011459';
import { Stages, StageSelect } from './stages.js?v=2612011459';
import { calcText } from './matcalc.js?v=2612011459';
import { ShopSearch } from './shopsearch.js?v=2612011459';
import { printShopping, printForCrew } from './printout.js?v=2612011459';
import { setWallLen, wallSide } from './shapeedit.js?v=2612011459';

const TOPS = [['#D9D4CA', 'Светъл камък'], ['#F2F1EC', 'Бял'], ['#E6E3DD', 'Мрамор'], ['#8E8F8C', 'Бетон'], ['#4A4A4C', 'Гранит'], ['#26282A', 'Черен'], ['#C49A6C', 'Дъб'], ['#6B4A33', 'Орех']];
// Десният панел: детайлите на избраното (стая, позиция, врата/прозорец)
export function SidePanel(P) {
  const { selId, doc, onClose, back } = P;
  const it = doc.items.find((i) => i.id === selId);
  const body = it ? html`<${ItemDetails} key=${it.id} it=${it} ...${P}/>`
    : selId && selId.startsWith('o:') ? html`<${OpeningDetails} ...${P}/>`
    : html`<${RoomDetails} ...${P}/>`;
  return html`<aside class="side">
    <div class="side-top">${back ? html`<button class="btn ghost sm" onClick=${back}>${I.back()} Назад</button>` : null}<span class="grow"></span>
      <button class="btn ghost sm icon sheet-x" onClick=${onClose} aria-label="Затвори">${I.x()}</button></div>
    <div class="side-b">${body}</div>
  </aside>`;
}

// сгъваема група в панела
export function Sec({ icon, tone = '', title, sum, open: open0 = false, children }) {
  const [open, setOpen] = useState(open0);
  return html`<div class=${'sec' + (open ? ' open' : '')}>
    <button class="sec-h" onClick=${() => setOpen(!open)} aria-expanded=${open}><span class=${'tl ' + tone}>${icon}</span><b>${title}</b><span class="sec-s">${sum || ''}</span><span class="chev">${I.chev()}</span></button>
    ${open ? html`<div class="sec-b">${children}</div>` : null}
  </div>`;
}

// ---------------- Позиция ----------------
function ItemDetails({ it, doc, mut, patchItem, rotate, removeItem, canEdit, canComment, hp, m, comments, setComments, pid, user, select, setRoomId }) {
  const e = eff(it), dis = !canEdit;
  const P = (p) => patchItem(it.id, p);
  const [fetching, setFetching] = useState(false);
  const qty = effQty(it, doc);
  const physical = it.cat === 'furniture' || it.cat === 'appliance' || it.cat === 'other';
  const eta = itemEta(it);

  const [fail, setFail] = useState(false);
  const [shops, setShops] = useState(false);
  useEffect(() => setFail(false), [it.id]);
  // запомня към коя мебел да се закачи продуктът, ако го добавиш с отметката „+ Планер“
  const setTop = (c) => mut((d) => { for (const x of d.items) if (x.roomId === it.roomId && (x.id === it.id || guessKind(x, eff(x).name) === 'kitchen')) x.top = c; });
  const markTarget = () => { try { sessionStorage.setItem('rp.linkTarget', JSON.stringify({ pid, itemId: it.id })); localStorage.setItem('rp.linkTarget', JSON.stringify({ pid, itemId: it.id, t: Date.now() })); } catch {} };
  const fromText = (t) => {
    const dm = parseDims(t), pr = parsePrice(t), p = {};
    if (pr) p.price = pr; if (dm.w) p.w = dm.w; if (dm.d) p.d = dm.d; if (dm.h) p.h = dm.h;
    if (!pr && !dm.w) { toast('Не намерих цена или размери в текста.'); return; }
    P(p); if (pr) mut((d) => { const x = d.items.find((i) => i.id === it.id); x.priceHistory = [...(x.priceHistory || []), { t: todayStr(), p: pr }].slice(-30); });
    toast(`Взех ${[pr ? 'цена ' + money(pr, doc) : '', dm.w ? `размер ${dm.w}×${dm.d || '?'}${dm.h ? '×' + dm.h : ''} см` : ''].filter(Boolean).join(' и ')}.`);
  };
  const grab = async (u) => {
    const url = typeof u === 'string' ? u : e.url;
    if (!url) { toast('Постави линк към продукта.'); return; }
    setFetching(true); markTarget();
    try {
      const r = await B.fetchProduct(url);
      setFail(!r.price);
      const p = {};
      if (r.name) p.name = r.name.slice(0, 80);
      if (r.price) p.price = r.price;
      if (r.image) p.img = r.image;
      if (r.store && !e.store) p.store = r.store;
      if (r.w) p.w = r.w; if (r.d) p.d = r.d; if (r.h) p.h = r.h;
      if (r.url) p.url = r.url;
      P(p);
      if (r.price) mut((d) => { const x = d.items.find((i) => i.id === it.id); x.priceHistory = [...(x.priceHistory || []), { t: todayStr(), p: r.price }].slice(-30); });
      toast(r.price ? `Взех цена ${money(r.price, doc)}${r.w ? `, размер ${r.w}×${r.d || '?'} см` : ''}${r.currency && r.currency !== 'EUR' ? ' (' + r.currency + ')' : ''}.` : 'Взех името, но не и цената. Въведи я ръчно.');
    } catch (x) { setFail(true); if (!/блокира|403/.test(x.message)) toast(x.message, 4500); }
    setFetching(false);
  };
  const addVariant = () => mut((d) => {
    const x = d.items.find((i) => i.id === it.id);
    const cur = {}; VFIELDS.forEach((k) => { cur[k] = eff(x)[k]; });
    if (!x.variants || !x.variants.length) { x.variants = [{ ...cur, label: 'Вариант 1' }]; }
    x.variants.push({ ...cur, label: `Вариант ${x.variants.length + 1}`, url: '', img: '' });
    x.vi = x.variants.length - 1;
  });
  const delVariant = (k) => mut((d) => {
    const x = d.items.find((i) => i.id === it.id);
    x.variants.splice(k, 1);
    if (x.variants.length === 1) { Object.assign(x, x.variants[0]); delete x.label; x.variants = []; x.vi = 0; }
    else x.vi = Math.min(x.vi, x.variants.length - 1);
  });
  const dup = () => { const id = uid(); mut((d) => { const x = structuredClone(d.items.find((i) => i.id === it.id)); x.id = id; x.x = (Number(x.x) || 0) + 20; x.y = (Number(x.y) || 0) + 20; x.priceHistory = []; d.items.push(x); }); select(id); };
  const myComments = comments.filter((c) => c.item_id === it.id);
  const h = it.priceHistory || [];
  const hMax = Math.max(...h.map((x) => x.p), 1);

  return html`
    <div class="ins-h">
      <div class="ins-img">${e.img ? html`<img src=${e.img} alt="" referrerpolicy="no-referrer" onError=${(ev) => { ev.target.style.display = 'none'; }}/>` : I.sofa()}</div>
      <div style="min-width:0;flex:1"><div class="ins-cat">${catName(it.cat)}</div>
        <input class="title" value=${e.name} disabled=${dis} onChange=${(ev) => P({ name: ev.target.value })} aria-label="Име"/></div>
    </div>
    ${!hp ? html`<div class="row" style="align-items:baseline;gap:10px"><span class="big-price num">${money(itemTotal(it, doc), doc)}</span>${qty !== 1 ? html`<span class="mu">${num(qty, 1)} ${it.unit} × ${money(Number(e.price) || 0, doc)}</span>` : null}</div>` : null}

    ${it.variants && it.variants.length ? html`<div class="vars">
      ${it.variants.map((v, k) => html`<button class=${'var' + (k === (it.vi || 0) ? ' on' : '')} onClick=${() => canEdit && mut((d) => { d.items.find((i) => i.id === it.id).vi = k; })}>
        <b>${v.label || 'Вариант ' + (k + 1)}</b>${!hp ? html`<span>${money(Number(v.price) || 0, doc)}</span>` : null}<span>${v.w}×${v.d} см · ${v.days} дни</span>
        ${canEdit ? html`<span class="x" role="button" aria-label="Махни варианта" onClick=${(ev) => { ev.stopPropagation(); delVariant(k); }}>×</span>` : null}</button>`)}
      ${canEdit ? html`<button class="var add" onClick=${addVariant}>+ Вариант</button>` : null}
    </div>
    ${canEdit ? html`<label class="fld"><span>Име на варианта</span><${TextIn} value=${it.variants[it.vi || 0].label || ''} onChange=${(v) => mut((d) => { const x = d.items.find((i) => i.id === it.id); x.variants[x.vi || 0].label = v; })}/></label>` : null}`
    : canEdit ? html`<button class="link" onClick=${addVariant}>${I.copy()} Сравни с друг вариант</button>` : null}

    ${!hp ? html`<div class="box">
      <label class="fld"><span>${e.url ? 'Линк към продукта' : 'Свържи с линк от магазин'}</span><div class="copy"><${TextIn} value=${e.url} disabled=${dis} placeholder="Постави линк към продукта" onChange=${(v) => P({ url: v.trim() })}
          onPaste=${(ev) => { const t = (ev.clipboardData && ev.clipboardData.getData('text') || '').trim(); if (/^https?:\/\//.test(t)) setTimeout(() => grab(t), 30); }}/>
        ${canEdit ? html`<button class="btn" onClick=${grab} disabled=${fetching || !e.url} title="Вземи цена, размери и снимка от линка">${fetching ? 'Чета…' : html`${I.refresh()}<span>Вземи</span>`}</button>` : null}</div></label>
      ${canEdit && !e.url ? html`<span class="mu" style="font-size:12.5px">Постави линка и ще взема цената, размерите и снимката от магазина.</span>` : null}
      ${canEdit ? html`<button class="link" style="justify-self:start" onClick=${() => setShops(!shops)}>${I.search()} ${shops ? 'Скрий търсенето' : e.url ? 'Търси друг такъв по размер в магазините' : 'Търси по размер в магазините'}</button>` : null}
      ${shops && canEdit ? html`<${ShopSearch} key=${it.id} name=${e.name} cat=${it.cat} w=${e.w} d=${e.d} h=${e.h} onOpen=${markTarget}/>` : null}
      ${e.url ? html`<a class="link" href=${e.url} target="_blank" rel="noopener noreferrer" onClick=${markTarget}>${I.ext()} Отвори в ${e.store || 'магазина'}</a>` : null}
      ${fail && canEdit ? html`<div class="box" style="background:var(--sf2)"><b style="font-size:13px">Магазинът не пуска автоматично четене. Има два лесни начина:</b>
        <label class="fld"><span>1. Отвори продукта, маркирай всичко (Ctrl+A), копирай и го постави тук</span><textarea class="in" style="min-height:54px" placeholder="Постави текста от страницата…" onInput=${(ev) => { if (ev.target.value.length > 20) fromText(ev.target.value); }}></textarea></label>
        <span class="mu" style="font-size:12.5px">2. На компютър: отвори продукта и натисни отметката „+ Планер“. Ще те попитам дали да обновя тази мебел („${e.name}“).</span></div>` : null}
      <div class="grid2">
        <label class="fld"><span>Цена за ${it.unit}</span><${NumIn} value=${e.price} disabled=${dis} min=${0} suf=${doc.currency} onChange=${(v) => P({ price: v })}/></label>
        <label class="fld"><span>Магазин</span><${TextIn} value=${e.store} disabled=${dis} onChange=${(v) => P({ store: v })}/></label>
      </div>
    </div>` : null}

    ${it.calc && doc.rooms.find((r) => r.id === it.roomId) ? (() => { const t = calcText(it.calc, doc.rooms.find((r) => r.id === it.roomId)); const C = (p) => mut((d) => { const x = d.items.find((i) => i.id === it.id); x.calc = { ...x.calc, ...p }; });
      return html`<div class="box"><div class="box-h"><span class="row" style="gap:7px">${I.calc()} Изчислено от стаята</span></div><span class="mu" style="font-size:12.5px">${t.how} → по ${t.packTxt} = <b>${t.packs} ${t.unit}</b></span>
        <div class="grid2"><label class="fld"><span>Фира</span><${NumIn} value=${it.calc.waste} disabled=${dis} min=${0} suf="%" onChange=${(v) => C({ waste: v })}/></label>
        <label class="fld"><span>В един ${it.unit}</span><${NumIn} value=${it.calc.pack} disabled=${dis} min=${0.01} onChange=${(v) => C({ pack: v })}/></label></div>
        ${canEdit ? html`<button class="link" style="justify-self:start;font-size:12.5px" onClick=${() => mut((d) => { const x = d.items.find((i) => i.id === it.id); x.qty = effQty(x, d); delete x.calc; })}>Въведи количеството ръчно</button>` : null}</div>`; })() : null}
    <div class="grid3">
      <label class="fld"><span>Количество</span><${NumIn} value=${it.qtyAuto || it.calc ? qty : it.qty} disabled=${dis || !!it.qtyAuto || !!it.calc} min=${0} onChange=${(v) => P({ qty: v })}/></label>
      <label class="fld"><span>Мярка</span><select class="in" disabled=${dis} value=${it.unit} onChange=${(ev) => P({ unit: ev.target.value })}>${UNITS.map((u) => html`<option value=${u}>${u}</option>`)}</select></label>
      <label class="fld"><span>Категория</span><select class="in" disabled=${dis} value=${it.cat} onChange=${(ev) => P({ cat: ev.target.value })}>${CATS.map((c) => html`<option value=${c.id}>${c.name}</option>`)}</select></label>
    </div>
    ${it.cat === 'material' || it.unit === 'м²' ? html`<label class="fld"><span>Сметни количеството от стаята (+10% фира)</span>
      <select class="in" disabled=${dis} value=${it.qtyAuto || ''} onChange=${(ev) => P({ qtyAuto: ev.target.value, unit: ev.target.value ? 'м²' : it.unit })}>
        <option value="">Ръчно</option><option value="floor">По площта на пода</option><option value="walls">По площта на стените</option></select></label>` : null}
    <label class="fld"><span>За</span><select class="in" disabled=${dis} value=${it.roomId || ''} onChange=${(ev) => { const v = ev.target.value; P(v ? { roomId: v } : { roomId: '', placed: false }); if (v) setRoomId(v); }}><option value="">Целия апартамент</option>${doc.rooms.map((r) => html`<option value=${r.id}>${roomLabel(doc, r)}</option>`)}</select></label>

    ${physical ? html`<div class="box">
      <div class="box-h">Размери<span class="row" style="gap:8px;font-weight:600;font-size:13px">На плана <button class=${'sw' + (it.placed ? ' on' : '')} disabled=${dis} onClick=${() => P({ placed: !it.placed })} aria-label="На плана"></button></span></div>
      <div class="grid3">
        <label class="fld"><span>Ширина</span><${NumIn} value=${e.w} disabled=${dis} min=${1} suf="см" onChange=${(v) => P({ w: v })}/></label>
        <label class="fld"><span>Дълбочина</span><${NumIn} value=${e.d} disabled=${dis} min=${1} suf="см" onChange=${(v) => P({ d: v })}/></label>
        <label class="fld"><span>Височина</span><${NumIn} value=${e.h} disabled=${dis} min=${1} suf="см" onChange=${(v) => P({ h: v })}/></label>
      </div>
      <div class="grid2">
        <label class="fld"><span>Вид в 3D</span><select class="in" disabled=${dis} value=${it.kind || 'auto'} onChange=${(ev) => P({ kind: ev.target.value })}>${KINDS.map(([k, n]) => html`<option value=${k}>${k === 'auto' ? `Автоматично (${(KINDS.find((x) => x[0] === guessKind({}, e.name)) || [0, 'кутия'])[1].toLowerCase()})` : n}</option>`)}</select></label>
        <label class="fld"><span>Цвят в 3D</span><div class="copy"><input class="in" type="color" style="padding:3px;width:54px;flex:none" disabled=${dis} value=${it.color || '#b8c2ba'} onChange=${(ev) => P({ color: ev.target.value })}/>
          ${it.color && canEdit ? html`<button class="btn sm" onClick=${() => P({ color: '' })}>от снимката</button>` : html`<span class="mu" style="font-size:12px;align-self:center">${e.img ? 'от снимката' : 'по вида'}</span>`}</div></label>
      </div>
      ${guessKind(it, e.name) === 'kitchen' ? html`<div class="fld"><span>Цвят на плота (за целия плот в стаята)</span><div class="chips">
        ${TOPS.map(([c, n]) => html`<button class=${'chip tops' + ((it.top || TOPS[0][0]) === c ? ' on' : '')} disabled=${dis} onClick=${() => setTop(c)}><i style=${`background:${c}`}></i>${n}</button>`)}
        <label class="chip tops" title="Друг цвят"><i style=${`background:${it.top || TOPS[0][0]}`}></i>Друг<input type="color" disabled=${dis} style="width:0;height:0;opacity:0;position:absolute" value=${it.top || TOPS[0][0]} onChange=${(ev) => setTop(ev.target.value)}/></label>
      </div></div>` : null}
      <div class="row"><span class="mu" style="font-size:12.5px">Заема ${num(((Number(e.w) || 0) * (Number(e.d) || 0)) / 10000, 2)} м²</span><span class="grow"></span>
        ${canEdit && it.placed ? html`<button class="btn sm" onClick=${() => rotate(it.id)}>${I.rot()} Завърти</button>` : null}</div>
      ${it.placed ? html`<label class="fld" style="max-width:180px"><span>Ъгъл на завъртане</span><${NumIn} value=${Math.round((Number(it.rot) || 0) * 10) / 10} min=${-360} disabled=${dis} suf="°" onChange=${(v) => rotate(it.id, Number(v) || 0)}/></label>` : null}
    </div>` : null}

    ${it.cat === 'material' ? (() => { const f = finishOf(it); return html`<div class="box">
      <div class="box-h">Покритие в стаята</div>
      <div class="grid2">
        <label class="fld"><span>Къде се вижда</span><select class="in" disabled=${dis} value=${f ? f.surf : 'none'} onChange=${(ev) => { const v = ev.target.value; P(v === 'none' ? { surface: 'none' } : { surface: v, ...(it.qtyAuto || it.unit === 'м²' ? { qtyAuto: v, unit: 'м²' } : {}) }); }}>
          <option value="none">Никъде (само в бюджета)</option><option value="floor">Под</option><option value="walls">Стени</option></select></label>
        <label class="fld"><span>Цвят</span><div class="copy"><input class="in" type="color" style="padding:3px;width:54px;flex:none" disabled=${dis || !f} value=${it.color || (f ? f.color : '#d6d2ca')} onChange=${(ev) => P({ color: ev.target.value })}/>
          ${it.color && canEdit ? html`<button class="btn sm" onClick=${() => P({ color: '' })}>по името</button>` : null}</div></label>
      </div>
      <span class="mu" style="font-size:12.5px">${f ? `Показва се на плана и в 3D като ${f.pat === 'wood' ? 'дъски' : f.pat === 'tile' ? `плочки ${f.tw}×${f.td} см` : f.pat === 'carpet' ? 'мокет' : 'боя'}. Размер на плочките пиши в името, напр. „Гранитогрес 60x120“.` : 'Избери „Под“ или „Стени“, за да се вижда в стаята.'}</span>
    </div>`; })() : null}

    <div class="box">
      <div class="box-h">Доставка ${eta ? html`<span class="mu" style="font-weight:600;font-size:13px">${fDateLong(eta)}</span>` : null}</div>
      <div class="chips">${STATUSES.map((s) => html`<button class=${'chip' + (it.status === s.id ? ' on' : '')} disabled=${dis} onClick=${() => P({ status: s.id, ...(s.id === 'ordered' && !it.orderedAt ? { orderedAt: todayStr() } : {}) })}>${s.name}</button>`)}</div>
      <div class="grid2">
        <label class="fld"><span>Срок за доставка</span><${NumIn} value=${e.days} disabled=${dis} min=${0} suf="дни" onChange=${(v) => P({ days: v })}/></label>
        ${it.status === 'ordered' ? html`<label class="fld"><span>Поръчано на</span><input class="in" type="date" disabled=${dis} value=${it.orderedAt} onChange=${(ev) => P({ orderedAt: ev.target.value })}/></label>` : null}
      </div>
      <${StageSelect} doc=${doc} it=${it} disabled=${dis} onChange=${(v) => mut((d) => { const x = d.items.find((i) => i.id === it.id); if (v === undefined) delete x.stage; else x.stage = v; })}/>
    </div>

    ${it.cat === 'appliance' ? html`<div class="box">
      <div class="box-h">Ток <span class="mu" style="font-weight:600;font-size:13px">${num(((it.watts || 0) * (it.hours || 0) * 30) / 1000, 0)} kWh/месец${!hp && doc.kwhPrice ? ' · ' + money(((it.watts || 0) * (it.hours || 0) * 30 * doc.kwhPrice) / 1000, doc) : ''}</span></div>
      <div class="grid2">
        <label class="fld"><span>Мощност</span><${NumIn} value=${it.watts} disabled=${dis} min=${0} suf="W" onChange=${(v) => P({ watts: v })}/></label>
        <label class="fld"><span>Работи на ден</span><${NumIn} value=${it.hours} disabled=${dis} min=${0} suf="ч" onChange=${(v) => P({ hours: v })}/></label>
      </div></div>` : null}

    ${!hp && e.url ? html`<div class="box">
      <div class="box-h">${I.bell()} Следи цената<button class=${'sw' + (it.watch !== false ? ' on' : '')} disabled=${dis} onClick=${() => P({ watch: it.watch === false })} aria-label="Следи цената"></button></div>
      ${h.length > 1 ? html`<div class="hist" title="История на цената">${h.map((x) => html`<i style=${`height:${Math.max(8, (x.p / hMax) * 100)}%`} title=${`${x.t}: ${money(x.p, doc)}`}></i>`)}</div>
        <span class="mu" style="font-size:12px">От ${money(h[0].p, doc)} (${h[0].t}) до ${money(h[h.length - 1].p, doc)}</span>`
        : html`<span class="mu" style="font-size:12.5px">При „Обнови цените“ ще проверя магазина и ще те предупредя, ако поевтинее.</span>`}
    </div>` : null}

    <label class="fld"><span>Бележка</span><textarea class="in" disabled=${dis} onChange=${(ev) => P({ note: ev.target.value })} placeholder="Цвят, модел, уговорки…">${it.note}</textarea></label>

    <${Comments} list=${myComments} pid=${pid} itemId=${it.id} canComment=${canComment} user=${user} setComments=${setComments}/>

    ${canEdit ? html`<div class="actions"><button class="btn sm" onClick=${dup}>${I.copy()} Дублирай</button><button class="btn sm danger" onClick=${() => removeItem(it.id)}>${I.trash()} Изтрий</button></div>` : null}`;
}

function Comments({ list, pid, itemId, canComment, user, setComments }) {
  const [t, setT] = useState('');
  if (!list.length && !canComment) return null;
  const send = async () => {
    if (!t.trim()) return;
    try { await B.addComment(pid, itemId, t.trim(), (user.user_metadata && user.user_metadata.name) || user.email || 'Аз'); setT(''); setComments(await B.listComments(pid)); } catch (e) { toast(e.message); }
  };
  return html`<div class="box"><div class="box-h">Коментари</div>
    ${list.map((c) => html`<div class="cmt"><small>${c.author_name || ''} · ${new Date(c.created_at).toLocaleString('bg-BG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
      ${c.user_id === user.id || c.mine ? html` · <button class="link" style="font-size:11.5px;color:var(--mu)" onClick=${async () => { await B.deleteComment(pid, c.id); setComments(await B.listComments(pid)); }}>изтрий</button>` : null}</small>${c.body}</div>`)}
    ${canComment ? html`<div class="copy"><input class="in" value=${t} onInput=${(e) => setT(e.target.value)} placeholder="Напиши коментар…" onKeyDown=${(e) => e.key === 'Enter' && send()}/><button class="btn" onClick=${send}>Прати</button></div>` : null}
  </div>`;
}

// ---------------- Стая ----------------
// Готови стилове: един клик сменя цветовете на стените, пода и мебелите в 3D
function StyleBox({ doc, room, mut, canEdit, bare }) {
  const cur = styleOf(room);
  const [open, setOpen] = useState(!!bare);
  const setR = (p, all) => mut((d) => { for (const r of d.rooms) if (all || r.id === room.id) Object.assign(r, p); });
  return html`<div class=${bare ? 'sec-in' : 'box'}>
    ${bare ? null : html`<div class="box-h" style="cursor:pointer" onClick=${() => setOpen(!open)}><span class="row" style="gap:7px">${I.palette()} Стил${cur ? html` <span class="mu" style="font-weight:500">· ${cur.name}</span>` : ''}</span><span class="mu" style="font-size:12px">${open ? 'скрий' : cur ? 'смени' : 'избери'}</span></div>`}
    ${open ? html`<div class="sty-g">${STYLES.map((st) => html`<button class=${'sty' + (cur && cur.id === st.id ? ' on' : '')} disabled=${!canEdit} onClick=${() => setR({ style: st.id })} title=${st.note}>
        <span class="sty-sw"><i style=${{ background: st.walls }}></i><i style=${{ background: st.floor[1] }}></i><i style=${{ background: st.soft }}></i><i style=${{ background: st.wood }}></i><i style=${{ background: st.accent }}></i></span>
        <b>${st.name}</b><small class="mu">${st.note}</small></button>`)}</div>
      ${cur ? html`<span class="mu" style="font-size:12.5px">Под: ${cur.floorName}. Стени: ${cur.wallName}. Ако добавиш истински материал за пода или стените, в 3D се вижда той.</span>` : html`<span class="mu" style="font-size:12.5px">Избери стил, за да видиш стаята в 3D с неговите цветове.</span>`}
      ${canEdit && cur ? html`<label class="row" style="gap:8px;font-size:13px;cursor:pointer"><input type="checkbox" checked=${room.styleFurn !== false} onChange=${(e) => setR({ styleFurn: e.target.checked })}/> Мебелите в цветовете на стила (без тези с избран цвят)</label>
        <div class="actions"><button class="btn sm" onClick=${() => setR({ style: cur.id, styleFurn: room.styleFurn }, true)}>Същият стил за всички стаи</button><button class="btn sm ghost" onClick=${() => setR({ style: '' })}>Без стил</button></div>` : null}` : null}
  </div>`;
}

function RoomDetails({ doc, room, mut, patchRoom, canEdit, select, setRoomId, setSelId, hp, m, setModal, onShapeEdit, onShape, pid }) {
  if (!room) return html`<div class="empty">Няма избрана стая.</div>`;
  const dis = !canEdit;
  const add = (kind, open) => mut((d) => { const r = d.rooms.find((x) => x.id === room.id); r[kind] = r[kind] || []; const L = longestWalls(r); r[kind].push(kind === 'doors' ? { id: uid(), wall: r.poly ? L[0].key : 's', off: 20, width: open ? 100 : 90, hinge: 'l', ...(open ? { open: true, h: 210 } : {}) } : { id: uid(), wall: r.poly ? (L[1] || L[0]).key : 'n', off: 40, width: 120 }); });
  const del = () => {
    const n = doc.items.filter((i) => i.roomId === room.id).length;
    if (!confirm(`Да изтрия ли „${room.name}“${n ? ` и ${n} позиции в нея` : ''}?`)) return;
    mut((d) => { d.rooms = d.rooms.filter((r) => r.id !== room.id); d.items = d.items.filter((i) => i.roomId !== room.id); });
    const next = doc.rooms.find((r) => r.id !== room.id && floorOf(doc, r) === floorOf(doc, room)) || doc.rooms.find((r) => r.id !== room.id); setRoomId(next && next.id); setSelId(null);
  };
  const items = doc.items.filter((i) => i.roomId === room.id);
  const nEl = pointCount(room, 'el'), nVik = pointCount(room, 'vik');
  const cur = styleOf(room);
  const feats = [room.terrace ? (room.terrace.glazed ? 'остъклена тераса' : 'тераса') : '', room.slope ? 'мансарда' : ''].filter(Boolean).join(', ');
  return html`
    <div class="ins-h"><div class="tl lg">${I.plan()}</div><div style="flex:1;min-width:0"><div class="ins-cat">Стая</div>
      <input class="title" value=${room.name} disabled=${dis} onChange=${(e) => patchRoom({ name: e.target.value })} aria-label="Име на стаята"/></div></div>
    <div class="secs">
    <${Sec} icon=${I.ruler()} title="Размери и форма" sum=${num(roomArea(room), 1) + ' м²'} open=${true}>
    <div class="grid3">
      <label class="fld"><span>Ширина</span><${NumIn} value=${room.w} disabled=${dis} min=${50} suf="см" onChange=${(v) => patchRoom({ w: v, ...(room.poly ? { poly: room.poly.map(([x, y]) => [Math.round((x * v) / room.w), y]) } : {}) })}/></label>
      <label class="fld"><span>Дължина</span><${NumIn} value=${room.d} disabled=${dis} min=${50} suf="см" onChange=${(v) => patchRoom({ d: v, ...(room.poly ? { poly: room.poly.map(([x, y]) => [x, Math.round((y * v) / room.d)]) } : {}) })}/></label>
      <label class="fld"><span>${room.slope ? 'Най-високо' : 'Височина'}</span><${NumIn} value=${room.h} disabled=${dis} min=${150} suf="см" onChange=${(v) => patchRoom({ h: v })}/></label>
    </div>
    ${canEdit && onShapeEdit ? html`<button class="btn pri" style="justify-self:start" onClick=${onShapeEdit}>${I.edit()} Промени формата: ъгли и стени</button>` : null}
    ${multiFloor(doc) ? html`<label class="fld"><span>Етаж</span><select class="in" disabled=${dis} value=${floorOf(doc, room)} onChange=${(e) => { const f = e.target.value;
      // на другия етаж стаята застава след неговите стаи (позицията ѝ се нарежда наново)
      mut((d) => { const r = d.rooms.find((x) => x.id === room.id); r.floor = f; delete r.planX; delete r.planY; }); setRoomId(room.id); }}>
      ${floorsOf(doc).map((f) => html`<option value=${f.id}>${f.name}</option>`)}</select></label>` : null}
    <dl class="kv"><dt>Под</dt><dd>${num(roomArea(room), 2)} м²</dd>${room.slope ? html`<dt>Площ с височина над 1,5 м</dt><dd>${num(usableArea(room), 2)} м²</dd><dt>Скосен таван (покрив)</dt><dd>${num(slopeArea(room), 1)} м²</dd>` : null}<dt>Стени (без врати и прозорци)</dt><dd>${num(wallArea(room), 1)} м²</dd>
      <dt>Позиции</dt><dd>${items.length}${!hp ? ' · ' + m(items.reduce((s, i) => s + itemTotal(i, doc), 0)) : ''}</dd></dl>
    ${room.poly && room.poly.length >= 3 ? html`<div class="box"><div class="box-h">Стени<span class="mu" style="font-weight:600;font-size:12.5px">номерата са като на плана</span></div>
      <div class="walls-l">${roomWalls(room).map((W, i) => html`<label class="fld"><span><b>${i + 1}</b>${wallSide(W)}</span><${NumIn} value=${Math.round(W.len)} disabled=${dis || !onShape} min=${20} suf="см" onChange=${(v) => onShape((r) => { r.poly = setWallLen(r.poly, i, v); })}/></label>`)}</div>
      ${canEdit && onShape ? html`<span class="mu" style="font-size:12px">Промяната на стена разпъва или свива стаята от нейния край нататък.</span>` : null}</div>` : null}
    ${room.poly ? html`<div class="row"><span class="mu" style="font-size:12.5px;flex:1">Стаята е с ${room.poly.length} стени (нестандартна форма). Ширината и дължината я разпъват пропорционално.</span>
      ${canEdit ? html`<button class="btn sm" onClick=${() => mut((d) => { const r = d.rooms.find((x) => x.id === room.id); delete r.poly; for (const o of [...(r.doors || []), ...(r.windows || [])]) if (/^p/.test(o.wall)) { o.wall = 's'; o.off = Math.min(o.off, r.w - o.width); } })}>Направи правоъгълна</button>` : null}</div>` : null}
    <//>
    <${Sec} icon=${I.door()} tone="b" title="Врати и прозорци" sum=${(room.doors || []).length + (room.windows || []).length}>
    <div class="box"><div class="box-h">Врати и проходи ${canEdit ? html`<span class="row" style="gap:6px"><button class="btn sm" onClick=${() => add('doors')}>${I.plus()} Врата</button><button class="btn sm" onClick=${() => add('doors', true)}>${I.plus()} Проход</button></span>` : null}</div>
      ${(room.doors || []).map((d) => html`<div class="row"><button class="link" style="color:var(--fg);flex:1;text-align:left" onClick=${() => select('o:' + d.id)}>${I.door()} ${d.open ? 'Проход' : 'Врата'} ${d.width} см, ${wallName(wallOf(room, d.wall).key)}</button>
        ${canEdit ? html`<button class="btn ghost sm icon" title="Махни" aria-label="Махни" onClick=${() => mut((x) => { const r = x.rooms.find((q) => q.id === room.id); r.doors = r.doors.filter((o) => o.id !== d.id); })}>${I.trash()}</button>` : null}</div>`)}
      ${!(room.doors || []).length ? html`<span class="mu" style="font-size:13px">Няма врати.</span>` : null}</div>
    <div class="box"><div class="box-h">Прозорци ${canEdit ? html`<button class="btn sm" onClick=${() => add('windows')}>${I.plus()} Прозорец</button>` : null}</div>
      ${(room.windows || []).map((d) => html`<div class="row"><button class="link" style="color:var(--fg);flex:1;text-align:left" onClick=${() => select('o:' + d.id)}>${I.win()} ${d.width} см, ${wallName(wallOf(room, d.wall).key)}</button>
        ${canEdit ? html`<button class="btn ghost sm icon" title="Махни" aria-label="Махни" onClick=${() => mut((x) => { const r = x.rooms.find((q) => q.id === room.id); r.windows = r.windows.filter((o) => o.id !== d.id); })}>${I.trash()}</button>` : null}</div>`)}
      ${!(room.windows || []).length ? html`<span class="mu" style="font-size:13px">Няма прозорци.</span>` : null}</div>
    <span class="mu" style="font-size:12.5px">Вратите и прозорците се местят с влачене по стената на плана.</span>
    <//>
    <${Sec} icon=${I.palette()} tone="p" title="Стил и цветове" sum=${cur ? cur.name : 'няма'}>
      <${StyleBox} doc=${doc} room=${room} mut=${mut} canEdit=${canEdit} bare=${true}/>
    <//>
    <${Sec} icon=${I.bolt()} tone="a" title="Ел. и ВиК точки" sum=${nEl + nVik || 'няма'}>
    ${(room.points || []).length ? html`<div class="sec-in">
      <span class="mu" style="font-size:12.5px">${PTS.filter((t) => room.points.some((q) => q.type === t.id)).map((t) => `${t.name}: ${room.points.filter((q) => q.type === t.id).length}`).join(' · ')}</span>
      ${canEdit && !hp ? html`<div class="row" style="gap:6px;flex-wrap:wrap">
        ${pointCount(room, 'el') && !doc.items.some((i) => i.roomId === room.id && i.qtyAuto === 'el') ? html`<button class="btn sm" onClick=${() => mut((d) => { d.items.push(newItem({ roomId: room.id, cat: 'work', name: 'Ел. точки · ' + room.name, unit: 'бр', qtyAuto: 'el', price: 30, placed: false, days: 0 })); })}>${I.plus()} Ел. точките в разходите</button>` : null}
        ${pointCount(room, 'vik') && !doc.items.some((i) => i.roomId === room.id && i.qtyAuto === 'vik') ? html`<button class="btn sm" onClick=${() => mut((d) => { d.items.push(newItem({ roomId: room.id, cat: 'work', name: 'ВиК точки · ' + room.name, unit: 'бр', qtyAuto: 'vik', price: 60, placed: false, days: 0 })); })}>${I.plus()} ВиК точките в разходите</button>` : null}
      </div>` : null}
    </div>` : null}
      ${!(room.points || []).length ? html`<span class="mu" style="font-size:12.5px">Включи „Ел. и ВиК“ над плана и натискай по него, за да сложиш контакти, ключове, лампи и вода.</span>` : null}
    <//>
    <${Sec} icon=${I.sliders()} tone="m" title="Особености" sum=${feats || 'тераса, мансарда'}>
    <${TerraceBox} doc=${doc} room=${room} patchRoom=${patchRoom} mut=${mut} dis=${dis} canEdit=${canEdit} m=${m} hp=${hp}/>
    <div class="box"><div class="box-h">Скосен таван (мансарда)<button class=${'sw' + (room.slope ? ' on' : '')} disabled=${dis} aria-label="Скосен таван"
        onClick=${() => patchRoom({ slope: room.slope ? null : { wall: room.poly ? longestWalls(room)[0].key : 'n', low: 110 } })}></button></div>
      ${room.slope ? html`
        <label class="fld"><span>Ниската страна е до</span><select class="in" disabled=${dis} value=${wallOf(room, room.slope.wall).key} onChange=${(e) => patchRoom({ slope: { ...room.slope, wall: e.target.value, run: undefined } })}>${roomWalls(room).map((w) => html`<option value=${w.key}>${wallName(w.key)}${room.poly ? ` (${Math.round(w.len)} см)` : ''}</option>`)}</select></label>
        <div class="grid2">
          <label class="fld"><span>Височина там</span><${NumIn} value=${room.slope.low} disabled=${dis} min=${0} suf="см" onChange=${(v) => patchRoom({ slope: { ...room.slope, low: Math.min(v, room.h) } })}/></label>
          <label class="fld"><span>Скосът стига до</span><${NumIn} value=${Math.round(slopeRun(room))} disabled=${dis} min=${10} suf="см" onChange=${(v) => patchRoom({ slope: { ...room.slope, run: v } })}/></label>
        </div>
        <span class="mu" style="font-size:12.5px">Разстоянието е от ниската стена навътре. След него таванът е равен на ${num(room.h / 100, 2)} м.</span>
        <div class="box-h" style="font-size:13.5px">Покривни прозорци ${canEdit ? html`<button class="btn sm" onClick=${() => patchRoom({ roofWins: [...(room.roofWins || []), { id: uid(), off: 40, at: 30, width: 78, len: 118 }] })}>${I.plus()} Прозорец</button>` : null}</div>
        ${(room.roofWins || []).map((rw, k) => { const set = (p) => patchRoom({ roofWins: room.roofWins.map((x) => (x.id === rw.id ? { ...x, ...p } : x)) }); return html`<div class="grid2" style="border-top:1px solid var(--ln);padding-top:8px">
          <label class="fld"><span>Ширина × дължина</span><div class="copy"><${NumIn} value=${rw.width} disabled=${dis} min=${30} suf="см" onChange=${(v) => set({ width: v })}/><${NumIn} value=${rw.len} disabled=${dis} min=${30} suf="см" onChange=${(v) => set({ len: v })}/></div></label>
          <label class="fld"><span>От ъгъла / от стената</span><div class="copy"><${NumIn} value=${rw.off} disabled=${dis} min=${0} suf="см" onChange=${(v) => set({ off: v })}/><${NumIn} value=${rw.at} disabled=${dis} min=${0} suf="см" onChange=${(v) => set({ at: v })}/></div></label>
          ${canEdit ? html`<button class="btn sm ghost" style="justify-self:start" onClick=${() => patchRoom({ roofWins: room.roofWins.filter((x) => x.id !== rw.id) })}>${I.trash()} Махни прозорец ${k + 1}</button>` : null}</div>`; })}` : html`<span class="mu" style="font-size:12.5px">За мансарди: таванът е по-нисък до едната стена. Може да сложиш и покривни прозорци.</span>`}
    </div>
    <//>
    <${Sec} icon=${I.list()} title="Позиции в стаята" sum=${items.length + (!hp ? ' · ' + m(items.reduce((s, i) => s + itemTotal(i, doc), 0)) : '')}>
      ${items.map((i) => html`<button class="sec-it" onClick=${() => select(i.id)}><span>${eff(i).name}</span>${!hp ? html`<b class="num">${m(itemTotal(i, doc))}</b>` : null}</button>`)}
      ${!items.length ? html`<span class="mu" style="font-size:12.5px">Още няма позиции в тази стая.</span>` : null}
      <div class="actions">${canEdit ? html`<button class="btn sm" onClick=${() => setModal('add')}>${I.plus()} Позиция</button><button class="btn sm" onClick=${() => setModal('calc')}>${I.calc()} Материал</button><button class="btn sm" onClick=${() => setModal('kitchen')}>${I.chef()} Кухня</button>` : null}</div>
    <//>
    <${Sec} icon=${I.images()} tone="b" title="Снимки" sum=${(room.photos || []).length || 'няма'}>
      <${Photos} doc=${doc} room=${room} mut=${mut} canEdit=${canEdit} pid=${pid} bare=${true}/>
    <//>
    </div>
    ${canEdit && doc.rooms.length > 1 ? html`<div class="actions"><button class="btn sm danger" onClick=${del}>${I.trash()} Изтрий стаята</button></div>` : null}`;
}

function OpeningDetails({ room, selId, mut, canEdit, select }) {
  const id = selId.slice(2);
  const kind = (room.doors || []).some((d) => d.id === id) ? 'doors' : 'windows';
  const op = (room[kind] || []).find((o) => o.id === id);
  if (!op) return html`<div class="empty">Няма такъв отвор.</div>`;
  const P = (p) => mut((d) => Object.assign(d.rooms.find((r) => r.id === room.id)[kind].find((o) => o.id === id), p));
  const dis = !canEdit;
  const len = wallOf(room, op.wall).len;
  return html`
    <div class="ins-h"><div class="ins-img">${kind === 'doors' ? I.door() : I.win()}</div><div><div class="ins-cat">${room.name}</div><b style="font-size:18px">${kind === 'doors' ? (op.open ? 'Проход' : 'Врата') : 'Прозорец'}</b></div></div>
    <label class="fld"><span>Стена</span><div class="chips">${roomWalls(room).map((w) => html`<button class=${'chip' + (wallOf(room, op.wall).key === w.key ? ' on' : '')} disabled=${dis} onClick=${() => P({ wall: w.key, off: Math.max(0, Math.min(op.off, w.len - op.width)) })}>${room.poly ? `${wallName(w.key).replace('стена ', '')} · ${Math.round(w.len)} см` : wallName(w.key).replace(' стена', '')}</button>`)}</div></label>
    <div class="grid2">
      <label class="fld"><span>Ширина</span><${NumIn} value=${op.width} disabled=${dis} min=${30} suf="см" onChange=${(v) => P({ width: v })}/></label>
      <label class="fld"><span>От ъгъла</span><${NumIn} value=${op.off} disabled=${dis} min=${0} suf="см" onChange=${(v) => P({ off: Math.min(v, len - op.width) })}/></label>
    </div>
    ${kind === 'doors' ? html`<label class="fld"><span>Вид</span><div class="chips"><button class=${'chip' + (!op.open ? ' on' : '')} disabled=${dis} onClick=${() => P({ open: false })}>Врата с крило</button><button class=${'chip' + (op.open ? ' on' : '')} disabled=${dis} onClick=${() => P({ open: true, h: op.h || 210 })}>Проход без врата</button></div></label>` : null}
    ${kind === 'doors' && op.open ? html`<label class="fld"><span>Височина на прохода</span><${NumIn} value=${op.h || 210} disabled=${dis} min=${150} suf="см" onChange=${(v) => P({ h: v })}/></label>` : null}
    ${kind === 'doors' && !op.open ? html`<label class="fld"><span>Панти</span><div class="chips"><button class=${'chip' + (op.hinge !== 'r' ? ' on' : '')} disabled=${dis} onClick=${() => P({ hinge: 'l' })}>отляво</button><button class=${'chip' + (op.hinge === 'r' ? ' on' : '')} disabled=${dis} onClick=${() => P({ hinge: 'r' })}>отдясно</button></div></label>` : null}
    ${kind === 'doors' && !op.open ? html`<label class="fld"><span>Отваря се</span><div class="chips"><button class=${'chip' + (!op.out ? ' on' : '')} disabled=${dis} onClick=${() => P({ out: false })}>навътре към стаята</button><button class=${'chip' + (op.out ? ' on' : '')} disabled=${dis} onClick=${() => P({ out: true })}>навън</button></div></label>` : null}
    <div class="actions"><button class="btn sm" onClick=${() => select('room')}>${I.back()} Към стаята</button>
      ${canEdit ? html`<button class="btn sm danger" onClick=${() => { mut((d) => { const r = d.rooms.find((r) => r.id === room.id); r[kind] = r[kind].filter((o) => o.id !== id); }); select('room'); }}>${I.trash()} Махни</button>` : null}</div>`;
}

// ---------------- Тераса / балкон ----------------
function TerraceBox({ doc, room, patchRoom, mut, dis, canEdit, m, hp }) {
  const t = room.terrace;
  const toggle = () => {
    if (t) return patchRoom({ terrace: null });
    const ws = roomWalls(room), free = ws.filter((w) => !sharedWall(doc, room, w.key).length).map((w) => w.key);
    const hasNb = free.length < ws.length;
    patchRoom({ terrace: { glazed: false, rail: TERRACE_RAIL, walls: hasNb ? free : [longestWalls(room)[0].key] } });
  };
  const set = (p) => patchRoom({ terrace: { ...t, ...p } });
  const has = (k) => doc.items.some((i) => i.roomId === room.id && i.qtyAuto === k);
  const addCost = (k) => mut((d) => { d.items.push(newItem(k === 'glazing'
    ? { roomId: room.id, cat: 'joinery', name: 'Остъкляване на ' + room.name.toLowerCase(), unit: 'м²', qtyAuto: 'glazing', price: 160, placed: false, days: 21 }
    : { roomId: room.id, cat: 'joinery', name: 'Парапет · ' + room.name, unit: 'м', qtyAuto: 'rail', price: 120, placed: false, days: 14 })); });
  return html`<div class="box"><div class="box-h">Тераса или балкон<button class=${'sw' + (t ? ' on' : '')} disabled=${dis} aria-label="Тераса" onClick=${toggle}></button></div>
    ${t ? html`
      <div class="chips"><button class=${'chip' + (!t.glazed ? ' on' : '')} disabled=${dis} onClick=${() => set({ glazed: false })}>${I.sun()} Отворена</button><button class=${'chip' + (t.glazed ? ' on' : '')} disabled=${dis} onClick=${() => set({ glazed: true })}>${I.win()} Остъклена</button></div>
      <div class="fld"><span>Външни стени (${t.glazed ? 'парапет и стъкла' : 'парапет'})</span><div class="chips">${roomWalls(room).map((w) => { const on = (t.walls || []).includes(w.key);
        return html`<button class=${'chip' + (on ? ' on' : '')} disabled=${dis} onClick=${() => set({ walls: on ? t.walls.filter((k) => k !== w.key) : [...(t.walls || []), w.key] })}>${wallName(w.key)} · ${num(w.len / 100, 2)} м</button>`; })}</div></div>
      <label class="fld" style="max-width:200px"><span>Височина на парапета</span><${NumIn} value=${t.rail || TERRACE_RAIL} disabled=${dis} min=${40} suf="см" onChange=${(v) => set({ rail: v })}/></label>
      <span class="mu" style="font-size:12.5px">${t.glazed ? `Остъкляване: ${num(glazingArea(room), 1)} м² (от парапета до тавана).` : 'Отворена: без таван, с парапет и небе в 3D.'} Парапет: ${num(railLength(room), 1)} м.</span>
      ${canEdit && !hp ? html`<div class="row" style="gap:6px;flex-wrap:wrap">
        ${t.glazed && !has('glazing') ? html`<button class="btn sm" onClick=${() => addCost('glazing')}>${I.plus()} Остъкляването в разходите</button>` : null}
        ${!has('rail') ? html`<button class="btn sm" onClick=${() => addCost('rail')}>${I.plus()} Парапета в разходите</button>` : null}</div>
        ${has('glazing') || has('rail') ? html`<span class="mu" style="font-size:12px">Количеството в разходите се преизчислява само, ако промениш стените или височината. Цената за м² / м я смени в позицията.</span>` : null}` : null}` : html`<span class="mu" style="font-size:12.5px">Избери външните стени: те стават парапет (отворена тераса) или стъкла (остъклена).</span>`}
  </div>`;
}

// ---------------- График ----------------
export function Deliveries(props) {
  const { doc, calc, select, selId, setRoomId } = props;
  const stages = null;
  const rows = [];
  for (const it of doc.items) {
    if (it.status === 'delivered') continue;
    const e = eff(it);
    const start = it.status === 'ordered' && it.orderedAt ? new Date(it.orderedAt + 'T12:00:00') : new Date();
    rows.push({ id: it.id, room: it.roomId, name: e.name, s: start, e: itemEta(it), ordered: it.status === 'ordered' });
  }
  for (const c of doc.contractors || []) if (c.start && c.end) rows.push({ id: 'c:' + c.id, name: c.name + (c.trade ? ' · ' + c.trade : ''), s: new Date(c.start + 'T12:00:00'), e: new Date(c.end + 'T12:00:00'), work: true });
  rows.sort((a, b) => a.e - b.e);
  if (!rows.length) return html`${stages}<div class="empty">${I.check()}<span>Няма чакащи доставки или работи.</span></div>`;
  const t0 = Math.min(Date.now(), ...rows.map((r) => r.s.getTime())) - 864e5, t1 = Math.max(...rows.map((r) => r.e.getTime())) + 864e5 * 3;
  const X = (t) => ((t - t0) / (t1 - t0)) * 100;
  const lastId = rows[rows.length - 1].id;
  return html`${stages}<div><b>Кога пристига всичко</b><div class="mu" style="font-size:12.5px">Готово до ${fDateLong(calc.ready)}. Червеното е това, което забавя най-много.</div></div>
    <div class="gantt">
      ${rows.map((r) => html`<div class=${'g-row' + (r.id === selId ? ' sel' : '') + (r.id === lastId ? ' last' : '')} onClick=${() => { if (!r.work) { setRoomId(r.room); select(r.id); } }}>
        <span class="g-lbl" title=${r.name}>${r.name}</span>
        <span class="g-track"><i class="g-bar" style=${`left:${X(r.s)}%;width:${Math.max(1, X(r.e) - X(r.s))}%;${r.work ? 'background:var(--g-work)' : ''}`}></i><em style=${`left:${Math.min(80, X(r.e))}%`}>${fDate(r.e)}</em></span>
      </div>`)}
      <i class="g-ready" style=${`left:calc(var(--lw) + (100% - var(--lw)) * ${X(calc.ready) / 100})`}><b>Готово</b></i>
    </div>
    <span class="mu" style="font-size:12px">Срокът се смята от датата на поръчка плюс дните за доставка. Непоръчаното се смята от днес.</span>`;
}

// ---------------- Пазаруване ----------------
export function Shopping(props) {
  const { doc, mut, canEdit, hp, m, select, setRoomId } = props;
  const rc = html`<${Receipts} ...${props}/>`;
  const list = doc.items.filter((i) => i.status !== 'delivered');
  const by = {};
  for (const it of list) { const s = eff(it).store || 'Без магазин'; (by[s] = by[s] || []).push(it); }
  const stores = Object.keys(by).sort((a, b) => by[b].length - by[a].length);
  if (!stores.length) return html`${rc}<div class="empty">${I.check()}<span>Всичко е купено и доставено.</span></div>`;
  const toggle = (it) => mut((d) => { const x = d.items.find((i) => i.id === it.id); if (x.status === 'ordered') { x.status = 'toorder'; } else { x.status = 'ordered'; x.orderedAt = x.orderedAt || todayStr(); } });
  return html`${rc}
    <div class="mu" style="font-size:12.5px">Отметни, когато поръчаш. Доставеното изчезва от списъка.</div>
    <div class="shop">${stores.map((s) => html`<div class="shop-h"><span>${s}</span>${!hp ? html`<span class="num">${m(by[s].filter((i) => i.status !== 'ordered').reduce((a, i) => a + itemTotal(i, doc), 0))}</span>` : null}</div>
      ${by[s].map((it) => { const e = eff(it), done = it.status === 'ordered'; return html`<div class=${'shop-r' + (done ? ' done' : '')}>
        <button class=${'ck' + (done ? ' on' : '')} disabled=${!canEdit} onClick=${() => toggle(it)} aria-label="Поръчано">${done ? I.check() : null}</button>
        <div style="min-width:0"><div class="shop-n it-n" style="cursor:pointer" onClick=${() => { setRoomId(it.roomId); select(it.id); }}>${e.name}</div>
          <small class="mu">${num(effQty(it, doc), 1)} ${it.unit}${e.url && !hp ? html` · <a href=${e.url} target="_blank" rel="noopener noreferrer">линк</a>` : ''}</small></div>
        ${!hp ? html`<span class="num" style="font-weight:700">${m(itemTotal(it, doc))}</span>` : html`<span></span>`}
      </div>`; })}`)}</div>`;
}

// ---------------- Майстори ----------------
export function Crew(props) {
  const { doc, mut, canEdit, m } = props;
  const list = doc.contractors || [];
  const [open, setOpen] = useState(null);
  const add = () => { const id = uid(); mut((d) => { d.contractors = d.contractors || []; d.contractors.push({ id, name: 'Нов майстор', trade: '', phone: '', price: 0, start: '', end: '', payments: [] }); }); setOpen(id); };
  const P = (id, p) => mut((d) => Object.assign(d.contractors.find((c) => c.id === id), p));
  const paidAll = list.reduce((s, c) => s + (c.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0), 0);
  const agreed = list.reduce((s, c) => s + (Number(c.price) || 0), 0);
  return html`<div class="row"><div class="grow"><b>Майстори и плащания</b><div class="mu" style="font-size:12.5px">Платено ${m(paidAll)} от ${m(agreed)}. Остават ${m(Math.max(0, agreed - paidAll))}.</div></div>
      ${canEdit ? html`<button class="btn sm pri" onClick=${add}>${I.plus()} Майстор</button>` : null}</div>
    ${!list.length ? html`<div class="empty">${I.user()}<span>Добави майсторите, уговорената цена и капарото. Сумата влиза в бюджета, а датите в графика.</span></div>` : null}
    ${list.map((c) => { const paid = (c.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0); const isOpen = open === c.id; const dis = !canEdit;
      return html`<div class="box">
        <div class="box-h" style="cursor:pointer" onClick=${() => setOpen(isOpen ? null : c.id)}><span>${c.name}${c.trade ? html` <span class="mu" style="font-weight:500">· ${c.trade}</span>` : null}</span>
          <span class=${'tag ' + (paid >= (Number(c.price) || 0) && c.price ? 'ok' : paid ? 'wa' : 'mu')}>${paid >= (Number(c.price) || 0) && c.price ? 'платено' : `остават ${m(Math.max(0, (Number(c.price) || 0) - paid))}`}</span></div>
        ${c.phone && !isOpen ? html`<a class="link" href=${'tel:' + c.phone.replace(/\s/g, '')}>${c.phone}</a>` : null}
        ${isOpen ? html`
          <div class="grid2"><label class="fld"><span>Име</span><${TextIn} value=${c.name} disabled=${dis} onChange=${(v) => P(c.id, { name: v })}/></label>
            <label class="fld"><span>Какво прави</span><${TextIn} value=${c.trade} disabled=${dis} placeholder="плочки, ел., боя…" onChange=${(v) => P(c.id, { trade: v })}/></label>
            <label class="fld"><span>Телефон</span><${TextIn} value=${c.phone} disabled=${dis} type="tel" onChange=${(v) => P(c.id, { phone: v })}/></label>
            <label class="fld"><span>Уговорена цена</span><${NumIn} value=${c.price} disabled=${dis} min=${0} suf=${doc.currency} onChange=${(v) => P(c.id, { price: v })}/></label>
            <label class="fld"><span>Започва</span><input class="in" type="date" disabled=${dis} value=${c.start} onChange=${(e) => P(c.id, { start: e.target.value })}/></label>
            <label class="fld"><span>Свършва</span><input class="in" type="date" disabled=${dis} value=${c.end} onChange=${(e) => P(c.id, { end: e.target.value })}/></label></div>
          <div class="hr"></div>
          <b style="font-size:13px">Плащания</b>
          ${(c.payments || []).map((p) => html`<div class="row"><input class="in sm" type="date" style="max-width:140px" disabled=${dis} value=${p.date} onChange=${(e) => mut((d) => { d.contractors.find((x) => x.id === c.id).payments.find((x) => x.id === p.id).date = e.target.value; })}/>
            <${TextIn} cls="in sm" value=${p.note} disabled=${dis} placeholder="капаро…" onChange=${(v) => mut((d) => { d.contractors.find((x) => x.id === c.id).payments.find((x) => x.id === p.id).note = v; })}/>
            <div style="width:110px;flex:none"><${NumIn} cls="in sm" value=${p.amount} disabled=${dis} suf=${doc.currency} onChange=${(v) => mut((d) => { d.contractors.find((x) => x.id === c.id).payments.find((x) => x.id === p.id).amount = v; })}/></div>
            ${canEdit ? html`<button class="btn ghost sm icon" onClick=${() => mut((d) => { const x = d.contractors.find((x) => x.id === c.id); x.payments = x.payments.filter((y) => y.id !== p.id); })} aria-label="Махни">${I.x()}</button>` : null}</div>`)}
          ${canEdit ? html`<div class="actions"><button class="btn sm" onClick=${() => mut((d) => { d.contractors.find((x) => x.id === c.id).payments.push({ id: uid(), date: todayStr(), amount: 0, note: (c.payments || []).length ? '' : 'капаро' }); })}>${I.plus()} Плащане</button>
            <span class="grow"></span><button class="btn sm danger" onClick=${() => { if (confirm('Да махна ли майстора?')) mut((d) => { d.contractors = d.contractors.filter((x) => x.id !== c.id); }); }}>${I.trash()}</button></div>` : null}` : null}
      </div>`; })}
    <${Offers} ...${props}/>`;
}

// ---------------- Още: ток, снимки, експорт ----------------
export function Energy({ doc, mut, canEdit, hp }) {
  const apps = doc.items.filter((i) => i.cat === 'appliance' && i.watts);
  const kwh = apps.reduce((s, i) => s + ((i.watts || 0) * (i.hours || 0) * 30) / 1000, 0);
  return html`<div class="box"><div class="box-h"><span class="row" style="gap:7px">${I.bolt()} Ток от уредите</span></div>
      ${apps.length ? html`<dl class="kv">${apps.map((i) => html`<dt>${eff(i).name}</dt><dd>${num(((i.watts || 0) * (i.hours || 0) * 30) / 1000, 0)} kWh</dd>`)}</dl>
        <div class="hr"></div><div class="row"><b class="grow">Общо на месец</b><b>${num(kwh, 0)} kWh${!hp && doc.kwhPrice ? ' ≈ ' + money(kwh * doc.kwhPrice, doc) : ''}</b></div>
        ${canEdit && !hp ? html`<label class="fld"><span>Цена на 1 kWh</span><${NumIn} value=${doc.kwhPrice} min=${0} suf=${doc.currency} onChange=${(v) => mut((d) => { d.kwhPrice = v; })}/></label>` : null}`
      : html`<span class="mu" style="font-size:13px">Добави уреди с мощност (W) и часове на ден, за да видиш сметката.</span>`}
    </div>`;
}
export { exportExcel, exportPdf };
export const bookmarkHref = () => bookmarkletHref(location.origin + location.pathname);

const KINDS_PH = [['before', 'Преди'], ['progress', 'По време на ремонта'], ['after', 'След']];
const kindName = (k) => (KINDS_PH.find((x) => x[0] === k) || KINDS_PH[1])[1];
// качване на снимки към стая; „по време на ремонта“ се връзва с етапа, който тече
export async function addPhotos({ doc, mut, pid }, roomId, files, kind) {
  const st = (doc.stages || []).find((s) => s.status === 'doing');
  for (const f of files) {
    const r = await B.uploadPhoto(pid, f);
    mut((d) => { const x = d.rooms.find((y) => y.id === roomId); if (!x) return; x.photos = x.photos || []; x.photos.push({ id: uid(), kind, t: todayStr(), ts: Date.now(), ...(kind === 'progress' && st ? { stage: st.id } : {}), ...r }); });
  }
}
// бутон „Снимай“ (на телефон отваря камерата)
export function SnapButton({ doc, room, mut, pid, kind = 'progress', label = 'Снимка от ремонта', cls = 'btn' }) {
  const [busy, setBusy] = useState(false);
  return html`<label class=${cls} style="justify-self:start;cursor:pointer">${I.cam()} ${busy ? 'Качвам…' : label}<input type="file" accept="image/*" capture="environment" multiple class="sr"
    onChange=${async (e) => { const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; setBusy(true); try { await addPhotos({ doc, mut, pid }, room.id, fs, kind); toast(fs.length === 1 ? 'Снимката е добавена към ' + room.name + '.' : `${fs.length} снимки са добавени към ${room.name}.`); } catch (er) { toast(er.message, 4500); } setBusy(false); }}/></label>`;
}
function PhotoView({ doc, ph, room, url, canEdit, mut, onClose }) {
  const set = (p) => mut((d) => { const x = d.rooms.find((y) => y.id === room.id); const q = x && (x.photos || []).find((z) => z.id === ph.id); if (q) Object.assign(q, p); });
  const st = (doc.stages || []).find((s) => s.id === ph.stage);
  return html`<${Modal} title=${room.name + ' · ' + kindName(ph.kind) + ' · ' + ph.t} onClose=${onClose} wide>
    <img src=${url} alt="" style="width:100%;border-radius:12px"/>
    ${canEdit ? html`<div class="grid2"><label class="fld"><span>Бележка</span><${TextIn} value=${ph.note || ''} placeholder="напр. кабелите преди мазилката" onChange=${(v) => set({ note: v })}/></label>
      <label class="fld"><span>Вид</span><select class="in" value=${ph.kind} onChange=${(e) => set({ kind: e.target.value })}>${KINDS_PH.map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label></div>`
      : ph.note ? html`<p>${ph.note}</p>` : null}
    ${st ? html`<span class="mu" style="font-size:12.5px">Етап: ${st.name}</span>` : null}
    ${canEdit ? html`<div class="actions"><button class="btn sm danger" onClick=${async () => { await B.deletePhoto(ph); mut((d) => { const x = d.rooms.find((y) => y.id === room.id); x.photos = x.photos.filter((p) => p.id !== ph.id); }); onClose(); }}>${I.trash()} Изтрий снимката</button></div>` : null}<//>`;
}
const usePhotoUrls = (list) => {
  const [urls, setUrls] = useState({});
  useEffect(() => { list.forEach((p) => { if (!urls[p.id]) B.photoUrl(p).then((u) => setUrls((o) => ({ ...o, [p.id]: u }))).catch(() => {}); }); }, [list.map((p) => p.id).join()]);
  return urls;
};
export function Photos({ doc, room, mut, canEdit, pid, bare }) {
  const [busy, setBusy] = useState(false);
  const [cmp, setCmp] = useState(false);
  const [view, setView] = useState(null);
  const [diary, setDiary] = useState(false);
  const photos = room.photos || [];
  const urls = usePhotoUrls(photos);
  const up = async (files, kind) => { setBusy(true); try { await addPhotos({ doc, mut, pid }, room.id, files, kind); } catch (e) { toast(e.message, 4500); } setBusy(false); };
  const before = photos.filter((p) => p.kind === 'before'), after = photos.filter((p) => p.kind === 'after');
  const box = (kind, arr, label) => html`<div><div class="mu" style="font-size:12px;font-weight:700;margin-bottom:6px">${label}</div><div class="photos">
    ${arr.map((p) => html`<button class="photo" onClick=${() => setView(p)}>${urls[p.id] ? html`<img src=${urls[p.id]} alt=${label} loading="lazy"/>` : null}<span>${p.t}</span></button>`)}
    ${canEdit ? html`<label class="photo add">${busy ? '…' : '+ Снимка'}<input type="file" accept="image/*" capture="environment" multiple class="sr" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ''; up(fs, kind); }}/></label>` : null}
  </div></div>`;
  const allN = doc.rooms.reduce((s, r) => s + (r.photos || []).length, 0);
  const vp = view && photos.find((p) => p.id === view.id);
  const btns = html`<span class="row" style="gap:6px">${before.length && after.length ? html`<button class="btn sm" onClick=${() => setCmp(true)}>Преди / след</button>` : null}${allN ? html`<button class="btn sm" onClick=${() => setDiary(true)}>Дневник</button>` : null}</span>`;
  return html`<div class=${bare ? 'sec-in' : 'box'}>${bare ? btns : html`<div class="box-h"><span class="row" style="gap:7px">${I.cam()} Снимки · ${room.name}</span>${btns}</div>`}
    ${KINDS_PH.map(([k, n]) => box(k, photos.filter((p) => (p.kind || 'progress') === k), n))}
    ${cmp ? html`<${Modal} title=${'Преди и след · ' + room.name} onClose=${() => setCmp(false)} wide><${Compare} a=${urls[before[before.length - 1].id]} b=${urls[after[after.length - 1].id]}/><//>` : null}
    ${vp ? html`<${PhotoView} doc=${doc} ph=${vp} room=${room} url=${urls[vp.id]} canEdit=${canEdit} mut=${mut} onClose=${() => setView(null)}/>` : null}
    ${diary ? html`<${Diary} doc=${doc} mut=${mut} canEdit=${canEdit} onClose=${() => setDiary(false)}/>` : null}
  </div>`;
}
// дневник на ремонта: всички снимки от всички стаи по дни
export function Diary({ doc, mut, canEdit, onClose }) {
  const [room, setRoom] = useState('');
  const [view, setView] = useState(null);
  const all = doc.rooms.flatMap((r) => (r.photos || []).map((p) => ({ ...p, room: r }))).filter((p) => !room || p.room.id === room)
    .sort((a, b) => (b.t || '').localeCompare(a.t || '') || (b.ts || 0) - (a.ts || 0));
  const urls = usePhotoUrls(all);
  const days = []; for (const p of all) { const g = days[days.length - 1]; if (g && g.t === p.t) g.list.push(p); else days.push({ t: p.t, list: [p] }); }
  const fd = (t) => { const d = new Date(t + 'T12:00:00'); return isNaN(d) ? t : fDateLong(d); };
  const vp = view && all.find((p) => p.id === view);
  return html`<${Modal} title="Дневник на ремонта" onClose=${onClose} wide>
    <div class="chips"><button class=${'chip' + (!room ? ' on' : '')} onClick=${() => setRoom('')}>Всички стаи</button>${doc.rooms.filter((r) => (r.photos || []).length).map((r) => html`<button class=${'chip' + (room === r.id ? ' on' : '')} onClick=${() => setRoom(r.id)}>${r.name}</button>`)}</div>
    ${!all.length ? html`<div class="mu">Още няма снимки.</div>` : null}
    ${days.map((g) => html`<div class="diary-d"><b>${fd(g.t)}</b><div class="diary-g">${g.list.map((p) => { const st = (doc.stages || []).find((s) => s.id === p.stage);
      return html`<button class="diary-p" onClick=${() => setView(p.id)}>${urls[p.id] ? html`<img src=${urls[p.id]} alt="" loading="lazy"/>` : html`<i></i>`}
        <span><b>${p.room.name}</b> · ${kindName(p.kind)}${st ? ' · ' + st.name : ''}${p.note ? html`<br/><small>${p.note}</small>` : null}</span></button>`; })}</div></div>`)}
    ${vp ? html`<${PhotoView} doc=${doc} ph=${vp} room=${vp.room} url=${urls[vp.id]} canEdit=${canEdit} mut=${mut} onClose=${() => setView(null)}/>` : null}
  <//>`;
}
function Compare({ a, b }) {
  const [x, setX] = useState(50);
  const ref = useRef(null);
  const mv = (e) => { if (e.buttons === 0 && e.pointerType === 'mouse') return; const r = ref.current.getBoundingClientRect(); setX(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))); };
  return html`<div class="compare" ref=${ref} style=${`--x:${x}%`} onPointerDown=${(e) => { ref.current.setPointerCapture(e.pointerId); mv(e); }} onPointerMove=${mv}>
    <img src=${a} alt="Преди"/><img class="after" src=${b} alt="След"/><i class="bar2"></i><em style="left:8px">Преди</em><em style="right:8px">След</em></div>`;
}

// ---------------- Експорт ----------------
function rowsOf(doc, hp) {
  return doc.items.map((it) => { const e = eff(it); const r = doc.rooms.find((x) => x.id === it.roomId);
    return { 'Стая': r ? roomLabel(doc, r) : 'Целия апартамент', 'Категория': catName(it.cat), 'Име': e.name, 'Магазин': e.store || '', ...(hp ? {} : { 'Цена': Number(e.price) || 0 }), 'Количество': effQty(it, doc), 'Мярка': it.unit, ...(hp ? {} : { 'Общо': Math.round(itemTotal(it, doc) * 100) / 100 }), 'Статус': statusOf(it.status).name, 'Доставка': itemEta(it) ? itemEta(it).toLocaleDateString('bg-BG') : 'доставено', 'Размер (см)': `${e.w}×${e.d}×${e.h}`, ...(hp ? {} : { 'Линк': e.url || '' }), 'Бележка': it.note || '' }; });
}
async function exportExcel(doc, hp) {
  if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const X = window.XLSX, wb = X.utils.book_new();
  X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rowsOf(doc, hp)), 'Позиции');
  if (!hp && (doc.contractors || []).length) {
    const rows = []; for (const c of doc.contractors) { const paid = (c.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0); rows.push({ 'Майстор': c.name, 'Работа': c.trade, 'Телефон': c.phone, 'Уговорено': Number(c.price) || 0, 'Платено': paid, 'Остава': (Number(c.price) || 0) - paid, 'От': c.start, 'До': c.end }); }
    X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), 'Майстори');
  }
  X.utils.book_append_sheet(wb, X.utils.json_to_sheet(doc.rooms.map((r) => ({ 'Стая': r.name, ...(multiFloor(doc) ? { 'Етаж': floorsOf(doc).find((f) => f.id === floorOf(doc, r)).name } : {}), 'Ширина (см)': r.w, 'Дължина (см)': r.d, 'Височина (см)': r.h, 'Под (м²)': Math.round(roomArea(r) * 100) / 100, 'Стени (м²)': Math.round(wallArea(r) * 10) / 10 }))), 'Стаи');
  X.writeFile(wb, (doc.name || 'ремонт').replace(/[\\/:*?"<>|]/g, '') + '.xlsx');
}
function exportPdf(doc, calc, hp) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rows = rowsOf(doc, hp);
  const cols = Object.keys(rows[0] || { 'Име': '' }).filter((k) => !['Линк', 'Бележка', 'Размер (см)'].includes(k));
  const body = `<div class="print-doc"><h1 style="margin:0 0 4px">${esc(doc.name)}</h1>
    <p style="margin:0 0 14px;color:#555">${multiFloor(doc) ? floorsOf(doc).length + ' етажа · ' : ''}${doc.rooms.length} стаи · ${num(calc.area, 1)} м²${hp ? '' : ` · Общо ${esc(money(calc.total, doc))}${doc.budget ? ` от бюджет ${esc(money(doc.budget, doc))}` : ''}`} · Готово до ${esc(fDateLong(calc.ready))}</p>
    <table><thead><tr>${cols.map((c) => `<th class="${['Цена', 'Общо', 'Количество'].includes(c) ? 'r' : ''}">${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td class="${['Цена', 'Общо', 'Количество'].includes(c) ? 'r' : ''}">${typeof r[c] === 'number' && (c === 'Цена' || c === 'Общо') ? esc(money(r[c], doc)) : esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    ${!hp && (doc.contractors || []).length ? `<h3>Майстори</h3><table><tr><th>Майстор</th><th>Работа</th><th class="r">Уговорено</th><th class="r">Платено</th></tr>${doc.contractors.map((c) => `<tr><td>${esc(c.name)}</td><td>${esc(c.trade)}</td><td class="r">${esc(money(Number(c.price) || 0, doc))}</td><td class="r">${esc(money((c.payments || []).reduce((a, p) => a + (Number(p.amount) || 0), 0), doc))}</td></tr>`).join('')}</table>` : ''}
    <p style="color:#888;font-size:11px;margin-top:18px">Изготвено на ${new Date().toLocaleDateString('bg-BG')}</p></div>`;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  f.contentDocument.open(); f.contentDocument.write(`<!doctype html><html lang="bg"><head><meta charset="utf-8"><title>${esc(doc.name)}</title><link rel="stylesheet" href="${new URL('css/app.css', location.href)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap"><style>body{background:#fff}</style></head><body>${body}</body></html>`); f.contentDocument.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 700);
}

// ---------------- Модални прозорци ----------------
export function AddItemModal({ doc, room, onClose, onAdd, onKitchen, onCalc, init }) {
  const [p, setP] = useState({ name: '', cat: 'furniture', price: 0, w: 100, d: 60, h: 80, url: '', store: '', unit: 'бр', days: 7, placed: true, roomId: room ? room.id : '', ...(init === 'work' ? { cat: 'work', unit: 'час', placed: false } : {}) });
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState(null);
  const [fail, setFail] = useState(false);
  const [shops, setShops] = useState(false);
  const S = (x) => setP((o) => ({ ...o, ...x }));
  const fromText = (t) => { const dm = parseDims(t), pr = parsePrice(t); S({ ...(pr ? { price: pr } : {}), ...(dm.w ? { w: dm.w } : {}), ...(dm.d ? { d: dm.d } : {}), ...(dm.h ? { h: dm.h } : {}) }); toast(pr || dm.w ? `Взех ${[pr ? 'цена ' + pr : '', dm.w ? `размер ${dm.w}×${dm.d || '?'} см` : ''].filter(Boolean).join(' и ')}.` : 'Не намерих цена или размери в текста.'); };
  const pick = (pr) => { setPreset(pr.name); S(pr.w ? { name: pr.name, cat: pr.cat, w: pr.w, d: pr.d, h: pr.h, watts: pr.watts || 0, hours: pr.hours || 0, placed: true, unit: 'бр' } : { name: pr.name, cat: pr.cat, unit: pr.unit || 'бр', placed: false }); };
  const grab = async () => {
    if (!p.url) return; setBusy(true);
    try { const r = await B.fetchProduct(p.url); S({ name: r.name ? r.name.slice(0, 80) : p.name, price: r.price || p.price, img: r.image || '', store: r.store || p.store, url: r.url || p.url, ...(r.w ? { w: r.w } : {}), ...(r.d ? { d: r.d } : {}), ...(r.h ? { h: r.h } : {}), priceHistory: r.price ? [{ t: todayStr(), p: r.price }] : [] }); toast(r.price ? `Взех цена${r.w ? ' и размери' : ''}.${r.w ? '' : ' Размерите въведи ръчно.'}` : 'Не намерих цената. Въведи я ръчно.'); setFail(!r.price); }
    catch (e) { setFail(true); if (!/блокира/.test(e.message)) toast(e.message, 4500); }
    setBusy(false);
  };
  const isPhys = p.cat === 'furniture' || p.cat === 'appliance' || p.cat === 'other';
  const go = () => {
    const x = { ...p, name: p.name.trim() || (p.cat === 'material' ? 'Материал' : 'Нова позиция') };
    if (!isPhys) { x.placed = false; if (p.cat === 'material' && p.unit === 'м²') { const f = finishOf({ cat: 'material', name: x.name }); x.qtyAuto = f ? f.surf : 'floor'; } }
    const rr = doc.rooms.find((r) => r.id === x.roomId);
    if (!rr) x.placed = false;
    if (x.placed) { x.x = Math.max(0, Math.round((rr.w - x.w) / 2)); x.y = Math.max(0, Math.round((rr.d - x.d) / 2)); }
    onAdd([x]);
  };
  return html`<${Modal} title="Добави разход" onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Отказ</button><button class="btn pri" onClick=${go}>Добави</button>`}>
    ${onKitchen ? html`<button class="link" style="justify-self:start" onClick=${onKitchen}>${I.chef()} Цяла кухня наведнъж (шкафове, плот, мивка, уреди)</button>` : null}
    ${onCalc ? html`<button class="link" style="justify-self:start" onClick=${onCalc}>${I.calc()} Изчисли колко материал трябва (плочки, ламинат, боя, лепило…)</button>` : null}
    <label class="fld"><span>Линк от магазин (по желание)</span><div class="copy"><input class="in" value=${p.url} autofocus=${init === 'link'} placeholder="Постави линк към продукта" onInput=${(e) => S({ url: e.target.value.trim() })} onPaste=${() => setTimeout(grab, 50)}/>
      <button class="btn" onClick=${grab} disabled=${busy || !p.url}>${busy ? 'Чета…' : 'Вземи'}</button></div></label>
    <button class="link" style="justify-self:start" onClick=${() => setShops(!shops)}>${I.search()} ${shops ? 'Скрий търсенето в магазините' : 'Не знаеш къде? Търси по размер в магазините'}</button>
    ${shops ? html`<${ShopSearch} key=${p.cat + (preset || "")} name=${p.name || preset || ''} cat=${p.cat} w=${p.w} d=${p.d} h=${p.h}/>` : null}
    ${fail ? html`<div class="box"><b style="font-size:13px">Магазинът не пуска автоматично четене. Има два лесни начина:</b>
      <label class="fld"><span>1. Отвори продукта, маркирай всичко (Ctrl+A), копирай и го постави тук</span><textarea class="in" style="min-height:54px" placeholder="Постави текста от страницата…" onInput=${(e) => { if (e.target.value.length > 20) fromText(e.target.value); }}></textarea></label>
      <span class="mu" style="font-size:12.5px">2. На компютър: сложи си отметката „+ Планер“ (в „Документи“ → „Отметка за браузъра“) и я натискай на страницата на продукта.</span></div>` : null}
    <div class="chips">${CATS.map((c) => html`<button class=${'chip' + (p.cat === c.id ? ' on' : '')} onClick=${() => { setPreset(null); S({ cat: c.id, unit: c.id === 'material' ? 'м²' : c.id === 'work' ? 'час' : c.id === 'fees' ? 'услуга' : c.id === 'transport' ? 'курс' : 'бр', placed: c.id === 'furniture' || c.id === 'appliance', ...(c.id === 'fees' || c.id === 'transport' ? { roomId: '' } : {}) }); }}>${c.name}</button>`)}</div>
    <label class="fld"><span>За</span><select class="in" value=${p.roomId} onChange=${(e) => S({ roomId: e.target.value })}><option value="">Целия апартамент</option>${doc.rooms.map((r) => html`<option value=${r.id}>${roomLabel(doc, r)}</option>`)}</select></label>
    ${PRESETS.some((x) => x.cat === p.cat) || p.cat === 'other' ? html`<div class="presets">${PRESETS.filter((x) => x.cat === p.cat || (p.cat === 'other' && x.w)).map((x) => html`<button class=${'preset' + (preset === x.name ? ' on' : '')} onClick=${() => pick(x)}>${x.name}<small>${x.w ? `${x.w}×${x.d} см` : x.unit}</small></button>`)}</div>` : null}
    <label class="fld"><span>Име</span><input class="in" value=${p.name} onInput=${(e) => S({ name: e.target.value })} placeholder=${p.cat === 'material' ? 'напр. Ламинат дъб' : 'напр. Диван „Велур“'}/></label>
    <div class="grid3">
      <label class="fld"><span>Цена за ${p.unit}</span><${NumIn} value=${p.price} min=${0} suf=${doc.currency} onChange=${(v) => S({ price: v })}/></label>
      <label class="fld"><span>Мярка</span><select class="in" value=${p.unit} onChange=${(e) => S({ unit: e.target.value })}>${UNITS.map((u) => html`<option value=${u}>${u}</option>`)}</select></label>
      <label class="fld"><span>Доставка</span><${NumIn} value=${p.days} min=${0} suf="дни" onChange=${(v) => S({ days: v })}/></label>
    </div>
    ${isPhys ? html`<div class="grid3">
      <label class="fld"><span>Ширина</span><${NumIn} value=${p.w} min=${1} suf="см" onChange=${(v) => S({ w: v })}/></label>
      <label class="fld"><span>Дълбочина</span><${NumIn} value=${p.d} min=${1} suf="см" onChange=${(v) => S({ d: v })}/></label>
      <label class="fld"><span>Височина</span><${NumIn} value=${p.h} min=${1} suf="см" onChange=${(v) => S({ h: v })}/></label></div>` : null}
    ${p.cat === 'material' && p.unit === 'м²' ? html`<span class="mu" style="font-size:12.5px">Количеството ще се сметне от площта на пода +10%. Може да го смениш после.</span>` : null}
  <//>`;
}

export function ShareModal({ pid, doc, onClose }) {
  const [links, setLinks] = useState(null), [members, setMembers] = useState([]);
  const [role, setRole] = useState('viewer'), [hide, setHide] = useState(false);
  const [vlinks, setVlinks] = useState(null), [vhide, setVhide] = useState(false), [verr, setVerr] = useState('');
  const load = () => { B.listLinks(pid).then(setLinks).catch((e) => toast(e.message)); B.listMembers(pid).then(setMembers).catch(() => {});
    B.listViewLinks(pid).then((l) => { setVlinks(l); setVerr(''); }).catch((e) => { setVlinks([]); setVerr(e.message); }); };
  useEffect(() => { if (B.cloud) load(); }, []);
  if (!B.cloud) return html`<${Modal} title="Сподели проекта" onClose=${onClose}><div class="local-note">Споделянето работи, след като свържем облака (Supabase). Дотогава проектът е само в този браузър.</div><//>`;
  const url = (t) => `${location.origin}${location.pathname}#/join/${t}`;
  const vurl = (t) => `${location.origin}${location.pathname}#/v/${t}`;
  const makeView = async () => { try { const t = await B.createViewLink(pid, vhide); await copy(vurl(t)); load(); } catch (e) { setVerr(e.message); } };
  const make = async () => { try { const t = await B.createLink(pid, role, role === 'editor' ? false : hide); await copy(url(t)); load(); } catch (e) { toast(e.message); } };
  const copy = async (u) => {
    try { if (navigator.share && matchMedia('(max-width: 860px)').matches) { await navigator.share({ title: doc.name, text: `Виж проекта „${doc.name}“`, url: u }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(u); toast('Линкът е копиран. Прати го на когото искаш.'); } catch { prompt('Копирай линка:', u); }
  };
  const RO = [['viewer', 'Само преглед'], ['commenter', 'Преглед и коментари'], ['editor', 'Може да редактира']];
  return html`<${Modal} title="Сподели проекта" onClose=${onClose}>
    <div class="box">
      <b>Само за разглеждане, без акаунт</b>
      <span class="mu" style="font-size:13px">Който отвори линка, вижда проекта веднага, без име и парола. Не може да промени нищо. Не вижда снимките, касовите бележки и телефоните на майсторите.</span>
      <div class="row"><button class=${'sw' + (vhide ? ' on' : '')} onClick=${() => setVhide(!vhide)} aria-label="Скрий цените"></button><span>Скрий цените и бюджета</span></div>
      <button class="btn pri" onClick=${makeView}>${I.link()} Направи линк и го копирай</button>
      ${verr ? html`<span class="mu" style="font-size:12.5px;color:var(--bad)">${verr}</span>` : null}
      ${vlinks && vlinks.length ? vlinks.map((l) => html`<div class="member"><span class="member-n">Разглеждане${l.hide_prices ? ', без цени' : ''}<br/><small class="mu">от ${new Date(l.created_at).toLocaleDateString('bg-BG')} · отворен ${l.views || 0} ${l.views === 1 ? 'път' : 'пъти'}</small></span>
        <button class="btn sm" onClick=${() => copy(vurl(l.token))}>${I.copy()} Копирай</button><button class="btn sm danger" onClick=${async () => { await B.revokeViewLink(l.token); load(); toast('Линкът спря да работи.'); }}>Спри</button></div>`) : null}
    </div>
    <b style="margin-top:4px">Покани с акаунт</b>
    <span class="mu">За майстор или съдружник, който ще коментира или редактира. Той си прави акаунт и вижда само този проект.</span>
    <div class="box">
      <label class="fld"><span>Какво може да прави</span><div class="chips">${RO.map(([k, n]) => html`<button class=${'chip' + (role === k ? ' on' : '')} onClick=${() => setRole(k)}>${n}</button>`)}</div></label>
      ${role !== 'editor' ? html`<div class="row"><button class=${'sw' + (hide ? ' on' : '')} onClick=${() => setHide(!hide)} aria-label="Скрий цените"></button><span>Скрий цените и бюджета</span></div>` : html`<span class="mu" style="font-size:12.5px">Който редактира, вижда и цените.</span>`}
      <button class="btn pri" onClick=${make}>${I.link()} Направи линк и го копирай</button>
    </div>
    ${links && links.length ? html`<div><b>Активни линкове</b>${links.map((l) => html`<div class="member"><span class="member-n">${RO.find((r) => r[0] === l.role)[1]}${l.hide_prices ? ', без цени' : ''}<br/><small class="mu">от ${new Date(l.created_at).toLocaleDateString('bg-BG')}</small></span>
      <button class="btn sm" onClick=${() => copy(url(l.token))}>${I.copy()} Копирай</button><button class="btn sm danger" onClick=${async () => { await B.revokeLink(l.token); load(); toast('Линкът спря да работи. Хората, които вече са влезли, остават.'); }}>Спри</button></div>`)}</div>` : null}
    <div><b>Хора с достъп</b>
      ${!members.length ? html`<div class="mu" style="font-size:13px;padding:6px 0">Още никой. Когато някой отвори линка, ще се появи тук.</div>` : null}
      ${members.map((mb) => html`<div class="member"><span class="member-n">${mb.name || mb.email}<br/><small class="mu">${mb.name ? mb.email : ''}</small></span>
        <select class="in sm" value=${mb.role + (mb.hide_prices ? ':h' : '')} onChange=${async (e) => { const [r, h] = e.target.value.split(':'); try { await B.updateMember(pid, mb.user_id, { role: r, hide_prices: !!h }); load(); } catch (x) { toast(x.message); } }}>
          <option value="viewer">Преглед</option><option value="viewer:h">Преглед, без цени</option><option value="commenter">Коментари</option><option value="commenter:h">Коментари, без цени</option><option value="editor">Редакция</option></select>
        <button class="btn sm ghost icon danger" onClick=${async () => { if (confirm('Да махна ли достъпа на ' + (mb.name || mb.email) + '?')) { await B.removeMember(pid, mb.user_id); load(); } }} aria-label="Махни">${I.x()}</button></div>`)}
    </div>
  <//>`;
}

// Етажите на проекта: имена, нов етаж, махане на празен етаж
function FloorsBox({ doc, mut, onFloor }) {
  const fs = floorsOf(doc), multi = fs.length > 1;
  const n = (id) => doc.rooms.filter((r) => floorOf(doc, r) === id).length;
  const add = () => { let f; mut((d) => { f = addFloor(d); }); toast(`Добавих „${f.name}“. Избери го над плана и добави стаите му.`, 4500); };
  const del = (f) => mut((d) => { d.floors = d.floors.filter((x) => x.id !== f.id); if (d.floors.length < 2) { const k = d.floors[0].id; d.rooms.forEach((r) => { r.floor = k; }); } });
  return html`<div class="hr"></div>
    <div class="fld"><span>Етажи</span>
      ${multi ? html`<div class="fl-list">${fs.map((f) => { const c = n(f.id); return html`<div class="fl-row">
        <${TextIn} value=${f.name} onChange=${(v) => mut((d) => { const x = d.floors.find((q) => q.id === f.id); if (x) x.name = v.trim() || x.name; })}/>
        <small>${c} ${c === 1 ? 'стая' : 'стаи'}</small>
        <button class="btn ghost sm icon" disabled=${c > 0} title=${c ? 'Първо премести или изтрий стаите на този етаж' : 'Махни етажа'} aria-label="Махни етажа" onClick=${() => del(f)}>${I.trash()}</button>
      </div>`; })}</div>` : html`<span class="mu" style="font-size:12.5px">Проектът е на един етаж. За мезонет или къща добави етаж: бюджетът, етапите и майсторите остават общи.</span>`}
      <button class="btn sm" style="justify-self:start" onClick=${add}>${I.layers()} Добави етаж</button>
      ${multi ? html`<span class="mu" style="font-size:12.5px">Стая се мести на друг етаж от нейните настройки („Етаж“ под размерите).</span>` : null}
    </div>`;
}

export function SettingsModal({ doc, mut, isOwner, onDelete, onClose, onFloor }) {
  return html`<${Modal} title="Проект" onClose=${onClose} footer=${html`<button class="btn pri" onClick=${onClose}>Готово</button>`}>
    <label class="fld"><span>Име</span><${TextIn} value=${doc.name} onChange=${(v) => mut((d) => { d.name = v; })}/></label>
    ${!doc.pricesHidden ? html`<div class="grid2"><label class="fld"><span>Бюджет</span><${NumIn} value=${doc.budget} min=${0} suf=${doc.currency} onChange=${(v) => mut((d) => { d.budget = v; })}/></label>
      <label class="fld"><span>Валута</span><select class="in" value=${doc.currency} onChange=${(e) => mut((d) => { d.currency = e.target.value; })}><option value="€">€</option><option value="лв">лв</option><option value="$">$</option></select></label></div>` : null}
    <${FloorsBox} doc=${doc} mut=${mut} onFloor=${onFloor}/>
    ${isOwner ? html`<div class="hr"></div><button class="btn sm danger" style="justify-self:start" onClick=${() => { if (confirm(`Да изтрия ли завинаги „${doc.name}“? Това не може да се върне.`)) onDelete(); }}>${I.trash()} Изтрий проекта</button>` : null}
  <//>`;
}
