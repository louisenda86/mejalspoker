// The players: skulls, suits, the lady, their hands and hats.
import { THREE, INK, engrave, plate, nextId } from './burin.js'
import { sheet, lathe, tube, merge, put, mesh, clamp, mix } from './shape.js'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4()
let G = null, going = null
// Two packs of baked meshes: the cast, and the two guests. onBytes gets 0 to 1.
export const load = onBytes => going ||= Promise.all([['cast', .5], ['guests', .5]].map(async ([name, share], k, all) => {
  const [head, res] = await Promise.all([fetch(`models/${name}.json`).then(r => r.json()), fetch(`models/${name}.txt`)]); if (!res.ok) throw new Error('models')
  const total = head.at(-1).text, parts = [], out = {}; let got = 0; const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; all[k][2] = Math.min(1, got / total) * share; onBytes?.(all.reduce((s, q) => s + (q[2] || 0), 0)) }
  // The meshes travel as gzip in base64 text, because some hosts hand a .bin over as a download.
  const packed = Uint8Array.from(atob(await new Blob(parts).text()), c => c.charCodeAt(0)), buf = await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  for (const m of head) out[m.name] = unpack(m, buf); return out
})).then(l => G = Object.assign({}, ...l), e => { going = null; throw e })
// Each channel holds steps from the last value, low bytes then high bytes. See pack() in forge/sdf.mjs.
function unpack(m, buf) {
  const d = new Uint8Array(buf, m.at), n = m.points, f = m.faces; let o = 0
  const wide = (out, size, k, lo, hi) => { let v = 0; for (let i = 0; i < n; i++) { const z = d[o + i] | d[o + n + i] << 8; v = v + (z >> 1 ^ -(z & 1)) & 65535; out[i * size + k] = lo + v / 65535 * (hi - lo) } o += n * 2 }, slim = (out, size, k, to) => { let v = 0; for (let i = 0; i < n; i++) { v = v + d[o + i] & 255; out[i * size + k] = to(v) } o += n }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), H = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n * 2), S = new Float32Array(n), I = n > 65535 ? new Uint32Array(f) : new Uint16Array(f)
  for (let a = 0; a < 3; a++) wide(P, 3, a, m.lo[a], m.hi[a]); wide(H, 1, 0, ...m.h); for (let a = 0; a < 3; a++) slim(N, 3, a, v => v / 127.5 - 1); slim(A, 1, 0, v => v / 255); slim(B, 2, 0, v => v); slim(B, 2, 1, v => v); slim(S, 1, 0, v => v / 255)
  let v = 0; for (let i = 0; i < f; i++) { const z = d[o + i] | d[o + f + i] << 8 | d[o + f * 2 + i] << 16; v += z & 1 ? -(z + 1 >> 1) : z >> 1; I[i] = v }
  const g = new THREE.BufferGeometry(), set = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); set('position', P, 3); set('normal', N, 3); set('hatch', H, 1); set('ao', A, 1); set('bone', B, 2); set('split', S, 1); set('solid', new Float32Array(n).fill(-1), 1); set('part', new Float32Array(n), 1); set('uv', new Float32Array(n * 2), 2); g.setIndex(new THREE.BufferAttribute(I, 1)); return g
}
export const model = name => G[name]

// ---- Hands: five fingers, four bones each, one draw call.
const FINGERS = [ // root, knuckle, lengths
  { a: [.013, -.004, .012], b: [.04, -.012, .044], l: [.03, .025, .001] }, { a: [.012, .002, .02], b: [.023, .003, .082], l: [.041, .025, .02] }, { a: [.004, .004, .02], b: [.006, .005, .086], l: [.046, .029, .021] }, { a: [-.005, .003, .02], b: [-.01, .003, .081], l: [.042, .027, .02] }, { a: [-.012, 0, .018], b: [-.025, -.002, .072], l: [.032, .02, .017] },
]
export const POSES = { // curl per joint for thumb, index, middle, ring, little; then spread
  rest: [[.25, .3], [.32, .5, .3], [.28, .5, .3], [.32, .55, .32], [.38, .55, .35], .16], flat: [[.1, .12], [.1, .16, .1], [.08, .15, .1], [.1, .16, .1], [.14, .2, .12], .14], fan: [[.55, .5], [.7, 1, .5], [.85, 1.05, .6], [.95, 1.1, .6], [1.05, 1.1, .6], .05],
  smoke: [[.5, .6], [.35, .55, .35], [.45, .6, .35], [1.0, 1.15, .7], [1.1, 1.2, .75], .05], pinch: [[.62, .55], [.8, .75, .4], [.72, .95, .5], [.6, .8, .45], [.5, .65, .4], .1], fist: [[.9, .7], [1.35, 1.35, .9], [1.4, 1.4, .9], [1.4, 1.4, .9], [1.4, 1.35, .9], .02], point: [[.7, .6], [.02, .05, .03], [1.2, 1.3, .8], [1.3, 1.35, .85], [1.3, 1.3, .8], .04], open: [[-.1, .05], [-.12, .1, .05], [-.12, .1, .05], [-.1, .1, .05], [-.05, .12, .08], .3], hip: [[.1, .2], [.5, .5, .3], [.5, .5, .3], [.5, .5, .3], [.5, .5, .3], .06],
}
const boneShape = () => lathe([[0, 0], [.75, .015], [1.02, .06], [.92, .13], [.6, .24], [.52, .5], [.6, .76], [.95, .88], [1, .95], [.7, .99], [0, 1]], 9), gloveShape = () => { const g = lathe([[0, -.14], [.72, -.08], [1, 0], [1, .5], [.96, 1], [.7, 1.1], [0, 1.16]], 10); return g }
const tmp = { a: V(), b: V(), d: V(), q: new THREE.Quaternion(), s: V(), m: M4(), up: V(0, 1, 0), r: V(), u: V() }
export class Hand {
  constructor(side, { glove = false, a = INK.pink, b = INK.blue, size = 1, skin = null, nails = 0 } = {}) {
    this.side = side; this.glove = glove; this.size = size; const g = glove ? gloveShape() : boneShape(); this.mesh = new THREE.InstancedMesh(g, engrave({ a, b, tone: 1.15, fine: glove ? 1 : .8, each: glove ? .25 : 1, bias: .05, id: nextId(6), ...skin }), 20); this.mesh.frustumCulled = false; this.mesh.layers.enable(1)
    this.group = new THREE.Group(); this.group.add(this.mesh); this.now = null
    if (!glove) { const c = sheet(12, 7, (u, v) => { const t = u * Math.PI * 2, p = v * Math.PI, k = 1 + .16 * Math.sin(t * 4 + v * 7); return [Math.sin(p) * Math.cos(t) * .02 * k, Math.sin(p) * Math.sin(t) * .0105 * k, .008 - Math.cos(p) * .018] }, { wrap: true }); this.carpal = mesh(c, engrave({ a, b, tone: 1 })) } else { const c = sheet(14, 10, (u, v) => { const t = u * Math.PI * 2, w = mix(.021, .037, Math.sin(clamp(v * 1.15) * 1.7)), h = mix(.018, .0125, v); return [Math.cos(t) * w - .002, Math.sin(t) * h, -.012 + v * .092, v * .09] }, { wrap: true }); this.carpal = mesh(c, engrave({ a, b, tone: 1.1, ...skin })) }
    if (nails) { this.nails = new THREE.InstancedMesh(plate(new THREE.SphereGeometry(1, 8, 6), undefined, { solid: nails }), engrave({ edge: 0 }), 5); this.nails.frustumCulled = false; this.group.add(this.nails) }
    this.carpal.scale.set(side * size, size, size); this.group.add(this.carpal); this.pose(POSES.rest)
  }
  // Blend between poses: pose(p) or pose(p, q, t).
  pose(p, q, t = 0) {
    const mixed = q ? p.map((f, i) => Array.isArray(f) ? f.map((v, j) => mix(v, q[i][j], t)) : mix(f, q[i], t)) : p, key = JSON.stringify(mixed); if (key === this.now) return; this.now = key; const spread = mixed[5], S = this.side, z = this.size, { a, b, d, q: quat, s, m, up, r, u } = tmp; let i = 0
    const link = (x, y, len, w) => { d.subVectors(y, x); const L = d.length() || 1e-5; quat.setFromUnitVectors(up, d.divideScalar(L)); this.mesh.setMatrixAt(i++, m.compose(x, quat, s.set(w, L, w))) }
    FINGERS.forEach((f, n) => { a.set(f.a[0] * S, f.a[1], f.a[2]).multiplyScalar(z); b.set(f.b[0] * S, f.b[1], f.b[2]).multiplyScalar(z); const w = (this.glove ? [.0105, .0095, .0098, .0092, .0082][n] : [.0074, .0068, .007, .0066, .006][n]) * z; link(a, b, 0, this.glove ? w * .95 : w * .9)
      const fan = n ? (2.2 - n) * spread * .55 : .75 + spread; r.set(Math.sin(fan) * S, 0, Math.cos(fan)); let ang = n ? 0 : .12; u.copy(b); f.l.forEach((len, k) => { ang += n ? mixed[n][k] : (mixed[0][k] ?? 0); a.copy(u); b.set(r.x * Math.cos(ang), -Math.sin(ang), r.z * Math.cos(ang)).multiplyScalar(len * z).add(a); if (!n) b.z += Math.sin(ang) * len * .7; link(a, b, 0, w * (1 - k * .1) * (len < .002 ? .01 : 1)); if (this.nails && k === (n ? 2 : 1)) { d.subVectors(b, a).normalize(); quat.setFromUnitVectors(up, d); this.nails.setMatrixAt(n, m.compose(s.copy(b).addScaledVector(d, w * 1.1).addScaledVector(up, w * .55).clone(), quat, s.set(w * .62, w * 1.25, w * .5))) } u.copy(b) }) }); if (this.nails) this.nails.instanceMatrix.needsUpdate = true
    this.mesh.instanceMatrix.needsUpdate = true
  }
  // Wrist place, where the fingers point, where the palm faces.
  aim(at, fingers, palm) { const { a, b, d, m } = tmp; b.copy(fingers).normalize(); d.copy(palm).multiplyScalar(-1); d.addScaledVector(b, -d.dot(b)).normalize(); a.crossVectors(d, b); m.makeBasis(a, d, b); this.group.quaternion.setFromRotationMatrix(m); this.group.position.copy(at) }
}

// ---- Skulls. `woman` has the finer jaw and painted eyes.
export function makeHead({ woman = false, a = INK.pink, b = INK.blue, eye = INK.white } = {}) {
  const g = new THREE.Group(), n = woman ? 'muse' : 'skull', ink = o => engrave({ a, b, tone: 1.35, bias: -.06, ...o }), jaw = new THREE.Group(), skull = mesh(G[n], ink({ thick: 0 })); g.add(skull, mesh(G[n + '-teeth'], engrave({ a: INK.white, b, tone: 1.4 })), jaw)
  jaw.position.set(0, -.03, -.01); for (const [k, m] of [[n + '-jaw', ink()], [(woman ? 'muse-jaw' : 'jaw') + '-teeth', engrave({ a: INK.white, b, tone: 1.3 })]]) { const o = mesh(G[k === 'skull-jaw' ? 'jaw' : k === 'muse-jaw' ? 'muse-jaw' : k], m); o.position.set(0, .03, .01); jaw.add(o) }
  const ball = plate(new THREE.SphereGeometry(1, 10, 8), undefined, { solid: eye }), eyes = [1, -1].map(s => { const e = mesh(ball, engrave({ edge: 0 }), false); e.position.set(s * (woman ? .0285 : .0315), -.004, .064); e.scale.setScalar(.0078); g.add(e); return e })
  if (woman) { // petals round the eyes, a heart on the brow
    const dots = []; for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283 + .35, x = s * (.0298 + Math.cos(t) * .0275), y = -.004 + Math.sin(t) * .0262; dots.push(put(plate(new THREE.SphereGeometry(1, 6, 5), undefined, { solid: INK.gold }), x, y, .094 - Math.abs(x) * .55 + (y > 0 ? .004 : -.004), 0, 0, 0, .0043)) } g.add(mesh(merge(dots), engrave({ edge: 0 }), false)) }
  let look = [0, 0], gape = 0, wink = 0
  return { group: g, jaw, skull, eyes, set gape(v) { gape = v; jaw.rotation.x = v * .5 }, get gape() { return gape }, look(x, y) { eyes.forEach((e, i) => { e.position.x = (i ? -1 : 1) * (woman ? .0285 : .0315) + x * .006; e.position.y = -.004 + y * .005; e.scale.y = .0078 * (i === 0 ? 1 - wink * .82 : 1) }) }, set wink(v) { wink = v }, wide(v) { const s = .0078 * (1 + v * .5); for (const e of eyes) e.scale.set(s, s, s) } }
}

// ---- Hats. Head space: they sit at y about .07.
export function fedora({ a = INK.pink, b = INK.blue, band = INK.paper, brim = 1, tall = 1 } = {}) {
  const g = new THREE.Group(), R = [.081, .1]
  const crown = sheet(44, 22, (u, v) => { const t = u * Math.PI * 2, wall = clamp(v / .62), top = clamp((v - .62) / .38), front = Math.max(0, Math.sin(t)); let r = (1.04 - .13 * wall ** 1.4) * Math.cos(top * Math.PI / 2) ** .75; const side = Math.abs(Math.cos(t)); const x = Math.cos(t) * R[0] * r * (1 - .24 * front ** 2 * wall * side), z = Math.sin(t) * R[1] * r; let y = (wall * .088 + Math.sin(top * Math.PI / 2) * .022 + front ** 3 * .008 * wall) * tall; y -= .03 * tall * Math.exp(-((x / .02) ** 2)) * wall ** 6 * (.6 + .4 * front); return [x, .068 + y, z - .008, y * 1.1 + x * .2] }, { wrap: true })
  const edge = sheet(56, 9, (u, v) => { const t = u * Math.PI * 2, r = 1 + v * .68 * brim, s = Math.sin(t), c = Math.cos(t); return [c * R[0] * r * 1.03, .069 + v * v * (.024 * c * c - .026 * Math.max(0, s) - .002) * brim, s * R[1] * r * 1.0 - .008, v * .06] }, { wrap: true })
  const ring = sheet(44, 3, (u, v) => { const t = u * Math.PI * 2, y = v * .026; return [Math.cos(t) * R[0] * (1.062 - y * .9), .071 + y, Math.sin(t) * R[1] * (1.062 - y * .9) - .008, y] }, { wrap: true })
  g.add(mesh(crown, engrave({ a, b, thick: 1, tone: 1.25, side: THREE.DoubleSide })), mesh(edge, engrave({ a, b, thick: 1, tone: 1.3, side: THREE.DoubleSide })), mesh(ring, engrave({ a: band || 1, b: band || 1, tone: band ? 1 : .22, side: THREE.DoubleSide }))); return g
}
export function rose(a = INK.pink, b = a) {
  const list = []; for (let i = 0; i < 15; i++) { const k = i / 14, ang = i * 2.4, open = mix(.12, 1.25, k ** 1.2), size = mix(.012, .034, k); list.push(sheet(8, 6, (u, v) => { const s = (u - .5) * 2, w = Math.sin(clamp(v * 1.05) * 2.5) ** .7 * size * (1 - .15 * s * s), lift = v * size * 1.5, out = Math.sin(open) * lift + size * .25 + (v > .8 ? (v - .8) * size * k * 1.4 : 0), up = Math.cos(open) * lift * 1.05 + (1 - k) * .018, x0 = s * w, z0 = out - s * s * size * .28, c = Math.cos(ang), q = Math.sin(ang); return [x0 * c + z0 * q, up, -x0 * q + z0 * c, v * size * 1.4] }, { part: i })) }
  const o = mesh(merge(list), engrave({ a, b, tone: 1.35, side: THREE.DoubleSide, fine: 1.2, id: nextId(16) })); return o
}
export const leaf = (a = INK.green) => mesh(sheet(8, 10, (u, v) => { const s = (u - .5) * 2, w = Math.sin(v * Math.PI) ** .8 * .02; return [s * w, .006 * Math.sin(v * 3) - Math.abs(s) * w * .35, v * .07, Math.abs(s) * .02 + v * .05] }), engrave({ a, tone: 1.2, side: THREE.DoubleSide }))
export function wideHat({ a = INK.pink, b = INK.blue } = {}) {
  const g = new THREE.Group(), R = [.077, .092]
  const crown = sheet(44, 16, (u, v) => { const t = u * 6.28318, w = clamp(v / .6), k = clamp((v - .6) / .4), r = (1.03 - .06 * w) * Math.cos(k * Math.PI / 2) ** .6; return [Math.cos(t) * R[0] * r, .062 + w * .062 + Math.sin(k * 1.57) * .014, Math.sin(t) * R[1] * r - .01, w * .07 + k * .02] }, { wrap: true })
  const brim = sheet(80, 16, (u, v) => { const t = u * 6.28318, s = Math.sin(t), c = Math.cos(t), r = 1 + v * 1.75; return [c * R[0] * r * 1.06, .063 + v ** 1.7 * (.03 * Math.cos(t * 2 + .9) - .03 + .012 * Math.sin(t * 3)), s * R[1] * r * .98 - .01, v * .15] }, { wrap: true })
  const band = sheet(44, 3, (u, v) => { const t = u * 6.28318; return [Math.cos(t) * R[0] * 1.06, .064 + v * .024, Math.sin(t) * R[1] * 1.06 - .01, v * .02, INK.pink] }, { wrap: true })
  g.add(mesh(crown, engrave({ a, b, thick: 1, tone: 1.15, side: THREE.DoubleSide })), mesh(brim, engrave({ a, b, thick: 1, tone: 1.2, side: THREE.DoubleSide })), mesh(band, engrave({ side: THREE.DoubleSide })))
  const flowers = [[.07, .092, .05, 1.15, INK.pink], [.088, .083, .012, .95, INK.gold], [.052, .083, .085, .85, INK.gold], [.09, .08, -.03, .75, INK.pink]].map(([x, y, z, s, i]) => { const r = rose(i); r.position.set(x, y, z); r.scale.setScalar(s); r.rotation.set(z > .06 ? .9 : .3, 0, -.75); g.add(r); return r })
  for (const [x, y, z, ry] of [[.1, .075, .055, 1], [.11, .073, -.01, 1.6], [.07, .07, .1, .5]]) { const l = leaf(); l.position.set(x, y, z); l.rotation.set(.1, ry, -.2); g.add(l) } g.flowers = flowers; return g
}

// ---- Bodies with bones. Bones: 0 hips, 1 chest, 2/3 left arm, 4/5 right arm.
const REST = { suit: { shoulder: [[.212, .335, -.005], [-.212, .335, -.005]], elbow: [[.31, .1, .13], [-.31, .1, .13]], wrist: [[.17, .052, .39], [-.17, .052, .39]], neck: [0, .392, -.02], pivot: [0, -.1, 0] }, lady: { shoulder: [[.186, .528, -.012], [-.13, .498, -.012]], elbow: [[.3, .32, .06], [-.312, .29, -.05]], wrist: [[.236, .5, .2], [-.182, .092, .068]], neck: [.036, .625, .006], pivot: [.01, .16, 0] }, guest: { shoulder: [[.146, .536, -.014], [-.146, .536, -.014]], elbow: [[.252, .298, .06], [-.252, .298, .06]], wrist: [[.168, .222, .28], [-.168, .222, .28]], neck: [0, .692, -.002], pivot: [0, .1, 0] } }
export class Player {
  constructor(kind, look = {}) {
    this.kind = kind; const R = this.rest = REST[kind], v = a => V(...a); this.group = new THREE.Group(); this.bones = Array.from({ length: 6 }, M4); this.sway = new THREE.Vector4(0, 0, 0, kind === 'lady' ? -.2 : 0)
    this.arms = [0, 1].map(i => { const s = v(R.shoulder[i]), e = v(R.elbow[i]), w = v(R.wrist[i]), u = V().subVectors(e, s), f = V().subVectors(w, e); return { s, e, w, lu: u.length(), lf: f.length(), basis: [frame(u, f), frame(f, V().copy(u).negate(), true)], wrist: w.clone(), elbow: e.clone(), dir: f.clone().normalize() } })
    const big = kind === 'suit' ? 1.36 : 1.02, { a = INK.pink, b = INK.blue, shirt = INK.blue, tie = INK.gold, hat = null, head = {} } = look, B = this.bones
    if (kind === 'suit') {
      const m = (n, o) => this.group.add(mesh(G[n], engrave({ bones: B, ...o }))); m('suit', { a, b: a, thick: 1, tone: 1.05, bias: -.04 }); m('shirt', { a: shirt, b: shirt, tone: .9 }); m('lapel-l', { a, b: a, tone: 1.1 }); m('lapel-r', { a, b: a, tone: 1.1 }); m('tie', { a: tie, b: tie, tone: 1.6, bias: .12, fine: 1.5 }); m('hankie', { a: INK.white, b: INK.white, tone: 1.3, bias: .2 }); m('button', { a: tie, tone: 1.5 })
      const cuff = lathe([[.041, -.03], [.056, -.03], [.062, -.012], [.062, .006], [.056, .016], [.042, .016], [.036, .002], [.036, -.025]], 28); this.cuffs = [0, 1].map(() => { const c = mesh(cuff, engrave({ a: INK.green, b: INK.blue, thick: 1, tone: .35 })); this.group.add(c); return c }); const stick = boneShape(); this.radius = [0, 1].map(() => [0, 1].map(() => { const c = mesh(stick, engrave({ a: head.a ?? INK.pink, b: INK.blue })); this.group.add(c); return c }))
    } else if (kind === 'guest') look.dress(this, (n, o) => { const g = mesh(G[n], engrave({ bones: B, ...o })); this.group.add(g); return g })
    else { const m = (n, o) => this.group.add(mesh(G[n], engrave({ bones: B, ...o }))); m('skin', { a: INK.white, b: INK.blue, tone: .72, bias: -.1, thick: 0 }); m('gown', { a, b, thick: 1, tone: 1.2, bias: -.03, sway: this.sway }); m('gloves', { a: INK.blue, b: INK.pink, thick: 0, tone: .8 }) }
    this.hands = [-1, 1].map(s => new Hand(s, { size: big, a: head.a ?? INK.pink, ...look.hand })); for (const h of this.hands) this.group.add(h.group)
    this.head = look.face?.(this) || makeHead({ woman: kind === 'lady', ...head }); this.neck = new THREE.Group(); this.headAt = new THREE.Group(); this.headAt.add(this.head.group); this.group.add(this.neck, this.headAt); this.headRest = V(0, { lady: .098, suit: .113, guest: .118 }[kind], kind === 'guest' ? .018 : .03); this.head.group.position.copy(this.headRest); this.head.group.scale.setScalar({ lady: 1.06, suit: 1.2, guest: 1.04 }[kind])
    if (kind === 'suit') { const v = lathe([[0, 0], [.02, 0], [.026, .004], [.027, .012], [.02, .017], [0, .017]], 14); this.disc = [0, 1, 2, 3, 4].map(i => { const d = mesh(v, engrave({ a: head.a ?? INK.pink, b: INK.blue, tone: 1.1 })); this.neck.add(d); return d }); const col = sheet(30, 4, (u, w) => { const t = u * 5.3 + 2.06, r = mix(.056, .064, w), dip = Math.max(0, Math.sin(t)) * .02; return [Math.cos(t) * r, .012 + (1 - w) * .036 - dip, Math.sin(t) * r * .95 - .0, w * .04] }); this.collar = mesh(col, engrave({ a: shirt, b: shirt, tone: .6, side: THREE.DoubleSide })); this.group.add(this.collar) }
    if (hat) { this.hat = hat; this.head.group.add(hat) }
    this.lean = V(); this.turn = V(); this.shift = V(); this.gaze = V(); this.update()
  }
  // Reach for a point in the player's own space.
  reach(i, x, y, z, elbow) { const A = this.arms[i]; A.wrist.set(x, y, z); if (elbow) A.pole = elbow; return this }
  update() {
    const R = this.rest, m = M4(), q = new THREE.Quaternion(), p = V(...R.pivot); this.bones[0].makeTranslation(this.shift.x, this.shift.y, this.shift.z)
    q.setFromEuler(new THREE.Euler(this.lean.x, this.lean.y, this.lean.z)); this.bones[1].makeTranslation(p.x + this.shift.x, p.y + this.shift.y, p.z + this.shift.z).multiply(m.makeRotationFromQuaternion(q)).multiply(M4().makeTranslation(-p.x, -p.y, -p.z)); const chest = this.bones[1]
    this.arms.forEach((A, i) => {
      const s = A.s.clone().applyMatrix4(chest), w = A.wrist, d = V().subVectors(w, s); let L = d.length(); const max = (A.lu + A.lf) * .998; if (L > max) { d.multiplyScalar(max / L); L = max } d.normalize(); const pole = V(...(A.pole || [i ? -1 : 1, -.55, -.35])); pole.addScaledVector(d, -pole.dot(d)).normalize()
      const c = clamp((A.lu ** 2 + L ** 2 - A.lf ** 2) / (2 * A.lu * L), -1, 1), e = V().copy(s).addScaledVector(d, c * A.lu).addScaledVector(pole, Math.sqrt(1 - c * c) * A.lu), hand = V().copy(s).addScaledVector(d, L), u = V().subVectors(e, s), f = V().subVectors(hand, e); A.elbow.copy(e); A.dir.copy(f).normalize(); A.at = hand
      const set = (bone, basis, rest, now, base) => { const r = base.clone().multiply(rest.clone().transpose()); this.bones[bone].makeTranslation(now.x, now.y, now.z).multiply(r).multiply(M4().makeTranslation(-basis.x, -basis.y, -basis.z)) }
      set(2 + i * 2, A.s, A.basis[0], s, frame(u, f)); set(3 + i * 2, A.e, A.basis[1], e, frame(f, u.clone().negate(), true))
      if (this.cuffs) { const k = this.cuffs[i]; k.position.copy(hand).addScaledVector(A.dir, .0); k.quaternion.setFromUnitVectors(V(0, 1, 0), A.dir); this.radius[i].forEach((b, n) => { b.position.copy(hand).addScaledVector(A.dir, -.035).add(V(n ? .011 : -.011, 0, 0).applyQuaternion(k.quaternion)); b.quaternion.copy(k.quaternion); b.scale.set(.0075, .085, .0075) }) }
      const H = this.hands[i], out = this.cuffs ? .044 : .012; const fingers = H.fingers || A.dir, palm = H.palm || V(0, -1, 0); H.aim(V().copy(hand).addScaledVector(A.dir, out), fingers, palm)
    })
    const n = V(...R.neck).applyMatrix4(chest); this.headAt.position.copy(n); this.headAt.quaternion.setFromEuler(new THREE.Euler(this.turn.x + this.lean.x * .3, this.turn.y + this.lean.y, this.turn.z + this.lean.z * .5, 'YXZ'))
    if (this.disc) { const top = V(0, .055, .012).applyQuaternion(this.headAt.quaternion).add(n), low = V(0, .345, -.02).applyMatrix4(chest); this.disc.forEach((d, i) => { d.position.lerpVectors(low, top, i / 4); d.quaternion.copy(this.headAt.quaternion).slerp(q, 1 - i / 4) }); this.collar.position.copy(n).y -= .006; this.collar.quaternion.copy(q) }
  }
}
// A turn that looks along d, with side as its second axis.
function frame(d, side, neg) { const y = d.clone().normalize(), x = V().crossVectors(y, side).normalize(); if (neg) x.negate(); if (x.lengthSq() < .5) x.set(1, 0, 0); const z = V().crossVectors(x, y); return M4().makeBasis(x, y, z) }
export { V }
