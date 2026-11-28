// Импорт на схема на имота (снимка или PDF): разпознаване на стаите, мащаб и ръчна корекция.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { Modal, I, NumIn, TextIn, toast } from './ui.js';
import { num } from './model.js';
import * as B from './backend.js';

async function fileToCanvas(file) {
  const c = document.createElement('canvas');
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    if (!window.pdfjsLib) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/pdf.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.js';
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const v0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: Math.min(3, 1800 / Math.max(v0.width, v0.height)) });
    c.width = vp.width; c.height = vp.height;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return c;
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Файлът не е снимка или PDF.')); i.src = url; });
  const k = Math.min(1, 1800 / Math.max(img.width, img.height));
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c;
}

// Маска на стените: тъмни, безцветни и дебели линии (тънките размерни линии, текстът и мебелите отпадат).
export function wallMask(src, S, thr, thick) {
  const w = Math.round(src.width * S), h = Math.round(src.height * S);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  let m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    const l = 0.3 * r + 0.59 * g + 0.11 * b, sat = Math.max(r, g, b) - Math.min(r, g, b);
    m[i] = l < thr && sat < 60 ? 1 : 0;
  }
  // плътност на тъмното в квадрат около всеки пиксел: стените са плътни, линиите и текстът не са
  if (thick > 0) {
    const r = thick + 1, W1 = w + 1, I = new Uint32Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += m[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
    const d = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      const sum = I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0];
      if (sum / ((x1 - x0) * (y1 - y0)) > 0.5) d[y * w + x] = 1;
    }
    // разширяване обратно до истинската дебелина на стената
    const o = new Uint8Array(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x]) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w && m[yy * w + xx]) o[yy * w + xx] = 1; }
    m = o;
  }
  return { m, w, h };
}

// Ъгъл на завъртане на чертежа: всички линии в CAD план са завъртени заедно,
// затова търсим ъгъла, при който проекциите на тъмните пиксели са най-остри.
function skewAngle(src) {
  const S = Math.min(1, 800 / Math.max(src.width, src.height));
  const { m, w, h } = wallMask(src, S, 150, 0);
  const pts = []; for (let i = 0; i < w * h; i++) if (m[i]) pts.push(i % w, (i / w) | 0);
  if (pts.length < 200) return 0;
  const D = w + h, hy = new Float32Array(2 * D + 2), hx = new Float32Array(2 * D + 2);
  const score = (a) => {
    const t = (a * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t);
    hy.fill(0); hx.fill(0);
    for (let k = 0; k < pts.length; k += 2) { const x = pts[k], y = pts[k + 1]; hy[Math.round(-x * sn + y * cs) + D]++; hx[Math.round(x * cs + y * sn) + D]++; }
    let sc = 0; for (let i = 0; i < hy.length; i++) sc += hy[i] * hy[i] + hx[i] * hx[i];
    return sc;
  };
  let best = 0, bs = -1;
  for (let a = -30; a <= 30; a += 1) { const sc = score(a); if (sc > bs) { bs = sc; best = a; } }
  const c0 = best;
  for (let a = c0 - 1; a <= c0 + 1; a += 0.1) { const sc = score(a); if (sc > bs) { bs = sc; best = a; } }
  return Math.round(best * 10) / 10;
}

export function rotateCanvas(src, deg) {
  if (!deg) return src;
  const t = (deg * Math.PI) / 180, cs = Math.abs(Math.cos(t)), sn = Math.abs(Math.sin(t));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * cs + src.height * sn); c.height = Math.round(src.width * sn + src.height * cs);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(-t); ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
export { skewAngle };

// Намира затворени светли области (стаи), оградени от стени.
export function detectRooms(src, close = 4, thick = 2, thr = 175) {
  const S = Math.min(1, 1000 / Math.max(src.width, src.height));
  let { m: wall, w, h } = wallMask(src, S, thr, thick);
  for (let pass = 0; pass < close; pass++) {
    const nw = new Uint8Array(wall);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!wall[i] && (wall[i - 1] || wall[i + 1] || wall[i - w] || wall[i + w])) nw[i] = 1; }
    wall = nw;
  }
  const lab = new Int32Array(w * h); let n = 0; const regs = [];
  const stack = new Int32Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (wall[s] || lab[s]) continue;
    n++; let sp = 0; stack[sp++] = s; lab[s] = n;
    let cnt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, edge = false;
    while (sp) {
      const i = stack[--sp]; const x = i % w, y = (i / w) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      if (x > 0 && !wall[i - 1] && !lab[i - 1]) { lab[i - 1] = n; stack[sp++] = i - 1; }
      if (x < w - 1 && !wall[i + 1] && !lab[i + 1]) { lab[i + 1] = n; stack[sp++] = i + 1; }
      if (y > 0 && !wall[i - w] && !lab[i - w]) { lab[i - w] = n; stack[sp++] = i - w; }
      if (y < h - 1 && !wall[i + w] && !lab[i + w]) { lab[i + w] = n; stack[sp++] = i + w; }
    }
    const bw = x1 - x0 + 1 + 2 * close, bh = y1 - y0 + 1 + 2 * close;
    const fill = cnt / ((x1 - x0 + 1) * (y1 - y0 + 1));
    if (!edge && cnt > w * h * 0.002 && cnt < w * h * 0.5 && fill > 0.45 && Math.min(bw, bh) > Math.max(w, h) * 0.025)
      regs.push({ x: (x0 - close) / S, y: (y0 - close) / S, w: bw / S, h: bh / S, px: (cnt + 2 * close * (bw + bh)) / (S * S) });
  }
  regs.sort((a, b) => a.y - b.y || a.x - b.x);
  return regs;
}

const NAMES = ['Хол', 'Кухня', 'Спалня', 'Детска', 'Баня', 'Тоалетна', 'Коридор', 'Антре', 'Тераса', 'Килер', 'Кабинет'];

export function ImportModal({ onClose, onAdd }) {
  const [orig, setOrig] = useState(null);
  const [angle, setAngle] = useState(0);
  const [canvas, setCanvas] = useState(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [sel, setSel] = useState(null);
  const [close, setClose] = useState(4);
  const [scale, setScale] = useState(null); // см на пиксел
  const [calMode, setCalMode] = useState('area');
  const [calVal, setCalVal] = useState(0);
  const [mode, setMode] = useState('select');
  const [draft, setDraft] = useState(null);
  const [over, setOver] = useState(false);
  const boxRef = useRef(null), cvRef = useRef(null), gest = useRef(null);
  const [disp, setDisp] = useState(1);

  const detect = (c, cl) => detectRooms(c, cl, 0).map((r, i) => ({ ...r, id: Math.random(), name: `Стая ${i + 1}`, on: true }));
  const apply = (c, cl, keep) => { setCanvas(c); const regs = detect(c, cl); setRooms([...(keep || []), ...regs]); setSel(regs[0] ? regs[0].id : null); return regs; };

  const load = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const c = await fileToCanvas(file);
      const a = skewAngle(c);
      setOrig(c); setAngle(a); setScale(null);
      const regs = apply(rotateCanvas(c, a), close);
      if (!regs.length) { setMode('draw'); toast('Не открих стаи автоматично. Начертай ги или пробвай „Разчети с AI“.', 4500); }
    } catch (e) { toast(e.message || 'Файлът не може да се отвори.'); }
    setBusy(false);
  };
  const reRotate = (a) => { setAngle(a); apply(rotateCanvas(orig, a), close, rooms.filter((r) => r.manual)); };
  const redetect = (v) => { setClose(v); apply(canvas, v, rooms.filter((r) => r.manual)); };

  const runAI = async () => {
    setAiBusy(true);
    try {
      const res = await B.analyzePlan(canvas);
      const W = canvas.width, H = canvas.height;
      const list = (res.rooms || []).filter((r) => r.box && r.width_cm > 0 && r.depth_cm > 0).map((r) => {
        const x = Math.max(0, Math.min(r.box.x0, r.box.x1)) * W, y = Math.max(0, Math.min(r.box.y0, r.box.y1)) * H;
        const w = Math.abs(r.box.x1 - r.box.x0) * W, h = Math.abs(r.box.y1 - r.box.y0) * H;
        let rw = r.width_cm, rd = r.depth_cm;
        if ((w > h) !== (rw > rd) && Math.abs(w - h) > 0.15 * Math.max(w, h)) [rw, rd] = [rd, rw];
        return { id: Math.random(), x, y, w, h, name: r.name, on: !/балкон|тераса|лоджия/i.test(r.name), realW: Math.round(rw), realD: Math.round(rd), area: r.area_m2, ai: true };
      });
      if (!list.length) throw new Error('AI не намери стаи. Очертай ги ръчно.');
      const ks = list.map((r) => r.realW / Math.max(1, r.w)).sort((a, b) => a - b);
      setScale(ks[Math.floor(ks.length / 2)]);
      setRooms(list); setSel(list[0].id); setMode('select');
      toast(`Разчетох ${list.length} помещения. Провери имената и размерите.`, 4500);
    } catch (e) { toast(e.message, 6000); }
    setAiBusy(false);
  };

  useEffect(() => {
    if (!canvas || !boxRef.current) return;
    const fitIt = () => {
      const bw = boxRef.current.clientWidth, bh = boxRef.current.clientHeight || 400;
      const k = Math.min(bw / canvas.width, bh / canvas.height);
      setDisp(k);
      const cv = cvRef.current; cv.width = canvas.width; cv.height = canvas.height;
      cv.style.width = canvas.width * k + 'px'; cv.style.height = canvas.height * k + 'px';
      cv.getContext('2d').drawImage(canvas, 0, 0);
    };
    fitIt();
    const ro = new ResizeObserver(fitIt); ro.observe(boxRef.current); return () => ro.disconnect();
  }, [canvas]);

  const patch = (id, p) => setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const toImg = (e) => { const r = cvRef.current.getBoundingClientRect(); return [(e.clientX - r.left) / disp, (e.clientY - r.top) / disp]; };
  const HS = 14 / disp; // зона на хващане на ъгъл
  const onDown = (e) => {
    const [x, y] = toImg(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mode === 'draw') { setDraft({ x0: x, y0: y, x1: x, y1: y }); return; }
    const cur = rooms.find((r) => r.id === sel);
    if (cur) {
      const cx = Math.abs(x - cur.x) < HS ? 'l' : Math.abs(x - cur.x - cur.w) < HS ? 'r' : '';
      const cy = Math.abs(y - cur.y) < HS ? 't' : Math.abs(y - cur.y - cur.h) < HS ? 'b' : '';
      if (cx && cy) { gest.current = { kind: cy + cx, id: cur.id, x, y, r: { ...cur } }; return; }
    }
    const hit = [...rooms].reverse().find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (hit) { setSel(hit.id); gest.current = { kind: 'move', id: hit.id, x, y, r: { ...hit } }; }
  };
  const onMove = (e) => {
    const [x, y] = toImg(e);
    if (draft) { setDraft({ ...draft, x1: x, y1: y }); return; }
    const g = gest.current; if (!g) return;
    const dx = x - g.x, dy = y - g.y, r = g.r;
    if (g.kind === 'move') { patch(g.id, { x: r.x + dx, y: r.y + dy }); return; }
    const p = { x: r.x, y: r.y, w: r.w, h: r.h };
    if (g.kind.includes('l')) { p.x = r.x + dx; p.w = r.w - dx; } if (g.kind.includes('r')) p.w = r.w + dx;
    if (g.kind.includes('t')) { p.y = r.y + dy; p.h = r.h - dy; } if (g.kind.includes('b')) p.h = r.h + dy;
    if (p.w > 8 && p.h > 8) patch(g.id, { ...p, px: undefined, realW: undefined, realD: undefined });
  };
  const onUp = () => {
    gest.current = null;
    if (!draft) return;
    const r = { x: Math.min(draft.x0, draft.x1), y: Math.min(draft.y0, draft.y1), w: Math.abs(draft.x1 - draft.x0), h: Math.abs(draft.y1 - draft.y0) };
    setDraft(null);
    if (r.w < 10 || r.h < 10) return;
    const id = Math.random();
    setRooms((rs) => [...rs, { ...r, id, name: `Стая ${rs.length + 1}`, on: true, manual: true }]);
    setSel(id); setMode('select');
  };

  const selRoom = rooms.find((r) => r.id === sel);
  const calibrate = (v, m = calMode) => {
    setCalVal(v);
    if (!selRoom || !(v > 0)) return;
    if (m === 'w') setScale((v * 100) / selRoom.w);
    else setScale(Math.sqrt((v * 10000) / (selRoom.w * selRoom.h)));
  };
  const realOf = (r) => (r.realW ? { w: r.realW, d: r.realD } : scale ? { w: r.w * scale, d: r.h * scale } : null);
  const sz = (r) => { const q = realOf(r); return q ? `${num(q.w / 100, 2)} × ${num(q.d / 100, 2)} м · ${num((q.w * q.d) / 10000, 1)} м²` : 'задай мащаб'; };
  const chosen = rooms.filter((r) => r.on);

  const add = () => {
    if (chosen.some((r) => !realOf(r))) { toast('Първо задай мащаба: избери стая и въведи площта или ширината ѝ.'); return; }
    const r5 = (v) => Math.max(50, Math.round(v / 5) * 5);
    const k = scale || 1;
    onAdd(chosen.map((r) => { const q = realOf(r); return { name: r.name, w: r5(q.w), d: r5(q.d), planX: Math.round(r.x * k), planY: Math.round(r.y * k) }; }));
  };

  if (!canvas) return html`<${Modal} title="Качи схема на имота" onClose=${onClose}>
    <p class="mu" style="margin:0">Снимка или PDF на плана. Ще изправя чертежа, ще потърся стаите и ще сметна размерите, след като ми кажеш площта или ширината на една стая.</p>
    <label class=${'drop' + (over ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)}
      onDrop=${(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files[0]); }}>
      ${I.upload()}<b style="color:var(--fg)">${busy ? 'Обработвам…' : 'Избери файл или го пусни тук'}</b><span>JPG, PNG или PDF. Най-добре изрязан само около жилището.</span>
      <input type="file" accept="image/*,application/pdf" class="sr" onChange=${(e) => load(e.target.files[0])}/>
    </label>
  <//>`;

  return html`<${Modal} title="Стаи от схемата" onClose=${onClose} wide footer=${html`
      <button class="btn" onClick=${() => { setCanvas(null); setOrig(null); setRooms([]); setScale(null); }}>Друг файл</button>
      <button class="btn pri" onClick=${add} disabled=${!chosen.length}>Добави ${chosen.length} ${chosen.length === 1 ? 'стая' : 'стаи'}</button>`}>
    <div class="imp">
      <div class="imp-c" ref=${boxRef}>
        <canvas ref=${cvRef}></canvas>
        <svg style=${`width:${canvas.width * disp}px;height:${canvas.height * disp}px;cursor:${mode === 'draw' ? 'crosshair' : 'default'}`} viewBox=${`0 0 ${canvas.width} ${canvas.height}`}
          onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp} onPointerCancel=${onUp}>
          ${rooms.map((r) => html`<rect class=${'room' + (r.id === sel ? ' on' : '') + (r.on ? '' : ' off')} x=${r.x} y=${r.y} width=${r.w} height=${r.h} vector-effect="non-scaling-stroke"/>`)}
          ${rooms.map((r) => html`<text x=${r.x + r.w / 2} y=${r.y + r.h / 2} text-anchor="middle" dominant-baseline="central" font-size=${13 / disp} font-weight="800" fill="#1D2620" paint-order="stroke" stroke="#fff" stroke-width=${4 / disp} pointer-events="none">${r.name}</text>`)}
          ${selRoom ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => html`<circle cx=${selRoom.x + a * selRoom.w} cy=${selRoom.y + b * selRoom.h} r=${6 / disp} fill="#fff" stroke="var(--ac)" stroke-width=${2.5 / disp} pointer-events="none"/>`) : null}
          ${draft ? html`<rect class="room on" x=${Math.min(draft.x0, draft.x1)} y=${Math.min(draft.y0, draft.y1)} width=${Math.abs(draft.x1 - draft.x0)} height=${Math.abs(draft.y1 - draft.y0)} vector-effect="non-scaling-stroke"/>` : null}
        </svg>
      </div>
      <div class="imp-list">
        ${B.cloud ? html`<button class="btn pri" onClick=${runAI} disabled=${aiBusy}>${aiBusy ? 'Разчитам… (до минута)' : '✨ Разчети с AI (имена и размери)'}</button>` : null}
        <div class="box">
          <div class="box-h">1. Мащаб</div>
          ${selRoom && !selRoom.realW ? html`
            <div class="chips"><button class=${'chip' + (calMode === 'area' ? ' on' : '')} onClick=${() => { setCalMode('area'); calibrate(calVal, 'area'); }}>по площ</button><button class=${'chip' + (calMode === 'w' ? ' on' : '')} onClick=${() => { setCalMode('w'); calibrate(calVal, 'w'); }}>по ширина</button></div>
            <label class="fld"><span>${calMode === 'area' ? `Площ на „${selRoom.name}“ (пише на плана)` : `Ширина на „${selRoom.name}“ (хоризонтално)`}</span><${NumIn} value=${calVal || ''} onChange=${(v) => calibrate(v)} suf=${calMode === 'area' ? 'м²' : 'м'} placeholder=${calMode === 'area' ? 'напр. 29,6' : 'напр. 5,33'}/></label>`
            : selRoom ? html`<span class="mu" style="font-size:12.5px">Размерите на тази стая са разчетени от плана.</span>` : html`<span class="mu">Избери стая на схемата.</span>`}
          ${scale ? html`<span class="ok" style="font-size:12.5px;font-weight:600">Мащабът е зададен.</span>` : null}
        </div>
        <div class="box">
          <div class="box-h">2. Стаи <button class=${'chip' + (mode === 'draw' ? ' on' : '')} onClick=${() => setMode(mode === 'draw' ? 'select' : 'draw')}>${mode === 'draw' ? 'Чертая…' : '+ Начертай'}</button></div>
          <span class="mu" style="font-size:12px">Влачи стая, за да я преместиш, или ъгъла ѝ, за да я оразмериш.</span>
          ${rooms.length === 0 ? html`<span class="mu">Няма стаи. Натисни „Начертай“ и очертай стая върху схемата.</span>` : null}
          ${rooms.map((r) => html`<div class=${'imp-r' + (r.id === sel ? ' on' : '')} onClick=${() => setSel(r.id)}>
            <button class=${'ck' + (r.on ? ' on' : '')} onClick=${(e) => { e.stopPropagation(); patch(r.id, { on: !r.on }); }} aria-label="Включи">${r.on ? I.check() : null}</button>
            <div style="display:grid;gap:3px;min-width:0"><${TextIn} cls="in sm" value=${r.name} onChange=${(v) => patch(r.id, { name: v })}/><small class="mu">${sz(r)}</small></div>
            <button class="btn ghost sm icon" onClick=${(e) => { e.stopPropagation(); setRooms((rs) => rs.filter((x) => x.id !== r.id)); }} aria-label="Махни">${I.trash()}</button>
          </div>`)}
        </div>
        <details class="box"><summary style="cursor:pointer;font-weight:700">Настройки на разпознаването</summary>
          <label class="fld"><span>Завъртане на чертежа: ${num(angle, 1)}°</span><input type="range" min="-30" max="30" step="0.5" value=${angle} onChange=${(e) => reRotate(+e.target.value)}/></label>
          <label class="fld"><span>Ако стаи са слети, увеличи (затваря вратите)</span><input type="range" min="0" max="14" value=${close} onChange=${(e) => redetect(+e.target.value)}/></label>
        </details>
      </div>
    </div>
  <//>`;
}
