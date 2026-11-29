// Оферти от майстори по линк: заявка (само текст, без достъп до проекта), публична форма и сравнение.
import { html, useState, useEffect } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import * as B from './backend.js?v=2611290020';
import { roomArea, wallArea, num, money, uid, addDays, pointCount } from './model.js?v=2611290020';
import { I, Modal, toast, TextIn, NumIn } from './ui.js?v=2611290020';
=======
import * as B from './backend.js?v=2611290020';
import { roomArea, wallArea, num, money, uid, addDays, pointCount } from './model.js?v=2611290020';
import { I, Modal, toast, TextIn, NumIn } from './ui.js?v=2611290020';
>>>>>>> svetlina-3d

const linkOf = (tok) => location.origin + location.pathname + '#/offer/' + tok;
const share = async (tok, title) => {
  const url = linkOf(tok);
  if (navigator.share) { try { await navigator.share({ title: 'Оферта: ' + title, text: 'Моля, изпрати оферта за: ' + title, url }); return; } catch (e) { /* отказ */ } }
  try { await navigator.clipboard.writeText(url); toast('Линкът е копиран. Прати го на майстора (Viber, SMS, имейл).', 4000); } catch { prompt('Копирай линка:', url); }
};

function NewRequest({ doc, pid, onClose, onDone }) {
  const [title, setTitle] = useState('');
  const [rooms, setRooms] = useState(doc.rooms.map((r) => r.id));
  const auto = doc.rooms.filter((r) => rooms.includes(r.id)).map((r) => {
    const el = pointCount(r, 'el'), vik = pointCount(r, 'vik');
    return `• ${r.name}: под ${num(roomArea(r), 1)} м², стени ${num(wallArea(r), 1)} м², височина ${num((Number(r.h) || 260) / 100, 2)} м${el ? `, ел. точки ${el}` : ''}${vik ? `, ВиК точки ${vik}` : ''}`;
  }).join('\n');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!title.trim()) { toast('Напиши каква работа търсиш.'); return; }
    setBusy(true);
    try { const tok = await B.createOfferRequest(pid, title.trim(), [body.trim(), auto].filter(Boolean).join('\n\n')); onDone(tok, title.trim()); }
    catch (e) { toast(e.message, 6000); setBusy(false); }
  };
  return html`<${Modal} title="Поискай оферта" onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Отказ</button><button class="btn pri" disabled=${busy} onClick=${go}>${busy ? 'Създавам…' : 'Създай линк'}</button>`}>
    <label class="fld"><span>Каква работа</span><input class="in" value=${title} placeholder="напр. Плочки в банята и кухнята" onInput=${(e) => setTitle(e.target.value)}/></label>
    <div class="fld"><span>Кои стаи</span><div class="chips">${doc.rooms.map((r) => { const on = rooms.includes(r.id); return html`<button class=${'chip' + (on ? ' on' : '')} onClick=${() => setRooms(on ? rooms.filter((x) => x !== r.id) : [...rooms, r.id])}>${r.name}</button>`; })}</div></div>
    <label class="fld"><span>Описание (по желание)</span><textarea class="in" rows="4" value=${body} placeholder="напр. сваляне на старите плочки, нови 60×60, фуга сива, материалите са мои" onInput=${(e) => setBody(e.target.value)}></textarea></label>
    ${auto ? html`<div class="box" style="gap:4px"><span class="mu" style="font-size:12px">Майсторът ще види и размерите:</span><pre class="offer-pre">${auto}</pre></div>` : null}
    <span class="mu" style="font-size:12.5px">Майсторът няма да вижда проекта, цените ти или другите оферти. Вижда само този текст и праща цена, срок и телефон. Линкът важи 60 дни и можеш да го спреш по всяко време.</span>
  <//>`;
}

export function Offers({ doc, mut, pid, canEdit, hp }) {
  const [list, setList] = useState(null), [err, setErr] = useState(''), [modal, setModal] = useState(false);
  const load = () => B.listOfferRequests(pid).then((l) => { setList(l); setErr(''); }).catch((e) => { setErr(e.message); setList([]); });
  useEffect(() => { if (canEdit && !hp) load(); }, [pid]);
  if (!canEdit || hp) return null;
  const accept = (r, o) => {
    mut((d) => { d.contractors = d.contractors || []; d.contractors.push({ id: uid(), name: o.name, trade: o.trade || r.title, phone: o.phone || '', price: Number(o.price) || 0, start: o.start_date || '', end: o.start_date && o.days ? addDays(o.start_date, o.days).toISOString().slice(0, 10) : '', payments: [], note: o.note || '', offer: r.title }); });
    toast(`${o.name} е добавен в майсторите с ${money(Number(o.price) || 0, doc)}.`, 4000);
  };
  return html`<div class="box">
    <div class="box-h">Оферти по линк<span class="row" style="gap:6px">${list && list.length ? html`<button class="btn sm" onClick=${load} title="Опресни">↻</button>` : null}<button class="btn sm pri" onClick=${() => setModal(true)}>${I.plus()} Поискай оферта</button></span></div>
    ${err ? html`<div class="err" style="font-size:12.5px">${err}</div>` : null}
    ${list && !list.length && !err ? html`<span class="mu" style="font-size:12.5px">Създай линк за работата (напр. „Плочки в банята“) и го прати на няколко майстори. Те пращат цена и срок без регистрация, а ти ги сравняваш тук.</span>` : null}
    ${(list || []).map((r) => { const min = r.offers.length ? Math.min(...r.offers.map((o) => Number(o.price) || 0)) : null;
      return html`<div class="offer-r">
        <div class="row"><b class="grow">${r.title}</b><button class="btn sm" onClick=${() => share(r.token, r.title)}>Прати линка</button>
          <button class="btn sm ghost" title="Спри линка" onClick=${async () => { if (!confirm('Да спра ли линка? Майсторите няма да могат да пращат повече оферти.')) return; await B.revokeOfferRequest(r.token); load(); }}>${I.trash()}</button></div>
        ${!r.offers.length ? html`<span class="mu" style="font-size:12.5px">Още няма оферти.</span>` : html`<div class="offer-l">${r.offers.slice().sort((a, b) => a.price - b.price).map((o) => html`<div class=${'offer' + (o.price === min && r.offers.length > 1 ? ' best' : '')}>
          <div class="row"><b class="grow">${o.name}${o.trade ? html` <span class="mu" style="font-weight:500">· ${o.trade}</span>` : null}</b><b class="num">${money(Number(o.price) || 0, doc)}</b></div>
          <span class="mu" style="font-size:12.5px">${[o.days ? `${o.days} дни` : '', o.start_date ? 'може от ' + new Date(o.start_date + 'T12:00:00').toLocaleDateString('bg-BG') : '', o.phone].filter(Boolean).join(' · ')}</span>
          ${o.note ? html`<span style="font-size:12.5px;white-space:pre-wrap">${o.note}</span>` : null}
          <div class="row" style="gap:6px">${o.phone ? html`<a class="btn sm" href=${'tel:' + o.phone.replace(/\s/g, '')}>Обади се</a>` : null}<button class="btn sm pri" onClick=${() => accept(r, o)}>Приеми</button>
            <button class="btn sm ghost" onClick=${async () => { await B.deleteOffer(o.id); load(); }}>${I.trash()}</button></div>
        </div>`)}</div>`}
      </div>`; })}
    ${modal ? html`<${NewRequest} doc=${doc} pid=${pid} onClose=${() => setModal(false)} onDone=${(tok, t) => { setModal(false); load(); share(tok, t); }}/>` : null}
  </div>`;
}

// Публичната страница, която майсторът отваря от линка (без акаунт).
export function OfferPage({ token }) {
  const [req, setReq] = useState(undefined), [err, setErr] = useState('');
  const [o, setO] = useState({ name: '', phone: '', trade: '', price: '', days: '', start_date: '', note: '' });
  const [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  useEffect(() => { B.getOfferRequest(token).then((r) => setReq(r || null)).catch((e) => { setErr(e.message); setReq(null); }); }, [token]);
  const S = (p) => setO((x) => ({ ...x, ...p }));
  const send = async (e) => {
    e.preventDefault();
    if (!o.name.trim() || o.price === '' || !(Number(o.price) >= 0)) { toast('Попълни име и цена.'); return; }
    setBusy(true);
    try { await B.submitOffer(token, { ...o, price: Number(o.price), days: o.days === '' ? null : Number(o.days) }); setSent(true); } catch (x) { toast(x.message, 5000); }
    setBusy(false);
  };
  return html`<div class="auth-form" style="min-height:100vh;align-items:flex-start;padding-top:40px"><div style="display:grid;gap:14px;width:100%;max-width:520px">
    ${req === undefined ? html`<div class="mu">Зареждане…</div>`
      : !req ? html`<h2 style="margin:0">Линкът не е валиден</h2><div class="mu">${err || 'Заявката е спряна или е изтекла. Свържи се с човека, който ти я прати.'}</div>`
      : sent ? html`<h2 style="margin:0">Благодарим!</h2><div>Офертата ти за „${req.title}“ е изпратена. Ако е избрана, ще ти се обадят.</div>`
      : html`<span class="mu" style="font-size:13px">Заявка за оферта</span><h2 style="margin:0">${req.title}</h2>
        ${req.body ? html`<pre class="offer-pre">${req.body}</pre>` : null}
        <form onSubmit=${send} style="display:grid;gap:12px">
          <div class="grid2"><label class="fld"><span>Име или фирма *</span><input class="in" maxlength="80" required value=${o.name} onInput=${(e) => S({ name: e.target.value })}/></label>
            <label class="fld"><span>Телефон</span><input class="in" type="tel" maxlength="40" value=${o.phone} onInput=${(e) => S({ phone: e.target.value })}/></label>
            <label class="fld"><span>Цена за цялата работа, € *</span><input class="in" type="number" min="0" step="1" required value=${o.price} onInput=${(e) => S({ price: e.target.value })}/></label>
            <label class="fld"><span>Колко дни работа</span><input class="in" type="number" min="0" max="3650" value=${o.days} onInput=${(e) => S({ days: e.target.value })}/></label>
            <label class="fld"><span>Може да започне от</span><input class="in" type="date" value=${o.start_date} onInput=${(e) => S({ start_date: e.target.value })}/></label>
            <label class="fld"><span>Какво правиш</span><input class="in" maxlength="80" placeholder="плочки, ел., боя…" value=${o.trade} onInput=${(e) => S({ trade: e.target.value })}/></label></div>
          <label class="fld"><span>Бележка (какво включва цената, материали и т.н.)</span><textarea class="in" rows="4" maxlength="2000" value=${o.note} onInput=${(e) => S({ note: e.target.value })}></textarea></label>
          <button class="btn pri" disabled=${busy}>${busy ? 'Изпращам…' : 'Изпрати офертата'}</button>
          <span class="mu" style="font-size:12px">Офертата вижда само човекът, който ти прати линка.</span>
        </form>`}
  </div></div>`;
}
