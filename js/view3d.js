// 3D изглед на стаята (зарежда се само когато го отвориш).
import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
<<<<<<< HEAD
import { eff, footprint, roomFinishes, isMounted, roomPoly, roomWalls, wallOf, ceilAt, slopeRun, inPoly, isTerraceWall, TERRACE_RAIL, ptType } from './model.js?v=2611290020';
import { foreignOps } from './fitrooms.js?v=2611290020';
import { layoutRooms } from './overview.js?v=2611290020';
import { buildModel, guessKind, imageColor } from './models3d.js?v=2611290020';
=======
import { eff, footprint, roomFinishes, isMounted, roomPoly, roomWalls, wallOf, ceilAt, slopeRun, inPoly, isTerraceWall, TERRACE_RAIL, ptType } from './model.js?v=2611290020';
import { foreignOps } from './fitrooms.js?v=2611290020';
import { layoutRooms } from './overview.js?v=2611290020';
import { buildModel, guessKind, imageColor } from './models3d.js?v=2611290020';
>>>>>>> svetlina-3d

// качество: „високо“ (меки сенки, засенчване в ъглите) или „бързо“ (за по-слаби телефони)
export const quality3D = () => { try { const q = localStorage.getItem('rp.3dq'); if (q) return q; } catch (e) { /* */ } return matchMedia('(pointer: coarse)').matches || innerWidth < 760 ? 'lo' : 'hi'; };

// час от деня и лампи (пази се за устройството)
export const light3D = () => { try { const l = JSON.parse(localStorage.getItem('rp.3dl')); if (l) return l; } catch (e) { /* */ } return { hour: null, lamps: 'auto' }; };
// слънцето за даден час: височина и посока (в градуси), горната стена на плана се смята за север
export const sunAt = (h) => ({ el: 58 * Math.sin(Math.PI * (h - 6) / 14), az: (h - 13) * 15 });

export function mount3D(el, doc, room, opts = {}) {
  let light = light3D();
  const all = !!opts.all; // целият имот като макет
  const dark = matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark';
  let hq = quality3D() === 'hi';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(hq ? 2 : 1.25, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = dark ? 0.7 : 0.82;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const bgPlain = new THREE.Color(dark ? 0x121614 : 0xe9ece6);
  // небе зад прозорците при разходка
  const sky = (() => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, dark ? '#1b2433' : '#4f86c6'); g.addColorStop(0.47, dark ? '#3a4656' : '#a9c9e6'); g.addColorStop(0.5, dark ? '#2c3328' : '#9fb08a'); g.addColorStop(1, dark ? '#1d2219' : '#5f704f');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const nightSky = (() => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 256; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#060a16'); g.addColorStop(0.47, '#1a2440'); g.addColorStop(0.5, '#10140e'); g.addColorStop(1, '#07090a');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256); const t = new THREE.CanvasTexture(cv); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bgBase = bgPlain.clone(), bgNight = new THREE.Color(0x141a26);
  scene.background = bgPlain;
  // мека околна светлина като в истинска стая (отражения и разсеяна светлина)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture; pmrem.dispose();
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(50, 1, 5, 20000);
  camera.rotation.order = 'YXZ';
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x8a8478, 0.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(hq ? 2048 : 1024, hq ? 2048 : 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 1.5; sun.shadow.radius = 4;
  scene.add(sun);
  // засенчване в ъглите и под мебелите (само при високо качество)
  let composer = null, gtao = null;
  const makeComposer = () => {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 300, 300);
    gtao.updateGtaoMaterial({ radius: 70, distanceExponent: 2, thickness: 40, scale: 2, samples: 16, distanceFallOff: 1 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.9;
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  };
  if (hq) { try { makeComposer(); } catch (e) { console.warn(e); composer = null; } }
  const group = new THREE.Group(); scene.add(group);
  const labels = new THREE.Scene(); // надписите се рисуват отделно, върху всичко
  const T = 14;

  let lamps = 0;
  let gen = 0, walk = false, cur = { doc, room }, rooms = []; // rooms: [{r, ox, oy}] за разходката
  const build = (doc, room) => { build0(doc, room); applyLight(); };
  const build0 = (doc, room) => {
    group.clear(); labels.clear(); lamps = 0; const my = ++gen; cur = { doc, room };
    if (walk || all) {
      const pos = layoutRooms(doc.rooms);
      rooms = doc.rooms.map((r) => ({ r, ox: pos[r.id].x, oy: pos[r.id].y }));
      for (const x of rooms) { const g = new THREE.Group(); g.userData.sub = true; g.position.set(x.ox, 0, x.oy); group.add(g); buildRoom(doc, x.r, g, my, extraOf(doc, x.r)); }
      const xs = rooms.flatMap((x) => [x.ox, x.ox + x.r.w]), zs = rooms.flatMap((x) => [x.oy, x.oy + x.r.d]);
      aim(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), Math.max(...doc.rooms.map((r) => Number(r.h) || 260)), sunDir(room));
      if (all && !walk) {
        const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), R = Math.max(x1 - x0, z1 - z0);
        controls.target.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
        if (!build.done) { camera.position.set((x0 + x1) / 2 + R * 0.25, R * 1.15, z1 + R * 0.55); build.done = true; }
        controls.update();
        // имената на стаите над пода
        for (const x of rooms) { const sp = label(x.r.name); const P = roomPoly(x.r); let cx = 0, cz = 0; for (const q of P) { cx += q[0]; cz += q[1]; }
          sp.position.set(x.ox + cx / P.length, 30, x.oy + cz / P.length); sp.scale.multiplyScalar(Math.max(0.6, R / 900)); labels.add(sp); }
      }
    } else {
      rooms = [{ r: room, ox: 0, oy: 0 }];
      buildRoom(doc, room, group, my, extraOf(doc, room));
      aim(0, room.w, 0, room.d, Number(room.h) || 260, sunDir(room));
      controls.target.set(room.w / 2, 40, room.d / 2);
      const r = Math.max(room.w, room.d);
      if (!build.done) { camera.position.set(room.w / 2 + r * 0.55, r * 1.05, room.d + r * 0.75); build.done = true; }
      controls.update();
    }
  };
  // прилага часа: сила и цвят на слънцето, разсеяна светлина, лампите, фонът
  const warm = new THREE.Color(0xff9a50), noon = new THREE.Color(0xfff0dc);
  const applyLight = () => {
    const el = light.hour == null ? 45 : sunAt(light.hour).el;
    const day = Math.max(0, Math.min(1, el / 18));
    sun.intensity = 2.2 * day; sun.castShadow = day > 0.02;
    sun.color.copy(warm).lerp(noon, Math.max(0, Math.min(1, el / 35)));
    hemi.intensity = 0.03 + 0.22 * day;
    const envF = 0.06 + 0.94 * day;
    const on = light.lamps === 'on' || (light.lamps === 'auto' && (light.hour == null || el < 12));
    const boost = 1 + 1.6 * (1 - day);
    group.traverse((o) => {
      if (o.isPointLight) { if (o.userData.base == null) o.userData.base = o.intensity; o.intensity = on ? o.userData.base * boost : 0; return; }
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m || m.envMapIntensity == null) continue; if (m.userData.envBase == null) m.userData.envBase = m.envMapIntensity; m.envMapIntensity = m.userData.envBase * envF; }
    });
    bgPlain.copy(bgBase).lerp(bgNight, light.hour == null ? 0 : 1 - day);
    if (walk) scene.background = day < 0.3 && light.hour != null ? nightSky : sky;
  };
  // слънцето влиза през най-големия прозорец (под ъгъл), иначе свети отгоре
  const sunDir = (room) => {
    const ws = (room.windows || []).slice().sort((a, b) => b.width - a.width);
    if (!ws.length) return null;
    const w = wallOf(room, ws[0].wall); const az = 0.35;
    const out = [-w.n[0], -w.n[1]], c = Math.cos(az), s = Math.sin(az);
    return [out[0] * c - out[1] * s, out[0] * s + out[1] * c];
  };
  let lastAim = null;
  const aim = (x0, x1, z0, z1, H, dir) => {
    lastAim = [x0, x1, z0, z1, H, dir];
    const r = Math.max(x1 - x0, z1 - z0) / 2 + 100, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (light.hour != null) { // истинско слънце за избрания час
      const { el, az } = sunAt(light.hour), A = az * Math.PI / 180, E = Math.max(3, el) * Math.PI / 180, D = r * 2;
      sun.position.set(cx - Math.sin(A) * Math.cos(E) * D, Math.sin(E) * D, cz + Math.cos(A) * Math.cos(E) * D);
    } else if (dir) sun.position.set(cx + dir[0] * r * 1.5, H + r * 1.1, cz + dir[1] * r * 1.5); else sun.position.set(cx + r * 0.3, H * 3 + r, cz - r * 0.6);
    const R = r * 1.6; sun.target.position.set(cx, 0, cz); scene.add(sun.target);
    const sc = sun.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.far = H * 8 + r * 4; sc.updateProjectionMatrix();
  };

  function buildRoom(doc, room, group, my, extraOps) {
    const H = Number(room.h) || 260;
    const fin = roomFinishes(doc, room);
    // под: цвят и шарка от материала (ламинат, плочки...), иначе неутрален
    const floorMat = new THREE.MeshStandardMaterial({ color: dark ? 0x3a3128 : 0xd8c3a5, roughness: fin.floor && fin.floor.pat === 'tile' ? 0.32 : fin.floor && fin.floor.pat === 'wood' ? 0.55 : 0.85, envMapIntensity: 0.5 });
    const paintFloor = (c) => { const t = finTex(fin.floor, c); if (t) { t.repeat.set(1 / t.userData.p[0], 1 / t.userData.p[1]); floorMat.map = t; floorMat.color.set(0xffffff); } else floorMat.color.set(c); floorMat.needsUpdate = true; };
    if (fin.floor) paintFloor(fin.floor.color);
    // подът по формата на стаята (и Г-образна, и с коси стени); UV в см
    const poly = roomPoly(room);
    const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)));
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.room = room.id; group.add(floor);
    const wallMats = [];
    const wallBase = fin.walls ? fin.walls.color : (dark ? 0x5b635d : 0xf4f2ee);
    const wallMatFor = (w, hh, c = wallBase) => {
      const t = fin.walls && finTex(fin.walls, c);
      const pl = t ? null : plasterTex();
      const m = new THREE.MeshStandardMaterial({ color: t ? 0xffffff : c, roughness: fin.walls && fin.walls.pat === 'tile' ? 0.35 : 0.92, map: t || pl, envMapIntensity: 0.45 });
      if (t) t.repeat.set(w / t.userData.p[0], hh / t.userData.p[1]); else pl.repeat.set(w / 160, hh / 160);
      m.userData.dims = [w, hh]; wallMats.push(m); return m;
    };
    const glass = new THREE.MeshStandardMaterial({ color: 0xe8f2f8, transparent: true, opacity: 0.14, roughness: 0.2, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
    // первази, каси, рамки: бяло, леко гланцово
    const trim = new THREE.MeshStandardMaterial({ color: dark ? 0x8d918c : 0xf6f4ef, roughness: 0.45 });
    const sillMat = new THREE.MeshStandardMaterial({ color: dark ? 0x9a9690 : 0xece8e0, roughness: 0.3 });
    // парче по стената: по дължината t0..t1, височина y0..y1, навътре в стаята s0..s1 (отрицателно = в самата стена)
    const piece = (wl, t0, t1, y0, y1, s0, s1, mat, shadow = true) => {
      if (t1 - t0 < 0.5 || y1 - y0 < 0.3) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(t1 - t0, y1 - y0, s1 - s0), mat), c = (t0 + t1) / 2, s = (s0 + s1) / 2;
      m.position.set(wl.o[0] + wl.a[0] * c + wl.n[0] * s, (y0 + y1) / 2, wl.o[1] + wl.a[1] * c + wl.n[1] * s);
      m.rotation.y = -Math.atan2(wl.a[1], wl.a[0]); m.castShadow = shadow; m.receiveShadow = true;
      m.userData.wo = wl.o; m.userData.wn = wl.n; group.add(m);
    };
    // таван: в разходката е затворен; при скосен таван горният ръб на стените следва скоса
    const openSky = room.terrace && !room.terrace.glazed;
    if (walk && !openSky) {
      const c = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: dark ? 0x4a504c : 0xfbfaf7, roughness: 0.95, side: THREE.DoubleSide }));
      c.rotation.x = -Math.PI / 2; c.position.y = H; group.add(c);
    }
    // топла лампа на тавана в средата на стаята
    if (lamps < 8 && !openSky) {
      lamps++;
      const L = new THREE.PointLight(0xffd9b0, H * H * (walk ? 1.1 : 0.7), 0, 2);
      L.position.set(room.w / 2, Math.min(H, ceilAt(room, room.w / 2, room.d / 2)) - 25, room.d / 2); group.add(L);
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
      m.userData.wall = wl.key; m.userData.wo = wl.o; m.userData.wn = wl.n; group.add(m);
      // перваз по пода
      if (h0 === 0 && !mat) piece(wl, Math.max(0, t), Math.min(wl.len, t + w), 0, 8, 0, 1.6, trim, false);
      return m;
    };
    const metal = new THREE.MeshStandardMaterial({ color: dark ? 0x9aa0a4 : 0x5d6266, roughness: 0.35, metalness: 0.8 });
    for (const wl of roomWalls(room)) {
      // тераса: външната стена е парапет (и стъкла до тавана, ако е остъклена)
      if (isTerraceWall(room, wl.key)) {
        const rail = Number(room.terrace.rail) || TERRACE_RAIL, t0 = -(wl.ext[0] ? T : 0), t1 = wl.len + (wl.ext[1] ? T : 0), L = t1 - t0, mid = -T / 2;
        if (room.terrace.glazed) {
          box(wl, t0, L, 0, rail);
          const gl = box(wl, t0, L, rail, H, glass, 2); if (gl) gl.castShadow = false;
          const n = Math.max(1, Math.round(L / 100)), f = 5;
          for (let k = 0; k <= n; k++) { const x = t0 + (L * k) / n; piece(wl, Math.max(t0, x - f / 2), Math.min(t1, x + f / 2), rail, H - 1, mid - 3, mid + 3, trim); }
          piece(wl, t0, t1, rail, rail + f, mid - 3, mid + 3, trim); piece(wl, t0, t1, H - f - 1, H - 1, mid - 3, mid + 3, trim);
          piece(wl, t0, t1, rail - 3, rail, mid, 4, sillMat);
        } else {
          box(wl, t0, L, 0, 12);
          const gl = box(wl, t0, L, 12, rail - 4, glass, 2); if (gl) gl.castShadow = false;
          piece(wl, t0, t1, rail - 5, rail, mid - 3, mid + 3, metal);
          const n = Math.max(1, Math.round(L / 120));
          for (let k = 0; k <= n; k++) { const x = t0 + (L * k) / n; piece(wl, Math.max(t0, x - 2), Math.min(t1, x + 2), 12, rail - 5, mid - 2, mid + 2, metal); }
        }
        continue;
      }
      const mine = (d) => wallOf(room, d.wall).key === wl.key;
      const ops = [...(room.doors || []).filter(mine).map((d) => ({ ...d, lo: 0, hi: d.open ? Number(d.h) || 210 : 205 })),
        ...(room.windows || []).filter(mine).map((d) => ({ ...d, lo: 90, hi: 230, glass: true })),
        ...extraOps.filter((o) => o.key === wl.key)].sort((a, b) => a.off - b.off);
      let t = -(wl.ext[0] ? T : 0);
      for (const o of ops) {
        box(wl, t, o.off - t, 0, H);
        box(wl, o.off, o.width, 0, o.lo);
        box(wl, o.off, o.width, o.hi, H);
        if (o.glass) {
          const gl = box(wl, o.off, o.width, o.lo, o.hi, glass, 2); if (gl) gl.castShadow = false;
          // рамка на прозореца, подпрозоречна дъска и каса от вътрешната страна
          const a = o.off, b = o.off + o.width, mid = -T / 2, f = 5;
          piece(wl, a, b, o.lo, o.lo + f, mid - 3, mid + 3, trim); piece(wl, a, b, o.hi - f, o.hi, mid - 3, mid + 3, trim);
          piece(wl, a, a + f, o.lo, o.hi, mid - 3, mid + 3, trim); piece(wl, b - f, b, o.lo, o.hi, mid - 3, mid + 3, trim);
          if (o.width > 110) piece(wl, (a + b) / 2 - 2.5, (a + b) / 2 + 2.5, o.lo, o.hi, mid - 3, mid + 3, trim);
          piece(wl, a - 4, b + 4, o.lo - 3, o.lo, mid, 4, sillMat);
          piece(wl, a - 5, a, o.lo, o.hi + 5, 0, 1.4, trim); piece(wl, b, b + 5, o.lo, o.hi + 5, 0, 1.4, trim); piece(wl, a, b, o.hi, o.hi + 5, 0, 1.4, trim);
        } else if (!o.open) {
          // каса на вратата
          const a = o.off, b = o.off + o.width;
          piece(wl, a - 6, a, 0, o.hi + 6, 0, 1.6, trim); piece(wl, b, b + 6, 0, o.hi + 6, 0, 1.6, trim); piece(wl, a - 6, b + 6, o.hi, o.hi + 6, 0, 1.6, trim);
          piece(wl, a, a + 1.5, 0, o.hi, -T, 0, trim, false); piece(wl, b - 1.5, b, 0, o.hi, -T, 0, trim, false); piece(wl, a, b, o.hi - 1.5, o.hi, -T, 0, trim, false);
        }
        t = Math.max(t, o.off + o.width);
      }
      box(wl, t, wl.len + (wl.ext[1] ? T : 0) - t, 0, H);
      // крилото на вратата, леко отворено, за да се вижда накъде се отваря (при разходка: почти докрай)
      for (const d of (room.doors || []).filter((x) => mine(x) && !x.open)) {
        const hl = d.hinge !== 'r', dir = hl ? 1 : -1, sg = d.out ? -1 : 1, th = (walk ? 80 : 32) * Math.PI / 180;
        const ht = hl ? d.off : d.off + d.width, hs = d.out ? -T : 0;
        const hx = wl.o[0] + wl.a[0] * ht + wl.n[0] * hs, hy = wl.o[1] + wl.a[1] * ht + wl.n[1] * hs;
        const v = [Math.cos(th) * dir * wl.a[0] + Math.sin(th) * sg * wl.n[0], Math.cos(th) * dir * wl.a[1] + Math.sin(th) * sg * wl.n[1]];
        const L = d.width - 3, leaf = new THREE.Group();
        const slab = new THREE.Mesh(new THREE.BoxGeometry(L, 202, 4), new THREE.MeshStandardMaterial({ color: 0xd9ccb6, roughness: 0.5 })); slab.castShadow = true; slab.receiveShadow = true; leaf.add(slab);
        const knobM = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.25, metalness: 0.9 });
        for (const z of [-3.5, 3.5]) { const k = new THREE.Mesh(new THREE.BoxGeometry(12, 2, 2), knobM); k.position.set(L / 2 - 9, -6, z); leaf.add(k); }
        leaf.position.set(hx + v[0] * (L / 2 + 1.5), 101, hy + v[1] * (L / 2 + 1.5)); leaf.rotation.y = -Math.atan2(v[1], v[0]);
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
    // ел. и ВиК точки: табелки на стената, лампи на тавана, тръбички за водата
    if ((room.points || []).length) {
      const plate = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.4 }), lampM = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe2b0, emissiveIntensity: 0.6, roughness: 0.3 });
      const pipe = { cold: new THREE.MeshStandardMaterial({ color: 0x3d7fc4, roughness: 0.3, metalness: 0.5 }), hot: new THREE.MeshStandardMaterial({ color: 0xc4463d, roughness: 0.3, metalness: 0.5 }), drain: new THREE.MeshStandardMaterial({ color: 0x9a9fa3, roughness: 0.5 }) };
      const walls = roomWalls(room);
      for (const q of room.points) {
        const t = ptType(q.type);
        if (!t.wall) { const m = new THREE.Mesh(new THREE.CylinderGeometry(14, 10, 6, 24), lampM); m.position.set(q.x, Math.min(H, ceilAt(room, q.x, q.y)) - 3, q.y); group.add(m); continue; }
        let b = null; for (const W of walls) { const tt = Math.max(0, Math.min(W.len, (q.x - W.o[0]) * W.a[0] + (q.y - W.o[1]) * W.a[1])); const s0 = Math.hypot(q.x - W.o[0] - W.a[0] * tt, q.y - W.o[1] - W.a[1] * tt); if (!b || s0 < b.s) b = { W, tt, s: s0 }; }
        const W = b.W, h = Number(q.h) || t.h;
        const m = t.g === 'vik' ? new THREE.Mesh(new THREE.CylinderGeometry(t.id === 'drain' ? 3.5 : 1.6, t.id === 'drain' ? 3.5 : 1.6, 8, 14), pipe[t.id] || pipe.drain) : new THREE.Mesh(new THREE.BoxGeometry(t.id === 'double' ? 15 : 8.5, 8.5, 1.2), plate);
        if (t.g === 'vik') m.rotation.x = Math.PI / 2;
        const g2 = new THREE.Group(); g2.add(m); m.position.z = t.g === 'vik' ? 4 : 0.6;
        g2.position.set(W.o[0] + W.a[0] * b.tt, h, W.o[1] + W.a[1] * b.tt); g2.rotation.y = -Math.atan2(W.n[1], W.n[0]) + Math.PI / 2; group.add(g2);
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
        if (e.img) imageColor(e.img).then((c) => { if (c && m.parent && my === gen) { const n = place(c); group.remove(m); group.add(n); applyLight(); } });
      }
    }
    // цвят от снимката на материала, ако името не казва какъв е
    if (fin.floor && !fin.floor.sure && fin.floor.img) imageColor(fin.floor.img).then((c) => { if (c && my === gen) paintFloor(c); });
    if (fin.walls && !fin.walls.sure && fin.walls.img) imageColor(fin.walls.img).then((c) => { if (!c || my !== gen) return; for (const m of wallMats) { const t = finTex(fin.walls, c); if (t) { t.repeat.set(m.userData.dims[0] / t.userData.p[0], m.userData.dims[1] / t.userData.p[1]); m.map = t; } else m.color.set(c); m.needsUpdate = true; } });
  }
  build(doc, room);

  const resize = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  // стените между камерата и стаята се скриват, за да се вижда вътре (не и при разходка)
  const cutOne = (o, c, ox, oz) => { const wo = o.userData.wo; if (!wo) return; const n = o.userData.wn; o.visible = walk || (c.x - wo[0] - ox) * n[0] + (c.z - wo[1] - oz) * n[1] > -8; };
  const cut = () => { const c = camera.position; for (const o of group.children) { if (o.isGroup && o.userData.sub) { for (const q of o.children) cutOne(q, c, o.position.x, o.position.z); } else cutOne(o, c, 0, 0); } };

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
  // клик на стая в макета: отваря я
  let down = null;
  const ray = new THREE.Raycaster();
  const pickDown = (e) => { down = { x: e.clientX, y: e.clientY }; };
  const pickUp = (e) => {
    if (!all || walk || !opts.onPick || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects(group.children, true).filter((h) => h.object.visible);
    for (const h of hits) { let o = h.object; if (o.userData.room) { opts.onPick(o.userData.room); return; } if (o.parent && o.parent.userData.sub && o.userData.wo) continue; }
  };
  cv.addEventListener('pointerdown', pd); cv.addEventListener('pointerdown', pickDown); cv.addEventListener('pointerup', pickUp); cv.addEventListener('pointermove', pm); cv.addEventListener('pointerup', pu); cv.addEventListener('pointercancel', pu);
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
    cut(); if (composer) composer.render(dt); else renderer.render(scene, camera);
    if (labels.children.length && !walk) { renderer.autoClear = false; renderer.render(labels, camera); renderer.autoClear = true; }
    raf = requestAnimationFrame(loop);
  };
  loop();
  return {
    update: (doc, room, newRoom) => { if (newRoom) build.done = false; build(doc, room); },
    setWalk: (on) => {
      if (on === walk) return; walk = on; controls.enabled = !on; keys.clear();
      camera.fov = on ? 70 : 50; camera.updateProjectionMatrix(); scene.background = on ? sky : bgPlain;
      build(cur.doc, cur.room);
      if (on) startAt(cur.room);
      else { build.done = false; build(cur.doc, cur.room); camera.rotation.set(0, 0, 0); }
    },
    joy: (x, y) => { joy.x = x; joy.y = y; },
    setLight: (l) => {
      light = { ...light, ...l }; try { localStorage.setItem('rp.3dl', JSON.stringify(light)); } catch (e) { /* */ }
      if (lastAim) aim(...lastAim); applyLight();
    },
    setQuality: (q) => {
      hq = q === 'hi'; try { localStorage.setItem('rp.3dq', q); } catch (e) { /* */ }
      renderer.setPixelRatio(Math.min(hq ? 2 : 1.25, devicePixelRatio));
      if (hq && !composer) { try { makeComposer(); } catch (e) { console.warn(e); composer = null; } }
      if (!hq && composer) { composer.dispose(); composer = null; gtao = null; }
      resize();
    },
    dispose: () => { cancelAnimationFrame(raf); if (composer) composer.dispose(); envTex.dispose(); sky.dispose(); nightSky.dispose(); ro.disconnect(); controls.dispose(); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); renderer.dispose(); renderer.domElement.remove(); },
  };
}

// В разходката: врата на съседна стая, която минава през тази стена, отваря и нея.
// отворите на съседите в общите стени: изрязват се и в тази стая
function extraOf(doc, room) {
  return foreignOps(doc, room).map((f) => ({ key: f.wall, off: f.off, width: f.width, ...(f.kind === 'window' ? { lo: 90, hi: 230, glass: true } : { lo: 0, hi: f.open ? Number(f.h) || 210 : 205, open: f.open }) }));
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

// надпис над стаята (за макета на целия имот)
function label(text) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), F = 44;
  x.font = `800 ${F}px Manrope, system-ui, sans-serif`; const w = Math.ceil(x.measureText(text).width) + 40;
  cv.width = w; cv.height = F + 28; x.font = `800 ${F}px Manrope, system-ui, sans-serif`;
  x.fillStyle = 'rgba(255,255,255,0.88)'; x.beginPath(); x.roundRect(0, 0, w, cv.height, 18); x.fill();
  x.fillStyle = '#1f2a24'; x.textBaseline = 'middle'; x.fillText(text, 20, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
  sp.scale.set(w * 1.1, cv.height * 1.1, 1); sp.renderOrder = 10; return sp;
}

// лека неравност на мазилката (едва се вижда, но стената вече не е пластмасова)
let plaster = null;
function plasterTex() {
  if (!plaster) {
    const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), im = x.createImageData(N, N);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const g = new Float32Array(N * N); for (let i = 0; i < g.length; i++) g[i] = rnd();
    for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
      let v = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += g[((y + dy + N) % N) * N + ((xx + dx + N) % N)];
      const c = 244 + (v / 9 - 0.5) * 18 + (g[y * N + xx] - 0.5) * 6, k = (y * N + xx) * 4;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.max(0, Math.min(255, c)); im.data[k + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    plaster = new THREE.CanvasTexture(cv); plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping; plaster.colorSpace = THREE.SRGBColorSpace;
  }
  const t = plaster.clone(); t.needsUpdate = true; return t;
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
