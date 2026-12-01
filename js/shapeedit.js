// Редакция на формата на стая след като е добавена (от скица или ръчно): ъгли, стени, точни дължини.
// Всичко работи върху room.poly; мебелите и вратите остават на мястото си в реалността.
import { roomPoly, roomWalls } from './model.js?v=2612011459';

const REV = { s: true, w: true }; // в правоъгълната стая долната и лявата стена вървят обратно на полигона
const RECT_I = { n: 0, e: 1, s: 2, w: 3 };

// правоъгълна стая → полигон, като вратите/прозорците/скосът минават на новите стени
export function ensurePoly(r) {
  if (r.poly && r.poly.length >= 3) return;
  r.poly = roomPoly(r).map((p) => [...p]);
  const len = (k) => (k === 'n' || k === 's' ? r.w : r.d);
  for (const o of [...(r.doors || []), ...(r.windows || [])]) {
    const k = o.wall in RECT_I ? o.wall : 's';
    if (REV[k]) o.off = Math.max(0, len(k) - o.off - o.width);
    o.wall = 'p' + RECT_I[k];
  }
  if (r.slope && r.slope.wall in RECT_I) {
    const k = r.slope.wall;
    if (REV[k]) for (const rw of r.roofWins || []) rw.off = Math.max(0, len(k) - rw.off - rw.width);
    r.slope.wall = 'p' + RECT_I[k];
  }
}

const allOps = (r) => [...(r.doors || []), ...(r.windows || [])];
const wi = (key) => (/^p\d+$/.test(key) ? Number(key.slice(1)) : -1);

// след промяна: стаята пак започва от (0,0); мебелите и мястото в общия план се местят обратно, за да не мърдат
export function normalize(r, items) {
  const P = r.poly; let mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity;
  for (const [x, y] of P) { mx = Math.min(mx, x); my = Math.min(my, y); Mx = Math.max(Mx, x); My = Math.max(My, y); }
  mx = Math.round(mx); my = Math.round(my);
  r.poly = P.map(([x, y]) => [Math.round(x - mx), Math.round(y - my)]);
  r.w = Math.round(Mx - mx); r.d = Math.round(My - my);
  if (mx || my) {
    for (const it of items) { it.x = Math.round((Number(it.x) || 0) - mx); it.y = Math.round((Number(it.y) || 0) - my); }
    for (const q of r.points || []) { q.x = Math.round(q.x - mx); q.y = Math.round(q.y - my); }
    if (Number.isFinite(r.planX)) { r.planX += mx; r.planY += my; }
  }
  // вратите и прозорците да не излизат извън стената си
  const ws = roomWalls(r);
  for (const o of allOps(r)) {
    const W = ws[wi(o.wall)]; if (!W) continue;
    o.width = Math.min(o.width, Math.max(30, Math.floor(W.len - 10)));
    o.off = Math.max(0, Math.min(Math.round(o.off), Math.floor(W.len - o.width)));
  }
}

// нов ъгъл в средата на стена i (стената се разделя на две)
export function insertVertex(r, i, pt) {
  const P = r.poly, N = P.length, a = P[i], b = P[(i + 1) % N];
  const L1 = Math.hypot(pt[0] - a[0], pt[1] - a[1]);
  P.splice(i + 1, 0, pt.map(Math.round));
  for (const o of allOps(r)) {
    const k = wi(o.wall); if (k < 0) continue;
    if (k > i) o.wall = 'p' + (k + 1);
    else if (k === i && o.off + o.width / 2 > L1) { o.wall = 'p' + (i + 1); o.off = Math.max(0, o.off - L1); }
  }
  if (r.slope) { const k = wi(r.slope.wall); if (k > i) r.slope.wall = 'p' + (k + 1); }
  void b;
}

// махане на ъгъл k: двете стени около него стават една
export function removeVertex(r, k) {
  const P = r.poly, N = P.length; if (N <= 3) return false;
  const pk = (k + N - 1) % N, A = P[pk], K = P[k];
  const Lp = Math.hypot(K[0] - A[0], K[1] - A[1]);
  P.splice(k, 1);
  const map = (j) => (j === k ? (k === 0 ? N - 2 : k - 1) : j > k ? j - 1 : j);
  for (const o of allOps(r)) {
    const j = wi(o.wall); if (j < 0) continue;
    if (j === k) o.off += Lp;
    o.wall = 'p' + map(j);
  }
  if (r.slope) { const j = wi(r.slope.wall); if (j >= 0) r.slope.wall = 'p' + map(j); }
  return true;
}

// местене на ъгъл; с „прави ъгли“ съседите се местят така, че хоризонталните/вертикалните стени да останат такива
export function moveVertex(P, k, pt, ortho) {
  const N = P.length, Q = P.map((p) => [...p]), old = P[k];
  Q[k] = [...pt];
  if (ortho) for (const j of [(k + N - 1) % N, (k + 1) % N]) {
    if (Math.abs(P[j][1] - old[1]) < 1) Q[j][1] = pt[1];
    else if (Math.abs(P[j][0] - old[0]) < 1) Q[j][0] = pt[0];
  }
  return Q;
}

// успоредно местене на стена i на s см (по нормалата ѝ)
export function moveWall(P, i, nrm, s) {
  const N = P.length, Q = P.map((p) => [...p]);
  for (const j of [i, (i + 1) % N]) { Q[j][0] += nrm[0] * s; Q[j][1] += nrm[1] * s; }
  return Q;
}

// точна дължина на стена i: всичко от края ѝ нататък се измества (стаята се разпъва/свива от тази страна)
export function setWallLen(P, i, L) {
  const N = P.length, a = P[i], b = P[(i + 1) % N], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], dl = L - len;
  // по всяка ос поотделно: местят се ъглите отвъд края на стената, така скосена стена не изкривява правите
  const dx = u[0] * dl, dy = u[1] * dl, e = (i + 1) % N;
  const past = (v, end, d) => (d > 0 ? v >= end - 0.5 : v <= end + 0.5);
  return P.map((p, j) => j === i ? [...p] : [
    p[0] + (Math.abs(dx) > 1e-6 && (j === e || past(p[0], b[0], u[0])) ? dx : 0),
    p[1] + (Math.abs(dy) > 1e-6 && (j === e || past(p[1], b[1], u[1])) ? dy : 0)]);
}

export const isRect = (P) => P.every((p, i) => { const q = P[(i + 1) % P.length]; return Math.abs(p[0] - q[0]) < 1 || Math.abs(p[1] - q[1]) < 1; });

// име на стената по това накъде гледа навън: горна, дясна, долна, лява или скосена
const SIDES = [['горна', 0, -1], ['дясна', 1, 0], ['долна', 0, 1], ['лява', -1, 0]];
export function wallSide(W) {
  const o = [-W.n[0], -W.n[1]], s = SIDES.find(([, x, y]) => o[0] * x + o[1] * y > 0.97);
  if (s) return s[0];
  return 'скосена ' + (o[1] < 0 ? 'горе' : 'долу') + (o[0] > 0 ? ' вдясно' : ' вляво');
}
