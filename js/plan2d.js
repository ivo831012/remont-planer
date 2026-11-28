// 2D скица на стаята в мащаб: стени, врати, прозорци, мебели с влачене.
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact-htm.js';
import { eff, footprint, num, roomFinishes, isMounted, wallOf, roomPoly, roomWalls, slopeRun } from './model.js?v=2611282345';
import { moveVertex, moveWall, setWallLen, isRect, insertVertex, removeVertex, ensurePoly as ensurePolyNb } from './shapeedit.js?v=2611282345';
import { foreignOps, neighbourWalls, sharedWall, facing, T as TW } from './fitrooms.js?v=2611282345';
import { layoutRooms, seg } from './overview.js?v=2611282345';
import { imageColor } from './imgcolor.js?v=2611282345';
import { I, NumIn } from './ui.js?v=2611282345';

const T = 14; // дебелина на стената, см
const SNAP = 5;
const P = (W, t, s) => [W.o[0] + W.a[0] * t + W.n[0] * s, W.o[1] + W.a[1] * t + W.n[1] * s];
const pts = (arr) => arr.map((p) => p.join(',')).join(' ');

function rectPoly(W, t0, t1, s0, s1) { return pts([P(W, t0, s0), P(W, t1, s0), P(W, t1, s1), P(W, t0, s1)]); }

export function Plan2D({ doc, room, selId, onSelect, onPatchItem, onPatchOpening, readOnly, flagged, onRotate, onWall, onDelete, onDetails, shapeEdit, onShapeEdit, onShape, onOpenRoom, onMoveRooms }) {
  const [mv, setMv] = useState(null); // местене на цялата стая спрямо съседните: {dx, dy}
  const [tmp, setTmp] = useState(null); // временната форма, докато се влачи
  const [ssel, setSsel] = useState(null); // {t:'v'|'w', k}
  const [ortho, setOrtho] = useState(true);
  const edit = !!shapeEdit && !readOnly;
  useEffect(() => { setSsel(null); setTmp(null); if (edit) setOrtho(isRect(roomPoly(room))); }, [edit, room.id]);
  const svgRef = useRef(null);
  const [vb, setVb] = useState(null);
  const [pxPerCm, setPx] = useState(1);
  const [drag, setDrag] = useState(null); // {id, x, y}
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  const fit = () => {
    const m = 110, el = svgRef.current;
    let x = -T - m, y = -T - m, w = room.w + 2 * (T + m), h = room.d + 2 * (T + m);
    if (el) { const ar = el.clientWidth / Math.max(1, el.clientHeight); if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; } }
    setVb({ x, y, w, h });
  };
  useEffect(fit, [room.id, room.w, room.d]);
  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(el); return () => ro.disconnect();
  }, [room.id]);
  useEffect(() => { const el = svgRef.current; if (el && vb) setPx(el.clientWidth / vb.w); }, [vb]);

  const toCm = (e) => {
    const el = svgRef.current; const pt = el.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM().inverse()); return [p.x, p.y];
  };

  const zoomAt = (k, cx, cy) => setVb((v) => {
    const nw = Math.min(Math.max(v.w * k, 120), 6000), kk = nw / v.w;
    return { x: cx - (cx - v.x) * kk, y: cy - (cy - v.y) * kk, w: nw, h: v.h * kk };
  });

  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const wh = (e) => { e.preventDefault(); const [cx, cy] = toCm(e); zoomAt(e.deltaY > 0 ? 1.12 : 1 / 1.12, cx, cy); };
    el.addEventListener('wheel', wh, { passive: false });
    return () => el.removeEventListener('wheel', wh);
  }, [vb != null]);

  const items = doc.items.filter((i) => i.roomId === room.id && i.placed && i.cat !== 'material' && i.cat !== 'work');
  // съседните стаи (по общия план), бледо около тази
  const lay = layoutRooms(doc.rooms), me0 = lay[room.id] || { x: 0, y: 0 };
  const nbrs = doc.rooms.filter((o) => { if (o.id === room.id) return false; const q = lay[o.id], M = 2 * T + 90; return q.x < me0.x + room.w + M && q.x + o.w > me0.x - M && q.y < me0.y + room.d + M && q.y + o.d > me0.y - M; });
  const fops = foreignOps(doc, room, lay);
  const nWalls = edit ? neighbourWalls(doc, room, lay) : [];
  const [linked, setLinked] = useState(true); // общата стена се мести и при съседа
  const snapRoom = (dx, dy) => {
    let x = me0.x + dx, y = me0.y + dy, bx = null, by = null; const S = 14;
    for (const o of nbrs) { const q = lay[o.id];
      for (const c of [q.x - T - room.w, q.x + o.w + T, q.x, q.x + o.w - room.w]) if (Math.abs(c - x) < S && (bx == null || Math.abs(c - x) < Math.abs(bx - x))) bx = c;
      for (const c of [q.y - T - room.d, q.y + o.d + T, q.y, q.y + o.d - room.d]) if (Math.abs(c - y) < S && (by == null || Math.abs(c - y) < Math.abs(by - y))) by = c; }
    return { dx: Math.round((bx ?? x) - me0.x), dy: Math.round((by ?? y) - me0.y) };
  };
  // покрития (под, стени) от материалите в стаята
  const fin = roomFinishes(doc, room);
  const [imgC, setImgC] = useState({});
  useEffect(() => { for (const f of [fin.floor, fin.walls]) if (f && !f.sure && f.img && !(f.img in imgC)) imageColor(f.img).then((c) => setImgC((o) => ({ ...o, [f.img]: c }))); }, [fin.floor && fin.floor.img, fin.walls && fin.walls.img]);
  const colOf = (f) => (f ? (!f.sure && imgC[f.img]) || f.color : null);

  const onDownItem = (e, it) => {
    e.stopPropagation(); if (edit) return;
    onSelect(it.id);
    if (readOnly) return;
    pointers.current.set(e.pointerId, e);
    svgRef.current.setPointerCapture(e.pointerId);
    const [x, y] = toCm(e);
    gesture.current = { type: 'item', id: it.id, sx: x, sy: y, ox: Number(it.x) || 0, oy: Number(it.y) || 0, moved: false, f: footprint(it) };
  };
  const onDownOpening = (e, kind, op) => {
    e.stopPropagation(); if (edit) return;
    onSelect('o:' + op.id);
    if (readOnly) return;
    svgRef.current.setPointerCapture(e.pointerId);
    const [x, y] = toCm(e);
    gesture.current = { type: 'op', kind, id: op.id, sx: x, sy: y, off: op.off, wall: op.wall, width: op.width };
  };
  const onDownVtx = (e, k) => {
    e.stopPropagation(); svgRef.current.setPointerCapture(e.pointerId); setSsel({ t: 'v', k });
    gesture.current = { type: 'vtx', k, P0: roomPoly(room), moved: false };
  };
  const onDownWall = (e, i, W) => {
    e.stopPropagation(); svgRef.current.setPointerCapture(e.pointerId); setSsel({ t: 'w', k: i });
    const [x, y] = toCm(e); const sw = linked ? sharedWall(doc, room, W.key, lay) : [];
    gesture.current = { type: 'wallmv', i, n: W.n, W0: W, sx: x, sy: y, P0: roomPoly(room), moved: false, linked: sw.length ? sw : null };
  };
  const onDownBg = (e) => {
    pointers.current.set(e.pointerId, e);
    svgRef.current.setPointerCapture(e.pointerId);
    if (edit && pointers.current.size === 1 && e.target.closest && e.target.closest('.myroom')) { const [x, y] = toCm(e); gesture.current = { type: 'roommv', sx: x, sy: y, moved: false }; return; }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: 'pinch', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), vb };
      return;
    }
    const nb = e.target.closest && e.target.closest('[data-nbr]');
    gesture.current = { type: 'pan', cx: e.clientX, cy: e.clientY, vb, moved: false, nbr: nb && nb.getAttribute('data-nbr') };
  };
  const onMove = (e) => {
    const g = gesture.current; if (!g) return;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, e);
    if (g.type === 'roommv') { const [x, y] = toCm(e); const r = snapRoom(x - g.sx, y - g.sy); if (Math.abs(x - g.sx) + Math.abs(y - g.sy) > 2) g.moved = true; g.d = r; setMv(r); return; }
    if (g.type === 'vtx') { let [x, y] = toCm(e); g.moved = true;
      // залепване към ъглите на съседите (на една дебелина стена или на същата линия)
      let bx = null, by = null; const S = 10;
      for (const f of nWalls) for (const p of [f.A, f.B]) { for (const c of [p[0], p[0] - TW, p[0] + TW]) if (Math.abs(c - x) < S && (bx == null || Math.abs(c - x) < Math.abs(bx - x))) bx = c; for (const c of [p[1], p[1] - TW, p[1] + TW]) if (Math.abs(c - y) < S && (by == null || Math.abs(c - y) < Math.abs(by - y))) by = c; }
      x = bx ?? x; y = by ?? y;
      g.P = moveVertex(g.P0, g.k, [Math.round(x), Math.round(y)], ortho); setTmp(g.P); return; }
    if (g.type === 'wallmv') { const [x, y] = toCm(e); let sh = Math.round((x - g.sx) * g.n[0] + (y - g.sy) * g.n[1]); if (Math.abs(sh) > 1) g.moved = true;
      // залепване: стената застава на една дебелина от стена на съседа (обща стена)
      const W0 = g.W0, ow = [-W0.n[0], -W0.n[1]];
      let best = null; for (const f of nWalls) { const e2 = { ...W0, A: [W0.o[0] + W0.n[0] * sh, W0.o[1] + W0.n[1] * sh], B: [W0.o[0] + W0.a[0] * W0.len + W0.n[0] * sh, W0.o[1] + W0.a[1] * W0.len + W0.n[1] * sh], out: ow }; const fc = facing(e2, f, 15); if (fc && Math.abs(fc.gap - TW) < 14 && (!best || Math.abs(fc.gap - TW) < Math.abs(best))) best = fc.gap - TW; }
      if (best != null && !g.linked) sh = Math.round(sh - best); g.snap = best != null;
      g.sh = sh; g.P = moveWall(g.P0, g.i, g.n, sh); setTmp(g.P); return; }
    if (g.type === 'item') {
      const [x, y] = toCm(e);
      let nx = Math.round((g.ox + x - g.sx) / SNAP) * SNAP, ny = Math.round((g.oy + y - g.sy) / SNAP) * SNAP;
      // прилепване към стените
      if (Math.abs(nx) < 10) nx = 0; if (Math.abs(ny) < 10) ny = 0;
      if (Math.abs(nx + g.f.w - room.w) < 10) nx = room.w - g.f.w; if (Math.abs(ny + g.f.d - room.d) < 10) ny = room.d - g.f.d;
      nx = Math.max(-g.f.w + 20, Math.min(room.w - 20, nx)); ny = Math.max(-g.f.d + 20, Math.min(room.d - 20, ny));
      if (Math.abs(x - g.sx) + Math.abs(y - g.sy) > 2) g.moved = true;
      setDrag({ id: g.id, x: nx, y: ny });
    } else if (g.type === 'op') {
      const [x, y] = toCm(e);
      const W = wallOf(room, g.wall);
      const d = (x - g.sx) * W.a[0] + (y - g.sy) * W.a[1];
      const off = Math.max(0, Math.min(W.len - g.width, Math.round((g.off + d) / SNAP) * SNAP));
      g.moved = true; g.newOff = off;
      setDrag({ id: g.id, off });
    } else if (g.type === 'pan') {
      const el = svgRef.current; const k = g.vb.w / el.clientWidth;
      const dx = (e.clientX - g.cx) * k, dy = (e.clientY - g.cy) * k;
      if (Math.abs(dx) + Math.abs(dy) > 3 * k) g.moved = true;
      setVb({ ...g.vb, x: g.vb.x - dx, y: g.vb.y - dy });
    } else if (g.type === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const k = g.d / Math.max(1, d);
      const nw = Math.min(Math.max(g.vb.w * k, 120), 6000), kk = nw / g.vb.w;
      const cx = g.vb.x + g.vb.w / 2, cy = g.vb.y + g.vb.h / 2;
      setVb({ x: cx - g.vb.w * kk / 2, y: cy - g.vb.h * kk / 2, w: nw, h: g.vb.h * kk });
    }
  };
  const onUp = (e) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current; gesture.current = null;
    if (!g) return;
    if (g.type === 'item' && g.moved && drag) onPatchItem(g.id, { x: drag.x, y: drag.y });
    if (g.type === 'op' && g.moved && g.newOff != null) onPatchOpening(g.kind, g.id, { off: g.newOff });
    if (g.type === 'roommv') { if (g.moved && g.d && (g.d.dx || g.d.dy)) { const me = lay[room.id]; onMoveRooms({ ...lay, [room.id]: { x: me.x + g.d.dx, y: me.y + g.d.dy } }); } setTimeout(() => setMv(null), 0); }
    if (g.type === 'pan' && !g.moved && g.nbr) { setDrag(null); onOpenRoom(g.nbr); return; }
    if ((g.type === 'vtx' || g.type === 'wallmv') && g.moved && g.P) { const Q = g.P, sh = g.sh || 0, lk = g.type === 'wallmv' ? g.linked : null, n = g.n;
      onShape((r, d) => { r.poly = Q;
        // общата стена: и стената на съседа се мести със същото
        if (lk) for (const { room: o, wall: f } of lk) { const z = d.rooms.find((q) => q.id === o.id); if (!z) continue; ensurePolyNb(z); const N = z.poly.length;
          for (const j of [f.i, (f.i + 1) % N]) { z.poly[j] = [z.poly[j][0] + n[0] * sh, z.poly[j][1] + n[1] * sh]; } }
      });
      if (lk && lk.length) setTimeout(() => {}, 0); }
    if (g.type === 'vtx' || g.type === 'wallmv') { setTimeout(() => setTmp(null), 0); }
    if (g.type === 'pan' && !g.moved) { if (edit) setSsel(null); else onSelect('room'); }
    setDrag(null);
  };

  if (!vb) return html`<svg class="plan" ref=${svgRef}></svg>`;
  if (tmp) room = { ...room, poly: tmp };
  const fs = 13 / pxPerCm; // размер на шрифта в см, за да е ~13px
  const poly = pts(roomPoly(room));
  const grid = [];
  for (let x = 0; x <= room.w; x += 10) grid.push(html`<line class=${x % 100 ? 'grid1' : 'grid2'} x1=${x} y1="0" x2=${x} y2=${room.d} vector-effect="non-scaling-stroke"/>`);
  for (let y = 0; y <= room.d; y += 10) grid.push(html`<line class=${y % 100 ? 'grid1' : 'grid2'} x1="0" y1=${y} x2=${room.w} y2=${y} vector-effect="non-scaling-stroke"/>`);

  const openings = [];
  for (const w of room.windows || []) {
    const op = drag && drag.id === w.id ? { ...w, off: drag.off } : w;
    const W = wallOf(room, op.wall);
    openings.push(html`<g class=${'opening' + (selId === 'o:' + w.id ? ' sel' : '')} onPointerDown=${(e) => onDownOpening(e, 'windows', w)}>
      <polygon class="win" points=${rectPoly(W, op.off, op.off + op.width, -T, 0)}/>
      <line class="win-l" x1=${P(W, op.off, -T / 2)[0]} y1=${P(W, op.off, -T / 2)[1]} x2=${P(W, op.off + op.width, -T / 2)[0]} y2=${P(W, op.off + op.width, -T / 2)[1]} vector-effect="non-scaling-stroke"/>
      <text class="dimtxt" x=${P(W, op.off + op.width / 2, -T - 14)[0]} y=${P(W, op.off + op.width / 2, -T - 14)[1]} font-size=${fs * 0.85}>прозорец ${op.width}</text>
    </g>`);
  }
  for (const d of room.doors || []) {
    const op = drag && drag.id === d.id ? { ...d, off: drag.off } : d;
    const W = wallOf(room, op.wall);
    const hingeL = op.hinge !== 'r';
    const ht = hingeL ? op.off : op.off + op.width, dir = hingeL ? 1 : -1;
    const s0 = op.out ? -T : 0, sg = op.out ? -1 : 1; // навън: дъгата е от другата страна на стената
    const arc = [P(W, ht, s0)];
    for (let k = 0; k <= 12; k++) { const th = (k / 12) * Math.PI / 2; arc.push(P(W, ht + dir * op.width * Math.cos(th), s0 + sg * op.width * Math.sin(th))); }
    const leaf = P(W, ht, s0 + sg * op.width), hp = P(W, ht, s0);
    openings.push(html`<g class=${'opening' + (selId === 'o:' + d.id ? ' sel' : '')} onPointerDown=${(e) => onDownOpening(e, 'doors', d)}>
      <polygon class="door-gap" points=${rectPoly(W, op.off, op.off + op.width, -T - 0.5, 0.5)}/>
      ${op.open ? html`<line class="pass-l" x1=${P(W, op.off, -T)[0]} y1=${P(W, op.off, -T)[1]} x2=${P(W, op.off, 0)[0]} y2=${P(W, op.off, 0)[1]} vector-effect="non-scaling-stroke"/><line class="pass-l" x1=${P(W, op.off + op.width, -T)[0]} y1=${P(W, op.off + op.width, -T)[1]} x2=${P(W, op.off + op.width, 0)[0]} y2=${P(W, op.off + op.width, 0)[1]} vector-effect="non-scaling-stroke"/>`
        : html`<polygon class="door-arc" points=${pts(arc)} vector-effect="non-scaling-stroke"/>
      <line class="door-leaf" x1=${hp[0]} y1=${hp[1]} x2=${leaf[0]} y2=${leaf[1]} vector-effect="non-scaling-stroke"/>`}
      <text class="dimtxt" x=${P(W, op.off + op.width / 2, -T - 14)[0]} y=${P(W, op.off + op.width / 2, -T - 14)[1]} font-size=${fs * 0.85}>${op.open ? 'проход' : 'врата'} ${op.width}</text>
    </g>`);
  }

  // врати и прозорци на съседа в общата стена: виждат се и тук
  for (const f of fops) {
    const W = wallOf(room, f.wall); if (!W) continue;
    if (f.kind === 'window') { openings.push(html`<g class="opening foreign"><title>${'Прозорец от ' + f.from}</title>
      <polygon class="win" points=${rectPoly(W, f.off, f.off + f.width, -T, 0)}/>
      <line class="win-l" x1=${P(W, f.off, -T / 2)[0]} y1=${P(W, f.off, -T / 2)[1]} x2=${P(W, f.off + f.width, -T / 2)[0]} y2=${P(W, f.off + f.width, -T / 2)[1]} vector-effect="non-scaling-stroke"/></g>`); continue; }
    const hl = f.hinge !== 'r', ht = hl ? f.off : f.off + f.width, dir = hl ? 1 : -1, s0 = f.out ? -T : 0, sg = f.out ? -1 : 1;
    const arc = [P(W, ht, s0)]; for (let k = 0; k <= 12; k++) { const th = (k / 12) * Math.PI / 2; arc.push(P(W, ht + dir * f.width * Math.cos(th), s0 + sg * f.width * Math.sin(th))); }
    openings.push(html`<g class="opening foreign"><title>${(f.open ? 'Проход към ' : 'Врата към ') + f.from}</title>
      <polygon class="door-gap" points=${rectPoly(W, f.off, f.off + f.width, -T - 0.5, 0.5)}/>
      ${!f.open && !f.out ? html`<polygon class="door-arc" points=${pts(arc)} vector-effect="non-scaling-stroke"/>` : null}
      <text class="dimtxt" x=${P(W, f.off + f.width / 2, -T - 14)[0]} y=${P(W, f.off + f.width / 2, -T - 14)[1]} font-size=${fs * 0.8}>към ${f.from}</text></g>`);
  }
  const furn = items.map((it0) => {
    const it = drag && drag.id === it0.id ? { ...it0, x: drag.x, y: drag.y } : it0;
    const e = eff(it), f = footprint(it), sel = selId === it.id;
    const fl = flagged[it.id];
    const name = e.name || '';
    const maxChars = Math.max(3, Math.floor(f.w / (fs * 0.62)));
    const label = name.length > maxChars ? name.slice(0, maxChars - 1) + '…' : name;
    const showLabel = f.d > fs * 1.4;
    return html`<g class=${'fur' + (isMounted(it) ? ' mnt' : '') + (sel ? ' sel' : '') + (fl === 'bad' ? ' badf' : fl === 'wa' ? ' waf' : '') + (drag && drag.id === it.id ? ' drag' : '')}
        transform=${`translate(${it.x || 0},${it.y || 0})`} onPointerDown=${(ev) => onDownItem(ev, it0)}>
      ${sel ? html`<rect class="selbox" x="-8" y="-8" width=${f.w + 16} height=${f.d + 16} rx="12" vector-effect="non-scaling-stroke"/>` : null}
      ${(() => { const r = ((it.rot || 0) % 360 + 360) % 360, i = 5; const L = r === 0 ? [i, f.d - i, f.w - i, f.d - i] : r === 90 ? [i, i, i, f.d - i] : r === 180 ? [i, i, f.w - i, i] : [f.w - i, i, f.w - i, f.d - i];
        return html`<line class="front" x1=${L[0]} y1=${L[1]} x2=${L[2]} y2=${L[3]} vector-effect="non-scaling-stroke"/>`; })()}
      <rect class="b" x="0" y="0" width=${f.w} height=${f.d} rx=${Math.min(10, f.w / 4, f.d / 4)} vector-effect="non-scaling-stroke"/>
      ${showLabel ? html`<text x=${f.w / 2} y=${f.d / 2 - (sel ? fs * 0.6 : 0)} font-size=${fs}>${label}</text>` : null}
      ${sel ? html`<text class="sz" x=${f.w / 2} y=${f.d / 2 + (showLabel ? fs * 0.75 : 0)} font-size=${fs * 0.85}>${Math.round(f.w)} × ${Math.round(f.d)} см</text>` : null}
    </g>`;
  });

  const dimY = -T - 42, dimX = -T - 42;
  const selItem = items.find((i) => i.id === selId);
  return html`<svg class=${'plan' + (edit ? ' editing' : '')} ref=${svgRef} viewBox=${`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      onPointerDown=${onDownBg} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp} role="img" aria-label=${`План на ${room.name}`}>
    ${nbrs.map((o) => { const q = lay[o.id], P0 = pts(roomPoly(o)), fs2 = fs * 1.05;
      const its = doc.items.filter((i) => i.roomId === o.id && i.placed && i.cat !== 'material' && i.cat !== 'work' && !isMounted(i));
      return html`<g class="nbr" data-nbr=${o.id} transform=${`translate(${q.x - me0.x},${q.y - me0.y})`}><title>${'Отвори ' + o.name}</title>
        <polygon class="wall" points=${P0} stroke-width=${2 * T} stroke-linejoin="miter" stroke-miterlimit="3"/>
        <polygon class="nbr-floor" points=${P0}/>
        ${(o.doors || []).map((d) => seg(o, d, 'door-gap'))}${(o.windows || []).map((w) => seg(o, w, 'win-l'))}
        ${its.map((it) => { const f = footprint(it); return html`<rect class="nbr-fur" x=${it.x || 0} y=${it.y || 0} width=${f.w} height=${f.d} rx="3"/>`; })}
        <text class="nbr-name" x=${o.w / 2} y=${o.d / 2} font-size=${Math.min(fs2 * 1.3, o.w / Math.max(4, o.name.length * 0.65))}>${o.name}</text>
      </g>`; })}
    <g class="myroom" transform=${mv ? `translate(${mv.dx},${mv.dy})` : ''}>
    <defs><clipPath id=${'clip-' + room.id}><polygon points=${poly}/></clipPath></defs>
    <polygon class="wall" points=${poly} stroke-width=${2 * T} stroke-linejoin="miter" stroke-miterlimit="3"/>
    <polygon class="floor" points=${poly}/>
    ${fin.floor ? html`<defs>${finPattern('fin-' + room.id, fin.floor, colOf(fin.floor))}</defs><polygon points=${poly} fill=${`url(#fin-${room.id})`} opacity="0.9"/>` : null}
    <g opacity=${fin.floor ? 0.3 : 1} clip-path=${`url(#clip-${room.id})`}>${grid}</g>
    ${room.slope ? (() => { // скосен таван: щриховка до ниската стена, линия на 1,5 м и покривните прозорци
      const W = wallOf(room, room.slope.wall), run = slopeRun(room), H = Number(room.h) || 260, low = Number(room.slope.low) || 0;
      const ts = roomPoly(room).map(([x, y]) => (x - W.o[0]) * W.a[0] + (y - W.o[1]) * W.a[1]), t0 = Math.min(...ts) - 5, t1 = Math.max(...ts) + 5;
      const d15 = low < 150 && H > 150 ? (run * (150 - low)) / (H - low) : null, mid = P(W, (t0 + t1) / 2, Math.min(run, 60) / 2);
      return html`<g clip-path=${`url(#clip-${room.id})`} pointer-events="none">
        <defs><pattern id=${'hatch-' + room.id} patternUnits="userSpaceOnUse" width="16" height="16" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="16" stroke="#7a6a52" stroke-opacity="0.35" stroke-width="5"/></pattern></defs>
        <polygon points=${rectPoly(W, t0, t1, 0, run)} fill=${`url(#hatch-${room.id})`}/>
        <line x1=${P(W, t0, run)[0]} y1=${P(W, t0, run)[1]} x2=${P(W, t1, run)[0]} y2=${P(W, t1, run)[1]} class="slope-l" vector-effect="non-scaling-stroke"/>
        ${d15 != null ? html`<line x1=${P(W, t0, d15)[0]} y1=${P(W, t0, d15)[1]} x2=${P(W, t1, d15)[0]} y2=${P(W, t1, d15)[1]} class="slope-l s15" vector-effect="non-scaling-stroke"/>` : null}
        ${(room.roofWins || []).map((rw) => html`<polygon class="roofwin" points=${rectPoly(W, Number(rw.off) || 0, (Number(rw.off) || 0) + (Number(rw.width) || 78), Number(rw.at) || 0, (Number(rw.at) || 0) + (Number(rw.len) || 118))} vector-effect="non-scaling-stroke"/>`)}
        <text class="dimtxt" x=${mid[0]} y=${mid[1]} font-size=${fs * 0.85}>скос ${num(low / 100, 2)} → ${num(H / 100, 2)} м${d15 != null ? ' · пунктир: 1,5 м' : ''}</text>
      </g>`; })() : null}
    ${fin.walls ? html`<polygon class="wfin" points=${poly} clip-path=${`url(#clip-${room.id})`} stroke=${colOf(fin.walls)}><title>Стени: ${fin.walls.name}</title></polygon>` : null}
    ${openings}
    ${furn}
    <g style=${edit ? 'display:none' : ''}>
      <line class="dimline" x1="0" y1=${dimY} x2=${room.w} y2=${dimY} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1="0" y1=${dimY - 8} x2="0" y2=${dimY + 8} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${room.w} y1=${dimY - 8} x2=${room.w} y2=${dimY + 8} vector-effect="non-scaling-stroke"/>
      <text class="dimtxt" x=${room.w / 2} y=${dimY - fs * 0.9} font-size=${fs}>${num(room.w / 100, 2)} м</text>
      <line class="dimline" x1=${dimX} y1="0" x2=${dimX} y2=${room.d} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${dimX - 8} y1="0" x2=${dimX + 8} y2="0" vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${dimX - 8} y1=${room.d} x2=${dimX + 8} y2=${room.d} vector-effect="non-scaling-stroke"/>
      <text class="dimtxt" x=${dimX - fs * 0.9} y=${room.d / 2} font-size=${fs} transform=${`rotate(-90 ${dimX - fs * 0.9} ${room.d / 2})`}>${num(room.d / 100, 2)} м</text>
    </g>
    </g>
    ${edit ? (() => { const ws = roomWalls(room), PP = roomPoly(room), hr = 9 / pxPerCm; return html`<g class="shape-ed">
      ${ws.map((W, i) => { const m = P(W, W.len / 2, 0), lb = P(W, W.len / 2, -T - (Math.abs(W.n[0]) > 0.5 ? fs * 0.4 : fs * 1.1)), on = ssel && ssel.t === 'w' && ssel.k === i;
        return html`<g>
          <line class=${'sh-wall' + (on ? ' on' : '')} x1=${W.o[0]} y1=${W.o[1]} x2=${W.o[0] + W.a[0] * W.len} y2=${W.o[1] + W.a[1] * W.len} stroke-width=${2 * T + 6} onPointerDown=${(e) => onDownWall(e, i, W)}><title>Влачи стената</title></line>
          <text class=${'sh-len' + (on ? ' on' : '')} x=${lb[0]} y=${lb[1]} font-size=${fs} text-anchor=${-W.n[0] > 0.5 ? 'start' : -W.n[0] < -0.5 ? 'end' : 'middle'} onPointerDown=${(e) => { e.stopPropagation(); setSsel({ t: 'w', k: i }); }}>${Math.round(W.len)} см</text>
          ${W.len > 60 ? html`<g class="sh-plus" onPointerDown=${(e) => { e.stopPropagation(); onShape((r) => { insertVertex(r, i, m); }); setSsel({ t: 'v', k: i + 1 }); }}><circle cx=${m[0]} cy=${m[1]} r=${hr * 0.85}/><path d=${`M${m[0] - hr * 0.45} ${m[1]}H${m[0] + hr * 0.45}M${m[0]} ${m[1] - hr * 0.45}V${m[1] + hr * 0.45}`}/><title>Добави ъгъл тук</title></g>` : null}
        </g>`; })}
      ${PP.map((p, k) => html`<circle class=${'sh-v' + (ssel && ssel.t === 'v' && ssel.k === k ? ' on' : '')} cx=${p[0]} cy=${p[1]} r=${hr} onPointerDown=${(e) => onDownVtx(e, k)}><title>Влачи ъгъла</title></circle>`)}
    </g>`; })() : null}
  </svg>
  ${edit ? (() => { const ws = roomWalls(room), sw = ssel && ssel.t === 'w' ? ws[ssel.k] : null; return html`<div class="itbar shapebar noprint">
    <button class=${'sw' + (ortho ? ' on' : '')} onClick=${() => setOrtho(!ortho)} aria-label="Прави ъгли"></button><span class="itbar-l" style="display:inline">Прави ъгли</span>
    ${nbrs.length ? html`<button class=${'sw' + (linked ? ' on' : '')} onClick=${() => setLinked(!linked)} aria-label="Общите стени се местят заедно"></button><span class="itbar-l" style="display:inline" title="Когато местиш стена, обща със съседна стая, и нейната стена се мести">Обща стена заедно</span>` : null}
    ${sw ? html`<span class="itbar-l" style="display:inline">Стена ${ssel.k + 1}:</span><div style="width:110px"><${NumIn} value=${Math.round(sw.len)} min=${20} suf="см" onChange=${(v) => { const k = ssel.k; onShape((r) => { r.poly = setWallLen(r.poly, k, v); }); }}/></div>` : null}
    ${ssel && ssel.t === 'v' && roomPoly(room).length > 3 ? html`<button class="btn sm" onClick=${() => { const k = ssel.k; onShape((r) => { removeVertex(r, k); }); setSsel(null); }}>${I.trash()} Махни ъгъла</button>` : null}
    <button class="btn sm pri" onClick=${() => onShapeEdit(false)}>Готово</button>
  </div>
  <div class="shape-hint noprint">Влачи кръгчетата (ъглите) или самите стени. Влачи пода, за да наместиш цялата стая спрямо съседните (залепва за стените им). „+“ добавя ъгъл. Цъкни на дължина, за да я въведеш точно. Мебелите остават на място.</div>`; })() : null}
  ${selItem && !readOnly && !edit ? html`<div class="itbar noprint">
    <button class="btn sm" onClick=${() => onRotate(selItem.id)} title="Завърти на 90° (клавиш R)">${I.rot()} Завърти</button>
    <span class="itbar-l">До стена:</span>
    ${[['n', '↑'], ['e', '→'], ['s', '↓'], ['w', '←']].map(([k, a]) => html`<button class="btn sm icon" onClick=${() => onWall(selItem.id, k)} title=${'Гърбом към ' + { n: 'горната', e: 'дясната', s: 'долната', w: 'лявата' }[k] + ' стена'}>${a}</button>`)}
    <button class="btn sm icon danger" onClick=${() => onDelete(selItem.id)} title="Изтрий">${I.trash()}</button>
    <button class="btn sm mob-only" onClick=${onDetails}>Детайли</button>
  </div>` : null}
  <div class="zoom noprint">
    <button class="btn icon" onClick=${() => zoomAt(1 / 1.25, vb.x + vb.w / 2, vb.y + vb.h / 2)} aria-label="Приближи">${I.zin()}</button>
    <button class="btn icon" onClick=${() => zoomAt(1.25, vb.x + vb.w / 2, vb.y + vb.h / 2)} aria-label="Отдалечи">${I.zout()}</button>
    <button class="btn icon" onClick=${fit} aria-label="Цялата стая">${I.fit()}</button>
  </div>`;
}

// шарка на пода: дъски или плочки в реален размер (см)
function finPattern(id, f, c) {
  const ln = { 'vector-effect': 'non-scaling-stroke' };
  if (f.pat === 'wood') return html`<pattern id=${id} patternUnits="userSpaceOnUse" width="240" height="40">
    <rect width="240" height="40" fill=${c}/><rect y="20" width="240" height="20" fill="#000" fill-opacity="0.05"/>
    <path d="M0 20H240M0 40H240M0 0V20M120 0V20M60 20V40M180 20V40" stroke="#3a2814" stroke-opacity="0.45" stroke-width="1" fill="none" ...${ln}/></pattern>`;
  if (f.pat === 'tile') return html`<pattern id=${id} patternUnits="userSpaceOnUse" width=${f.tw} height=${f.td}>
    <rect width=${f.tw} height=${f.td} fill=${c}/>
    <path d=${`M0 0H${f.tw}M0 0V${f.td}`} stroke="#000" stroke-opacity="0.22" stroke-width="1.2" fill="none" ...${ln}/></pattern>`;
  return html`<pattern id=${id} patternUnits="userSpaceOnUse" width="10" height="10"><rect width="10" height="10" fill=${c}/></pattern>`;
}
