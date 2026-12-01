// Следене на цените: проверка на линковете към магазините (сама, веднъж на ден) и известия при промяна.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { eff, money, todayStr, uid } from './model.js?v=2612011548';
import { I } from './ui.js?v=2612011548';

export const CHECK_EVERY_H = 20; // проверка най-много веднъж на ~ден
const MAX_ALERTS = 60;

export const watched = (doc) => doc.items.filter((i) => i.watch !== false && eff(i).url);
export const isDue = (doc) => { const at = doc.priceCheck && Date.parse(doc.priceCheck.at); return !at || Date.now() - at > CHECK_EVERY_H * 3600e3; };

// Проверява всички следени позиции (по 3 наведнъж). Връща { [itemId]: цена } и списък с неуспелите.
export async function checkPrices(doc, fetchProduct) {
  const list = watched(doc), res = {}, failed = [];
  let i = 0;
  const worker = async () => {
    while (i < list.length) {
      const it = list[i++];
      try { const r = await fetchProduct(eff(it).url); if (r && r.price) res[it.id] = r.price; else failed.push(it.id); } catch { failed.push(it.id); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return { res, failed, total: list.length };
}

// Записва новите цени в проекта и добавя известие за всяка промяна. Връща промените.
export function applyPrices(d, res, failed, total, src = 'app') {
  const changes = [];
  for (const it of d.items) {
    const p = res[it.id]; if (!p) continue;
    const e = eff(it), old = Number(e.price) || 0;
    const tgt = it.variants && it.variants.length ? it.variants[Math.min(it.vi || 0, it.variants.length - 1)] : it;
    const h = it.priceHistory || [];
    if (Math.abs(p - old) >= 0.01) {
      tgt.price = p;
      if (old > 0) changes.push({ id: uid(), t: new Date().toISOString(), item: it.id, name: e.name, store: e.store || '', old, p });
    }
    if (!h.length || h[h.length - 1].p !== p) it.priceHistory = [...h.filter((x) => x.t !== todayStr()), { t: todayStr(), p }].slice(-30); // точка само при промяна
  }
  if (changes.length) d.priceAlerts = [...changes, ...(d.priceAlerts || [])].slice(0, MAX_ALERTS);
  d.priceCheck = { at: new Date().toISOString(), ok: Object.keys(res).length, total, failed, src };
  return changes;
}

// Известия, записани от проверката в облака (докато приложението е затворено)
export function applyServerAlerts(d, rows) {
  const changes = [];
  for (const r of rows) {
    const it = d.items.find((i) => i.id === r.item_id); if (!it) continue;
    const tgt = it.variants && it.variants.length ? it.variants[Math.min(it.vi || 0, it.variants.length - 1)] : it;
    const p = Number(r.new_price), old = Number(r.old_price), day = String(r.created_at).slice(0, 10);
    tgt.price = p;
    it.priceHistory = [...(it.priceHistory || []).filter((x) => x.t !== day), { t: day, p }].sort((a, b) => (a.t < b.t ? -1 : 1)).slice(-30);
    changes.push({ id: 's' + r.id, t: r.created_at, item: it.id, name: r.name || eff(it).name, store: eff(it).store || '', old, p });
  }
  if (changes.length) {
    const have = new Set((d.priceAlerts || []).map((a) => a.id));
    d.priceAlerts = [...changes.filter((c) => !have.has(c.id)), ...(d.priceAlerts || [])].sort((a, b) => (a.t < b.t ? 1 : -1)).slice(0, MAX_ALERTS);
  }
  return changes;
}

export function summary(changes, doc) {
  const dn = changes.filter((c) => c.p < c.old), up = changes.filter((c) => c.p > c.old);
  const parts = [];
  if (dn.length) parts.push(`${dn.length} ${dn.length === 1 ? 'поевтиня' : 'поевтиняха'}`);
  if (up.length) parts.push(`${up.length} ${up.length === 1 ? 'поскъпна' : 'поскъпнаха'}`);
  if (changes.length === 1) { const c = changes[0]; return `${c.name} ${c.p < c.old ? 'поевтиня' : 'поскъпна'}: ${money(c.old, doc)} → ${money(c.p, doc)}.`; }
  return `Цени: ${parts.join(', ')}.`;
}

// ---------- Прочетени известия (на това устройство) ----------
const seenKey = (pid) => 'rp.pwseen.' + pid;
export const getSeen = (pid) => { try { return localStorage.getItem(seenKey(pid)) || ''; } catch { return ''; } };
const setSeen = (pid, t) => { try { localStorage.setItem(seenKey(pid), t); } catch { /* */ } };

const ago = (t) => {
  const d = Math.floor((Date.now() - Date.parse(t)) / 864e5);
  if (d <= 0) { const h = Math.floor((Date.now() - Date.parse(t)) / 36e5); return h <= 0 ? 'току-що' : `преди ${h} ч`; }
  return d === 1 ? 'вчера' : `преди ${d} дни`;
};

// Бутон с камбанка за цените и падащ списък с всички промени
export function PriceBell({ doc, pid, busy, canCheck, onCheck, onOpen, onClear }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeenS] = useState(() => getSeen(pid));
  const ref = useRef(null);
  const alerts = doc.priceAlerts || [];
  const unseen = alerts.filter((a) => a.t > seen);
  useEffect(() => {
    if (!open) return;
    const f = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const k = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', f); addEventListener('keydown', k);
    return () => { document.removeEventListener('pointerdown', f); removeEventListener('keydown', k); };
  }, [open]);
  const toggle = () => { if (!open && alerts.length) { setSeen(pid, alerts[0].t); } setOpen(!open); if (open) setSeenS(getSeen(pid)); };
  const close = () => { setOpen(false); setSeenS(getSeen(pid)); };
  const pc = doc.priceCheck, n = watched(doc).length;
  const failed = pc && pc.failed ? pc.failed.map((id) => doc.items.find((i) => i.id === id)).filter(Boolean) : [];

  return html`<div class="pw" ref=${ref}>
    <button class=${'btn ghost icon pw-b' + (unseen.length ? ' has' : '')} onClick=${toggle} title="Промени в цените" aria-label=${'Промени в цените' + (unseen.length ? ` (${unseen.length} нови)` : '')} aria-expanded=${open}>
      ${I.tag()}${unseen.length ? html`<i class="pw-n">${unseen.length > 9 ? '9+' : unseen.length}</i>` : null}
    </button>
    ${open ? html`<div class="pw-pop" role="dialog" aria-label="Промени в цените">
      <div class="pw-h"><b>Промени в цените</b>
        <span class="mu">${n ? `Следя ${n} ${n === 1 ? 'позиция' : 'позиции'} всеки ден` : 'Няма позиции с линк към магазин'}</span></div>
      <div class="pw-l">
        ${alerts.length ? alerts.map((a) => { const dn = a.p < a.old, pct = a.old ? Math.round(((a.p - a.old) / a.old) * 100) : 0;
          return html`<button class=${'pw-i' + (a.t > seen ? ' new' : '')} onClick=${() => { close(); onOpen(a.item); }}>
            <span class=${'pw-ic ' + (dn ? 'ok' : 'bad')}>${dn ? I.trendDown() : I.trendUp()}</span>
            <span class="pw-t"><b>${a.name}</b><span class="mu">${a.store ? a.store + ' · ' : ''}${ago(a.t)}</span></span>
            <span class="pw-p num"><s>${money(a.old, doc)}</s><b class=${dn ? 'ok' : 'bad'}>${money(a.p, doc)}</b><small class=${dn ? 'ok' : 'bad'}>${dn ? '−' : '+'}${money(Math.abs(a.p - a.old), doc)}${pct ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}</small></span>
          </button>`; }) : html`<div class="pw-e">${I.tag()}<span>Още няма промени. Когато цена в магазина се промени, ще я видиш тук.</span></div>`}
      </div>
      ${failed.length ? html`<div class="pw-f">${I.info()}<span>Не успях да проверя ${failed.length === 1 ? `„${eff(failed[0]).name}“` : `${failed.length} позиции`} (${[...new Set(failed.map((i) => eff(i).store || '').filter(Boolean))].slice(0, 3).join(', ') || 'магазинът'} не позволява автоматично четене). Провери ги ръчно от линка.</span></div>` : null}
      <div class="pw-ft">
        <span class="mu">${pc ? `Проверено ${ago(pc.at)}` : 'Още не е проверявано'}</span>
        ${alerts.length && onClear ? html`<button class="btn sm ghost" onClick=${() => { onClear(); close(); }}>Изчисти</button>` : null}
        ${canCheck && n ? html`<button class="btn sm" disabled=${busy} onClick=${onCheck}>${I.refresh()} ${busy ? 'Проверявам…' : 'Провери сега'}</button>` : null}
      </div>
    </div>` : null}
  </div>`;
}
