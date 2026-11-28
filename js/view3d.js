// 3D изглед на стаята (зарежда се само когато го отвориш).
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { eff, footprint, roomFinishes, isMounted, roomPoly, roomWalls, wallOf, ceilAt, slopeRun, inPoly } from './model.js?v=2611282159';
import { foreignOps } from './fitrooms.js?v=2611282159';
import { layoutRooms } from './overview.js?v=2611282159';
import { buildModel, guessKind, imageColor } from './models3d.js?v=2611282159';

export function mount3D(el, doc, room) {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(dark ? 0x121614 : 0xedf0ea);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 20000);
  camera.rotation.order = 'YXZ';
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99a399, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun);
  const group = new THREE.Group(); scene.add(group);
  const T = 14;

  let gen = 0, walk = false, cur = { doc, room }, rooms = []; // rooms: [{r, ox, oy}] за разходката
  const build = (doc, room) => {
    group.clear(); const my = ++gen; cur = { doc, room };
    if (walk) {
      const pos = layoutRooms(doc.rooms);
      rooms = doc.rooms.map((r) => ({ r, ox: pos[r.id].x, oy: pos[r.id].y }));
      for (const x of rooms) { const g = new THREE.Group(); g.position.set(x.ox, 0, x.oy); group.add(g); buildRoom(doc, x.r, g, my, extraOf(doc, x.r)); }
      const xs = rooms.flatMap((x) => [x.ox, x.ox + x.r.w]), zs = rooms.flatMap((x) => [x.oy, x.oy + x.r.d]);
      aim(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), Math.max(...doc.rooms.map((r) => Number(r.h) || 260)));
    } else {
      rooms = [{ r: room, ox: 0, oy: 0 }];
      buildRoom(doc, room, group, my, extraOf(doc, room));
      aim(0, room.w, 0, room.d, Number(room.h) || 260);
      controls.target.set(room.w / 2, 40, room.d / 2);
      const r = Math.max(room.w, room.d);
      if (!build.done) { camera.position.set(room.w / 2 + r * 0.55, r * 1.05, room.d + r * 0.75); build.done = true; }
      controls.update();
    }
  };
  const aim = (x0, x1, z0, z1, H) => {
    const r = Math.max(x1 - x0, z1 - z0) / 2 + 100, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    sun.position.set(cx + r * 0.3, H * 3 + r, cz - r * 0.6); sun.target.position.set(cx, 0, cz); scene.add(sun.target);
    const sc = sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.far = H * 8 + r * 4; sc.updateProjectionMatrix();
  };

  function buildRoom(doc, room, group, my, extraOps) {
    const H = Number(room.h) || 260;
    const fin = roomFinishes(doc, room);
    // под: цвят и шарка от материала (ламинат, плочки...), иначе неутрален
    const floorMat = new THREE.MeshStandardMaterial({ color: dark ? 0x3a3128 : 0xd8c3a5, roughness: 0.8 });
    const paintFloor = (c) => { const t = finTex(fin.floor, c); if (t) { t.repeat.set(1 / t.userData.p[0], 1 / t.userData.p[1]); floorMat.map = t; floorMat.color.set(0xffffff); } else floorMat.color.set(c); floorMat.needsUpdate = true; };
    if (fin.floor) paintFloor(fin.floor.color);
    // подът по формата на стаята (и Г-образна, и с коси стени); UV в см
    const poly = roomPoly(room);
    const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)));
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
    const wallMats = [];
    const wallBase = fin.walls ? fin.walls.color : (dark ? 0x5b635d : 0xf4f2ee);
    const wallMatFor = (w, hh, c = wallBase) => {
      const t = fin.walls && finTex(fin.walls, c);
      const m = new THREE.MeshStandardMaterial({ color: t ? 0xffffff : c, roughness: fin.walls && fin.walls.pat === 'tile' ? 0.5 : 0.95, map: t || null });
      if (t) t.repeat.set(w / t.userData.p[0], hh / t.userData.p[1]);
      m.userData.dims = [w, hh]; wallMats.push(m); return m;
    };
    const glass = new THREE.MeshStandardMaterial({ color: 0x9cc3df, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    // таван: в разходката е затворен; при скосен таван горният ръб на стените следва скоса
    if (walk) {
      const c = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: dark ? 0x4a504c : 0xfbfaf7, side: THREE.DoubleSide }));
      c.rotation.x = -Math.PI / 2; c.position.y = H; group.add(c);
    }
    // стени: всяка разделена на сегменти около отворите; в изпъкналите ъгли се удължават с дебелината
    const box = (wl, t, w, h0, h1, mat, depth = T) => {
      if (w <= 0.5 || h1 - h0 <= 0.5) return null;
      const ce = (tt) => ceilAt(room, wl.o[0] + wl.a[0] * tt + wl.n[0], wl.o[1] + wl.a[1] * tt + wl.n[1]);
      if (Math.max(ce(t), ce(t + w)) <= h0 + 0.5) return null;
      const g = new THREE.BoxGeometry(w, 1, depth), pa = g.attributes.position, c = t + w / 2;
      for (let i = 0; i < pa.count; i++) {
        const lx = pa.getX(i);
        pa.setY(i, pa.getY(i) < 0 ? h0 : Math.max(h0 + 0.5, Math.min(h1, ce(c + lx))));
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat || wallMatFor(w, h1 - h0));
      m.position.set(wl.o[0] + wl.a[0] * c - wl.n[0] * T / 2, 0, wl.o[1] + wl.a[1] * c - wl.n[1] * T / 2);
      m.rotation.y = -Math.atan2(wl.a[1], wl.a[0]); m.castShadow = true; m.receiveShadow = true;
      m.userData.wall = wl.key; m.userData.wo = wl.o; m.userData.wn = wl.n; group.add(m); return m;
    };
    for (const wl of roomWalls(room)) {
      const mine = (d) => wallOf(room, d.wall).key === wl.key;
      const ops = [...(room.doors || []).filter(mine).map((d) => ({ ...d, lo: 0, hi: d.open ? Number(d.h) || 210 : 205 })),
        ...(room.windows || []).filter(mine).map((d) => ({ ...d, lo: 90, hi: 230, glass: true })),
        ...extraOps.filter((o) => o.key === wl.key)].sort((a, b) => a.off - b.off);
      let t = -(wl.ext[0] ? T : 0);
      for (const o of ops) {
        box(wl, t, o.off - t, 0, H);
        box(wl, o.off, o.width, 0, o.lo);
        box(wl, o.off, o.width, o.hi, H);
        if (o.glass) box(wl, o.off, o.width, o.lo, o.hi, glass, 2);
        t = Math.max(t, o.off + o.width);
      }
      box(wl, t, wl.len + (wl.ext[1] ? T : 0) - t, 0, H);
      // крилото на вратата, леко отворено, за да се вижда накъде се отваря (при разходка: почти докрай)
      for (const d of (room.doors || []).filter((x) => mine(x) && !x.open)) {
        const hl = d.hinge !== 'r', dir = hl ? 1 : -1, sg = d.out ? -1 : 1, th = (walk ? 80 : 32) * Math.PI / 180;
        const ht = hl ? d.off : d.off + d.width, hs = d.out ? -T : 0;
        const hx = wl.o[0] + wl.a[0] * ht + wl.n[0] * hs, hy = wl.o[1] + wl.a[1] * ht + wl.n[1] * hs;
        const v = [Math.cos(th) * dir * wl.a[0] + Math.sin(th) * sg * wl.n[0], Math.cos(th) * dir * wl.a[1] + Math.sin(th) * sg * wl.n[1]];
        const L = d.width - 3, leaf = new THREE.Mesh(new THREE.BoxGeometry(L, 202, 4), new THREE.MeshStandardMaterial({ color: 0xc9b79c, roughness: 0.6 }));
        leaf.position.set(hx + v[0] * (L / 2 + 1.5), 101, hy + v[1] * (L / 2 + 1.5)); leaf.rotation.y = -Math.atan2(v[1], v[0]); leaf.castShadow = true;
        group.add(leaf);
      }
    }
    // скосената част на тавана и покривните прозорци в нея
    if (room.slope) {
      const W = wallOf(room, room.slope.wall), run = slopeRun(room);
      const ts = poly.map(([x, y]) => (x - W.o[0]) * W.a[0] + (y - W.o[1]) * W.a[1]), t0 = Math.min(...ts), t1 = Math.max(...ts);
      const pt = (t, d, lift = 0) => { const x = W.o[0] + W.a[0] * t + W.n[0] * d, y = W.o[1] + W.a[1] * t + W.n[1] * d; return [x, ceilAt(room, x, y) - lift, y]; };
      const quad = (A, B, C, D, mat) => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat); group.add(m); return m;
      };
      const roofMat = new THREE.MeshStandardMaterial({ color: wallBase, roughness: 0.95, side: THREE.DoubleSide, transparent: !walk, opacity: walk ? 1 : 0.55 });
      const roof = quad(pt(t0, 0), pt(t1, 0), pt(t1, Math.min(run, 2000) - 0.01), pt(t0, Math.min(run, 2000) - 0.01), roofMat);
      roof.castShadow = false;
      for (const rw of room.roofWins || []) {
        const a = Number(rw.off) || 0, b = a + (Number(rw.width) || 78), c = Number(rw.at) || 0, d = Math.min(run, c + (Number(rw.len) || 118));
        quad(pt(a, c, 1), pt(b, c, 1), pt(b, d, 1), pt(a, d, 1), new THREE.MeshStandardMaterial({ color: 0x8fb8d8, emissive: 0x3d6a8a, emissiveIntensity: 0.4, side: THREE.DoubleSide, transparent: !walk, opacity: walk ? 0.9 : 0.8 }));
      }
    }
    const placed = doc.items.filter((i) => i.roomId === room.id && i.placed && i.cat !== 'material' && i.cat !== 'work');
    const rectOf = (o) => { const ff = footprint(o); return { x: Number(o.x) || 0, y: Number(o.y) || 0, w: ff.w, d: ff.d }; };
    const hit = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.d - 1 && b.y < a.y + a.d - 1;
    for (const it of placed) {
      const e = eff(it), f = footprint(it), h = Number(e.h) || 60;
      const w0 = Math.max(1, Number(e.w) || 1), d0 = Math.max(1, Number(e.d) || 1);
      const kind = guessKind(it, e.name);
      // телевизорът стъпва върху мебелта под него (или е на стената), климатикът е горе на стената
      let base = 0;
      if (kind === 'upper') base = Number(it.z) || 145;
      else if (kind === 'hood') base = Number(it.z) || 150;
      else if (kind === 'hob' || kind === 'ksink') { const A = rectOf(it), under = placed.filter((o) => o !== it && !isMounted(o) && hit(A, rectOf(o))); base = under.length ? Math.max(...under.map((o) => Number(eff(o).h) || 90)) : 90; }
      else if (kind === 'ac') base = Math.max(0, ceilAt(room, (Number(it.x) || 0) + f.w / 2, (Number(it.y) || 0) + f.d / 2) - h - 15);
      else if (kind === 'tv') { const A = rectOf(it), under = placed.filter((o) => o !== it && !isMounted(o) && hit(A, rectOf(o))); base = under.length ? Math.max(...under.map((o) => Number(eff(o).h) || 60)) : 100; }
      const place = (color) => {
        const m = buildModel(kind, w0, d0, h, color, it.top);
        m.rotation.y = -((it.rot || 0) * Math.PI) / 180;
        m.position.set((Number(it.x) || 0) + f.w / 2, base, (Number(it.y) || 0) + f.d / 2);
        m.userData.item = it.id;
        return m;
      };
      if (it.color) group.add(place(it.color));
      else {
        const m = place(null); group.add(m);
        if (e.img) imageColor(e.img).then((c) => { if (c && m.parent && my === gen) { const n = place(c); group.remove(m); group.add(n); } });
      }
    }
    // цвят от снимката на материала, ако името не казва какъв е
    if (fin.floor && !fin.floor.sure && fin.floor.img) imageColor(fin.floor.img).then((c) => { if (c && my === gen) paintFloor(c); });
    if (fin.walls && !fin.walls.sure && fin.walls.img) imageColor(fin.walls.img).then((c) => { if (!c || my !== gen) return; for (const m of wallMats) { const t = finTex(fin.walls, c); if (t) { t.repeat.set(m.userData.dims[0] / t.userData.p[0], m.userData.dims[1] / t.userData.p[1]); m.map = t; } else m.color.set(c); m.needsUpdate = true; } });
  }
  build(doc, room);

  const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  // стените между камерата и стаята се скриват, за да се вижда вътре (не и при разходка)
  const cut = () => { const c = camera.position; for (const o of group.children) { const wo = o.userData.wo; if (!wo) continue;
    const n = o.userData.wn; o.visible = walk || (c.x - wo[0]) * n[0] + (c.z - wo[1]) * n[1] > -8; } };

  // ---------- Разходка от първо лице ----------
  const keys = new Set(), joy = { x: 0, y: 0 };
  let yaw = 0, pitch = 0, look = null, last = performance.now();
  const EYE = 160;
  // минава се през стаите и вратите; стените не пускат
  const free = (x, z) => {
    for (const { r, ox, oy } of rooms) {
      const px = x - ox, py = z - oy, P = roomPoly(r);
      if (inPoly(P, px, py) && ceilAt(r, px, py) >= 125 && roomWalls(r).every((w) => { const t = (px - w.o[0]) * w.a[0] + (py - w.o[1]) * w.a[1], s = (px - w.o[0]) * w.n[0] + (py - w.o[1]) * w.n[1]; return t < -1 || t > w.len + 1 || s > 22; })) return true;
      for (const d of r.doors || []) { const w = wallOf(r, d.wall), t = (px - w.o[0]) * w.a[0] + (py - w.o[1]) * w.a[1], s = (px - w.o[0]) * w.n[0] + (py - w.o[1]) * w.n[1];
        if (t > d.off + 14 && t < d.off + d.width - 14 && s > -T - 40 && s < 40) return true; }
    }
    return false;
  };
  const onKey = (e) => { if (!walk || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'ц', 'а', 'с', 'д'].includes(k)) { e.preventDefault(); e.type === 'keydown' ? keys.add(k) : keys.delete(k); } };
  addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  const cv = renderer.domElement;
  const pd = (e) => { if (!walk) return; look = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); };
  const pm = (e) => { if (!walk || !look || e.pointerId !== look.id) return; yaw -= (e.clientX - look.x) * 0.005; pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - look.y) * 0.005)); look.x = e.clientX; look.y = e.clientY; };
  const pu = () => { look = null; };
  cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm); cv.addEventListener('pointerup', pu); cv.addEventListener('pointercancel', pu);
  const step = (dt) => {
    let f = 0, s = 0;
    if (keys.has('w') || keys.has('ц') || keys.has('arrowup')) f += 1; if (keys.has('s') || keys.has('с') || keys.has('arrowdown')) f -= 1;
    if (keys.has('d') || keys.has('д')) s += 1; if (keys.has('a') || keys.has('а')) s -= 1;
    if (keys.has('arrowleft')) yaw += dt * 1.8; if (keys.has('arrowright')) yaw -= dt * 1.8;
    f += -joy.y; s += joy.x;
    if (f || s) {
      const v = 160 * dt, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const dx = (fx * f + rx * s) * v, dz = (fz * f + rz * s) * v, p = camera.position;
      if (free(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (free(p.x + dx, p.z)) p.x += dx; else if (free(p.x, p.z + dz)) p.z += dz;
    }
    // под скосения таван се навеждаш
    const p = camera.position; let ce = 999;
    for (const { r, ox, oy } of rooms) if (inPoly(roomPoly(r), p.x - ox, p.z - oy)) ce = ceilAt(r, p.x - ox, p.z - oy);
    p.y += (Math.min(EYE, ce - 22) - p.y) * Math.min(1, dt * 8);
    camera.rotation.set(pitch, yaw, 0);
  };
  const startAt = (room) => {
    const x = rooms.find((q) => q.r.id === room.id) || rooms[0]; if (!x) return;
    const P = roomPoly(x.r); let best = null;
    for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) { const px = (x.r.w * i) / 10, py = (x.r.d * j) / 10; if (free(px + x.ox, py + x.oy)) { const dd = Math.hypot(px - x.r.w / 2, py - x.r.d / 2); if (!best || dd < best.dd) best = { px, py, dd }; } }
    const b = best || { px: P[0][0] + 30, py: P[0][1] + 30 };
    camera.position.set(b.px + x.ox, EYE, b.py + x.oy); yaw = 0; pitch = -0.08;
  };

  let raf; const loop = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (walk) step(dt); else controls.update();
    cut(); renderer.render(scene, camera); raf = requestAnimationFrame(loop);
  };
  loop();
  return {
    update: (doc, room, newRoom) => { if (newRoom) build.done = false; build(doc, room); },
    setWalk: (on) => {
      if (on === walk) return; walk = on; controls.enabled = !on; keys.clear();
      camera.fov = on ? 70 : 50; camera.updateProjectionMatrix();
      build(cur.doc, cur.room);
      if (on) startAt(cur.room);
      else { build.done = false; build(cur.doc, cur.room); camera.rotation.set(0, 0, 0); }
    },
    joy: (x, y) => { joy.x = x; joy.y = y; },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); renderer.dispose(); renderer.domElement.remove(); },
  };
}

// В разходката: врата на съседна стая, която минава през тази стена, отваря и нея.
// отворите на съседите в общите стени: изрязват се и в тази стая
function extraOf(doc, room) {
  return foreignOps(doc, room).map((f) => ({ key: f.wall, off: f.off, width: f.width, ...(f.kind === 'window' ? { lo: 90, hi: 230, glass: true } : { lo: 0, hi: f.open ? Number(f.h) || 210 : 205 }) }));
}
function foreignDoors(me, all) {
  const T = 14;
  const out = [];
  for (const o of all) {
    if (o === me) continue;
    for (const d of o.r.doors || []) {
      const w = wallOf(o.r, d.wall);
      const A = [w.o[0] + w.a[0] * d.off + o.ox - me.ox, w.o[1] + w.a[1] * d.off + o.oy - me.oy];
      const B = [w.o[0] + w.a[0] * (d.off + d.width) + o.ox - me.ox, w.o[1] + w.a[1] * (d.off + d.width) + o.oy - me.oy];
      for (const mw of roomWalls(me.r)) {
        const s = (p) => (p[0] - mw.o[0]) * mw.n[0] + (p[1] - mw.o[1]) * mw.n[1], t = (p) => (p[0] - mw.o[0]) * mw.a[0] + (p[1] - mw.o[1]) * mw.a[1];
        if (Math.abs(s(A) + T) < 8 && Math.abs(s(B) + T) < 8) {
          const ta = Math.min(t(A), t(B)), tb = Math.max(t(A), t(B));
          if (tb > 0 && ta < mw.len) out.push({ key: mw.key, off: Math.max(0, ta), width: Math.min(mw.len, tb) - Math.max(0, ta), lo: 0, hi: d.open ? Number(d.h) || 210 : 205 });
        }
      }
    }
  }
  return out;
}

// текстура за под/стена: дъски (20×120 см) или плочки в размера им; null за боя и мокет
const texCache = {};
function finTex(f, color) {
  if (!f || (f.pat !== 'wood' && f.pat !== 'tile')) return null;
  const key = [f.pat, f.tw, f.td, color].join('|');
  if (!texCache[key]) {
    const cv = document.createElement('canvas'), x = cv.getContext('2d');
    let p;
    if (f.pat === 'wood') {
      p = [240, 80]; cv.width = 960; cv.height = 320; const k = 4;
      x.fillStyle = color; x.fillRect(0, 0, cv.width, cv.height);
      let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 60 + (row > 1 ? 30 : 0);
        for (let px = -off; px < 240; px += 120) {
          const v = rnd() * 0.16 - 0.08; x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
          x.fillRect(px * k, row * 20 * k, 120 * k, 20 * k);
          x.strokeStyle = 'rgba(60,40,20,0.08)'; x.lineWidth = 1;
          for (let g = 0; g < 5; g++) { const gy = (row * 20 + 2 + rnd() * 16) * k; x.beginPath(); x.moveTo(px * k, gy); x.bezierCurveTo((px + 40) * k, gy + 3, (px + 80) * k, gy - 3, (px + 120) * k, gy); x.stroke(); }
          x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px * k, row * 20 * k, 2, 20 * k);
        }
        x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, row * 20 * k, cv.width, 2);
      }
    } else {
      p = [f.tw, f.td]; const s = 256 / Math.max(f.tw, f.td); cv.width = Math.round(f.tw * s); cv.height = Math.round(f.td * s);
      x.fillStyle = color; x.fillRect(0, 0, cv.width, cv.height);
      const g = x.createLinearGradient(0, 0, cv.width, cv.height); g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.06)');
      x.fillStyle = g; x.fillRect(0, 0, cv.width, cv.height);
      x.fillStyle = 'rgba(120,115,105,0.55)'; x.fillRect(0, 0, cv.width, 3); x.fillRect(0, 0, 3, cv.height);
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.p = p;
    texCache[key] = t;
  }
  const t = texCache[key].clone(); t.needsUpdate = true; t.userData.p = texCache[key].userData.p; return t;
}
