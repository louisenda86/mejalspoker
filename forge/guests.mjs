// The three guests: living people, tall. Juno has a ponytail, Coco square curls, Hana long straight hair with a fringe. `node forge/bake.mjs guests` writes models/guests.*
import { ellipsoid as E, cone as C, field, mesh, smax, smin, clamp, mix } from './sdf.mjs'
const both = fn => [fn(1), fn(-1)], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l) }, dist = (a, b) => Math.hypot(...sub(a, b))
const along = (a, b, start) => { const d = norm(sub(b, a)); return (x, y, z) => start - dot([x - a[0], y - a[1], z - a[2]], d) }

// ---- A head. Origin in the middle, eyes at y 0, face toward +z. `w` widens the jaw, `lip` fills the mouth.
const curve = (x, y, z) => y - z * .22 + x * .04, P = (d, k = .02) => ({ d, k, h: curve })
const cranium = [P(E(0, .036, -.02, .073, .08, .09)), P(E(0, .046, .03, .06, .052, .054), .03)]
const headParts = ({ jaw = 1, lip = 1, nose = 1, bridge = 0, cheek = 1 } = {}) => [
  ...cranium, P(E(0, -.02, .034, .056, .06, .05), .03), P(E(0, -.055, .05, .036 * jaw, .042, .036), .03),
  ...both(s => P(C([s * .057 * jaw, -.052, -.002], [s * .02 * jaw, -.1, .056], .012, .0115), .034)), P(E(0, -.1015, .067, .015 * jaw, .0115, .0125), .022),
  ...both(s => P(E(s * .043, -.024 - (cheek - 1) * .02, .052, .02 * cheek, .015 * cheek, .02 * cheek), .022)), ...both(s => P(C([s * .013, .0205, .083], [s * .048, .021, .058], .0075, .006), .016)),
  ...both(s => ({ ...P(E(s * .031, .002, .1, .0185, .0105, .0165), .013), cut: 1 })), ...both(s => P(E(s * .0305, -.0005, .0735, .0142, .0118, .0118), .006)),
  P(C([0, .014, .0835 - bridge], [0, -.024, .1005 - bridge], .0052, .0056 * nose), .012), P(E(0, -.0295, .1035 - bridge * .8, .0072 * nose, .0062, .0075), .008), ...both(s => P(E(s * .0088 * nose, -.0335, .0945, .0048, .0044, .0062), .005)),
  P(E(0, -.062, .076, .023, .02, .0165), .016), ...both(s => P(C([s * .003, -.0585, .0935], [s * .0165, -.0625, .0845], .0045 * lip, .0022), .005)), P(C([-.0085, -.0695, .0915], [.0085, -.0695, .0915], .0055 * lip), .006),
  ...both(s => P(E(s * .0735, -.004, -.012, .0065, .02, .0125, s * -.12), .006)),
  P(C([0, -.05, -.022], [0, -.215, -.03], .037, .036), .024),
]
const HEAD = { lo: [-.09, -.2, -.125], hi: [.09, .13, .125], step: .0028, ao: .022 }
const plain = f => (x, y, z) => ({ ...f.near(x, y, z), a: 0, b: 0, wb: 0 })
const juno = field(headParts({ jaw: .96, lip: 1 })), coco = field(headParts({ jaw: 1.03, lip: 1.22, nose: 1.14 })), hana = field(headParts({ jaw: .92, lip: 1.08, nose: .96, bridge: .0035, cheek: 1.12 })), dome = field(cranium)

// ---- Hair pulled back. Strands run from the hairline to where the tail is tied.
export const ROOT = [0, .098, -.088]
const mid = [0, .03, -.018], axis = norm(sub(ROOT, mid)), side = [0, axis[2], -axis[1]]
const strand = (x, y, z) => Math.atan2(Math.abs(x), dot(sub([x, y, z], mid), side)) * .082
const hairline = (x, y, z) => { const a = Math.abs(x); return -(y * .72 - z * .69 + .0095 - .010 * Math.exp(-(((a - .052) / .012) ** 2)) + (z < 0 ? .022 * clamp(-z / .05) : 0) + a * .06) }
const cap = (x, y, z) => { const lift = .0065 + .0012 * Math.cos(strand(x, y, z) * 620) * clamp((z + .1) * 12); return smax(dome(x, y, z) - lift, hairline(x, y, z), .006) }

// ---- Square curls: a box of hair, cut blunt, every curl a small dome with rings on it.
const hash = (i, j, k, n) => { let h = Math.imul(i * 374761393 + j * 668265263 + k * 1274126177 + n * 1103515245, 1); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const CELL = .034
const curl = (x, y, z) => { const i0 = Math.floor(x / CELL), j0 = Math.floor(y / CELL), k0 = Math.floor(z / CELL); let best = 9, two = 9, id = 0; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let k = k0 - 1; k <= k0 + 1; k++) { const d = Math.hypot((i + .2 + .6 * hash(i, j, k, 1)) * CELL - x, (j + .2 + .6 * hash(i, j, k, 2)) * CELL - y, (k + .2 + .6 * hash(i, j, k, 3)) * CELL - z); if (d < best) { two = best; best = d; id = hash(i, j, k, 4) } else if (d < two) two = d } return [best, two, id] }
const soft = (x, y, z) => { const wide = mix(.134, .15, clamp((.1 - y) / .24)), a = Math.abs(x) - wide + .045, b = Math.abs(y + .012) - .142 + .035, c = Math.abs(z + .022) - .112 + .06; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - .045 + (.045 - .035) * 0 }
const face = E(0, -.026, .112, .0745, .1, .092), throat = E(0, -.155, .07, .075, .085, .11)
const boxHair = (x, y, z) => { const open = smax(soft(x, y, z), -Math.min(face(x, y, z), throat(x, y, z)), .014); if (open > .04) return open; const [a, b] = curl(x, y, z); return open - .0135 * (1 - (a / (CELL * .74)) ** 2) + .005 * clamp(1 - (b - a) / .006) }

// ---- Straight hair with a fringe, cut to the jaw here; longer panels hang from it and move.
const fall = (x, y, z) => Math.atan2(Math.abs(x), z + .02) * .085
const straight = (x, y, z) => { const drop = Math.max(Math.hypot(x / .0835, (z + .022) / .1) - 1, 0) * .08 + Math.min(Math.hypot(x / .0835, (z + .022) / .1) - 1, 0) * .08, tall = Math.max(y - .04, -.15 - y), body = smin(dome(x, y, z) - .0125, Math.max(drop, tall), .03) - .0011 * Math.cos(fall(x, y, z) * 560), a = Math.abs(x)
  const open = Math.max(a - .0555 - clamp((-.02 - y) / .1) * .006 + clamp((y - .01) / .03) * .006, y - .0335 - a * a * 1.6 + .0012 * Math.cos(x * 900), .012 - clamp((-.055 - y) / .045) * .085 - z); return smax(body, -open, .006) }
// ---- The figure: standing, long legs and arms, a small waist. Origin between the hips. Bones as in cast.mjs.
export const FIGURE = { shoulder: [[.146, .536, -.014], [-.146, .536, -.014]], elbow: [[.252, .298, .06], [-.252, .298, .06]], wrist: [[.168, .222, .28], [-.168, .222, .28]], neck: [0, .692, -.002] }
const slab = (x, y, z) => y + x * .1 - z * .12
const parts = () => { const F = FIGURE, list = [
  { d: E(0, -.03, -.008, .184, .128, .114), k: .07, bone: 0, h: slab }, ...both(s => ({ d: E(s * .08, -.05, -.056, .1, .106, .092), k: .05, bone: 0, h: slab })), { d: E(0, .108, .008, .098, .12, .076), k: .08, bone: 0, h: slab },
  { d: E(0, .222, .002, .074, .1, .064), k: .07, bone: 1, h: slab }, { d: E(0, .375, -.008, .113, .145, .086), k: .07, bone: 1, h: slab }, ...both(s => ({ d: E(s * .06, .41, .06, .064, .062, .058), k: .036, bone: 1, h: slab })),
  { d: C([-.135, .536, -.016], [.135, .536, -.016], .036), k: .05, bone: 1, h: slab }, { d: C([0, .53, -.02], [0, .6, -.018], .066, .04), k: .05, bone: 1, h: slab }, ...both(s => ({ d: C([s * .02, .604, -.02], [s * .138, .546, -.018], .026, .03), k: .035, bone: 1, h: slab })), { d: C([0, .58, -.018], [0, .7, -.006], .037, .035), k: .03, bone: 1, h: slab },
  ...both(s => ({ d: C([s * .014, .549, .043], [s * .118, .56, .012], .007, .0055), k: .016, bone: 1, h: slab })),
  ...both(s => ({ d: C([s * .08, -.09, 0], [s * .062, -.53, .018], .106, .058), k: .06, bone: 0, h: slab })), ...both(s => ({ d: C([s * .062, -.53, .018], [s * .055, -.98, -.01], .056, .034), k: .04, bone: 0, h: slab })) ]
  for (const i of [0, 1]) { const [a, b, c] = [F.shoulder[i], F.elbow[i], F.wrist[i]], u = dist(a, b); list.push({ d: C(a, b, .039, .031), k: .02, bone: 2 + i * 2, h: along(a, b, a[1]) }, { d: C(b, c, .031, .0215), k: .02, bone: 3 + i * 2, h: along(b, c, a[1] - u) }) } return list }
const all = parts(), body = field(all), torso = field(all.filter(p => p.bone < 2)), arms = field(all.filter(p => p.bone > 1))
const skirt = (x, y, z) => { const t = clamp((-.56 - y) / .44), a = Math.atan2(z, x), r = mix(.1, .088, clamp((-.3 - y) / .25)) + t * t * .15 + (Math.cos(a * 8 + y * 2) * .012 + Math.cos(a * 5) * .008) * t; return Math.max(Math.hypot(x, z * 1.12 - .004) - r, y + .3, -1 - y) * .8 }
const cloth = (x, y, z) => smin(torso(x, y, z), skirt(x, y, z), .07) - .006
const near = (x, y, z) => ({ ...torso.near(x, y, z), h: slab(x, y, z) })
// A halter that closes at the throat, and a wide neckline worn off the shoulder.
const halterTop = (x, y, z) => .632 - Math.max(0, Math.abs(x) - .034) * 2.05 - (z < -.02 ? clamp((-.02 - z) / .03) * .16 : 0), wideTop = (x, y, z) => .468 + .012 * Math.exp(-(((Math.abs(x) - .06) / .03) ** 2)) - Math.max(0, Math.abs(x) - .085) * 1.1 - (z < 0 ? .01 : 0)
const oneTop = (x, y, z) => .466 + .008 * Math.exp(-(((Math.abs(x) - .06) / .03) ** 2)) + Math.max(0, x - .005) * 1.12 - Math.max(0, -x - .085) * 1.1 - (z < 0 && x < 0 ? .01 : 0)
const single = (x, y, z) => smax(cloth(x, y, z), (y - oneTop(x, y, z)) * .7, .004)
const halter = (x, y, z) => smax(cloth(x, y, z), (y - halterTop(x, y, z)) * .5, .004), bardot = (x, y, z) => smax(cloth(x, y, z), y - wideTop(x, y, z), .004)
const band = (x, y, z) => smax(body(x, y, z) - .0125, Math.max(y - .468, .4 - y - Math.abs(x) * .05), .006)
const DRESS = { lo: [-.25, -1.01, -.24], hi: [.25, .66, .24], step: .0094, near, ao: .05 }, SKIN = top => ({ lo: [-.33, .16, -.14], hi: [.33, .72, .32], step: .0062, near: (x, y, z) => body.near(x, y, z, .025), keep: p => arms(...p) < .004 || p[1] > top(...p) - .02, ao: .035 })
export const jobs = [
  () => mesh('juno', juno, { ...HEAD, near: plain(juno), keep: p => cap(...p) > -.006 }), () => mesh('coco', coco, { ...HEAD, near: plain(coco), keep: p => boxHair(...p) > -.012 }),
  () => mesh('juno-hair', cap, { lo: [-.095, -.09, -.13], hi: [.095, .14, .1], step: .0032, near: (x, y, z) => ({ h: strand(x, y, z), a: 0, b: 0, wb: 0 }), ao: .012 }),
  () => mesh('coco-hair', boxHair, { lo: [-.175, -.185, -.165], hi: [.175, .165, .12], step: .0047, near: (x, y, z) => { const [a, , id] = curl(x, y, z); return { h: a * 1.25 + id * .02, a: 0, b: 0, wb: 0 } }, ao: .02 }),
  () => mesh('hana', hana, { ...HEAD, near: plain(hana), keep: p => straight(...p) > -.008 }), () => mesh('hana-hair', straight, { lo: [-.115, -.17, -.145], hi: [.115, .145, .12], step: .0034, near: (x, y, z) => ({ h: fall(x, y, z), a: 0, b: 0, wb: 0 }), ao: .012 }), () => mesh('hana-dress', single, DRESS), () => mesh('hana-skin', body, SKIN(oneTop)),
  () => mesh('juno-dress', halter, DRESS), () => mesh('coco-dress', bardot, DRESS), () => mesh('coco-band', band, { lo: [-.26, .36, -.12], hi: [.26, .52, .16], step: .006, near: (x, y, z) => ({ ...body.near(x, y, z, .025), h: y * 1.3 }), ao: .02 }),
  () => mesh('juno-skin', body, SKIN(halterTop)), () => mesh('coco-skin', body, SKIN(wideTop)),
]
