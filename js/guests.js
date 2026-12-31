// The guests: three living women at a table of skulls. Juno has a high ponytail, Coco square curls, Hana long straight hair.
import { THREE, INK, engrave, plate, nextId } from './burin.js'
import { tube, merge, put, mesh, clamp, mix, sheet } from './shape.js'
import { Player, model, V } from './cast.js'
const torus = (R, r, solid = INK.gold) => plate(new THREE.TorusGeometry(R, r, 8, 28), undefined, { solid }), gold = g => mesh(g, engrave({ edge: 7 }), false)
const ROOT = V(0, .102, -.094)

// ---- A living face. The features are drawn by the renderer, so they stay sharp near and far.
function makeFace(name, { skin, line, iris, lid, brow = 1, full = 1, hair, shine, shape = [1, .17, 1, 1] }) {
  const group = new THREE.Group(), uLook = { value: new THREE.Vector4(0, 0, 0, .75) }, uMouth = { value: new THREE.Vector2(0, full) }, uFace = { value: new THREE.Vector4(brow, iris, lid, line) }, uShape = { value: new THREE.Vector4(...shape) }; let gape = 0
  group.add(mesh(model(name), engrave({ a: line, fill: skin, tone: 2.6, bias: .56, edge: 7, face: { uLook, uFace, uMouth, uShape } })), mesh(model(name + '-hair'), engrave({ a: shine, fill: hair, shady: false, tone: name === 'coco' ? 1.15 : 1.25, bias: name === 'hana' ? -.12 : 0, edge: 7, thick: 1 })))
  let blink = 0, next = 1.5 + Math.random() * 3, clock = 0
  return { group, look(x, y) { uLook.value.x = clamp(x, -1, 1); uLook.value.y = clamp(y, -1, 1) }, set gape(v) { gape = v; uMouth.value.x = clamp((v - .05) * 3.2) }, get gape() { return gape }, set smile(v) { uLook.value.w = v }, set wink(v) {}, wide() {},
    // Eyes close for a moment every few seconds. shut: 0 to 1 keeps them lowered.
    step(dt, shut = 0) { clock += dt; if (clock > next) { blink = clock; next = clock + 2 + Math.random() * 3.6 } const q = (clock - blink) / .17; uLook.value.z = Math.max(shut, blink && q < 1 ? Math.sin(q * Math.PI) : 0) } }
}

// ---- Hair on the move: locks follow a path that is tied to the head at one end and rests on the shoulder at the other.
class Tail {
  constructor(ink, { locks = [[0, 0, 1], [.62, .4, .62], [.62, 2.2, .6], [.66, 3.6, .55], [.6, 5.1, .58]], thick = 1, flat = .72, twist = 2.4 } = {}) {
    this.rings = 40; this.sides = 11; this.locks = locks; this.thick = thick; this.flat = flat; this.twist = twist; const { rings: R, sides: S, locks: L } = this, n = L.length * (R + 1) * S, I = [], part = new Float32Array(n)
    L.forEach((_, l) => { const o = l * (R + 1) * S; for (let j = 0; j <= R; j++) for (let i = 0; i < S; i++) { part[o + j * S + i] = l; if (j < R) { const a = o + j * S + i, b = o + j * S + (i + 1) % S; I.push(a, a + S, b, b, a + S, b + S) } } })
    const g = this.g = new THREE.BufferGeometry(), set = (k, a, s = 1) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); set('position', new Float32Array(n * 3), 3); set('normal', new Float32Array(n * 3), 3); set('hatch', new Float32Array(n)); set('solid', new Float32Array(n).fill(-1)); set('ao', new Float32Array(n).fill(1)); set('part', part); set('uv', new Float32Array(n * 2), 2); g.setIndex(I)
    this.mesh = mesh(g, engrave({ ...ink, id: nextId(6) })); this.at = null; this.v = null
  }
  // want: eight points in the player's space.
  step(want, dt) {
    if (!this.at || dt > .5) { this.at = want.map(p => p.clone()); this.v = want.map(() => V()) } else for (let left = Math.min(dt, .1); left > 0; left -= .02) { const h = Math.min(.02, left); this.at.forEach((p, i) => { const k = i < 2 ? 1 : 0, w = want[i]; if (k) { p.copy(w); return } const s = 130 - i * 9, v = this.v[i]; v.addScaledVector(V().subVectors(w, p), s * h).multiplyScalar(Math.exp(-h * 9)); p.addScaledVector(v, h) }) }
    const c = new THREE.CatmullRomCurve3(this.at, false, 'centripetal'), { rings: R, sides: S } = this, P = this.g.attributes.position, N = this.g.attributes.normal, H = this.g.attributes.hatch, side = V(1, 0, 0), t = V(), a = V(), b = V(), m = V(), q = V(), e = V(); let n = 0; const F = this.flat
    const path = []; for (let j = 0; j <= R; j++) { const v = j / R, p = c.getPoint(v); c.getTangent(v, t); side.addScaledVector(t, -side.dot(t)).normalize(); path.push([p, side.clone(), V().crossVectors(t, side), t.clone()]) }
    for (const [off, turn, size] of this.locks) for (let j = 0; j <= R; j++) { const v = j / R, [p, x, y] = path[j], body = this.thick * (.012 + .031 * Math.sin(Math.min(1, v * 1.9 + .02) * Math.PI * .5) * (1 - .35 * v)), r = body * size * (v < .74 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - .74) / .262) ** 2))) + .0006, w = turn + v * this.twist, push = body * off * (1 + .5 * v); m.copy(p).addScaledVector(x, Math.cos(w) * push).addScaledVector(y, Math.sin(w) * push * this.flat)
      for (let i = 0; i < S; i++, n++) { const k = i / S * 6.28318, cx = Math.cos(k), sy = Math.sin(k); P.setXYZ(n, m.x + (x.x * cx + y.x * sy * F) * r, m.y + (x.y * cx + y.y * sy * F) * r, m.z + (x.z * cx + y.z * sy * F) * r); a.copy(x).multiplyScalar(cx * F).addScaledVector(y, sy).normalize(); N.setXYZ(n, a.x, a.y, a.z); H.setX(n, cx * r * 1.1 + size * .01) } }
    P.needsUpdate = N.needsUpdate = H.needsUpdate = true
  }
}

const LOOKS = {
  juno: { skin: INK.skinA, line: INK.lineA, iris: INK.irisA, lid: INK.gold, hair: INK.hairA, shine: INK.shineA, brow: .8, full: 1.12, gown: { a: INK.green, b: INK.blue } },
  coco: { skin: INK.skinB, line: INK.lineB, iris: INK.irisB, lid: INK.violet, hair: INK.hairB, shine: INK.shineB, brow: 1.15, full: 1.22, gown: { a: INK.gold, b: INK.pink } },
  hana: { skin: INK.skinC, line: INK.lineC, iris: INK.irisC, lid: INK.pink, hair: INK.hairC, shine: INK.shineC, brow: .95, full: 1.1, shape: [.86, .21, .5, .5], gown: { a: INK.white, b: INK.violet } },
}
export class Guest extends Player {
  constructor(name) {
    const L = LOOKS[name], skin = { a: L.line, b: L.line, fill: L.skin, tone: 1.9, bias: .16, edge: 7, each: 0 }
    super('guest', { hand: { glove: true, skin, nails: L.gown.a === INK.gold ? INK.gold : INK.lip }, face: () => makeFace(name, L), dress: (p, add) => { add(name + '-skin', skin); add(name + '-dress', { ...L.gown, thick: 1, tone: 1.3, bias: -.02 }); if (name === 'coco') add('coco-band', { ...L.gown, thick: 1, tone: 1.4 }) } })
    this.name = name; this.alive = true; const h = this.head.group, chest = this.chest = new THREE.Group(); chest.matrixAutoUpdate = false; this.group.add(chest)
    if (name === 'juno') {
      const ink = { a: L.shine, fill: L.hair, shady: false, tone: 1.25, edge: 7 }; this.tail = new Tail(ink); this.group.add(this.tail.mesh); const tie = gold(torus(.0165, .0062)); tie.position.copy(ROOT).add(V(0, .012, -.013)); tie.rotation.x = .85; h.add(tie)
      h.add(mesh(merge([1, -1].map(s => tube([[s * .03, .083, .052], [s * .056, .058, .066], [s * .0735, .012, .056], [s * .071, -.04, .057], [s * .078, -.088, .05]], v => .0042 * (1 - v * .75), 26, 6, { taper: .6, hatch: u => u * .012 }))), engrave({ ...ink, edge: 0, id: nextId() })))
      for (const s of [1, -1]) { const g = gold(torus(.0155, .0022)); g.position.set(s * .079, -.043, -.008); g.rotation.y = 1.2 * s; h.add(g) }
    } else if (name === 'hana') { // two panels of hair over the shoulders, one down the back
      const ink = { a: L.shine, fill: L.hair, shady: false, tone: 1.25, bias: -.12, edge: 7 }, set = { locks: [[0, 0, 1], [.8, 0, .7], [.8, 3.14, .7]], flat: .42, twist: .25, thick: 1.02 }; this.panels = [1, -1].map(s => { const t = new Tail(ink, set); t.s = s; this.group.add(t.mesh); return t }); const back = new Tail(ink, { ...set, thick: 1.9 }); back.s = 0; this.panels.push(back); this.group.add(back.mesh)
      const cuff = gold(torus(.0265, .0045)); cuff.position.z = -.022; this.hands[1].group.add(cuff)
    } else { // a collar of gold
      const ring = gold(sheet(40, 5, (u, v) => { const t = u * 6.28318, r = .0455 + Math.sin(v * 3.14) * .003; return [Math.cos(t) * r, .632 + v * .013 - Math.sin(t) * .006, Math.sin(t) * r - .014, v * .02, INK.gold] }, { wrap: true })); chest.add(ring)
    }
    this.update(); this.step(1)
  }
  update() { super.update(); if (!this.chest) return; this.chest.matrix.copy(this.bones[1]); this.chest.matrixWorldNeedsUpdate = true }
  step(dt, shut) {
    this.head.step(dt, shut); if (!this.tail && !this.panels) return; this.headAt.updateMatrix(); this.head.group.updateMatrix(); const H = new THREE.Matrix4().multiplyMatrices(this.headAt.matrix, this.head.group.matrix), C = this.bones[1], at = (x, y, z) => V(x, y, z).applyMatrix4(H), on = (x, y, z) => V(x, y, z).applyMatrix4(C)
    if (this.panels) { for (const t of this.panels) { const s = t.s, p = s > 0 ? [at(.07, -.03, -.045), at(.078, -.09, -.06), at(.08, -.15, -.07), on(.088, .6, -.082), on(.1, .5, -.1), on(.098, .4, -.108), on(.09, .28, -.104)] : s ? [at(s * .072, -.02, -.022), at(s * .08, -.09, -.02), V().lerpVectors(at(s * .086, -.15, -.012), on(s * .086, .655, .0), .4), on(s * .098, .575, .048), on(s * .1, .49, .1), on(s * .097, .4, .128), on(s * .088, .3, .112)] : [at(0, .0, -.09), at(0, -.08, -.098), at(0, -.15, -.1), on(0, .56, -.105), on(0, .46, -.112), on(0, .36, -.108), on(0, .25, -.1)]; t.step(p, dt) } return }
    const a = [at(0, .104, -.098), at(0, .142, -.135), at(.012, .128, -.19), at(.04, .03, -.2)], b = [V().lerpVectors(at(.085, -.09, -.13), on(.1, .69, -.13), .5), on(.142, .605, -.03), on(.128, .5, .098), on(.112, .335, .108)]; this.tail.step([...a, ...b], dt)
  }
}
