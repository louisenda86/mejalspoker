// Things on and around the table.
import { THREE, INK, COLOURS, engrave, plate, nextId } from './burin.js'
import { sheet, lathe, tube, block, merge, put, canvasMap, mesh, dice, clamp } from './shape.js'
import { thorns, drawThorns, SIGILS } from './sigil.js'
export const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
export const CARD = { w: .068, h: .096 }
const C = COLOURS

// ---- Cards. A card is 0-51: rank + suit * 13. One picture holds all faces, 54 cells.
const CW = 96, CH = 136
export function suitPath(g, s, x, y, r) {
  g.save(); g.translate(x, y); g.scale(r, r); g.beginPath()
  if (s === 1) { g.moveTo(0, .95); g.bezierCurveTo(-.35, .5, -1, .1, -1, -.38); g.bezierCurveTo(-1, -.95, -.25, -1, 0, -.42); g.bezierCurveTo(.25, -1, 1, -.95, 1, -.38); g.bezierCurveTo(1, .1, .35, .5, 0, .95) }
  else if (s === 2) { g.moveTo(0, -1.05); g.quadraticCurveTo(.28, -.4, .8, 0); g.quadraticCurveTo(.28, .4, 0, 1.05); g.quadraticCurveTo(-.28, .4, -.8, 0); g.quadraticCurveTo(-.28, -.4, 0, -1.05) }
  else if (s === 0) { g.moveTo(0, -1); g.bezierCurveTo(.25, -.5, 1, -.1, 1, .35); g.bezierCurveTo(1, .85, .35, .9, .12, .48); g.quadraticCurveTo(.12, .8, .38, 1); g.lineTo(-.38, 1); g.quadraticCurveTo(-.12, .8, -.12, .48); g.bezierCurveTo(-.35, .9, -1, .85, -1, .35); g.bezierCurveTo(-1, -.1, -.25, -.5, 0, -1) }
  else { const c = (a, b) => { g.moveTo(a + .47, b); g.arc(a, b, .47, 0, 7) }; c(0, -.5); c(-.52, .2); c(.52, .2); g.moveTo(-.12, 0); g.quadraticCurveTo(-.08, .75, -.38, 1); g.lineTo(.38, 1); g.quadraticCurveTo(.08, .75, .12, 0); g.lineTo(-.12, 0) }
  g.fill(); g.restore()
}
let atlas = null
export function cardAtlas() {
  if (atlas) return atlas
  atlas = canvasMap(CW * 13, CH * 5, g => {
    for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) { const x = r * CW, y = s * CH; g.fillStyle = C[0]; g.fillRect(x, y, CW, CH); g.fillStyle = s === 1 || s === 2 ? C[2] : C[5]; g.font = '66px "Departure Mono", monospace'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; const t = RANKS[r]; if (t === '10') { g.save(); g.translate(x + 7, y + 58); g.scale(.78, 1); g.fillText(t, 0, 0); g.restore() } else g.fillText(t, x + 9, y + 58); suitPath(g, s, x + 60, y + 97, 27) }
    const y = 4 * CH; g.fillStyle = C[0]; g.fillRect(0, y, CW, CH); g.fillStyle = C[5]; for (let j = 0; j < 15; j++) for (let i = 0; i < 11; i++) if ((i + j) % 2 === 0) { const a = 11 + i * 7.4, b = y + 13 + j * 7.9; g.beginPath(); g.moveTo(a, b - 4.2); g.lineTo(a + 3.9, b); g.lineTo(a, b + 4.2); g.lineTo(a - 3.9, b); g.fill() }
    // The back of the house deck: a thorn sigil in the middle.
    g.fillStyle = C[0]; g.beginPath(); g.ellipse(CW / 2, y + CH / 2, 25, 33, 0, 0, 7); g.fill(); g.fillStyle = C[1]; drawThorns(g, SIGILS.spade, CW / 2 - 24, y + CH / 2 - 27, 48)
  }); return atlas
}
const cell = n => n < 0 ? [0, 0, 1 / 13, .2] : [(n % 13) / 13, 1 - (Math.floor(n / 13) + 1) / 5, 1 / 13, .2]
let cardShape
function cardGeo() { if (cardShape) return cardShape; const { w, h } = CARD, r = .006, s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); const g = new THREE.ShapeGeometry(s, 3), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return cardShape = plate(g) }
// Lies in its own xy plane, face toward +z.
export class Card {
  constructor(n = -1) { const id = nextId(); this.group = new THREE.Group(); this.front = mesh(cardGeo(), engrave({ map: cardAtlas(), frame: cell(n), side: THREE.FrontSide, id })); this.back = mesh(cardGeo(), engrave({ map: cardAtlas(), frame: cell(-1), side: THREE.FrontSide, id })); this.back.rotation.y = Math.PI; this.back.position.z = -.0006; this.group.add(this.front, this.back); this.group.userData.card = this; this.n = n }
  set n(v) { this.value = v; if (this.front) this.front.material.uniforms.uFrame.value.set(...cell(v)) } get n() { return this.value }
  set edge(i) { for (const m of [this.front, this.back]) m.material.uniforms.uEdge.value = i } set thick(i) { for (const m of [this.front, this.back]) m.material.uniforms.uThick.value = i }
}

// ---- Chips.
export const CHIP = { r: .024, h: .0072 }
let chipShape
function chipGeo() { if (chipShape) return chipShape; const { r, h } = CHIP, n = 32, white = u => Math.floor(u * 8 + .5) % 2 ? INK.white : 8, ring = (a, b, y, s) => sheet(n, 1, (u, v) => { const t = u * 6.28318, k = a + (b - a) * v; return [Math.cos(t) * r * k, y, Math.sin(t) * r * k, 0, s] })
  const solid = g => { const g2 = g.toNonIndexed(), p = g2.attributes.position, s = g2.attributes.solid; for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, u = (Math.atan2(z, x) / 6.28318 + 1) % 1; for (let j = 0; j < 3; j++) s.setX(i + j, white(u)) } g2.computeVertexNormals(); return g2 }
  const side = solid(sheet(n, 1, (u, v) => { const t = u * 6.28318; return [Math.cos(t) * r, v * h, Math.sin(t) * r, 0, 8] })), top = y => [solid(ring(.76, 1, y, 8)), ring(.68, .76, y, 0), ring(.4, .68, y, 8), ring(.32, .4, y, 0), ring(.24, .32, y, 5), ring(0, .24, y, 0)]
  return chipShape = merge([side, ...top(h), ...top(0)]) }
export class Chips { // one colour of chip, many at once
  constructor(a, max = 60, k = 1) { this.mesh = new THREE.InstancedMesh(chipGeo(), engrave({ a, edge: 1, id: nextId(8) }), max); this.mesh.frustumCulled = false; this.mesh.layers.enable(1); this.mesh.count = 0; this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(k, k, k) }
  begin() { this.mesh.count = 0 } add(x, y, z, ry = 0, rx = 0, rz = 0) { if (this.mesh.count >= this.mesh.instanceMatrix.count) return; this.mesh.setMatrixAt(this.mesh.count++, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s)) } end() { this.mesh.instanceMatrix.needsUpdate = true }
}
export const CHIP_INKS = [INK.blue, INK.pink, INK.gold, INK.violet]
export class Bank { constructor(scene, max, k = 1) { this.k = k; this.kinds = CHIP_INKS.map(i => new Chips(i, max, k)); for (const k of this.kinds) scene.add(k.mesh) } begin() { this.kinds.forEach(k => k.begin()) } end() { this.kinds.forEach(k => k.end()) }
  add(kind, ...at) { this.kinds[kind].add(...at) }
  stack(kind, n, x, z, seed = 1, y = 0) { const r = dice(seed * 77 + kind); for (let i = 0; i < n; i++) this.kinds[kind].add(x + (r() - .5) * .004, y + i * CHIP.h * this.k, z + (r() - .5) * .004, r() * 6.28) } }

// ---- The table.
export function table({ r = 1, sigil = 'wheel' } = {}) {
  const g = new THREE.Group(), felt = sheet(96, 14, (u, v) => { const t = u * 6.28318, k = Math.sqrt(v) * r; return [Math.cos(t) * k, 0, Math.sin(t) * k, Math.sin(t) * k] }, { wrap: true }); const f = mesh(felt, engrave({ a: INK.green, b: INK.green, tone: .4, bias: -.015, wave: .009, fine: .44, edge: 1 })); f.material.uniforms.uRimOn = { value: .0 }; g.add(f)
  const line = (a, b, y) => mesh(sheet(120, 1, (u, v) => { const t = u * 6.28318, k = a + (b - a) * v; return [Math.cos(t) * k, y, Math.sin(t) * k, 0, INK.green] }, { wrap: true }), engrave({ edge: 0 }), false); g.add(line(r * .8, r * .804, .0007))
  const rim = sheet(120, 14, (u, v) => { const t = u * 6.28318, a = v * 6.28318, k = r + .045 + Math.cos(a) * .058; return [Math.cos(t) * k, .004 + Math.sin(a) * .036, Math.sin(t) * k, u * 7.2 + v * .18] }, { wrap: true }); g.add(mesh(rim, engrave({ a: INK.green, b: INK.blue, thick: 1, tone: .5, wave: .004, fine: .6 })))
  const under = lathe([[r * .22, -.9], [r * .12, -.6], [r * .16, -.3], [r * .9, -.12], [r * 1.05, -.035]], 48); g.add(mesh(under, engrave({ a: INK.green, b: INK.blue, tone: .25 })))
  if (sigil) { const m = canvasMap(1024, 1024, c => { c.fillStyle = C[1]; drawThorns(c, SIGILS[sigil], 60, 60, 904) }), s = mesh(plate(new THREE.PlaneGeometry(r * .92, r * .92)), engrave({ map: m, edge: 0, flat: 1, clear: true }), false); s.rotation.x = -Math.PI / 2; s.position.y = .0009; g.sigil = s; s.material.polygonOffset = true; s.material.polygonOffsetFactor = -2; s.material.polygonOffsetUnits = -2 } return g
}

// ---- Glass, bottle, lamp, ashtray.
const pour = seed => canvasMap(256, 256, (g, w, h) => { const r = dice(seed); g.fillStyle = C[0]; g.fillRect(0, 0, w, h); g.fillStyle = C[4]; g.fillRect(0, h * .42, w, 4); for (let i = 0; i < 17; i++) { const x = i * w / 17 + r() * 5, k = 3 + r() * 6; g.beginPath(); const y0 = h * (.44 + r() * .05), L = []; for (let j = 0; j <= 8; j++) { const y = y0 + (h - y0) * j / 8, q = x + Math.sin(j * 1.3 + r() * 1.5) * 4, t = k * (.5 + r() * .8); L.push([q, y, t]) } L.forEach(([a, b, t], j) => g[j ? 'lineTo' : 'moveTo'](a - t / 2, b)); L.reverse().forEach(([a, b, t]) => g.lineTo(a + t, b)); g.fill() } })
export function glass(h = .1, r = .038, seed = 3) { const g = new THREE.Group(), side = sheet(30, 6, (u, v) => { const t = u * 6.28318; return [Math.cos(t) * r * (.93 + v * .09), v * h, Math.sin(t) * r * (.93 + v * .09), v * h] }); const uv = side.attributes.uv; { let i = 0; for (let j = 0; j <= 6; j++) for (let k = 0; k <= 30; k++) uv.setXY(i++, k / 30, j / 6 * .92 + .02) } g.add(mesh(side, engrave({ map: pour(seed), edge: 3, thick: 0 })))
  const lip = lathe([[r * .96, h * .985], [r * 1.04, h * .985], [r * 1.04, h * 1.02], [r * .96, h * 1.02], [r * .96, h * .985]], 30, { solid: INK.green }); g.add(mesh(lip, engrave({ edge: 1 }))); g.glint = glint(h * .72, r * 1.03, h * .1); g.add(g.glint); return g }
// Two white bars that always face the viewer.
function glint(h, r, y) { const g = new THREE.Group(), m = (x, w, a) => { const o = mesh(plate(new THREE.PlaneGeometry(w, h * a), undefined, { solid: INK.white }), engrave({ edge: 0 }), false); o.position.set(x, y + h / 2 + h * (1 - a) * .3, Math.sqrt(Math.max(0, r * r - x * x)) + .002); return o }; g.add(m(r * .36, r * .2, 1), m(r * .68, r * .08, .72)); g.userData.face = true; return g }
export function bottle(seed = 5) {
  const g = new THREE.Group(), n = 8, pts = [[.046, 0], [.05, .006], [.05, .15], [.044, .176], [.021, .2], [.018, .232], [.024, .235], [.024, .252], [.018, .256]], body = lathe(pts, 24, { hatch: (x, y) => y }); g.add(mesh(body, engrave({ a: INK.blue, b: INK.blue, edge: 1, thick: 1, tone: .28, bias: -.05 })))
  const wrap = sheet(30, 1, (u, v) => { const t = u * 6.28318; return [Math.cos(t) * .0508, .008 + v * .142, Math.sin(t) * .0508, 0] }); { const uv = wrap.attributes.uv; for (let j = 0, i = 0; j < 2; j++) for (let k = 0; k <= 30; k++) uv.setXY(i++, k / 30, j) } g.add(mesh(wrap, engrave({ map: pour(seed), edge: 3 }))); g.add(mesh(put(lathe([[.0, 0], [.022, 0], [.024, .02], [.02, .03], [0, .032]], 20), 0, .256, 0), engrave({ a: INK.blue, tone: .9, thick: 1 }))); g.glint = glint(.12, .0512, .016); g.add(g.glint); return g }
export function lamp() {
  const g = new THREE.Group(), dome = lathe([[.021, .19], [.03, .186], [.034, .165], [.03, .15], [.05, .142], [.105, .124], [.158, .09], [.192, .044], [.2, .006], [.204, 0]].reverse(), 56); g.add(mesh(dome, engrave({ a: INK.green, b: INK.green, thick: 1, tone: .9, bias: .26 })))
  const inner = sheet(56, 3, (u, v) => { const t = u * 6.28318, r = .2 - v * .13; return [Math.cos(t) * r, v * .07 - .001, Math.sin(t) * r, 0, Math.floor(u * 28) % 2 ? 0 : INK.gold] }).toNonIndexed(); { const s = inner.attributes.solid; for (let i = 0; i < s.count; i += 3) { const v = Math.min(s.getX(i), s.getX(i + 1), s.getX(i + 2)); for (let j = 0; j < 3; j++) s.setX(i + j, v) } } g.stripes = mesh(inner, engrave({ edge: 1 }), false); g.add(g.stripes)
  g.bulb = mesh(plate(new THREE.SphereGeometry(.034, 18, 12), undefined, { solid: INK.white }), engrave({ edge: 1 }), false); g.bulb.position.y = .0; g.add(g.bulb); const cord = mesh(lathe([[.004, .19], [.004, 2]], 6), engrave({ a: 1, tone: .2 }), false); g.add(cord); return g }
export function ashtray() { const g = new THREE.Group(); g.add(mesh(lathe([[0, .004], [.04, .004], [.046, .016], [.056, .02], [.06, .012], [.058, 0], [0, 0]], 32), engrave({ a: 1, b: 3, tone: .5 }))); return g }
export function cigar(len = .11, r = .0085, holder = false) { const g = new THREE.Group(); if (holder) { g.add(mesh(put(lathe([[.0022, 0], [.0034, .02], [.0028, .12], [.0052, .15], [.0055, .165]], 10), 0, 0, 0, Math.PI / 2), engrave({ a: INK.gold, tone: 1.4, bias: .3 }))); g.add(mesh(put(lathe([[.0048, 0], [.0048, .05], [0, .05]], 10, { solid: INK.white }), 0, 0, .165, Math.PI / 2), engrave({}))) } else g.add(mesh(put(lathe([[r * .5, 0], [r * .85, .01], [r, .03], [r, len], [0, len]], 14), 0, 0, 0, Math.PI / 2), engrave({ a: INK.gold, b: INK.gold, tone: .9 })))
  g.tip = holder ? .216 : len + .003; g.ember = mesh(plate(new THREE.SphereGeometry(holder ? .0062 : r * 1.12, 10, 8), undefined, { solid: INK.gold }), engrave({ edge: 0 }), false); g.ember.position.z = g.tip; g.add(g.ember); return g }

// ---- The house computer: MEJALISM CORP.
export function computer() {
  const g = new THREE.Group(), body = [block(.34, .27, .26, .02, { part: 0 }), put(block(.38, .07, .32, .012, { part: 2 }), 0, -.172, .02), put(block(.2, .18, .1, .03, { part: 4 }), 0, .0, -.16)]
  for (let i = 0; i < 7; i++) body.push(put(block(.004, .002, .14, .001, { part: 5 + i % 2, solid: INK.green }), 0, 0, 0)); g.add(mesh(merge(body.slice(0, 3)), engrave({ a: INK.green, b: INK.blue, thick: 1, tone: .62, id: nextId(8) })))
  const bez = sheet(40, 5, (u, v) => { const t = u * 6.28318, sx = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** .42, sy = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** .42, k = 1 - v * .16; return [sx * .142 * k, .018 + sy * .1 * k, .15 - v * .017, v * .05 + t * .01] }, { wrap: true }); g.add(mesh(bez, engrave({ a: INK.green, b: INK.blue, tone: .5 })))
  g.screen = canvasMap(320, 224); const face = plate(new THREE.PlaneGeometry(.246, .172, 12, 10)); { const p = face.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .123, y = p.getY(i) / .086; p.setZ(i, .006 * (1 - x * x * .5 - y * y * .5)) } } const s = mesh(face, engrave({ map: g.screen, edge: 0 }), false); s.position.set(0, .018, .133); g.add(s); g.face = s
  const name = canvasMap(512, 64, (c, w, h) => { c.fillStyle = C[0]; c.fillRect(0, 0, w, h); c.fillStyle = C[5]; c.font = '44px "Departure Mono", monospace'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('MEJALISM CORP', w / 2, h / 2 + 2) }), tag = mesh(plate(new THREE.PlaneGeometry(.27, .034)), engrave({ map: name, edge: 1 }), false); tag.position.set(-.04, -.17, .1815); g.add(tag)
  const bits = [put(block(.05, .008, .006, .002, { solid: 0 }), .145, -.158, .181), put(plate(new THREE.SphereGeometry(.005, 8, 6), undefined, { solid: INK.pink, part: 3 }), .15, -.182, .182)]; g.add(mesh(merge(bits), engrave({ edge: 1 }))); g.led = null
  const keys = [put(block(.36, .02, .14, .008, { part: 0 }), 0, 0, 0)]; let n = 1; for (let r = 0; r < 4; r++) for (let c = 0; c < 12 - (r === 3 ? 6 : 0); c++) { const wide = r === 3 && c === 2; if (r === 3 && c > 2 && c < 5 && !wide) { if (c === 3) continue } keys.push(put(block(wide ? .13 : .022, .012, .022, .004, { part: 1 + n++ % 9, seg: 1 }), wide ? 0 : r === 3 ? [-.15, -.115, 0, 0, .115, .15][c] : -.15 + c * .0272, .013, -.046 + r * .029)) } g.keys = mesh(merge(keys), engrave({ a: INK.green, b: INK.blue, tone: .5, id: nextId(12) })); g.keys.position.set(0, -.196, .3); g.keys.rotation.x = .05; g.add(g.keys)
  return g
}
// ---- Out of the window: a tower like the one in the old films, and its neighbours.
export function skyline({ tower = -1.9, seed = 4, y = -3 } = {}) {
  const g = new THREE.Group(), r = dice(seed), box = (x, y, z, w, h, d, cols, rows, lit, edge = 1) => { const b = plate(new THREE.BoxGeometry(w, h, d), (X, Y) => Y, { solid: 0 }), o = mesh(b, engrave({ edge, windows: [cols, rows, r() * 40, lit] }), false); o.position.set(x, y + h / 2, z); g.add(o); return o }
  const T = tower, z = -9; box(T, -4, z, 1.75, 5.2, .8, 26, 74, .1); box(T, 1.2, z, 1.35, 1.05, .7, 20, 15, .08); box(T, 2.25, z, 1.0, .95, .6, 15, 14, .08); box(T, 3.2, z, .66, .5, .5, 10, 7, .08); box(T, 3.7, z, .4, .26, .4, 6, 4, .1); box(T, 3.96, z, .2, .2, .3, 2, 2, 2); const spire = mesh(put(lathe([[.05, 0], [.036, .16], [.01, .4], [0, .8]], 8, { solid: INK.green }), T, 4.14, z), engrave({ edge: 0 }), false); g.add(spire)
  for (let i = 0; i < 24; i++) { const w = .75 + r() * .9, h = 4.5 + r() * r() * 1.9, x = -9.5 + i * .83 + r() * .3, k = -10.4 - (i % 3) * .8; if (Math.abs(x - T * 1.2) < 1.1) continue; box(x, -4, k, w, h, .6, Math.round(w * 12), Math.round(h * 11), .9 - r() * .06, i % 3 ? 1 : 0) } g.position.y = y; return g
}
export function column(h = 3.4, side = 1) { const list = [put(block(.62, .16, .4, .01), 0, h, 0), put(block(.52, .1, .34, .01, { part: 1 }), 0, h - .13, 0), put(block(.44, h, .28, .01, { part: 2 }), 0, h / 2 - .15, 0)]; for (let i = 0; i < 5; i++) list.push(put(block(.035, h - .5, .03, .006, { part: 3 + i % 2 }), -.15 + i * .075, h / 2 - .2, .145)); return mesh(merge(list), engrave({ a: INK.green, b: INK.blue, tone: .16, bias: -.04, id: nextId(6) }), false) }
export { thorns }
