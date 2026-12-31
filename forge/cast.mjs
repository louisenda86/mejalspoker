// The cast. Run `node forge/bake.mjs` to write models/cast.txt and models/cast.json.
import { ellipsoid as E, cone as C, box, field, mesh, poly, smax, smin, clamp } from './sdf.mjs'
const both = fn => [fn(1), fn(-1)], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l) }
// Hatch lines run around a limb, counted from where it starts.
const along = (a, b, start) => { const d = norm(sub(b, a)); return (x, y, z) => start - dot([x - a[0], y - a[1], z - a[2]], d) }
const dist = (a, b) => Math.hypot(...sub(a, b))

// ---- Skull. Origin in the middle of the head, face toward +z.
const bone = (d, k = .02, h) => ({ d, k, h: h || ((x, y, z) => y - z * .28 + x * .05) })
function skullParts(fine = 1) {
  return [
    bone(E(0, .03, -.018, .074, .078, .094)), bone(E(0, .036, .038, .06, .052, .052), .03), bone(E(0, .02, -.062, .062, .058, .052), .03),
    bone(E(0, -.042, .05, .042 * fine, .046, .042), .03), bone(E(0, -.012, .062, .05, .03, .03), .025),
    ...both(s => bone(E(s * .05 * fine, -.028, .055, .02, .014, .022, s * -.3), .018)), ...both(s => bone(C([s * .058 * fine, -.027, .044], [s * .07, -.022, -.012], .0075, .006), .01)),
    ...both(s => bone(C([s * .012, .018, .092], [s * .05, .02, .07], .0085, .007), .014)), bone(C([0, .012, .094], [0, -.022, .1], .007, .0055), .012),
    bone(E(0, -.074, .062, .032 * fine, .018, .032), .014), ...both(s => bone(E(s * .058, -.03, -.03, .016, .024, .02), .02)),
    ...both(s => ({ ...bone(E(s * .0315 * (fine * .3 + .7), -.004, .09, .0205, .0185, .034, s * -.18), .009), cut: 1 })),
    ...both(s => ({ ...bone(E(s * .0075, -.04, .102, .0072, .0165, .024, s * -.34), .006), cut: 1 })),
    ...both(s => ({ ...bone(E(s * .088, .008, .03, .017, .034, .036), .018), cut: 1 })), ...both(s => ({ ...bone(E(s * .05, -.062, .078, .012, .016, .02), .014), cut: 1 })),
  ]
}
const arcTeeth = (n, r, y, h, w, z0) => (x, y1, z) => { let d = 1e3; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * w; const cx = Math.sin(a) * r, cz = z0 + Math.cos(a) * r; d = Math.min(d, Math.hypot(Math.max(Math.abs(x - cx) - .0014, 0), Math.max(Math.abs(y1 - y) - h, 0), Math.max(Math.abs(z - cz) - .002, 0)) - .0024) } return d }
const jawParts = (fine = 1) => [
  bone(C([-.017 * fine, -.122, .076], [.017 * fine, -.122, .076], .0135), .02), ...both(s => bone(C([s * .02 * fine, -.12, .072], [s * .052 * fine, -.092, .008], .0115, .011), .02)), ...both(s => bone(C([s * .052 * fine, -.092, .008], [s * .062, -.04, -.012], .011, .0075), .02)),
  bone(E(0, -.106, .068, .027 * fine, .013, .024), .012),
]
const skull = (name, fine, jawName) => [
  () => mesh(name, field(skullParts(fine)), { lo: [-.095, -.105, -.13], hi: [.095, .125, .125], step: .0032, ao: .026 }),
  () => { const f = field([...jawParts(fine)]); return mesh(jawName, f, { lo: [-.085, -.15, -.04], hi: [.085, -.025, .115], step: .0032, ao: .02 }) },
  () => mesh(name + '-teeth', field([bone(arcTeeth(9, .036 * fine, -.0865, .0065, .19, .052), 0)]), { lo: [-.05, -.1, .03], hi: [.05, -.072, .1], step: .0018, ao: .006 }),
  () => mesh(jawName + '-teeth', field([bone(arcTeeth(9, .034 * fine, -.0995, .0055, .19, .05), 0)]), { lo: [-.05, -.112, .03], hi: [.05, -.088, .1], step: .0018, ao: .006 }),
]

// ---- The suit. Origin at table height, facing +z, sitting. Bones: 0 hips, 1 chest, 2/3 left arm, 4/5 right arm.
export const SUIT = { shoulder: [.212, .335, -.005], elbow: [.31, .1, .13], wrist: [.17, .052, .39], neck: [0, .4, -.02] }
const suitParts = () => { const { shoulder: S, elbow: L, wrist: W } = SUIT, up = dist(S, L); return [
  { d: E(0, -.1, -.03, .17, .2, .125), k: .09, bone: 0 }, { d: C([0, -.2, -.03], [0, -.7, -.02], .14, .19), k: .1, bone: 0 }, { d: E(0, .16, -.005, .188, .22, .128), k: .09, bone: 1 }, { d: E(0, .27, -.015, .185, .11, .115), k: .06, bone: 1 },
  { d: C([-.17, .338, -.012], [.17, .338, -.012], .058), k: .05, bone: 1 }, { d: C([0, .34, -.02], [0, .405, -.018], .085, .055), k: .06, bone: 1 },
  ...both(s => { const a = [S[0] * s, S[1], S[2]], b = [L[0] * s, L[1], L[2]]; return { d: C(a, b, .067, .055), k: .035, bone: s > 0 ? 2 : 4, h: along(a, b, S[1]) } }),
  ...both(s => { const a = [L[0] * s, L[1], L[2]], b = [W[0] * s, W[1], W[2]]; return { d: C(a, b, .056, .046), k: .03, bone: s > 0 ? 3 : 5, h: along(a, b, S[1] - up) } }),
  // Folds: elbow creases and the pull of the button.
  ...both(s => ({ d: C([s * .27, .125, .165], [s * .345, .135, .12], .008), k: .03, bone: s > 0 ? 3 : 5, h: (x, y, z) => .12 + y * .5 })),
] }
const body = field(suitParts()), LO = [-.4, -.62, -.2], HI = [.4, .46, .47]
const wristCut = (x, y, z) => { let d = 1e3; for (const s of [1, -1]) { const a = [SUIT.elbow[0] * s, SUIT.elbow[1], SUIT.elbow[2]], b = [SUIT.wrist[0] * s, SUIT.wrist[1], SUIT.wrist[2]], n = norm(sub(b, a)); const q = dot([x - b[0], y - b[1], z - b[2]], n) + .012; if (Math.sign(x) === s) d = q } return d === 1e3 ? -1 : d }
// Cloth laid over the chest: a thin layer of the body cut to an outline.
const over = (name, t, pts, step = .0042, hatch) => () => { const p = poly(pts), xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); const f = (x, y, z) => z < .02 ? 1 : smax(body(x, y, z) - t, p(x, y), .003); return mesh(name, f, { lo: [Math.min(...xs) - .012, Math.min(...ys) - .012, .02], hi: [Math.max(...xs) + .012, Math.max(...ys) + .012, .2], step, keep: q => body(...q) > -.006, shade: f, ao: .012, near: (x, y, z) => ({ a: 1, b: 1, wb: 0, h: hatch ? hatch(x, y, z) : y }) }) }
const flip = pts => pts.map(([x, y]) => [-x, y]).reverse()
const lapel = [[.052, .425], [.1, .372], [.142, .318], [.104, .296], [.112, .27], [.006, .045], [.002, .075], [.018, .13], [.05, .3], [.044, .4]]
const suit = [
  () => mesh('suit', (x, y, z) => smax(body(x, y, z), wristCut(x, y, z), .006), { lo: LO, hi: HI, step: .0078, near: (x, y, z) => body.near(x, y, z), shade: body, ao: .07 }),
  over('shirt', .003, [[-.056, .43], [.056, .43], [.05, .3], [.02, .13], [0, .07], [-.02, .13], [-.05, .3]], .0042, (x, y) => y + Math.abs(x) * .7),
  over('lapel-l', .01, lapel, .0042, (x, y) => y - x * .55), over('lapel-r', .01, flip(lapel), .0042, (x, y) => y + x * .55),
  over('tie', .012, [[-.02, .398], [.02, .398], [.013, .362], [.026, .13], [0, .085], [-.026, .13], [-.013, .362]], .0036, (x, y) => y * .75 - x * .9),
  over('hankie', .009, [[.105, .238], [.158, .25], [.15, .272], [.138, .262], [.13, .28], [.12, .26], [.108, .266]], .003),
  over('button', .012, [...Array(10)].map((_, i) => [.002 + Math.cos(i * .628) * .009, .02 + Math.sin(i * .628) * .009]), .0022),
]

// ---- The lady. Standing, weight on one hip. Origin between the hips, facing +z.
export const LADY = { shoulderL: [.186, .528, -.012], elbowL: [.3, .32, .06], wristL: [.236, .5, .2], shoulderR: [-.13, .498, -.012], elbowR: [-.312, .29, -.05], wristR: [-.182, .092, .068], neck: [.036, .655, .008] }
const slab = (x, y, z) => y + x * .1 - z * .12
const ladyParts = () => { const J = LADY, arm = (a, b, ra, rb, bn, st) => ({ d: C(a, b, ra, rb), k: .022, bone: bn, h: along(a, b, st) }), uL = dist(J.shoulderL, J.elbowL), uR = dist(J.shoulderR, J.elbowR); return [
  { d: E(-.016, -.026, -.008, .194, .132, .124, .17), k: .07, bone: 0, h: slab }, ...both(s => ({ d: E(-.012 + s * .072, -.045 - s * .014, -.062, .098, .108, .096), k: .05, bone: 0, h: slab })),
  { d: E(.002, .118, .018, .112, .12, .086), k: .08, bone: 0, h: slab }, { d: E(.016, .222, .002, .09, .1, .074), k: .07, bone: 1, h: slab }, { d: E(.028, .36, -.002, .127, .15, .096), k: .07, bone: 1, h: slab },
  ...both(s => ({ d: E(.03 + s * .067, .398 + s * .006, .07, .07, .067, .066), k: .04, bone: 1, h: slab })),
  { d: C(J.shoulderR, J.shoulderL, .04), k: .06, bone: 1, h: slab }, { d: C([.03, .5, -.015], [.034, .56, -.012], .07, .042), k: .05, bone: 1, h: slab }, { d: C([.034, .55, -.012], [.038, .645, .004], .038, .034), k: .03, bone: 1, h: slab },
  ...both(s => ({ d: C([.032 + s * .015, .53, .052], [.032 + s * .13, .535, .012], .0085, .007), k: .018, bone: 1, h: slab })),
  arm(J.shoulderL, J.elbowL, .042, .034, 2, .528), arm(J.elbowL, J.wristL, .034, .023, 3, .528 - uL), arm(J.shoulderR, J.elbowR, .042, .034, 4, .498), arm(J.elbowR, J.wristR, .034, .023, 5, .498 - uR),
  { d: C([-.085, -.08, -.004], [-.052, -.52, .012], .102, .07), k: .06, bone: 0, h: slab }, { d: C([.076, -.09, .006], [.07, -.5, .098], .1, .068), k: .06, bone: 0, h: slab },
] }
const lady = field(ladyParts()), torso = field(ladyParts().filter(p => (p.bone ?? 0) < 2))
// Gown: close to the knee, then it opens into folds.
const gown = (x, y, z) => { const hug = smin(torso(x, y, z), C([0, -.1, .0], [.006, -.5, .048], .13, .095)(x, y, z), .05) - .0065, a = Math.atan2(z - .03, x), t = clamp((-.44 - y) / .5), r = .1 + t * t * .3 + t * .05, fold = (Math.cos(a * 9 + y * 2) * .022 + Math.cos(a * 5 - 1) * .018) * t; const flare = Math.max(Math.hypot(x - .004, z - .03 - t * .02) - r - fold, y + .42, -.96 - y) * .72; return smin(hug, flare, .05) }
const neckline = (x, z) => { const u = (x - .03) / .066; return .428 + .03 * Math.exp(-((Math.abs(u) - 1) ** 2) * 1.6) - .012 + (z < 0 ? -.03 : 0) + Math.abs(x - .03) * .06 }
const gownTop = (x, y, z) => smax(gown(x, y, z), y - neckline(x, z), .004)
const armD = (x, y, z) => { const J = LADY; return Math.min(C(J.elbowL, J.wristL, .034, .023)(x, y, z), C(J.elbowR, J.wristR, .034, .023)(x, y, z), C(J.shoulderL, J.elbowL, .042, .034)(x, y, z) + .0, C(J.shoulderR, J.elbowR, .042, .034)(x, y, z)) }
const upper = (x, y, z) => { const J = LADY; let v = 1e3; for (const [a, b] of [[J.shoulderL, J.elbowL], [J.shoulderR, J.elbowR]]) { const d = norm(sub(b, a)); const q = dot([x - a[0], y - a[1], z - a[2]], d) / dist(a, b); if (Math.sign(x - .03) === Math.sign(a[0])) v = q } return v }
const gloveF = (x, y, z) => { const J = LADY; const d = Math.min(C(J.elbowL, J.wristL, .034, .023)(x, y, z), C(J.elbowR, J.wristR, .034, .023)(x, y, z), C(J.shoulderL, J.elbowL, .042, .034)(x, y, z), C(J.shoulderR, J.elbowR, .042, .034)(x, y, z)) - .0055; const q = upper(x, y, z), fore = Math.min(C(J.elbowL, J.wristL, .034, .023)(x, y, z), C(J.elbowR, J.wristR, .034, .023)(x, y, z)); return smax(d, fore < .004 ? -1 : (.62 - q) * .2, .003) }
const armNear = (x, y, z) => lady.near(x, y, z, .02)
const ladies = [
  () => mesh('skin', lady, { lo: [-.37, .06, -.14], hi: [.37, .72, .26], step: .0068, near: (x, y, z) => lady.near(x, y, z, .025), keep: p => p[1] > neckline(p[0], p[2]) - .02 && gloveF(...p) > .0 , ao: .04 }),
  () => mesh('gown', gownTop, { lo: [-.46, -.98, -.42], hi: [.46, .5, .5], step: .0092, near: (x, y, z) => { const q = torso.near(x, y, z); return { ...q, h: slab(x, y, z) } }, ao: .06 }),
  () => mesh('gloves', gloveF, { lo: [-.37, .06, -.12], hi: [.37, .56, .25], step: .0055, near: armNear, ao: .02 }),
]
export const jobs = [...skull('skull', 1, 'jaw'), ...skull('muse', .86, 'muse-jaw'), ...suit, ...ladies]
