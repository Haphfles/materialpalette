// geometry.js: small shape helpers. Rounded edges use enough segments to catch a clean highlight.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const roundBox = (w, h, d, r = .018, seg = 7) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * .49, h * .49, d * .49));

// Smooth shading across bevels while flat faces stay flat: normals are averaged by area within the crease angle.
export function smooth(g, crease = 42) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count / 3, F = [], map = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cos = Math.cos(crease * Math.PI / 180);
  const id = i => (Math.round(p.getX(i) * 2e4) + 1e5) * 4e10 + (Math.round(p.getY(i) * 2e4) + 1e5) * 2e5 + Math.round(p.getZ(i) * 2e4) + 1e5, keys = [];
  for (let f = 0; f < n; f++) { a.fromBufferAttribute(p, f * 3); b.fromBufferAttribute(p, f * 3 + 1).sub(a); c.fromBufferAttribute(p, f * 3 + 2).sub(a); const v = b.clone().cross(c), l = v.length(); F.push({ v, u: l > 1e-14 ? v.clone().divideScalar(l) : null }); for (let k = 0; k < 3; k++) { const q = id(f * 3 + k); keys.push(q); if (!map.has(q)) map.set(q, []); map.get(q).push(f); } }
  const N = new Float32Array(p.count * 3), s = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const f = F[i / 3 | 0]; if (!f.u) continue; s.set(0, 0, 0); for (const j of map.get(keys[i])) { const o = F[j]; if (o.u && o.u.dot(f.u) > cos) s.add(o.v); } s.normalize(); N[i * 3] = s.x; N[i * 3 + 1] = s.y; N[i * 3 + 2] = s.z; }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}

const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// A drum or disc with rounded rims, UVs in the same units as the shape.
export function turned(r, h, bev = .02, seg = 96) { bev = Math.min(bev, h * .49, r * .49); const q = Math.PI / 2; return lathe([[0, 0], ...arc(r - bev, bev, bev, -q, 0, 9), ...arc(r - bev, h - bev, bev, 0, q, 9), [0, h]], seg); }
// Any turned profile [[radius, height], ...]. along: run the grain up the profile rather than around it.
export function lathe(pts, seg = 96, along = false) {
  const g = smooth(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1])), seg), 35), p = g.attributes.position, uv = new Float32Array(p.count * 2), n = g.attributes.normal, R = Math.max(...pts.map(p => p[0])), len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const src = g.attributes.uv, L = len[len.length - 1], at = v => { const t = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(t)); return len[i] + (len[i + 1] - len[i]) * (t - i); };
  for (let i = 0; i < p.count; i += 3) { const cap = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) > 2.75; for (let j = i; j < i + 3; j++) { const a = src.getX(j) * Math.PI * 2 * R, l = at(src.getY(j)); const [u, v] = cap ? [p.getX(j), -p.getZ(j)] : along ? [l, a] : [a, l]; uv[j * 2] = u; uv[j * 2 + 1] = v; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
