// Отпечатване (или запис като PDF): списък за пазаруване и разгънат бюджет.
<<<<<<< HEAD
import { eff, effQty, itemTotal, money, num, statusOf } from './model.js?v=2611290020';
import { roomPoly, roomWalls, wallOf, wallName, roomArea, wallArea, perimeter, itemCorners, roomFinishes, glazingArea, isTerraceWall, scheduleStages, stageOf, catName, PTS, ptType } from './model.js?v=2611290020';
import { budgetRows, groupRows } from './budget.js?v=2611290020';
=======
import { eff, effQty, itemTotal, money, num, statusOf } from './model.js?v=2611290020';
import { roomPoly, roomWalls, wallOf, wallName, roomArea, wallArea, perimeter, itemCorners, roomFinishes, glazingArea, isTerraceWall, scheduleStages, stageOf, catName, PTS, ptType } from './model.js?v=2611290020';
import { budgetRows, groupRows } from './budget.js?v=2611290020';
>>>>>>> svetlina-3d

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

// ---------- За майстора: по една страница на стая, с чертеж и размери ----------

function planSvg(doc, r) {
  const P = roomPoly(r), T = 14, M = 90;
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x0 = Math.min(...xs) - M, y0 = Math.min(...ys) - M, W = Math.max(...xs) - x0 + M, H = Math.max(...ys) - y0 + M;
  const fs = Math.max(11, Math.max(W, H) / 48);
  const pt = (w, t, s) => [w.o[0] + w.a[0] * t + w.n[0] * s, w.o[1] + w.a[1] * t + w.n[1] * s];
  const poly = (arr) => arr.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
  let g = `<polygon points="${poly(P)}" fill="#fff" stroke="#222" stroke-width="${T * 2}" stroke-linejoin="miter"/>`;
  g += `<polygon points="${poly(P)}" fill="#fff" stroke="none"/>`;
  for (const w of roomWalls(r)) {
    const m = pt(w, w.len / 2, -T - fs * 1.4), ang = (Math.atan2(w.a[1], w.a[0]) * 180) / Math.PI, up = ang > 90 || ang < -90 ? ang + 180 : ang;
    g += `<text x="${m[0].toFixed(1)}" y="${m[1].toFixed(1)}" font-size="${fs}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${up.toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)})" fill="#333" font-weight="700">${num(w.len / 100, 2)} м</text>`;
    if (isTerraceWall(r, w.key)) g += `<polygon points="${poly([pt(w, 0, -2), pt(w, w.len, -2), pt(w, w.len, -T + 2), pt(w, 0, -T + 2)])}" fill="${r.terrace.glazed ? '#cfe3f1' : '#fff'}" stroke="#777" stroke-dasharray="6 4"/>`;
  }
  for (const [kind, list] of [['door', r.doors || []], ['win', r.windows || []]]) for (const o of list) {
    const w = wallOf(r, o.wall); if (!w) continue;
    g += `<polygon points="${poly([pt(w, o.off, 1), pt(w, o.off + o.width, 1), pt(w, o.off + o.width, -T - 1), pt(w, o.off, -T - 1)])}" fill="${kind === 'win' ? '#cfe3f1' : '#fff'}" stroke="${kind === 'win' ? '#5E8FB0' : '#fff'}"/>`;
    if (kind === 'door' && !o.open) { const h = o.hinge !== 'r' ? o.off : o.off + o.width, e = o.hinge !== 'r' ? o.off + o.width : o.off, sg = o.out ? -1 : 1, A = pt(w, h, o.out ? -T : 0), B = pt(w, e, o.out ? -T : 0), C = [A[0] + w.n[0] * o.width * sg, A[1] + w.n[1] * o.width * sg];
      g += `<path d="M${A[0]},${A[1]} L${C[0]},${C[1]} A${o.width},${o.width} 0 0 ${(o.hinge !== 'r') !== !!o.out ? 1 : 0} ${B[0]},${B[1]}" fill="none" stroke="#888" stroke-dasharray="5 4"/>`; }
    const lab = pt(w, o.off + o.width / 2, fs * 1.3);
    g += `<text x="${lab[0].toFixed(1)}" y="${lab[1].toFixed(1)}" font-size="${fs * 0.8}" text-anchor="middle" dominant-baseline="middle" fill="#555">${kind === 'win' ? 'прозорец' : o.open ? 'проход' : 'врата'} ${Math.round(o.width)}</text>`;
  }
  for (const it of doc.items.filter((i) => i.roomId === r.id && i.placed && i.cat !== 'material' && i.cat !== 'work')) {
    const C = itemCorners(it), cx = C.reduce((s, p) => s + p[0], 0) / 4, cy = C.reduce((s, p) => s + p[1], 0) / 4, e = eff(it);
    g += `<polygon points="${poly(C)}" fill="#f3f5f2" stroke="#2C6A4D" stroke-width="2"/>`;
    g += `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" font-size="${fs * 0.8}" text-anchor="middle" dominant-baseline="middle" fill="#1d2620">${esc((e.name || '').slice(0, 22))}</text>`;
  }
  for (const q of r.points || []) { const t = ptType(q.type), rr = fs * 0.95;
    g += `<g transform="translate(${q.x},${q.y})"><circle r="${rr}" fill="${t.g === 'el' ? '#FFF4D6' : '#DDEEFB'}" stroke="${t.g === 'el' ? '#B07A10' : '#2F6FA3'}" stroke-width="2"/><text font-size="${fs * (t.sym.length > 1 ? 0.6 : 0.85)}" text-anchor="middle" dominant-baseline="central" font-weight="800">${t.sym}</text></g>`; }
  return `<svg viewBox="${x0} ${y0} ${W} ${H}" style="width:100%;max-height:118mm;display:block;margin:6px 0 10px">${g}</svg>`;
}

export function printForCrew(doc, rooms, { prices = false } = {}) {
  const M = (v) => esc(money(v, doc));
  const sched = scheduleStages(doc);
  const pages = rooms.map((r) => {
    const fin = roomFinishes(doc, r), H = Number(r.h) || 260;
    const its = doc.items.filter((i) => i.roomId === r.id);
    const ops = [...(r.doors || []).map((d) => ({ ...d, k: d.open ? 'Проход' : 'Врата' })), ...(r.windows || []).map((d) => ({ ...d, k: 'Прозорец' }))]
      .map((o) => { const w = wallOf(r, o.wall); return `<tr><td>${o.k}</td><td>${esc(wallName(w.key))}</td><td class="r">${Math.round(o.width)} см</td><td class="r">${Math.round(o.off)} см</td><td>${o.k === 'Врата' ? `панти ${o.hinge === 'r' ? 'отдясно' : 'отляво'}, отваря ${o.out ? 'навън' : 'навътре'}` : ''}</td></tr>`; }).join('');
    const rows = its.map((it) => { const e = eff(it), q = effQty(it, doc), st = stageOf(doc, it), x = st && sched.find((y) => y.s === st);
      return `<tr><td>${esc(e.name)}${it.note ? ` <small>${esc(it.note)}</small>` : ''}</td><td>${esc(catName(it.cat))}</td><td class="r">${esc(num(q, 1))} ${esc(it.unit)}</td><td>${it.placed && e.w && it.cat !== 'material' ? `${Math.round(e.w)}×${Math.round(e.d)}×${Math.round(e.h)}` : ''}</td>${sched.length ? `<td>${x ? esc(st.name) : ''}</td>` : ''}${prices ? `<td class="r">${M(itemTotal(it, doc))}</td>` : ''}</tr>`; }).join('');
    return `<section style="break-after:page;page-break-after:always">
      <h1 style="margin:0 0 2px">${esc(r.name)}</h1>
      <p style="margin:0 0 4px;color:#444">${esc(doc.name)} · ${num(r.w / 100, 2)} × ${num(r.d / 100, 2)} м, височина ${num(H / 100, 2)} м · под ${num(roomArea(r), 2)} м² · стени ${num(wallArea(r), 1)} м² · периметър ${num(perimeter(r), 1)} м${r.terrace ? ` · ${r.terrace.glazed ? `остъклена тераса (${num(glazingArea(r), 1)} м² стъкло)` : 'отворена тераса'}` : ''}</p>
      ${fin.floor || fin.walls ? `<p style="margin:0;color:#444">${fin.floor ? `Под: <b>${esc(fin.floor.name)}</b>. ` : ''}${fin.walls ? `Стени: <b>${esc(fin.walls.name)}</b>.` : ''}</p>` : ''}
      ${planSvg(doc, r)}
      ${ops ? `<h3 style="margin:6px 0 0">Врати и прозорци</h3><table><thead><tr><th>Вид</th><th>Стена</th><th class="r">Ширина</th><th class="r">От началото на стената</th><th></th></tr></thead><tbody>${ops}</tbody></table>` : ''}
      ${(r.points || []).length ? `<h3 style="margin:6px 0 0">Ел. и ВиК точки</h3><table><thead><tr><th>Знак</th><th>Точка</th><th class="r">Брой</th><th class="r">Височина от пода</th></tr></thead><tbody>${PTS.filter((t) => r.points.some((q) => q.type === t.id)).map((t) => { const qs = r.points.filter((q) => q.type === t.id), hs = [...new Set(qs.map((q) => Number(q.h) || 0))];
        return `<tr><td><b>${t.sym}</b></td><td>${t.name}</td><td class="r">${qs.length}</td><td class="r">${t.wall ? hs.map((h) => h + ' см').join(', ') : 'на тавана'}</td></tr>`; }).join('')}</tbody></table>` : ''}
      ${rows ? `<h3 style="margin:10px 0 0">Материали, мебели и уреди</h3><table><thead><tr><th>Какво</th><th>Вид</th><th class="r">Количество</th><th>Размер, см</th>${sched.length ? '<th>Етап</th>' : ''}${prices ? '<th class="r">Сума</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>` : ''}
      ${r.note ? `<p><b>Бележка:</b> ${esc(r.note)}</p>` : ''}
      <p style="margin-top:14px;color:#333">Бележки на майстора: ______________________________________________________________</p>
    </section>`;
  }).join('');
  const st = sched.length ? `<section><h1 style="margin:0 0 6px">Етапи</h1><table><thead><tr><th>#</th><th>Етап</th><th>От</th><th>До</th><th>Майстор</th></tr></thead><tbody>${sched.map((x, k) => { const c = (doc.contractors || []).find((q) => q.id === x.s.crewId);
    return `<tr><td>${k + 1}</td><td>${esc(x.s.name)}${x.s.status === 'done' ? ' ✓' : ''}</td><td>${x.start.toLocaleDateString('bg-BG')}</td><td>${x.end.toLocaleDateString('bg-BG')}</td><td>${c ? esc(c.name) + (c.phone ? ' · ' + esc(c.phone) : '') : ''}</td></tr>`; }).join('')}</tbody></table></section>` : '';
  printHtml('За майстора · ' + (doc.name || ''), pages + st);
}
