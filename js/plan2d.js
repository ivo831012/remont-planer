// 2D скица на стаята в мащаб: стени, врати, прозорци, мебели с влачене.
import { html, useState, useEffect, useRef, useMemo } from '../vendor/preact-htm.js';
import { eff, footprint, num, roomFinishes, isMounted, wallOf, roomPoly, slopeRun } from './model.js?v=2611281948';
import { imageColor } from './imgcolor.js?v=2611281948';
import { I } from './ui.js?v=2611281948';

const T = 14; // дебелина на стената, см
const SNAP = 5;
const P = (W, t, s) => [W.o[0] + W.a[0] * t + W.n[0] * s, W.o[1] + W.a[1] * t + W.n[1] * s];
const pts = (arr) => arr.map((p) => p.join(',')).join(' ');

function rectPoly(W, t0, t1, s0, s1) { return pts([P(W, t0, s0), P(W, t1, s0), P(W, t1, s1), P(W, t0, s1)]); }

export function Plan2D({ doc, room, selId, onSelect, onPatchItem, onPatchOpening, readOnly, flagged, onRotate, onWall, onDelete, onDetails }) {
  const svgRef = useRef(null);
  const [vb, setVb] = useState(null);
  const [pxPerCm, setPx] = useState(1);
  const [drag, setDrag] = useState(null); // {id, x, y}
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  const fit = () => {
    const m = 75, el = svgRef.current;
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
  // покрития (под, стени) от материалите в стаята
  const fin = roomFinishes(doc, room);
  const [imgC, setImgC] = useState({});
  useEffect(() => { for (const f of [fin.floor, fin.walls]) if (f && !f.sure && f.img && !(f.img in imgC)) imageColor(f.img).then((c) => setImgC((o) => ({ ...o, [f.img]: c }))); }, [fin.floor && fin.floor.img, fin.walls && fin.walls.img]);
  const colOf = (f) => (f ? (!f.sure && imgC[f.img]) || f.color : null);

  const onDownItem = (e, it) => {
    e.stopPropagation();
    onSelect(it.id);
    if (readOnly) return;
    pointers.current.set(e.pointerId, e);
    svgRef.current.setPointerCapture(e.pointerId);
    const [x, y] = toCm(e);
    gesture.current = { type: 'item', id: it.id, sx: x, sy: y, ox: Number(it.x) || 0, oy: Number(it.y) || 0, moved: false, f: footprint(it) };
  };
  const onDownOpening = (e, kind, op) => {
    e.stopPropagation();
    onSelect('o:' + op.id);
    if (readOnly) return;
    svgRef.current.setPointerCapture(e.pointerId);
    const [x, y] = toCm(e);
    gesture.current = { type: 'op', kind, id: op.id, sx: x, sy: y, off: op.off, wall: op.wall, width: op.width };
  };
  const onDownBg = (e) => {
    pointers.current.set(e.pointerId, e);
    svgRef.current.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: 'pinch', d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), vb };
      return;
    }
    gesture.current = { type: 'pan', cx: e.clientX, cy: e.clientY, vb, moved: false };
  };
  const onMove = (e) => {
    const g = gesture.current; if (!g) return;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, e);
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
    if (g.type === 'pan' && !g.moved) onSelect('room');
    setDrag(null);
  };

  if (!vb) return html`<svg class="plan" ref=${svgRef}></svg>`;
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
    const arc = [P(W, ht, 0)];
    for (let k = 0; k <= 12; k++) { const th = (k / 12) * Math.PI / 2; arc.push(P(W, ht + dir * op.width * Math.cos(th), op.width * Math.sin(th))); }
    const leaf = P(W, ht, op.width), hp = P(W, ht, 0);
    openings.push(html`<g class=${'opening' + (selId === 'o:' + d.id ? ' sel' : '')} onPointerDown=${(e) => onDownOpening(e, 'doors', d)}>
      <polygon class="door-gap" points=${rectPoly(W, op.off, op.off + op.width, -T - 0.5, 0.5)}/>
      ${op.open ? html`<line class="pass-l" x1=${P(W, op.off, -T)[0]} y1=${P(W, op.off, -T)[1]} x2=${P(W, op.off, 0)[0]} y2=${P(W, op.off, 0)[1]} vector-effect="non-scaling-stroke"/><line class="pass-l" x1=${P(W, op.off + op.width, -T)[0]} y1=${P(W, op.off + op.width, -T)[1]} x2=${P(W, op.off + op.width, 0)[0]} y2=${P(W, op.off + op.width, 0)[1]} vector-effect="non-scaling-stroke"/>`
        : html`<polygon class="door-arc" points=${pts(arc)} vector-effect="non-scaling-stroke"/>
      <line class="door-leaf" x1=${hp[0]} y1=${hp[1]} x2=${leaf[0]} y2=${leaf[1]} vector-effect="non-scaling-stroke"/>`}
      <text class="dimtxt" x=${P(W, op.off + op.width / 2, -T - 14)[0]} y=${P(W, op.off + op.width / 2, -T - 14)[1]} font-size=${fs * 0.85}>${op.open ? 'проход' : 'врата'} ${op.width}</text>
    </g>`);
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
  return html`<svg class="plan" ref=${svgRef} viewBox=${`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      onPointerDown=${onDownBg} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp} role="img" aria-label=${`План на ${room.name}`}>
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
    <g>
      <line class="dimline" x1="0" y1=${dimY} x2=${room.w} y2=${dimY} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1="0" y1=${dimY - 8} x2="0" y2=${dimY + 8} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${room.w} y1=${dimY - 8} x2=${room.w} y2=${dimY + 8} vector-effect="non-scaling-stroke"/>
      <text class="dimtxt" x=${room.w / 2} y=${dimY - fs * 0.9} font-size=${fs}>${num(room.w / 100, 2)} м</text>
      <line class="dimline" x1=${dimX} y1="0" x2=${dimX} y2=${room.d} vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${dimX - 8} y1="0" x2=${dimX + 8} y2="0" vector-effect="non-scaling-stroke"/>
      <line class="dimline" x1=${dimX - 8} y1=${room.d} x2=${dimX + 8} y2=${room.d} vector-effect="non-scaling-stroke"/>
      <text class="dimtxt" x=${dimX - fs * 0.9} y=${room.d / 2} font-size=${fs} transform=${`rotate(-90 ${dimX - fs * 0.9} ${room.d / 2})`}>${num(room.d / 100, 2)} м</text>
    </g>
  </svg>
  ${selItem && !readOnly ? html`<div class="itbar noprint">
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
