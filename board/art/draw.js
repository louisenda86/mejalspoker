// A small drawing kit for playing cards. Everything returns SVG text. A card is 500 x 780.
export const W = 500, H = 780
const n = v => +v.toFixed(1); let uid = 0
export const dice = (s = 7) => () => (s = s * 16807 % 2147483647) / 2147483647
export const lerp = (a, b, t) => a + (b - a) * t
// A smooth line through points. [x, y, 1] is a sharp corner.
export function curve(p, closed = false) {
  const L = p.length, get = i => closed ? p[(i + L) % L] : p[Math.max(0, Math.min(L - 1, i))], tan = i => { const a = get(i - 1), b = get(i + 1), c = get(i); if (c[2]) return null; const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l] }
  let d = `M${n(p[0][0])} ${n(p[0][1])}`; for (let i = 0; i < (closed ? L : L - 1); i++) { const a = get(i), b = get(i + 1), k = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.9, u = tan(i) || [(b[0] - a[0]) / k / 2.9, (b[1] - a[1]) / k / 2.9], v = tan(i + 1) || [(b[0] - a[0]) / k / 2.9, (b[1] - a[1]) / k / 2.9]; d += `C${n(a[0] + u[0] * k)} ${n(a[1] + u[1] * k)} ${n(b[0] - v[0] * k)} ${n(b[1] - v[1] * k)} ${n(b[0])} ${n(b[1])}` } return d + (closed ? 'Z' : '')
}
export const blob = p => curve(p, true)
export const poly = (p, closed = true) => 'M' + p.map(q => n(q[0]) + ' ' + n(q[1])).join('L') + (closed ? 'Z' : '')
// The same smooth line as a list of points.
export function walk(p, steps = 10) {
  const L = p.length, o = [], tan = i => { const c = p[i], a = p[Math.max(0, i - 1)], b = p[Math.min(L - 1, i + 1)]; if (c[2]) return null; const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l] }
  for (let i = 0; i < L - 1; i++) { const a = p[i], b = p[i + 1], k = Math.hypot(b[0] - a[0], b[1] - a[1]), u = tan(i) || [(b[0] - a[0]) / k, (b[1] - a[1]) / k], v = tan(i + 1) || [(b[0] - a[0]) / k, (b[1] - a[1]) / k]; for (let s = 0; s < steps; s++) { const t = s / steps, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2]; o.push([h[0] * a[0] + h[1] * u[0] * k + h[2] * b[0] + h[3] * v[0] * k, h[0] * a[1] + h[1] * u[1] * k + h[2] * b[1] + h[3] * v[1] * k, i + t]) } } o.push([p[L - 1][0], p[L - 1][1], L - 1]); return o
}
function ribbon(q, wide) { const A = [], B = []; q.forEach((c, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, w = wide(i / (q.length - 1), c) / 2; A.push([c[0] - y / l * w, c[1] + x / l * w]); B.unshift([c[0] + y / l * w, c[1] - x / l * w]) }); return [A, B] }
// An ink stroke: thin at the ends, w in the middle. a and b say how thick the two ends are, 0 to 1.
export const ink = (p, w = 4, a = .15, b = .1) => { const [A, B] = ribbon(walk(p), t => w * (t < .5 ? a + (1 - a) * Math.sin(t * Math.PI) ** .8 : b + (1 - b) * Math.sin(t * Math.PI) ** .8)); return poly([...A, ...B]) }
// A limb, a finger, a stick: points [x, y, width], round ends.
export function limb(p) { const q = walk(p.map(c => [c[0], c[1]]), 8), w = q.map(c => { const i = Math.min(p.length - 2, Math.floor(c[2])), f = c[2] - i; return lerp(p[i][2], p[i + 1][2], f * f * (3 - 2 * f)) }), [A, B] = ribbon(q, (t) => w[Math.round(t * (q.length - 1))]), cap = (c, d, r, s) => { const o = [], a0 = Math.atan2(d[1], d[0]); for (let k = 1; k < 7; k++) { const a = a0 + s * (-Math.PI / 2 + k / 7 * Math.PI); o.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]) } return o }
  const e = q.at(-1), e0 = q.at(-2), s = q[0], s1 = q[1]; return poly([...A, ...cap(e, [e[0] - e0[0], e[1] - e0[1]], w.at(-1) / 2, -1), ...B, ...cap(s, [s[0] - s1[0], s[1] - s1[1]], w[0] / 2, -1)]) }
export const oval = (x, y, a, b = a, r = 0) => { const k = r * Math.PI / 180, c = Math.cos(k), s = Math.sin(k), p = [n(x + a * c), n(y + a * s)], q = [n(x - a * c), n(y - a * s)]; return `M${p}A${n(a)} ${n(b)} ${r} 1 1 ${q}A${n(a)} ${n(b)} ${r} 1 1 ${p}Z` }
export const box = (x, y, w, h, r = 0) => r ? `M${n(x + r)} ${n(y)}H${n(x + w - r)}A${r} ${r} 0 0 1 ${n(x + w)} ${n(y + r)}V${n(y + h - r)}A${r} ${r} 0 0 1 ${n(x + w - r)} ${n(y + h)}H${n(x + r)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + h - r)}V${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z` : `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`
export const star = (x, y, k, R, r, a = -90) => poly(Array.from({ length: k * 2 }, (_, i) => { const t = (a + i * 180 / k) * Math.PI / 180, q = i % 2 ? r : R; return [x + Math.cos(t) * q, y + Math.sin(t) * q] }))
// Paint: fill, stroke, line width.
export const F = (d, fill, stroke, w = 3, more = '') => `<path d="${d}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${more}/>`
export const G = (t, ...kids) => `<g transform="${t}">${kids.join('')}</g>`
export const at = (x, y, s, r, ...kids) => G(`translate(${n(x)} ${n(y)}) rotate(${r || 0}) scale(${s})`, ...kids)
export const mirror = (x, ...kids) => G(`translate(${2 * x} 0) scale(-1 1)`, ...kids)
export const clip = (d, ...kids) => { const id = 'c' + uid++; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${kids.join('')}</g>` }
export const fx = (name, ...kids) => `<g filter="url(#${name})">${kids.join('')}</g>`
export const text = (s, x, y, size, font, fill, more = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" text-anchor="middle" ${more}>${s}</text>`
// Fill a shape with a repeated thing. put(x, y, i, rnd) returns SVG.
export const grid = ([x0, y0, x1, y1], dx, dy, put, stagger = true) => { let s = '', i = 0, r = 0; for (let y = y0; y <= y1; y += dy, r++) for (let x = x0 + (stagger && r % 2 ? dx / 2 : 0); x <= x1; x += dx) s += put(x, y, i++); return s }
export const scatter = ([x0, y0, x1, y1], far, put, seed = 3) => { const R = dice(seed), L = []; let s = ''; for (let k = 0; k < 1600; k++) { const x = lerp(x0, x1, R()), y = lerp(y0, y1, R()); if (L.every(p => Math.hypot(p[0] - x, p[1] - y) > far)) { s += put(x, y, L.length, R); L.push([x, y]) } } return s }
// Lines that follow a direction, thick in the shade: the look of a cut block.
export const lines = (d, a, b, k, w, col, more = [.2, .1]) => clip(d, F(Array.from({ length: k }, (_, i) => { const t = i / (k - 1); return ink(a.map((p, j) => [lerp(p[0], b[j][0], t), lerp(p[1], b[j][1], t)]), typeof w === 'function' ? w(t) : w, ...more) }).join(''), col))
export const flower = (x, y, r, petals = 5, turn = 0, fat = .56) => Array.from({ length: petals }, (_, i) => { const a = (turn + i * 360 / petals) * Math.PI / 180; return oval(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .48, r * fat * .68, a * 180 / Math.PI) }).join('')
export const leaf = (x, y, len, wide, a) => { const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), q = (u, v) => [x + u * c - v * s, y + u * s + v * c]; return blob([[...q(0, 0), 1], q(len * .4, wide / 2), [...q(len, 0), 1], q(len * .4, -wide / 2)]) }
export const spiral = (x, y, r, turns = 1.6, a = 0, dir = 1) => Array.from({ length: 22 }, (_, i) => { const t = i / 21, k = a * Math.PI / 180 + dir * t * turns * 6.283; return [x + Math.cos(k) * r * (1 - t * .92), y + Math.sin(k) * r * (1 - t * .92)] })
// Suits, about 100 tall, centred on 0,0.
export const HEART = 'M0 46C-10 26-50 6-50-19C-50-39-35-48-22-48C-10-48-2-40 0-28C2-40 10-48 22-48C35-48 50-39 50-19C50 6 10 26 0 46Z', SPADE = 'M0-50C8-30 48-9 48 16C48 31 37 38 26 38C15 38 7 32 3 23C4 38 9 46 17 50H-17C-9 46-4 38-3 23C-7 32-15 38-26 38C-37 38-48 31-48 16C-48-9-8-30 0-50Z', DIAMOND = 'M0-50Q13-22 37 0Q13 22 0 50Q-13 22-37 0Q-13-22 0-50Z', CLUB = 'M0-50A23 23 0 0 1 20-16A23 23 0 1 1 26 30C15 31 7 25 3 17C4 36 9 46 17 50H-17C-9 46-4 36-3 17C-7 25-15 31-26 30A23 23 0 1 1-20-16A23 23 0 0 1 0-50Z'
export const SUIT = { h: HEART, s: SPADE, d: DIAMOND, c: CLUB }
export const pip = (suit, x, y, size, fill, r = 0, more = '') => `<path d="${SUIT[suit] || suit}" transform="translate(${n(x)} ${n(y)}) rotate(${r}) scale(${n(size) / 100})" fill="${fill}" ${more}/>`
// Two ends of a card: the upper half and the same thing upside down, met along a line through the middle.
export const twin = (top, cut = [[-10, 390], [250, 390], [510, 390]]) => { const c = curve(cut.map(p => [p[0], p[1] + .7])).slice(1), d = `M-10 -10L${c}L510 -10Z`; const half = clip(d, top); return half + G('rotate(180 250 390)', half) }
export const both = s => s + G('rotate(180 250 390)', s)
export const SPOTS = { 1: [[.5, .5]], 7: [[0, 0], [1, 0], [0, .5], [1, .5], [.5, .25], [0, 1], [1, 1]], 10: [[0, 0], [1, 0], [0, .333], [1, .333], [0, .667], [1, .667], [0, 1], [1, 1], [.5, .167], [.5, .833]], 9: [[0, 0], [1, 0], [0, .333], [1, .333], [0, .667], [1, .667], [0, 1], [1, 1], [.5, .5]], 8: [[0, 0], [1, 0], [0, .5], [1, .5], [.5, .25], [.5, .75], [0, 1], [1, 1]], 5: [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]], 4: [[0, 0], [1, 0], [0, 1], [1, 1]], 3: [[.5, 0], [.5, .5], [.5, 1]], 2: [[.5, 0], [.5, 1]], 6: [[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]] }
export const pips = (rank, put, [x0, y0, x1, y1] = [148, 150, 352, 630]) => SPOTS[rank].map(([u, v]) => put(lerp(x0, x1, u), lerp(y0, y1, v), v > .5 ? 180 : 0)).join('')
// Paper and press: filters every deck can use.
export const DEFS = `<defs>
<filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4.5"/></filter>
<filter id="rougher" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="9"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
<filter id="worn" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="3" seed="3" result="t"/><feColorMatrix in="t" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 6.1" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
<filter id="paper" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="5" seed="11"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .22  0 0 0 0 .08  .55 .2 0 0 -.3"/></filter>
<filter id="fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 .2  0 0 0 0 .15  0 0 0 0 .1  0 0 0 .8 -.32"/></filter>
<filter id="film" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .9  0 0 0 1.6 -.86"/></filter>
<filter id="dust" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".16" numOctaves="2" seed="21"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .92  0 0 0 0 .85  0 0 0 14 -10.2"/></filter>
<filter id="soft3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter><filter id="soft8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="8"/></filter><filter id="soft18" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>`
export const sheet = (name, op = 1) => `<rect width="500" height="780" filter="url(#${name})" opacity="${op}"/>`
