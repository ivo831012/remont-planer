// Входна точка: вход, списък с проекти, присъединяване по линк.
import { html, render, useState, useEffect, useMemo } from '../vendor/preact-htm.js';
import * as B from './backend.js?v=2612011548';
import { newProject, newItem, parseDims, parsePrice, todayStr, eff } from './model.js?v=2612011548';
import { TEMPLATES, buildTemplate, cloneAsTemplate } from './templates.js?v=2612011548';
import { OfferPage } from './offers.js?v=2612011548';
import { I, Toast, toast, Modal, TextIn } from './ui.js?v=2612011548';
import { Workspace, PaletteModal } from './workspace.js?v=2612011548';

// Тема (светла/тъмна), запомнена на устройството
try { const t = localStorage.getItem('rp.theme'); if (t) document.documentElement.dataset.theme = t; } catch {}
// Цветови схеми (css/palettes.css). 'zelena' е първоначалната зелена (без атрибут).
export const PALETTES = [['grafit', 'Графит и мед', '#B0602F', '#1E1C1A'], ['nosht', 'Нощно синьо', '#2A4F86', '#152238'], ['teracota', 'Теракота и пясък', '#A84E2C', '#F5EFE7'],
  ['indigo', 'Индиго', '#4F46E5', '#1B1A3A'], ['izumrud', 'Изумруд и злато', '#0E5A4A', '#C9A44E'], ['zelena', 'Класическо зелено', '#2C6A4D', '#E1EFE6']];
export const PALETTE = 'grafit'; // по подразбиране
const applyPalette = (k) => {
  if (!PALETTES.some((p) => p[0] === k)) k = PALETTE;
  if (k === 'zelena') delete document.documentElement.dataset.palette; else document.documentElement.dataset.palette = k;
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = PALETTES.find((p) => p[0] === k)[2];
};
export function getPalette() { try { return localStorage.getItem('rp.palette') || PALETTE; } catch { return PALETTE; } }
export function setPalette(k, save = true) { applyPalette(k); try { localStorage.setItem('rp.palette', k); } catch {} if (save) B.savePrefs({ palette: k }).catch(() => {}); }
applyPalette(getPalette());
export function toggleTheme() {
  const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const n = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = n; try { localStorage.setItem('rp.theme', n); } catch {}
}

const useHash = () => {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
};
export const go = (h) => { location.hash = h; };

function Auth({ joining }) {
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState(''), [pw, setPw] = useState(''), [name, setName] = useState('');
  const [err, setErr] = useState(''), [info, setInfo] = useState(''), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'in') await B.signIn(email.trim(), pw);
      else if (mode === 'up') { const needConfirm = await B.signUp(email.trim(), pw, name.trim()); if (needConfirm) setInfo('Изпратих ти писмо. Натисни линка в него и после влез.'); }
      else { await B.resetPassword(email.trim()); setInfo('Изпратих ти писмо с линк за нова парола.'); }
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return html`<div class="auth">
    <div class="auth-hero">
      <div class="brand"><span class="brand-mark">${I.logo()}</span>Планер за ремонти</div>
      <h1>Ремонтът ти на едно място: скица, бюджет и срокове.</h1>
      <ul>
        <li>${I.check()}Скица на всяка стая в мащаб. Местиш мебелите и виждаш колко място остава.</li>
        <li>${I.check()}Поставяш линк към магазина и цената влиза в бюджета.</li>
        <li>${I.check()}Сроковете за доставка показват кога всичко ще е готово.</li>
        <li>${I.check()}Споделяш проекта с майстори и приятели, с или без цените.</li>
      </ul>
      <span style="color:#9AA79E;font-size:12px">Безплатно. Данните ти са видими само за теб и хората, на които ги покажеш.</span>
    </div>
    <div class="auth-form"><form onSubmit=${submit}>
      <h2>${mode === 'in' ? 'Влез' : mode === 'up' ? 'Създай акаунт' : 'Нова парола'}</h2>
      ${joining ? html`<div class="info">Някой сподели проект с теб. Влез или си направи акаунт, за да го отвориш.</div>` : null}
      ${mode === 'up' ? html`<label class="fld"><span>Име</span><input class="in" value=${name} onInput=${(e) => setName(e.target.value)} autocomplete="name" placeholder="Как да те виждат другите"/></label>` : null}
      <label class="fld"><span>Имейл</span><input class="in" type="email" required value=${email} onInput=${(e) => setEmail(e.target.value)} autocomplete="email"/></label>
      ${mode !== 'reset' ? html`<label class="fld"><span>Парола</span><input class="in" type="password" required minlength="6" value=${pw} onInput=${(e) => setPw(e.target.value)} autocomplete=${mode === 'up' ? 'new-password' : 'current-password'}/></label>` : null}
      ${err ? html`<div class="err">${err}</div>` : null}
      ${info ? html`<div class="info">${info}</div>` : null}
      <button class="btn pri" disabled=${busy} style="height:44px">${busy ? 'Момент…' : mode === 'in' ? 'Влез' : mode === 'up' ? 'Създай акаунт' : 'Изпрати линк'}</button>
      <div class="row" style="justify-content:space-between;flex-wrap:wrap">
        ${mode === 'in' ? html`<button type="button" class="link" onClick=${() => setMode('up')}>Нямаш акаунт? Създай</button><button type="button" class="link" style="color:var(--mu)" onClick=${() => setMode('reset')}>Забравена парола</button>`
          : html`<button type="button" class="link" onClick=${() => setMode('in')}>Имам акаунт, искам да вляза</button>`}
      </div>
    </form></div>
  </div>`;
}

function NewPassword() {
  const [pw, setPw] = useState(''), [err, setErr] = useState('');
  const save = async (e) => { e.preventDefault(); try { await B.setPassword(pw); toast('Паролата е сменена.'); go('#/'); } catch (x) { setErr(x.message); } };
  return html`<div class="auth-form" style="min-height:100vh"><form onSubmit=${save}><h2>Нова парола</h2>
    <label class="fld"><span>Парола</span><input class="in" type="password" minlength="6" required value=${pw} onInput=${(e) => setPw(e.target.value)} autocomplete="new-password"/></label>
    ${err ? html`<div class="err">${err}</div>` : null}<button class="btn pri">Запази</button></form></div>`;
}

const ROLE = { owner: 'Твой', editor: 'Може да редактира', commenter: 'Може да коментира', viewer: 'Само преглед' };
export const roleName = (r) => ROLE[r] || r;

function Projects({ user }) {
  const [list, setList] = useState(null);
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState('');
  const [tpl, setTpl] = useState('sample'), [reno, setReno] = useState(true), [furn, setFurn] = useState(true), [copyId, setCopyId] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => B.listProjects().then(setList).catch((e) => { toast(e.message); setList([]); });
  useEffect(load, []);
  const create = async () => {
    if (busy) return; setBusy(true);
    const nm = name.trim() || 'Моят ремонт';
    try {
      const doc = tpl === 'copy' ? cloneAsTemplate((await B.loadProject(copyId)).doc, nm) : buildTemplate(tpl, nm, { reno, furn });
      const id = await B.createProject(doc); go('#/p/' + id);
    } catch (e) { toast(e.message); setBusy(false); }
  };
  const [palOpen, setPalOpen] = useState(false);
  const mine = (list || []).filter((p) => p.role === 'owner'), shared = (list || []).filter((p) => p.role !== 'owner');
  const card = (p) => html`<button class="pcard" onClick=${() => go('#/p/' + p.id)}>
    <b>${p.name}</b>
    ${p.role !== 'owner' ? html`<span class="mu" style="font-size:12.5px">${p.owner_email || ''}</span><span class="tag mu">${roleName(p.role)}${p.hide_prices ? ', без цени' : ''}</span>` : null}
    <span class="mu" style="font-size:12.5px">${p.updated_at ? 'Променен ' + new Date(p.updated_at).toLocaleDateString('bg-BG', { day: 'numeric', month: 'short' }) : ''}</span>
  </button>`;
  return html`<div class="projs">
    <div class="projs-top"><div class="brand grow"><span class="brand-mark">${I.logo()}</span>Планер за ремонти</div>
      <button class="btn ghost icon" onClick=${() => setPalOpen(true)} aria-label="Цветова схема" title="Цветова схема">${I.palette()}</button>
      <button class="btn ghost icon" onClick=${toggleTheme} aria-label="Светла или тъмна тема">${I.moon()}</button>
      ${palOpen ? html`<${PaletteModal} onClose=${() => setPalOpen(false)} save=${true}/>` : null}
      ${B.cloud ? html`<span class="mu" style="font-size:13px">${user.email}</span><button class="btn ghost sm" onClick=${() => B.signOut()}>${I.out()} Изход</button>` : null}
    </div>
    <h1>Твоите проекти</h1>
    <span class="mu">Всеки проект е отделно жилище или ремонт. Виждаш го само ти, докато не го споделиш.</span>
    ${!B.cloud ? html`<div class="local-note" style="margin-top:14px">Облакът още не е свързан, затова проектите се пазят само в този браузър.</div>` : null}
    ${list == null ? html`<p class="mu">Зареждане…</p>` : html`<div class="projs-grid">
      <button class="pcard new" onClick=${() => setNewOpen(true)}>${I.plus()} Нов проект</button>
      ${mine.map(card)}</div>
      ${shared.length ? html`<h2 class="section-h">Споделени с мен</h2><div class="projs-grid">${shared.map(card)}</div>` : null}`}
    ${newOpen ? html`<${Modal} title="Нов проект" wide onClose=${() => setNewOpen(false)} footer=${html`<button class="btn" onClick=${() => setNewOpen(false)}>Отказ</button><button class="btn pri" disabled=${busy || (tpl === 'copy' && !copyId)} onClick=${create}>${busy ? 'Създавам…' : 'Създай'}</button>`}>
      <label class="fld"><span>Име</span><${TextIn} value=${name} onChange=${setName} placeholder="напр. Апартамент Лозенец" autofocus onKeyDown=${(e) => e.key === 'Enter' && create()}/></label>
      <div class="fld"><span>Започни от</span><div class="tpl-g">${TEMPLATES.map((t) => html`<button class=${'tpl' + (tpl === t.id ? ' on' : '')} onClick=${() => setTpl(t.id)}><b>${t.name}</b><small class="mu">${t.note}</small></button>`)}
        ${mine.length ? html`<button class=${'tpl' + (tpl === 'copy' ? ' on' : '')} onClick=${() => { setTpl('copy'); if (!copyId) setCopyId(mine[0].id); }}><b>Копие на мой проект</b><small class="mu">същите стаи и позиции, без снимки и плащания</small></button>` : null}</div></div>
      ${tpl === 'copy' ? html`<label class="fld"><span>Кой проект</span><select class="in" value=${copyId} onChange=${(e) => setCopyId(e.target.value)}>${mine.map((p) => html`<option value=${p.id}>${p.name}</option>`)}</select></label>` : null}
      ${(TEMPLATES.find((t) => t.id === tpl) || {}).rooms ? html`<div class="row" style="gap:14px;flex-wrap:wrap;font-size:13px">
        <label class="row" style="gap:6px;cursor:pointer"><input type="checkbox" checked=${reno} onChange=${(e) => setReno(e.target.checked)}/> Материали, труд и етапи за ремонта</label>
        <label class="row" style="gap:6px;cursor:pointer"><input type="checkbox" checked=${furn} onChange=${(e) => setFurn(e.target.checked)}/> Мебели и уреди</label></div>
        <span class="mu" style="font-size:12.5px">Цените са ориентировъчни. Размерите на стаите ги смени после, а количествата се преизчисляват сами.</span>` : null}
      <span class="mu" style="font-size:12.5px">После можеш да качиш схема на имота и стаите ще се създадат от нея.</span>
    <//>` : null}
  </div>`;
}

function Join({ token, user }) {
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!user) return;
    B.acceptShare(token).then((pid) => { try { sessionStorage.removeItem('rp.join'); } catch {} go('#/p/' + pid); }).catch((e) => setErr(e.message));
  }, [user, token]);
  return html`<div class="auth-form" style="min-height:100vh"><div style="display:grid;gap:12px;max-width:360px">
    ${err ? html`<div class="err">${err}</div><button class="btn" onClick=${() => go('#/')}>Към моите проекти</button>` : html`<p class="mu">Отварям споделения проект…</p>`}</div></div>`;
}

// Добавяне на продукт, изпратен от отметката „+ Планер“
function AddFromShop({ payload }) {
  let d = {}; try { d = JSON.parse(decodeURIComponent(payload)); } catch {}
  const dims = parseDims(d.t || '');
  const price = d.p || parsePrice(d.t || '');
  const [list, setList] = useState(null), [pid, setPid] = useState(''), [doc, setDoc] = useState(null), [roomId, setRoomId] = useState('');
  const [name, setName] = useState((d.n || 'Продукт').slice(0, 80)), [busy, setBusy] = useState(false);
  // ако идваш от „Свържи с линк“ на вече добавена мебел, предлагам да обновя нея
  const target = useMemo(() => { try { const t = JSON.parse(localStorage.getItem('rp.linkTarget') || 'null'); return t && Date.now() - (t.t || 0) < 6 * 3600e3 ? t : null; } catch { return null; } }, []);
  // маркираната (избрана) мебел или уред в планера: предлагам да я заменя с този продукт
  const sel = useMemo(() => { try { const t = JSON.parse(localStorage.getItem('rp.selTarget') || 'null'); return t && Date.now() - (t.t || 0) < 12 * 3600e3 ? t : null; } catch { return null; } }, []);
  const [mode, setMode] = useState(sel ? 'replace' : target ? 'update' : 'new'), [itemId, setItemId] = useState(target ? target.itemId : '');
  const tg = sel || target;
  useEffect(() => { B.listProjects().then((l) => { const ok = l.filter((p) => p.role === 'owner' || p.role === 'editor'); setList(ok); const t = tg && ok.find((p) => p.id === tg.pid); if (t) setPid(t.id); else if (ok[0]) setPid(ok[0].id); }).catch((e) => toast(e.message)); }, []);
  const selItem = sel && doc && pid === sel.pid ? doc.items.find((i) => i.id === sel.itemId) : null;
  useEffect(() => { if (!pid) return; setDoc(null); B.loadProject(pid).then(({ doc }) => { setDoc(doc); setRoomId(doc.rooms[0] ? doc.rooms[0].id : ''); if (!doc.items.some((i) => i.id === itemId)) setItemId((doc.items.find((i) => i.cat === 'furniture' || i.cat === 'appliance') || {}).id || ''); }).catch((e) => toast(e.message)); }, [pid]);
  const linkable = doc ? doc.items.filter((i) => i.cat !== 'work') : [];
  const update = async (rid = itemId, rename = false) => {
    setBusy(true);
    try {
      const items = doc.items.map((x) => {
        if (x.id !== rid) return x;
        const y = structuredClone(x), p = { url: B.cleanUrl(d.u || ''), store: d.s || eff(x).store || '' };
        if (d.i) p.img = d.i; if (price) p.price = price; if (rename && name.trim()) p.name = name.trim();
        if (rename) { p.color = ''; }
        if (dims.w) p.w = dims.w; if (dims.d) p.d = dims.d; if (dims.h) p.h = dims.h;
        const tgt = y.variants && y.variants.length ? y.variants[Math.min(y.vi || 0, y.variants.length - 1)] : y;
        Object.assign(tgt, p);
        if (price) y.priceHistory = [...(y.priceHistory || []), { t: todayStr(), p: price }].slice(-30);
        return y;
      });
      await B.saveProject(pid, { ...doc, items });
      try { localStorage.removeItem('rp.linkTarget'); } catch {}
      if (rename) toast('Замених „' + (selItem ? eff(selItem).name : '') + '“ с „' + name.trim() + '“. Мястото и завъртането са същите.', 4500);
      go('#/p/' + pid);
    } catch (e) { toast(e.message); setBusy(false); }
  };
  const add = async () => {
    setBusy(true);
    try {
      const room = doc.rooms.find((r) => r.id === roomId);
      const w = dims.w || 100, dd = dims.d || 60;
      const it = newItem({ roomId, name, store: d.s || '', url: B.cleanUrl(d.u || ''), img: d.i || '', price: price || 0, w, d: dd, h: dims.h || 80, placed: !!room,
        x: room ? Math.max(0, Math.round((room.w - w) / 2)) : 0, y: room ? Math.max(0, Math.round((room.d - dd) / 2)) : 0, priceHistory: price ? [{ t: todayStr(), p: price }] : [] });
      const next = { ...doc, items: [...doc.items, it] };
      await B.saveProject(pid, next);
      go('#/p/' + pid);
    } catch (e) { toast(e.message); setBusy(false); }
  };
  return html`<div class="auth-form" style="min-height:100vh"><div style="display:grid;gap:14px;width:100%;max-width:420px">
    <h2 style="margin:0">Добави в планера</h2>
    <div class="row" style="gap:12px">${d.i ? html`<img src=${d.i} alt="" referrerpolicy="no-referrer" style="width:72px;height:72px;object-fit:cover;border-radius:12px;background:var(--sf2)"/>` : null}
      <div style="display:grid;gap:2px"><b>${price ? price + ' ' + (d.c === 'BGN' ? 'лв' : '€') : 'без цена'}</b><span class="mu" style="font-size:13px">${d.s || ''}${dims.w ? ` · ${dims.w}×${dims.d || '?'}${dims.h ? '×' + dims.h : ''} см` : ' · размерите въведи после'}</span></div></div>
    <div class="seg" style="justify-self:start;flex-wrap:wrap">${selItem ? html`<button class=${mode === 'replace' ? 'on' : ''} onClick=${() => setMode('replace')}>Замени маркирания</button>` : null}<button class=${mode === 'new' ? 'on' : ''} onClick=${() => setMode('new')}>Нова мебел</button><button class=${mode === 'update' ? 'on' : ''} onClick=${() => setMode('update')}>Обнови добавена</button></div>
    ${mode === 'replace' && selItem ? html`<div class="box" style="gap:4px"><span class="mu" style="font-size:12.5px">Маркиран в планера</span><b>${eff(selItem).name}${doc.rooms.find((r) => r.id === selItem.roomId) ? ' · ' + doc.rooms.find((r) => r.id === selItem.roomId).name : ''}</b>
      <span class="mu" style="font-size:12.5px">Ще го заменя с този продукт: име, цена${dims.w ? ', размери' : ''}, снимка и линк. Стаята, мястото и завъртането остават.</span></div>` : null}
    ${mode === 'new' || mode === 'replace' ? html`<label class="fld"><span>Име</span><input class="in" value=${name} onInput=${(e) => setName(e.target.value)}/></label>` : null}
    ${list && !list.length ? html`<div class="err">Нямаш проект, в който можеш да добавяш. Създай първо проект.</div>` : null}
    ${list && list.length ? html`<label class="fld"><span>Проект</span><select class="in" value=${pid} onChange=${(e) => setPid(e.target.value)}>${list.map((p) => html`<option value=${p.id}>${p.name}</option>`)}</select></label>` : null}
    ${doc && mode === 'update' ? html`<label class="fld"><span>Коя мебел да обновя</span><select class="in" value=${itemId} onChange=${(e) => setItemId(e.target.value)}>${linkable.map((i) => html`<option value=${i.id}>${eff(i).name}${doc.rooms.find((r) => r.id === i.roomId) ? ' · ' + doc.rooms.find((r) => r.id === i.roomId).name : ''}</option>`)}</select></label>
      <span class="mu" style="font-size:12.5px">Ще сложа линка, цената${dims.w ? ', размерите' : ''} и снимката. Мястото ѝ в стаята остава същото.</span>` : null}
    ${doc && mode === 'new' ? html`<label class="fld"><span>Стая</span><select class="in" value=${roomId} onChange=${(e) => setRoomId(e.target.value)}>${doc.rooms.map((r) => html`<option value=${r.id}>${r.name}</option>`)}</select></label>` : null}
    <div class="row"><button class="btn" onClick=${() => go('#/')}>Отказ</button><span class="grow"></span>${mode === 'replace' && selItem ? html`<button class="btn pri" disabled=${!doc || busy} onClick=${() => update(selItem.id, true)}>${busy ? 'Заменям…' : 'Замени'}</button>` : mode === 'new' || mode === 'replace' ? html`<button class="btn pri" disabled=${!doc || busy} onClick=${add}>${busy ? 'Добавям…' : 'Добави'}</button>` : html`<button class="btn pri" disabled=${!doc || busy || !itemId} onClick=${() => update()}>${busy ? 'Обновявам…' : 'Обнови'}</button>`}</div>
  </div></div>`;
}

function App() {
  const hash = useHash();
  const [user, setUser] = useState(undefined);
  useEffect(() => { B.getUser().then(setUser); B.onAuth((u) => setUser(u || null)); }, []);
  // схемата, избрана в акаунта, важи на всяко устройство
  useEffect(() => { const pl = user && user.user_metadata && user.user_metadata.palette; if (pl && pl !== getPalette()) setPalette(pl, false); }, [user]);
  // запомни линк за присъединяване, докато човекът влезе
  const jm = hash.match(/^#\/join\/([\w-]+)/);
  if (jm) { try { sessionStorage.setItem('rp.join', jm[1]); } catch {} }
  let pendingJoin = null; try { pendingJoin = sessionStorage.getItem('rp.join'); } catch {}

  const om = hash.match(/^#\/offer\/([\w-]+)/);
  let view;
  if (om) view = html`<${OfferPage} token=${om[1]}/>`; // майсторът не влиза в акаунт
  else if (hash.match(/^#\/v\/([\w-]+)/)) { const t = hash.match(/^#\/v\/([\w-]+)/)[1]; view = html`<${Workspace} key=${'v' + t} pid=${'v:' + t} pub=${t} user=${user || null}/>`; } // само за разглеждане, без акаунт
  else if (user === undefined) view = html`<div class="boot">Зареждане…</div>`;
  else if (hash.startsWith('#/new-password') && user) view = html`<${NewPassword}/>`;
  else if (!user) view = html`<${Auth} joining=${!!pendingJoin}/>`;
  else if (jm || pendingJoin) view = html`<${Join} token=${jm ? jm[1] : pendingJoin} user=${user}/>`;
  else {
    const pm = hash.match(/^#\/p\/([\w-]+)/);
    const am = hash.match(/^#\/add\/(.+)$/);
    view = am ? html`<${AddFromShop} payload=${am[1]}/>` : pm ? html`<${Workspace} key=${pm[1]} pid=${pm[1]} user=${user}/>` : html`<${Projects} user=${user}/>`;
  }
  return html`${view}<${Toast}/>`;
}

render(html`<${App}/>`, document.getElementById('app'));
