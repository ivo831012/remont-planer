// Сканиране на касови бележки: разпознаване на текста в браузъра (Tesseract.js, без ключове и без сървър),
// разчитане на редовете с цени и свързване с позициите от проекта.
import { html, useState } from '../vendor/preact-htm.js';
import * as B from './backend.js?v=2611291309';
import { uid, eff, effQty, newItem, num, money, todayStr } from './model.js?v=2611291309';
import { I, Modal, toast, NumIn } from './ui.js?v=2611291309';

const OCR = new URL('../vendor/ocr/', import.meta.url).href;
let workerP = null;
async function getWorker(onProgress) {
  if (!workerP) workerP = (async () => {
    const T = (await import(OCR + 'tesseract.esm.min.js')).default;
    return T.createWorker(['bul', 'eng'], 1, {
      workerPath: OCR + 'worker.min.js', corePath: OCR, langPath: OCR.replace(/\/$/, ''), workerBlobURL: false,
      logger: (m) => getWorker.cb && getWorker.cb(m),
    });
  })().catch((e) => { workerP = null; throw e; });
  getWorker.cb = onProgress;
  return workerP;
}

// сиво, по-контрастно и в разумен размер: по-бързо и по-точно разпознаване
async function prep(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Снимката не може да се отвори.')); i.src = url; });
    const k = Math.min(2.5, 1800 / Math.max(img.width, 1));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { let v = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]; v = Math.max(0, Math.min(255, (v - 128) * 1.5 + 140)); p[i] = p[i + 1] = p[i + 2] = v; }
    g.putImageData(d, 0, 0);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

// текстът от схема на имота, с местата на редовете (за имената и площите на стаите)
export async function ocrCanvas(c, onProgress) {
  const w = await getWorker(onProgress);
  await w.setParameters({ tessedit_pageseg_mode: '11' }); // разпръснат текст (надписи по плана)
  let data; try { ({ data } = await w.recognize(c)); } finally { await w.setParameters({ tessedit_pageseg_mode: '3' }); }
  return (data.lines || []).map((l) => ({ text: (l.text || '').trim(), x0: l.bbox.x0, y0: l.bbox.y0, x1: l.bbox.x1, y1: l.bbox.y1, words: (l.words || []).map((x) => ({ text: x.text, x0: x.bbox.x0, y0: x.bbox.y0, x1: x.bbox.x1, y1: x.bbox.y1 })) }));
}

export async function ocrImage(file, onProgress) {
  const w = await getWorker(onProgress);
  const { data } = await w.recognize(await prep(file));
  return data.text || '';
}

// ---------------- разчитане на текста ----------------
const N = (s) => Number(String(s).replace(/\s/g, '').replace(',', '.'));
const PRICE = /(-?\d{1,6}[.,]\d{2})(?!\d)/g;
const QTY = /(\d+(?:[.,]\d{1,3})?)\s*[xхXХ×*]\s*(\d+[.,]\d{2})(?!\d)/;
const TOTAL = /(ОБЩ[АО]?\s*СУМ|^\s*СУМА|TOTAL|ВСИЧКО|ЗА\s*ПЛАЩАНЕ|ОБЩО)/i;
const SKIP = /(?<!\p{L})(ДДС|ЗДДС|В\s*БРОЙ|РЕСТО|КАРТА|ПЛАТЕН[ОА]?|ПОЛУЧЕН[ОА]?|ЕИК|БУЛСТАТ|ИН\s*ПО|ФП|КАСИЕР|ОПЕРАТОР|ОПЕР|БОН|СЛУЖЕБ\p{L}*|ФИСКАЛ\p{L}*|ГРУПА|VISA|MASTERCARD|MAESTRO|ПОС|POS|ВЪРНАТ\p{L}*|КУРС|ЕКВИВАЛЕНТ|ТЕЛ|АДРЕС|ЛЕВА?)(?!\p{L})/iu;
const STORES = [['Praktiker', /praktiker|практикер/i], ['Mr. Bricolage', /bricolage|бриколаж/i], ['JYSK', /jysk|джиск/i], ['IKEA', /ikea|икеа/i],
  ['Технополис', /technopolis|технополис/i], ['Техномаркет', /technomarket|техномаркет/i], ['Зора', /(?<!\p{L})(zora|зора)(?!\p{L})/iu], ['METRO', /(?<!\p{L})(metro|метро)(?!\p{L})/iu],
  ['Kaufland', /kaufland|кауфланд/i], ['Lidl', /(?<!\p{L})(lidl|лидл)(?!\p{L})/iu], ['Billa', /(?<!\p{L})(billa|била)(?!\p{L})/iu], ['HomeMax', /home\s*max|хоум\s*макс/i],
  ['Masterhaus', /masterhaus|мастерхаус/i], ['Baumax', /baumax|баумакс/i], ['Мебели Виденов', /виденов|videnov/i], ['Aiko', /(?<!\p{L})(aiko|айко)(?!\p{L})/iu], ['eMAG', /emag|емаг/i]];

export function parseReceipt(text) {
  const raw = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let store = ''; for (const [n, re] of STORES) if (re.test(text)) { store = n; break; }
  if (!store) store = (raw.find((l) => /[A-Za-zА-Яа-я]{3}/.test(l) && !/\d{4,}/.test(l)) || '').replace(/["„“”]/g, '').slice(0, 40);
  const dm = text.match(/\b(\d{1,2})[.\-/](\d{1,2})[.\-/](20\d{2}|\d{2})\b/);
  let date = todayStr();
  if (dm) { const y = dm[3].length === 2 ? '20' + dm[3] : dm[3]; const dt = `${y}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`; if (!isNaN(new Date(dt + 'T12:00:00'))) date = dt; }
  let total = 0, pendQty = null; const lines = [];
  for (const l0 of raw) {
    const l = l0.replace(/-?\d+[.,]\d{2}\s*(лв|bgn)\.?/giu, ' ').trim(); // двойното показване в левове
    const prices = [...l.matchAll(PRICE)].map((m) => m[1]);
    if (TOTAL.test(l)) { if (prices.length && !total) total = N(prices[prices.length - 1]); continue; }
    if (SKIP.test(l)) continue;
    const q = l.match(QTY);
    const letters = l.replace(QTY, '').replace(PRICE, '').replace(/[^A-Za-zА-Яа-я]/g, '');
    if (q && letters.length < 3) { pendQty = { qty: N(q[1]), unit: N(q[2]) }; continue; } // ред само с „2 x 14.99“
    if (!prices.length || letters.length < 3) continue;
    const sum = N(prices[prices.length - 1]);
    if (sum < 0) { const last = lines[lines.length - 1]; if (last) last.sum = Math.max(0, +(last.sum + sum).toFixed(2)); continue; } // отстъпка
    let name = l.replace(QTY, ' ').replace(PRICE, ' ').replace(/\s[АБВГABГ*#]\s*$/i, ' ').replace(/^[^A-Za-zА-Яа-я0-9]+|[^A-Za-zА-Яа-я0-9)]+$/g, '').replace(/\s+/g, ' ').trim();
    if (name.length < 2) continue;
    const qq = q ? { qty: N(q[1]), unit: N(q[2]) } : pendQty;
    const qty = qq && qq.qty > 0 && Math.abs(qq.qty * qq.unit - sum) < 0.06 ? qq.qty : 1;
    lines.push({ name, qty, sum });
    pendQty = null;
  }
  const sumLines = +lines.reduce((a, x) => a + x.sum, 0).toFixed(2);
  return { store, date, total: total || sumLines, sumLines, lines };
}

// ---------------- свързване с позициите ----------------
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-zа-я0-9 ]+/g, ' ').split(' ').filter((w) => w.length >= 3).map((w) => w.slice(0, 4));
export function matchScore(a, b) {
  const A = norm(a), Bt = norm(b); if (!A.length || !Bt.length) return 0;
  let hit = 0; for (const w of A) if (Bt.includes(w)) hit++;
  return (2 * hit) / (A.length + Bt.length);
}
const guessCat = (n) => (/(хладил|фурн|пералн|съдомиял|прахосм|телевиз|бойлер|климат|аспиратор|микровълн|котлон)/i.test(n) ? 'appliance'
  : /(диван|маса|стол|шкаф|легло|матрак|гардероб|рафт|бюро|фотьойл|скрин)/i.test(n) ? 'furniture' : 'material');

export function ReceiptModal({ doc, mut, pid, room, onClose }) {
  const [step, setStep] = useState('pick'), [prog, setProg] = useState({ s: '', p: 0 });
  const [file, setFile] = useState(null), [r, setR] = useState(null), [text, setText] = useState(''), [rows, setRows] = useState([]);
  const items = doc.items;
  const run = async (f) => {
    if (!f) return; setFile(f); setStep('busy'); setProg({ s: 'Зареждам разпознаването…', p: 0 });
    try {
      const t = await ocrImage(f, (m) => setProg({ s: m.status === 'recognizing text' ? 'Чета бележката…' : 'Зареждам разпознаването (само първия път)…', p: m.progress || 0 }));
      const res = parseReceipt(t); setText(t); setR(res);
      setRows(res.lines.map((l) => {
        let best = null, bs = 0;
        for (const it of items) { const s = matchScore(l.name, eff(it).name); if (s > bs) { bs = s; best = it; } }
        return { ...l, on: true, link: best && bs >= 0.34 ? best.id : '' };
      }));
      setStep('rows');
    } catch (e) { toast('Разпознаването не тръгна: ' + e.message, 6000); setStep('pick'); }
  };
  const S = (i, p) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const save = async () => {
    const sel = rows.filter((x) => x.on && x.sum > 0); setStep('saving');
    let photo = {}; try { photo = await B.uploadPhoto(pid, file); } catch (e) { /* без снимка */ }
    const rid = uid();
    mut((d) => {
      for (const x of sel) {
        if (x.link) {
          const it = d.items.find((i) => i.id === x.link); if (!it) continue;
          const unit = +(x.sum / (x.qty > 1 ? x.qty : effQty(it, d) || 1)).toFixed(2);
          const tgt = it.variants && it.variants.length ? it.variants[Math.min(it.vi || 0, it.variants.length - 1)] : it;
          tgt.price = unit; if (!tgt.store && r.store) tgt.store = r.store;
          it.priceHistory = [...(it.priceHistory || []), { t: r.date, p: unit }].slice(-30);
          it.status = 'delivered'; it.orderedAt = it.orderedAt || r.date; it.receipt = rid;
        } else {
          d.items.push(newItem({ roomId: room ? room.id : null, cat: guessCat(x.name), name: x.name, store: r.store, price: +(x.sum / (x.qty || 1)).toFixed(2), qty: x.qty || 1,
            status: 'delivered', orderedAt: r.date, receipt: rid, priceHistory: [{ t: r.date, p: +(x.sum / (x.qty || 1)).toFixed(2) }] }));
        }
      }
      d.receipts = d.receipts || [];
      d.receipts.push({ id: rid, t: r.date, store: r.store, total: r.total, n: sel.length, ...photo });
    });
    const upd = sel.filter((x) => x.link).length;
    toast(`Записах ${sel.length} реда: ${upd} обновени, ${sel.length - upd} нови. Отбелязани са като купени.`, 4500);
    onClose();
  };
  const selSum = +rows.filter((x) => x.on).reduce((a, x) => a + (Number(x.sum) || 0), 0).toFixed(2);
  const footer = step === 'rows' ? html`<button class="btn" onClick=${() => setStep('pick')}>Друга снимка</button><button class="btn pri" disabled=${!rows.some((x) => x.on)} onClick=${save}>Запиши</button>`
    : html`<button class="btn" onClick=${onClose}>Затвори</button>`;
  return html`<${Modal} title="Касова бележка" wide onClose=${onClose} footer=${footer}>
    ${step === 'pick' ? html`<span class="mu" style="font-size:13px">Снимай бележката отгоре, изправена и при добра светлина. Текстът се разчита тук, в браузъра. Снимката не се праща никъде освен в твоя проект.</span>
      <div class="actions"><label class="btn pri" style="cursor:pointer">${I.cam()} Снимай бележката<input type="file" accept="image/*" capture="environment" class="sr" onChange=${(e) => run(e.target.files[0])}/></label>
        <label class="btn" style="cursor:pointer">Избери снимка<input type="file" accept="image/*" class="sr" onChange=${(e) => run(e.target.files[0])}/></label></div>` : null}
    ${step === 'busy' || step === 'saving' ? html`<div style="display:grid;gap:8px"><span>${step === 'saving' ? 'Записвам…' : prog.s}</span><div class="rc-bar"><i style=${{ width: Math.round((step === 'saving' ? 1 : prog.p) * 100) + '%' }}></i></div></div>` : null}
    ${step === 'rows' && r ? html`
      <div class="grid2"><label class="fld"><span>Магазин</span><input class="in" value=${r.store} onInput=${(e) => setR({ ...r, store: e.target.value })}/></label>
        <label class="fld"><span>Дата</span><input class="in" type="date" value=${r.date} onInput=${(e) => setR({ ...r, date: e.target.value })}/></label></div>
      ${!rows.length ? html`<div class="err" style="font-size:13px">Не намерих редове с цени. Опитай с по-ясна снимка, отблизо и без сенки.</div>` : html`
        <div class="rc-l">${rows.map((x, i) => html`<div class=${'rc-r' + (x.on ? '' : ' off')}>
          <button class=${'ck' + (x.on ? ' on' : '')} onClick=${() => S(i, { on: !x.on })} aria-label="Включи">${x.on ? I.check() : null}</button>
          <div class="rc-m"><input class="in sm" value=${x.name} onInput=${(e) => S(i, { name: e.target.value })}/>
            <select class="in sm" value=${x.link} onChange=${(e) => S(i, { link: e.target.value })}>
              <option value="">+ нова позиция${room ? ' в ' + room.name : ''}</option>
              ${items.map((it) => html`<option value=${it.id}>${eff(it).name}${it.roomId ? ' · ' + ((doc.rooms.find((q) => q.id === it.roomId) || {}).name || '') : ''}</option>`)}
            </select></div>
          <div style="width:120px;flex:none;display:grid;gap:2px"><${NumIn} cls="in sm" value=${x.sum} min=${0} suf=${doc.currency} onChange=${(v) => S(i, { sum: v })}/>${x.qty > 1 ? html`<small class="mu">${num(x.qty, 2)} × ${num(x.sum / x.qty, 2)}</small>` : null}
            ${(() => { const it = x.link && items.find((q) => q.id === x.link); if (!it) return null; const n = effQty(it, doc) || 1, unit = x.sum / (x.qty > 1 ? x.qty : n); return Math.abs(unit * n - x.sum) > 0.05 ? html`<small class="mu" title="Цената за единица идва от бележката, а количеството от проекта">в бюджета: ${num(n, 1)} ${it.unit} × ${num(unit, 2)} = ${money(unit * n, doc)}</small>` : null; })()}</div>
        </div>`)}</div>`}
      <div class="row"><span class="grow mu" style="font-size:12.5px">Избрано ${money(selSum, doc)}${r.total ? ` · по бележката ${money(r.total, doc)}` : ''}${r.total && Math.abs(r.total - selSum) > 0.05 ? ' · провери редовете' : ''}</span></div>
      <details><summary class="mu" style="font-size:12.5px;cursor:pointer">Разпознат текст</summary><pre class="offer-pre" style="max-height:200px;overflow:auto">${text}</pre></details>
      <span class="mu" style="font-size:12px">Свързаните позиции получават цената от бележката и стават „Доставено“. Останалите се добавят като нови.</span>` : null}
  <//>`;
}

// списък на сканираните бележки (в „Пазаруване“)
export function Receipts({ doc, mut, canEdit, hp, pid, room }) {
  const [modal, setModal] = useState(false), [open, setOpen] = useState(false);
  const list = (doc.receipts || []).slice().sort((a, b) => (b.t || '').localeCompare(a.t || ''));
  const total = list.reduce((a, x) => a + (Number(x.total) || 0), 0);
  const show = async (x) => { try { const u = await B.photoUrl(x); const w = window.open(); if (w) w.document.write(`<img src="${u}" style="max-width:100%">`); } catch (e) { toast(e.message); } };
  return html`<div class="box" style="gap:6px">
    <div class="box-h"><span class="row" style="gap:7px">${I.receipt()} Касови бележки${list.length ? html` <span class="mu" style="font-weight:500">· ${list.length}${!hp ? ' · ' + money(total, doc) : ''}</span>` : null}</span>
      <span class="row" style="gap:6px">${list.length ? html`<button class="btn sm ghost" onClick=${() => setOpen(!open)}>${open ? 'Скрий' : 'Покажи'}</button>` : null}
      ${canEdit ? html`<button class="btn sm pri" onClick=${() => setModal(true)}>${I.cam()} Сканирай</button>` : null}</span></div>
    ${!list.length ? html`<span class="mu" style="font-size:12.5px">Снимай бележката от магазина. Редовете с цени се разчитат сами и обновяват бюджета.</span>` : null}
    ${open ? list.map((x) => html`<div class="row" style="font-size:13px"><span class="grow">${new Date((x.t || todayStr()) + 'T12:00:00').toLocaleDateString('bg-BG')} · ${x.store || 'магазин'} · ${x.n} реда</span>
      ${!hp ? html`<b class="num">${money(Number(x.total) || 0, doc)}</b>` : null}
      ${x.src || x.path ? html`<button class="btn sm ghost" onClick=${() => show(x)}>Снимка</button>` : null}
      ${canEdit ? html`<button class="btn sm ghost icon" aria-label="Махни" onClick=${() => { if (confirm('Да махна ли бележката от списъка? Позициите остават.')) mut((d) => { d.receipts = (d.receipts || []).filter((y) => y.id !== x.id); B.deletePhoto(x).catch(() => {}); }); }}>${I.x()}</button>` : null}</div>`) : null}
    ${modal ? html`<${ReceiptModal} doc=${doc} mut=${mut} pid=${pid} room=${room} onClose=${() => setModal(false)}/>` : null}
  </div>`;
}
