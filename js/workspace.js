// Работното поле на един проект: горна лента, показатели, списък, скица, десен панел.
import { html, useState, useEffect, useRef, useMemo, useCallback } from '../vendor/preact-htm.js';
import * as B from './backend.js?v=2612011548';
import { CATS, catOf, catColor, catName, statusOf, eff, effQty, itemTotal, computeAll, roomStats, roomArea, roomFinishes, floorsOf, floorOf, floorRooms, multiFloor, floorName, addFloor, roomLabel, longestWalls, money, num, fDate, fDateLong, daysFromNow, newItem, newRoom, uid, VFIELDS, todayStr, itemEta, setRot, rotFacing, footprint, roomWalls } from './model.js?v=2612011548';
import { I, toast, Modal, NumIn, TextIn, Donut } from './ui.js?v=2612011548';
import { ensurePoly, normalize as normShape } from './shapeedit.js?v=2612011548';
import { CalcModal } from './matcalc.js?v=2612011548';
import { AddRoomModal } from './addroom.js?v=2612011548';
import { fitRooms } from './fitrooms.js?v=2612011548';
import { layoutRooms } from './overview.js?v=2612011548';
import { Plan2D } from './plan2d.js?v=2612011548';
import { ImportModal } from './importplan.js?v=2612011548';
import { KitchenModal } from './kitchen.js?v=2612011548';
import { Overview } from './overview.js?v=2612011548';
import { BudgetModal } from './budget.js?v=2612011548';
import { SidePanel, AddItemModal, ShareModal, SettingsModal, addPhotos } from './panels.js?v=2612011548';
import { CostsPane, RenoPage, DocsPage, AddMenu } from './sections.js?v=2612011548';
import { ReceiptModal } from './receipt.js?v=2612011548';
import { PriceBell, watched, checkPrices, applyPrices, applyServerAlerts, summary, CHECK_EVERY_H } from './pricewatch.js?v=2612011548';
import { SignalsModal } from './signals.js?v=2612011548';
import { go, toggleTheme, roleName, PALETTES, getPalette, setPalette } from './app.js?v=2612011548';

export function Workspace({ pid, user, pub }) { // pub: код от линк само за разглеждане (без акаунт)
  const [doc, setDoc0] = useState(null);
  const docRef = useRef(null); // винаги последната версия (няколко промени една след друга, напр. качване на снимки)
  const setDoc = (d) => { docRef.current = d; setDoc0(d); };
  const [meta, setMeta] = useState({ role: 'owner', hide: false });
  const [err, setErr] = useState('');
  const [roomId, setRoomId] = useState(null);
  const [floorId, setFloorId] = useState(null); // текущ етаж; '*' = всички етажи един над друг (само 3D)
  const [selId, setSelId] = useState(null);
  const [sec, setSec0] = useState(() => { try { return sessionStorage.getItem('rp.sec.' + pid) || 'plan'; } catch (e) { return 'plan'; } }); // раздел: plan, costs, reno, docs
  const setSec = (v) => { setSec0(v); setSheet(false); setAddOpen(false); try { sessionStorage.setItem('rp.sec.' + pid, v); } catch (e) { /* */ } };
  const [ctab, setCtab] = useState('budget');
  const [addOpen, setAddOpen] = useState(false);
  const [addInit, setAddInit] = useState(null);
  const setView = () => {};
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState('details');
  const [mode, setMode] = useState('2d');
  const [all3d, setAll3d] = useState(false); // „Всички стаи“ в 3D (макет)
  const [shapeEdit, setShapeEdit] = useState(false);
  useEffect(() => { setShapeEdit(false); }, [roomId]);
  const [scope, setScope] = useState('room');
  const [modal, setModal] = useState(null);
  const [sync, setSync] = useState('ok');
  const [comments, setComments] = useState([]);
  const [menu, setMenu] = useState(false);
  const saveT = useRef(null), pending = useRef(null), hist = useRef([]), future = useRef([]);
  const narrow = useNarrow();

  // ---- Зареждане ----
  useEffect(() => {
    let off = () => {};
    (async () => {
      try {
        let role = 'owner', hide = false;
        if (pub) {
          const r = await B.getPublicView(pub); if (!r || !r.doc) throw new Error('Линкът не е валиден или е спрян.');
          const doc = { ...r.doc, name: r.doc.name || r.name, rooms: r.doc.rooms || [], items: r.doc.items || [] };
          doc.items.forEach((i) => { i.cat = catOf(i); });
          setMeta({ role: 'public', hide: !!r.hide }); setDoc(doc); setRoomId(doc.rooms[0] && doc.rooms[0].id); if (doc.rooms.length && floorRooms(doc, floorOf(doc, doc.rooms[0])).length > 1) setMode('all');
          document.title = doc.name + ' · Планер'; return;
        }
        if (B.cloud) {
          const list = await B.listProjects(); const m = list.find((p) => p.id === pid);
          if (!m) throw new Error('Нямаш достъп до този проект или той е изтрит.');
          role = m.role; hide = m.hide_prices;
        }
        let { doc } = await B.loadProject(pid, hide);
        const un = (role === 'owner' || role === 'editor') && B.takeUnsaved(pid);
        if (un) { doc = un; pending.current = un; saveT.current = setTimeout(() => flush(), 1500); toast('Върнах промените, които не се бяха записали. Записвам ги сега.', 4500); }
        setMeta({ role, hide }); (doc.items || []).forEach((i) => { i.cat = catOf(i); }); setDoc(doc); setRoomId(doc.rooms[0] && doc.rooms[0].id); if (doc.rooms.length && floorRooms(doc, floorOf(doc, doc.rooms[0])).length > 1) setMode('all');
        B.listComments(pid).then(setComments).catch(() => {});
        off = B.subscribeProject(pid, async (row, what) => {
          if (what === 'comments') { B.listComments(pid).then(setComments).catch(() => {}); return; }
          if (row && row.data && !pending.current && row.updated_by !== (user && user.id)) { setDoc(row.data); toast('Някой друг току-що промени проекта.'); }
        });
      } catch (e) { setErr(e.message); }
    })();
    return () => { off(); flush(); };
  }, [pid]);
  // при връщане в раздела (напр. след „+ Планер“ в друг раздел) взимам последната версия, ако тук няма незаписано
  useEffect(() => {
    const f = () => { if (pub || document.visibilityState === 'hidden' || pending.current || !docRef.current) return;
      B.loadProject(pid, meta.hide).then(({ doc: d }) => { if (!d || pending.current) return; if (JSON.stringify(d) !== JSON.stringify(docRef.current)) { (d.items || []).forEach((i) => { i.cat = catOf(i); }); setDoc(d); } }).catch(() => {}); };
    addEventListener('focus', f); document.addEventListener('visibilitychange', f);
    return () => { removeEventListener('focus', f); document.removeEventListener('visibilitychange', f); };
  }, [pid, meta.hide]);

  // етажът следва избраната стая (напр. позиция от списъка в стая на друг етаж)
  const rFloor = (() => { const r = doc && doc.rooms.find((x) => x.id === roomId); return r ? floorOf(doc, r) : null; })();
  useEffect(() => { if (rFloor) setFloorId(rFloor); }, [roomId, rFloor]);

  const canEdit = meta.role === 'owner' || meta.role === 'editor';
  const canComment = canEdit || meta.role === 'commenter';
  const hp = !!(doc && doc.pricesHidden);

  // ---- Запис ----
  const flush = () => {
    if (!pending.current) return;
    const d = pending.current; pending.current = null; clearTimeout(saveT.current);
    setSync('saving');
    B.saveProject(pid, d).then(() => setSync(pending.current ? 'saving' : 'ok')).catch((e) => { setSync('err'); toast('Не се записа: ' + e.message, 5000); pending.current = pending.current || d; });
  };
  useEffect(() => { const f = () => flush(); addEventListener('beforeunload', f); addEventListener('pagehide', f); return () => { removeEventListener('beforeunload', f); removeEventListener('pagehide', f); }; }, []);

  const commit = (next, skipHist) => {
    if (!skipHist) { hist.current.push(docRef.current || doc); if (hist.current.length > 60) hist.current.shift(); future.current = []; }
    setDoc(next);
    if (!canEdit) return;
    pending.current = next; setSync('saving');
    clearTimeout(saveT.current); saveT.current = setTimeout(flush, 700);
  };
  const mut = (fn) => { const d = structuredClone(docRef.current || doc); fn(d); commit(d); };
  const undo = () => { if (!hist.current.length) return; future.current.push(doc); commit(hist.current.pop(), true); };
  const redo = () => { if (!future.current.length) return; hist.current.push(doc); commit(future.current.pop(), true); };
  useEffect(() => {
    const k = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName)) return;
      const z = e.code === 'KeyZ' || e.key.toLowerCase() === 'z', y = e.code === 'KeyY' || e.key.toLowerCase() === 'y';
      if ((e.ctrlKey || e.metaKey) && z) { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.ctrlKey || e.metaKey) && y) { e.preventDefault(); redo(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selId && !selId.startsWith('o:') && selId !== 'room' && canEdit) { removeItem(selId); }
      if (e.key.toLowerCase() === 'r' && selId && canEdit && doc.items.some((i) => i.id === selId)) rotate(selId);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  // ---- Следене на цените: промените от облака + сама проверка веднъж на ден ----
  const [pwBusy, setPwBusy] = useState(false);
  const pwBusyRef = useRef(false);
  const runPriceCheck = async (silent) => {
    const d0 = docRef.current; if (!d0 || pwBusyRef.current) return;
    if (!B.cloud) { if (!silent) toast('Проверката на цените работи след свързване на облака.'); return; }
    const n = watched(d0).length;
    if (!n) { if (!silent) toast('Няма позиции с линк към магазин.'); return; }
    pwBusyRef.current = true; setPwBusy(true); if (!silent) toast(`Проверявам ${n} ${n === 1 ? 'цена' : 'цени'}…`, 10000);
    try {
      const { res, failed, total } = await checkPrices(d0, B.fetchProduct);
      const d = structuredClone(docRef.current); const ch = applyPrices(d, res, failed, total); commit(d, true); // без „Отмени“
      const ok = Object.keys(res).length;
      if (ch.length) toast(summary(ch, d) + ' Подробности в иконата с етикета горе.', 6500);
      else if (!silent) toast(ok ? `Проверих ${ok} от ${total} цени. Няма промени.` : 'Не успях да проверя цените. Магазините не позволяват автоматично четене или функцията fetch-product не е включена.', 5500);
    } finally { pwBusyRef.current = false; setPwBusy(false); }
  };
  useEffect(() => {
    if (!doc || pub || !B.cloud || meta.hide || !(meta.role === 'owner' || meta.role === 'editor')) return;
    const t = setTimeout(async () => {
      let at = null;
      try {
        const r = await B.takePriceAlerts(pid); at = r.at;
        if (r.rows.length && docRef.current) {
          const d = structuredClone(docRef.current); const ch = applyServerAlerts(d, r.rows);
          commit(d, true); await B.markPriceAlerts(r.rows.map((x) => x.id));
          if (ch.length) toast(summary(ch, d) + ' Подробности в иконата с етикета горе.', 6500);
        }
      } catch (e) { /* облачната проверка не е включена */ }
      const d = docRef.current; if (!d || d.pricesHidden) return;
      const last = Math.max(at ? Date.parse(at) : 0, d.priceCheck ? Date.parse(d.priceCheck.at) || 0 : 0);
      if (Date.now() - last > CHECK_EVERY_H * 3600e3) runPriceCheck(true);
    }, 2500);
    return () => clearTimeout(t);
  }, [!!doc]);

  // маркираната мебел/уред се помни, за да може отметката „+ Планер“ да предложи замяна
  useEffect(() => {
    if (!doc || !canEdit) return;
    const it = selId && doc.items.find((i) => i.id === selId);
    try {
      if (it && it.cat !== 'material' && it.cat !== 'work') localStorage.setItem('rp.selTarget', JSON.stringify({ pid, itemId: it.id, t: Date.now() }));
      else { const o = JSON.parse(localStorage.getItem('rp.selTarget') || 'null'); if (o && o.pid === pid) localStorage.removeItem('rp.selTarget'); }
    } catch (e) { /* */ }
  }, [selId]);
  if (err) return html`<div class="auth-form" style="min-height:100vh"><div style="display:grid;gap:12px;max-width:380px"><div class="err">${err}</div><button class="btn" onClick=${() => go('#/')}>Към моите проекти</button></div></div>`;
  if (!doc) return html`<div class="boot">Зареждане на проекта…</div>`;

  const floors = floorsOf(doc), multi = floors.length > 1;
  const allF = multi && floorId === '*';
  const floor = floors.find((f) => f.id === floorId) || (floorId === '*' && multi ? null : floors[0]) || floors[0];
  const fRooms = !multi ? doc.rooms : allF ? doc.rooms : floorRooms(doc, floor.id);
  const fdoc = multi && !allF ? { ...doc, rooms: fRooms } : doc; // планът, 3D и наместването виждат само стаите на етажа
  const room = fRooms.find((r) => r.id === roomId) || fRooms[0] || (multi ? null : doc.rooms[0]);
  const goFloor = (id) => { setFloorId(id); if (id === '*') { setMode('all'); setAll3d(true); setSelId(null); return; }
    const rs = floorRooms(doc, id); setRoomId(rs[0] ? rs[0].id : null); setSelId(null); setShapeEdit(false); if (rs.length > 1) { if (mode !== 'all') setAll3d(mode === '3d'); setMode('all'); } else if (mode === 'all') setMode(all3d ? '3d' : '2d'); };
  const newFloor = () => { let f; mut((d) => { f = addFloor(d); }); setFloorId(f.id); setRoomId(null); setSelId(null); setMode('2d'); setModal('addroom'); toast(`Добавих „${f.name}“. Сега добави стаите му.`, 4000); };
  const calc = computeAll(doc);
  const flagged = {};
  for (const s of calc.signals) if (s.item && (!flagged[s.item] || s.kind === 'bad')) flagged[s.item] = s.kind;
  const roomSignals = calc.signals.filter((s) => room && s.room === room.id);
  const m = (v) => (hp ? '—' : money(v, doc));

  // ---- Действия ----
  const patchItem = (id, p) => mut((d) => {
    const it = d.items.find((i) => i.id === id); if (!it) return;
    for (const [k, v] of Object.entries(p)) {
      if (it.variants && it.variants.length && VFIELDS.includes(k)) it.variants[Math.min(it.vi || 0, it.variants.length - 1)][k] = v;
      else it[k] = v;
    }
  });
  const rotate = (id, deg) => mut((d) => {
    const it = d.items.find((i) => i.id === id);
    setRot(it, deg != null ? deg : Math.floor(((Number(it.rot) || 0) + 0.5) / 90) * 90 + 90);
  });
  // Гърбом към стена: предната страна гледа навътре в стаята. wall: ключ на стена или 'near' (най-близката, под какъвто ъгъл е)
  const toWall = (id, wall) => mut((d) => {
    const it = d.items.find((i) => i.id === id), r = d.rooms.find((x) => x.id === it.roomId), e = eff(it);
    const f0 = footprint(it), cx = (Number(it.x) || 0) + f0.w / 2, cy = (Number(it.y) || 0) + f0.d / 2;
    const ws = roomWalls(r);
    const dist = (W) => { const t = Math.max(0, Math.min(W.len, (cx - W.o[0]) * W.a[0] + (cy - W.o[1]) * W.a[1])); return Math.hypot(cx - W.o[0] - W.a[0] * t, cy - W.o[1] - W.a[1] * t); };
    const W = wall === 'near' ? ws.slice().sort((a, b) => dist(a) - dist(b))[0]
      : ws.slice().sort((a, b) => { const v = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[wall]; return (b.n[0] * v[0] + b.n[1] * v[1]) - (a.n[0] * v[0] + a.n[1] * v[1]) || dist(a) - dist(b); })[0];
    if (!W) return;
    const dd = Number(e.d) || 0, ww = Number(e.w) || 0;
    let t = (cx - W.o[0]) * W.a[0] + (cy - W.o[1]) * W.a[1]; t = Math.max(ww / 2, Math.min(W.len - ww / 2, t));
    it.rot = rotFacing(W.n);
    const f = footprint(it), nx = W.o[0] + W.a[0] * t + W.n[0] * dd / 2, ny = W.o[1] + W.a[1] * t + W.n[1] * dd / 2;
    it.x = Math.round(nx - f.w / 2); it.y = Math.round(ny - f.d / 2);
  });
  const removeItem = (id) => { const it = doc.items.find((i) => i.id === id); mut((d) => { d.items = d.items.filter((i) => i.id !== id); }); setSelId(null); setSheet(false); toast(`„${eff(it).name}“ е изтрит. Ctrl+Z връща.`); };
  const addItems = (arr) => { const ids = arr.map(() => uid()); mut((d) => { arr.forEach((p, i) => d.items.push(newItem({ ...p, id: ids[i], roomId: 'roomId' in p ? p.roomId : room.id }))); }); if (arr.some((p) => p.roomId === '')) setScope('all'); setSelId(ids[0]); setTab('details'); if (narrow) setSheet(true); };
  const patchRoom = (p) => mut((d) => { Object.assign(d.rooms.find((r) => r.id === room.id), p); });
  const patchOpening = (kind, id, p) => mut((d) => { const r = d.rooms.find((r) => r.id === room.id); Object.assign(r[kind].find((o) => o.id === id), p); });
  const addRoom = () => setModal('addroom');
  // промяна на формата: fn(r, d) може да пипне и съседни стаи (обща стена); всяка променена стая се нормализира
  const shapeMut = (fn) => mut((d) => {
    const lay = layoutRooms(d.rooms); d.rooms.forEach((z) => { if (!Number.isFinite(z.planX)) { z.planX = lay[z.id].x; z.planY = lay[z.id].y; } });
    const before = Object.fromEntries(d.rooms.map((z) => [z.id, JSON.stringify(z.poly || null)]));
    const r = d.rooms.find((x) => x.id === room.id); ensurePoly(r); fn(r, d);
    for (const z of d.rooms) if (z === r || JSON.stringify(z.poly || null) !== before[z.id]) normShape(z, d.items.filter((i) => i.roomId === z.id));
  });
  const fitAll = (quiet) => {
    let res; mut((d) => { res = fitRooms(d); });
    if (!quiet || res.fixed || res.dup) toast(res.fixed || res.dup ? `Изравних ${res.fixed} стени${res.dup ? ` и махнах ${res.dup} двойни врати/прозорци` : ''}. Общите стени вече са една стена. „Отмени“ връща всичко.` : 'Всичко вече е наместено, няма процепи.', 5000);
  };
  const addRoomAt = (r, lay, x, y) => {
    mut((d) => { d.rooms.forEach((z) => { const p = lay[z.id]; if (p) { z.planX = p.x; z.planY = p.y; } }); d.rooms.push({ ...r, planX: x, planY: y, ...(multiFloor(d) ? { floor: floor.id } : {}) }); });
    setModal(null); setRoomId(r.id); setMode('2d'); setSelId('room'); setTab('details'); if (narrow) setSheet(true);
    toast(`Добавих „${r.name}“. С „Промени формата“ можеш да я оформиш и наместиш.`, 4500);
  };
  const moveRooms = (all) => mut((d) => { d.rooms.forEach((r) => { const p = all[r.id]; if (p) { r.planX = p.x; r.planY = p.y; } }); });
  const openRoom = (id) => { setRoomId(id); setSelId(null); setMode('2d'); };
  const addRoomsFromImport = (list) => {
    const made = list.map((x) => {
      const r = { ...newRoom(x.name, x.w, x.d), planX: x.planX, planY: x.planY, ...(multi ? { floor: floor.id } : {}) };
      if (x.poly && x.poly.length >= 3) { // нестандартна форма: вратата на най-дългата стена, прозорецът на следващата
        r.poly = x.poly; const L = longestWalls(r);
        r.doors[0].wall = L[0].key; r.doors[0].off = Math.max(0, Math.round(L[0].len - 110));
        r.windows[0].wall = (L[1] || L[0]).key; r.windows[0].off = Math.max(0, Math.round(((L[1] || L[0]).len - 140) / 2)); r.windows[0].width = Math.min(140, Math.round((L[1] || L[0]).len - 20));
      }
      return r;
    });
    mut((d) => { const empty = !multi && d.rooms.length === 1 && !d.items.some((i) => i.roomId === d.rooms[0].id); if (empty) d.rooms = []; d.rooms.push(...made); if (d.rooms.length > 1) fitRooms(d); });
    setRoomId(made[0].id); setSelId(null); setMode('all'); setModal(null); toast(`Добавих ${made.length} стаи. Провери вратите и прозорците във всяка.`, 4500);
  };
  const selectFromPlan = (id) => { if (narrow && doc.items.some((i) => i.id === id)) { setSelId(id); setTab('details'); } else select(id); };
  const select = (id) => { if (id && sec !== 'plan' && sec !== 'costs' && doc.items.some((i) => i.id === id)) setSec('costs'); setSelId(id); setTab('details'); if (narrow && id) setSheet(true); };

  const refreshPrices = () => runPriceCheck(false);

  // ---- Изглед ----
  const groups = CATS.map((c) => ({ ...c, items: doc.items.filter((i) => i.cat === c.id && (scope === 'all' || i.roomId === room?.id)) })).filter((g) => g.items.length);
  const listTotal = groups.reduce((s, g) => s + g.items.reduce((a, i) => a + itemTotal(i, doc), 0), 0);
  const over = doc.budget && calc.total > doc.budget;
  const firstSignal = roomSignals.find((s) => s.kind === 'bad') || roomSignals[0];
  const anyBad = calc.signals.find((s) => s.kind === 'bad') || calc.signals.find((s) => s.kind === 'wa') || calc.signals[0];
  const openSignal = (s) => { // от списъка със сигнали: към предмета или към бюджета
    setModal(null);
    const it = s.item && doc.items.find((i) => i.id === s.item);
    if (it) { setSec('plan'); if (it.roomId) setRoomId(it.roomId); if (mode === 'all') setMode('2d'); select(it.id); }
    else if (s.kind === 'bad') setModal('budget');
  };

  const List = html`<aside class="list">
    <div class="list-h">
      <div class="seg"><button class=${scope === 'room' ? 'on' : ''} onClick=${() => setScope('room')}>${room ? room.name : 'Стая'}</button><button class=${scope === 'all' ? 'on' : ''} onClick=${() => setScope('all')}>Всички</button></div>
      <span class="grow"></span>
      ${canEdit ? html`<button class="btn sm" onClick=${() => setModal('add')}>${I.plus()} Позиция</button>` : null}
    </div>
    <div class="list-body">
      ${groups.length === 0 ? html`<div class="empty">${I.sofa()}<span>Още няма позиции${scope === 'room' ? ' в тази стая' : ''}.</span>${canEdit ? html`<button class="btn sm" onClick=${() => setModal('add')}>${I.plus()} Добави разход</button>` : null}</div>` : null}
      ${groups.map((g) => html`<div class="grp-h"><span>${g.name}</span><span class="num">${m(g.items.reduce((a, i) => a + itemTotal(i, doc), 0))}</span></div>
        ${g.items.map((it) => { const e = eff(it), st = statusOf(it.status), eta = itemEta(it);
          return html`<button class=${'it' + (selId === it.id ? ' on' : '')} onClick=${() => { if (it.roomId && it.roomId !== room?.id) setRoomId(it.roomId); select(it.id); }}>
            <span class="it-n">${e.name}${it.variants?.length > 1 ? html` <small class="mu">(${it.variants.length} вар.)</small>` : null}</span>
            <span class="it-p num">${m(itemTotal(it, doc))}</span>
            <span class="it-m">${flagged[it.id] === 'bad' ? html`<i class="dot"></i>` : null}${[e.store, scope === 'all' ? roomLabel(doc, doc.rooms.find((r) => r.id === it.roomId)) || 'Целия апартамент' : '', it.status === 'delivered' ? 'доставено' : eta ? fDate(eta) : ''].filter(Boolean).join(' · ')}</span>
            <span class="it-r"><span class=${'tag ' + st.cls}>${st.name}</span></span>
          </button>`; })}`)}
    </div>
    <div class="list-f"><span>Общо</span><span class="num">${m(listTotal)}</span></div>
  </aside>`;

  const floorBar = multi ? html`<div class="floors" role="tablist" aria-label="Етажи">
      ${floors.map((f) => html`<button role="tab" class=${'flb' + (!allF && f.id === floor.id ? ' on' : '')} aria-selected=${!allF && f.id === floor.id} onClick=${() => goFloor(f.id)}>${I.layers()}<span>${f.name}</span></button>`)}
      <button role="tab" class=${'flb all' + (allF ? ' on' : '')} aria-selected=${allF} onClick=${() => goFloor('*')} title="Всички етажи един над друг в 3D">${I.building()}<span>Цялата сграда</span></button>
      ${canEdit ? html`<button class="flb add" onClick=${newFloor} title="Нов етаж" aria-label="Нов етаж">${I.plus()}</button>` : null}
    </div>` : null;
  const roomTabs = allF ? html`<nav class="rooms" aria-label="Стаи"><span class="rtab on">${I.building()} Целият имот</span></nav>` : html`<nav class="rooms" aria-label="Стаи">
      ${fRooms.length > 1 ? html`<button class=${'rtab' + (mode === 'all' ? ' on' : '')} onClick=${() => { if (mode !== 'all') setAll3d(mode === '3d'); setMode('all'); setSelId(null); }}>${I.grid()} Всички</button>` : null}
      ${fRooms.map((r) => html`<button class=${'rtab' + (mode !== 'all' && r.id === room?.id ? ' on' : '')} onClick=${() => { setRoomId(r.id); setSelId(null); if (mode === 'all') setMode(all3d ? '3d' : '2d'); }}>${r.name}<small>${num(roomArea(r), 1)}</small></button>`)}
      ${canEdit ? html`<button class="rtab addr" onClick=${addRoom} aria-label="Добави стая" title="Нова стая">${I.plus()}</button>` : null}
    </nav>`;
  const is3d = mode === 'all' ? all3d : mode === '3d';
  const set3d = (v) => { if (allF && !v) { goFloor((room && floorOf(doc, room)) || floors[0].id); setAll3d(false); return; } if (mode === 'all') setAll3d(v); else setMode(v ? '3d' : '2d'); };
  const fArea = fRooms.reduce((s, r) => s + roomArea(r), 0);
  const Stage = html`<section class="stage">
    <div class="stage-h">
      ${roomTabs}
      <div class="seg"><button class=${!is3d ? 'on' : ''} onClick=${() => set3d(false)}>${I.square()} 2D</button><button class=${is3d ? 'on' : ''} onClick=${() => set3d(true)}>${I.cube()} 3D</button></div>
    </div>
    <div class="stage-sub">
      ${floorBar}
      ${mode === 'all' ? html`<span class="mu">${allF ? floors.length + ' етажа · ' : multi ? floor.name + ' · ' : ''}${fRooms.length} ${fRooms.length === 1 ? 'стая' : 'стаи'} · ${num(allF ? calc.area : fArea, 1)} м²</span>` : room ? html`<span class="mu">${num(room.w / 100, 2)} × ${num(room.d / 100, 2)} м · ${num(roomArea(room), 1)} м²${(() => { const f = roomFinishes(doc, room); return [f.floor ? ' · под: ' + f.floor.name : '', f.walls ? ' · стени: ' + f.walls.name : ''].join(''); })()}</span>` : null}
      <span class="grow"></span>
      ${canEdit && !narrow && mode === 'all' && !all3d && fRooms.length > 1 ? html`<button class="btn sm" onClick=${() => fitAll(false)} title="Затваря процепите между съседните стаи и прави общите стени една стена">${I.wand()} Изравни стаите</button>` : null}
    </div>
    <div class="stage-c">
      ${!room ? html`<div class="empty">${multi ? `На ${floor.name} още няма стаи.` : 'Няма стаи.'} ${canEdit ? html`<button class="btn" onClick=${addRoom}>Добави стая</button>` : null}</div>`
        : allF ? html`<${View3D} key="stack3d" doc=${doc} room=${room} all=${true} stack=${true} onPick=${(id) => { const r = doc.rooms.find((x) => x.id === id); setFloorId(floorOf(doc, r)); setRoomId(id); setSelId(null); setMode('3d'); }}/>`
        : mode === 'all' && fRooms.length > 1 && all3d ? html`<${View3D} key=${'all3d' + (floor ? floor.id : '')} doc=${fdoc} room=${room} all=${true} onPick=${(id) => { setRoomId(id); setSelId(null); setMode('3d'); }}/>`
        : mode === 'all' && fRooms.length > 1 ? html`<${Overview} doc=${fdoc} currentId=${room.id} onOpen=${openRoom} onMove=${moveRooms} readOnly=${true}/>`
        : mode !== '3d' ? html`<${Plan2D} doc=${fdoc} room=${room} selId=${selId} onSelect=${selectFromPlan} onDetails=${() => setSheet(true)} onPatchItem=${patchItem} onPatchOpening=${patchOpening} readOnly=${!canEdit} flagged=${flagged} onRotate=${rotate} onWall=${toWall} onDelete=${removeItem}
          onOpenRoom=${(id) => { setRoomId(id); setSelId(null); }} onMoveRooms=${moveRooms} onPoints=${(fn) => mut((d) => fn(d.rooms.find((r) => r.id === room.id)))} shapeEdit=${shapeEdit} onShapeEdit=${setShapeEdit} onShape=${shapeMut}/>`
        : html`<${View3D} key=${'one' + (floor ? floor.id : '')} doc=${fdoc} room=${room}/>`}
      ${mode === 'all' && fRooms.length > 1 && !all3d && !allF ? html`<div class="hint desk-only">Натисни стая, за да я отвориш. Влачи, за да местиш плана. Колелцето на мишката приближава.</div>` : null}
      ${room && mode === '2d' && !shapeEdit && !doc.items.some((i) => i.roomId === room.id && i.placed) ? html`<div class="hint">Добави мебел с „Добави“ и я влачи по плана. Натисни празно място за размерите на стаята.</div>` : null}
      ${narrow && mode !== 'all' && room ? html`<button class="btn sm roomb" onClick=${() => { setSelId('room'); setSheet(true); }}>${I.plan()} ${room.name}</button>` : null}
    </div>
    ${firstSignal ? html`<div class=${'alert ' + firstSignal.kind} onClick=${() => (roomSignals.length > 1 ? setModal('signals') : firstSignal.item && select(firstSignal.item))}>${I.info()} <span class="alert-t">${firstSignal.text}</span>${roomSignals.length > 1 ? html`<span class="alert-more">и още ${roomSignals.length - 1}</span>` : ''}</div>` : null}
  </section>`;

  const SP = { doc, room, selId, mut, patchItem, patchRoom, patchOpening, rotate, removeItem, select, setSelId, canEdit, canComment, hp, m, calc, comments, setComments, pid, user, setRoomId, addRoom, setModal,
    onShapeEdit: () => { setSec('plan'); setMode('2d'); setSelId(null); setShapeEdit(true); setSheet(false); }, onShape: shapeMut };
  const itemSel = selId && doc.items.some((i) => i.id === selId);
  const Side = html`<${SidePanel} ...${SP} onClose=${() => { setSheet(false); if (sec === 'costs') setSelId(null); }} back=${sec === 'costs' && itemSel && !narrow ? () => setSelId(null) : null}/>`;
  const openItem = (id) => { const it = doc.items.find((i) => i.id === id); if (!it) return; if (it.roomId) setRoomId(it.roomId); select(it.id); };
  const SecP = { ...SP, ctab, setCtab, onOpenItem: openItem, onOpenCrew: () => setSec('reno') };

  const parts = CATS.map((c) => ({ v: calc.byCat[c.id] || 0, c: c.color }));
  const readyIn = calc.ready ? daysFromNow(calc.ready) : 0;
  const SECS = [['plan', 'План', I.logo], ['costs', 'Разходи', I.wallet], ['reno', 'Ремонт', I.hammer], ['docs', 'Документи', I.doc]];
  const onAdd = async (k, files) => {
    if (k === 'link' || k === 'item' || k === 'work') { setAddInit(k); setModal('add'); }
    else if (k === 'calc') setModal('calc');
    else if (k === 'kitchen') { setSec('plan'); setModal('kitchen'); }
    else if (k === 'room') { setSec('plan'); setModal('addroom'); }
    else if (k === 'floor') { setSec('plan'); newFloor(); }
    else if (k === 'import') { setSec('plan'); setModal('import'); }
    else if (k === 'receipt') setModal('receipt');
    else if (k === 'photo' && files && room) { toast('Качвам снимките…'); try { await addPhotos({ doc: docRef.current, mut, pid }, room.id, files, 'progress'); toast(files.length === 1 ? 'Снимката е добавена към ' + room.name + '.' : `${files.length} снимки са добавени към ${room.name}.`); } catch (e) { toast(e.message, 4500); } }
  };
  const addBtn = canEdit ? html`<div class="addwrap"><button class=${'btn pri addbtn' + (addOpen ? ' open' : '')} onClick=${() => setAddOpen(!addOpen)} aria-haspopup="menu" aria-expanded=${addOpen}>${I.plus()}<span class="lbl">Добави</span></button>
    ${addOpen ? html`<${AddMenu} room=${room} floor=${multi ? floor : null} canPhoto=${canEdit} onClose=${() => setAddOpen(false)} onPick=${onAdd}/>` : null}</div>` : null;

  return html`<div class=${'ws sec-' + sec}>
    <header class="top">
      ${pub ? html`<span class="logo-b" aria-hidden="true">${I.logo()}</span>` : html`<button class="logo-b" onClick=${() => { flush(); go('#/'); }} aria-label="Към проектите" title="Всички проекти">${I.logo()}</button>`}
      <button class="top-title" onClick=${() => canEdit && setModal('settings')}>
        <b>${doc.name}</b>
        <span>${multi ? `${floors.length} етажа · ` : ''}${doc.rooms.length} ${doc.rooms.length === 1 ? 'стая' : 'стаи'} · ${num(calc.area, 1)} м²${pub ? ' · само за разглеждане' : meta.role !== 'owner' ? ' · ' + roleName(meta.role) : ''} ${canEdit ? html`<span class=${'sync ' + sync}><i></i>${sync === 'saving' ? 'записва…' : sync === 'err' ? 'не е записано' : B.cloud ? 'записано' : 'на устройството'}</span>` : null}</span>
      </button>
      <nav class="secnav" aria-label="Раздели">${SECS.map(([k, n, ic]) => html`<button class=${'navb' + (sec === k ? ' on' : '')} onClick=${() => setSec(k)} aria-current=${sec === k ? 'page' : null}>${ic()}<span>${n}</span></button>`)}</nav>
      <span class="grow"></span>
      <div class="top-actions">
        ${canEdit ? html`<button class="btn ghost icon" onClick=${undo} disabled=${!hist.current.length} title="Отмени (Ctrl+Z)" aria-label="Отмени">${I.undo()}</button><button class="btn ghost icon" onClick=${redo} disabled=${!future.current.length} title="Върни (Ctrl+Y)" aria-label="Върни">${I.redo()}</button>` : null}
        ${B.cloud && !pub && !meta.hide && !hp ? html`<${PriceBell} doc=${doc} pid=${pid} busy=${pwBusy} canCheck=${canEdit} onCheck=${refreshPrices} onOpen=${(id) => { setSec('costs'); openItem(id); }} onClear=${canEdit ? () => mut((d) => { d.priceAlerts = []; }) : null}/>` : null}
        ${meta.role === 'owner' ? html`<button class="btn shareb" onClick=${() => setModal('share')} title="Сподели">${I.share()}<span class="lbl">Сподели</span></button>` : null}
        <span class="desk-add">${!narrow ? addBtn : null}</span>
        <div class="menu">
          <button class="btn icon ghost" onClick=${() => setMenu(!menu)} aria-label="Още">${I.more()}</button>
          ${menu ? html`<div class="menu-pop" onClick=${() => setMenu(false)}>
            ${B.cloud && user ? html`<div class="mu">${user.email}</div>` : null}
            ${canEdit ? html`<button onClick=${() => setModal('settings')}>${I.edit()} Име и бюджет</button>` : null}
            ${canEdit && !hp ? html`<button onClick=${refreshPrices}>${I.refresh()} Провери цените сега</button>` : null}
            <button onClick=${toggleTheme}>${I.moon()} Светла или тъмна тема</button>
            <button onClick=${() => setModal('palette')}>${I.palette()} Цветова схема</button>
            ${pub ? null : html`<button onClick=${() => { flush(); go('#/'); }}>${I.list()} Всички проекти</button>`}
            ${meta.role !== 'owner' && B.cloud && !pub ? html`<button onClick=${async () => { if (confirm('Да напусна ли този проект? Ще трябва нов линк, за да го видиш пак.')) { await B.leaveProject(pid); go('#/'); } }}>${I.out()} Напусни проекта</button>` : null}
            ${B.cloud && !pub ? html`<button onClick=${() => { flush(); B.signOut(); go('#/'); }}>${I.out()} Изход</button>` : null}
          </div>` : null}
        </div>
      </div>
    </header>

    <section class="kpis">
      <button class="kpi" onClick=${() => { if (hp) { canEdit && setModal('settings'); return; } setSec('costs'); setCtab('budget'); setSelId(null); }} title="Разбивка на разходите">
        <${Donut} parts=${parts}/>
        <div class="kpi-b"><span class="kpi-l">Бюджет ${hp ? '' : doc.budget ? money(doc.budget, doc) : ''}</span>
          <span class="kpi-v num">${m(calc.total)}</span>
          <span class=${'kpi-s' + (over ? ' bad' : '')} style=${over ? 'color:var(--bad);font-weight:700' : ''}>${hp ? 'цените са скрити' : !doc.budget ? 'задай бюджет' : over ? `над бюджета с ${money(calc.total - doc.budget, doc)}` : `остават ${money(doc.budget - calc.total, doc)}`}</span></div>
      </button>
      <button class="kpi" onClick=${() => setSec('reno')}>
        <span class="tl b lg">${I.calclock()}</span>
        <div class="kpi-b"><span class="kpi-l">Готово до</span>
          <span class="kpi-v">${calc.ready ? fDateLong(calc.ready) : 'всичко е тук'}</span>
          <span class="kpi-s">${calc.readyItem ? `чака се ${eff(calc.readyItem).name} (${Math.max(0, readyIn)} дни)` : 'няма чакащи доставки'}</span></div>
      </button>
      <button class="kpi dark" onClick=${() => setModal('signals')} title="Всички сигнали">
        <span class="tl lg kpi-ic">${I.bell()}</span>
        <div class="kpi-b"><span class="kpi-l">Сигнали${calc.signals.length > 1 ? html` <span class="kpi-all">виж всички</span>` : ''}</span>
          <span class="kpi-v">${calc.signals.length || 'няма'}</span>
          <span class="kpi-s">${anyBad ? anyBad.text : 'всичко изглежда наред'}</span></div>
      </button>
    </section>

    <div class=${'main' + (sheet && narrow ? ' sheet' : '') + (sec === 'costs' && itemSel ? ' has-sel' : '')}>
      ${sec === 'plan' ? html`${Stage}${Side}` : null}
      ${sec === 'costs' ? html`${List}${itemSel ? Side : html`<${CostsPane} ...${SecP}/>`}` : null}
      ${sec === 'reno' ? html`<${RenoPage} ...${SecP}/>${narrow && itemSel ? Side : null}` : null}
      ${sec === 'docs' ? html`<${DocsPage} ...${SecP}/>` : null}
    </div>

    <nav class="bnav">
      ${SECS.slice(0, 2).map(([k, n, ic]) => html`<button class=${sec === k ? 'on' : ''} onClick=${() => setSec(k)}>${ic()}${n}</button>`)}
      ${canEdit ? html`<div class="bnav-add">${narrow ? addBtn : null}</div>` : html`<span></span>`}
      ${SECS.slice(2).map(([k, n, ic]) => html`<button class=${sec === k ? 'on' : ''} onClick=${() => setSec(k)}>${ic()}${n}</button>`)}
    </nav>

    ${modal === 'add' ? html`<${AddItemModal} doc=${doc} room=${room} init=${addInit} onClose=${() => { setModal(null); setAddInit(null); }} onAdd=${(arr) => { addItems(arr); setModal(null); setAddInit(null); }} onKitchen=${canEdit && room ? () => setModal('kitchen') : null} onCalc=${canEdit && doc.rooms.length ? () => setModal('calc') : null}/>` : null}
    ${modal === 'kitchen' && room ? html`<${KitchenModal} doc=${doc} room=${room} onClose=${() => setModal(null)} onApply=${(arr) => { mut((d) => { d.items = d.items.filter((i) => !(i.roomId === room.id && i.group === 'kitchen')); arr.forEach((p) => d.items.push(newItem(p))); }); setModal(null); setMode('2d'); setSelId(null); toast(`Наредих кухнята: ${arr.length} позиции. Всяка може да се мести и сменя.`, 4500); }}/>` : null}
    ${modal === 'budget' ? html`<${BudgetModal} doc=${doc} onClose=${() => setModal(null)} onEditBudget=${canEdit ? () => setModal('settings') : null}
      onOpenItem=${(id) => { setModal(null); openItem(id); }} onOpenCrew=${() => { setModal(null); setSec('reno'); }}/>` : null}
    ${modal === 'signals' ? html`<${SignalsModal} doc=${doc} signals=${calc.signals} onClose=${() => setModal(null)} onOpen=${openSignal}/>` : null}
    ${modal === 'calc' ? html`<${CalcModal} doc=${doc} room=${room} onClose=${() => setModal(null)} onAdd=${(arr, more) => { addItems(arr); toast(`Добавих „${arr[0].name}“ в разходите.`); if (!more) setModal(null); }}/>` : null}
    ${modal === 'addroom' ? html`<${AddRoomModal} doc=${fdoc} room=${room} floor=${multi && floor ? floor.name : ''} onClose=${() => setModal(null)} onAdd=${addRoomAt} onImport=${() => setModal('import')}/>` : null}
    ${modal === 'import' ? html`<${ImportModal} onClose=${() => setModal(null)} onAdd=${addRoomsFromImport}/>` : null}
    ${modal === 'receipt' ? html`<${ReceiptModal} doc=${doc} mut=${mut} pid=${pid} room=${room} onClose=${() => setModal(null)}/>` : null}
    ${modal === 'palette' ? html`<${PaletteModal} onClose=${() => setModal(null)} save=${!pub}/>` : null}
    ${modal === 'share' ? html`<${ShareModal} pid=${pid} doc=${doc} onClose=${() => setModal(null)}/>` : null}
    ${modal === 'settings' ? html`<${SettingsModal} doc=${doc} mut=${mut} onFloor=${goFloor} isOwner=${meta.role === 'owner'} onDelete=${async () => { await B.deleteProject(pid); pending.current = null; go('#/'); }} onClose=${() => setModal(null)}/>` : null}
  </div>`;
}

function useNarrow() {
  const q = '(max-width: 860px)';
  const [n, setN] = useState(matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q); const f = () => setN(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  return n;
}

function View3D({ doc, room, all, stack, onPick }) {
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const ref = useRef(null), inst = useRef(null), lastRoom = useRef(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let dead = false;
    import('./view3d.js?v=2612011548').then(({ mount3D }) => { if (dead || !ref.current) return; try { inst.current = mount3D(ref.current, doc, room, { all, stack, onPick: (id) => pickRef.current && pickRef.current(id) }); lastRoom.current = room.id; } catch (e) { console.error(e); setErr('3D изгледът не тръгна: ' + (e && e.message || e)); } }).catch((e) => { console.error(e); setErr('3D изгледът не се зареди (' + (e && e.message || e) + '). Презареди страницата с Ctrl+F5.'); });
    return () => { dead = true; inst.current && inst.current.dispose(); inst.current = null; };
  }, []);
  const [walk, setWalk] = useState(false);
  const [q, setQ] = useState(() => { try { return localStorage.getItem('rp.3dq') || (matchMedia('(pointer: coarse)').matches || innerWidth < 760 ? 'lo' : 'hi'); } catch (e) { return 'hi'; } });
  useEffect(() => { inst.current && inst.current.setWalk && inst.current.setWalk(walk); }, [walk]);
  const [lt, setLt] = useState(() => { try { return JSON.parse(localStorage.getItem('rp.3dl')) || { hour: null, lamps: 'auto' }; } catch (e) { return { hour: null, lamps: 'auto' }; } });
  const [ltOpen, setLtOpen] = useState(false);
  const L = (p) => { const n = { ...lt, ...p }; setLt(n); inst.current && inst.current.setLight && inst.current.setLight(n); };
  const hh = (h) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
  const night = lt.hour != null && (lt.hour < 6.5 || lt.hour > 19.5);
  const joyRef = useRef(null), joyP = useRef(null), [knob, setKnob] = useState([0, 0]);
  const joyMove = (e) => {
    if (!joyP.current) return; const r = joyRef.current.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    setKnob([x, y]); inst.current && inst.current.joy(x, y);
  };
  const joyEnd = () => { joyP.current = null; setKnob([0, 0]); inst.current && inst.current.joy(0, 0); };
  useEffect(() => { if (inst.current) { try { inst.current.update(doc, room, lastRoom.current !== room.id); } catch (e) { console.error(e); setErr('3D изгледът не тръгна: ' + (e && e.message || e)); } lastRoom.current = room.id; } }, [doc, room]);
  if (err) return html`<div class="empty">${err}</div>`;
  return html`<div class="view3d" ref=${ref}></div>
    ${stack ? null : html`<button class=${'btn walkb noprint' + (walk ? ' pri' : '')} onClick=${() => setWalk(!walk)}>${walk ? html`${I.x()} Изход от разходката` : html`${I.walk()} Разходка`}</button>`}
    <button class="btn sm q3d noprint" title="Високо: меки сенки и засенчване в ъглите. Бързо: за по-слаби телефони." onClick=${() => { const n = q === 'hi' ? 'lo' : 'hi'; setQ(n); inst.current && inst.current.setQuality && inst.current.setQuality(n); }}>${q === 'hi' ? html`${I.sparkles()} Качество: високо` : html`${I.gauge()} Качество: бързо`}</button>
    <button class="btn sm l3d noprint" title="Час от деня и лампи" onClick=${() => setLtOpen(!ltOpen)}>${lt.hour == null ? html`${I.sun()} Светлина` : html`${night ? I.moon() : I.sun()} ${hh(lt.hour)}`}</button>
    ${ltOpen ? html`<div class="l3d-p noprint">
      <div class="row"><b class="grow">Час от деня</b><span>${lt.hour == null ? 'обичайна' : hh(lt.hour)}</span></div>
      <input type="range" min="5" max="23" step="0.5" value=${lt.hour == null ? 13 : lt.hour} onInput=${(e) => L({ hour: Number(e.target.value) })}/>
      <div class="row l3d-q">${[[7, 'Утро'], [13, 'Обед'], [18.5, 'Залез'], [22, 'Вечер']].map(([h, n]) => html`<button class=${'chip' + (lt.hour === h ? ' on' : '')} onClick=${() => L({ hour: h })}>${n}</button>`)}<button class=${'chip' + (lt.hour == null ? ' on' : '')} onClick=${() => L({ hour: null })}>Обичайна</button></div>
      <div class="row"><b class="grow">Лампи</b><div class="seg sm">${[['auto', 'Авто'], ['on', 'Вкл.'], ['off', 'Изкл.']].map(([k, n]) => html`<button class=${lt.lamps === k ? 'on' : ''} onClick=${() => L({ lamps: k })}>${n}</button>`)}</div></div>
      <span class="mu" style="font-size:11.5px">Горната стена на плана е север. „Авто“ пали лампите, когато се стъмни.</span>
    </div>` : null}
    <div class=${'hint' + (walk ? ' desk-only' : '')}>${walk ? 'Ходи с W A S D или стрелките, гледай с влачене. На телефон: джойстик долу вляво.' : (stack ? 'Етажите са един над друг. Натисни стая, за да влезеш в нея. ' : all ? 'Натисни стая, за да влезеш в нея. ' : '') + 'Върти с мишка или пръст. Колелцето или два пръста приближават.'}</div>
    ${walk ? html`<div class="joy noprint" ref=${joyRef} onPointerDown=${(e) => { joyP.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); joyMove(e); }} onPointerMove=${joyMove} onPointerUp=${joyEnd} onPointerCancel=${joyEnd}>
      <i style=${`transform:translate(${knob[0] * 34}px,${knob[1] * 34}px)`}></i></div>` : null}`;
}

// Избор на цветова схема: веднага се вижда, пази се в браузъра и в акаунта
export function PaletteModal({ onClose, save }) {
  const [cur, setCur] = useState(getPalette());
  return html`<${Modal} title="Цветова схема" onClose=${onClose} footer=${html`<button class="btn pri" onClick=${onClose}>Готово</button>`}>
    <div class="pal-g">${PALETTES.map(([k, n, a, b]) => html`<button class=${'pal' + (cur === k ? ' on' : '')} onClick=${() => { setCur(k); setPalette(k, save); }} aria-pressed=${cur === k}>
      <span class="pal-sw"><i style=${`background:${a}`}></i><i style=${`background:${b}`}></i></span><b>${n}</b>${cur === k ? I.check() : null}</button>`)}</div>
    <span class="mu" style="font-size:12.5px">Сменят се само цветовете. Светлата или тъмната тема се избира отделно от менюто.</span>
  <//>`;
}
