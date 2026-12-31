// What every scene shares: a camera with shots, light, things you can point at, and a thirty second clock.
import { THREE, U } from './burin.js'
import { Board } from './board.js'
import { Card } from './props.js'
import { clamp, mix, dice, canvasMap, mesh } from './shape.js'
import { plate, engrave, COLOURS } from './burin.js'
export const LOOP = 30
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
export class Stage {
  constructor(press) { this.press = press; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 16 / 9, .05, 80); this.board = new Board(press); this.spots = []; this.pointer = { x: 0, y: 0, sx: 0, sy: 0, over: null }; this.orbit = { x: 0, y: 0, tx: 0, ty: 0 }; this.now = null; this.room = [0, 0]; this.shot = null; this.ray = new THREE.Raycaster(); this.size = new THREE.Vector2(960, 540); this.pokes = {}; this.say = () => {}; this.glass = new THREE.Group(); this.scene.add(this.glass); this.held = []; this.heldAt = 0; this.quiet = 0; this.hush = 0 }
  add(o) { this.scene.add(o.group && !o.isObject3D ? o.group : o); return o }
  // A spot is a ball you can hover and press: { name, at: () => Vector3, r, act }.
  spot(name, at, r, act, hint) { this.spots.push({ name, at, r, act, hint }) }
  poke(name, t) { this.pokes[name] = t } // when it was last pressed
  since(name, t) { const p = this.pokes[name]; return p === undefined ? 99 : t - p }
  under(x, y) { this.camera.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); let best = null, d = 1e9; for (const s of this.spots) { const c = s.at(); if (!c) continue; const q = this.ray.ray.distanceToPoint(c); if (q < s.r) { const z = c.distanceTo(this.camera.position); if (z < d) { d = z; best = s } } } return best }
  // Pick a shot: { at, to, fov, cover, room } and glide there.
  go(shot, snap = false) { this.shot = shot; if (snap || !this.now) this.now = [...shot.at, ...shot.to, shot.fov, shot.cover ?? .62, 0, 0] }
  film(dt, still = false, t = 0) {
    const s = this.shot, want = [...s.at, ...s.to, s.fov, s.cover ?? .62, this.room[0], this.room[1]], k = still ? 1 : 1 - Math.exp(-dt * 3.4), n = this.now = this.now.map((v, i) => v + (want[i] - v) * k), p = this.pointer, o = this.orbit, c = this.camera
    if (still) { p.sx = .7 * Math.sin(t / LOOP * 6.28318); p.sy = .35 * Math.sin(t / LOOP * 12.56637); o.x = o.y = 0 } else { const q = 1 - Math.exp(-dt * 4); p.sx += (p.x - p.sx) * q; p.sy += (p.y - p.sy) * q; o.x += (o.tx - o.x) * q; o.y += (o.ty - o.y) * q }
    const to = V(n[3], n[4], n[5]), d = V(n[0], n[1], n[2]).sub(to).multiplyScalar(s.push && !this.room[0] && !this.room[1] ? s.push(t) : 1), sph = new THREE.Spherical().setFromVector3(d); sph.theta += -p.sx * .075 + o.x; sph.phi = clamp(sph.phi + p.sy * .04 + o.y, .25, 1.56); c.position.setFromSpherical(sph).add(to); c.up.set(0, 1, 0); c.lookAt(to)
    const a = this.press.w / this.press.h, base = Math.tan(n[6] * Math.PI / 360), fit = base * (16 / 9) * n[7] / a; c.aspect = a; c.fov = Math.atan(Math.max(base, fit, s.high ? base * s.high / (1 - 2 * Math.abs(n[9])) : 0)) * 360 / Math.PI; const W = this.press.w, H = this.press.h; c.setViewOffset(W, H, -n[8] * W, n[9] * H, W, H); c.near = .05; c.far = 80; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.size.set(W, H); this.hold(dt)
  }
  // Cards held up to the glass, in rows. gold: the ones that matter. They sit in the part of the page the words leave free.
  lay(rows = [], gold = []) {
    const now = this.heldAt; for (const h of this.held) if (!h.gone) h.gone = now + h.col * .02
    rows.forEach((row, r) => row.forEach((n, i) => { const card = new Card(n), ink = { value: 1 }; card.group.traverse(o => { if (o.material) { o.material.uniforms.uInk = ink; o.layers.set(0) } }); if (gold.includes(n)) { card.edge = 4; card.thick = 1 } this.glass.add(card.group); this.held.push({ card, row: r, col: i, cols: row.length, rows: rows.length, wide: Math.max(...rows.map(q => q.length)), from: now + .12 + (r * 3 + i) * .06, gold: gold.includes(n) }) })); this.quiet = rows.length ? 1 : 0
  }
  hold(dt) {
    this.heldAt += dt; this.hush += (this.quiet - this.hush) * (1 - Math.exp(-dt * 5)); const now = this.heldAt, c = this.camera, D = .5, hh = Math.tan(c.fov * Math.PI / 360) * D, hw = hh * c.aspect, fw = hw * (1 - 2 * Math.abs(this.room[0])), fh = hh * (this.room[1] ? .86 - 2 * Math.abs(this.room[1]) : 1); this.glass.position.copy(c.position); this.glass.quaternion.copy(c.quaternion)
    this.held = this.held.filter(h => { const w = Math.min(fw * 1.62 / (h.wide * 1.16), fh * 1.25 / h.rows * .7, hh * .42), s = w / .068, a = clamp((now - h.from) / .45), e = 1 - (1 - a) ** 3, b = h.gone ? clamp((now - h.gone) / .3) : 0, g = h.card.group; if (b >= 1) { this.glass.remove(g); h.card.front.material.dispose(); h.card.back.material.dispose(); return false }
      g.position.set((h.col - (h.cols - 1) / 2) * w * 1.16, ((h.rows - 1) / 2 - h.row) * w * 1.62 - (1 - e) * hh * .7 - b * b * hh * 1.6 - (this.room[1] ? hh * .085 : 0) + (h.gold ? w * .1 : 0) + Math.sin(now * 1.3 + h.col * .7) * w * .012, -D - h.col * .0004); g.rotation.set(this.pointer.sy * -.1, (1 - e) * Math.PI + this.pointer.sx * .16, Math.sin(h.col * 2.1 + h.row) * .02 + b * .6); g.scale.setScalar(s); g.visible = a > 0; return true })
  }
  yaw() { return -this.pointer.sx * .075 + this.orbit.x }
  light({ lamp, dir = [0, -1, 0], on = 1, key, keyOn = 0, rim, rimOn = 0 }) { U.uLamp.value.copy(lamp); U.uLampDir.value.set(...dir).normalize(); U.uLampOn.value = on; if (key) U.uKey.value.set(...key).normalize(); U.uKeyOn.value = keyOn; if (rim) U.uRim.value.set(...rim).normalize(); U.uRimOn.value = rimOn }
  draw(extra) { this.press.draw(this.scene, this.camera, extra) }
}
// A hand of cards, held like a fan.
export class Fan { constructor(list, { open = .2, r = .1 } = {}) { this.group = new THREE.Group(); this.cards = list.map(n => { const c = new Card(n); this.group.add(c.group); return c }); this.r = r; this.open = open; this.set(open) } set(open) { const m = (this.cards.length - 1) / 2; this.cards.forEach((c, i) => { const a = (m - i) * open; c.group.position.set(-Math.sin(a) * this.r, Math.cos(a) * this.r - this.r, i * .0022); c.group.rotation.z = a }) } }
// A burst of ink on the glass, with drips.
export function splat(seed, size = 1) { const r = dice(seed), map = canvasMap(384, 512, (g, w) => { g.fillStyle = COLOURS[2]; const cx = w / 2, cy = 170, n = 17, P = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .22, long = 72 + r() * 105, base = 36 + r() * 22, h = .11; P.push([a - h * 1.6, base], [a - h * .3, long * .72], [a, long], [a + h * .3, long * .7], [a + h * 1.5, base - 6]); if (r() > .35) { g.beginPath(); const q = long * (1.12 + r() * .3), s = 2 + r() * 6; g.ellipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q * .92, s * 1.7, s, a, 0, 7); g.fill() } } g.beginPath(); P.forEach(([a, d], i) => g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * d, cy + Math.sin(a) * d * .92)); g.fill(); g.beginPath(); g.ellipse(cx, cy, 52, 46, 0, 0, 7); g.fill() }), drip = canvasMap(384, 512), o = new THREE.Group(), p = plate(new THREE.PlaneGeometry(size, size * 1.333)); const m = mesh(p, engrave({ map, edge: 0, flat: 1, clear: true }), false); o.add(m)
  const drops = Array.from({ length: 7 }, () => { const d = mesh(plate(new THREE.PlaneGeometry(1, 1), undefined, { solid: 2 }), engrave({ edge: 0 }), false), x = (r() - .5) * size * .42, w = size * (.008 + r() * .014), l = size * (.12 + r() * .42), y = size * (.1 + r() * .12); o.add(d); return { d, x, w, l, y } })
  o.grow = (k, run) => { o.visible = k > .01; m.scale.setScalar(Math.max(.01, k)); for (const { d, x, w, l, y } of drops) { const q = Math.max(.001, l * run); d.visible = run > .02; d.scale.set(w, q, 1); d.position.set(x * k, y - q / 2, .002) } }; o.grow(0, 0); return o }
export { V }
