// Cigar smoke as white pen lines. Every wave runs a whole number of times in 30 seconds, so the loop closes.
import { THREE, U, nextId } from './burin.js'
import { clamp, mix, ease } from './shape.js'
const T = Math.PI * 2 / 30, V = () => new THREE.Vector3()
export class Smoke {
  constructor({ strands = 7, points = 54, height = .62, spread = .1, seed = 0, ink = 5 } = {}) {
    Object.assign(this, { strands, points, height, spread, seed, amount: 1, shape: null, form: 0, drift: V() }); const n = strands * points * 2, I = []; this.at = new Float32Array(n * 3); this.next = new Float32Array(n * 3); const side = new Float32Array(n), along = new Float32Array(n), wide = new Float32Array(n)
    for (let s = 0; s < strands; s++) for (let i = 0; i < points; i++) for (let k = 0; k < 2; k++) { const q = (s * points + i) * 2 + k; side[q] = k ? 1 : -1; along[q] = i / (points - 1); wide[q] = s; if (i < points - 1 && k === 0) I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3) }
    const g = this.geometry = new THREE.BufferGeometry(); const add = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a, s)); add('position', this.at, 3); add('next', this.next, 3); add('side', side, 1); add('along', along, 1); add('strand', wide, 1); g.setIndex(I)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uSize: { value: new THREE.Vector2(960, 540) }, uAmount: { value: 1 }, uForm: { value: 0 }, uInkNo: { value: ink }, uId: { value: nextId() } },
      vertexShader: `in vec3 next; in float side,along,strand; uniform vec2 uSize; uniform float uTime,uForm; out float vA; flat out float vS; void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(position,1.),b=projectionMatrix*viewMatrix*vec4(next,1.); vec2 d=(b.xy/b.w-a.xy/a.w)*uSize; d=length(d)>1e-4?normalize(d):vec2(0,1); float w=mix(.42+.8*pow(.5+.5*sin(along*17.+strand*2.3-uTime*${(T * 9).toFixed(6)}),3.),1.1,uForm); a.xy+=vec2(-d.y,d.x)*side*w/uSize*2.*a.w; vA=along; vS=strand; gl_Position=a; }`,
      fragmentShader: `precision highp float; layout(location=0) out vec4 oInk; layout(location=1) out vec4 oInfo; in float vA; flat in float vS; uniform float uTime,uAmount,uForm,uInkNo,uId; void main(){ float gap=.5+.5*sin(vA*46.+vS*5.1-uTime*${(T * 14).toFixed(6)}); if(vA>uAmount||(uForm<.5&&gap<smoothstep(.55,1.,vA/max(uAmount,.01))*.9)||(uForm>=.5&&gap<(1.-uForm)*.6)) discard; oInk=vec4(uInkNo/255.,0.,0.,1.); oInfo=vec4(uId/255.,.5,.5,0.); }` })); this.mesh.frustumCulled = false
  }
  // from: where it rises. shape(s, u): a place each line can gather into. form 0-1 says how much.
  update(t, from, size) {
    const { strands, points, height, spread, at, next, seed, form } = this, W = t * T, p = V(), q = V(); let o = 0; const P = []
    for (let s = 0; s < strands; s++) { const k = s - (strands - 1) / 2; for (let i = 0; i < points; i++) { const u = i / (points - 1), a = u ** 1.35 * spread, f = seed + s * .42
      p.set(from.x + k * spread * .16 * (.25 + u * 1.9) + a * (1.05 * Math.sin(u * 5.2 - W * 5 + f) + .62 * Math.sin(u * 11 - W * 11 + f * 1.7) + .26 * Math.sin(u * 23 - W * 17 + s)) + this.drift.x * u * u, from.y + height * (u * .8 + .2 * u * u) * (1 - .05 * Math.cos(s * 2)) + a * .35 * Math.sin(u * 13 - W * 9 + s), from.z + a * .8 * Math.sin(u * 6 - W * 7 + f * 2 + 1) + this.drift.z * u * u)
      if (form > 0 && this.shape) { this.shape(s / strands, u, q); const g = ease(0, 1, clamp(form * 1.5 - u * .5)); p.lerp(q, g) } P.push(p.x, p.y, p.z) } }
    for (let s = 0; s < strands; s++) for (let i = 0; i < points; i++) { const a = (s * points + i) * 3, b = i < points - 1 ? a + 3 : a, c = i < points - 1 ? a : a - 3; for (let k = 0; k < 2; k++) { for (let j = 0; j < 3; j++) { at[o * 3 + j] = P[a + j]; next[o * 3 + j] = i < points - 1 ? P[b + j] : P[a + j] * 2 - P[c + j] } o++ } }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.attributes.next.needsUpdate = true; const m = this.mesh.material.uniforms; m.uAmount.value = this.amount; m.uForm.value = form; m.uSize.value.copy(size); this.mesh.visible = this.amount > .01
  }
}
