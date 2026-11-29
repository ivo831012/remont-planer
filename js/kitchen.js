// Кухня наведнъж: долен и горен ред шкафове по стените (права, Г, П, с остров), плот и уреди.
import { html, useState } from '../vendor/preact-htm.js';
<<<<<<< HEAD
import { Modal, NumIn, toast } from './ui.js?v=2611290020';
import { roomWalls, wallName, wallOf, doorRect, uid, rotFacing, footprint } from './model.js?v=2611290020';
=======
import { Modal, NumIn, toast } from './ui.js?v=2611290020';
import { roomWalls, wallName, wallOf, doorRect, uid, rotFacing, footprint } from './model.js?v=2611290020';
>>>>>>> svetlina-3d

const LAYOUTS = [['line', 'Права'], ['L', 'Г-образна'], ['U', 'П-образна'], ['island', 'Права с остров']];
const APPS = [
  ['sink', 'Мивка със смесител', 180], ['hob', 'Котлони (плот за готвене)', 300], ['hood', 'Абсорбатор', 200],
  ['oven', 'Фурна за вграждане', 400], ['dw', 'Съдомиялна за вграждане', 450], ['fridge', 'Хладилник', 700], ['micro', 'Микровълнова', 120],
];
const axis = (W) => Math.abs(W.n[0]) > 0.99 || Math.abs(W.n[1]) > 0.99;

// правоъгълник на мебел, долепена с гръб до стената W, от t0 до t1 по стената, на дълбочина s0..s1 навътре
function onWall(W, t0, t1, s0, s1) {
  const pts = [[t0, s0], [t1, s0], [t0, s1], [t1, s1]].map(([t, s]) => [W.o[0] + W.a[0] * t + W.n[0] * s, W.o[1] + W.a[1] * t + W.n[1] * s]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const rot = rotFacing(W.n);
  return { x: Math.round(Math.min(...xs)), y: Math.round(Math.min(...ys)), w: Math.round(t1 - t0), d: Math.round(s1 - s0), rot };
}
// кой край на страничната стена S опира в стената M (0 = началото, 1 = края)
const cornerEnd = (S, M) => { const s = (t) => (S.o[0] + S.a[0] * t - M.o[0]) * M.n[0] + (S.o[1] + S.a[1] * t - M.o[1]) * M.n[1]; return Math.abs(s(0)) < Math.abs(s(S.len)) ? 0 : 1; };
// интервал без прозорците на стената (горните шкафове не ги закриват)
function minus(a, b, holes) {
  let segs = [[a, b]];
  for (const [h0, h1] of holes) segs = segs.flatMap(([x, y]) => (h1 <= x || h0 >= y ? [[x, y]] : [[x, Math.min(y, h0)], [Math.max(x, h1), y]]));
  return segs.filter(([x, y]) => y - x >= 30);
}

export function buildKitchen(room, o) {
  const ws = roomWalls(room), i = ws.findIndex((w) => w.key === o.wall); if (i < 0) throw new Error('Избери стена.');
  const N = ws.length, M = ws[i], prev = ws[(i + N - 1) % N], next = ws[(i + 1) % N];
  const D = o.depth, items = [], base = { roomId: room.id, group: 'kitchen', store: '', days: 21, status: 'toorder', placed: true };
  const sides = o.layout === 'L' ? [o.side === 'prev' ? prev : next] : o.layout === 'U' ? [prev, next] : [];
  if (![M, ...sides].every(axis)) throw new Error('Кухнята се нарежда само по прави (хоризонтални или вертикални) стени.');
  const winHoles = (W) => (room.windows || []).filter((w) => wallOf(room, w.wall).key === W.key).map((w) => [w.off - 5, w.off + w.width + 5]);
  const runs = []; // [{W, a, b}] долни шкафове
  let mA = 0, mB = M.len;
  // хладилникът е в свободния край на основната стена (или в края на дясната страна при П)
  let fridgeAt = null;
  if (o.apps.fridge) {
    if (o.layout === 'U') fridgeAt = { W: next, end: cornerEnd(next, M) === 0 ? 1 : 0 };
    else if (o.layout === 'L') { const S = sides[0]; const touchesStart = Math.abs((M.o[0] - S.o[0]) * S.n[0] + (M.o[1] - S.o[1]) * S.n[1]) < 2; fridgeAt = { W: M, end: touchesStart ? 1 : 0 }; }
    else fridgeAt = { W: M, end: 1 };
  }
  // шкафовете не трябва да пречат на вратите: скъсявам реда от страната на вратата
  const blocked = (W, a, b) => (room.doors || []).some((dr) => { const R = onWall(W, a, b, 0, D), F = { x: R.x, y: R.y, ...footprint(R) }, X = dr.open || dr.out ? (() => { const w = wallOf(room, dr.wall); return onWall(w, dr.off, dr.off + dr.width, 0, 40); })() : doorRect(room, dr), Xw = X.rot != null ? footprint(X).w : X.w, Xd = X.rot != null ? footprint(X).d : X.d;
    return F.x < X.x + Xw - 2 && X.x < F.x + F.w - 2 && F.y < X.y + Xd - 2 && X.y < F.y + F.d - 2; });
  const fit = (W, a, b) => {
    if (!blocked(W, a, b)) return [a, b];
    let b2 = b; while (b2 - a > 30 && blocked(W, a, b2)) b2 -= 5;
    let a2 = a; while (b - a2 > 30 && blocked(W, a2, b)) a2 += 5;
    const okB = !blocked(W, a, b2) ? b2 - a : 0, okA = !blocked(W, a2, b) ? b - a2 : 0;
    return okB >= okA ? [a, okB ? b2 : a] : [a2, b];
  };
  const runOn = (W, a, b) => {
    [a, b] = fit(W, a, b);
    if (fridgeAt && fridgeAt.W === W) { if (fridgeAt.end === 1) { items.push({ ...base, cat: 'appliance', kind: 'fridge', name: 'Хладилник', price: o.apps.fridge, ...onWall(W, b - 62, b, 0, 66), h: 185, watts: 40, hours: 24 }); b -= 62; } else { items.push({ ...base, cat: 'appliance', kind: 'fridge', name: 'Хладилник', price: o.apps.fridge, ...onWall(W, a, a + 62, 0, 66), h: 185, watts: 40, hours: 24 }); a += 62; } }
    if (b - a >= 30) runs.push({ W, a, b });
  };
  runOn(M, mA, mB);
  for (const S of sides) { const e = cornerEnd(S, M); runOn(S, e === 0 ? D : 0, e === 0 ? S.len : S.len - D); }
  // ъглите: при „ъглов шкаф“ основният ред отстъпва квадрата в ъгъла за ъгловия шкаф; иначе основният ред минава през ъгъла
  // и страничният се долепя до него (застъпване). Горните редове винаги се срещат в ъгъла без дупка.
  const mainRun = runs.find((r) => r.W === M);
  for (const r of runs) { r.ua = r.a; r.ub = r.b; }
  const corners = [];
  for (const S of sides) {
    const sRun = runs.find((r) => r.W === S); if (!mainRun || !sRun) continue;
    const eM = cornerEnd(M, S), eS = cornerEnd(S, M);
    const mOk = eM === 0 ? mainRun.a <= 1 : mainRun.b >= M.len - 1, sOk = eS === 0 ? sRun.a <= D + 1 : sRun.b >= S.len - D - 1;
    if (!mOk || !sOk) continue;
    corners.push({ eM });
    if (eS === 0) sRun.ua = 35; else sRun.ub = S.len - 35;
    if (o.corner) { if (eM === 0) { mainRun.a = D; mainRun.ua = 35; } else { mainRun.b = M.len - D; mainRun.ub = M.len - 35; } }
  }
  let total = 0, cn = 0;
  for (const c of corners) {
    if (!o.corner) continue; cn++;
    const t0 = c.eM === 0 ? 0 : M.len - D;
    items.push({ ...base, cat: 'furniture', kind: 'kitchen', name: `Ъглов долен шкаф${corners.length > 1 ? ' ' + cn : ''}`, unit: 'бр', qty: 1, price: o.cornerLower, ...onWall(M, t0, t0 + D, 0, D), h: 90 });
    total += D;
    if (o.upper) { const u0 = c.eM === 0 ? 0 : M.len - 35; items.push({ ...base, cat: 'furniture', kind: 'upper', name: `Ъглов горен шкаф${corners.length > 1 ? ' ' + cn : ''}`, unit: 'бр', qty: 1, price: o.cornerUpper, ...onWall(M, u0, u0 + 35, 0, 35), h: 70, z: 145 }); }
  }
  runs.forEach((r, k) => {
    items.push({ ...base, cat: 'furniture', kind: 'kitchen', name: `Долни шкафове${runs.length > 1 ? ' ' + (k + 1) : ''}`, unit: 'м', qty: Math.round(r.b - r.a) / 100, price: o.lower, ...onWall(r.W, r.a, r.b, 0, D), h: 90 });
    total += r.b - r.a;
  });
  // мивка и котлони на основния ред
  const main = runs.find((r) => r.W === M) || runs[0];
  let hobT = null;
  if (main) {
    const L = main.b - main.a;
    if (o.apps.sink) { const c = main.a + L * 0.32; items.push({ ...base, cat: 'appliance', kind: 'ksink', name: 'Кухненска мивка със смесител', price: o.apps.sink, ...onWall(main.W, c - 40, c + 40, 6, D - 6), h: 2 }); }
    if (o.apps.hob) { hobT = main.a + L * 0.74; items.push({ ...base, cat: 'appliance', kind: 'hob', name: 'Котлони (плот за готвене)', price: o.apps.hob, ...onWall(main.W, hobT - 30, hobT + 30, 6, D - 6), h: 1, watts: 2000, hours: 0.6 }); }
    if (o.apps.hood) { const c = hobT ?? main.a + L * 0.74; items.push({ ...base, cat: 'appliance', kind: 'hood', name: 'Абсорбатор', price: o.apps.hood, ...onWall(main.W, c - 30, c + 30, 0, 50), h: 90, z: 155, watts: 150, hours: 0.5 }); }
  }
  // горен ред: над долните, без прозорците и мястото на абсорбатора
  if (o.upper) {
    let n = 0;
    for (const r of runs) {
      const holes = winHoles(r.W); if (o.apps.hood && r === main) { const c = hobT ?? r.a + (r.b - r.a) * 0.74; holes.push([c - 32, c + 32]); }
      for (const [a, b] of minus(r.ua ?? r.a, r.ub ?? r.b, holes)) { n++; items.push({ ...base, cat: 'furniture', kind: 'upper', name: `Горни шкафове ${n}`, unit: 'м', qty: Math.round(b - a) / 100, price: o.upperPrice, ...onWall(r.W, a, b, 0, 35), h: 70, z: 145 }); }
    }
  }
  if (o.layout === 'island') {
    const cx = room.w / 2, cy = room.d / 2;
    items.push({ ...base, cat: 'furniture', kind: 'kitchen', name: 'Остров', unit: 'м', qty: 1.8, price: o.lower, x: Math.round(cx - 90), y: Math.round(cy - 45), w: 180, d: 90, h: 90, rot: 0 });
    total += 180;
  }
  if (o.top && total) items.push({ ...base, placed: false, cat: 'material', name: 'Работен плот (термоустойчив)', unit: 'м', qty: Math.round(total) / 100, price: o.top });
  if (o.apps.oven) items.push({ ...base, placed: false, cat: 'appliance', name: 'Фурна за вграждане', price: o.apps.oven, watts: 2000, hours: 0.4 });
  if (o.apps.dw) items.push({ ...base, placed: false, cat: 'appliance', name: 'Съдомиялна за вграждане', price: o.apps.dw, watts: 1200, hours: 0.6 });
  if (o.apps.micro) items.push({ ...base, placed: false, cat: 'appliance', name: 'Микровълнова', price: o.apps.micro, watts: 800, hours: 0.1 });
  return items.map((x) => ({ ...x, id: uid() }));
}

export function KitchenModal({ doc, room, onClose, onApply }) {
  const walls = roomWalls(room).filter(axis);
  const hasDoor = (W) => (room.doors || []).some((d) => wallOf(room, d.wall).key === W.key);
  const best = walls.slice().sort((a, b) => (hasDoor(a) - hasDoor(b)) || b.len - a.len)[0];
  const all = roomWalls(room), bi = best ? all.findIndex((w) => w.key === best.key) : 0;
  const side0 = best && hasDoor(all[(bi + 1) % all.length]) && !hasDoor(all[(bi + all.length - 1) % all.length]) ? 'prev' : 'next';
  const [o, setO] = useState({ corner: true, cornerLower: 280, cornerUpper: 160, layout: 'L', wall: best ? best.key : '', side: side0, depth: 60, lower: 350, upper: true, upperPrice: 250, top: 80,
    apps: Object.fromEntries(APPS.map(([k, , p]) => [k, k === 'micro' ? 0 : p])) });
  const S = (p) => setO((x) => ({ ...x, ...p }));
  const old = doc.items.filter((i) => i.roomId === room.id && i.group === 'kitchen').length;
  const apply = () => { try { onApply(buildKitchen(room, { ...o, apps: Object.fromEntries(Object.entries(o.apps).filter(([, v]) => v > 0)) })); } catch (e) { toast(e.message, 4500); } };
  const lbl = (W) => `${wallName(W.key)} · ${Math.round(W.len)} см${hasDoor(W) ? ' · има врата' : ''}`;
  return html`<${Modal} title=${'Кухня в ' + room.name} onClose=${onClose} footer=${html`<button class="btn" onClick=${onClose}>Отказ</button><button class="btn pri" onClick=${apply}>${old ? 'Замени кухнята' : 'Нареди кухнята'}</button>`}>
    <div class="chips">${LAYOUTS.map(([k, n]) => html`<button class=${'chip' + (o.layout === k ? ' on' : '')} onClick=${() => S({ layout: k })}>${n}</button>`)}</div>
    <label class="fld"><span>${o.layout === 'U' ? 'Средната стена' : 'Основната стена'}</span><select class="in" value=${o.wall} onChange=${(e) => S({ wall: e.target.value })}>${walls.map((W) => html`<option value=${W.key}>${lbl(W)}</option>`)}</select></label>
    ${o.layout === 'L' ? html`<label class="fld"><span>Чупката е към</span><div class="chips"><button class=${'chip' + (o.side === 'prev' ? ' on' : '')} onClick=${() => S({ side: 'prev' })}>едната съседна стена</button><button class=${'chip' + (o.side === 'next' ? ' on' : '')} onClick=${() => S({ side: 'next' })}>другата съседна стена</button></div></label>` : null}
    ${o.layout === 'L' || o.layout === 'U' ? html`<label class="fld"><span>В ъгъла</span><div class="chips"><button class=${'chip' + (o.corner ? ' on' : '')} onClick=${() => S({ corner: true })}>Ъглов шкаф</button><button class=${'chip' + (!o.corner ? ' on' : '')} onClick=${() => S({ corner: false })}>Шкафовете се застъпват</button></div></label>
      ${o.corner ? html`<div class="grid2"><label class="fld"><span>Ъглов долен шкаф</span><${NumIn} value=${o.cornerLower} min=${0} suf="€/бр" onChange=${(v) => S({ cornerLower: v })}/></label>${o.upper ? html`<label class="fld"><span>Ъглов горен шкаф</span><${NumIn} value=${o.cornerUpper} min=${0} suf="€/бр" onChange=${(v) => S({ cornerUpper: v })}/></label>` : null}</div>` : html`<span class="mu" style="font-size:12.5px">Основният ред минава през ъгъла, а страничният се долепя до него. Няма дупка, но ъгълът е „сляп“ (труден достъп).</span>`}` : null}
    <div class="grid3">
      <label class="fld"><span>Долни шкафове</span><${NumIn} value=${o.lower} min=${0} suf="€/м" onChange=${(v) => S({ lower: v })}/></label>
      <label class="fld"><span>Работен плот</span><${NumIn} value=${o.top} min=${0} suf="€/м" onChange=${(v) => S({ top: v })}/></label>
      <label class="fld"><span>Дълбочина</span><${NumIn} value=${o.depth} min=${40} suf="см" onChange=${(v) => S({ depth: v })}/></label>
    </div>
    <div class="row" style="gap:10px"><button class=${'sw' + (o.upper ? ' on' : '')} onClick=${() => S({ upper: !o.upper })} aria-label="Горни шкафове"></button><span style="flex:1">Горни шкафове (без над прозорците и абсорбатора)</span>
      ${o.upper ? html`<div style="width:130px"><${NumIn} value=${o.upperPrice} min=${0} suf="€/м" onChange=${(v) => S({ upperPrice: v })}/></div>` : null}</div>
    <div class="box"><div class="box-h">Уреди и мивка <span class="mu" style="font-size:12px;font-weight:500">0 € = без него</span></div>
      ${APPS.map(([k, n]) => html`<div class="row" style="gap:10px"><span style="flex:1">${n}</span><div style="width:130px"><${NumIn} value=${o.apps[k]} min=${0} suf="€" onChange=${(v) => S({ apps: { ...o.apps, [k]: v } })}/></div></div>`)}
    </div>
    <span class="mu" style="font-size:12.5px">Шкафовете се броят на линеен метър. Мивката, котлоните, абсорбаторът и хладилникът се виждат на плана и в 3D, а фурната и съдомиялната влизат в бюджета (вградени са в шкафовете). После можеш да местиш и сменяш всичко поотделно.${old ? ` Досегашната кухня (${old} позиции) ще бъде заменена.` : ''}</span>
  <//>`;
}
