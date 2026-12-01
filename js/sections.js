// Разделите на проекта: Разходи, Ремонт, Документи и менюто „Добави“.
import { html, useState, useEffect, useRef } from '../vendor/preact-htm.js';
import { I, toast } from './ui.js?v=2612011451';
import { Shopping, Crew, Energy, Deliveries, Photos, Diary, addPhotos, exportExcel, exportPdf, bookmarkHref } from './panels.js?v=2612011451';
import { Stages } from './stages.js?v=2612011451';
import { BudgetView } from './budget.js?v=2612011451';
import { printShopping, printBudget, printForCrew } from './printout.js?v=2612011451';
import { money, multiFloor, floorsOf, floorOf, roomLabel } from './model.js?v=2612011451';

// ---------------- Разходи: бюджет, пазаруване, ток ----------------
const CT = [['budget', 'Разбивка', 'wallet'], ['shop', 'Пазаруване', 'receipt'], ['energy', 'Ток', 'bolt']];
export function CostsPane(P) {
  const { ctab, setCtab, canEdit, setModal, onOpenItem, onOpenCrew, hp } = P;
  return html`<section class="pane">
    <div class="pane-h"><div class="seg">${CT.filter(([k]) => !(hp && k === 'budget')).map(([k, n, ic]) => html`<button class=${ctab === k ? 'on' : ''} onClick=${() => setCtab(k)}>${I[ic]()} ${n}</button>`)}</div></div>
    <div class="pane-b">
      ${ctab === 'budget' && !hp ? html`<${BudgetView} doc=${P.doc} onEditBudget=${canEdit ? () => setModal('settings') : null} onOpenItem=${onOpenItem} onOpenCrew=${onOpenCrew}/>` : null}
      ${ctab === 'shop' || (hp && ctab === 'budget') ? html`<${Shopping} ...${P}/>` : null}
      ${ctab === 'energy' ? html`<${Energy} ...${P}/>` : null}
    </div>
  </section>`;
}

// ---------------- Ремонт: етапи, доставки, майстори, снимки ----------------
export function RenoPage(P) {
  const { doc, room, hp } = P;
  const [pr, setPr] = useState(room ? room.id : (doc.rooms[0] || {}).id);
  const [diary, setDiary] = useState(false);
  const proom = doc.rooms.find((r) => r.id === pr) || doc.rooms[0];
  const nPh = doc.rooms.reduce((s, r) => s + (r.photos || []).length, 0);
  const st = doc.stages || [], done = st.filter((s) => s.status === 'done').length;
  return html`<section class="page"><div class="cards">
    <div class="pcard2"><div class="pc-h"><span class="tl">${I.checks()}</span><b>Етапи</b>${st.length ? html`<span class="tag ok">${done} от ${st.length}</span>` : null}</div>
      <${Stages} ...${P}/></div>
    ${!hp ? html`<div class="pcard2"><div class="pc-h"><span class="tl p">${I.users()}</span><b>Майстори, плащания и оферти</b></div>
      <${Crew} ...${P}/></div>` : null}
    <div class="pcard2"><div class="pc-h"><span class="tl b">${I.truck()}</span><b>Доставки и срокове</b></div>
      <${Deliveries} ...${P}/></div>
    <div class="pcard2"><div class="pc-h"><span class="tl m">${I.images()}</span><b>Снимки и дневник</b>${nPh ? html`<button class="btn sm" onClick=${() => setDiary(true)}>Дневник · ${nPh}</button>` : null}</div>
      <div class="chips">${doc.rooms.map((r) => html`<button class=${'chip' + (proom && r.id === proom.id ? ' on' : '')} onClick=${() => setPr(r.id)}>${r.name}${(r.photos || []).length ? ` · ${r.photos.length}` : ''}</button>`)}</div>
      ${proom ? html`<${Photos} key=${proom.id} ...${P} room=${proom} bare=${true}/>` : null}
      ${diary ? html`<${Diary} doc=${doc} mut=${P.mut} canEdit=${P.canEdit} onClose=${() => setDiary(false)}/>` : null}</div>
  </div></section>`;
}

// ---------------- Документи: печат и експорт ----------------
export function DocsPage(P) {
  const { doc, hp, calc, room } = P;
  const [cr, setCr] = useState(room ? room.id : 'all');
  const mf = multiFloor(doc), fs = floorsOf(doc), fi = (r) => fs.findIndex((f) => f.id === floorOf(doc, r));
  const byFl = mf ? doc.rooms.slice().sort((a, b) => fi(a) - fi(b)) : doc.rooms; // при етажи: етаж по етаж
  const rooms = cr === 'all' ? byFl : cr.startsWith('fl:') ? byFl.filter((r) => 'fl:' + floorOf(doc, r) === cr) : doc.rooms.filter((r) => r.id === cr);
  const Card = (icon, tone, title, text, body) => html`<div class="pcard2"><div class="pc-h"><span class=${'tl ' + tone}>${icon}</span><b>${title}</b></div><span class="mu" style="font-size:13px">${text}</span>${body}</div>`;
  return html`<section class="page"><div class="cards">
    ${Card(I.hardhat(), 'p', 'За майстора', 'По една страница на стая: чертеж с размери, врати, прозорци, ел. точки, материали и етапи.', html`
      <div class="chips"><button class=${'chip' + (cr === 'all' ? ' on' : '')} onClick=${() => setCr('all')}>Всички стаи</button>${mf ? fs.map((f) => html`<button class=${'chip' + (cr === 'fl:' + f.id ? ' on' : '')} onClick=${() => setCr('fl:' + f.id)}>${f.name}</button>`) : null}${byFl.map((r) => html`<button class=${'chip' + (cr === r.id ? ' on' : '')} onClick=${() => setCr(r.id)}>${mf ? roomLabel(doc, r) : r.name}</button>`)}</div>
      <div class="actions"><button class="btn pri" onClick=${() => printForCrew(doc, rooms)}>${I.print()} Отпечатай без цени</button>${!hp ? html`<button class="btn" onClick=${() => printForCrew(doc, rooms, { prices: true })}>${I.print()} С цените</button>` : null}</div>`)}
    ${Card(I.receipt(), 'a', 'Списък за пазаруване', 'Какво остава за купуване, по магазини. С отметки за поръчаното.', html`
      <div class="actions"><button class="btn" onClick=${() => printShopping(doc, 'all', hp)}>${I.print()} Общ списък</button><button class="btn" onClick=${() => printShopping(doc, 'room', hp)}>${I.print()} По помещения</button></div>`)}
    ${!hp ? Card(I.wallet(), '', 'Бюджет', 'Всички разходи, разгънати до всеки продукт.', html`
      <div class="actions"><button class="btn" onClick=${() => printBudget(doc, 'cat')}>${I.print()} По вид разход</button><button class="btn" onClick=${() => printBudget(doc, 'room')}>${I.print()} По стаи</button>${mf ? html`<button class="btn" onClick=${() => printBudget(doc, 'floor')}>${I.print()} По етажи</button>` : null}</div>`) : null}
    ${Card(I.xls(), 'b', 'Целият проект', 'Всички стаи, позиции, цени, майстори и плащания в един файл.', html`
      <div class="actions"><button class="btn" onClick=${() => exportExcel(doc, hp)}>${I.down()} Excel</button><button class="btn" onClick=${() => exportPdf(doc, calc, hp)}>${I.down()} PDF</button></div>`)}
    ${Card(I.bookmark(), 'm', 'Отметка „+ Планер“ за браузъра', 'За магазини, които не пускат автоматично четене (напр. IKEA). Довлечи бутона в лентата с отметки. После на страницата на продукта натисни отметката и той идва тук с цена, снимка и размери.', html`
      <a class="btn" style="justify-self:start" href=${bookmarkHref()} onClick=${(e) => { e.preventDefault(); toast('Не го натискай тук, а го довлечи в лентата с отметки.', 4000); }}>${I.plus()} Планер</a>`)}
  </div></section>`;
}

// ---------------- Меню „Добави“ ----------------
export function AddMenu({ onPick, onClose, canPhoto, room, floor }) {
  const ref = useRef(null);
  useEffect(() => {
    const f = (e) => { if (ref.current && !ref.current.contains(e.target) && !e.target.closest('.addbtn')) onClose(); };
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    setTimeout(() => document.addEventListener('pointerdown', f), 0); addEventListener('keydown', k);
    return () => { document.removeEventListener('pointerdown', f); removeEventListener('keydown', k); };
  }, []);
  const A = (k, icon, tone, t, s) => html`<button class="am-i" onClick=${() => { onClose(); onPick(k); }}><span class=${'tl ' + tone}>${icon}</span><b>${t}</b><small>${s}</small></button>`;
  return html`<div class="addmenu" ref=${ref} role="menu">
    <div class="am-g">Разходи</div>
    ${A('link', I.link(), '', 'Продукт от магазин', 'постави линк, цена и размери идват сами')}
    ${A('item', I.sofa(), '', 'Мебел или уред', 'от готовите размери')}
    ${A('calc', I.calc(), 'a', 'Материал по площта', 'боя, плочки, ламинат…')}
    ${room ? A('kitchen', I.chef(), 'a', 'Кухня наведнъж', 'шкафове и уреди в ' + room.name) : null}
    ${A('work', I.hardhat(), 'p', 'Труд или услуга', 'майстор, транспорт, такса')}
    <div class="am-g">Имот</div>
    ${A('room', I.plan(), 'b', 'Стая', floor ? 'нова стая на ' + floor.name : 'нова стая с размери')}
    ${A('floor', I.layers(), 'b', 'Етаж', floor ? 'още един етаж, бюджетът е общ' : 'мезонет или къща, бюджетът е общ')}
    ${A('import', I.upload(), 'b', 'Схема на имота', 'стаите се създават от нея')}
    <div class="am-g">От телефона</div>
    ${canPhoto && room ? html`<label class="am-i"><span class="tl m">${I.cam()}</span><b>Снимка от ремонта</b><small>в ${room.name} и в дневника</small>
      <input type="file" accept="image/*" capture="environment" multiple class="sr" onChange=${(e) => { const fs = [...e.target.files]; e.target.value = ''; onClose(); onPick('photo', fs); }}/></label>` : null}
    ${A('receipt', I.receipt(), 'm', 'Касова бележка', 'цените влизат в бюджета')}
  </div>`;
}
