// The window behind the table. It is drawn in whole pixels: dotted panes, a price chart, and thoughts being typed.
import { COLOURS as C } from './burin.js'
import { clamp, mix } from './shape.js'
const F = '11px "Departure Mono", monospace', N = 40, STEP = .75 // forty candles are one 30 second loop
const wrap = (x, n) => ((x % n) + n) % n
// Luck as a price: a closed curve, so the loop has no seam. keys: [[time, price], ...]
export function curve(keys, wobble = 3) { const at = t => { t = wrap(t, 30); let i = keys.length - 1; while (i > 0 && keys[i][0] > t) i--; const a = keys[i][0] > t ? [keys.at(-1)[0] - 30, keys.at(-1)[1]] : keys[i], b = keys[i + 1] && keys[i][0] <= t ? keys[i + 1] : keys[i][0] > t ? keys[0] : [keys[0][0] + 30, keys[0][1]], k = clamp((t - a[0]) / (b[0] - a[0] || 1)), s = k * k * (3 - 2 * k); return mix(a[1], b[1], s) + wobble * (Math.sin(t * 2 * Math.PI * 7 / 30) + .6 * Math.sin(t * 2 * Math.PI * 17 / 30 + 1) + .5 * Math.sin(t * 2 * Math.PI * 41 / 30 + 2)) }; return at }
export class Board {
  constructor(press) { this.press = press; this.g = press.board.getContext('2d') }
  clear() { const { g } = this; this.w = this.press.w; this.h = this.press.h; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.w, this.h); g.font = F; g.textBaseline = 'alphabetic'; g.textAlign = 'left' }
  text(s, x, y, ink = 1, size = 1, align = 'left') { const { g } = this; g.fillStyle = C[ink]; g.font = `${11 * size}px "Departure Mono", monospace`; g.textAlign = align; g.fillText(s, Math.round(x), Math.round(y)); g.font = F }
  rect(x, y, w, h, ink) { this.g.fillStyle = C[ink]; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)) }
  dots(x0, y0, x1, y1, ink = 1, gap = 5) { this.g.fillStyle = C[ink]; const v = x0 === x1, a = Math.round(v ? y0 : x0), b = Math.round(v ? y1 : x1), k = Math.round(v ? x0 : y0); for (let i = a; i < b; i += gap) v ? this.g.fillRect(k, i, 1, 2) : this.g.fillRect(i, k, 2, 1) }
  grid(ox, oy, cell = 68) { const x0 = wrap(this.w / 2 + ox, cell), y0 = wrap(oy, cell); for (let x = x0; x < this.w; x += cell) this.dots(x, 0, x, this.h); for (let y = y0; y < this.h * .7; y += cell) this.dots(0, y, this.w, y) }
  // Someone types, waits, and takes it back. lines: { x, y, text, from, to, ink, rate }
  typed(list, t, ox = 0, oy = 0) { for (const l of list) { if (t < l.from || t > l.to) continue; const rate = l.rate || 14, n = Math.min(Math.floor((t - l.from) * rate), Math.floor((l.to - t) * rate * 2.4)); if (n < 0) continue; let left = n; const rows = l.text.split('\n'); let y = l.y; for (const r of rows) { const s = r.slice(0, left); this.text(s, l.x + ox, y + oy, l.ink ?? 1); if (left <= r.length) { if (left < r.length || wrap(t, 1) < .55) this.rect(l.x + ox + left * 7 + 1, y + oy - 9, 6, 11, l.ink ?? 1); break } left -= r.length + 1; y += 15 } } }
  // Candles that crawl left, their average, and the tag with the price now. values(t) gives the price.
  chart(values, t, { x0, x1, y0, y1, lo = 0, hi = 100, gap = 14, name = 'LUCK/USD', notes = [], big = true, fix = 2 }) {
    const Y = p => mix(y1, y0, clamp((p - lo) / (hi - lo))), now = Math.floor(t / STEP), part = t / STEP - now, xr = x1 - 58, g = this.g, n = Math.ceil((xr - x0) / gap) + 1; const price = values(t)
    for (let i = 0; i <= n; i++) { const k = now - i, a = values(k * STEP), b = i ? values((k + 1) * STEP) : price, m = [.25, .5, .75].map(q => values((k + (i ? q : q * part)) * STEP)), top = Math.max(a, b, ...m), low = Math.min(a, b, ...m), x = Math.round(xr - 8 - (i + part) * gap); if (x < x0) break; const up = b >= a, ink = up ? 1 : 2; this.rect(x + 3, Y(top), 1, Math.max(1, Y(low) - Y(top)), ink); const h = Math.max(2, Math.abs(Y(a) - Y(b))), y = Math.min(Y(a), Y(b)); this.rect(x, y, 7, h, ink); if (up && h > 3) this.rect(x + 1, y + 1, 5, h - 2, 0) }
    g.fillStyle = C[4]; for (let x = x0; x < xr; x++) { const q = t - (xr - 8 - x) / gap * STEP; let s = 0; for (let j = 0; j < 7; j++) s += values(q - j * .8); g.fillRect(x, Math.round(Y(s / 7 + (hi - lo) * .035)), 1, 1) }
    const y = Math.round(Y(price)), up = price >= values(t - STEP), ink = up ? 1 : 2; this.dots(x0, y, xr, y, ink, 4); this.rect(xr - 4, y - 3, 7, 7, 4); g.fillStyle = C[ink]; g.beginPath(); g.moveTo(xr + 6, y); g.lineTo(xr + 13, y - 8); g.lineTo(x1, y - 8); g.lineTo(x1, y + 8); g.lineTo(xr + 13, y + 8); g.fill(); this.text(price.toFixed(fix), xr + 17, y + 4, 0)
    for (const [k, s, i] of notes) { const age = wrap(t - k, 30), x = xr - age / STEP * gap; if (x > x0 && age < 28) this.text(s, x, Math.max(y0 + 6, Y(values(k)) - 22), i ?? 1) }
    if (big) { const d = (price / values(t - 6) - 1) * 100, s = `${name}  ${price.toFixed(2)}  `; this.text(s, x1 - 156, y0 - 14, 1); this.text(`${d >= 0 ? '+' : ''}${d.toFixed(1)}%`, x1 - 156 + s.length * 7, y0 - 14, d >= 0 ? 1 : 2) }
  }
}
