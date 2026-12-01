// Шаблони за нов проект: типични жилища с ориентировъчни материали, труд, мебели и етапи.
import { newRoom, newItem, newProject, uid, todayStr, STAGE_TPL } from './model.js?v=2612011548';

const NOTE = 'ориентировъчна цена от шаблона';
// типове стаи: какво има за ремонт и обзавеждане
function finishes(r, type) {
  const wet = type === 'bath' || type === 'wc', tiled = wet || type === 'kitchen' || type === 'hall';
  const I = (p) => newItem({ roomId: r.id, placed: false, note: NOTE, days: 3, ...p });
  const out = [
    I({ cat: 'material', name: 'Шпакловка и грунд за стени', unit: 'м²', qtyAuto: 'walls', price: 1.6, surface: 'none' }),
    I({ cat: 'work', name: 'Шпакловане (труд)', unit: 'м²', qtyAuto: 'walls', price: 6 }),
  ];
  if (wet) {
    out.push(I({ cat: 'material', name: 'Хидроизолация', unit: 'м²', qtyAuto: 'floor', price: 6, surface: 'none' }));
    out.push(I({ cat: 'material', name: 'Фаянс 25×40 бял', unit: 'м²', qtyAuto: 'walls', price: 18 }));
  } else {
    out.push(I({ cat: 'material', name: 'Латекс боя бяла', unit: 'м²', qtyAuto: 'walls', price: 1.5 }));
    out.push(I({ cat: 'work', name: 'Боядисване (труд)', unit: 'м²', qtyAuto: 'walls', price: 4 }));
  }
  if (tiled) {
    out.push(I({ cat: 'material', name: 'Гранитогрес 60×60 светлосив', unit: 'м²', qtyAuto: 'floor', price: 22 }));
    out.push(I({ cat: 'material', name: 'Лепило и фуга за плочки', unit: 'м²', qtyAuto: wet ? 'walls' : 'floor', price: 2.5, surface: 'none' }));
    out.push(I({ cat: 'work', name: wet ? 'Лепене на плочки и фаянс (труд)' : 'Лепене на плочки (труд)', unit: 'м²', qtyAuto: wet ? 'walls' : 'floor', price: 20 }));
  } else {
    out.push(I({ cat: 'material', name: 'Ламинат дъб 8 мм', unit: 'м²', qtyAuto: 'floor', price: 13 }));
    out.push(I({ cat: 'work', name: 'Полагане на ламинат (труд)', unit: 'м²', qtyAuto: 'floor', price: 6 }));
  }
  out.push(I({ cat: 'material', name: 'Ел. точки (контакти, ключове)', unit: 'бр', qty: { living: 8, bed: 6, kids: 6, kitchen: 10, studiokitchen: 8, bath: 4, wc: 2, hall: 3 }[type] || 4, price: 30, surface: 'none' }));
  return out;
}
function furnish(r, type) {
  const P = (p) => newItem({ roomId: r.id, note: NOTE, days: 14, ...p });
  const U = (p) => P({ placed: false, ...p });
  const { w, d } = r;
  if (type === 'living') return [
    P({ name: 'Диван 3-местен', price: 750, w: 220, d: 95, h: 85, placed: true, x: Math.round(w / 2 - 110), y: d - 105 }),
    P({ name: 'Холна маса', price: 120, w: 100, d: 55, h: 45, placed: true, x: Math.round(w / 2 - 50), y: Math.round(d / 2 - 27) }),
    P({ name: 'ТВ шкаф', price: 220, w: 160, d: 40, h: 50, placed: true, x: Math.round(w / 2 - 80), y: 5 }),
    P({ cat: 'appliance', name: 'Телевизор 55"', price: 550, w: 123, d: 8, h: 72, placed: true, x: Math.round(w / 2 - 62), y: 15, watts: 90, hours: 4 }),
  ];
  if (type === 'bed' || type === 'kids') {
    const bw = type === 'kids' ? 90 : 160, bd = 200;
    return [
      P({ name: type === 'kids' ? 'Единично легло' : 'Спалня 160×200', price: type === 'kids' ? 250 : 550, w: bw, d: bd, h: 45, placed: true, x: Math.round(w / 2 - bw / 2), y: 5 }),
      P({ name: 'Матрак', price: type === 'kids' ? 180 : 400, w: bw, d: bd, h: 20, placed: false }),
      P({ name: 'Гардероб', price: 450, w: 150, d: 60, h: 220, placed: true, x: 10, y: d - 65 }),
      ...(type === 'kids' ? [P({ name: 'Бюро', price: 150, w: 110, d: 60, h: 75, placed: true, x: w - 115, y: 5 })] : [P({ name: 'Нощно шкафче', price: 70, w: 45, d: 40, h: 50, placed: true, x: Math.max(0, Math.round(w / 2 - bw / 2) - 50), y: 5 })]),
    ];
  }
  if (type === 'kitchen' || type === 'studiokitchen') return [
    U({ name: 'Кухненски шкафове (долни и горни)', price: type === 'studiokitchen' ? 1600 : 2600, days: 30 }),
    U({ name: 'Работен плот', price: 300, days: 14 }),
    U({ cat: 'appliance', name: 'Хладилник с фризер', price: 650, w: 60, d: 65, h: 185, watts: 40, hours: 24 }),
    U({ cat: 'appliance', name: 'Фурна за вграждане', price: 400, w: 60, d: 57, h: 60 }),
    U({ cat: 'appliance', name: 'Индукционен плот', price: 350, w: 60, d: 52, h: 6 }),
    U({ cat: 'appliance', name: 'Аспиратор', price: 180, w: 60, d: 50, h: 20 }),
    ...(type === 'kitchen' ? [U({ cat: 'appliance', name: 'Съдомиялна за вграждане', price: 450, w: 60, d: 55, h: 82 })] : []),
    U({ name: 'Мивка и смесител за кухня', price: 180 }),
  ];
  if (type === 'bath') return [
    U({ name: 'Тоалетна чиния', price: 180, w: 37, d: 55, h: 40 }),
    U({ name: 'Мивка с шкаф', price: 230, w: 60, d: 46, h: 85 }),
    U({ name: 'Душ кабина', price: 380, w: 90, d: 90, h: 200 }),
    U({ name: 'Смесители (душ и мивка)', price: 180 }),
    U({ cat: 'appliance', name: 'Бойлер 80 л', price: 260, watts: 2000, hours: 2 }),
    U({ cat: 'work', name: 'ВиК инсталация (труд)', unit: 'бр', qty: 6, price: 60 }),
  ];
  if (type === 'wc') return [U({ name: 'Тоалетна чиния', price: 180, w: 37, d: 55, h: 40 }), U({ name: 'Малка мивка', price: 90 })];
  if (type === 'hall') return [U({ name: 'Шкаф за обувки и закачалка', price: 260 })];
  return [];
}

// [име, ширина, дълбочина, тип]
export const TEMPLATES = [
  { id: 'sample', name: 'Примерен', note: '4 стаи с няколко мебели, за да разгледаш' },
  { id: 'blank', name: 'Празен', note: 'една стая, всичко добавяш сам' },
  { id: 'studio', name: 'Гарсониера', note: '≈ 35 м²: стая, кухненски бокс, баня, антре', rooms: [['Стая', 450, 400, 'bed'], ['Кухненски бокс', 250, 200, 'studiokitchen'], ['Баня', 200, 180, 'bath'], ['Антре', 200, 140, 'hall']] },
  { id: 'two', name: 'Двустаен', note: '≈ 60 м²: хол с кухня, спалня, баня, антре', rooms: [['Хол', 480, 400, 'living'], ['Кухня', 300, 260, 'kitchen'], ['Спалня', 400, 350, 'bed'], ['Баня', 230, 200, 'bath'], ['Антре', 250, 150, 'hall']] },
  { id: 'three', name: 'Тристаен', note: '≈ 85 м²: хол, кухня, 2 спални, баня, тоалетна', rooms: [['Хол', 500, 400, 'living'], ['Кухня', 350, 300, 'kitchen'], ['Спалня', 400, 360, 'bed'], ['Детска', 350, 320, 'kids'], ['Баня', 230, 200, 'bath'], ['Тоалетна', 120, 150, 'wc'], ['Коридор', 400, 130, 'hall']] },
  { id: 'bath', name: 'Ремонт на баня', note: 'само банята: къртене, ВиК, плочки, санитария', rooms: [['Баня', 230, 200, 'bath']], only: 'bath' },
  { id: 'kitchen', name: 'Нова кухня', note: 'шкафове, уреди, плочки и ел. точки', rooms: [['Кухня', 350, 300, 'kitchen']], only: 'kitchen' },
];

export function buildTemplate(id, name, { reno = true, furn = true } = {}) {
  const doc = newProject(name);
  if (id === 'sample') return doc;
  const t = TEMPLATES.find((x) => x.id === id);
  if (!t || !t.rooms) { doc.items = []; doc.rooms = doc.rooms.slice(0, 1); doc.rooms[0].name = 'Стая 1'; doc.budget = 0; return doc; }
  doc.rooms = []; doc.items = []; doc.budget = 0;
  for (const [n, w, d, type] of t.rooms) {
    const r = newRoom(n, w, d);
    if (type === 'wc' || type === 'bath' || type === 'hall') { r.windows = type === 'bath' && t.only ? r.windows : []; r.doors[0].width = 70; r.doors[0].off = Math.max(10, w - 85); }
    doc.rooms.push(r);
    if (reno) doc.items.push(...finishes(r, type));
    if (furn) doc.items.push(...furnish(r, type));
  }
  if (t.only === 'bath' && reno) {
    const r = doc.rooms[0];
    doc.items.unshift(newItem({ roomId: r.id, cat: 'work', name: 'Къртене на стари плочки и извозване', unit: 'м²', qtyAuto: 'walls', price: 8, placed: false, note: NOTE }));
  }
  if (reno) { doc.stages = STAGE_TPL.filter((s) => !t.only || !['floor', 'doors'].includes(s.key)).map((s) => ({ id: uid(), ...s, status: 'todo', crewId: '', note: '' })); doc.stagesStart = todayStr(); }
  return doc;
}

// копие на съществуващ проект: стаите и позициите, без снимки, майстори, бележки и статуси
export function cloneAsTemplate(src, name) {
  const doc = JSON.parse(JSON.stringify(src));
  doc.name = name; doc.createdAt = todayStr();
  doc.contractors = []; doc.receipts = [];
  for (const r of doc.rooms) r.photos = [];
  for (const it of doc.items) { it.status = 'toorder'; it.orderedAt = ''; delete it.receipt; it.priceHistory = it.price ? [{ t: todayStr(), p: it.price }] : []; }
  for (const s of doc.stages || []) { s.status = 'todo'; delete s.startedAt; delete s.doneAt; s.crewId = ''; }
  if (doc.stages) doc.stagesStart = todayStr();
  return doc;
}
