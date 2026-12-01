// Общ план на целия имот: всички стаи наредени както са в реалността.
// Цъкане на стая отваря нейната скица; влачене мести стаята (позицията се пази в room.planX/planY, см).
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { footprint, num, roomArea, roomPoly, wallOf, itemCorners } from './model.js?v=2612011451';
import { I } from './ui.js?v=2612011451';

const T = 14, GAP = 60, SNAP = 22;

// Стаите без позиция (ръчно добавени) се нареждат на редове под/до вече позиционираните.
// Всеки етаж (room.floor) е отделен план със свои координати.
export function layoutRooms(rooms) {
  const by = new Map();
  for (const r of rooms) { const k = r.floor || 'f1'; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  if (by.size > 1) return Object.assign({}, ...[...by.values()].map(layoutFloor));
  return layoutFloor(rooms);
}
function layoutFloor(rooms) {
  const pos = {};
  const placed = rooms.filter((r) => Number.isFinite(r.planX) && Number.isFinite(r.planY));
  let maxX = 0, maxY = 0;
  for (const r of placed) { pos[r.id] = { x: r.planX, y: r.planY }; maxX = Math.max(maxX, r.planX + r.w); maxY = Math.max(maxY, r.planY + r.d); }
  const rest = rooms.filter((r) => !pos[r.id]);
  const rowW = Math.max(maxX, 1100);
  let x = 0, y = placed.length ? maxY + T * 2 + GAP : 0, rowH = 0;
  for (const r of rest) {
    if (x > 0 && x + r.w > rowW) { x = 0; y += rowH + T * 2 + GAP; rowH = 0; }
    pos[r.id] = { x, y }; x += r.w + T * 2 + GAP; rowH = Math.max(rowH, r.d);
  }
  return pos;
}

export function Overview({ doc, currentId, onOpen, onMove, readOnly }) {
  const svgRef = useRef(null);
  const [vb, setVb] = useState(null);
  const [drag, setDrag] = useState(null); // {id, x, y, sx, sy, ox, oy, moved}
  const [pxPerCm, setPx] = useState(0.5);
  const pan = useRef(null);
  const pos = layoutRooms(doc.rooms);
  const P = (r) => (drag && drag.id === r.id ? { x: drag.x, y: drag.y } : pos[r.id]);

  const fit = () => {
    const el = svgRef.current; if (!doc.rooms.length) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of doc.rooms) { const p = pos[r.id]; x0 = Math.min(x0, p.x - T); y0 = Math.min(y0, p.y - T); x1 = Math.max(x1, p.x + r.w + T); y1 = Math.max(y1, p.y + r.d + T); }
    const m = Math.max(60, (x1 - x0) * 0.06);
    let x = x0 - m, y = y0 - m, w = x1 - x0 + 2 * m, h = y1 - y0 + 2.8 * m; // отдолу място за подсказката
    if (el) { const ar = el.clientWidth / Math.max(1, el.clientHeight); if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; } }
    setVb({ x, y, w, h });
  };
  const key = doc.rooms.map((r) => `${r.id}:${r.w}:${r.d}:${Number.isFinite(r.planX)}`).join('|');
  useEffect(fit, [key]);
  useEffect(() => { const el = svgRef.current; if (!el) return; const ro = new ResizeObserver(() => fit()); ro.observe(el); return () => ro.disconnect(); }, [key]);
  useEffect(() => { const el = svgRef.current; if (el && vb) setPx(el.clientWidth / vb.w); }, [vb]);

  const toCm = (e) => { const el = svgRef.current, pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(el.getScreenCTM().inverse()); return [p.x, p.y]; };
  const zoomAt = (k, cx, cy) => setVb((v) => { const nw = Math.min(Math.max(v.w * k, 200), 20000), kk = nw / v.w; return { x: cx - (cx - v.x) * kk, y: cy - (cy - v.y) * kk, w: nw, h: v.h * kk }; });
  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const wh = (e) => { e.preventDefault(); const [cx, cy] = toCm(e); zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, cx, cy); };
    el.addEventListener('wheel', wh, { passive: false }); return () => el.removeEventListener('wheel', wh);
  }, [vb != null]);

  // залепване към стените на съседните стаи
  const snap = (r, x, y) => {
    let bx = null, by = null;
    for (const o of doc.rooms) {
      if (o.id === r.id) continue; const q = pos[o.id];
      for (const c of [q.x - T - r.w, q.x + o.w + T, q.x, q.x + o.w - r.w]) if (Math.abs(c - x) < SNAP && (bx == null || Math.abs(c - x) < Math.abs(bx - x))) bx = c;
      for (const c of [q.y - T - r.d, q.y + o.d + T, q.y, q.y + o.d - r.d]) if (Math.abs(c - y) < SNAP && (by == null || Math.abs(c - y) < Math.abs(by - y))) by = c;
    }
    return { x: Math.round(bx ?? x), y: Math.round(by ?? y) };
  };

  // само за гледане (и на телефон): влачене = местене на плана, два пръста = мащаб, докосване на стая = отваря я
  const pts = useRef(new Map()), pinch = useRef(null), tap = useRef(null);
  const startPinch = () => { const [a, b] = [...pts.current.values()]; pan.current = null; tap.current = null; setDrag(null); pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), v: vb }; };
  const onDownRoom = (e, r) => {
    if (e.button > 0) return;
    if (readOnly) { tap.current = { id: r.id, sx: e.clientX, sy: e.clientY }; return; } // фонът поема местенето
    e.stopPropagation();
    svgRef.current.setPointerCapture(e.pointerId);
    const [cx, cy] = toCm(e), p = pos[r.id];
    setDrag({ id: r.id, x: p.x, y: p.y, ox: cx - p.x, oy: cy - p.y, sx: e.clientX, sy: e.clientY, moved: false });
  };
  const onDownBg = (e) => {
    try { svgRef.current.setPointerCapture(e.pointerId); } catch (x) { /* */ }
    if (e.isPrimary) { pts.current.clear(); pinch.current = null; } // нов жест
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) return startPinch();
    pan.current = { sx: e.clientX, sy: e.clientY, v: vb };
  };
  const onMoveP = (e) => {
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()], el = svgRef.current, v0 = pinch.current.v;
      const k = pinch.current.d / Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const nw = Math.min(Math.max(v0.w * k, 200), 20000), kk = nw / v0.w, rc = el.getBoundingClientRect();
      const mx = v0.x + (((a.x + b.x) / 2 - rc.left) / rc.width) * v0.w, my = v0.y + (((a.y + b.y) / 2 - rc.top) / rc.height) * v0.h;
      setVb({ x: mx - (mx - v0.x) * kk, y: my - (my - v0.y) * kk, w: nw, h: v0.h * kk });
      return;
    }
    if (tap.current && Math.hypot(e.clientX - tap.current.sx, e.clientY - tap.current.sy) > 8) tap.current = null;
    if (drag) {
      const moved = drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6;
      if (!moved || readOnly) return setDrag((d) => d && { ...d, moved });
      const [cx, cy] = toCm(e), r = doc.rooms.find((x) => x.id === drag.id);
      setDrag((d) => d && { ...d, moved: true, ...snap(r, cx - d.ox, cy - d.oy) });
    } else if (pan.current) {
      const p = pan.current, k = p.v.w / svgRef.current.clientWidth;
      setVb({ ...p.v, x: p.v.x - (e.clientX - p.sx) * k, y: p.v.y - (e.clientY - p.sy) * k });
    }
  };
  const onUpP = (e) => {
    pts.current.delete(e.pointerId);
    if (pinch.current) { if (pts.current.size < 2) pinch.current = null; pan.current = null; return; }
    if (drag) {
      if (!drag.moved) onOpen(drag.id);
      else if (!readOnly) { const all = { ...pos, [drag.id]: { x: drag.x, y: drag.y } }; onMove(all); }
      setDrag(null);
    }
    if (tap.current) { const id = tap.current.id; tap.current = null; onOpen(id); }
    pan.current = null;
  };

  if (!vb) return html`<svg class="plan" ref=${svgRef}></svg>`;
  const fs = 13 / pxPerCm;

  const rooms = doc.rooms.map((r) => {
    const p = P(r), cur = r.id === currentId;
    const its = doc.items.filter((i) => i.roomId === r.id && i.placed && i.cat !== 'material' && i.cat !== 'work');
    const op = [];
    for (const d of r.doors || []) op.push(seg(r, d, 'door-gap'));
    for (const w of r.windows || []) op.push(seg(r, w, 'win-l'));
    const sz = `${num(roomArea(r), 1)} м² · ${num(r.w / 100, 2)}×${num(r.d / 100, 2)}`;
    const nfs = Math.min(fs * 1.15, (r.w * 0.9) / Math.max(3, r.name.length * 0.6));
    const big = r.d > fs * 3.2 && r.w > sz.length * fs * 0.9 * 0.56;
    return html`<g class=${'ovroom' + (cur ? ' cur' : '') + (drag && drag.id === r.id && drag.moved ? ' drag' : '')} transform=${`translate(${p.x},${p.y})`}
        onPointerDown=${(e) => onDownRoom(e, r)} role="button" aria-label=${'Отвори ' + r.name}>
      <polygon class="wall" points=${roomPoly(r).map((q) => q.join(',')).join(' ')} stroke-width=${2 * T} stroke-linejoin="miter" stroke-miterlimit="3"/>
      <polygon class="ovfloor" points=${roomPoly(r).map((q) => q.join(',')).join(' ')}/>
      ${its.map((it) => html`<polygon class="ovfur" points=${itemCorners(it).map((q) => q.join(',')).join(' ')}/>`)}
      <text class="ovname" x=${r.w / 2} y=${r.d / 2 - (big ? fs * 0.25 : -fs * 0.35)} font-size=${nfs}>${r.name}</text>
      ${big ? html`<text class="ovsz" x=${r.w / 2} y=${r.d / 2 + fs * 1.05} font-size=${fs * 0.9}>${sz}</text>` : null}
    </g>`;
  });

  // вратите и прозорците отгоре, за да не ги закрие стената на съседната стая (общата стена)
  const opsLayer = doc.rooms.map((r) => { const p = P(r); return html`<g pointer-events="none" transform=${`translate(${p.x},${p.y})`}>${(r.doors || []).map((d) => seg(r, d, 'door-gap'))}${(r.windows || []).map((w) => seg(r, w, 'win-l'))}</g>`; });
  return html`<svg class=${'plan ov' + (readOnly ? ' ro' : '')} ref=${svgRef} viewBox=${`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      onPointerDown=${onDownBg} onPointerMove=${onMoveP} onPointerUp=${onUpP} onPointerCancel=${onUpP} role="img" aria-label="План на целия имот">
    ${rooms}
    ${opsLayer}
  </svg>
  <div class="zoom noprint">
    <button class="btn icon" onClick=${() => zoomAt(1 / 1.25, vb.x + vb.w / 2, vb.y + vb.h / 2)} aria-label="Приближи">${I.zin()}</button>
    <button class="btn icon" onClick=${() => zoomAt(1.25, vb.x + vb.w / 2, vb.y + vb.h / 2)} aria-label="Отдалечи">${I.zout()}</button>
    <button class="btn icon" onClick=${fit} aria-label="Целият план">${I.fit()}</button>
  </div>`;
}

// врата или прозорец като отрязък в стената
export function seg(r, o, cls) {
  const W = wallOf(r, o.wall); if (!W) return null;
  const P = (t, k) => [W.o[0] + W.a[0] * t + W.n[0] * k, W.o[1] + W.a[1] * t + W.n[1] * k];
  const a = o.off, b = o.off + o.width;
  const quad = [P(a, -T - 0.5), P(b, -T - 0.5), P(b, 0.5), P(a, 0.5)].map((q) => q.join(',')).join(' ');
  if (cls === 'win-l') { const m0 = P(a, -T / 2), m1 = P(b, -T / 2);
    return html`<polygon class="ovwin" points=${quad}/><line class="win-l" x1=${m0[0]} y1=${m0[1]} x2=${m1[0]} y2=${m1[1]} vector-effect="non-scaling-stroke"/>`; }
  return html`<polygon class="ovdoor" points=${quad}/>`;
}
