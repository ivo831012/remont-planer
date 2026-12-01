// Стаите като едно цяло: общи стени между съседни стаи, затваряне на процепите, общи врати и прозорци.
// Всяка стая си остава отделен полигон (room.poly + planX/planY), но две стени, които гледат една към друга
// на разстояние една дебелина (T), се смятат за една обща стена.
import { roomWalls, roomPoly } from './model.js?v=2612011451';
import { layoutRooms } from './overview.js?v=2612011451';
import { ensurePoly, normalize } from './shapeedit.js?v=2612011451';

export const T = 14;
const sameFloor = (a, b) => (a.floor || 'f1') === (b.floor || 'f1'); // стаите на друг етаж не са съседи // дебелина на вътрешната стена, см

const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

// стените на стая в абсолютни координати (по общия план)
export function wallsAt(r, ox, oy) {
  return roomWalls(r).map((w, i) => {
    const A = [w.o[0] + ox, w.o[1] + oy], B = [A[0] + w.a[0] * w.len, A[1] + w.a[1] * w.len];
    return { i, key: w.key, A, B, a: w.a, n: w.n, out: [-w.n[0], -w.n[1]], len: w.len };
  });
}

// две стени гледат една към друга: успоредни, с противоположни нормали и обща част поне min см
// gap = разстоянието между вътрешните им повърхности (T означава обща стена)
export function facing(e, f, min = 25) {
  if (Math.abs(e.a[0] * f.a[1] - e.a[1] * f.a[0]) > 0.05 || dot(e.n, f.n) > -0.95) return null;
  const gap = dot(sub(f.A, e.A), e.out);
  const t1 = dot(sub(f.A, e.A), e.a), t2 = dot(sub(f.B, e.A), e.a);
  const lo = Math.max(0, Math.min(t1, t2)), hi = Math.min(e.len, Math.max(t1, t2));
  if (hi - lo < min) return null;
  return { gap, lo, hi };
}

// отворите на съседните стаи, които са в обща стена с room — в координатите на room
export function foreignOps(doc, room, lay = layoutRooms(doc.rooms)) {
  const me = lay[room.id]; if (!me) return [];
  const mine = wallsAt(room, me.x, me.y), out = [];
  for (const o of doc.rooms) {
    if (o.id === room.id || !sameFloor(o, room)) continue;
    const q = lay[o.id]; if (!q) continue;
    const theirs = wallsAt(o, q.x, q.y);
    for (const [kind, list] of [['door', o.doors || []], ['window', o.windows || []]]) for (const d of list) {
      const f = theirs.find((w) => w.key === d.wall) || null; if (!f) continue;
      for (const e of mine) {
        const fc = facing(e, f, 10); if (!fc || Math.abs(fc.gap - T) > 10) continue;
        const P0 = [f.A[0] + f.a[0] * d.off, f.A[1] + f.a[1] * d.off], P1 = [f.A[0] + f.a[0] * (d.off + d.width), f.A[1] + f.a[1] * (d.off + d.width)];
        const t0 = dot(sub(P0, e.A), e.a), t1 = dot(sub(P1, e.A), e.a);
        const a = Math.max(0, Math.min(t0, t1)), b = Math.min(e.len, Math.max(t0, t1));
        if (b - a < 20) continue;
        const hingeAt = d.hinge !== 'r' ? t0 : t1; // пантата им, гледана от моята страна
        out.push({ id: 'f:' + o.id + ':' + d.id, foreign: true, from: o.name, fromId: o.id, kind, wall: e.key, off: Math.round(a), width: Math.round(b - a),
          hinge: Math.abs(hingeAt - a) < Math.abs(hingeAt - b) ? 'l' : 'r', out: kind === 'door' ? !d.out : false, open: !!d.open, h: d.h });
        break;
      }
    }
  }
  return out;
}

// Изравняване на целия имот: близките стени на съседни стаи стават обща стена (разстояние T),
// застъпените се раздалечават, двойните врати/прозорци в обща стена остават една.
export function fitRooms(doc, tol = 35) { // всеки етаж поотделно
  const by = new Map();
  for (const r of doc.rooms) { const k = r.floor || 'f1'; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  if (by.size < 2) return fitFloor(doc, tol);
  const res = { fixed: 0, dup: 0 };
  for (const rooms of by.values()) { const x = fitFloor({ ...doc, rooms }, tol); res.fixed += x.fixed; res.dup += x.dup; }
  return res;
}
function fitFloor(doc, tol) {
  const lay = layoutRooms(doc.rooms);
  const abs = {};
  for (const r of doc.rooms) { ensurePoly(r); const p = lay[r.id]; abs[r.id] = r.poly.map(([x, y]) => [x + p.x, y + p.y]); }
  let fixed = 0;
  for (let pass = 0; pass < 6; pass++) {
    const W = {}; for (const r of doc.rooms) W[r.id] = wallsAt({ poly: abs[r.id] }, 0, 0);
    const shift = {}; // room -> [per wall {s, ov}]
    for (const r of doc.rooms) shift[r.id] = W[r.id].map(() => null);
    for (const a of doc.rooms) for (const b of doc.rooms) {
      if (a.id >= b.id) continue;
      for (const e of W[a.id]) for (const f of W[b.id]) {
        const fc = facing(e, f); if (!fc) continue;
        if (fc.gap < -tol || fc.gap > T + tol || Math.abs(fc.gap - T) < 0.5) continue;
        const s = (fc.gap - T) / 2, ov = fc.hi - fc.lo;
        for (const [rid, w] of [[a.id, e.i], [b.id, f.i]]) { const c = shift[rid][w]; if (!c || ov > c.ov) shift[rid][w] = { s, ov }; }
      }
    }
    // стени в една линия (напр. външните стени на две съседни стаи): изравнявам ги, ако се разминават с малко
    for (const a of doc.rooms) for (const b of doc.rooms) {
      if (a.id >= b.id) continue;
      for (const e of W[a.id]) for (const f of W[b.id]) {
        if (shift[a.id][e.i] && shift[b.id][f.i]) continue;
        if (Math.abs(e.a[0] * f.a[1] - e.a[1] * f.a[0]) > 0.05 || dot(e.n, f.n) < 0.95) continue;
        const off = dot(sub(f.A, e.A), e.out); if (Math.abs(off) < 0.5 || Math.abs(off) > 12) continue;
        const t1 = dot(sub(f.A, e.A), e.a), t2 = dot(sub(f.B, e.A), e.a), lo = Math.min(t1, t2), hi = Math.max(t1, t2);
        const between = Math.max(lo - e.len, -hi); if (between > T + 12 || between < -1) continue; // съседни по дължина, не застъпени
        if (!shift[a.id][e.i]) shift[a.id][e.i] = { s: off / 2, ov: 0 };
        if (!shift[b.id][f.i]) shift[b.id][f.i] = { s: -off / 2, ov: 0 };
      }
    }
    let any = false;
    for (const r of doc.rooms) {
      const P = abs[r.id], N = P.length, ws = W[r.id];
      const Q = P.map((p) => [...p]);
      ws.forEach((w, i) => { const c = shift[r.id][i]; if (!c) return; any = true; if (pass === 0) fixed++;
        for (const j of [i, (i + 1) % N]) { Q[j][0] += w.out[0] * c.s; Q[j][1] += w.out[1] * c.s; } });
      abs[r.id] = Q;
    }
    if (!any) break;
  }
  // обратно в стаите: мебелите остават на мястото си
  for (const r of doc.rooms) {
    const p = lay[r.id];
    r.planX = p.x; r.planY = p.y;
    r.poly = abs[r.id].map(([x, y]) => [x - p.x, y - p.y]);
    normalize(r, doc.items.filter((i) => i.roomId === r.id));
  }
  // двойни отвори: ако съседът вече има врата/прозорец на същото място в общата стена, моят е излишен
  let dup = 0;
  const lay2 = layoutRooms(doc.rooms);
  for (const r of doc.rooms) {
    const fo = foreignOps(doc, r, lay2);
    for (const k of ['doors', 'windows']) {
      r[k] = (r[k] || []).filter((d) => {
        const twin = fo.find((f) => f.kind === (k === 'doors' ? 'door' : 'window') && f.wall === d.wall && doc.rooms.findIndex((z) => z.id === f.fromId) < doc.rooms.indexOf(r)
          && Math.min(d.off + d.width, f.off + f.width) - Math.max(d.off, f.off) > 0.5 * Math.min(d.width, f.width));
        if (twin) dup++;
        return !twin;
      });
    }
  }
  return { fixed, dup };
}

// стената на съседа, която е обща с моята стена wallKey (в абсолютни координати), ако има такава
export function sharedWall(doc, room, wallKey, lay = layoutRooms(doc.rooms)) {
  const me = lay[room.id], e = wallsAt(room, me.x, me.y).find((w) => w.key === wallKey); if (!e) return [];
  const res = [];
  for (const o of doc.rooms) {
    if (o.id === room.id || !sameFloor(o, room)) continue; const q = lay[o.id];
    for (const f of wallsAt(o, q.x, q.y)) { const fc = facing(e, f); if (fc && Math.abs(fc.gap - T) < 3) res.push({ room: o, wall: f }); }
  }
  return res;
}

// всички стени на съседите в координатите на room (за залепване при влачене)
export function neighbourWalls(doc, room, lay = layoutRooms(doc.rooms)) {
  const me = lay[room.id]; const out = [];
  for (const o of doc.rooms) { if (o.id === room.id || !sameFloor(o, room)) continue; const q = lay[o.id]; out.push(...wallsAt(o, q.x - me.x, q.y - me.y).map((w) => ({ ...w, room: o }))); }
  return out;
}
export { roomPoly };
