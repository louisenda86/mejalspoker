// Shapes made in code, ready for the plate.
import { THREE, plate } from './burin.js'
// A bent sheet: fn(u, v) => [x, y, z, hatch, solid?]. wrap joins the u ends without a seam.
export function sheet(nu, nv, fn, { wrap = false, part = 0, ao = 1 } = {}) {
  const P = [], H = [], S = [], I = [], cols = wrap ? nu : nu + 1; for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { const q = fn(i / nu, j / nv); P.push(q[0], q[1], q[2]); H.push(q[3] ?? q[1]); S.push(q[4] ?? -1) }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cols + i, b = j * cols + (i + 1) % cols; I.push(a, b, a + cols, b, b + cols, a + cols) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); plate(g, undefined, { ao, part }); g.setAttribute('hatch', new THREE.Float32BufferAttribute(H, 1)); g.setAttribute('solid', new THREE.Float32BufferAttribute(S, 1)); return g
}
// Turned on a lathe: points [radius, y] from bottom to top.
export function lathe(pts, n = 32, { hatch, solid, part, ao } = {}) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-5), p[1])), n); return plate(g, hatch || ((x, y) => y), { solid, part, ao }) }
export const tube = (pts, r, n = 40, m = 10, { hatch, taper, solid = -1, part } = {}) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), f = c.computeFrenetFrames(n, false), q = new THREE.Vector3(), L = c.getLength(); return sheet(m, n, (u, v) => { const i = Math.round(v * n); c.getPointAt(v, q); const a = -u * Math.PI * 2, R = typeof r === 'function' ? r(v) : r, k = taper ?? 1, N = f.normals[i], B = f.binormals[i], x = Math.cos(a) * R, y = Math.sin(a) * R * k; return [q.x + N.x * x + B.x * y, q.y + N.y * x + B.y * y, q.z + N.z * x + B.z * y, hatch ? hatch(u, v, L) : v * L, solid] }, { wrap: true, part }) }
// A box with soft edges.
export function block(w, h, d, r = .008, { hatch, solid, part, seg = 3 } = {}) {
  const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r, c = Math.min(r, .9 * Math.min(w, h) / 2); s.moveTo(-a - r + c, -b - r); s.lineTo(a + r - c, -b - r); s.quadraticCurveTo(a + r, -b - r, a + r, -b - r + c); s.lineTo(a + r, b + r - c); s.quadraticCurveTo(a + r, b + r, a + r - c, b + r); s.lineTo(-a - r + c, b + r); s.quadraticCurveTo(-a - r, b + r, -a - r, b + r - c); s.lineTo(-a - r, -b - r + c); s.quadraticCurveTo(-a - r, -b - r, -a - r + c, -b - r)
  const e = r * .6, g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: seg, curveSegments: 5 }); g.translate(0, 0, -d / 2 + e); g.deleteAttribute('uv'); return plate(g, hatch || ((x, y, z) => y + z * .7), { solid, part })
}
export function merge(list) {
  const names = ['position', 'normal', 'hatch', 'solid', 'ao', 'part', 'uv'], size = { position: 3, normal: 3, uv: 2 }, g = new THREE.BufferGeometry(), I = []; let base = 0
  for (const a of list) { const n = a.attributes.position.count; if (a.index) for (const i of a.index.array) I.push(i + base); else for (let i = 0; i < n; i++) I.push(i + base); base += n }
  for (const k of names) { const s = size[k] || 1, out = new Float32Array(base * s); let o = 0; for (const a of list) { const t = a.attributes[k]; if (t) out.set(t.array.length === t.count * s ? t.array : Float32Array.from(t.array), o); o += a.attributes.position.count * s } g.setAttribute(k, new THREE.BufferAttribute(out, s)) }
  g.setIndex(I); return g
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler()
export const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))))
export function canvasMap(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); paint?.(g, w, h); const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.g = g; return t }
export const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (shadow) o.layers.enable(1); return o }
// Repeatable random numbers.
export const dice = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
// Rises over [a, b], falls over [c, d].
export const span = (a, b, c, d, x) => ease(a, b, x) * (1 - ease(c, d, x))
