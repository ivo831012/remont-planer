// Разбивка на бюджета: по категории или по стаи; клик на група показва отделните позиции.
import { html, useState } from '../vendor/preact-htm.js';
import { CATS, catOf, catName, catColor, eff, effQty, itemTotal, money, num, roomLabel, multiFloor, floorsOf, floorOf } from './model.js?v=2612011548';
import { Modal, I } from './ui.js?v=2612011548';
import { printBudget } from './printout.js?v=2612011548';

export function budgetRows(doc) {
  const roomName = (id) => roomLabel(doc, doc.rooms.find((r) => r.id === id)) || 'Целия апартамент';
  const rows = doc.items.map((it) => {
    const e = eff(it), q = effQty(it, doc);
    return { id: it.id, roomId: it.roomId || '', cat: catOf(it), name: e.name, room: roomName(it.roomId), sub: q !== 1 ? `${num(q, 1)} ${it.unit} × ${money(Number(e.price) || 0, doc)}` : '', total: itemTotal(it, doc) };
  });
  for (const c of doc.contractors || []) {
    const paid = (c.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0), price = Number(c.price) || 0;
    if (!price && !paid) continue;
    rows.push({ crew: c.id, roomId: '#crew', cat: 'work', name: c.name + (c.trade ? ' · ' + c.trade : ''), room: 'Майстори', sub: `платено ${money(paid, doc)}${price > paid ? `, остават ${money(price - paid, doc)}` : ''}`, total: price });
  }
  return rows;
}

export function groupRows(doc, rows, by) {
  const groups = new Map();
  const fl = (id) => { const r = doc.rooms.find((x) => x.id === id); return r ? floorOf(doc, r) : id; }; // по етажи: стаята → нейния етаж
  if (by === 'floor' && !multiFloor(doc)) by = 'room';
  if (by === 'cat') for (const c of CATS) groups.set(c.id, { key: c.id, name: c.name, color: c.color, rows: [] });
  else if (by === 'floor') { for (const f of floorsOf(doc)) groups.set(f.id, { key: f.id, name: f.name, rows: [] }); groups.set('', { key: '', name: 'Целия имот (общи)', rows: [] }); groups.set('#crew', { key: '#crew', name: 'Майстори (труд)', rows: [] }); }
  else { for (const r of doc.rooms) groups.set(r.id, { key: r.id, name: roomLabel(doc, r), rows: [] }); groups.set('', { key: '', name: 'Целия апартамент', rows: [] }); groups.set('#crew', { key: '#crew', name: 'Майстори (труд)', rows: [] }); }
  for (const r of rows) {
    const k = by === 'cat' ? r.cat : by === 'floor' ? fl(r.roomId) : r.roomId;
    if (!groups.has(k)) groups.set(k, { key: k, name: by === 'cat' ? catName(k) : r.room, color: by === 'cat' ? catColor(k) : null, rows: [] });
    groups.get(k).rows.push(r);
  }
  const out = [...groups.values()].filter((g) => g.rows.length).map((g) => ({ ...g, total: g.rows.reduce((s, r) => s + r.total, 0), rows: g.rows.sort((a, b) => b.total - a.total) }));
  return out.sort((a, b) => b.total - a.total);
}

export function BudgetModal({ doc, onClose, onEditBudget, onOpenItem, onOpenCrew }) {
  return html`<${Modal} title="Разбивка на бюджета" onClose=${onClose} footer=${html`<button class="btn pri" onClick=${onClose}>Затвори</button>`}><${BudgetView} doc=${doc} onEditBudget=${onEditBudget} onOpenItem=${onOpenItem} onOpenCrew=${onOpenCrew}/><//>`;
}
export function BudgetView({ doc, onEditBudget, onOpenItem, onOpenCrew }) {
  const [by, setBy] = useState(() => { try { return localStorage.getItem('rp.budgetBy') || 'cat'; } catch { return 'cat'; } });
  const [open, setOpen] = useState(null);
  const setByS = (v) => { setBy(v); setOpen(null); try { localStorage.setItem('rp.budgetBy', v); } catch {} };
  const groups = groupRows(doc, budgetRows(doc), by);
  const total = groups.reduce((s, g) => s + g.total, 0);
  const M = (v) => money(v, doc);
  const left = (Number(doc.budget) || 0) - total;
  return html`<div class="bud">
    <div class="bud-top">
      <div><span class="mu">Общо</span><b class="num">${M(total)}</b></div>
      ${doc.budget ? html`<div><span class="mu">Бюджет</span><b class="num">${M(doc.budget)}</b></div>
        <div><span class="mu">${left < 0 ? 'Над бюджета' : 'Остават'}</span><b class="num" style=${left < 0 ? 'color:var(--bad)' : ''}>${M(Math.abs(left))}</b></div>` : null}
    </div>
    ${total > 0 ? html`<div class="bud-bar">${groups.map((g, k) => html`<i style=${`width:${(g.total / total) * 100}%;background:${g.color || `hsl(${(k * 57 + 150) % 360} 38% 52%)`}`} title=${g.name}></i>`)}</div>` : null}
    <div class="chips"><button class=${'chip' + (by === 'cat' ? ' on' : '')} onClick=${() => setByS('cat')}>По вид разход</button><button class=${'chip' + (by === 'room' ? ' on' : '')} onClick=${() => setByS('room')}>По стаи</button>${multiFloor(doc) ? html`<button class=${'chip' + (by === 'floor' ? ' on' : '')} onClick=${() => setByS('floor')}>По етажи</button>` : null}</div>
    ${!groups.length ? html`<div class="mu">Още няма разходи. Добави мебели, материали, труд или други разходи.</div>` : null}
    <div class="bud-list">
      ${groups.map((g, k) => { const on = open === g.key, pct = total ? Math.round((g.total / total) * 100) : 0; const col = g.color || `hsl(${(k * 57 + 150) % 360} 38% 52%)`;
        return html`<div class=${'bud-g' + (on ? ' on' : '')}>
          <button class="bud-h" onClick=${() => setOpen(on ? null : g.key)} aria-expanded=${on}>
            <span class="dot" style=${`background:${col}`}></span>
            <span class="bud-n">${g.name}<small class="mu">${g.rows.length} ${g.rows.length === 1 ? 'позиция' : 'позиции'} · ${pct}%</small></span>
            <b class="num">${M(g.total)}</b><span class=${'chev' + (on ? ' on' : '')}>${I.chev()}</span>
          </button>
          <div class="bud-pb"><i style=${`width:${pct}%;background:${col}`}></i></div>
          ${on ? html`<div class="bud-rows">${g.rows.map((r) => html`<button class="bud-r" onClick=${() => (r.crew ? onOpenCrew && onOpenCrew(r.crew) : onOpenItem && onOpenItem(r.id))}>
              <span class="bud-n">${r.name}<small class="mu">${[by !== 'room' ? r.room : catName(r.cat), r.sub].filter(Boolean).join(' · ')}</small></span>
              <span class="num">${M(r.total)}</span></button>`)}</div>` : null}
        </div>`; })}
    </div>
  ${onEditBudget ? html`<button class="btn sm" style="justify-self:start" onClick=${onEditBudget}>${I.edit()} Промени бюджета</button>` : null}
  </div>`;
}
