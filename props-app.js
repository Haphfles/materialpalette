// props-app.js: the prop maker. Pick a piece, set its size, dress each part with materials from the palette.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { MATERIALS as ALL, GROUPS, byId, normalise } from './engine.js';
import { createStudio, LIGHTS } from './studio.js';
import { PROPS as EVERY, PROP_GROUPS, propById, normaliseProp, shapeProp, buildProp } from './props.js';
import { $, el, say, slug, save, zip, png, makeSlider, chips, engineFiles, icon, ib, icons, lookDots, inkFor } from './ui.js';

const PROPS = EVERY.filter(p => p.tab === 'shop'), MATS = ALL.filter(m => !m.hidden), still = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches, RES = coarse ? 512 : 1024, clamp = THREE.MathUtils.clamp;
const canvas = $('pstage'), studio = createStudio(canvas), { R, engine, scene, cam, ctl } = studio; ctl.minDistance = .25; ctl.maxDistance = 30;
let host = { items: () => [], look: () => ({}), thumb: () => null }, on = false, S = null, group = null, dirty = 2, slot = null, redo = [], undo = [], last = '', need = {}, dragging = false, due = 0;
const mats = new Map(), LOOK = { bg: '#d8cbac', light: 'overcast', exp: 1, contact: 1, tint: .7, angle: 0 };

/* ---------- State ---------- */
const label = r => r.name || (r.look ? (byId[r.id].label || '*').replace('*', r.look) : byId[r.id].name);
function fresh(o) { const p = normaliseProp(o); if (!p) return null; const k = o.view || {}; return { ...p, name: String(o.name || propById[p.id].name).slice(0, 60), view: { bg: k.light === 'winter' && k.bg === '#3c4632' ? '#eef2f3' : /^#[0-9a-f]{6}$/i.test(k.bg) ? k.bg : LOOK.bg, light: LIGHTS[k.light] ? k.light : LOOK.light, ...Object.fromEntries([['exp', .4, 2], ['contact', 0, 1], ['tint', 0, 1], ['angle', -180, 180]].map(([n, a, b]) => [n, Number.isFinite(k[n]) ? clamp(k[n], a, b) : LOOK[n]])) } }; }
function commit() { const s = JSON.stringify(S); if (s === last) return; undo.push(last); if (undo.length > 80) undo.shift(); redo = []; last = s; keep(); buttons(); }
function travel(a, b) { if (!a.length) return; b.push(last); last = a.pop(); S = JSON.parse(last); slot = null; need.all = true; const t = propById[S.id].tab; if (t !== tab) { host.mode?.(t); } keep(); panel(); buttons(); }
const keep = () => { try { localStorage.setItem('soi.prop.' + propById[S.id].tab, last); } catch {} }, buttons = () => { $('pundo').disabled = !undo.length; $('predo').disabled = !redo.length; };
const mine = () => { try { return JSON.parse(localStorage.getItem('soi.props')) || []; } catch { return []; } }, setMine = L => { try { localStorage.setItem('soi.props', JSON.stringify(L.slice(0, 100))); return true; } catch { return false; } };
function load(o, fit = true) { const n = fresh({ view: S?.view, ...o }); if (!n) return say('That prop is not in this version.'); S = n; slot = null; need.all = true; need.fit = fit; closePops(); panel(); buttons(); commit(); }

/* ---------- Model ---------- */
function material(s, woven, rec, res) { // one material per part of the prop, rebaked in place when its recipe changes
  const k = s + (woven ? '~' : ''), key = JSON.stringify([rec, res]); let e = mats.get(k); if (e && e.kind !== rec.id + woven) { e.m.dispose(); mats.delete(k); e = null; }
  if (e && (e.key === key || woven)) { if (e.key !== key) { weaveMat(e.m, rec); e.key = key; } return e.m; }
  if (woven) return null; const m = e ? engine.update(e.m, rec, res) : studio.dress(engine.create(rec, res), 0, true); mats.set(k, { m, key, kind: rec.id + woven }); return m;
}
let yarn; const weaveMat = (m, rec) => yarn(engine, rec, m); import('./weave.js').then(w => yarn = w.yarnMaterial);
function rebuild(fast) {
  const t = shapeProp(S), used = new Set(), old = group; group = buildProp(S, engine, { shape: t, size: fast ? 512 : RES, dress: m => studio.dress(m, 0, true), cache: (s, w, rec) => { used.add(s + (w ? '~' : '')); return material(s, w, rec, fast ? 512 : RES); } });
  for (const k in group.userData.mats) if (!mats.has(k)) mats.set(k, { m: group.userData.mats[k], key: JSON.stringify([S.slots[k.replace('~', '')], RES]), kind: S.slots[k.replace('~', '')].id + k.includes('~') });
  for (const [k, e] of mats) if (!group.userData.mats[k]) { e.m.dispose(); mats.delete(k); }
  if (old) { scene.remove(old); old.traverse(o => o.geometry?.dispose()); } scene.add(group); dirty = 3;
}
function redress(s, fast) { const r = S.slots[s], had = mats.get(s), strands = ['cane', 'basket'], sp = byId[r.id].cut || byId[r.id].sheer; if (!had || strands.includes(r.id) || mats.has(s + '~') || had.kind !== r.id + 'false' || sp) return void (need.all = true); material(s, false, r, fast ? 512 : RES); engine.repeat(had.m, 1 / had.m.userData.tile, 1 / had.m.userData.tile); if (propById[S.id].double?.includes(s)) had.m.side = THREE.DoubleSide; dirty = 2; }
const contacts = g => studio.contacts(put => g.userData.occ.forEach(o => put(o.x, o.z, o.c, o.s, o.hx, o.hz, o.y0, o.y1, o.r, o.w, o.id, 0)));

/* ---------- View ---------- */
let free = { t: 0, w: 1, h: 1 }, fly = null;
function layout() { const W = innerWidth, H = innerHeight, phone = W <= 600, open = !phone || document.getElementById('prp').classList.contains('psel'); R.setSize(W, H, false); document.body.style.setProperty('--dock', $('pdock').offsetHeight + 24 + 'px'); const t = $('ptools').getBoundingClientRect().bottom + 4, r = !phone && open && W < 1000 ? W - $('ppanel').getBoundingClientRect().left : 0, b = phone && open ? H * .44 : $('pdock').offsetHeight + 18; free = { t, w: Math.max(80, W - r), h: Math.max(80, H - t - b) }; cam.aspect = free.w / free.h; cam.setViewOffset(free.w, free.h, 0, -free.t, W, H); cam.updateProjectionMatrix(); dirty = 2; }
const aimAt = (box, aspect, fov, az, el_) => { const c = box.getCenter(new THREE.Vector3()), d = new THREE.Vector3(Math.sin(az) * Math.cos(el_), Math.sin(el_), Math.cos(az) * Math.cos(el_)), rt = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = d.clone().cross(rt), ty = Math.tan(fov * Math.PI / 360) * .9, tx = ty * aspect, v = new THREE.Vector3(); let D = 0; for (let k = 0; k < 8; k++) { v.set(k & 1 ? box.max.x : box.min.x, k & 2 ? box.max.y : box.min.y, k & 4 ? box.max.z : box.min.z).sub(c); const z = -v.dot(d); D = Math.max(D, Math.abs(v.dot(rt)) / tx - z, Math.abs(v.dot(up)) / ty - z); } return { p: c.clone().addScaledVector(d, D), t: c }; };
function frame(jump, turn) { if (!group) return; const b = new THREE.Box3().setFromObject(group), o = cam.position.clone().sub(ctl.target), az = turn || o.lengthSq() < .001 ? -.55 : Math.atan2(o.x, o.z), e = turn || o.lengthSq() < .001 ? .26 : Math.asin(clamp(o.y / o.length(), -.99, .99)), to = aimAt(b, free.w / free.h, cam.fov, az, e); if (jump || still) { cam.position.copy(to.p); ctl.target.copy(to.t); ctl.update(); } else fly = { a: cam.position.clone(), b: ctl.target.clone(), ...to, k: 0 }; dirty = 2; }
const ray = new THREE.Raycaster(); let down = null; canvas.addEventListener('pointerdown', e => { closePops(); fly = null; down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = group && ray.intersectObject(group, true)[0], s = h?.object.userData.slot; if (s && S.slots[s]) { slot = s; sheet(true); panel(); $('ppanel').querySelector('[aria-expanded=true]')?.scrollIntoView({ block: 'nearest' }); } });
ctl.addEventListener('change', () => dirty = Math.max(dirty, 1));
const sheet = v => { $('prp').classList.toggle('psel', v); layout(); if (innerWidth <= 600) frame(); };

/* ---------- Panel ---------- */
const slider = makeSlider(commit, 'p-'), press = (b, v) => { b.setAttribute('aria-pressed', v); return b; };
function draw(rec, c, w, h) { const src = rec.params ? null : host.thumb(rec.id); if (src) { c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); } else jobs.push({ c, run: () => studio.thumb(rec, c, w, h) }); return c; }
let jobs = [], filter = 'mine';
let tabP = 'colour';
function panel() {
  const P = $('ppanel'), y = P.scrollTop, d = propById[S.id]; jobs = jobs.filter(j => j.prop); $('ptitle').value = S.name; for (const q of PROPS) press(q.el, q.id === S.id);
  const tabs = icons([['colour', 'colour', 'Materials'], ['size', 'size', 'Style and size']], tabP, k => { tabP = k; panel(); });
  const shapeCtl = () => d.params.map(p => p.type === 'select' ? chips(p.label, p.options.map((t, i) => [i, t]), S.params[p.key], v => { S.params[p.key] = v; S.style = undefined; need.all = true; panel(); commit(); }) : slider(p.label, S.params, p.key, p.min, p.max, p.step, v => p.type === 'cm' ? v + ' cm' : String(v), fast => { S.style = undefined; need.all = true; need.fast = fast; }));
  P.replaceChildren(el('div', { className: 'top' }, tabs, el('span', { style: 'flex:1' }), ...(tabP === 'colour' && host.items().length ? [ib('dress', 'Dress with my palette', dressAll)] : []), ib('keep', 'Save to my props', store), ...(innerWidth <= 600 ? [ib('close', 'Close', () => sheet(false))] : [])),
    ...(tabP === 'size' ? [el('section', {}, chips('Style', Object.keys(d.styles).map(k => [k, k]), S.style, k => { const n = normaliseProp({ id: S.id, style: k }); S.style = k; S.params = n.params; S.slots = n.slots; slot = null; need.all = need.fit = true; panel(); commit(); }), ...shapeCtl())]
      : [el('div', { className: 'mats' }, ...d.slots.map(([k, name]) => { const rec = S.slots[k], b = el('button', { onclick: () => { slot = slot === k ? null : k; panel(); } }, draw(rec, el('canvas'), 96, 70)); b.dataset.tip = name + ', ' + label(rec); b.setAttribute('aria-label', b.dataset.tip); b.setAttribute('aria-expanded', slot === k); return b; })), ...(slot ? [picker(slot)] : [])]));
  P.scrollTop = y;
}
function assign(k, rec) { S.slots[k] = { ...normalise(rec), ...(rec.name ? { name: rec.name } : {}) }; S.style = undefined; redress(k); panel(); commit(); }
function picker(k) {
  const rec = S.slots[k], d = byId[rec.id], pal = host.items(), touch = fast => { rec.look = undefined; delete rec.name; S.style = undefined; redress(k, fast); };
  const cell = (r, t, w, sel, f) => { const b = press(el('button', { onclick: f }, draw(r, el('canvas'), 96, 70)), sel); b.dataset.tip = t; b.setAttribute('aria-label', t); return b; }, list = MATS.filter(m => filter === 'All' || m.group === filter);
  const own = d.params.map(p => p.type === 'color' ? null : p.type === 'select' ? chips(p.label, p.options.map((t, i) => [i, t]), rec.params[p.key], v => { rec.params[p.key] = v; touch(); panel(); commit(); }) : slider(p.label, rec.params, p.key, p.min, p.max, p.step, null, touch)).filter(Boolean);
  const cols = d.params.filter(p => p.type === 'color').map(p => { const c = el('input', { type: 'color', id: 'p-' + p.key, value: rec.params[p.key] }); c.oninput = () => { rec.params[p.key] = c.value; touch(true); }; c.onchange = () => { touch(); commit(); }; c.dataset.tip = p.label; c.setAttribute('aria-label', p.label); return el('label', {}, c); });
  return el('div', { className: 'pickr' }, el('div', { className: 'lab', textContent: (propById[S.id].slots.find(q => q[0] === k) || [0, ''])[1] }), icons([...(pal.length ? [['mine', 'palette', 'From my board']] : []), ['All', 'all', 'All'], ...GROUPS.map(g => [g, g, g])], filter, g => { filter = g; panel(); }), ...(pal.length && filter === 'mine' ? [el('div', { className: 'mats' }, ...pal.map(i => cell(i, i.name, 0, false, () => assign(k, i))))] : []),
    ...(filter === 'mine' ? [] : [el('div', { className: 'mats' }, ...list.map(m => cell({ id: m.id }, m.name, 0, m.id === rec.id, () => assign(k, { id: m.id, look: Object.keys(m.looks)[0] }))))]),
    lookDots(d, rec.look, l => assign(k, { id: rec.id, look: l })), el('div', { className: 'cols' }, ...cols),
    slider('Pattern scale', rec, 'scale', .25, 3, .01, v => v.toFixed(2) + '×', touch), slider('Shine', rec, 'shine', -1, 1, .01, v => (v > 0 ? '+' : '') + Math.round(v * 100), touch),
    (() => { const D = el('details', { open: panel.more || false }, el('summary', { textContent: 'More' }), el('div', {}, ...own, slider('Relief', rec, 'relief', 0, 2.5, .01, v => Math.round(v * 100) + '%', touch), slider('Fine bump', rec, 'bump', 0, 1, .01, null, touch), slider('Roughness variation', rec, 'wear', 0, 1, .01, null, touch), el('button', { className: 'wide', textContent: 'Turn pattern 90°', onclick: () => { rec.turn = rec.turn ? 0 : 1; touch(); commit(); } }))); D.ontoggle = () => panel.more = D.open; return D; })());
}
function dressAll() { // matches palette materials to parts by family, in palette order
  const fam = g => ({ Wood: 'wood', Stone: 'hard', Mineral: 'hard', Ceramic: 'hard', Textile: 'soft', Metal: 'metal', Other: 'other' })[g], kind = id => id === 'leather' ? 'soft' : fam(byId[id].group), items = host.items(), n = {}; let hits = 0; const d = propById[S.id], base = normaliseProp({ id: S.id });
  for (const [k] of d.slots) { const f = kind(base.slots[k].id), L = items.filter(i => kind(i.id) === f); if (!L.length) continue; const j = n[f] = (n[f] ?? -1) + 1; const i = L[j % L.length]; S.slots[k] = { ...normalise(i), name: i.name }; hits++; }
  if (!hits) return say('Nothing in your palette suits these parts. Pick materials one by one.'); S.style = undefined; need.all = true; panel(); commit(); say(`Dressed ${hits} of ${d.slots.length} parts from your palette.`);
}
function store() { const L = mine().filter(p => p.name !== S.name); L.unshift(JSON.parse(JSON.stringify(S))); say(setMine(L) ? 'Saved to My props in this browser.' : 'This browser blocked saving. Export a prop file instead.'); }

/* ---------- Library ---------- */
let pg = 'All', tab = 'shop'; const shotCam = new THREE.PerspectiveCamera(26, 96 / 70, .05, 60);
for (const d of PROPS) { const c = el('canvas'); d.el = el('button', { onclick: () => { load({ id: d.id }); sheet(true); } }, c); d.el.dataset.tip = d.name; d.el.setAttribute('aria-label', d.name); $('plib').append(d.el); jobs.push({ prop: d, c, run: () => propThumb(d, c) }); }
function propThumb(d, c) { const g = buildProp({ id: d.id }, engine, { size: 256, dress: m => studio.dress(m, 0, true) }), b = new THREE.Box3().setFromObject(g), v = aimAt(b, 96 / 70, 26, -.55, .3); if (group) group.visible = false; scene.add(g); contacts(g); shotCam.position.copy(v.p); shotCam.lookAt(v.t); studio.corner(c, 96, 70, () => R.render(scene, shotCam)); scene.remove(g); g.userData.dispose(); if (group) group.visible = true; dirty = Math.max(dirty, 1); }
const show = () => { for (const d of PROPS) d.el.hidden = d.tab !== tab || (pg !== 'All' && d.group !== pg); for (const b of $('pgroups').children) press(b, b.dataset.tip === pg); $('plib').scrollLeft = 0; };
const tabs = () => { $('pgroups').replaceChildren(...['All', ...PROP_GROUPS[tab]].map(g => ib(g === 'All' ? 'all' : g, g, () => { pg = g; show(); }))); pg = 'All'; show(); };
$('plib').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('plib').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

/* ---------- Menus ---------- */
const pops = { bMine: 'popMine', bPS: 'popPS', bPE: 'popPE' }; function closePops() { let n = 0; for (const p of Object.values(pops)) if (!$(p).hidden) { $(p).hidden = true; n++; } return n; }
for (const [b, p] of Object.entries(pops)) $(b).onclick = () => { const was = !$(p).hidden; closePops(); if (was) return; if (p === 'popMine') mineMenu(); if (p === 'popPS') sceneMenu(); $(p).hidden = false; const r = $(b).getBoundingClientRect(); $(p).style.top = r.bottom + 8 + 'px'; $(p).style.left = clamp(r.right - $(p).offsetWidth, 8, innerWidth - $(p).offsetWidth - 8) + 'px'; };
function mineMenu() { const L = mine(); $('popMine').replaceChildren(el('button', { onclick: () => { store(); closePops(); } }, icon('keep'), 'Save this prop'), ...(L.length ? [el('h3', { textContent: 'Saved' })] : []), ...L.map(p => el('div', { className: 'line' }, el('button', { textContent: p.name, onclick: () => { load(p); if (propById[p.id].tab !== tab) host.mode?.(propById[p.id].tab); } }), ib('bin', 'Delete ' + p.name, () => { setMine(mine().filter(q => q.name !== p.name)); mineMenu(); })))); }
const LIT = { day: 'image', studio: 'surface', overcast: 'whole', spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter', evening: 'colour' };
function sceneMenu() { const v = S.view, up = () => { studio.apply({ ...v, front: 'high' }); inkFor(v.bg); dirty = 2; }, c = el('input', { type: 'color', id: 'pbg', value: v.bg }); c.oninput = () => { v.bg = c.value; up(); }; c.onchange = commit; c.dataset.tip = 'Backdrop colour'; c.setAttribute('aria-label', 'Backdrop colour');
  const D = el('details', { open: !!sceneMenu.more }, el('summary', { textContent: 'More' }), el('div', {}, slider('Contact shadows', v, 'contact', 0, 1, .01, null, up), slider('Shadow colour', v, 'tint', 0, 1, .01, null, up))); D.ontoggle = () => sceneMenu.more = D.open;
  $('popPS').replaceChildren(icons(Object.entries(LIGHTS).map(([k, l]) => [k, LIT[k], l.label]), v.light, k => { v.light = k; up(); commit(); sceneMenu(); }), slider('Brightness', v, 'exp', .4, 2, .01, n => Math.round(n * 100), up), slider('Direction', v, 'angle', -180, 180, 1, n => n + '°', up), c, D, el('div', { className: 'ibs' }, ib('palette', 'Match my board', () => { const l = host.look(); for (const k of ['bg', 'light', 'exp', 'contact', 'tint', 'angle']) if (l[k] != null) v[k] = l[k]; up(); commit(); sceneMenu(); }), ib('fit', 'Reset view', () => { closePops(); frame(false, true); }))); }
$('ptitle').oninput = () => S.name = $('ptitle').value; $('ptitle').onchange = () => { S.name ||= propById[S.id].name; $('ptitle').value = S.name; commit(); }; $('pundo').onclick = () => travel(undo, redo); $('predo').onclick = () => travel(redo, undo);
addEventListener('keydown', e => { if (!on) return; const typing = e.target.tagName === 'INPUT' && !/range|color/.test(e.target.type); if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? travel(redo, undo) : travel(undo, redo); } if (e.key === 'Escape' && !closePops() && slot) { slot = null; panel(); } });

/* ---------- Export ---------- */
export const propFile = p => ({ format: 'prop', version: 1, name: p.name, id: p.id, style: p.style, params: p.params, slots: p.slots, view: p.view });
export async function glb(p = S, size = 1024) { // plain glTF: UVs already scaled, textures as PNG
  const g = buildProp(p, engine, { size: 64 }), out = new THREE.Group(), done = new Map(), P = new THREE.Vector3(); out.name = p.name;
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
  g.updateMatrixWorld(); g.traverse(o => { if (o.isPointLight) { const l = new THREE.PointLight(o.color, o.intensity * 50, 5, 2); l.position.copy(o.position); l.name = 'Bulb light'; out.add(l); return; } if (!o.isMesh) return;
    const geo = o.geometry.clone(), m = o.material; geo.deleteAttribute('part'); let n = m; if (m.userData.recipe) { const r = m.userData.recipe, yarn = r.id === '_yarn', k = yarn ? 1 : 1 / m.userData.tile, uv = geo.attributes.uv, src = p.slots[o.userData.slot]; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i) * k, v = uv.getY(i) * k; r.turn ? uv.setXY(i, v, -u) : uv.setXY(i, u, v); }
      n = done.get(m); if (!n) { const M = engine.readMaps(r, yarn ? 256 : size), orm = tex(M.orm), map = tex(M.basecolor, true), nor = tex(M.normal); n = new THREE.MeshPhysicalMaterial({ map, normalMap: nor, aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: m.side, vertexColors: m.vertexColors, alphaTest: m.alphaTest, transparent: m.transparent }); for (const q of ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'transmission', 'thickness', 'ior', 'attenuationDistance', 'emissiveIntensity']) n[q] = m[q]; if (n.clearcoat) n.clearcoatRoughness *= .4; for (const q of ['sheenColor', 'attenuationColor', 'emissive']) n[q].copy(m[q]); if (m.emissiveMap && m.emissive.r) n.emissiveMap = map; n.name = o.name + ' ' + label(src); done.set(m, n); } }
    const w = new THREE.Mesh(geo, n); w.name = o.name; out.add(w); });
  const buf = await new GLTFExporter().parseAsync(out, { binary: true }); out.traverse(o => o.geometry?.dispose()); for (const n of done.values()) for (const t of ['map', 'normalMap', 'aoMap']) n[t]?.dispose(); g.userData.dispose(); dirty = 2; return new Uint8Array(buf);
}
$('eGlb').onclick = () => { closePops(); say('Making the 3D model', true); setTimeout(async () => { try { save(slug(S.name) + '-model.zip', zip([[slug(S.name) + '.glb', await glb()], ['prop.json', JSON.stringify(propFile(S), null, 2)]])); } catch (e) { console.error(e); say('The model could not be made. Try a simpler shape or fewer parts.'); } }, 50); };
function shot(cut) { const W = 2400, H = Math.min(3200, Math.round(W * free.h / free.w)), pr = R.getPixelRatio(), bg = scene.background; R.setPixelRatio(1); R.setSize(W, H, false); cam.clearViewOffset(); cam.aspect = W / H; cam.updateProjectionMatrix(); if (cut) { scene.background = null; studio.floor.visible = false; R.setClearColor(0, 0); } contacts(group); R.render(scene, cam); const c = el('canvas', { width: W, height: H }); c.getContext('2d').drawImage(canvas, 0, 0); scene.background = bg; studio.floor.visible = true; R.setPixelRatio(pr); layout(); c.toBlob(b => save(slug(S.name) + (cut ? '-cutout' : '') + '.png', b), 'image/png'); }
$('eCut').onclick = () => { closePops(); shot(true); }; $('eImg').onclick = () => { closePops(); shot(false); };
$('eFile').onclick = () => { closePops(); save(slug(S.name) + '.json', JSON.stringify(propFile(S), null, 2)); };
$('eAll').onclick = async () => { closePops(); const L = mine(); try { save('props-and-engine.zip', zip([...await engineFiles(['engine', 'materials', 'weave', 'studio', 'geometry', 'kit', 'shop', 'props']), ['props.json', JSON.stringify((L.length ? L : [S]).map(propFile), null, 2)], ['README.md', README]])); } catch { say('The engine files could not be read. Reload and try again.'); } };
$('eOpen').onclick = () => { closePops(); $('pfile').click(); }; $('pfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { let p = JSON.parse(await f.text()); if (Array.isArray(p)) { setMine([...p.map(fresh).filter(Boolean), ...mine()]); p = p[0]; } if (!propById[p.id]) throw 0; load(p); if (propById[p.id].tab !== tab) host.mode?.(propById[p.id].tab); say('Opened ' + S.name); } catch { say('That file is not a prop saved from this app.'); } };
const README = `# Props and material engine

Every prop is a small recipe: a shape with sizes, plus a material for each part. Nothing here needs image files. Needs three.js r160 or later, with three/addons available.

    import { createStudio } from './studio.js';
    import { buildProp } from './props.js';

    const studio = createStudio(canvas);
    studio.apply({ light: 'day', bg: '#c8c2b8', exp: 1, contact: 1, tint: .7, angle: 0, front: 'high' });

    const recipes = await (await fetch('./props.json')).json();
    const sofa = buildProp(recipes[0], studio.engine, { size: 1024, dress: m => studio.dress(m, 0, true) });
    sofa.position.set(0, 0, -1);          // real metres, standing on y = 0
    studio.scene.add(sofa);

- Each prop is one mesh per material, so a full set stays light.
- sofa.userData.occ lists the boxes that studio.contacts() uses for contact shadows.
- sofa.userData.dispose() frees its geometry and textures.
- To add a prop, copy an entry in shop.js or props.js. Its controls appear in the app by themselves.
`;

/* ---------- Loop ---------- */
let prev = 0;
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(.05, (now - prev) / 1000); prev = now; if (!on || !S || !yarn) return;
  if (need.all) { const f = need.fast; need.all = need.fast = false; rebuild(f); if (need.fit) { need.fit = false; frame(!group.userData.seen && still, true); } } else if (jobs.length && !fly) { const n = jobs.findIndex(j => !j.prop), m = n >= 0 ? n : Math.max(0, jobs.findIndex(j => j.prop.tab === tab)); jobs.splice(m, 1)[0].run(); dirty = Math.max(dirty, 1); }
  if (fly) { fly.k = Math.min(1, fly.k + dt / .6); const e = 1 - Math.pow(1 - fly.k, 3); cam.position.lerpVectors(fly.a, fly.p, e); ctl.target.lerpVectors(fly.b, fly.t, e); dirty = Math.max(dirty, 1); if (fly.k === 1) fly = null; }
  if (studio.move(now)) dirty = Math.max(dirty, 1);
  ctl.update(); if (dirty <= 0 || !group) return; dirty--; contacts(group); R.render(scene, cam);
}
canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { for (const e of mats.values()) e.m.dispose(); mats.clear(); studio.reset(); studio.apply({ ...S.view, front: 'high' }); need.all = true; });
new ResizeObserver(() => { if (on) { layout(); frame(true); } }).observe(document.documentElement);
requestAnimationFrame(tick);
export function active(v, h, which) {
  on = v; if (h) host = h; if (!v) return; if (which && which !== tab || !S) { tab = which || tab; tabs(); }
  if (!S || propById[S.id].tab !== tab) { let o; try { o = JSON.parse(localStorage.getItem('soi.prop.' + tab)); } catch {} const d = { id: tab === 'shop' ? 'rail' : 'armchair', view: S?.view || { ...LOOK, ...host.look() } }, first = !S; S = fresh(o || d) || fresh(d); slot = null; need.all = need.fit = true; if (first) last = JSON.stringify(S); else commit(); }
  studio.apply({ ...S.view, front: 'high' }); inkFor(S.view.bg); panel(); buttons(); $('prp').classList.toggle('psel', innerWidth > 600); layout(); dirty = 3;
}
export const debug = { get state() { return S; }, get need() { return need; }, get jobs() { return jobs; }, load, glb, sheet, studio, get group() { return group; } };
