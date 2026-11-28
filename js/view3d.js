// 3D изглед на стаята (зарежда се само когато го отвориш).
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { eff, footprint, catColor } from './model.js';
import { buildModel, guessKind, imageColor } from './models3d.js';

export function mount3D(el, doc, room) {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(dark ? 0x121614 : 0xedf0ea);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 10000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x99a399, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun);
  const group = new THREE.Group(); scene.add(group);

  let dims = { W: 0, D: 0 };
  const build = (doc, room) => {
    group.clear();
    const W = room.w, D = room.d, H = room.h || 260, T = 14; dims = { W, D };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: dark ? 0x3a3128 : 0xd8c3a5, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, D / 2); floor.receiveShadow = true; group.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: dark ? 0x5b635d : 0xf4f2ee, roughness: 0.95 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9cc3df, transparent: true, opacity: 0.35 });
    // стени: всяка разделена на сегменти около отворите
    const walls = { n: { len: W, at: (t, h0, h1, w) => [t + w / 2, h0 + (h1 - h0) / 2, -T / 2], rot: 0 },
      s: { len: W, at: (t, h0, h1, w) => [t + w / 2, h0 + (h1 - h0) / 2, D + T / 2], rot: 0 },
      w: { len: D, at: (t, h0, h1, w) => [-T / 2, h0 + (h1 - h0) / 2, t + w / 2], rot: Math.PI / 2 },
      e: { len: D, at: (t, h0, h1, w) => [W + T / 2, h0 + (h1 - h0) / 2, t + w / 2], rot: Math.PI / 2 } };
    const box = (key, t, w, h0, h1, mat) => {
      if (w <= 0.5 || h1 - h0 <= 0.5) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h1 - h0, T), mat);
      const p = walls[key].at(t, h0, h1, w); m.position.set(...p); m.rotation.y = walls[key].rot; m.castShadow = true; m.receiveShadow = true; m.userData.wall = key; group.add(m);
    };
    for (const key of ['n', 's', 'w', 'e']) {
      const ops = [...(room.doors || []).filter((d) => d.wall === key).map((d) => ({ ...d, lo: 0, hi: 205 })),
        ...(room.windows || []).filter((d) => d.wall === key).map((d) => ({ ...d, lo: 90, hi: 230, glass: true }))].sort((a, b) => a.off - b.off);
      let t = 0;
      for (const o of ops) {
        box(key, t, o.off - t, 0, H, wallMat);
        box(key, o.off, o.width, 0, o.lo, wallMat);
        box(key, o.off, o.width, o.hi, H, wallMat);
        if (o.glass) { const g = new THREE.Mesh(new THREE.BoxGeometry(o.width, o.hi - o.lo, 2), glass); g.position.set(...walls[key].at(o.off, o.lo, o.hi, o.width)); g.rotation.y = walls[key].rot; g.userData.wall = key; group.add(g); }
        t = Math.max(t, o.off + o.width);
      }
      box(key, t, walls[key].len - t, 0, H, wallMat);
    }
    for (const it of doc.items.filter((i) => i.roomId === room.id && i.placed && i.cat !== 'material' && i.cat !== 'work')) {
      const e = eff(it), f = footprint(it), h = Number(e.h) || 60;
      const w0 = Math.max(1, Number(e.w) || 1), d0 = Math.max(1, Number(e.d) || 1);
      const kind = guessKind(it, e.name);
      const place = (color) => {
        const m = buildModel(kind, w0, d0, h, color);
        m.rotation.y = -((it.rot || 0) * Math.PI) / 180;
        m.position.set((Number(it.x) || 0) + f.w / 2, 0, (Number(it.y) || 0) + f.d / 2);
        m.userData.item = it.id;
        return m;
      };
      if (it.color) group.add(place(it.color));
      else {
        const m = place(null); group.add(m);
        if (e.img) imageColor(e.img).then((c) => { if (c && m.parent) { const n = place(c); group.remove(m); group.add(n); } });
      }
    }
    const r = Math.max(W, D);
    sun.position.set(W * 0.3, H * 3, -D * 0.6); sun.target.position.set(W / 2, 0, D / 2); scene.add(sun.target);
    const sc = sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.far = H * 8; sc.updateProjectionMatrix();
    controls.target.set(W / 2, 40, D / 2);
    if (!build.done) { camera.position.set(W / 2 + r * 0.55, r * 1.05, D + r * 0.75); build.done = true; }
    controls.update();
  };
  build(doc, room);

  const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  // стените между камерата и стаята се скриват, за да се вижда вътре
  const cut = () => { const c = camera.position; for (const o of group.children) { const k = o.userData.wall; if (!k) continue;
    o.visible = !((k === 'n' && c.z < 0) || (k === 's' && c.z > dims.D) || (k === 'w' && c.x < 0) || (k === 'e' && c.x > dims.W)); } };
  let raf; const loop = () => { controls.update(); cut(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); }; loop();
  return {
    update: (doc, room, newRoom) => { if (newRoom) build.done = false; build(doc, room); },
    dispose: () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
