// Модел на данните и всички изчисления (бюджет, свободно място, срокове, сигнали).

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const CATS = [
  { id: 'furniture', name: 'Мебели', color: 'var(--c1, #2C6A4D)' },
  { id: 'appliance', name: 'Уреди', color: 'var(--c2, #8FC1A5)' },
  { id: 'material', name: 'Материали', color: '#C9A15B' },
  { id: 'joinery', name: 'Дограма и врати', color: '#5E8FB0' },
  { id: 'work', name: 'Труд', color: '#8A7FB0' },
  { id: 'fees', name: 'Такси и услуги', color: '#B0675E' },
  { id: 'transport', name: 'Транспорт', color: '#9A8A6E' },
  { id: 'other', name: 'Други', color: '#B8C2BA' },
];
export const catName = (id) => (CATS.find((c) => c.id === id) || CATS[CATS.length - 1]).name;
export const catColor = (id) => (CATS.find((c) => c.id === id) || CATS[CATS.length - 1]).color;
// всеки разход принадлежи на категория; непознатите/празните отиват в „Други“
export const catOf = (it) => (CATS.some((c) => c.id === it.cat) ? it.cat : 'other');

export const STATUSES = [
  { id: 'idea', name: 'Идея', cls: 'mu' },
  { id: 'toorder', name: 'За поръчка', cls: 'wa' },
  { id: 'ordered', name: 'Поръчано', cls: 'ok' },
  { id: 'delivered', name: 'Доставено', cls: 'ok' },
];
export const statusOf = (id) => STATUSES.find((s) => s.id === id) || STATUSES[1];

export const UNITS = ['бр', 'м²', 'м', 'л', 'кг', 'пакет', 'кутия', 'кофа', 'торба', 'ролка', 'к-т', 'час', 'услуга', 'курс'];

// Бързи шаблони с типични размери (см)
export const PRESETS = [
  { name: 'Диван', cat: 'furniture', w: 220, d: 95, h: 85 },
  { name: 'Ъглов диван', cat: 'furniture', w: 280, d: 170, h: 85 },
  { name: 'Фотьойл', cat: 'furniture', w: 80, d: 85, h: 85 },
  { name: 'Холна маса', cat: 'furniture', w: 110, d: 60, h: 45 },
  { name: 'Трапезна маса', cat: 'furniture', w: 160, d: 90, h: 75 },
  { name: 'Стол', cat: 'furniture', w: 45, d: 50, h: 90 },
  { name: 'ТВ шкаф', cat: 'furniture', w: 180, d: 40, h: 50 },
  { name: 'Легло 160', cat: 'furniture', w: 170, d: 210, h: 100 },
  { name: 'Легло 90', cat: 'furniture', w: 100, d: 210, h: 90 },
  { name: 'Гардероб', cat: 'furniture', w: 200, d: 60, h: 230 },
  { name: 'Нощно шкафче', cat: 'furniture', w: 45, d: 40, h: 50 },
  { name: 'Бюро', cat: 'furniture', w: 120, d: 60, h: 75 },
  { name: 'Библиотека', cat: 'furniture', w: 80, d: 35, h: 200 },
  { name: 'Кухненски шкафове', cat: 'furniture', w: 300, d: 60, h: 90 },
  { name: 'Хладилник', cat: 'appliance', w: 60, d: 65, h: 185, watts: 40, hours: 24 },
  { name: 'Пералня', cat: 'appliance', w: 60, d: 60, h: 85, watts: 500, hours: 0.7 },
  { name: 'Съдомиялна', cat: 'appliance', w: 60, d: 60, h: 85, watts: 1200, hours: 0.6 },
  { name: 'Фурна', cat: 'appliance', w: 60, d: 60, h: 60, watts: 2000, hours: 0.4 },
  { name: 'Климатик', cat: 'appliance', w: 90, d: 25, h: 30, watts: 900, hours: 5 },
  { name: 'Бойлер', cat: 'appliance', w: 50, d: 50, h: 90, watts: 2000, hours: 2 },
  { name: 'Телевизор', cat: 'appliance', w: 145, d: 10, h: 85, watts: 110, hours: 4 },
  { name: 'Вана', cat: 'furniture', w: 170, d: 75, h: 55 },
  { name: 'Душ кабина', cat: 'furniture', w: 90, d: 90, h: 200 },
  { name: 'Мивка', cat: 'furniture', w: 60, d: 45, h: 85 },
  { name: 'Тоалетна', cat: 'furniture', w: 40, d: 65, h: 80 },
  // разходи без място на плана
  { name: 'PVC прозорец', cat: 'joinery', unit: 'бр' }, { name: 'Алуминиева дограма', cat: 'joinery', unit: 'м²' }, { name: 'Балконска врата', cat: 'joinery', unit: 'бр' },
  { name: 'Входна врата', cat: 'joinery', unit: 'бр' }, { name: 'Интериорна врата', cat: 'joinery', unit: 'бр' }, { name: 'Подпрозоречни дъски', cat: 'joinery', unit: 'м' },
  { name: 'Щори / завеси', cat: 'joinery', unit: 'бр' },
  { name: 'Шпакловка и боя', cat: 'work', unit: 'м²' }, { name: 'Ел. инсталация', cat: 'work', unit: 'услуга' }, { name: 'ВиК', cat: 'work', unit: 'услуга' },
  { name: 'Лепене на плочки', cat: 'work', unit: 'м²' }, { name: 'Монтаж на мебели', cat: 'work', unit: 'услуга' }, { name: 'Къртене', cat: 'work', unit: 'услуга' },
  { name: 'Проект / архитект', cat: 'fees', unit: 'услуга' }, { name: 'Нотариус и документи', cat: 'fees', unit: 'услуга' }, { name: 'Разрешително', cat: 'fees', unit: 'услуга' },
  { name: 'Контейнер за отпадъци', cat: 'fees', unit: 'бр' }, { name: 'Почистване', cat: 'fees', unit: 'услуга' },
  { name: 'Доставка', cat: 'transport', unit: 'курс' }, { name: 'Хамали', cat: 'transport', unit: 'час' }, { name: 'Транспорт на материали', cat: 'transport', unit: 'курс' },
];

export function newRoom(name = 'Нова стая', w = 400, d = 350) {
  return { id: uid(), name, w, d, h: 260, doors: [{ id: uid(), wall: 's', off: Math.max(10, w - 100), width: 90, hinge: 'r' }], windows: [{ id: uid(), wall: 'n', off: Math.round(w / 2 - 70), width: 140 }], photos: [] };
}

export function newItem(p = {}) {
  return {
    id: uid(), roomId: null, cat: 'furniture', name: 'Нова позиция', store: '', url: '', img: '',
    price: 0, qty: 1, unit: 'бр', qtyAuto: '', days: 7, orderedAt: '', status: 'toorder',
    placed: false, x: 20, y: 20, w: 100, d: 60, h: 80, rot: 0, watts: 0, hours: 0,
    variants: [], vi: 0, priceHistory: [], watch: true, note: '', bought: false, ...p,
  };
}

export function newProject(name = 'Моят ремонт') {
  const hol = newRoom('Хол', 520, 400);
  const kitchen = newRoom('Кухня', 350, 320);
  const bed = newRoom('Спалня', 400, 365);
  const bath = newRoom('Баня', 230, 220);
  const today = new Date().toISOString().slice(0, 10);
  const items = [
    newItem({ roomId: hol.id, name: 'Ъглов диван', store: 'IKEA', price: 1290, w: 280, d: 170, h: 85, days: 35, placed: true, x: 160, y: 220 }),
    newItem({ roomId: hol.id, name: 'Холна маса', store: 'IKEA', price: 129, w: 110, d: 60, h: 45, days: 5, placed: true, x: 220, y: 130, status: 'ordered', orderedAt: today }),
    newItem({ roomId: hol.id, name: 'ТВ шкаф', store: 'Jysk', price: 219, w: 180, d: 40, h: 50, days: 7, placed: true, x: 170, y: 5 }),
    newItem({ roomId: hol.id, cat: 'appliance', name: 'Телевизор 65"', store: 'Технополис', price: 899, w: 145, d: 10, h: 85, days: 2, placed: true, x: 188, y: 20, watts: 110, hours: 4 }),
    newItem({ roomId: hol.id, cat: 'material', name: 'Ламинат', store: 'Praktiker', price: 13, unit: 'м²', qtyAuto: 'floor', days: 3, placed: false }),
  ];
  return {
    v: 1, name, budget: 6000, currency: '€', kwhPrice: 0.15,
    rooms: [hol, kitchen, bed, bath], items, contractors: [], createdAt: today,
  };
}

// ---------- Ефективни стойности (с варианти) ----------
export const VFIELDS = ['name', 'price', 'w', 'd', 'h', 'days', 'url', 'store', 'img'];
export function eff(it) {
  if (it.variants && it.variants.length) {
    const v = it.variants[Math.min(it.vi || 0, it.variants.length - 1)];
    return { ...it, ...v, name: v.name || it.name };
  }
  return it;
}

// ---------- Геометрия на стаята ----------
// Стаята е правоъгълник w×d или многоъгълник room.poly ([[x,y],...] в см, в рамките 0..w, 0..d).
export function roomPoly(r) { return r.poly && r.poly.length >= 3 ? r.poly : [[0, 0], [r.w, 0], [r.w, r.d], [0, r.d]]; }
export const polyArea = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export function inPoly(P, x, y) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// Стените: o = начало, a = посока по стената, n = нормала навътре в стаята, len = дължина.
// Правоъгълна стая: n, e, s, w (отместването е от горния или левия ъгъл). Многоъгълна: p0, p1... по реда на точките.
export function roomWalls(r) {
  if (!(r.poly && r.poly.length >= 3)) return [
    { key: 'n', o: [0, 0], a: [1, 0], n: [0, 1], len: r.w, ext: [1, 1] }, { key: 'e', o: [r.w, 0], a: [0, 1], n: [-1, 0], len: r.d, ext: [1, 1] },
    { key: 's', o: [0, r.d], a: [1, 0], n: [0, -1], len: r.w, ext: [1, 1] }, { key: 'w', o: [0, 0], a: [0, 1], n: [1, 0], len: r.d, ext: [1, 1] }];
  const P = r.poly, N = P.length, out = [];
  for (let i = 0; i < N; i++) {
    const p = P[i], q = P[(i + 1) % N], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const a = [dx / len, dy / len]; let n = [-a[1], a[0]];
    if (!inPoly(P, p[0] + dx / 2 + n[0] * 2, p[1] + dy / 2 + n[1] * 2)) n = [-n[0], -n[1]];
    out.push({ key: 'p' + i, o: p, a, n, len });
  }
  // удължаване в изпъкналите ъгли, за да няма дупки между стените в 3D
  for (let i = 0; i < N; i++) { const w = out[i], pv = out[(i + N - 1) % N], nx = out[(i + 1) % N];
    w.ext = [pv.a[0] * w.n[0] + pv.a[1] * w.n[1] < -0.01 || (w.a[0] * pv.n[0] + w.a[1] * pv.n[1]) > 0.01 ? 1 : 0, (nx.a[0] * w.n[0] + nx.a[1] * w.n[1]) > 0.01 ? 1 : 0]; }
  return out;
}
export function wallOf(r, key) {
  const ws = roomWalls(r), w = ws.find((x) => x.key === key);
  if (w) return w;
  const t = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[key] || [0, -1];
  return ws.reduce((b, x) => { const sc = (x.n[0] * t[0] + x.n[1] * t[1]) * 1000 + x.len; return !b || sc > b.sc ? { ...x, sc } : b; }, null);
}
export const WALLN = { n: 'горна', s: 'долна', w: 'лява', e: 'дясна' };
export const wallName = (key) => WALLN[key] ? WALLN[key] + ' стена' : 'стена ' + (Number(String(key).slice(1)) + 1);
export function longestWalls(r) { return roomWalls(r).slice().sort((a, b) => b.len - a.len); }

export function roomArea(r) { return polyArea(roomPoly(r)) / 10000; }

// ---------- Скосен таван (мансарда) ----------
// room.slope = { wall, low, run }: при стената wall таванът е висок low см и се качва до room.h на разстояние run см навътре.
export function slopeRun(r) {
  if (!r.slope) return 0;
  const W = wallOf(r, r.slope.wall);
  return Number(r.slope.run) || Math.max(...roomPoly(r).map(([x, y]) => (x - W.o[0]) * W.n[0] + (y - W.o[1]) * W.n[1]));
}
export function ceilAt(r, x, y) {
  const H = Number(r.h) || 260; if (!r.slope) return H;
  const W = wallOf(r, r.slope.wall), run = slopeRun(r), low = Math.min(H, Number(r.slope.low) || 0);
  const d = (x - W.o[0]) * W.n[0] + (y - W.o[1]) * W.n[1];
  return d >= run ? H : low + ((H - low) * Math.max(0, d)) / run;
}
// площ с височина над minH (за мансарди обикновено се брои над 1,5 м)
export function usableArea(r, minH = 150) {
  if (!r.slope) return roomArea(r);
  const H = Number(r.h) || 260, low = Number(r.slope.low) || 0;
  if (H < minH) return 0;
  if (low >= minH) return roomArea(r);
  const W = wallOf(r, r.slope.wall), d0 = (slopeRun(r) * (minH - low)) / (H - low);
  const dist = ([x, y]) => (x - W.o[0]) * W.n[0] + (y - W.o[1]) * W.n[1] - d0;
  const P = roomPoly(r), out = [];
  for (let i = 0; i < P.length; i++) { // отрязване с права (Sutherland–Hodgman)
    const p = P[i], q = P[(i + 1) % P.length], dp = dist(p), dq = dist(q);
    if (dp >= 0) out.push(p);
    if ((dp >= 0) !== (dq >= 0)) { const k = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  }
  return out.length >= 3 ? polyArea(out) / 10000 : 0;
}
export function wallArea(r) {
  let tot = 0;
  for (const w of roomWalls(r)) { // височината по стената може да се мени при скосен таван
    if (isTerraceWall(r, w.key)) continue; // парапет/остъкляване, не стена за боядисване
    const N = r.slope ? 16 : 1;
    for (let i = 0; i < N; i++) {
      const t0 = (w.len * i) / N, t1 = (w.len * (i + 1)) / N, at = (t) => ceilAt(r, w.o[0] + w.a[0] * t + w.n[0], w.o[1] + w.a[1] * t + w.n[1]);
      tot += ((at(t0) + at(t1)) / 2) * (t1 - t0);
    }
  }
  const holes = (r.doors || []).reduce((s, d) => s + d.width * 205, 0) + (r.windows || []).reduce((s, w) => s + w.width * 140, 0);
  return Math.max(0, (tot - holes) / 10000);
}
// площ на скосената част на тавана (покрива)
export function slopeArea(r) {
  if (!r.slope) return 0;
  const H = Number(r.h) || 260, low = Number(r.slope.low) || 0, run = slopeRun(r);
  const W = wallOf(r, r.slope.wall), P = roomPoly(r);
  const ts = P.map(([x, y]) => (x - W.o[0]) * W.a[0] + (y - W.o[1]) * W.a[1]);
  return ((Math.max(...ts) - Math.min(...ts)) * Math.hypot(run, H - low)) / 10000;
}

// ---------- Калкулатор на материали ----------
// it.calc = { type, surf, waste, rate, coats, pack }: количеството (в пакети/кофи/торби) се смята от стаята и се обновява само.
// rate: за плочки/ламинат 1 (м² на м²); за боя м² на литър; за смеси кг на м² (на слой/мм).
export const MATS = [
  { id: 'laminate', name: 'Ламинат / паркет', surf: 'floor', unit: 'пакет', amt: 'м²', waste: 7, pack: 2.13, kind: 'area', price: 28 },
  { id: 'tilesF', name: 'Плочки за под', surf: 'floor', unit: 'кутия', amt: 'м²', waste: 10, pack: 1.44, kind: 'area', price: 30 },
  { id: 'tilesW', name: 'Фаянс (стени)', surf: 'walls', unit: 'кутия', amt: 'м²', waste: 10, pack: 1.5, kind: 'area', price: 30 },
  { id: 'underlay', name: 'Подложка за ламинат', surf: 'floor', unit: 'ролка', amt: 'м²', waste: 5, pack: 10, kind: 'area', price: 15 },
  { id: 'paintW', name: 'Боя за стени', surf: 'walls', unit: 'кофа', amt: 'л', waste: 5, pack: 5, kind: 'paint', rate: 10, coats: 2, price: 45 },
  { id: 'paintC', name: 'Боя за таван', surf: 'ceiling', unit: 'кофа', amt: 'л', waste: 5, pack: 5, kind: 'paint', rate: 10, coats: 2, price: 40 },
  { id: 'primer', name: 'Грунд (стени и таван)', surf: 'wallsceil', unit: 'кофа', amt: 'л', waste: 5, pack: 5, kind: 'paint', rate: 7, coats: 1, price: 20 },
  { id: 'putty', name: 'Шпакловка', surf: 'wallsceil', unit: 'торба', amt: 'кг', waste: 5, pack: 20, kind: 'mix', rate: 1.2, coats: 2, price: 18 },
  { id: 'glue', name: 'Лепило за плочки', surf: 'floor', unit: 'торба', amt: 'кг', waste: 5, pack: 25, kind: 'mix', rate: 4, coats: 1, price: 14 },
  { id: 'grout', name: 'Фугираща смес', surf: 'floor', unit: 'кутия', amt: 'кг', waste: 5, pack: 2, kind: 'mix', rate: 0.4, coats: 1, price: 8 },
  { id: 'screed', name: 'Саморазливна замазка', surf: 'floor', unit: 'торба', amt: 'кг', waste: 5, pack: 25, kind: 'mix', rate: 1.6, coats: 5, price: 16 },
  { id: 'skirting', name: 'Первази (лайсни)', surf: 'perim', unit: 'бр', amt: 'м', waste: 5, pack: 2.5, kind: 'len', price: 9 },
];
export const SURFS = { floor: 'под', walls: 'стени', ceiling: 'таван', wallsceil: 'стени и таван', perim: 'периметър без вратите' };
// периметър на пода в метри без широчината на вратите (за первази)
export function perimeter(r) { return (roomWalls(r).reduce((s, w) => s + w.len, 0) - (r.doors || []).reduce((s, d) => s + (Number(d.width) || 0), 0)) / 100; }
export function surfBase(r, surf) {
  if (surf === 'walls') return wallArea(r);
  if (surf === 'ceiling') return r.slope ? usableArea(r, (Number(r.h) || 260) - 0.01) + slopeArea(r) : roomArea(r);
  if (surf === 'wallsceil') return wallArea(r) + surfBase(r, 'ceiling');
  if (surf === 'perim') return perimeter(r);
  return roomArea(r);
}
// { base, amount, packs }: колко трябва (м², л, кг или м) и колко пакета
export function calcNeed(c, r) {
  const base = surfBase(r, c.surf), w = 1 + (Number(c.waste) || 0) / 100;
  let amount = base * w;
  if (c.kind === 'paint') amount = (base * (Number(c.coats) || 1) / Math.max(0.1, Number(c.rate) || 10)) * w;
  if (c.kind === 'mix') amount = base * (Number(c.rate) || 1) * (Number(c.coats) || 1) * w;
  return { base, amount, packs: Math.max(0, Math.ceil(amount / Math.max(0.01, Number(c.pack) || 1) - 1e-9)) };
}

// Ел. и ВиК точки: room.points = [{ id, type, x, y, h }] (x,y в см в стаята; h = височина от пода, 0 = на тавана)
export const PTS = [
  { id: 'socket', name: 'Контакт', g: 'el', sym: 'К', h: 30, wall: true },
  { id: 'double', name: 'Двоен контакт', g: 'el', sym: 'К2', h: 30, wall: true },
  { id: 'power', name: 'Силов контакт (фурна, котлони)', g: 'el', sym: 'С', h: 30, wall: true },
  { id: 'switch', name: 'Ключ', g: 'el', sym: 'Кл', h: 110, wall: true },
  { id: 'light', name: 'Лампа на тавана', g: 'el', sym: '✱', h: 0, wall: false },
  { id: 'sconce', name: 'Аплик', g: 'el', sym: 'А', h: 180, wall: true },
  { id: 'data', name: 'ТВ / интернет', g: 'el', sym: 'TV', h: 30, wall: true },
  { id: 'cold', name: 'Студена вода', g: 'vik', sym: 'СВ', h: 50, wall: true },
  { id: 'hot', name: 'Топла вода', g: 'vik', sym: 'ТВ', h: 50, wall: true },
  { id: 'drain', name: 'Канал', g: 'vik', sym: 'Кн', h: 40, wall: true },
];
export const ptType = (id) => PTS.find((p) => p.id === id) || PTS[0];
export const pointCount = (r, g) => (r.points || []).filter((p) => ptType(p.type).g === g).length;

// Тераса/балкон: room.terrace = { glazed, walls: [ключове на външните стени], rail: височина на парапета }
export const TERRACE_RAIL = 100;
export function isTerraceWall(r, key) { return !!(r.terrace && (r.terrace.walls || []).includes(key)); }
export function glazingArea(r) {
  if (!r.terrace || !r.terrace.glazed) return 0;
  const H = Number(r.h) || 260, rail = Number(r.terrace.rail) || TERRACE_RAIL;
  return roomWalls(r).filter((w) => isTerraceWall(r, w.key)).reduce((s, w) => s + w.len * Math.max(0, H - rail), 0) / 10000;
}
export function railLength(r) { return r.terrace ? roomWalls(r).filter((w) => isTerraceWall(r, w.key)).reduce((s, w) => s + w.len, 0) / 100 : 0; }

export function effQty(it, doc) {
  if (it.calc) { const r = doc.rooms.find((x) => x.id === it.roomId); if (r) return calcNeed(it.calc, r).packs; }
  if (it.qtyAuto) {
    const r = doc.rooms.find((x) => x.id === it.roomId);
    if (r) {
      if (it.qtyAuto === 'el' || it.qtyAuto === 'vik') return pointCount(r, it.qtyAuto);
      if (it.qtyAuto === 'glazing') return Math.round(glazingArea(r) * 10) / 10;
      if (it.qtyAuto === 'rail') return Math.round(railLength(r) * 10) / 10;
      const base = it.qtyAuto === 'walls' ? wallArea(r) : roomArea(r);
      return Math.ceil(base * 1.1 * 10) / 10; // +10% фира
    }
  }
  return Number(it.qty) || 0;
}

export const itemTotal = (it, doc) => (Number(eff(it).price) || 0) * effQty(it, doc);

// Размер на мебелта, както е завъртяна
// (при наклон под произволен ъгъл: обхващащият правоъгълник; x,y е горният му ляв ъгъл, центърът е в средата му)
export const rotOf = (it) => ((Number(it.rot) || 0) % 360 + 360) % 360;
export function footprint(it) {
  const e = eff(it), w = Number(e.w) || 0, d = Number(e.d) || 0, r = rotOf(it);
  if (r % 90 === 0) return r % 180 ? { w: d, d: w } : { w, d };
  const c = Math.abs(Math.cos((r * Math.PI) / 180)), s = Math.abs(Math.sin((r * Math.PI) / 180));
  return { w: w * c + d * s, d: w * s + d * c };
}
// ъглите на мебелта (по часовника на екрана), с отстъп pad навътре
export function itemCorners(it, pad = 0) {
  const e = eff(it), f = footprint(it), cx = (Number(it.x) || 0) + f.w / 2, cy = (Number(it.y) || 0) + f.d / 2;
  const hw = Math.max(0, (Number(e.w) || 0) / 2 - pad), hd = Math.max(0, (Number(e.d) || 0) / 2 - pad), t = (rotOf(it) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}
// завъртане около центъра
export function setRot(it, deg) {
  const f0 = footprint(it), cx = (Number(it.x) || 0) + f0.w / 2, cy = (Number(it.y) || 0) + f0.d / 2;
  it.rot = Math.round((((deg % 360) + 360) % 360) * 10) / 10;
  const f = footprint(it); it.x = Math.round(cx - f.w / 2); it.y = Math.round(cy - f.d / 2);
}
// ъгълът, при който предната страна гледа по посока n (гърбом към стената с вътрешна нормала n)
export const rotFacing = (n) => ((Math.round((Math.atan2(-n[0], n[1]) * 180) / Math.PI * 10) / 10) + 360) % 360;
// застъпване на два изпъкнали многоъгълника (SAT)
export function polysOverlap(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], nx = q[1] - p[1], ny = p[0] - q[0];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of A) { const k = v[0] * nx + v[1] * ny; a0 = Math.min(a0, k); a1 = Math.max(a1, k); }
    for (const v of B) { const k = v[0] * nx + v[1] * ny; b0 = Math.min(b0, k); b1 = Math.max(b1, k); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
const rectPts = (R) => [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.d], [R.x, R.y + R.d]];

export function addDays(dateStr, days) {
  const d = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
  d.setDate(d.getDate() + (Number(days) || 0));
  return d;
}
export const todayStr = () => new Date().toISOString().slice(0, 10);

export function itemEta(it) {
  if (it.status === 'delivered') return null;
  const e = eff(it);
  if (it.status === 'ordered' && it.orderedAt) return addDays(it.orderedAt, e.days);
  return addDays(todayStr(), e.days);
}

const rectsOverlap = (a, b, pad = 0) => a.x < b.x + b.w - pad && a.x + a.w - pad > b.x && a.y < b.y + b.d - pad && a.y + a.d - pad > b.y;

export function doorRect(r, dr) {
  const W = wallOf(r, dr.wall), L = dr.width;
  const pts = [[dr.off, 0], [dr.off + L, 0], [dr.off, L], [dr.off + L, L]].map(([t, s]) => [W.o[0] + W.a[0] * t + W.n[0] * s, W.o[1] + W.a[1] * t + W.n[1] * s]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), d: Math.max(...ys) - Math.min(...ys) };
}

export function placedRect(it) { const f = footprint(it); return { x: Number(it.x) || 0, y: Number(it.y) || 0, w: f.w, d: f.d }; }

export function roomStats(doc, room) {
  const placed = doc.items.filter((i) => i.roomId === room.id && i.placed && i.cat !== 'material' && i.cat !== 'work');
  const used = placed.reduce((s, i) => { const e = eff(i); return s + (Number(e.w) || 0) * (Number(e.d) || 0); }, 0) / 10000;
  const area = roomArea(room);
  return { area, used, free: Math.max(0, area - used), freePct: area ? Math.max(0, 1 - used / area) : 0 };
}

// ---------- Етапи на ремонта ----------
export const STAGE_TPL = [
  { key: 'demo', name: 'Къртене и демонтаж', days: 3 },
  { key: 'mep', name: 'Ел. и ВиК инсталации', days: 5 },
  { key: 'plaster', name: 'Мазилка и шпакловка', days: 6 },
  { key: 'screed', name: 'Замазка (и съхнене)', days: 7 },
  { key: 'tiles', name: 'Плочки и фаянс', days: 6 },
  { key: 'paint', name: 'Грунд и боядисване', days: 4 },
  { key: 'floor', name: 'Подови настилки', days: 3 },
  { key: 'doors', name: 'Врати и дограма', days: 2 },
  { key: 'furnish', name: 'Кухня, мебели и уреди', days: 4 },
  { key: 'clean', name: 'Почистване', days: 1 },
];
const STAGE_WORDS = [['demo', /къртен|демонтаж|извозв|чувал/i], ['mep', /кабел|контакт|ключ(?!ал)|табло|ел\.|тръб|канал|бойлер|вик|ВиК|разклонит/i],
  ['plaster', /мазилк|шпакл|гипс|ъгъл.*профил|ъглов профил/i], ['screed', /замазк|нивелир|саморазлив/i], ['tiles', /плочк|фаянс|теракот|гранитогрес|лепило|фуг/i],
  ['paint', /боя|грунд|латекс|валяк|четк/i], ['floor', /ламинат|паркет|подложк|мокет|винил|перваз|лайсн/i], ['doors', /врат|дограм|прозор|остъкл|парапет/i]];
const CALC_STAGE = { laminate: 'floor', underlay: 'floor', skirting: 'floor', tilesF: 'tiles', tilesW: 'tiles', glue: 'tiles', grout: 'tiles', paintW: 'paint', paintC: 'paint', primer: 'paint', putty: 'plaster', screed: 'screed' };
// за кой етап е нужна позицията: изрично (it.stage) или по вида/името
export function stageOf(doc, it) {
  const st = doc.stages || [];
  if (it.stage) return st.find((s) => s.id === it.stage) || null;
  if (it.stage === '') return null;
  let key = it.calc ? CALC_STAGE[it.calc.type] : null;
  if (!key && it.qtyAuto === 'glazing') key = 'doors';
  if (!key) { const n = eff(it).name || ''; const m = STAGE_WORDS.find(([, re]) => re.test(n)); key = m ? m[0] : null; }
  if (!key && (it.cat === 'furniture' || it.cat === 'appliance')) key = 'furnish';
  if (!key && it.cat === 'joinery') key = 'doors';
  return key ? st.find((s) => s.key === key) || null : null;
}
// дати на етапите: един след друг, от началото на ремонта
export function scheduleStages(doc) {
  const out = []; let cur = new Date((doc.stagesStart || todayStr()) + 'T12:00:00');
  for (const s of doc.stages || []) {
    let start = new Date(cur);
    if (s.from) { const f = new Date(s.from + 'T12:00:00'); if (f > start) start = f; }
    if (s.status !== 'todo' && s.startedAt) start = new Date(s.startedAt + 'T12:00:00');
    let end = new Date(start); end.setDate(end.getDate() + Math.max(0, Number(s.days) || 0));
    if (s.status === 'done' && s.doneAt) end = new Date(s.doneAt + 'T12:00:00');
    out.push({ s, start, end });
    cur = end;
  }
  return out;
}

export function computeAll(doc) {
  const byCat = {};
  let items = 0;
  for (const it of doc.items) {
    const t = itemTotal(it, doc);
    items += t;
    byCat[catOf(it)] = (byCat[catOf(it)] || 0) + t;
  }
  let work = 0, paid = 0;
  for (const c of doc.contractors || []) {
    work += Number(c.price) || 0;
    paid += (c.payments || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  }
  if (work) byCat.work = (byCat.work || 0) + work;
  const total = items + work;

  // Срок: най-късната доставка
  let ready = null, readyItem = null;
  for (const it of doc.items) {
    const eta = itemEta(it);
    if (eta && (!ready || eta > ready)) { ready = eta; readyItem = it; }
  }
  for (const c of doc.contractors || []) {
    if (c.end) { const d = new Date(c.end + 'T12:00:00'); if (!ready || d > ready) { ready = d; readyItem = { name: c.name, contractor: true }; } }
  }

  const sched = scheduleStages(doc);
  const lastSt = sched[sched.length - 1];
  if (lastSt && lastSt.s.status !== 'done' && (!ready || lastSt.end > ready)) { ready = lastSt.end; readyItem = { name: 'етап „' + lastSt.s.name + '“', stage: true }; }
  const area = doc.rooms.reduce((s, r) => s + roomArea(r), 0);
  const signals = [];
  // материал, който пристига след началото на етапа, за който трябва
  for (const it of doc.items) {
    const st = stageOf(doc, it); if (!st || st.status === 'done') continue;
    const x = sched.find((q) => q.s === st), eta = itemEta(it);
    if (x && eta && eta > x.start) signals.push({ kind: 'wa', item: it.id, text: `${eff(it).name} пристига ${fDate(eta)}, след началото на „${st.name}“ (${fDate(x.start)})` });
  }
  if (doc.budget && total > doc.budget) signals.push({ kind: 'bad', text: `Над бюджета с ${money(total - doc.budget, doc)}` });
  for (const r of doc.rooms) {
    const placed = doc.items.filter((i) => i.roomId === r.id && i.placed);
    for (let a = 0; a < placed.length; a++) {
      const A = itemCorners(placed[a], 1), RP = roomPoly(r);
      const outside = A.some(([x, y]) => !inPoly(RP, x, y));
      if (outside) signals.push({ kind: 'bad', item: placed[a].id, room: r.id, text: `${eff(placed[a]).name} излиза извън стаята (${r.name})` });
      for (let b = a + 1; b < placed.length; b++) {
        if (isMounted(placed[a]) || isMounted(placed[b])) continue; // телевизор върху шкаф, климатик на стената
        if (polysOverlap(A, itemCorners(placed[b], 1))) signals.push({ kind: 'wa', item: placed[a].id, room: r.id, text: `${eff(placed[a]).name} се застъпва с ${eff(placed[b]).name}` });
      }
      for (const dr of r.doors || []) {
        if (dr.open || dr.out || guessKind(placed[a], eff(placed[a]).name) === 'ac') continue; // навън: крилото не влиза в стаята
        if (polysOverlap(itemCorners(placed[a], 2), rectPts(doorRect(r, dr)))) signals.push({ kind: 'bad', item: placed[a].id, room: r.id, text: `${eff(placed[a]).name} пречи на вратата да се отваря` });
      }
    }
  }
  for (const it of doc.items) {
    const h = it.priceHistory || [];
    if (h.length >= 2 && h[h.length - 1].p < h[h.length - 2].p) signals.push({ kind: 'ok', item: it.id, text: `${eff(it).name} поевтиня с ${money(h[h.length - 2].p - h[h.length - 1].p, doc)}` });
  }
  return { total, items, work, paid, byCat, ready, readyItem, area, signals };
}

// ---------- Форматиране ----------
const nf0 = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 2 });
export function money(v, doc) {
  const c = (doc && doc.currency) || '€';
  const n = Math.abs(v) >= 100 ? nf0.format(Math.round(v)) : nf2.format(v);
  return `${n} ${c}`;
}
export const num = (v, d = 1) => new Intl.NumberFormat('bg-BG', { maximumFractionDigits: d }).format(v);
const DOW = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const MON = ['яну', 'фев', 'мар', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек'];
export const fDate = (d) => (d ? `${d.getDate()} ${MON[d.getMonth()]}` : '—');
export const fDateLong = (d) => (d ? `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}` : '—');
export const daysFromNow = (d) => (d ? Math.ceil((d - new Date()) / 86400000) : 0);

// ---------- Разчитане на текст от страница на магазин ----------
export function parseDims(text) {
  const t = String(text || '');
  const sec = t.search(/Размери на продукта|Product dimensions|Размери/i);
  const txt = (sec >= 0 ? t.slice(sec, sec + 3000) : t).replace(/\s+/g, ' ');
  const n = (re) => { const m = txt.match(re); if (!m) return null; const v = parseFloat(m[1].replace(',', '.')); const u = (m[2] || '').toLowerCase(); return Math.round(v * (u === 'мм' || u === 'mm' ? 0.1 : u === 'м' || u === 'm' ? 100 : 1)); };
  const U = '\\s*:?\\s*([\\d.,]+)\\s*(см|cm|мм|mm|м|m)?';
  const L = n(new RegExp('(?:Дължина|Length)' + U, 'i')), W = n(new RegExp('(?:Ширина|Широчина|Width)' + U, 'i'));
  const D = n(new RegExp('(?:Дълбочина|Depth)' + U, 'i')), H = n(new RegExp('(?:Височина|Height)' + U, 'i'));
  if (D && W) return { w: W, d: D, h: H };
  if (L && W) return { w: Math.max(L, W), d: Math.min(L, W), h: H };
  const m = t.match(/(\d{2,3})\s*[x×х]\s*(\d{2,3})(?:\s*[x×х]\s*(\d{2,3}))?\s*(см|cm)/i);
  if (m) return { w: +m[1], d: +m[2], h: m[3] ? +m[3] : H };
  return { w: W || null, d: null, h: H };
}
export function parsePrice(text) {
  const m = String(text || '').match(/(\d{1,3}(?:[  .]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(€|EUR|евро|лв\.?|BGN)/i);
  if (!m) return null;
  let s = m[1].replace(/[  ]/g, '');
  if (/[.,]\d{1,2}$/.test(s)) s = s.replace(/[.,](?=\d{3})/g, '').replace(',', '.'); else s = s.replace(/[.,]/g, '');
  const v = parseFloat(s);
  return isFinite(v) && v > 0 ? v : null;
}

// ---------- Вид мебел за 3D ----------
export const KINDS = [
  ['auto', 'Автоматично'], ['sofa', 'Диван'], ['corner', 'Ъглов диван'], ['armchair', 'Фотьойл'], ['table', 'Маса'], ['desk', 'Бюро'],
  ['chair', 'Стол'], ['bed', 'Легло'], ['wardrobe', 'Гардероб'], ['cabinet', 'Шкаф / скрин'], ['nightstand', 'Нощно шкафче'],
  ['shelf', 'Библиотека / етажерка'], ['tv', 'Телевизор'], ['fridge', 'Хладилник'], ['washer', 'Пералня / съдомиялна'],
  ['oven', 'Фурна / печка'], ['bath', 'Вана'], ['shower', 'Душ кабина'], ['sink', 'Мивка'], ['toilet', 'Тоалетна'], ['kitchen', 'Кухненски шкафове'],
  ['ac', 'Климатик'], ['upper', 'Горни шкафове'], ['hob', 'Котлони'], ['ksink', 'Кухненска мивка'], ['hood', 'Абсорбатор'], ['box', 'Кутия'],
];

const RULES = [
  [/ъглов\s*диван|ъгл/i, 'corner'], [/диван|канапе|sofa/i, 'sofa'], [/фотьойл|кресло|armchair/i, 'armchair'],
  [/бюро|desk/i, 'desk'], [/маса|table/i, 'table'], [/стол|табуретка|chair|stool/i, 'chair'],
  [/легло|спалня|bed\b/i, 'bed'], [/гардероб|wardrobe/i, 'wardrobe'], [/нощн/i, 'nightstand'],
  [/горни шкаф|горен ред/i, 'upper'], [/абсорбатор|аспиратор/i, 'hood'], [/котлон|плот за готвене|индукц/i, 'hob'], [/кухненска мивка/i, 'ksink'],
  [/библиотек|етажерк|стелаж|рафт|shelf|bookcase/i, 'shelf'], [/кухн|долни шкаф/i, 'kitchen'],
  [/шкаф|скрин|бюфет|комод|витрина|cabinet|dresser/i, 'cabinet'], [/телевизор|\btv\b|тв\b/i, 'tv'],
  [/хладилник|фризер|fridge/i, 'fridge'], [/пералн|сушилн|съдомиял|washer/i, 'washer'], [/фурна|печка|котлон|oven/i, 'oven'],
  [/вана|bath/i, 'bath'], [/душ/i, 'shower'], [/мивка|умивалник|sink/i, 'sink'], [/тоалет|клозет|wc|toilet/i, 'toilet'],
  [/климатик/i, 'ac'],
];
export function guessKind(it, name) {
  if (it.kind && it.kind !== 'auto') return it.kind;
  for (const [re, k] of RULES) if (re.test(name || '')) return k;
  return 'box';
}


// Телевизорът стои върху мебел или на стената, климатикът е горе на стената: не се броят за застъпване.
export function isMounted(it) { const k = guessKind(it, eff(it).name); return ['tv', 'ac', 'upper', 'hob', 'ksink', 'hood'].includes(k); }

// ---------- Покрития: под и стени от материалите в стаята ----------
const COLORW = [[/бял|бяло|white/, '#ecebe6'], [/черн|black/, '#34342f'], [/антрацит|графит/, '#4a4d50'], [/сив|grey|gray|бетон/, '#a3a39e'],
  [/беж|крем|пясъч|слонова/, '#d8c6a6'], [/венге/, '#4a3426'], [/орех|walnut/, '#7a5236'], [/бук/, '#c9925f'], [/дъб|oak/, '#c8a273'],
  [/син|blue/, '#7d9cbc'], [/зелен|маслин|мента/, '#8fae8f'], [/жълт/, '#e2c86a'], [/червен|теракот/, '#b4614b'], [/розов|пудра/, '#dcb4ae'], [/мрамор|marble/, '#e6e3de']];
const DEF = { wood: '#c49a6c', tile: '#d6d2ca', carpet: '#a9a299', paint: '#efe9df' };
export function finishOf(it) {
  if (it.cat !== 'material' || it.surface === 'none') return null;
  const e = eff(it), n = (e.name || '').toLowerCase();
  let pat = /ламинат|паркет|дюшеме|дърв|винил|spc|lvt/.test(n) ? 'wood' : /плочк|теракот|гранитогрес|фаянс|мрамор|tile/.test(n) ? 'tile'
    : /мокет|килим/.test(n) ? 'carpet' : /боя|латекс|тапет|мазил|шпакл|paint/.test(n) ? 'paint' : null;
  const surf = it.surface === 'floor' || it.surface === 'walls' ? it.surface : it.qtyAuto === 'floor' || it.qtyAuto === 'walls' ? it.qtyAuto
    : /фаянс|боя|латекс|тапет|стен|мазил|шпакл/.test(n) ? 'walls' : pat && pat !== 'paint' ? 'floor' : null;
  if (!surf) return null;
  if (!pat) pat = surf === 'walls' ? 'paint' : 'tile';
  let tw = 60, td = 60;
  const m = n.match(/(\d{2,4})\s*[x×х*]\s*(\d{2,4})/);
  if (m) { let a = +m[1], b = +m[2]; if (a > 200 || b > 200) { a /= 10; b /= 10; } if (a >= 5 && b >= 5) { tw = a; td = b; } }
  else if (/фаянс/.test(n)) { tw = 25; td = 40; }
  const cw = COLORW.find(([re]) => re.test(n));
  return { id: it.id, name: e.name, surf, pat, tw, td, color: it.color || (cw ? cw[1] : DEF[pat]), sure: !!(it.color || cw), img: e.img };
}
export function roomFinishes(doc, room) {
  const out = { floor: null, walls: null };
  for (const it of doc.items) {
    if (it.roomId !== room.id) continue;
    const f = finishOf(it); if (f && !out[f.surf]) out[f.surf] = f;
  }
  // без избран материал: подът и стените идват от стила на стаята
  const st = styleOf(room);
  if (st) {
    if (!out.floor) out.floor = { id: null, name: st.floorName + ' (стил)', surf: 'floor', pat: st.floor[0], tw: st.floor[2] || 60, td: st.floor[3] || 60, color: st.floor[1], sure: true, style: true };
    if (!out.walls) out.walls = { id: null, name: st.wallName + ' (стил)', surf: 'walls', pat: 'paint', tw: 60, td: 60, color: st.walls, sure: true, style: true };
  }
  return out;
}

// Готови стилове: цвят на стените, под и цветове на мебелите (меки и дървени части)
export const STYLES = [
  { id: 'scandi', name: 'Скандинавски', walls: '#f3f0ea', wallName: 'Бяла боя, топла', floor: ['wood', '#dcc39c'], floorName: 'Светъл дъб', soft: '#c9c6bf', wood: '#d9bf96', accent: '#7f9c8a', note: 'светло, дърво, сиво и зелено' },
  { id: 'japandi', name: 'Японди', walls: '#ebe4d8', wallName: 'Пясъчна боя', floor: ['wood', '#c8ab83'], floorName: 'Натурален дъб', soft: '#b3a794', wood: '#6f5a46', accent: '#4a4a45', note: 'спокойно, бежово и тъмно дърво' },
  { id: 'modern', name: 'Модерен', walls: '#e6e5e2', wallName: 'Светлосива боя', floor: ['tile', '#c4c2bd', 120, 60], floorName: 'Гранитогрес 120×60 сив', soft: '#55595e', wood: '#35353a', accent: '#c7a26b', note: 'сиво, графит и златисто' },
  { id: 'classic', name: 'Класически', walls: '#efe2cc', wallName: 'Кремава боя', floor: ['wood', '#93633d'], floorName: 'Паркет орех', soft: '#7c5a48', wood: '#6a4529', accent: '#a88b55', note: 'топло, орех и кафяво' },
  { id: 'industrial', name: 'Индустриален', walls: '#bdb8b1', wallName: 'Бетонов ефект', floor: ['wood', '#6c5541'], floorName: 'Тъмен дъб', soft: '#8b5a3a', wood: '#2c2c2c', accent: '#4c5560', note: 'бетон, черен метал и кожа' },
  { id: 'boho', name: 'Бохо', walls: '#ead9c3', wallName: 'Топъл пясък', floor: ['wood', '#b98b5d'], floorName: 'Мед дъб', soft: '#c48a5f', wood: '#a37a4f', accent: '#6f8a5c', note: 'теракота, ратан и растения' },
];
export const styleOf = (room) => (room && room.style && STYLES.find((s) => s.id === room.style)) || null;
const SOFT_KINDS = ['sofa', 'armchair', 'corner', 'bed', 'chair'];
const APPL_KINDS = ['tv', 'fridge', 'washer', 'oven', 'hob', 'hood', 'ac', 'ksink', 'sink', 'toilet', 'bath', 'shower'];
// цветът на мебел по стила (само ако не е избран собствен цвят)
export function styleColor(room, kind) {
  const st = styleOf(room); if (!st || room.styleFurn === false || APPL_KINDS.includes(kind)) return null;
  return SOFT_KINDS.includes(kind) ? st.soft : st.wood;
}

// ---- Етажи: един проект може да има няколко етажа (мезонет, къща). Бюджетът и етапите са общи. ----
// doc.floors = [{id, name}], room.floor = id. Без doc.floors проектът е с един етаж (id 'f1').
export const F1 = 'f1';
export function floorsOf(doc) { return doc && Array.isArray(doc.floors) && doc.floors.length ? doc.floors : [{ id: F1, name: 'Етаж 1' }]; }
export const multiFloor = (doc) => floorsOf(doc).length > 1;
export function floorOf(doc, r) { const fs = floorsOf(doc); return r && fs.some((f) => f.id === r.floor) ? r.floor : fs[0].id; }
export const floorName = (doc, id) => (floorsOf(doc).find((f) => f.id === id) || floorsOf(doc)[0]).name;
export const floorRooms = (doc, fid) => doc.rooms.filter((r) => floorOf(doc, r) === fid);
// името на стаята с етажа, когато етажите са повече от един (за списъци, бюджет, печат)
export function roomLabel(doc, r) { return r ? (multiFloor(doc) ? `${r.name} · ${floorName(doc, floorOf(doc, r))}` : r.name) : ''; }
// стаите във височина: всеки етаж започва над най-високата стая на долния (+ плоча)
export function floorElev(doc, slab = 30) {
  const out = {}; let y = 0;
  for (const f of floorsOf(doc)) { out[f.id] = y; const rs = floorRooms(doc, f.id); y += (rs.length ? Math.max(...rs.map((r) => Number(r.h) || 260)) : 260) + slab; }
  return out;
}
// нов етаж: при първия допълнителен всички стаи получават изрично етаж 1
export function addFloor(d, name) {
  if (!Array.isArray(d.floors) || !d.floors.length) d.floors = [{ id: F1, name: 'Етаж 1' }];
  for (const r of d.rooms) if (!d.floors.some((f) => f.id === r.floor)) r.floor = d.floors[0].id;
  const f = { id: uid(), name: name || `Етаж ${d.floors.length + 1}` };
  d.floors.push(f); return f;
}
