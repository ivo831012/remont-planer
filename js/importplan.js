// Импорт на схема на имота (снимка или PDF): разпознаване на стаите, мащаб и ръчна корекция.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { Modal, I, NumIn, TextIn, toast } from './ui.js';
import { num } from './model.js';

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

// Намира затворени светли области (стаи), оградени от тъмни линии (стени).
function detectRooms(src, close = 4, thr = 120) {
  const S = Math.min(1, 900 / Math.max(src.width, src.height));
  const w = Math.round(src.width * S), h = Math.round(src.height * S);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.drawImage(src, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  let wall = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const l = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]; wall[i] = l < thr ? 1 : 0; }
  // разширяване на стените, за да се затворят малки пролуки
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
    if (!edge && cnt > w * h * 0.004 && cnt < w * h * 0.6 && fill > 0.55 && Math.min(bw, bh) > Math.max(w, h) * 0.04)
      regs.push({ x: (x0 - close) / S, y: (y0 - close) / S, w: bw / S, h: bh / S, area: cnt });
  }
  regs.sort((a, b) => a.y - b.y || a.x - b.x);
  return regs;
}

const NAMES = ['Хол', 'Кухня', 'Спалня', 'Детска', 'Баня', 'Тоалетна', 'Коридор', 'Антре', 'Тераса', 'Килер', 'Кабинет'];

export function ImportModal({ onClose, onAdd }) {
  const [canvas, setCanvas] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rooms, setRooms] = useState([]);
  const [sel, setSel] = useState(null);
  const [close, setClose] = useState(4);
  const [scale, setScale] = useState(null); // см на пиксел
  const [calW, setCalW] = useState(0);
  const [mode, setMode] = useState('select');
  const [draft, setDraft] = useState(null);
  const [over, setOver] = useState(false);
  const boxRef = useRef(null), cvRef = useRef(null), fileRef = useRef(null);
  const [disp, setDisp] = useState(1);

  const load = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const c = await fileToCanvas(file);
      setCanvas(c);
      const regs = detectRooms(c, close);
      setRooms(regs.map((r, i) => ({ ...r, id: i + 1, name: NAMES[i] || `Стая ${i + 1}`, on: true })));
      setSel(regs.length ? 1 : null);
      if (!regs.length) { setMode('draw'); toast('Не открих стаи автоматично. Начертай ги с пръст или мишка.', 4500); }
    } catch (e) { toast(e.message || 'Файлът не може да се отвори.'); }
    setBusy(false);
  };

  const redetect = (v) => {
    setClose(v);
    if (!canvas) return;
    const regs = detectRooms(canvas, v);
    setRooms((old) => [...old.filter((r) => r.manual), ...regs.map((r, i) => ({ ...r, id: 1000 + i + Math.random(), name: NAMES[i] || `Стая ${i + 1}`, on: true }))]);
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

  const toImg = (e) => { const r = cvRef.current.getBoundingClientRect(); return [(e.clientX - r.left) / disp, (e.clientY - r.top) / disp]; };
  const onDown = (e) => { if (mode !== 'draw') return; e.currentTarget.setPointerCapture(e.pointerId); const [x, y] = toImg(e); setDraft({ x0: x, y0: y, x1: x, y1: y }); };
  const onMove = (e) => { if (!draft) return; const [x, y] = toImg(e); setDraft({ ...draft, x1: x, y1: y }); };
  const onUp = () => {
    if (!draft) return;
    const r = { x: Math.min(draft.x0, draft.x1), y: Math.min(draft.y0, draft.y1), w: Math.abs(draft.x1 - draft.x0), h: Math.abs(draft.y1 - draft.y0) };
    setDraft(null);
    if (r.w < 10 || r.h < 10) return;
    const id = Date.now();
    setRooms((rs) => [...rs, { ...r, id, name: NAMES[rs.length] || `Стая ${rs.length + 1}`, on: true, manual: true }]);
    setSel(id); setMode('select');
  };

  const selRoom = rooms.find((r) => r.id === sel);
  const applyCal = (v) => { setCalW(v); if (selRoom && v > 0) setScale((v * 100) / selRoom.w); };
  const sz = (r) => (scale ? `${num((r.w * scale) / 100, 2)} × ${num((r.h * scale) / 100, 2)} м` : 'размер след мащаб');
  const patch = (id, p) => setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const chosen = rooms.filter((r) => r.on);

  const add = () => {
    if (!scale) { toast('Първо въведи реалната ширина на една стая, за да знам мащаба.'); return; }
    const r5 = (v) => Math.max(50, Math.round(v / 5) * 5);
    onAdd(chosen.map((r) => ({ name: r.name, w: r5(r.w * scale), d: r5(r.h * scale), planX: Math.round(r.x * scale), planY: Math.round(r.y * scale) })));
  };

  if (!canvas) return html`<${Modal} title="Качи схема на имота" onClose=${onClose}>
    <p class="mu" style="margin:0">Снимка или PDF на плана. Ще потърся стаите сам, после ти ги поправяш и казваш реалния размер на една стена, за да сметна останалите.</p>
    <label class=${'drop' + (over ? ' over' : '')} onDragOver=${(e) => { e.preventDefault(); setOver(true); }} onDragLeave=${() => setOver(false)}
      onDrop=${(e) => { e.preventDefault(); setOver(false); load(e.dataTransfer.files[0]); }}>
      ${I.upload()}<b style="color:var(--fg)">${busy ? 'Обработвам…' : 'Избери файл или го пусни тук'}</b><span>JPG, PNG или PDF</span>
      <input ref=${fileRef} type="file" accept="image/*,application/pdf" class="sr" onChange=${(e) => load(e.target.files[0])}/>
    </label>
  <//>`;

  return html`<${Modal} title="Стаи от схемата" onClose=${onClose} wide footer=${html`
      <button class="btn" onClick=${() => { setCanvas(null); setRooms([]); setScale(null); }}>Друг файл</button>
      <button class="btn pri" onClick=${add} disabled=${!chosen.length}>Добави ${chosen.length} ${chosen.length === 1 ? 'стая' : 'стаи'}</button>`}>
    <div class="imp">
      <div class="imp-c" ref=${boxRef}>
        <canvas ref=${cvRef}></canvas>
        <svg style=${`width:${canvas.width * disp}px;height:${canvas.height * disp}px;cursor:${mode === 'draw' ? 'crosshair' : 'default'}`} viewBox=${`0 0 ${canvas.width} ${canvas.height}`}
          onPointerDown=${onDown} onPointerMove=${onMove} onPointerUp=${onUp}>
          ${rooms.map((r) => html`<rect class=${'room' + (r.id === sel ? ' on' : '') + (r.on ? '' : ' off')} x=${r.x} y=${r.y} width=${r.w} height=${r.h} vector-effect="non-scaling-stroke"
            onPointerDown=${(e) => { if (mode === 'select') { e.stopPropagation(); setSel(r.id); } }}/>`)}
          ${draft ? html`<rect class="room on" x=${Math.min(draft.x0, draft.x1)} y=${Math.min(draft.y0, draft.y1)} width=${Math.abs(draft.x1 - draft.x0)} height=${Math.abs(draft.y1 - draft.y0)} vector-effect="non-scaling-stroke"/>` : null}
        </svg>
      </div>
      <div class="imp-list">
        <div class="box">
          <div class="box-h">1. Мащаб</div>
          ${selRoom ? html`<label class="fld"><span>Реална ширина на „${selRoom.name}“ (хоризонтално)</span><${NumIn} value=${calW || ''} onChange=${applyCal} suf="м" placeholder="напр. 4,2"/></label>`
            : html`<span class="mu">Избери стая на схемата.</span>`}
          ${scale ? html`<span class="ok" style="font-size:12.5px;font-weight:600">Мащабът е зададен. Всички размери са сметнати.</span>` : null}
        </div>
        <div class="box">
          <div class="box-h">2. Стаи <span class="row"><button class=${'chip' + (mode === 'draw' ? ' on' : '')} onClick=${() => setMode(mode === 'draw' ? 'select' : 'draw')}>${mode === 'draw' ? 'Чертая…' : '+ Начертай'}</button></span></div>
          <label class="fld"><span>Ако стаи са слети, увеличи (затваря вратите)</span><input type="range" min="0" max="14" value=${close} onChange=${(e) => redetect(+e.target.value)}/></label>
          ${rooms.length === 0 ? html`<span class="mu">Няма стаи. Натисни „Начертай“ и очертай стая върху схемата.</span>` : null}
          ${rooms.map((r) => html`<div class=${'imp-r' + (r.id === sel ? ' on' : '')} onClick=${() => setSel(r.id)}>
            <button class=${'ck' + (r.on ? ' on' : '')} onClick=${(e) => { e.stopPropagation(); patch(r.id, { on: !r.on }); }} aria-label="Включи">${r.on ? I.check() : null}</button>
            <div style="display:grid;gap:3px;min-width:0"><${TextIn} cls="in sm" value=${r.name} onChange=${(v) => patch(r.id, { name: v })}/><small class="mu">${sz(r)}</small></div>
            <button class="btn ghost sm icon" onClick=${(e) => { e.stopPropagation(); setRooms((rs) => rs.filter((x) => x.id !== r.id)); }} aria-label="Махни">${I.trash()}</button>
          </div>`)}
        </div>
        <p class="mu" style="margin:0;font-size:12px">Разпознаването е ориентировъчно. Размерите после се поправят във всяка стая, а вратите и прозорците се добавят там.</p>
      </div>
    </div>
  <//>`;
}
