// Отпечатване (или запис като PDF): списък за пазаруване и разгънат бюджет.
import { eff, effQty, itemTotal, money, num, statusOf } from './model.js?v=2611282356';
import { budgetRows, groupRows } from './budget.js?v=2611282356';

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function printHtml(title, body) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  f.contentDocument.open();
  f.contentDocument.write(`<!doctype html><html lang="bg"><head><meta charset="utf-8"><title>${esc(title)}</title><link rel="stylesheet" href="${new URL('css/app.css', location.href)}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap"><style>body{background:#fff}
    .print-doc tr.grp td{background:#f1f3ef;font-weight:800;border-bottom:1.5px solid #bbb;padding-top:10px}
    .print-doc tr.sum td{font-weight:800;border-top:1.5px solid #888;border-bottom:0}
    .print-doc td.ck{width:18px;font-size:15px;color:#666}
    .print-doc small{color:#777}
    .print-doc tr{break-inside:avoid}</style></head><body><div class="print-doc">${body}<p style="color:#888;font-size:11px;margin-top:18px">Изготвено на ${new Date().toLocaleDateString('bg-BG')}</p></div></body></html>`);
  f.contentDocument.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 700);
}

// Списък за пазаруване: by = 'all' (по магазини) или 'room' (по помещения). Доставеното не влиза.
export function printShopping(doc, by = 'all', hp = false) {
  const M = (v) => esc(money(v, doc));
  const list = doc.items.filter((i) => i.status !== 'delivered');
  const roomName = (id) => (doc.rooms.find((r) => r.id === id) || {}).name || 'Целия апартамент';
  const groups = new Map();
  if (by === 'room') for (const r of doc.rooms) groups.set(r.id, { name: r.name, rows: [] });
  for (const it of list) {
    const k = by === 'room' ? (it.roomId && doc.rooms.some((r) => r.id === it.roomId) ? it.roomId : '') : (eff(it).store || 'Без магазин');
    if (!groups.has(k)) groups.set(k, { name: by === 'room' ? roomName(k) : k, rows: [] });
    groups.get(k).rows.push(it);
  }
  const gs = [...groups.values()].filter((g) => g.rows.length);
  const cols = hp ? 5 : 7;
  let total = 0;
  const rows = gs.map((g) => {
    const sub = g.rows.reduce((s, it) => s + itemTotal(it, doc), 0); total += sub;
    return `<tr class="grp"><td colspan="${hp ? cols : cols - 1}">${esc(g.name)} <small>· ${g.rows.length} ${g.rows.length === 1 ? 'позиция' : 'позиции'}</small></td>${hp ? '' : `<td class="r">${M(sub)}</td>`}</tr>` +
      g.rows.map((it) => { const e = eff(it), q = effQty(it, doc), ord = it.status === 'ordered';
        return `<tr><td class="ck">${ord ? '☑' : '☐'}</td><td>${esc(e.name)}${ord ? ' <small>(поръчано)</small>' : ''}${e.w && it.cat !== 'material' && it.cat !== 'work' ? ` <small>${num(e.w, 0)}×${num(e.d, 0)}×${num(e.h, 0)} см</small>` : ''}</td>
          <td>${esc(by === 'room' ? e.store || '' : roomName(it.roomId))}</td><td class="r">${esc(num(q, 1))} ${esc(it.unit)}</td>${hp ? '' : `<td class="r">${M(Number(e.price) || 0)}</td><td class="r">${M(itemTotal(it, doc))}</td>`}</tr>`; }).join('');
  }).join('');
  const body = `<h1 style="margin:0 0 4px">Списък за пазаруване</h1>
    <p style="margin:0 0 10px;color:#555">${esc(doc.name)} · ${by === 'room' ? 'по помещения' : 'общ, по магазини'} · ${list.length} позиции${hp ? '' : ` · общо ${M(total)}`}</p>
    ${gs.length ? `<table><thead><tr><th></th><th>Какво</th><th>${by === 'room' ? 'Магазин' : 'Помещение'}</th><th class="r">Количество</th>${hp ? '' : '<th class="r">Ед. цена</th><th class="r">Сума</th>'}</tr></thead>
    <tbody>${rows}${hp ? '' : `<tr class="sum"><td colspan="${cols - 1}">Общо</td><td class="r">${M(total)}</td></tr>`}</tbody></table>` : '<p>Всичко е купено и доставено.</p>'}`;
  printHtml('Пазаруване · ' + (doc.name || ''), body);
}

// Бюджет: всички категории (или стаи) с всеки продукт, количество, цена и сума.
export function printBudget(doc, by = 'cat') {
  const M = (v) => esc(money(v, doc));
  const groups = groupRows(doc, budgetRows(doc), by);
  const total = groups.reduce((s, g) => s + g.total, 0), left = (Number(doc.budget) || 0) - total;
  const byId = Object.fromEntries(doc.items.map((i) => [i.id, i]));
  const rows = groups.map((g) => `<tr class="grp"><td colspan="4">${esc(g.name)} <small>· ${g.rows.length} ${g.rows.length === 1 ? 'позиция' : 'позиции'} · ${total ? Math.round((g.total / total) * 100) : 0}%</small></td><td class="r">${M(g.total)}</td></tr>` +
    g.rows.map((r) => { const it = byId[r.id], e = it && eff(it), q = it ? effQty(it, doc) : null;
      return `<tr><td>${esc(r.name)}${it ? ` <small>${esc(statusOf(it.status).name.toLowerCase())}</small>` : ` <small>${esc(r.sub)}</small>`}</td><td>${esc(by === 'cat' ? r.room : (it ? (e.store || '') : ''))}</td>
        <td class="r">${it ? `${esc(num(q, 1))} ${esc(it.unit)}` : ''}</td><td class="r">${it ? M(Number(e.price) || 0) : ''}</td><td class="r">${M(r.total)}</td></tr>`; }).join('')).join('');
  const body = `<h1 style="margin:0 0 4px">Бюджет</h1>
    <p style="margin:0 0 10px;color:#555">${esc(doc.name)} · ${by === 'cat' ? 'по вид разход' : 'по помещения'} · общо ${M(total)}${doc.budget ? ` от бюджет ${M(doc.budget)} · ${left < 0 ? 'над бюджета с' : 'остават'} ${M(Math.abs(left))}` : ''}</p>
    <table><thead><tr><th>Позиция</th><th>${by === 'cat' ? 'Помещение' : 'Магазин'}</th><th class="r">Количество</th><th class="r">Ед. цена</th><th class="r">Сума</th></tr></thead>
    <tbody>${rows}<tr class="sum"><td colspan="4">Общо</td><td class="r">${M(total)}</td></tr>
    ${doc.budget ? `<tr><td colspan="4">Бюджет</td><td class="r">${M(doc.budget)}</td></tr><tr><td colspan="4">${left < 0 ? 'Над бюджета' : 'Остават'}</td><td class="r">${M(Math.abs(left))}</td></tr>` : ''}</tbody></table>`;
  printHtml('Бюджет · ' + (doc.name || ''), body);
}
