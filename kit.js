// kit.js: the builder and shape helpers that every prop is made with. Sizes are metres, y is up, the floor is y = 0.
import * as THREE from 'three';
import { byId } from './engine.js';
import { smooth, lathe, roundBox } from './geometry.js';

export const PI = Math.PI, rnd = (a, b = 1) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
export const cm = (key, label, min, max, def, step = 1) => ({ key, label, type: 'cm', min, max, def, step }), num = (key, label, min, max, def, step = 1) => ({ key, label, type: 'range', min, max, def, step }), pick = (key, label, options, def = 0) => ({ key, label, type: 'select', options, def });
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- Builder ---------- */
export class Builder {
  constructor(slots) { this.recipes = slots; this.out = {}; this.occ = []; this.soft = []; this.n = 0; this.lights = []; }
  // grain: the material's direction follows the longest side. uv: 'keep' for shapes that bring their own.
  part(slot, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o = {}) {
    const id = ++this.n; if (g.index) g = g.toNonIndexed(); if (!o.keep) metric(g, id, o.turn); g.computeBoundingBox(); const bb = g.boundingBox.clone(), m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)); g.applyMatrix4(m);
    g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1)); (this.out[slot] ||= []).push(g);
    if (o.occ !== false) { const im = new THREE.Matrix4().compose(V(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz, 'YXZ')), V(1, 1, 1)), w = bb.applyMatrix4(im), c = w.getCenter(V()), s = w.getSize(V()), cs = Math.cos(ry), sn = Math.sin(ry); this.occ.push({ x: x + c.x * cs + c.z * sn, z: z - c.x * sn + c.z * cs, c: cs, s: sn, hx: s.x / 2, hz: s.z / 2, y0: w.min.y, y1: w.max.y, r: o.round ? Math.min(s.x, s.z) / 2 : .01, w: o.w ?? 1, id, vol: s.x * s.y * s.z + s.x * s.z * .02 }); }
    return this;
  }
  box(slot, w, h, d, x, y, z, r = .004, rx, ry, rz, o) { const m = Math.min(w, h, d); return this.part(slot, roundBox(w, h, d, Math.min(r, m * .48), r > .02 ? 8 : r <= .002 ? 1 : r < .004 ? 2 : 4), x, y + (o?.mid ? 0 : h / 2), z, rx, ry, rz, o); }
  turn(slot, pts, x = 0, y = 0, z = 0, rx, ry, rz, o) { this.part(slot, lathe(pts, o?.seg || 64, o?.along ?? true), x, y, z, rx, ry, rz, { keep: true, round: true, ...o });
    const c = this.occ[this.occ.length - 1], R = Math.max(...pts.map(p => p[0])), up = pts.find(p => p[0] > R * .72); if (c?.id === this.n && !rx && !rz && up && up[1] > .012) { const foot = Math.max(...pts.filter(p => p[1] < up[1] * .3).map(p => p[0])); if (foot < R * .8) { const e = { ...c, hx: foot, hz: foot, r: foot, vol: c.vol * .5 }; c.y0 += up[1] * .8; this.occ.push(e); } } return this; }
  drum(slot, r, h, x, y, z, bev = .004, o) { bev = Math.min(bev, h * .49, r * .49); return this.turn(slot, [[0, 0], ...round(r - bev, bev, bev, -PI / 2, 0, 6), ...round(r - bev, h - bev, bev, 0, PI / 2, 6), [0, h]], x, y, z, 0, 0, 0, { seg: 96, along: false, ...o }); }
  tube(slot, pts, r, o = {}) { // bent rod or tube through points
    const c = o.straight ? Object.assign(new THREE.CurvePath(), {}) : new THREE.CatmullRomCurve3(pts, !!o.closed, 'catmullrom', o.tension ?? .5); if (o.straight) for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    const L = c.getLength(), g = new THREE.TubeGeometry(c, o.seg || Math.max(8, Math.min(220, Math.round(L / .012))), r, o.radial || 14, !!o.closed), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * 2 * PI * r); this.part(slot, g, 0, 0, 0, 0, 0, 0, { keep: true, w: .5, ...o });
    if (!o.closed) for (const p of [pts[0], pts[pts.length - 1]]) this.part(slot, new THREE.SphereGeometry(r, 14, 10), p.x, p.y, p.z, 0, 0, 0, { occ: false }); return this; }
  // Upholstery: a rounded box that swells in the middle, with optional piping along the seams.
  cushion(slot, w, h, d, x, y, z, o = {}) {
    const g = pad(w, h, d, { r: o.r ?? (o.knife ? .03 : Math.min(.06, h * .42)), crown: o.crown ?? h * .16, puff: o.puff ?? .3, wrinkle: o.wrinkle ?? .5, seed: this.n + 1, knife: o.knife }); this.part(slot, g, x, y + h / 2, z, o.rx, o.ry, o.rz, { w: .9, turn: 'cloth' }); const q = this.occ[this.occ.length - 1]; if (o.knife) { q.hx *= .88; q.hz *= o.rx > .8 ? .62 : .85; q.r = Math.min(q.hx, q.hz) * .6; q.w = .8; }
    if (o.pipe) { const q = V(x, y + h / 2, z), e = new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'), rr = Math.min(o.r ?? .05, w / 2, d / 2) + .012; for (const s of o.knife ? [0] : [1, -1]) { const P = []; for (const [cx, cz, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const t = (a + i / 5) * PI / 2; P.push(V(cx * (w / 2 - rr) + Math.cos(t) * (rr + .001), s * (h / 2 - (o.r ?? Math.min(.06, h * .42)) * .32), cz * (d / 2 - rr) + Math.sin(t) * (rr + .001))); } if (o.knife) { const E = []; for (let i = 0; i < P.length; i++) { const a = P[i], n = P[(i + 1) % P.length], m = a.distanceTo(n) > .05 ? 8 : 1; for (let j = 0; j < m; j++) E.push(a.clone().lerp(n, j / m)); } P.length = 0; P.push(...E); } for (const v of P) { if (o.knife) { const u = v.x / (w / 2), t = v.z / (d / 2), k = 1 - .05 * Math.cos(u * PI / 2) * Math.pow(Math.abs(t), 4) - .05 * Math.cos(t * PI / 2) * Math.pow(Math.abs(u), 4); v.x *= k; v.z *= k; } v.applyEuler(e).add(q); } this.tube(o.pipe, P, .0045, { closed: true, occ: false, radial: 8, tension: .3, seg: 160 }); } }
    return this; }
  plate(slot, shape, t, x, y, z, bev = .004, rx, ry, rz, o) { const g = smooth(new THREE.ExtrudeGeometry(shape, { depth: Math.max(.001, t - bev * 2), bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 5, curveSegments: 48 })); g.translate(0, 0, bev - t / 2); return this.part(slot, g, x, y, z, rx, ry, rz, o); }
  // Real strands where the material has them (cane, basket weave), otherwise a thin textured panel.
  panel(slot, w, d, x, y, z, rx = 0, ry = 0, rz = 0, t = .012) { const rec = this.recipes[slot]; if (rec && ['cane', 'basket'].includes(rec.id) && (this.area = (this.area || 0) + w * d) < .8) { this.soft.push({ slot, w, d, m: new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)), id: ++this.n }); return this; } if (rec && byId[rec.id].cut) return this.part(slot, new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), x, y, z, rx, ry, rz, { w: .3 }); return this.part(slot, roundBox(w, t, d, .004, 4), x, y, z, rx, ry, rz, { turn: 'cloth' }); }
  // Straight or splayed legs at four corners.
  legs(slot, style, w, d, h, o = {}) { const sp = o.splay ?? (style === 0 ? .1 : 0), t = o.t || .038; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * w / 2, z = sz * d / 2, rx = sz * -sp, rz = sx * sp, L = h / Math.cos(sp) / Math.cos(sp);
      if (style === 0) this.turn(slot, [[0, 0], [t * .3, 0], [t * .36, .004], [t * .62, L * .75], [t * .6, L - .002], [0, L]], x + sx * Math.tan(sp) * h, 0, z + sz * Math.tan(sp) * h, rx, 0, rz);
      else if (style === 1) this.box(slot, t, h, t, x, 0, z, .004); else if (style === 2) this.tube(slot, [V(x, h, z), V(x, .012, z)], t * .3, { straight: true, seg: 6 });
      else if (style === 3) { const k = sx * .055; this.tube(slot, [V(x - k * 1.1, h, z), V(x + sx * .02 - k * .15, .03, z + sz * .012), V(x + sx * .02, .007, z + sz * .012), V(x + sx * .02 + k * .15, .03, z + sz * .012), V(x + k * .5, h, z)], .006, { tension: .25, radial: 10, seg: 60 }); }
      else this.drum(slot, t * .9, h, x, 0, z, .004); } return this; }
  // One shadow block for a group of small items, which is lighter than one each.
  block(x, z, w, d, y0, y1, ry = 0) { this.occ.push({ x, z, c: Math.cos(ry), s: Math.sin(ry), hx: w / 2, hz: d / 2, y0, y1, r: .01, w: .9, id: ++this.n, vol: w * d * (y1 - y0) }); return this; }
  glow(w) { this.lights.push(w); return this; }
}
export const round = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
function metric(g, seed, turn) { // box-mapped UVs in metres, u along the longest side
  g.computeBoundingBox(); const s = g.boundingBox.getSize(V()), D = [s.x, s.y, s.z]; let L = D.indexOf(Math.max(...D)); if (turn != null) L = turn; const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V(), ou = rnd(seed) * 1.7, ov = rnd(seed, 2) * 1.7;
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c); const n = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)], k = n.indexOf(Math.max(...n)), ax = [0, 1, 2].filter(v => v !== k), U = turn === 'cloth' ? (k === 0 ? 2 : 0) : ax.includes(L) ? L : ax[0], W = ax.find(v => v !== U); for (let j = i; j < i + 3; j++) { const q = [p.getX(j), p.getY(j), p.getZ(j)]; uv[j * 2] = q[U] + ou; uv[j * 2 + 1] = q[W] + ov; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
function pad(w, h, d, { r, crown, puff, wrinkle, seed, knife }) {
  const N = [Math.max(10, Math.min(44, Math.round(w / .022))), 10, Math.max(10, Math.min(44, Math.round(d / .022)))], g = new THREE.BoxGeometry(2, 2, 2, ...N), p = g.attributes.position, n = p.count, sg = (x, y) => Math.sin(x * 9.1 + seed) * Math.sin(y * 7.7 + seed * 2.1) + .6 * Math.sin(x * 17.3 + y * 13.1 + seed * 3.3) + .35 * Math.sin(x * 31 - y * 27 + seed), v = V(), q = V(); r = Math.min(r, w * .49, h * .49, d * .49);
  const warp = (t, half) => { const k = 1 - r / half, a = Math.abs(t); return Math.sign(t) * (a < .8 ? a / .8 * k : k + (a - .8) / .2 * (1 - k)); }; // more segments where the edge turns
  for (let i = 0; i < n; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), x = warp(X, w / 2) * w / 2, y = Y * h / 2, z = warp(Z, d / 2) * d / 2; q.set(clampA(x, w / 2 - r), clampA(y, h / 2 - r), clampA(z, d / 2 - r)); v.set(x, y, z).sub(q); if (v.lengthSq() > 1e-12) v.setLength(r); v.add(q);
    const u = v.x / (w / 2), t = v.z / (d / 2), k = Math.pow(Math.max(0, (1 - u * u) * (1 - t * t)), .55), ny = v.y / (h / 2);
    if (knife) { const e = Math.pow(Math.max(0, (1 - Math.pow(Math.abs(u), 2.6)) * (1 - Math.pow(Math.abs(t), 2.6))), .5); v.y = ny * h / 2 * (.05 + .95 * e); const pull = 1 - .055 * (1 - Math.min(1, Math.abs(Math.abs(u) - Math.abs(t)) * 2.2)) * 0 - .05 * Math.cos(u * PI / 2) * Math.pow(Math.abs(t), 4) - .05 * Math.cos(t * PI / 2) * Math.pow(Math.abs(u), 4); v.x *= pull; v.z *= pull; }
    else { v.y += ny * crown * k; const side = Math.max(0, 1 - ny * ny) * puff * .012; if (Math.abs(u) > .5) v.x += Math.sign(u) * side * Math.cos(t * PI / 2); if (Math.abs(t) > .5) v.z += Math.sign(t) * side * Math.cos(u * PI / 2); }
    v.y += ny * wrinkle * .0022 * sg(v.x * 1.4, v.z * 1.4) * Math.min(1, k * 2 + .2); p.setXYZ(i, v.x, v.y, v.z); }
  return smooth(g, 60);
}
const clampA = (v, a) => Math.max(-a, Math.min(a, v));
export const poly = pts => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; };
export const pill = (w, h, r) => { r = Math.min(r, w / 2, h / 2); const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s; };
export const archShape = (w, h, t, low = 0) => { const a = w / 2, r = a - t, sp = h - a, s = new THREE.Shape(); s.moveTo(-a, low); s.lineTo(-a, sp); s.absarc(0, sp, a, PI, 0, true); s.lineTo(a, low); s.lineTo(r, low); s.lineTo(r, sp); s.absarc(0, sp, r, 0, PI, false); s.lineTo(-r, low); s.closePath(); return s; };
export const slab = (b, slot, shape, w, d, t, y, edge = .006) => shape === 1 ? b.drum(slot, w / 2, t, 0, y, 0, edge) : b.plate(slot, pill(w, d, shape === 2 ? Math.min(w, d) / 2 : .035), t, 0, y + t / 2, 0, edge, -PI / 2, 0, 0);

export const LEGS = ['Tapered', 'Square', 'Metal rod', 'Hairpin', 'Round block'], wood = { id: 'solid', look: 'Oak' }, walnut = { id: 'solid', look: 'Walnut' }, steel = { id: 'brushed', look: 'Blackened steel' }, brass = { id: 'brushed', look: 'Brass' };
export const POTS = { 0: [[0, 0], [.5, 0], [.56, .02], [.74, .2], [.95, .45], [1, .6], [.88, .76], [.55, .88], [.42, .93], [.46, 1]], 1: [[0, 0], [.62, 0], [.66, .015], [.66, .97], [.68, 1]], 2: [[0, 0], [.4, 0], [.45, .02], [.9, .3], [1, .5], [.9, .7], [.4, .9], [.3, .94], [.32, 1]], 3: [[0, 0], [.42, 0], [.46, .02], [.42, .1], [.6, .35], [.72, .55], [.62, .78], [.5, .9], [.78, 1]], 4: [[0, 0], [.55, 0], [.62, .02], [1, .22], [.95, .36], [.5, .52], [.24, .66], [.2, .9], [.26, 1]] };
export function pot(slot, b, kind, r, h, x, y, z, wall = .006) { const sp = new THREE.SplineCurve(POTS[kind].slice(1).map(q => new THREE.Vector2(q[0] * r, q[1] * h))), out = kind === 1 ? POTS[1].slice(1).map(q => [q[0] * r, q[1] * h]) : sp.getPoints(56).map(q => [q.x, q.y]), top = out[out.length - 1]; const inn = out.slice(4).reverse().map(q => [Math.max(.002, q[0] - wall), Math.max(wall, q[1])]); b.turn(slot, [[0, 0], ...out, [top[0] - wall * .3, top[1] + wall * .35], [top[0] - wall * .75, top[1] + wall * .3], ...inn, [0, wall]], x, y, z, 0, 0, 0, { along: false, seg: 88 }); }
