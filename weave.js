// weave.js: real woven geometry. Every strand is its own tube, passing over and under the ones it crosses.
//
//   import { canWeave, buildWeave, yarnMaterial } from './weave.js';
//   const cloth = new THREE.Mesh(buildWeave(recipe, { width: 1, depth: 1, tiles: 1.5 }), yarnMaterial(engine, recipe));
//
// width and depth are the size of the piece, in the same units as your scene. tiles is how many pattern repeats span one unit
// (for metres, 1 / tileMetres). inside(x, z) trims to a shape. drape(x, y, z, out) bends the cloth. max caps strands per side.
import * as THREE from 'three';
import { byId, normalise } from './engine.js';

const TAU = Math.PI * 2, S = Math.sin, rnd = (a, b = 0) => { let t = (Math.imul(a + 91, 374761393) ^ Math.imul(b + 17, 668265263)) >>> 0; t = Math.imul(t ^ t >>> 13, 1274126177) >>> 0; return ((t ^ t >>> 16) >>> 0) / 4294967296; };
const noise = (x, k) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (rnd(i, k) * (1 - u) + rnd(i + 1, k) * u) * 2 - 1; };
const coarseMax = (m, f) => Math.max(10, Math.round(m * f));
export const canWeave = id => ['linen', 'tweed', 'denim', 'check', 'cane', 'boucle', 'basket', 'knit', 'rug', 'fleece', 'aran', 'moss', 'turf'].includes(id);

class Sweep { // collects strands into one mesh
  constructor(radial) { this.r = radial; this.pos = []; this.runs = []; this.count = 0; this.tri = 0; }
  // pts: [x, y, z, ...]; w and t are half width and half thickness; shade(i) darkens where a strand dips under
  add(pts, w, t, col, len, shade, width, fleck) { const n = pts.length / 3; if (n < 3) return; this.runs.push({ pts, n, w, t, col, len, shade, width, fleck }); this.count += n * (this.r + 1); this.tri += (n - 1) * this.r * 2; }
  build(drape) {
    const R = this.r, P = new Float32Array(this.count * 3), N = new Int8Array(this.count * 4), C = new Uint16Array(this.count * 4), U = new Float32Array(this.count * 2), I = new Uint32Array(this.tri * 3), out = [0, 0, 0]; let v = 0, q = 0;
    const co = [], si = []; for (let k = 0; k <= R; k++) { co.push(Math.cos(k / R * TAU)); si.push(Math.sin(k / R * TAU)); }
    for (const s of this.runs) { const { pts, n } = s; let run = rnd(v, 3) * 9;
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, j = i * 3; let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        let sx = -tz, sz = tx; const h = Math.hypot(sx, sz) || 1; sx /= h; sz /= h; const ux = -sz * ty, uy = sz * tx - sx * tz, uz = sx * ty, W = s.width ? s.w * s.width(i) : s.w, T = s.width ? s.t * s.width(i) : s.t, f = s.shade ? s.shade(i) : 1; if (i) run += Math.hypot(pts[j] - pts[j - 3], pts[j + 1] - pts[j - 2], pts[j + 2] - pts[j - 1]);
        const flip = uy < 0 ? -1 : 1, K = s.fleck?.(i) || s.col;
        for (let k = 0; k <= R; k++, v++) { const c = co[k], e = si[k] * flip; out[0] = pts[j] + sx * c * W + ux * e * T; out[1] = pts[j + 1] + uy * e * T; out[2] = pts[j + 2] + sz * c * W + uz * e * T; if (drape) drape(out[0], out[1], out[2], out);
          P[v * 3] = out[0]; P[v * 3 + 1] = out[1]; P[v * 3 + 2] = out[2]; let nx = sx * c / W + ux * e / T, ny = uy * e / T, nz = sz * c / W + uz * e / T; const m = 127 / Math.hypot(nx, ny, nz); N[v * 4] = nx * m; N[v * 4 + 1] = ny * m; N[v * 4 + 2] = nz * m;
          const g = f * (.72 + .28 * (e * .5 + .5)) * 65535; C[v * 4] = Math.min(65535, K.r * g); C[v * 4 + 1] = Math.min(65535, K.g * g); C[v * 4 + 2] = Math.min(65535, K.b * g); C[v * 4 + 3] = 65535; U[v * 2] = run / s.len; U[v * 2 + 1] = k / R;
          if (i < n - 1 && k < R) { const o = v + R + 1; if (flip < 0) { I[q++] = v; I[q++] = v + 1; I[q++] = o; I[q++] = v + 1; I[q++] = o + 1; I[q++] = o; } else { I[q++] = v; I[q++] = o; I[q++] = v + 1; I[q++] = v + 1; I[q++] = o; I[q++] = o + 1; } } } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
}
const tint = (a, b, t, k) => new THREE.Color(a).lerp(new THREE.Color(b), t).multiplyScalar(k);

export function buildWeave(recipe, { width = 1, depth = 1, tiles = 1, max = 90, inside = null, drape = null, lite = false } = {}) {
  const rec = normalise(recipe), p = rec.params, id = rec.id, k = tiles / rec.scale, sd = rec.seed * 31, relief = .55 + .45 * rec.relief;
  const X = width / 2, Z = depth / 2, ok = inside || ((x, z) => Math.abs(x) <= X && Math.abs(z) <= Z);
  // Walks a line, keeps the parts inside the outline and hands each to emit(points, parameters).
  const walk = (at, a, b, step, emit) => { let pts = [], ts = []; const flush = () => { if (ts.length > 2) emit(pts, ts); pts = []; ts = []; }; for (let t = a; t <= b + 1e-9; t += step) { const q = at(t); if (ok(q[0], q[2])) { pts.push(...q); ts.push(t); } else flush(); } flush(); };

  if (id === 'cane') {
    const n = Math.max(3, p.count * k), c = 1 / n, w = c * (.05 + .032 * p.strand) * 1.05, t = w * .34, lift = t * 1.15 * relief, y0 = lift * 2 + t, sw = new Sweep(lite ? 4 : 6), win = u => Math.exp(-Math.pow(u / .19, 4)), fr = u => u - Math.round(u);
    const lay = (at, hgt, key, L) => walk(s => { const [x, z] = at(s); return [x, y0 + hgt(x * n, z * n) * lift, z]; }, -L, L, c / (lite ? 7 : 14), (pts, ts) => { const col = tint(p.c1, p.c2, .1 + .4 * rnd(key, sd), 1 - .35 * p.age * rnd(key, sd + 1)); sw.add(pts, w, t, col, c * 1.2, i => { const h = (pts[i * 3 + 1] - y0) / lift; return .74 + .4 * Math.min(1, Math.max(0, h * .5 + .6)); }); });
    const M = Math.ceil(Math.max(X, Z) * n) + 1, D = X + Z;
    for (let i = -M; i <= M; i++) { for (const a of [-1, 1]) { const o = (i + a * .11) * c; lay(s => [o, s], (x, z) => { const u = fr(z); return a * S(Math.PI * u / .22) * win(u) * .8; }, i * 4 + a, Z); lay(s => [s, o], (x, z) => { const u = fr(x); return -a * S(Math.PI * u / .22) * win(u) * .8; }, i * 4 + a + 900, X); } }
    for (let i = -2 * M; i <= 2 * M; i++) { const o = (i + .5) * c; lay(s => [s, o - s], x => Math.cos(TAU * x) * 1.75, i + 3000, D); lay(s => [s, s - o], x => -Math.cos(TAU * x) * 1.75, i + 5000, D); }
    return sw.build(drape);
  }

  if (id === 'boucle') {
    const sw = new Sweep(6), n = Math.min(max * .4, p.loops * k * 1.5), c = 1 / n, r = c * (.2 + .2 * p.yarn), rows = Math.ceil(depth * n * 2), amp = r * 1.6 * relief;
    for (let j = 0; j <= rows; j++) { const z0 = -Z + j / rows * depth, ph = rnd(j, sd) * 9, dir = j % 2 ? 1 : -1; const mix = Math.min(1, rnd(j, sd + 2) * p.mel + .06);
      walk(t => { const a = t * n * TAU * .8 + ph + noise(t * n * .7, j + sd) * 2.2 * (.4 + p.loose), R = c * (.42 + .3 * noise(t * n * .9 + 40, j + sd) * (.3 + p.loose)); return [t + R * Math.cos(a) * dir, r * 1.4 + rnd(j, sd + 6) * r * 1.6 + amp * (1.1 + S(a * .5 + ph) * .7 + .7 * noise(t * n * 1.3, j + sd + 70)), z0 + R * S(a) + noise(t * n * .5, j + sd + 8) * c * .4]; }, -X, X, c / 14,
        (pts) => { const col = tint(p.c1, p.c2, mix, 1); sw.add(pts, r, r * .92, col, r * 9, i => .55 + .6 * Math.min(1, Math.max(0, (pts[i * 3 + 1] - r) / (amp * 2.6 + r))), i => 1 + .3 * noise(i * .21, j + sd)); }); }
    // woven ground beneath the loops
    const back = tint(p.c1, p.c2, .6, .7), bn = Math.ceil(n * 1.6); for (let i = 0; i <= bn; i++) { const o = -.5 + i / bn; walk(t => [o * width, r * .6, t], -Z, Z, depth / 24, pts => sw.add(pts, width / bn * .56, r * .5, back, r * 9)); }
    return sw.build(drape);
  }

  if (id === 'knit') { // one continuous yarn per row, looped through the row below
    const n = Math.max(4, Math.min(coarseMax(max, .5), Math.round(p.gauge * k))), W = 1 / n, H = W / 1.3, sw = new Sweep(8), r = W * (.13 + .07 * p.yarn), d = r * 1.05 * relief, rows = Math.round(depth / H), x0 = -X;
    for (let j = 0; j < rows; j++) { const z0 = Z - (j + .5) * H, two = p.stripe > 0 && Math.floor(j / p.stripe) % 2 === 1, back = c => p.pattern === 0 ? 0 : p.pattern === 1 ? (((c % 4) + 4) % 4 > 1 ? 1 : 0) : ((c + j) % 2 + 2) % 2;
      walk(t => { const u = (t - x0) / W, c = Math.floor(u), a = (u - c) * TAU, s = back(c) ? -1 : 1, e = Math.min(1, Math.min(u - c, c + 1 - u) * 6), nb = back(u - c < .5 ? c - 1 : c + 1) ? -1 : 1, q = s * (1 + e) / 2 + nb * (1 - e) / 2; const wob = noise(u * .6, j + sd) * W * .05;
        return [x0 + W * (u + .2 * S(2 * a)) + wob, r * 1.3 + d * 1.9 + q * d * (-Math.cos(2 * a)) + (q - 1) * d * .5, z0 + H * .92 * Math.cos(a)]; }, -X + W * .02, X - W * .02, W / 22,
        pts => { const col = tint(two ? p.c2 : p.c1, p.c2, two ? 0 : p.mel * .3 * rnd(j, sd), 1); sw.add(pts, r, r, col, r * 9, i => .5 + .62 * Math.min(1, Math.max(0, (pts[i * 3 + 1] - r) / (d * 3.4)))); }); }
    return sw.build(drape);
  }

  if (id === 'fleece') { // locks of wool: each one a few fibres curling up and over together
    const n = Math.max(10, Math.min(coarseMax(max, .56), Math.round(p.locks * k * 1.75))), c = 1 / n, sw = new Sweep(4), nx = Math.round(width * n), nz = Math.round(depth * n), hgt = c * (.9 + 2 * p.length_), damp = p.damp, F = damp > .5 ? 2 : 3, M = 15, col = new THREE.Color(), sheen = 1.42 - .5 * damp;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, x = -X + (i + .5 + (rnd(q, sd) - .5) * .8) * width / nx, z = -Z + (j + .5 + (rnd(q, sd + 1) - .5) * .8) * depth / nz; if (!ok(x, z)) continue;
      const a = noise(x * 5 + 9, sd) * 3 + noise(z * 5, sd + 4) * 3 + (rnd(q, sd + 2) - .5) * 1.6, len = c * (1.5 + 2.4 * p.length_) * (.8 + .5 * rnd(q, sd + 3)), turns = (1.2 + 2.6 * p.curl) * (rnd(q, sd + 8) > .5 ? 1 : -1), R = c * (.1 + .3 * p.curl) * (1 - .35 * damp), t = rnd(q, sd + 5);
      for (let f = 0; f < F; f++) { const ph = f / F * TAU + t * 6, off = c * .17 * (1 - .4 * damp), P = []; for (let m = 0; m <= M; m++) { const u = m / M, th = u * turns * TAU + ph * .35, d = len * u, rr = R * (.35 + .65 * Math.min(1, u * 2.2)), s = Math.cos(th) * rr + Math.cos(ph) * off * (1 - .5 * u), up = hgt * Math.sin(Math.min(1, u * 1.35) * Math.PI * .5) * (1 - .42 * u * u) + Math.sin(th) * rr * .75 + Math.sin(ph) * off * .5; P.push(x + Math.cos(a) * d - Math.sin(a) * s, Math.max(c * .08, up), z + Math.sin(a) * d + Math.cos(a) * s); }
        col.set(p.c2).lerp(new THREE.Color(p.c1), .68 + .32 * rnd(q * 3 + f, sd + 6)).multiplyScalar(sheen); sw.add(P, c * .17, c * .14, col.clone(), c * 1.4, m => .66 + .5 * Math.min(1, m / M * 2.2), m => m === M ? .25 : 1 - .3 * m / M); } }
    const under = new THREE.Color(p.c2).lerp(new THREE.Color(p.c1), .35).multiplyScalar(.8), rowsU = Math.round(depth * n * .9); for (let j = 0; j <= rowsU; j++) { const z = -Z + j / rowsU * depth; walk(t => [t, c * .35, z], -X, X, width / 40, pts => sw.add(pts, depth / rowsU * .62, c * .34, under, c * 4)); } // dense underwool, so no gaps show
    return sw.build(drape);
  }

  if (id === 'moss') { // cushions of tiny upright shoots
    const n = Math.max(20, Math.min(coarseMax(max, .82), 74)), c = 1 / n, sw = new Sweep(4), nx = Math.round(width * n), nz = Math.round(depth * n), K = p.mounds * k, A = new THREE.Color(p.c1), B = new THREE.Color(p.c2), D = new THREE.Color(p.c3);
    const mound = (x, z) => { const u = x * K + .3 * noise(z * K * 2, sd), v = z * K + .3 * noise(x * K * 2, sd + 1), iu = Math.floor(u), iv = Math.floor(v); let d = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = (iu + a) * 131 + (iv + b) * 17; d = Math.min(d, Math.hypot(iu + a + rnd(q, sd + 2) - u, iv + b + rnd(q, sd + 3) - v)); } return Math.sqrt(Math.max(0, 1 - d * d * 1.35)); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, x = -X + (i + .5 + (rnd(q, sd) - .5) * .9) * width / nx, z = -Z + (j + .5 + (rnd(q, sd + 1) - .5) * .9) * depth / nz; if (!ok(x, z)) continue; const m = mound(x, z), h = .012 + m * .058, m2 = mound(x + .012, z), m3 = mound(x, z + .012), sx = (m - m2) * .9, sz = (m - m3) * .9;
      for (let f = 0; f < 2; f++) { const a = rnd(q * 2 + f, sd + 4) * TAU, l = c * (.5 + .7 * p.fluff), cx = Math.cos(a) * l + sx * c * 3, cz = Math.sin(a) * l + sz * c * 3, tip = h + c * (.7 + .9 * p.fluff) * (.6 + .6 * rnd(q * 2 + f, sd + 5)), t = m * .55 + rnd(q * 2 + f, sd + 6) * .5, col = t < .5 ? D.clone().lerp(B, t * 2) : B.clone().lerp(A, Math.min(1, (t - .5) * 2 * (.5 + p.mixs)));
        sw.add([x, Math.max(0, h - c * 1.4), z, x + cx * .35, h, z + cz * .35, x + cx * .8, h + (tip - h) * .65, z + cz * .8, x + cx, tip, z + cz], c * .3, c * .3, col.multiplyScalar(1.25), c * 2, i => [.3, .7, 1, 1.15][i], i => [1.5, 1.25, .95, .3][i]); } }
    return sw.build(drape);
  }

  if (id === 'turf') { // synthetic grass: ribbons stitched in tufts along straight rows, curly thatch between them, a dark backing below
    const mm = 1 / (k * 510), row = (13 - 4 * p.dense) * mm, nx = Math.max(6, Math.round(width / row)), nz = Math.max(6, Math.round(depth / (row * .92))), tufts = nx * nz, B = Math.max(4, Math.min(Math.round(9 + 6 * p.dense), Math.floor((max > 70 ? 15000 : max > 58 ? 9000 : 6000) / tufts))), fat = Math.sqrt(Math.round(9 + 6 * p.dense) / B), L = (13 + 27 * p.pile) * mm, w = (.95 + .25 * (1 - p.dense)) * fat * mm, sw = new Sweep(4), M = lite ? 4 : 6;
    const A = new THREE.Color(p.c1), D = new THREE.Color(p.c2), T = new THREE.Color(p.c3), white = new THREE.Color(.78, .79, .74), nap = Math.PI / 2 - .5, sq = Math.round;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, tx = -X + (i + .5 + (rnd(q, sd) - .5) * .5) * width / nx, tz = -Z + (j + .5 + (rnd(q, sd + 1) - .5) * .35) * depth / nz; if (!ok(tx, tz)) continue;
      const line = p.mark === 1 && Math.abs(tx) < .08 / k, strip = p.lay === 2 && ((Math.floor(tx * k * 2 + 100)) % 2) === 1, dir = p.lay === 1 ? nap + (rnd(q, sd + 15) - .5) * 3.4 + noise(tx * 7 + 5, sd) * noise(tz * 7 + 3, sd + 9) * 2.4 : nap + (strip ? Math.PI : 0) + noise(tx * 5 + tz * 3, sd + 3) * .35;
      for (let b = 0; b < B; b++) { const g = q * 16 + b, sp = rnd(g, sd + 4) * TAU, out = (.12 + .3 * rnd(g, sd + 5)) * (p.lay === 1 ? 1.2 : 1), to = .12 + .22 * p.bend, len = L * (.78 + .3 * rnd(g, sd + 6)), curl = (.12 + .75 * p.bend) * (.6 + .8 * rnd(g, sd + 7));
        const vx = Math.cos(sp) * out + Math.cos(dir) * to, vz = Math.sin(sp) * out + Math.sin(dir) * to, cx = Math.cos(dir) * curl + Math.cos(sp) * .16, cz = Math.sin(dir) * curl + Math.sin(sp) * .16, rx = tx + Math.cos(sp) * 1.6 * mm, rz = tz + Math.sin(sp) * 1.6 * mm, P = [];
        for (let m = 0; m <= M; m++) { const u = m / M, dx = vx * u + cx * u * u, dz = vz * u + cz * u * u, s = Math.min(.96, Math.hypot(dx, dz)); P.push(rx + dx * len, 1.2 * mm + len * u * Math.sqrt(1 - s * s * .8) * (1 - .18 * p.bend * u), rz + dz * len); }
        const col = line ? white.clone().multiplyScalar(.85 + .2 * rnd(g, sd + 8)) : D.clone().lerp(A, Math.min(1, rnd(g, sd + 8) * 1.1)).multiplyScalar(1.15);
        sw.add(P, w * (.85 + .3 * rnd(g, sd + 9)), w * .3, col, 14 * mm, m => .24 + .88 * Math.pow(m / M, .8), m => m === M ? .22 : 1 - .3 * Math.pow(m / M, 3)); }
      const curls = sq(p.thatch * 5 * (lite ? .6 : 1) + rnd(q, sd + 10) * .6 - .2); for (let b = 0; b < curls; b++) { const g = q * 8 + b, a = rnd(g, sd + 11) * TAU, ph = rnd(g, sd + 12) * 6, P = []; for (let m = 0; m <= 9; m++) { const u = m / 9, th = u * TAU * 1.6 + ph, r = 2.6 * mm; P.push(tx + (Math.cos(a) * (u - .4) * 12 * mm) + Math.cos(th) * r, L * (.2 + .22 * p.thatch) + (1.5 + 2.2 * Math.sin(u * Math.PI) + Math.sin(th) * 1.4) * mm + L * .22 * rnd(g, sd + 13), tz + Math.sin(a) * (u - .4) * 12 * mm + Math.sin(th) * r); }
        sw.add(P, .55 * fat * mm, .4 * mm, T.clone().multiplyScalar(1 + .5 * rnd(g, sd + 14)), 6 * mm, m => .95); } }
    const back = T.clone().multiplyScalar(.09), nb = Math.min(60, nx); for (let i = 0; i <= nb; i++) { const x = -X + i / nb * width; walk(t => [x, .9 * mm, t], -Z, Z, depth / 12, pts => sw.add(pts, width / nb * .7, .8 * mm, back, 9 * mm)); }
    const g = sw.build(drape), N = g.attributes.normal.array; // thin plastic lets light through, so blades catch light from above on both sides
    for (let v = 0; v < N.length; v += 4) { const a = N[v] * .5, b2 = N[v + 1] * .5 + 78, c2 = N[v + 2] * .5, l = 127 / Math.hypot(a, b2, c2); N[v] = a * l; N[v + 1] = b2 * l; N[v + 2] = c2 * l; } return g;
  }

  if (id === 'aran') { // stitch by stitch: cables cross over each other, with moss stitch and purl between
    const pan = Math.max(1, Math.min(max > 60 ? 3 : 2, Math.round(p.panels * k * width))), N = pan * 16, W = width / N, H = W * 16 / 24 * 1.02, rows = Math.round(depth / H), sw = new Sweep(7), r = W * (.14 + .07 * p.yarn), d = r * 1.05 * relief, up = W * (.35 + .75 * p.raise);
    const spot = (c, row) => { const q = c % 16, b0 = c - q; if (q < 2 || q > 7) return [c + .5, 0, 1]; const e = q - 2, b = e < 3 ? 0 : Math.PI, th = Math.PI * row / 12 + b; return [b0 + 4.98 + 1.55 * Math.cos(th) + (e % 3 - 1) * .93, up * (1 + .75 * S(th)) * (1 - .16 * Math.abs(e % 3 - 1)), 1]; };
    for (let j = 0; j < rows; j++) for (let c = 0; c < N; c++) { const q = c % 16, cable = q > 1 && q < 8, purl = cable ? 0 : q > 9 ? (q + j) % 2 : 1, z0 = Z - (j + .5) * H, mid = spot(c, j + .5); if (!ok(-X + mid[0] * W, z0)) continue; const P = [], M = 20, g = purl ? -1 : 1, kk = j * N + c;
      for (let m = 0; m <= M; m++) { const a = m / M * TAU, zz = .92 * Math.cos(a), sp = spot(c, j + .5 - zz * .5), e = Math.min(1, Math.min(m, M - m) / 3); P.push(-X + (sp[0] + (m / M - .5) + .2 * S(2 * a)) * W, r * 1.3 + d * 1.9 + sp[1] + g * d * -Math.cos(2 * a) * e + (g < 0 ? -d : 0), z0 + H * zz); }
      sw.add(P, r, r, tint(p.c1, p.c2, p.mel * rnd(kk, sd) * .8, 1.22), r * 9, m => { const h = (P[m * 3 + 1] - r) / (d * 3.4 + up); return .5 + .62 * Math.min(1, Math.max(0, h * 1.15)); }); }
    const under = tint(p.c1, p.c2, .6, .5), nu = N + 1; for (let c = 0; c <= nu; c++) { const x = -X + c / nu * width; walk(t => [x, r * .5, t], -Z, Z, depth / 40, pts => sw.add(pts, width / nu * .62, r * .45, under, r * 9)); }
    return sw.build(drape);
  }

  if (id === 'rug') { // cut pile: short leaning tufts on a backing, coloured by the pattern
    const n = Math.max(12, Math.min(coarseMax(max, .95), Math.round(p.tufts * k * .55))), c = 1 / n, sw = new Sweep(5), hgt = c * (1.1 + 2.6 * p.pile), nx = Math.round(width * n), nz = Math.round(depth * n), C1 = new THREE.Color(p.c1), C2 = new THREE.Color(p.c2), C3 = new THREE.Color(p.c3), fr = v => v - Math.floor(v);
    const at = (x, z) => { const u = x * k * p.reps, v = -z * k * p.reps, a = fr(u) - .5, b = fr(v) - .5; switch (p.pattern) { case 1: return Math.abs(b) < .25 ? C2 : C1; case 2: return ((Math.floor(u) + Math.floor(v)) % 2 + 2) % 2 ? C2 : C1; case 3: { const y = fr(v) - .35, q = y > 0 ? Math.hypot(a, y) : Math.abs(a), g = q * 7; return q < .45 && Math.floor(g) % 2 === 0 ? (g > 2 ? C3 : C2) : C1; } case 4: { const z = Math.abs(a) + Math.abs(b); return Math.min(Math.abs(z - .5), Math.abs(z - .24)) < .026 ? C2 : C1; } } return C1; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i, x = -X + (i + .5 + (rnd(q, sd) - .5) * .5) * width / nx, z = -Z + (j + .5 + (rnd(q, sd + 1) - .5) * .5) * depth / nz; if (!ok(x, z)) continue; const a = rnd(q, sd + 2) * TAU, l = c * (.25 + .6 * rnd(q, sd + 3)), h = hgt * (.85 + .3 * rnd(q, sd + 4)), col = at(x, z).clone().multiplyScalar(1 + (rnd(q, sd + 5) - .5) * .6 * p.mel), cx = Math.cos(a) * l, cz = Math.sin(a) * l;
      sw.add([x, 0, z, x + cx * .25, h * .5, z + cz * .25, x + cx * .7, h * .88, z + cz * .7, x + cx * 1.05, h, z + cz * 1.05], c * .52, c * .52, col, c * 3, i => [.35, .6, .95, 1.12][i], i => [1, 1.05, .92, .3][i]); }
    return sw.build(drape);
  }

  // Linen, denim, checks, wool and basket weave share one loom: over(i, s) is the height, -1 to 1, of warp strand i at position s along it.
  const twill = id === 'tweed', basket = id === 'basket', denim = id === 'denim', check = id === 'check'; let N = (basket ? p.strands : twill ? p.scale_ : p.threads) * k; N = Math.max(4, Math.min(max, N)); const c = 1 / N;
  const open = basket ? p.open * .5 : twill || denim || check ? .04 : p.open, fl = basket ? p.flatness : twill ? .25 : .32, w = c * .5 * (1 - open * .42) * (basket ? .97 : 1.0), t = w * (1 - fl * .78), lift = t * (basket ? 1.02 : .95) * Math.min(1.25, relief), y0 = lift + t, fray = basket ? 0 : c * 2.6;
  const band = Math.max(4, Math.round(N * (1 / k) / (p.cols || 4) / 4) * 4), mode = basket ? p.pattern : denim ? 3 : twill || (check && p.pattern === 1) ? 2 : 0, seg = Math.max(4, Math.round(mode ? 4 : 5)), slub = basket ? .25 * p.rough_ : twill ? .15 : p.slub, mel = basket ? p.vary : twill ? .35 : p.mel;
  const dirOf = i => twill ? (Math.floor(i / band) & 1 ? -1 : 1) : 1, H = (i, s, warp) => mode === 3 ? Math.max(-1, Math.min(1, 1.6 * Math.cos(TAU / 4 * (s - .5 + i)) + .9)) : mode === 0 ? S(Math.PI * (s + i)) : mode === 1 ? S(Math.PI / 2 * s + Math.PI * Math.floor(i / 2)) : S(TAU / 4 * (warp ? s + dirOf(i) * (i + .5) - .5 : i + .5 + dirOf(Math.floor(s)) * s - .5));
  const sw = new Sweep(basket ? (lite ? 7 : 10) : N > 60 ? 6 : 8), nx = Math.round(width * N), nz = Math.round(depth * N), c1 = basket || check ? p.c1 : p.warp, c2 = basket ? p.c2 : check ? p.c1 : p.weft;
  const line = (i, warp, count) => { const q = ((i + .5) / count * (warp ? width : depth) * k * p.reps) % 1; switch (p.pattern) { case 0: return q < .5 ? p.c2 : p.c1; case 1: return q < .3 ? p.c2 : (q > .38 && q < .42) || (q > .88 && q < .92) ? p.c3 : q > .6 && q < .7 ? p.c2 : p.c1; case 2: return q < .05 ? p.c2 : p.c1; case 3: return warp && (q < .2 || (q > .28 && q < .33) || (q > .87 && q < .92)) ? p.c2 : p.c1; } return warp && q < .5 ? p.c2 : p.c1; };
  for (const warp of [true, false]) { const L = warp ? nx : nz, A = warp ? Z : X, off = warp ? X : Z;
    for (let i = 0; i < L; i++) { const o = (i + .5) * (off * 2 / L) - off, a = -A - fray * rnd(i, sd + 5 + warp) * .9 - fray * .1, b = A + fray * rnd(i, sd + 7 + warp), kk = i + (warp ? 0 : 7000) + sd, sgn = warp ? 1 : -1;
      const at = s => { const cell = (s + A) / (A * 2) * (warp ? nz : nx), wob = slub * c * .16 * (noise(cell * .22, kk) + .6 * noise(cell * .07, kk + 50)), out = Math.abs(s) > A - c, y = y0 + sgn * H(i, cell, warp) * lift; return warp ? [o + wob + (out ? noise(s * N * .4, kk + 9) * c * .3 : 0), y, s] : [s, y, o + wob + (out ? noise(s * N * .4, kk + 9) * c * .3 : 0)]; };
      const keep = ok; let pts = [], n = 0; const flush = () => { if (n > 2) { const q = pts, fc = twill && p.flecks > 0 && new THREE.Color(p.fleck), col = tint(check ? line(i, warp, L) : warp ? c1 : c2, warp ? c2 : c1, basket ? rnd(kk, 3) * mel * .6 : 0, 1 + (rnd(kk, 4) - .5) * .7 * mel); sw.add(q, w, t, col, c * (basket ? 3.2 : 2.6), j => .62 + .58 * Math.min(1, Math.max(0, (q[j * 3 + 1] - y0) / lift * .5 + .55)), j => 1 + slub * .34 * noise(j * .09, kk + 20), fc ? j => rnd(Math.floor(j / 7), kk + 77) < p.flecks * .16 ? fc : null : null); } pts = []; n = 0; };
      for (let s = a; s <= b + 1e-9; s += c / seg) { const q = at(s); if (inside ? keep(q[0], q[2]) : true) { pts.push(q[0], q[1], q[2]); n++; } else flush(); } flush(); } }
  return sw.build(drape);
}

// Strand surface: twisted fibre for yarn, straight fibre for cane and strap. Colour comes from the geometry.
export function yarnMaterial(engine, recipe, into) {
  const r = normalise(recipe), p = r.params, id = r.id, twist = id === 'cane' || id === 'turf' ? 0 : id === 'basket' ? p.twist : 1, y = { id: '_yarn', params: { twist, fibre: id === 'cane' ? .5 : .8, dull: id === 'cane' ? .42 : id === 'turf' ? .4 : id === 'basket' ? .62 - .3 * p.shine_ : id === 'fleece' ? .92 - .5 * p.damp : .92 }, bump: r.bump, wear: r.wear, shine: r.shine, relief: .4 + 1.2 * r.bump, seed: r.seed };
  const m = into ? engine.update(into, y, 256) : engine.create(y, 256); m.vertexColors = true; engine.repeat(m, 1, 1); m.aoMapIntensity = .6;
  const sheen = id === 'boucle' ? .5 : id === 'tweed' ? .4 : id === 'linen' ? .25 : ['knit', 'rug', 'aran'].includes(id) ? .5 : id === 'fleece' ? .7 : id === 'moss' ? .35 : id === 'check' ? .3 : id === 'denim' ? .15 : 0; m.sheen = sheen; m.sheenRoughness = .55; if (sheen) m.sheenColor.set(p.weft || p.c1 || p.base).lerp(new THREE.Color(1, 1, 1), .2); return m;
}
