// Готови 3D модели по вид мебел, построени в точните размери на продукта.
// Всеки модел е с център в средата на основата: ширина по X, дълбочина по Z (предната страна е към +Z).
import * as THREE from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/jsm/geometries/RoundedBoxGeometry.js';
<<<<<<< HEAD
export { KINDS, guessKind } from './model.js?v=2611290020';
=======
export { KINDS, guessKind } from './model.js?v=2611290020';
>>>>>>> svetlina-3d

const DEF_COLOR = { sofa: '#7E8A86', corner: '#7E8A86', armchair: '#8C7F72', table: '#B08A63', desk: '#C9A97F', chair: '#9C7B57', bed: '#D9D2C5',
  wardrobe: '#E6E1D8', cabinet: '#D7CDBE', nightstand: '#C9A97F', shelf: '#C9A97F', tv: '#1E2124', fridge: '#E9ECEE', washer: '#F2F3F4',
  oven: '#3A3D40', bath: '#F4F5F6', shower: '#DDE7EC', sink: '#F4F5F6', toilet: '#F4F5F6', kitchen: '#E3DDD2', ac: '#F2F3F4', box: '#B8C2BA' };

<<<<<<< HEAD
import { imageColor } from './imgcolor.js?v=2611290020';
=======
import { imageColor } from './imgcolor.js?v=2611290020';
>>>>>>> svetlina-3d
export { imageColor };

const M = (color, rough = 0.75, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: metal ? 1 : new THREE.Color(color).getHSL({}).l < 0.25 ? 0.25 : 0.6 });
function shade(c, k) { const col = new THREE.Color(c); return k > 0 ? col.lerp(new THREE.Color(0xffffff), k) : col.lerp(new THREE.Color(0x000000), -k); }

export function buildModel(kind, w, d, h, color, top) {
  const g = new THREE.Group();
  const soft = ['sofa', 'armchair', 'corner', 'bed'].includes(kind);
  const base = color || DEF_COLOR[kind] || DEF_COLOR.box;
  const fr = soft ? 0.95 : 0.6, main = M(base, fr), dark = M(shade(base, -0.35), fr), light = M(shade(base, 0.25), fr), metal = M('#8A8F94', 0.35, 0.6), black = M('#1E2124', 0.4);
  const white = M('#F4F5F6', 0.3), glass = new THREE.MeshStandardMaterial({ color: 0x9cc3df, transparent: true, opacity: 0.3, roughness: 0.1 });
  const B = (x, y, z, sx, sy, sz, mat = main, round = false) => {
    if (sx <= 0 || sy <= 0 || sz <= 0) return;
    // заоблени ръбове: меките мебели повече, корпусите съвсем малко
    const lim = Math.min(sx, sy, sz), r = soft ? Math.min(7, lim * 0.3) : Math.min(1.2, lim * 0.2);
    const m = new THREE.Mesh(r > 0.3 ? new RoundedBoxGeometry(sx, sy, sz, soft ? 3 : 1, r) : new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y + sy / 2, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  const C = (x, y, z, r, len, mat, axis = 'y') => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 24), mat);
    if (axis === 'z') m.rotation.x = Math.PI / 2; if (axis === 'x') m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
  };
  const hw = w / 2, hd = d / 2;
  const legs = (inset, lh, t, mat) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(sx * (hw - inset - t / 2), 0, sz * (hd - inset - t / 2), t, lh, t, mat); };

  switch (kind) {
    case 'table': case 'desk': {
      const top = Math.min(4, h * 0.08);
      B(0, h - top, 0, w, top, d);
      legs(Math.min(6, w * 0.06), h - top, Math.max(3, Math.min(6, w * 0.05)), kind === 'desk' ? dark : main);
      if (kind === 'desk' && w > 80) B(hw - Math.min(45, w * 0.35) / 2, h - top - 15, 0, Math.min(45, w * 0.35), 14, d * 0.9, light);
      break;
    }
    case 'chair': {
      const seat = Math.min(46, h * 0.5);
      B(0, seat - 4, 0, w, 4, d); legs(2, seat - 4, 3.5, dark);
      B(0, seat, -hd + 2, w, h - seat, 4);
      break;
    }
    case 'sofa': case 'armchair': case 'corner': {
      const seatH = Math.min(45, h * 0.5), arm = Math.min(18, w * 0.12), back = Math.min(22, d * 0.25), armH = Math.min(h * 0.72, seatH + 22);
      if (kind === 'corner') {
        const sd = Math.min(d, Math.max(80, d * 0.55)), ch = Math.min(w * 0.4, 100), mainW = w - ch;
        B(-hw + mainW / 2, 0, -hd + sd / 2, mainW, seatH - 12, sd, main);
        B(hw - ch / 2, 0, 0, ch, seatH - 12, d, main);
        B(0, 0, -hd + back / 2, w, h, back, main);
        B(-hw + arm / 2, 0, -hd + sd / 2, arm, armH, sd, main);
        B(-hw + arm + (mainW - arm) / 2, seatH - 12, -hd + back + (sd - back) / 2, mainW - arm - 2, 12, sd - back - 2, light);
        B(hw - ch / 2, seatH - 12, -hd + back + (d - back) / 2, ch - 2, 12, d - back - 2, light);
        const n = Math.max(2, Math.round((w - arm) / 75)), cw = (w - arm) / n;
        for (let i = 0; i < n; i++) B(-hw + arm + cw * (i + 0.5), seatH, -hd + back + 7, cw - 4, Math.max(10, h - seatH - 8), 14, light);
      } else {
        B(0, 0, 0, w, seatH - 12, d, main);
        B(0, 0, -hd + back / 2, w, h, back, main);
        B(-hw + arm / 2, 0, 0, arm, armH, d, main);
        B(hw - arm / 2, 0, 0, arm, armH, d, main);
        const n = kind === 'armchair' ? 1 : Math.max(1, Math.round((w - 2 * arm) / 75));
        const cw = (w - 2 * arm) / n;
        for (let i = 0; i < n; i++) {
          const x = -hw + arm + cw * (i + 0.5);
          B(x, seatH - 12, back / 2, cw - 2, 12, d - back - 2, light);
          B(x, seatH, -hd + back + 7, cw - 4, Math.max(10, h - seatH - 8), 14, light);
        }
      }
      break;
    }
    case 'bed': {
      const frame = Math.min(32, h * 0.3), matt = 20;
      B(0, 0, 0, w, frame, d, main);
      B(0, frame, 4, w - 6, matt, d - 14, white);
      B(0, 0, -hd + 3, w, Math.max(h, frame + matt + 30), 6, dark);
      const np = w > 120 ? 2 : 1;
      for (let i = 0; i < np; i++) B(-hw + (w / np) * (i + 0.5), frame + matt, -hd + 25, w / np - 16, 10, 30, M('#FFFFFF', 0.9));
      B(0, frame + matt, hd * 0.25, w - 4, 3, d * 0.55, light);
      break;
    }
    case 'wardrobe': case 'cabinet': case 'nightstand': case 'kitchen': {
      const plinth = kind === 'kitchen' ? 10 : 6;
      B(0, 0, -1, w - 2, plinth, d - 4, dark);
      B(0, plinth, 0, w, h - plinth, d, main);
      const doors = kind === 'nightstand' ? 1 : Math.max(1, Math.round(w / (kind === 'wardrobe' ? 50 : 45)));
      const dw = w / doors;
      for (let i = 1; i < doors; i++) B(-hw + dw * i, plinth + 2, hd + 0.3, 0.8, h - plinth - 4, 0.6, dark);
      if (kind === 'nightstand' || kind === 'cabinet') {
        const rows = kind === 'nightstand' ? 2 : Math.max(2, Math.round((h - plinth) / 28));
        const rh = (h - plinth) / rows;
        for (let r = 1; r < rows; r++) B(0, plinth + rh * r, hd + 0.3, w - 2, 0.8, 0.6, dark);
        for (let r = 0; r < rows; r++) for (let i = 0; i < doors; i++) B(-hw + dw * (i + 0.5), plinth + rh * (r + 0.5), hd + 1, Math.min(14, dw * 0.4), 1.5, 2, metal);
      } else {
        for (let i = 0; i < doors; i++) B(-hw + dw * (i + 0.5) + (i % 2 ? -dw * 0.4 : dw * 0.4), plinth + (h - plinth) * (kind === 'kitchen' ? 0.85 : 0.5), hd + 1, 1.5, kind === 'kitchen' ? 1.5 : 20, 2, metal);
        if (kind === 'kitchen') { const tc = top || '#D9D4CA', l = parseInt(tc.slice(1, 3), 16) + parseInt(tc.slice(3, 5), 16) + parseInt(tc.slice(5, 7), 16); B(0, h, 0, w + 2, 3, d + 2, M(tc, l < 200 ? 0.25 : 0.4)); }
      }
      break;
    }
    case 'shelf': {
      const t = 2.5, shelves = Math.max(2, Math.round(h / 35));
      B(-hw + t / 2, 0, 0, t, h, d); B(hw - t / 2, 0, 0, t, h, d); B(0, 0, -hd + 0.5, w, h, 1, dark);
      for (let i = 0; i <= shelves; i++) B(0, Math.min(h - t, (h - t) * (i / shelves)), 0, w - 2 * t, t, d);
      for (let i = 0; i < shelves; i++) { const y = (h - t) * (i / shelves) + t; let x = -hw + t + 3; while (x < hw - t - 6) { const bw = 3 + Math.random() * 3, bh = Math.min(28, (h - t) / shelves - 6) * (0.7 + Math.random() * 0.3); B(x + bw / 2, y, 0, bw, bh, d * 0.7, M(['#8A3B32', '#2F4C6B', '#C9A15B', '#4F6B4A', '#D9D2C5'][Math.floor(Math.random() * 5)])); x += bw + 0.6; if (Math.random() < 0.12) x += 12; } }
      break;
    }
    case 'tv': {
      const sh = Math.min(h, w * 0.6), standH = Math.max(0, h - sh);
      if (standH > 2) { B(0, 0, 0, w * 0.3, 2, Math.max(15, d), metal); B(0, 2, 0, 4, standH - 2, 3, metal); }
      B(0, standH, 0, w, sh, Math.max(3, Math.min(6, d)), black);
      B(0, standH + 2, Math.max(3, Math.min(6, d)) / 2 + 0.2, w - 4, sh - 4, 0.3, M('#161c22', 0.12, 0));
      break;
    }
    case 'fridge': {
      B(0, 0, 0, w, h, d, white);
      const split = h * 0.62;
      B(0, split, hd + 0.3, w - 2, 0.8, 0.6, M('#B8BEC2'));
      B(hw - 6, split + 15, hd + 1.5, 2, 30, 3, metal); B(hw - 6, split - 45, hd + 1.5, 2, 30, 3, metal);
      break;
    }
    case 'washer': {
      B(0, 0, 0, w, h, d, white);
      B(0, h - 12, hd + 0.3, w - 4, 10, 0.6, M('#DADDE0'));
      C(0, h * 0.45, hd + 1, Math.min(w, h) * 0.3, 2, M('#9AA3AA', 0.3, 0.4), 'z');
      C(0, h * 0.45, hd + 2, Math.min(w, h) * 0.22, 1, glass, 'z');
      break;
    }
    case 'upper': { // горни шкафове (окачени; височината над пода се задава отвън)
      B(0, 0, 0, w, h, d, main);
      const doors = Math.max(1, Math.round(w / 45)), dw = w / doors;
      for (let i = 1; i < doors; i++) B(-hw + dw * i, 1, hd + 0.3, 0.8, h - 2, 0.6, dark);
      for (let i = 0; i < doors; i++) B(-hw + dw * (i + 0.5), 4, hd + 1, Math.min(14, dw * 0.4), 1.5, 2, metal);
      break;
    }
    case 'hob': { // котлони, вградени в плота
      B(0, 0, 0, w, Math.max(1, h), d, black);
      for (const [x, z] of [[-0.25, -0.22], [0.25, -0.22], [-0.25, 0.22], [0.25, 0.22]]) C(x * w, Math.max(1, h) + 0.1, z * d, Math.min(w, d) * 0.17, 0.3, M('#3a3d40', 0.3));
      break;
    }
    case 'ksink': { // кухненска мивка с батерия
      B(0, 0, 0, w, 2, d, metal);
      B(-w * 0.18, 0.4, 2, w * 0.5, 2, d * 0.7, M('#5d6166', 0.2, 0.6));
      C(w * 0.2, 2, -hd + 6, 1.6, 26, metal);
      B(w * 0.2, 27, -hd + 12, 2, 2, 14, metal);
      break;
    }
    case 'hood': { // абсорбатор
      B(0, 0, 0, w, 8, d, M('#B8BCC0', 0.3, 0.6));
      B(0, 8, -hd + 13, w * 0.4, h - 8, 24, M('#B8BCC0', 0.3, 0.6));
      break;
    }
    case 'oven': {
      B(0, 0, 0, w, h, d, M('#D9DCDF'));
      B(0, h * 0.15, hd + 0.3, w - 6, h * 0.6, 0.6, black);
      B(0, h * 0.8, hd + 1, w - 10, 2, 2, metal);
      break;
    }
    case 'bath': {
      B(0, 0, 0, w, h - 4, d, white);
      B(0, h - 4, -hd + 3, w, 4, 6, white); B(0, h - 4, hd - 3, w, 4, 6, white);
      B(-hw + 3, h - 4, 0, 6, 4, d, white); B(hw - 3, h - 4, 0, 6, 4, d, white);
      B(0, h - 6, 0, w - 14, 1, d - 14, M('#BFD8E6', 0.1));
      break;
    }
    case 'shower': {
      B(0, 0, 0, w, 6, d, white);
      B(0, 6, hd - 0.5, w, h - 6, 1, glass); B(hw - 0.5, 6, 0, 1, h - 6, d, glass);
      C(-hw + 8, h - 15, -hd + 8, 8, 1, metal);
      break;
    }
    case 'sink': {
      const top = Math.min(h, 85);
      B(0, 0, 0, w * 0.9, top - 15, d * 0.9, main);
      B(0, top - 15, 0, w, 15, d, white);
      B(0, top - 2, 2, w * 0.6, 2.1, d * 0.5, M('#DCE3E8', 0.1));
      C(0, top + 8, -hd + 6, 1.5, 16, metal);
      break;
    }
    case 'toilet': {
      B(0, 0, -hd + 9, w, Math.max(h, 75), 18, white);
      C(0, 20, hd * 0.15, Math.min(w, d) * 0.35, 40, white);
      B(0, 40, hd * 0.15, w * 0.9, 3, d * 0.6, white);
      break;
    }
    case 'ac': {
      B(0, Math.max(0, h - 30), 0, w, Math.min(30, h), d, white);
      B(0, Math.max(0, h - 30) + 4, hd + 0.3, w - 6, 3, 0.6, M('#C9CED2'));
      break;
    }
    default: {
      B(0, 0, 0, w, h, d, main);
    }
  }
  return g;
}
