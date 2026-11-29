// Търсене по размер в различни магазини: строи търсене в Google, ограничено до сайта на всеки магазин.
// Не чете сайтовете автоматично (те го блокират), само отваря готовите търсения в нов раздел.
import { html, useState } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import { NumIn } from './ui.js?v=2611290020';
=======
import { NumIn } from './ui.js?v=2611290020';
>>>>>>> svetlina-3d

const SHOPS = {
  furniture: [['IKEA', 'ikea.bg'], ['JYSK', 'jysk.bg'], ['Мебели Виденов', 'videnov.bg'], ['Aiko', 'aiko-bg.com'], ['HomeMax', 'homemax.bg'], ['eMAG', 'emag.bg'], ['Pazaruvaj', 'pazaruvaj.com'], ['OLX (втора ръка)', 'olx.bg']],
  appliance: [['Технополис', 'technopolis.bg'], ['Техномаркет', 'technomarket.bg'], ['Зора', 'zora.bg'], ['Ардес', 'ardes.bg'], ['eMAG', 'emag.bg'], ['Praktiker', 'praktiker.bg'], ['Pazaruvaj', 'pazaruvaj.com'], ['OLX (втора ръка)', 'olx.bg']],
  material: [['Praktiker', 'praktiker.bg'], ['Bauhaus', 'bauhaus.bg'], ['Mr. Bricolage', 'mr-bricolage.bg'], ['HomeMax', 'homemax.bg'], ['eMAG', 'emag.bg'], ['Pazaruvaj', 'pazaruvaj.com']],
};
SHOPS.joinery = SHOPS.material;
SHOPS.other = SHOPS.furniture;

const GENERIC = /^(нова позиция|материал|позиция)$/i;

// ширините в диапазона като „200 OR 210 OR 220“, за да хване продукти с различен размер
export function widthTerms(w0, w1) {
  w1 = Math.round(Number(w1) || 0); w0 = Math.round(Number(w0) || 0);
  if (!w1) return '';
  if (!w0 || w0 >= w1) return String(w1);
  const step = Math.max(10, Math.ceil((w1 - w0) / 5 / 10) * 10);
  const out = [];
  for (let v = Math.ceil(w0 / 10) * 10; v <= w1; v += step) out.push(v);
  if (out[out.length - 1] !== w1) out.push(w1);
  return out.slice(-7).join(' OR ');
}

export function shopQuery(what, w0, w1) {
  const t = widthTerms(w0, w1);
  return [what.trim(), t ? (t.includes('OR') ? `(${t}) см` : `${t} см`) : ''].filter(Boolean).join(' ');
}

const gUrl = (q, site) => `https://www.google.com/search?q=${encodeURIComponent(site ? `${q} site:${site}` : q)}`;
const shopUrl = (q) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q)}`;

export function ShopSearch({ name = '', cat = 'furniture', w = 0, d = 0, h = 0, onOpen }) {
  const phys = cat === 'furniture' || cat === 'appliance' || cat === 'other';
  const [what, setWhat] = useState(GENERIC.test(name.trim()) ? '' : name.trim());
  const [w0, setW0] = useState(phys && w ? Math.max(0, Math.round(w * 0.9 / 10) * 10) : 0);
  const [w1, setW1] = useState(phys ? Math.round(w) || 0 : 0);
  const [dm, setDm] = useState(phys ? Math.round(d) || 0 : 0);
  const [hm, setHm] = useState(phys ? Math.round(h) || 0 : 0);
  const q = shopQuery(what, w0, w1);
  const shops = SHOPS[cat] || SHOPS.furniture;
  const ok = what.trim().length > 1;
  const link = (label, href, pri) => html`<a class=${'btn sm' + (pri ? ' pri' : '')} href=${ok ? href : undefined} aria-disabled=${!ok} target="_blank" rel="noopener noreferrer" onClick=${(e) => { if (!ok) { e.preventDefault(); return; } onOpen && onOpen(); }}>${label}</a>`;
  return html`<div class="box shops">
    <b style="font-size:13.5px">Търси по размер в магазините</b>
    <label class="fld"><span>Какво търсиш</span><input class="in" value=${what} placeholder="напр. диван ъглов, гардероб, хладилник" onInput=${(e) => setWhat(e.target.value)}/></label>
    ${phys ? html`<div class="grid2">
      <label class="fld"><span>Ширина от</span><${NumIn} value=${w0} min=${0} suf="см" onChange=${setW0}/></label>
      <label class="fld"><span>Ширина до</span><${NumIn} value=${w1} min=${0} suf="см" onChange=${setW1}/></label>
      <label class="fld"><span>Дълбочина до</span><${NumIn} value=${dm} min=${0} suf="см" onChange=${setDm}/></label>
      <label class="fld"><span>Височина до</span><${NumIn} value=${hm} min=${0} suf="см" onChange=${setHm}/></label>
    </div>` : null}
    ${ok ? html`<span class="mu" style="font-size:12.5px">Търся: „${q}“${dm || hm ? `. Провери дълбочината${dm ? ` (до ${dm} см)` : ''}${hm ? `${dm ? ' и' : ''} височината (до ${hm} см)` : ''} в продукта.` : ''}</span>` : html`<span class="mu" style="font-size:12.5px">Напиши какво търсиш и избери магазин.</span>`}
    <div class="shop-l">
      ${link('Всички магазини (Google Пазаруване)', shopUrl(q), true)}
      ${shops.map(([n, s]) => link(n, gUrl(q, s)))}
    </div>
    <span class="mu" style="font-size:12.5px">Всеки бутон отваря търсене в нов раздел. Като харесаш нещо, копирай линка на продукта и го постави в полето за линк (или натисни отметката „+ Планер“ на компютър). Тогава ще взема цената и размерите и ще проверя дали се побира.</span>
  </div>`;
}
