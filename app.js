import * as THREE from 'three';
import { MATERIALS as ALL, GROUPS, byId, normalise } from './engine.js';
import { createStudio, LIGHTS } from './studio.js';
import { smooth, turned, roundBox } from './geometry.js';
import { $, el, say, slug, save, zip, png, makeSlider, chips, engineFiles, icon, ib, icons, lookDots, inkFor } from './ui.js';
import { canWeave, buildWeave, yarnMaterial } from './weave.js';
import { SECTIONS, boardOf } from './seasons.js';
const MATERIALS = ALL.filter(m => !m.hidden);

const still = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
const RES = coarse ? 512 : 1024, clamp = THREE.MathUtils.clamp;

const STARTERS = SECTIONS.map(x => boardOf(x.key)); let section = 'shop';

/* ---------- Scene ---------- */
const canvas = $('stage'), studio = createStudio(canvas), { R, engine, scene, cam, ctl } = studio;

/* ---------- Sample shapes. UVs are in board units, so patterns keep one scale on every shape. ---------- */
function boxUV(g) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z);
    for (let j = i; j < i + 3; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j); const [u, v] = y >= x && y >= z ? [X, -Z] : x > z ? [-Z * Math.sign(b.x), Y] : [X * Math.sign(b.z), Y]; uv[j * 2] = u; uv[j * 2 + 1] = v; }
  } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const lift = (g, y) => g.translate(0, y, 0), SHAPES = {
  tile: { label: 'Tile', flat: 1, h: .06, x: .5, z: .5, make: () => lift(boxUV(roundBox(1, .06, 1)), .03) },
  swatch: { label: 'Swatch', drape: (x, y, z, o) => { const S = THREE.MathUtils.smoothstep, c = S(x - z, .62, 1.02), c2 = S(-x + z, .8, 1.02); o[0] = x + .012 * Math.sin(z * 7) - c * .05; o[1] = y + .012 + .006 * Math.sin(x * 9 + 1) + .005 * Math.sin(z * 11) + c * .05 + c2 * .04 + .008 * Math.sin((x + z) * 6); o[2] = z + .012 * Math.sin(x * 6 + 2) + c * .05; }, flat: 1, soft: 1, h: .03, x: .5, z: .5, make: () => {
    const n = 64, g = new THREE.PlaneGeometry(1, 1, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv, S = THREE.MathUtils.smoothstep;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = .006 * Math.sin(x * 9 + 1) + .005 * Math.sin(z * 11), c = S(x - z, .62, 1.02), c2 = S(-x + z, .8, 1.02); uv.setXY(i, x, -z); p.setXYZ(i, x + .012 * Math.sin(z * 7) - c * .05, .02 + e + c * .05 + c2 * .04 + .008 * Math.sin((x + z) * 6), z + .012 * Math.sin(x * 6 + 2) + c * .05); }
    g.computeVertexNormals(); return g; } },
  strip: { label: 'Strip', flat: 1, h: .045, x: .27, z: .85, make: () => lift(boxUV(roundBox(.54, .045, 1.7)), .0225) },
  disc: { label: 'Disc', flat: 1, h: .06, x: .45, z: .45, make: () => turned(.45, .06, .02) },
  block: { label: 'Block', h: .5, x: .4, z: .3, make: () => lift(boxUV(roundBox(.8, .5, .6)), .25) },
  cylinder: { label: 'Cylinder', h: .85, x: .25, z: .25, make: () => turned(.25, .85, .022) },
  ball: { label: 'Ball', h: .64, x: .3, z: .3, make: () => { const g = new THREE.SphereGeometry(.32, 96, 64), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i)); return lift(g, .32); } },
  arch: { label: 'Arch', h: 1, x: .5, z: .15, make: () => { const s = new THREE.Shape(); s.moveTo(-.49, .01); s.lineTo(-.49, .5); s.absarc(0, .5, .49, Math.PI, 0, true); s.lineTo(.49, .01); s.lineTo(.26, .01); s.lineTo(.26, .5); s.absarc(0, .5, .26, 0, Math.PI, false); s.lineTo(-.26, .01); s.closePath(); return boxUV(smooth(new THREE.ExtrudeGeometry(s, { depth: .28, bevelSize: .014, bevelThickness: .014, bevelSegments: 8, curveSegments: 72 }).translate(0, 0, -.14))); } },
  panel: { label: 'Panel', h: 1.6, x: .6, z: .04, make: () => lift(boxUV(roundBox(1.2, 1.6, .07)), .8) },
}, geos = {}, geo = s => geos[s] ||= SHAPES[s].make();

/* ---------- State ---------- */
let state = null, sel = null, dirty = 3, uid = 1, past = [], future = [], live = new Map();
const lookName = (d, l) => (d.label || '*').replace('*', d.label && d.label[0] !== '*' ? l.toLowerCase() : l).replace(/\b(\w+) \1\b/i, '$1');
const item = o => { const r = normalise(o); if (!r) return null; const d = byId[r.id]; r.look ||= !o.params ? Object.keys(d.looks)[0] : undefined; const n = (v, f) => Number.isFinite(+v) && v != null ? clamp(+v, -40, 40) : f;
  return { ...normalise({ ...r, params: o.params }), look: r.look, uid: uid++, name: String(o.name || (r.look ? lookName(d, r.look) : d.name)).slice(0, 60), shape: SHAPES[o.shape] ? o.shape : d.shape, real: o.real !== false, size: clamp(n(o.size, 1), .3, 3), x: n(o.x, 0), z: n(o.z, 0), rot: n(o.rot, 0) }; };
const fresh = p => { const s = { name: String(p.name || 'Untitled').slice(0, 60), bg: p.light === 'winter' && p.bg === '#3c4632' ? '#eef2f3' : /^#[0-9a-f]{6}$/i.test(p.bg) ? p.bg : '#c9c8c5', light: LIGHTS[p.light] ? p.light : 'day', labels: p.labels === 'all' ? 'all' : '', still: !!p.still, ...Object.fromEntries([['exp', 1, .4, 2], ['contact', 1, 0, 1], ['tint', .7, 0, 1], ['pattern', 1, 0, 1], ['angle', 0, -180, 180]].map(([k, d, a, b]) => [k, Number.isFinite(p[k]) ? clamp(p[k], a, b) : d])), arr: ARR[p.arr] ? p.arr : 'flat', items: (p.items || p.materials || []).slice(0, 40).map(item).filter(Boolean) }; return s; };
const snap = () => JSON.stringify(state), byUid = id => state.items.find(i => i.uid === id);
let last = '';
function commit() { const s = snap(); if (s === last) return; past.push(last); if (past.length > 80) past.shift(); future = []; last = s; keep(); buttons(); }
function travel(a, b) { if (!a.length) return; b.push(last); last = a.pop(); state = JSON.parse(last); uid = Math.max(uid, ...state.items.map(i => i.uid + 1)); if (!byUid(sel)) sel = null; sync(); keep(); }
const boards = () => { try { return JSON.parse(localStorage.getItem('soi.boards3')) || {}; } catch { return {}; } };
const keep = () => { try { const B = boards(); B[section] = JSON.parse(last); localStorage.setItem('soi.boards3', JSON.stringify(B)); localStorage.setItem('soi.section', section); } catch {} };
const recipeOf = i => ({ id: i.id, look: i.look, params: i.params, scale: i.scale, relief: i.relief, bump: i.bump, shine: i.shine, wear: i.wear, turn: i.turn, seed: i.seed });

/* ---------- Arrangements: x, z, rotation in degrees, size, shape ---------- */
const FLAT = [[-.72, -.42, 0, 1.55], [.78, -.62, 0, 1.15], [.42, .52, 0, 1.12], [-.98, .82, -8, .9], [1.42, .18, 6, .86], [-.18, .16, 0, .56], [-.2, 1.12, 5, .66], [1.36, 1.02, 0, .62], [-1.72, .1, 0, .7], [.1, -1.24, 0, .62], [1.86, -.72, -5, .72], [-1.6, -1.16, 0, .6]];
const LIFE = [[-.62, -.72, 0, 1.15, 'panel'], [.72, -.56, 0, 1, 'panel'], [.02, .02, 0, 1, 'arch'], [-1.02, .22, 24, .9, 'block'], [1.12, .3, 0, 1, 'cylinder'], [.02, .74, 0, .8, 'ball'], [-.72, 1.2, -14, .8, 'swatch'], [.72, 1.16, 0, .8, 'disc'], [-1.72, -.3, 0, 1.2, 'cylinder'], [1.76, -.1, -20, 1, 'block'], [-1.6, .95, 0, .7, 'ball'], [1.7, 1.15, 12, .8, 'tile']];
const spot = (L, i) => { if (i < L.length) return L[i]; const a = i * 2.4, r = 2 + (i - L.length) * .12; return [Math.cos(a) * r * 1.2, Math.sin(a) * r * .8, 0, .7]; };
const flatShape = i => SHAPES[i.shape].flat && i.shape !== 'strip' ? i.shape : SHAPES[byId[i.id].shape].flat ? byId[i.id].shape : 'tile';
const ARR = {
  flat: { label: 'Flat lay', tilt: .24, run: L => L.map((i, k) => { let [x, z, r, s] = spot(FLAT, k); if (innerWidth < innerHeight * .8) [x, z] = [z * 1.02, x * 1.05]; return { x, z, rot: r, size: s, shape: flatShape(i) }; }) },
  grid: { label: 'Grid', tilt: .06, run: L => { const c = Math.ceil(Math.sqrt(L.length * (innerWidth > 700 ? 1.5 : .75))), r = Math.ceil(L.length / c); return L.map((i, k) => ({ x: (k % c - (c - 1) / 2) * 1.09, z: (Math.floor(k / c) - (r - 1) / 2) * 1.09, rot: 0, size: 1, shape: 'tile' })); } },
  fan: { label: 'Fan', tilt: .3, run: L => { const n = L.length, spread = Math.min(150, n * 15); return L.map((i, k) => { const a = n > 1 ? (k / (n - 1) - .5) * spread : 0, t = a * Math.PI / 180, d = 1.35; return { x: Math.sin(t) * d, z: .9 - Math.cos(t) * d, rot: -a, size: 1.15, shape: 'strip' }; }); } },
  life: { label: 'Still life', tilt: 1.2, run: L => L.map((i, k) => { const [x, z, r, s, sh] = spot(LIFE, k); return { x, z, rot: r, size: s, shape: sh || 'block' }; }) },
};
function arrange(k) { state.arr = k; ARR[k].run(state.items).forEach((p, i) => Object.assign(state.items[i], p)); }

/* ---------- Meshes ---------- */
const woven = i => i.real && canWeave(i.id) && !!SHAPES[i.shape].flat;
const dims = i => { if (woven(i)) { const s = SHAPES[i.shape]; return { x: s.x * i.size, z: s.z * i.size, h: ({ rug: .075, fleece: .1, moss: .085, turf: byId.turf && .05 + .1 * (i.params.pile ?? .5), aran: .055, boucle: .05 }[i.id] || .03) * i.size, y: i.size }; } const s = SHAPES[i.shape]; return { x: s.x * i.size, z: s.z * i.size, h: s.h * (s.flat ? Math.pow(i.size, .35) : i.size), y: s.flat ? Math.pow(i.size, .35) : i.size }; };
function touch(a, b) { // separating-axis test on two rotated footprints
  const A = dims(a), B = dims(b), ax = f => { const t = f.rot * Math.PI / 180; return [[Math.cos(t), -Math.sin(t)], [Math.sin(t), Math.cos(t)]]; }, U = ax(a), V = ax(b), d = [b.x - a.x, b.z - a.z];
  for (const n of [...U, ...V]) { const dot = v => Math.abs(v[0] * n[0] + v[1] * n[1]); if (dot(d) > A.x * dot(U[0]) + A.z * dot(U[1]) + B.x * dot(V[0]) + B.z * dot(V[1]) - .012) return false; } return true;
}
function inside(i, x, z, pad = 0) { const d = dims(i), t = i.rot * Math.PI / 180, a = x - i.x, b = z - i.z; return Math.abs(a * Math.cos(t) - b * Math.sin(t)) < d.x + pad && Math.abs(a * Math.sin(t) + b * Math.cos(t)) < d.z + pad; }
function stack() { const L = state.items, y = []; L.forEach((a, i) => { y[i] = 0; for (let j = 0; j < i; j++) if (touch(L[j], a) && (SHAPES[L[j].shape].flat || inside(L[j], a.x, a.z))) y[i] = Math.max(y[i], y[j] + dims(L[j]).h); live.get(a.uid).y = y[i]; }); }
function place(i, jump) { const m = live.get(i.uid), d = dims(i); m.to = [i.x, m.y, i.z, i.rot * Math.PI / 180, i.size, d.y]; if (jump || still || !m.at) m.at = m.to.slice(); if (m.shape !== i.shape) { m.shape = i.shape; if (!woven(i)) m.mesh.geometry = geo(i.shape); } dirty = 2; }
const key = i => JSON.stringify([woven(i) && [i.shape, i.scale, i.size],i.id, i.params, i.relief, i.bump, i.shine, i.wear, i.seed]);
let queue = new Set(), bakes = 0, total = 0;
function bakeNow(i, res) {
  const m = live.get(i.uid), wv = woven(i), hook = mt => studio.dress(mt, i.uid);
  if (m.wv !== wv) { m.mat?.dispose(); m.mat = null; m.wv = wv; }
  if (m.weave) { m.weave.dispose(); m.weave = null; }
  if (wv) { // real strands, with a simple stand-in for picking and, when threads are fine, for the sun shadow
    const s = SHAPES[i.shape], tiles = byId[i.id].view * i.size, max = coarse ? 56 : 90, fast = res < RES;
    m.weave = buildWeave(i, { width: s.x * 2, depth: s.z * 2, tiles, max: fast ? 60 : max, inside: i.shape === 'disc' ? (x, z) => x * x + z * z < .2025 : null, drape: s.drape }); m.mesh.geometry = m.weave;
    const had = !!m.mat; m.mat = yarnMaterial(engine, i, m.mat); if (!had) hook(m.mat); m.mesh.material = m.mat; m.res = 2048; m.key = key(i); m.mesh.visible = true;
    if (!m.proxy) { m.proxy = new THREE.Mesh(geo(i.shape), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); m.proxy.userData.uid = i.uid; m.mesh.add(m.proxy); m.mesh.raycast = () => {}; }
    m.proxy.geometry = geo(i.shape); m.proxy.scale.y = s.drape ? .5 : .2; const big = ['cane', 'basket', 'rug', 'fleece', 'moss', 'turf'].includes(i.id); m.mesh.castShadow = big; m.proxy.castShadow = !big; dirty = 2; return; }
  if (m.proxy) { m.mesh.remove(m.proxy); m.proxy = null; delete m.mesh.raycast; m.mesh.geometry = geo(i.shape); }
  if (m.mesh.geometry !== geo(i.shape)) m.mesh.geometry = geo(i.shape);
  m.mesh.castShadow = !byId[i.id].sheer;
  if (m.mat) engine.update(m.mat, i, res); else m.mat = hook(engine.create(i, res)); m.mesh.material = m.mat; m.res = res; m.key = key(i); m.mesh.visible = true; repeat(i); dirty = 2;
}
function repeat(i) { const m = live.get(i.uid); if (!m.mat || m.wv) return; m.mat.userData.recipe.turn = i.turn; m.mat.userData.tile = byId[i.id].tile * i.scale; const v = byId[i.id].view * i.size / i.scale; engine.repeat(m.mat, v, v); m.mat.side = byId[i.id].cut || SHAPES[i.shape].soft ? THREE.DoubleSide : THREE.FrontSide; dirty = 2; }
function contacts() { // tells the shaders where every sample is
  studio.contacts(put => {
  for (const i of state.items) { const m = live.get(i.uid); if (!m.at || !m.mesh.visible) continue; const d = dims(i), [x, y, z, a] = m.at, c = Math.cos(a), s = Math.sin(a), w = byId[i.id].cut || byId[i.id].sheer ? .22 : i.shape === 'swatch' ? .85 : 1, y1 = y + (i.shape === 'swatch' ? .045 * i.size : d.h);
    if (i.shape === 'arch') for (const k of [-.375, .375]) put(x + k * i.size * c, z - k * i.size * s, c, s, .115 * i.size, d.z, y, y1, .01, w, i.uid); else put(x, z, c, s, d.x, d.z, y, y1, /disc|cylinder/.test(i.shape) ? d.x : .012, w, i.uid, i.shape === 'ball'); }
  }); }
function sync(jump) { // make the 3D board and the interface match `state`
  for (const [id, m] of live) if (!byUid(id)) { scene.remove(m.mesh); m.mat?.dispose(); m.weave?.dispose(); m.tag.remove(); live.delete(id); queue.delete(id); }
  for (const i of state.items) { let m = live.get(i.uid); if (!m) { const mesh = new THREE.Mesh(geo(i.shape), new THREE.MeshBasicMaterial()); mesh.visible = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.uid = i.uid; const tag = el('button', { onclick: () => select(i.uid) }); $('tags').append(tag); m = { mesh, tag, shape: i.shape }; live.set(i.uid, m); scene.add(mesh); }
    if (m.key !== key(i)) queue.add(i.uid); else repeat(i); m.tag.textContent = i.name; }
  stack(); state.items.forEach(i => place(i, jump));
  studio.apply({ ...state, front: state.arr === 'life' });
  const lum = scene.background.getHSL({}).l; ring.material.color.set(lum < .35 ? '#ffffff' : '#1c1b18'); $('title').value = state.name; $('tags').classList.toggle('all', !!state.labels); inkFor(state.bg); total = Math.max(total, queue.size); buttons(); panel(); dirty = 3;
}
function buttons() { $('undo').disabled = !past.length; $('redo').disabled = !future.length; $('xMaps').disabled = !sel; for (const b of $('arr').querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', b.dataset.k === state.arr); $('arr').querySelector('.nm')?.setAttribute('aria-pressed', !!state.labels); }

/* ---------- Camera ---------- */
let free = { l: 0, t: 0, w: 1, h: 1 }, fly = null;
function layout() {
  const W = innerWidth, H = innerHeight, phone = W <= 600, open = !$('panel').hidden; R.setSize(W, H, false);
  document.body.style.setProperty('--dock', $('dock').offsetHeight + 24 + 'px'); const t = $('tools').getBoundingClientRect().bottom + 4, r = open && !phone && W < 1000 ? W - $('panel').getBoundingClientRect().left : 0, b = phone && open ? H * .44 : (full ? 74 : $('dock').offsetHeight) + 18;
  free = { l: 0, t, w: Math.max(80, W - r), h: Math.max(80, H - t - b) }; cam.aspect = free.w / free.h; cam.setViewOffset(free.w, free.h, 0, -free.t, W, H); cam.updateProjectionMatrix(); dirty = 2;
}
function bounds(list) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of list) { const d = dims(i), t = i.rot * Math.PI / 180, m = live.get(i.uid); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * d.x, z = sz * d.z; b.expandByPoint(v.set(i.x + x * Math.cos(t) + z * Math.sin(t), m?.y || 0, i.z - x * Math.sin(t) + z * Math.cos(t))); b.expandByPoint(v.setY((m?.y || 0) + d.h)); } } if (b.isEmpty()) b.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, .1, 1)); return b; }
function frame(list, tilt, jump) {
  const b = bounds(list), c = b.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)), fw = dir.clone().negate(), rt = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3().crossVectors(rt, fw).multiplyScalar(-1).normalize(); if (up.y < 0 || (Math.abs(up.y) < 1e-6 && up.z > 0)) up.negate();
  const ty = Math.tan(cam.fov * Math.PI / 360) * .93, tx = ty * free.w / free.h; let D = 0; const v = new THREE.Vector3();
  for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).sub(c); const z = v.dot(fw); D = Math.max(D, Math.abs(v.dot(rt)) / tx - z, Math.abs(v.dot(up)) / ty - z); }
  const to = { p: c.clone().addScaledVector(dir, D + .05), t: c }; if (jump || still) { cam.position.copy(to.p); ctl.target.copy(to.t); ctl.update(); } else fly = { a: cam.position.clone(), b: ctl.target.clone(), ...to, k: 0 }; dirty = 2;
}
const frameAll = j => frame(state.items, ARR[state.arr].tilt, j);

/* ---------- Pointer ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3(); let drag = null, tapAt = 0, over = 0;
const aim = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); };
const pick = e => { aim(e); const h = ray.intersectObjects([...live.values()].map(m => m.mesh).filter(m => m.visible)); return h[0]; };
canvas.addEventListener('pointerdown', e => { closePops(); if (e.button) return; fly = null; if (drag) return; const h = pick(e); drag = { x: e.clientX, y: e.clientY, id: h?.object.userData.uid, pid: e.pointerId };
  if (h) { ctl.enabled = false; canvas.setPointerCapture(e.pointerId); const i = byUid(drag.id); drag.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -h.point.y); drag.dx = i.x - h.point.x; drag.dz = i.z - h.point.z; } }, true);
canvas.addEventListener('pointermove', e => {
  if (!drag) { if (e.pointerType === 'mouse') { const id = pick(e)?.object.userData.uid || 0; canvas.style.cursor = id ? 'grab' : ''; if (id !== over) { over = id; dirty = Math.max(dirty, 1); } } return; }
  if (e.pointerId !== drag.pid || !drag.id) return; if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return; drag.on = true; const i = byUid(drag.id), L = state.items; if (SHAPES[i.shape].flat) { L.splice(L.indexOf(i), 1); L.push(i); } canvas.style.cursor = 'grabbing'; }
  aim(e); if (!ray.ray.intersectPlane(drag.plane, hitP)) return; const i = byUid(drag.id); i.x = clamp(hitP.x + drag.dx, -4, 4); i.z = clamp(hitP.z + drag.dz, -4, 4); stack(); state.items.forEach(j => place(j, j === i)); });
const drop = e => { if (!drag || e.pointerId !== drag.pid) return; const d = drag; drag = null; ctl.enabled = true; canvas.style.cursor = ''; document.body.classList.remove('drag'); if (d.fresh) { if (e.type === 'pointercancel' || inDock(e)) discard(d.id); over = d.id; return commit(); } if (d.on) return commit(); if (e.type === 'pointerup' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) { const now = performance.now(); if (d.id && d.id === sel && now - tapAt < 350) closeUp(); else select(d.id || null); tapAt = now; } };
canvas.addEventListener('pointerleave', () => { if (over && !drag) { over = 0; dirty = Math.max(dirty, 1); } }); canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop); ctl.addEventListener('change', () => dirty = Math.max(dirty, 1));
const closeUp = () => { const i = byUid(sel); if (i && !woven(i) && live.get(sel).res < 2048 && !coarse) bakeNow(i, 2048); if (i) frame([{ ...i, size: i.size * .55 }].map(j => (live.set(j.uid, live.get(i.uid)), j)), SHAPES[i.shape].flat ? .55 : 1.15); };
addEventListener('keydown', e => {
  if (paused) return;
  const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'color';
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); return e.shiftKey ? travel(future, past) : travel(past, future); }
  if (e.key === 'Escape') { if (drag?.fresh) { const d = drag; drag = null; ctl.enabled = true; document.body.classList.remove('drag'); discard(d.id); commit(); } else if (full) { full = false; nav(); } else if (!closePops()) select(null); return; } if (typing || e.target.type === 'range' || !sel) return; const i = byUid(sel);
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); } else if (e.target === canvas && e.key.startsWith('Arrow')) { e.preventDefault(); const s = e.shiftKey ? .2 : .04; i.x += { ArrowLeft: -s, ArrowRight: s }[e.key] || 0; i.z += { ArrowUp: -s, ArrowDown: s }[e.key] || 0; stack(); state.items.forEach(j => place(j)); commit(); }
});

/* ---------- Selection and controls ---------- */
const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => new THREE.Vector3(p[0], 0, p[1]))), new THREE.LineBasicMaterial({ color: 0x2340e0, toneMapped: false, depthTest: false })); ring.visible = false; ring.renderOrder = 9; scene.add(ring);
function select(id) { const was = !!sel; sel = id; document.body.classList.toggle('sel', !!id); panel(); buttons(); if (was !== !!id && innerWidth < 1000) { layout(); frameAll(); } dirty = 2; }
function removeSel() { over = 0; state.items = state.items.filter(i => i.uid !== sel); sel = null; document.body.classList.remove('sel'); sync(); layout(); commit(); }
function add(o, near) {
  if (state.items.length >= 40) return say('A board holds up to 40 samples.'); const i = item(o); state.items.push(i); if (near) { Object.assign(i, { x: near.x + .35, z: near.z + .35, size: near.size, shape: near.shape, rot: near.rot }); } else Object.assign(i, ARR[state.arr].run(state.items).at(-1));
  if (state.arr === 'grid' || state.arr === 'fan') arrange(state.arr); sync(); select(i.uid); frameAll(); commit();
}
const slider = makeSlider(() => commit(), 'c-');
let mapsDue = 0;
function drawMaps() { const i = byUid(sel), C = $('panel').querySelectorAll('.maps canvas'); if (!i || !C.length) return; const M = engine.readMaps(i, 256); ['basecolor', 'height', 'roughness', 'normal'].forEach((k, n) => C[n].getContext('2d').drawImage(M[k], 0, 0, 128, 128)); dirty = 2; }
let ptab = 'colour';
function panel() {
  const P = $('panel'), i = byUid(sel); if (!i) { P.hidden = true; return; } const d = byId[i.id], keepY = P.dataset.uid == i.uid ? P.scrollTop : 0; P.hidden = false; P.dataset.uid = i.uid;
  const tex = fast => { i.look = undefined; mapsDue = performance.now() + 300; if (fast) { bakeNow(i, Math.min(512, RES)); clearTimeout(tex.t); } else queue.add(i.uid); P.querySelectorAll('.looks [aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', false)); };
  const again = () => { if (woven(i)) queue.add(i.uid); }, surf = () => { repeat(i); again(); }, move = () => { stack(); state.items.forEach(j => place(j, j === i)); repeat(i); if (live.get(i.uid).key !== key(i)) again(); };
  const nm = el('input', { id: 'iname', value: i.name, maxLength: 60, spellcheck: false, oninput: () => { i.name = nm.value; live.get(i.uid).tag.textContent = nm.value || d.name; }, onchange: () => { i.name ||= d.name; nm.value = i.name; commit(); } }); nm.setAttribute('aria-label', 'Sample name');
  const T = {
    colour: () => [lookDots(d, i.look, l => { const names = [d.name, ...Object.keys(d.looks).map(k => lookName(d, k))]; if (names.includes(i.name)) i.name = lookName(d, l); i.look = l; i.params = normalise({ id: i.id, look: l }).params; sync(); commit(); }),
      el('div', { className: 'cols' }, ...d.params.filter(p => p.type === 'color').map(p => { const c = el('input', { type: 'color', id: 'c-' + p.key, value: i.params[p.key] }); c.oninput = () => { i.params[p.key] = c.value; tex(true); }; c.onchange = () => { tex(false); commit(); }; c.dataset.tip = p.label; c.setAttribute('aria-label', p.label); return el('label', {}, c); }))],
    pattern: () => [slider('Scale', i, 'scale', .25, 3, .01, v => v.toFixed(2) + '×', surf), ...d.params.filter(p => p.type !== 'color').map(p => p.type === 'select' ? chips(p.label, p.options.map((t, k) => [k, t]), i.params[p.key], v => { i.params[p.key] = v; i.look = undefined; sync(); commit(); }) : slider(p.label, i.params, p.key, p.min, p.max, p.step, null, tex)),
      el('div', { className: 'ibs' }, ib('turn', 'Turn pattern', () => { i.turn = i.turn ? 0 : 1; repeat(i); commit(); }), ib('shuffle', 'New variation', () => { i.seed = 1 + Math.floor(Math.random() * 9998); queue.add(i.uid); commit(); }))],
    surface: () => [el('div', { className: 'maps' }, ...['Colour', 'Bump', 'Roughness', 'Normal'].map(t => { const c = el('canvas', { width: 128, height: 128 }); c.dataset.tip = t + ' map'; return c; })), slider('Relief', i, 'relief', 0, 2.5, .01, v => Math.round(v * 100), tex), slider('Fine bump', i, 'bump', 0, 1, .01, null, tex), slider('Roughness', i, 'wear', 0, 1, .01, null, tex), slider('Shine', i, 'shine', -1, 1, .01, v => (v > 0 ? '+' : '') + Math.round(v * 100), tex)],
    shape: () => [icons(Object.entries(SHAPES).map(([k, s]) => [k, k, s.label]), i.shape, v => { i.shape = v; sync(); commit(); }), slider('Size', i, 'size', .3, 2.4, .01, v => v.toFixed(2) + '×', move), slider('Rotation', i, 'rot', -180, 180, 1, v => v + '°', move), ...(canWeave(i.id) && SHAPES[i.shape].flat ? [chips('Threads', [[true, 'Real'], [false, 'Texture']], i.real, v => { i.real = v; sync(); commit(); })] : [])] };
  const tabs = icons([['colour', 'colour', 'Colour'], ['pattern', 'pattern', 'Pattern'], ['surface', 'surface', 'Surface'], ['shape', 'shape', 'Shape']], ptab, k => { ptab = k; panel(); }); tabs.classList.add('tabs');
  P.replaceChildren(el('div', { className: 'top' }, nm, ib('close', 'Close', () => select(null))), tabs, el('section', {}, ...T[ptab]()), el('div', { className: 'acts' }, ib('zoom', 'Look closer', closeUp), ib('copy', 'Duplicate', () => add({ ...i, name: i.name }, i)), ib('bin', 'Remove', removeSel)));
  P.scrollTop = keepY; if (ptab === 'surface') mapsDue = performance.now() + 200;
}

/* ---------- Library ---------- */
let group = 'All', full = false, thumbs = [];
function thumb({ d, c }) { studio.thumb({ id: d.id, look: d.look, params: d.params, scale: d.scale }, c); d.drawn = c; dirty = Math.max(1, dirty); }
const ENTRIES = [...SECTIONS.flatMap(x => x.items.map(m => ({ ...m, sec: x.key, find: '' }))), ...MATERIALS.map(m => ({ id: m.id, name: m.name, group: m.group, find: (m.name + ' ' + m.group + ' ' + Object.keys(m.looks).join(' ')).toLowerCase() }))];
const recipe = d => d.sec ? { id: d.id, look: d.look, params: d.params, scale: d.scale, shape: d.shape, name: d.name } : { id: d.id };
for (const d of ENTRIES) { const c = el('canvas'); d.el = el('button', { onclick: () => { if (d.moved) return void (d.moved = false); if (full) { full = false; nav(); } add(recipe(d)); } }, c); d.el.dataset.tip = d.name + (d.use ? ', ' + d.use.toLowerCase() : ''); d.el.setAttribute('aria-label', 'Add ' + d.name); d.el.addEventListener('pointerdown', e => grab(e, d)); $('lib').append(d.el); thumbs.push({ d, c }); }
/* Drag a swatch out: a small copy follows the pointer until it leaves the strip, then the real sample takes over. */
let pull = null; const inDock = e => { const r = $(full ? 'dock' : 'lib').getBoundingClientRect(); return !full && e.clientY > r.top && e.clientX > r.left - 20 && e.clientX < r.right + 20; };
function grab(e, d) { if (e.button || pull || drag) return; d.moved = false; pull = { d, x: e.clientX, y: e.clientY, pid: e.pointerId, touch: e.pointerType !== 'mouse' }; if (pull.touch && full) pull.hold = setTimeout(() => pull && lift2(pull.x, pull.y), 260); }
function lift2(x, y) { const g = el('canvas', { id: 'ghost', width: pull.d.el.firstChild.width, height: pull.d.el.firstChild.height }); g.getContext('2d').drawImage(pull.d.el.firstChild, 0, 0); document.body.append(g); pull.ghost = g; pull.d.moved = true; document.body.classList.add('drag'); $('tip').hidden = true; follow(x, y); }
const follow = (x, y) => pull.ghost.style.transform = `translate(${x - 29}px,${y - 29}px) scale(1.08)`;
const letGo = () => { clearTimeout(pull?.hold); pull?.ghost?.remove(); pull = null; };
addEventListener('pointermove', e => {
  if (!pull || e.pointerId !== pull.pid) return; const dx = e.clientX - pull.x, dy = e.clientY - pull.y, far = Math.hypot(dx, dy);
  if (!pull.ghost) { if (pull.touch && full) { if (far > 8) letGo(); return; } if (far < 6 || pull.touch && Math.abs(dy) < Math.abs(dx)) return; lift2(e.clientX, e.clientY); }
  follow(e.clientX, e.clientY); if (inDock(e)) return; const d = pull.d; letGo(); if (full) { full = false; nav(); } hold(d, e); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!pull || e.pointerId !== pull.pid) return; const g = pull.ghost, d = pull.d; letGo(); if (g) { document.body.classList.remove('drag'); setTimeout(() => d.moved = false); } });
addEventListener('touchmove', e => { if (pull?.ghost || drag?.fresh) e.preventDefault(); }, { passive: false });
function hold(d, e) {
  setTimeout(() => d.moved = false, 400); if (state.items.length >= 40) { document.body.classList.remove('drag'); return say('A board holds up to 40 samples.'); }
  closePops(); if (sel) { sel = null; document.body.classList.remove('sel'); } fly = null; const i = item(recipe(d)), tall = state.arr === 'life'; if (tall) Object.assign(i, (({ size, shape }) => ({ size, shape }))(ARR.life.run([...state.items, i]).at(-1))); else { i.shape = flatShape(i); i.size = state.arr === 'flat' ? .8 : 1; }
  aim(e); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.06); if (ray.ray.intersectPlane(plane, hitP)) { i.x = clamp(hitP.x, -4, 4); i.z = clamp(hitP.z, -4, 4); }
  state.items.push(i); sync(); drag = { x: e.clientX, y: e.clientY, id: i.uid, pid: e.pointerId, on: true, fresh: true, plane, dx: 0, dz: 0 }; ctl.enabled = false; canvas.style.cursor = 'grabbing'; try { canvas.setPointerCapture(e.pointerId); } catch {}
}
const discard = id => { state.items = state.items.filter(i => i.uid !== id); over = 0; sync(); };
function filter() { const q = full ? $('q').value.trim().toLowerCase() : ''; for (const d of ENTRIES) d.el.hidden = full ? !!d.sec || !((group === 'All' || d.group === group) && (!q || d.find.includes(q))) : d.sec !== section; $('lib').scrollLeft = 0; }
// The section's colours. Click one to repaint the selected sample, or the board when nothing is selected.
const hsl = c => new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace);
function repaint(hex) {
  const i = byUid(sel); if (!i) { state.bg = hex; sync(); commit(); return say('Board colour changed. Select a sample first to repaint it.'); }
  const P = byId[i.id].params.filter(p => p.type === 'color'), a = hsl(i.params[P[0].key]), n = hsl(hex); i.look = undefined;
  P.forEach((p, k) => { const o = hsl(i.params[p.key]), d = Math.abs(((o.h - a.h) * 360 + 540) % 360 - 180); if (!k) i.params[p.key] = hex; else if (o.s < .12 ? p.key !== 'grout' && p.key !== 'mortar' && a.s < .2 : d < 45) i.params[p.key] = '#' + new THREE.Color().setHSL(n.h, clamp(n.s + (o.s - a.s) * .5, 0, 1), clamp(n.l + (o.l - a.l), .03, .95), THREE.SRGBColorSpace).getHexString(); }); sync(); commit();
}
function nav() {
  $('dock').classList.toggle('full', full); $('bAll').replaceChildren(icon(full ? 'close' : 'add')); $('bAll').dataset.tip = full ? 'Close' : 'All materials'; $('bAll').setAttribute('aria-label', $('bAll').dataset.tip);
  if (full) { const q = el('input', { id: 'q', type: 'search', placeholder: 'Find', oninput: () => { group = 'All'; filter(); } }); q.setAttribute('aria-label', 'Find a material'); $('groups').replaceChildren(...['All', ...GROUPS].map(g => ib(g === 'All' ? 'all' : g, g, () => { group = g; nav(); }, g === group)), q); }
  else $('groups').replaceChildren(...SECTIONS.map(x => ib(x.key === 'shop' ? 'whole' : x.key, x.label, () => go(x.key), x.key === section)));
  $('colours').replaceChildren(...SECTIONS.find(q => q.key === section).colours.map(([name, hex]) => { const b = el('button', { onclick: () => repaint(hex) }, el('i')); b.dataset.tip = name + ' ' + hex; b.setAttribute('aria-label', 'Use ' + name); b.firstChild.style.background = hex; return b; })); filter();
}
$('bAll').onclick = () => { full = !full; group = 'All'; nav(); };
// Each section of the shop keeps its own board.
function go(k) { if (k === section) return; section = k; const b = boards()[k]; load(b || boardOf(k), !!b); past = []; future = []; buttons(); nav(); }
$('lib').addEventListener('wheel', e => { if (!full && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('lib').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

/* ---------- Menus ---------- */
const pops = { bArr: 'popArr', bPal: 'popPal', bScene: 'popScene', bExp: 'popExp' };
function closePops() { let n = 0; for (const p of Object.values(pops)) if (!$(p).hidden) { $(p).hidden = true; n++; } return n; }
for (const [b, p] of Object.entries(pops)) $(b).onclick = () => { const was = !$(p).hidden; closePops(); if (was) return; if (p === 'popPal') palMenu(); if (p === 'popScene') sceneMenu(); $(p).hidden = false; const r = $(b).getBoundingClientRect(); $(p).style.top = r.bottom + 8 + 'px'; $(p).style.left = clamp(r.right - $(p).offsetWidth, 8, innerWidth - $(p).offsetWidth - 8) + 'px'; };
const saved = () => { try { return JSON.parse(localStorage.getItem('soi.saved')) || []; } catch { return []; } };
function load(p, laid) { closePops(); state = fresh(p); if (!laid) arrange(state.arr); sel = null; document.body.classList.remove('sel'); sync(true); layout(); frameAll(true); commit(); }
const mi = (n, t, f) => el('button', { onclick: f }, icon(n), t);
function palMenu() {
  const S = saved(), P = $('popPal'); P.replaceChildren(mi('add', 'New board', () => load({ name: 'Untitled', items: [], bg: state.bg, light: state.light })),
    mi('keep', 'Save a copy', () => { const L = saved().filter(p => p.name !== state.name); L.unshift(JSON.parse(snap())); try { localStorage.setItem('soi.saved', JSON.stringify(L.slice(0, 60))); say('Saved in this browser.'); } catch { say('This browser blocked saving. Export a file instead.'); } closePops(); }),
    mi('reset', 'Start over', () => load(boardOf(section))));
  if (S.length) P.append(el('h3', { textContent: 'Saved' }), ...S.map(p => el('div', { className: 'line' }, el('button', { textContent: p.name, onclick: () => load(p, true) }), ib('bin', 'Delete ' + p.name, () => { try { localStorage.setItem('soi.saved', JSON.stringify(saved().filter(q => q.name !== p.name))); } catch {} palMenu(); }))));
}
const LIT = { day: 'image', studio: 'surface', overcast: 'whole', spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter', evening: 'colour' };
function sceneMenu() {
  const c = el('input', { type: 'color', id: 'bg', value: state.bg }); c.oninput = () => { state.bg = c.value; sync(); }; c.onchange = commit; c.dataset.tip = 'Board colour'; c.setAttribute('aria-label', 'Board colour'); const L = LIGHTS[state.light], open = sceneMenu.more;
  const D = el('details', { open: !!open }, el('summary', { textContent: 'More' }), el('div', {}, slider('Contact shadows', state, 'contact', 0, 1, .01, null, sync), slider('Shadow colour', state, 'tint', 0, 1, .01, null, sync), ...(L.gobo ? [slider('Light pattern', state, 'pattern', 0, 1, .01, null, sync)] : []), ...(L.moves ? [chips('Snowfall', [[false, 'Falling'], [true, 'Still']], !!state.still, v => { state.still = v; if (!v) studio.wake(); sync(); commit(); sceneMenu(); })] : []))); D.ontoggle = () => sceneMenu.more = D.open;
  $('popScene').replaceChildren(icons(Object.entries(LIGHTS).map(([k, l]) => [k, LIT[k], l.label]), state.light, k => { state.light = k; sync(); commit(); sceneMenu(); }), slider('Brightness', state, 'exp', .4, 2, .01, v => Math.round(v * 100), sync), slider('Direction', state, 'angle', -180, 180, 1, v => v + '°', sync), c, D);
}
$('arr').append(...Object.entries(ARR).map(([k, a]) => { const b = ib(k, a.label, () => { arrange(k); sync(); frameAll(); commit(); }); b.dataset.k = k; return b; }), (() => { const b = ib('names', 'Show names', () => { state.labels = state.labels ? '' : 'all'; sync(); commit(); }); b.classList.add('nm'); return b; })(), ib('fit', 'Fit to screen', () => { closePops(); frameAll(); }));
$('title').oninput = () => { state.name = $('title').value; }; $('title').onchange = () => { state.name ||= 'Untitled'; $('title').value = state.name; commit(); };
$('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past);

/* ---------- Export ---------- */
const paletteFile = () => JSON.stringify({ format: 'material-palette', version: 1, section, name: state.name, bg: state.bg, light: state.light, labels: state.labels, arr: state.arr, exp: state.exp, contact: state.contact, tint: state.tint, pattern: state.pattern, still: state.still, light_note: SECTIONS.find(x => x.key === section).note, colours: SECTIONS.find(x => x.key === section).colours, angle: state.angle, materials: state.items.map(({ uid, ...i }) => ({ ...i, tileMetres: +(byId[i.id].tile * i.scale).toFixed(4) })) }, null, 2);
$('xPal').onclick = () => { closePops(); save(slug(state.name) + '.json', paletteFile()); };
$('xAll').onclick = () => { closePops(); const B = boards(); save('seasons-of-ireland.json', JSON.stringify({ format: 'seasons-of-ireland', version: 1, boards: Object.fromEntries(SECTIONS.map(x => [x.key, x.key === section ? state : B[x.key] || boardOf(x.key)])) }, null, 2)); };
$('xMaps').onclick = () => { const i = byUid(sel); if (!i) return; closePops(); say('Making 2K maps', true); setTimeout(async () => { const M = engine.readMaps(i, 2048), f = []; for (const k in M) f.push([`${slug(i.name)}_${k}.png`, await png(M[k])]); f.push(['recipe.json', JSON.stringify({ ...recipeOf(i), tileMetres: byId[i.id].tile * i.scale }, null, 2)]); dirty = 2; save(slug(i.name) + '-maps.zip', zip(f)); }, 40); };
$('xEng').onclick = async () => { closePops(); try { save('material-engine.zip', zip([...await engineFiles(['engine', 'materials', 'weave', 'studio', 'geometry']), ['seasons.js', (await engineFiles(['seasons']))[0][1]], ['palette.json', paletteFile()], ['README.md', README]])); } catch { say('The engine files could not be read. Reload and try again.'); } };
$('xOpen').onclick = () => { closePops(); $('file').click(); };
$('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const p = JSON.parse(await f.text()); if (/^seasons?-of-ireland$/.test(p.format) && p.boards) { const B = {}; for (const x of SECTIONS) if (Array.isArray(p.boards[x.key]?.items)) B[x.key] = p.boards[x.key]; if (!B[section]) throw 0; localStorage.setItem('soi.boards3', JSON.stringify(B)); load(B[section], B[section].items.every(m => Number.isFinite(m.x))); return say('Opened all boards.'); } const L = p.materials || p.items; if (!Array.isArray(L)) throw 0; load(p, L.every(m => Number.isFinite(m.x))); say('Opened ' + state.name); } catch { say('That file is not a palette saved from this app.'); } };
$('xImg').onclick = () => { closePops(); const W = 2400, H = Math.round(W * free.h / free.w), pr = R.getPixelRatio(); if (H > 4000) return say('Widen the window a little, then export the image.');
  ring.visible = false; R.setPixelRatio(1); R.setSize(W, H, false); cam.clearViewOffset(); cam.updateProjectionMatrix(); R.render(scene, cam);
  const c = el('canvas', { width: W, height: H }), x = c.getContext('2d'); x.drawImage(canvas, 0, 0);
  if (state.labels) { const k = W / free.w * Math.min(1, free.w / 900); x.font = `500 ${13 * k}px "Hanken Grotesk",sans-serif`; x.textBaseline = 'middle'; for (const i of state.items) { const v = tagPos(i).project(cam), X = (v.x + 1) / 2 * W, Y = (1 - v.y) / 2 * H, w = x.measureText(i.name).width; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(X, Y - 11 * k, w + 14 * k, 22 * k, 4 * k); x.fill(); x.fillStyle = '#171717'; x.fillText(i.name, X + 7 * k, Y + k); } }
  R.setPixelRatio(pr); layout(); c.toBlob(b => save(slug(state.name) + '.png', b), 'image/png'); };
const README = `# Material engine

Procedural PBR materials for three.js (r160 or later). No image files: each material is a short recipe, baked on the GPU.

    import { MaterialEngine } from './engine.js';
    const engine  = new MaterialEngine(renderer);
    const palette = await (await fetch('./palette.json')).json();

    const mat = engine.create(palette.materials[0], 1024);  // MeshPhysicalMaterial
    engine.fit(mat, 4.2, 3);                                 // surface size in metres, UVs 0-1
    floor.material = mat;

    engine.update(mat, { ...palette.materials[0], scale: 1.5 }, 1024);  // live edit
    mat.dispose();                                                       // frees the textures

- fit() uses each material's real tile size, so oak boards and brick stay true to scale.
- Maps follow glTF: base colour, OpenGL normal, and ORM (occlusion R, roughness G, metalness B).
- One texture set belongs to one material. For two surfaces of different sizes, create two materials or scale the UVs.
- Reeded glass uses transmission. Cane uses alpha cut-out.
- weave.js builds linen, wool, bouclé, cane and basket weave from real strands. Use it for close-up pieces such as a chair seat or cushion, and the flat texture for large areas:
  new THREE.Mesh(buildWeave(recipe, { width: .5, depth: .5, tiles: 1 / recipe.tileMetres * recipe.scale }), yarnMaterial(engine, recipe))
- To add a material, copy an entry in materials.js. Its controls appear in the palette app by themselves.
`;

/* ---------- Loop: draws only when something changed ---------- */
const v3 = new THREE.Vector3();
function tagPos(i) { // a corner that no later sample covers, front left first
  const d = dims(i), t = i.rot * Math.PI / 180, m = live.get(i.uid), s = SHAPES[i.shape], c = Math.cos(t), n = Math.sin(t); let x = -.12, z = d.z, y = d.h * .86;
  if (s.flat) { y = d.h; const above = state.items.slice(state.items.indexOf(i) + 1), r = i.shape === 'disc' ? .6 : 1, lx = -d.x * r + .05, hx = Math.max(lx, d.x * r - .5), fz = d.z * r - .09, bz = -d.z * r + .09;
    [x, z] = [[lx, fz], [hx, fz], [lx, bz], [hx, bz], [lx, 0], [hx, 0]].find(([u, v]) => above.every(o => [.02, .22, .42].every(k => !inside(o, i.x + (u + k) * c + v * n, i.z - (u + k) * n + v * c, .02)))) || [lx, fz]; }
  else if (i.shape === 'panel' || i.shape === 'block') x = -d.x + .06; else if (i.shape === 'ball') y = d.h * .5;
  return v3.set(m.at[0] + x * c + z * n, m.at[1] + y, m.at[2] - x * n + z * c);
}
let prevT = 0, paused = false, props = null;
/* ---------- Palette or props ---------- */
const MODES = ['palette', 'shop'];
async function mode(m) {
  if (!MODES.includes(m)) m = 'palette'; const on = m !== 'palette'; if (on && !props) { say('Opening the prop maker', true); try { props = await import('./props-app.js'); } catch (e) { console.error(e); say('The prop maker could not load. Reload and try again.'); return; } $('msg').hidden = true; }
  paused = on; closePops(); $('pal').hidden = on; $('prp').hidden = !on; for (const b of document.querySelectorAll('.mode button')) b.setAttribute('aria-pressed', b.dataset.m === m);
  if (props) props.active(on, { mode, items: () => state.items.map(i => ({ name: i.name, ...recipeOf(i) })), look: () => state, thumb: id => ENTRIES.find(d => !d.sec && d.id === id)?.drawn }, on ? m : undefined);
  if (!on) { inkFor(state.bg); layout(); frameAll(true); } try { history.replaceState(null, '', '#' + m); } catch {}
}
for (const b of document.querySelectorAll('.mode button')) b.onclick = () => mode(b.dataset.m);
addEventListener('hashchange', () => mode(location.hash.slice(1)));
function tick(now) {
  requestAnimationFrame(tick); if (paused) { prevT = now; return; } const dt = Math.min(.05, (now - prevT) / 1000); prevT = now; if (!state) return;
  if (queue.size) { const id = queue.values().next().value; queue.delete(id); const i = byUid(id); if (i) bakeNow(i, RES); if (total > 2) say(`${total - queue.size} / ${total}`, true); if (!queue.size) { if (total > 2) $('msg').hidden = true; total = 0; } }
  else if (mapsDue && now > mapsDue) { mapsDue = 0; drawMaps(); }
  else if (thumbs.length && !drag) { const n = thumbs.findIndex(t => !t.d.el.hidden); thumb(thumbs.splice(Math.max(0, n), 1)[0]); }
  for (const m of live.values()) if (m.to) { let mv = 0; for (let k = 0; k < 6; k++) { const d = m.to[k] - m.at[k]; if (Math.abs(d) > .0004) { m.at[k] += d * (1 - Math.exp(-dt * 11)); mv = 1; } else m.at[k] = m.to[k]; } if (mv) dirty = Math.max(dirty, 1); const [x, y, z, r, s, sy] = m.at; m.mesh.position.set(x, y, z); m.mesh.rotation.y = r; m.mesh.scale.set(s, sy, s); }
  if (fly) { fly.k = Math.min(1, fly.k + dt / .6); const e = 1 - Math.pow(1 - fly.k, 3); cam.position.lerpVectors(fly.a, fly.p, e); ctl.target.lerpVectors(fly.b, fly.t, e); dirty = Math.max(dirty, 1); if (fly.k === 1) fly = null; }
  if (!drag && studio.move(now)) dirty = Math.max(dirty, 1);
  ctl.update(); if (dirty <= 0) return; dirty--;
  const i = byUid(sel), m = i && live.get(sel); ring.visible = !!m?.at; if (ring.visible) { const d = dims(i); ring.position.set(m.at[0], m.at[1] + (SHAPES[i.shape].flat ? d.h : .004), m.at[2]); ring.rotation.y = m.at[3]; ring.scale.set(d.x + .02, 1, d.z + .02); }
  contacts(); R.render(scene, cam);
  for (const i of state.items) { if (!state.labels && i.uid !== over && i.uid !== sel || document.body.classList.contains('drag')) { live.get(i.uid).tag.style.visibility = 'hidden'; continue; } const m = live.get(i.uid), v = tagPos(i).project(cam), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; m.tag.style.transform = `translate(${x.toFixed(1)}px,${(y - 11).toFixed(1)}px)`; m.tag.style.visibility = m.mesh.visible && v.z < 1 && x > -40 && x < free.w - 10 && y > free.t && y < free.t + free.h ? '' : 'hidden'; m.tag.setAttribute('aria-pressed', i.uid === sel); }
}
canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { for (const m of live.values()) { m.mat?.dispose(); m.mat = null; m.key = ''; } studio.reset(); sync(); });
new ResizeObserver(() => { if (state && !paused) { layout(); frameAll(true); } }).observe(document.documentElement);

try { if (!localStorage.getItem('soi.boards3')) { const L = saved(); for (const [k, t] of [['soi.boards', 'first'], ['soi.boards2', 'second']]) { if (k === 'soi.boards' && localStorage.getItem('soi.boards2')) continue; const old = JSON.parse(localStorage.getItem(k) || '{}'); for (const x of Object.values(old)) if (x?.items?.length) L.push({ ...x, name: `${x.name} (${t} version)` }); } localStorage.setItem('soi.saved', JSON.stringify(L.slice(0, 80))); localStorage.setItem('soi.boards3', '{}'); } } catch {}
let start; try { const k = localStorage.getItem('soi.section'); if (SECTIONS.some(x => x.key === k)) section = k; start = boards()[section]; } catch {}
state = fresh(start?.items ? start : boardOf(section)); nav(); if (!start?.items) arrange('flat'); $('msg').textContent = 'Making textures';
sync(true); layout(); frameAll(true); last = snap(); buttons(); requestAnimationFrame(tick); window.ready = true; if (MODES.includes(location.hash.slice(1)) && location.hash !== '#palette') mode(location.hash.slice(1));
document.fonts?.ready.then(() => { layout(); frameAll(true); });
window.__app = { go, ENTRIES, get section() { return section; },  mode, get props() { return props; },  bakeNow, sync,  get state() { return state; }, get queue() { return queue; }, thumbs, engine, select, load, STARTERS, R, zip, frameAll };
