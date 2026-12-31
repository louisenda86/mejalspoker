// Sculpting with distance fields: shapes, soft joins, and a surface-nets mesher that also bakes hatch lines, shade and bones.
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t
const len = Math.hypot
export const ellipsoid = (cx, cy, cz, rx, ry, rz, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot); return (x, y, z) => { let a = x - cx, b = y - cy; const q = z - cz; if (rot) [a, b] = [a * c + b * s, -a * s + b * c]; const k0 = len(a / rx, b / ry, q / rz), k1 = len(a / rx / rx, b / ry / ry, q / rz / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1 } }
export const cone = (a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / bb); return len(px - bx * h, py - by * h, pz - bz * h) - mix(ra, rb, h) } }
export const box = (cx, cy, cz, hx, hy, hz, r = .005) => (x, y, z) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return len(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r }
export const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 }
export const smax = (a, b, k) => -smin(-a, -b, k)
// Signed distance to a polygon in the plane.
export const poly = pts => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay, h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), qx = wx - ex * h, qy = wy - ey * h; d = Math.min(d, qx * qx + qy * qy); const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s } return s * Math.sqrt(d) }

// A body is a list of parts: { d, k (softness), bone, h (hatch field), cut }.
export function field(parts) {
  const adds = parts.filter(p => !p.cut), cuts = parts.filter(p => p.cut)
  const f = (x, y, z) => { let v = 1e3; for (const p of adds) v = smin(v, p.d(x, y, z), p.k ?? .03); for (const p of cuts) v = smax(v, -p.d(x, y, z), p.k ?? .01); return v }
  // Near a point: which bones hold it, and the hatch height there.
  f.near = (x, y, z, soft = .035) => { let m = 1e3; const ds = adds.map(p => { const d = p.d(x, y, z); if (d < m) m = d; return d }); const w = {}; let W = 0, H = 0; adds.forEach((p, i) => { const g = Math.exp(-(ds[i] - m) / soft * 2.2); w[p.bone ?? 0] = (w[p.bone ?? 0] || 0) + g; W += g; H += g * (p.h ? p.h(x, y, z) : y) }); const top = Object.entries(w).map(([b, g]) => [+b, g / W]).sort((a, b) => b[1] - a[1]); return { h: H / W, a: top[0][0], b: top[1]?.[0] ?? top[0][0], wb: top[1] ? top[1][1] / (top[0][1] + top[1][1]) : 0 } }
  return f
}

export function mesh(name, f, { lo, hi, step, near = f.near, keep, shade = f, ao = .035 }) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = []
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0; const v = []; for (let q = 0; q < 8; q++) v.push(g[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); let neg = 0; for (const a of v) if (a < 0) neg++; if (!neg || neg === 8) continue
    for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) if (!(q & bit)) { const a = v[q], b = v[q | bit]; if (a < 0 !== b < 0) { const t = a / (a - b); sx += (q & 1) + (bit === 1 ? t : 0); sy += (q >> 1 & 1) + (bit === 2 ? t : 0); sz += (q >> 2) + (bit === 4 ? t : 0); c++ } }
    cell[at(i, j, k)] = P.length; P.push([lo[0] + (i + sx / c) * step, lo[1] + (j + sy / c) * step, lo[2] + (k + sz / c) * step])
  }
  const e = step * .35, grad = (x, y, z, s = shade) => { const a = s(x + e, y, z) - s(x - e, y, z), b = s(x, y + e, z) - s(x, y - e, z), c = s(x, y, z + e) - s(x, y, z - e), l = len(a, b, c) || 1; return [a / l, b / l, c / l] }
  // Pull every point onto the true surface.
  for (const p of P) for (let r = 0; r < 3; r++) { const v = f(...p), q = grad(...p, f); const m = clamp(v, -step, step) * .8; p[0] -= q[0] * m; p[1] -= q[1] * m; p[2] -= q[2] * m }
  let I = []; const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = g[at(i, j, k)] < 0
    if (v !== g[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !v)
    if (v !== g[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !v)
    if (v !== g[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !v) }
  if (keep) { const J = []; for (let i = 0; i < I.length; i += 3) if (keep(P[I[i]]) || keep(P[I[i + 1]]) || keep(P[I[i + 2]])) J.push(I[i], I[i + 1], I[i + 2]); I = J }
  const map = new Int32Array(P.length).fill(-1), V = []; for (const i of I) if (map[i] < 0) { map[i] = V.length; const p = P[i], q = grad(...p); let o = 0; for (let s = 1; s <= 4; s++) { const r = ao * s / 4; o += Math.max(0, r - shade(p[0] + q[0] * r, p[1] + q[1] * r, p[2] + q[2] * r)) / r / 4 } V.push({ p, q, ao: clamp(1 - o * 1.5), ...near(...p) }) }
  console.log(name.padEnd(12), V.length, 'points', I.length / 3, 'faces'); return { name, V, I: I.map(i => map[i]) }
}

// Every channel is stored on its own as steps from the last value, high bytes and low bytes apart: that squeezes to half the size.
export function pack(meshes) {
  const head = [], chunks = []; let at = 0
  for (const { name, V, I } of meshes) {
    const lo = [0, 1, 2].map(i => Math.min(...V.map(v => v.p[i]))), hi = [0, 1, 2].map(i => Math.max(...V.map(v => v.p[i]))); let h0 = 1e9, h1 = -1e9; for (const v of V) { h0 = Math.min(h0, v.h); h1 = Math.max(h1, v.h) }
    const n = V.length, b = Buffer.alloc(n * 15 + I.length * 3); let o = 0
    const wide = f => { let was = 0; for (let i = 0; i < n; i++) { const v = Math.round(f(V[i]) * 65535), d = (v - was) & 65535, z = (d << 1 ^ (d << 16 >> 31)) & 65535; b[o + i] = z & 255; b[o + n + i] = z >> 8; was = v } o += n * 2 }, slim = f => { let was = 0; for (let i = 0; i < n; i++) { const v = f(V[i]); b[o + i] = v - was & 255; was = v } o += n }
    for (let a = 0; a < 3; a++) wide(v => (v.p[a] - lo[a]) / (hi[a] - lo[a] || 1)); wide(v => (v.h - h0) / (h1 - h0 || 1)); for (let a = 0; a < 3; a++) slim(v => Math.round((v.q[a] * .5 + .5) * 255)); slim(v => Math.round(v.ao * 255)); slim(v => v.a); slim(v => v.b); slim(v => Math.round(v.wb * 255))
    let was = 0; I.forEach((v, i) => { const d = v - was, z = d < 0 ? -d * 2 - 1 : d * 2; b[o + i] = z & 255; b[o + I.length + i] = z >> 8 & 255; b[o + I.length * 2 + i] = z >> 16; was = v }); head.push({ name, points: n, at, faces: I.length, lo, hi, h: [h0, h1] }); chunks.push(b); at += b.length
  }
  return { head, bin: Buffer.concat(chunks) }
}
