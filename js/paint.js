// Cards in full colour. The plate prints the room in a few inks at half size; the cards are painted over it as sharp as the screen allows, wherever the plate says a card is what you see.
import { THREE } from './burin.js'
import { CARD } from './props.js'
import { COLS, ROWS, BACK } from './decks.js'
const HALF = new THREE.Vector2(CARD.h * 250 / 780, CARD.h / 2), SLIM = HALF.x * 2 / CARD.w, ROOM = .007
const vertex = `out vec2 vP; out float vZ; uniform vec2 uHalf; void main(){ vP=position.xy*(uHalf+${ROOM}); vec4 v=modelViewMatrix*vec4(vP,0.,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`
const fragment = `precision highp float; precision highp sampler2D; in vec2 vP; in float vZ; out vec4 o;
uniform sampler2D uSheet,uDepth,uInfo; uniform vec2 uHalf,uNF; uniform float uPx,uId,uShow,uGrey,uHot,uCell; uniform vec3 uGold;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec2 b=abs(vP)-uHalf+.0034; float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.0034, w=fwidth(d)*.8, slope=fwidth(vZ);
  vec2 p=vP; float cell=uCell; if(!gl_FrontFacing){ p.x=-p.x; cell=${BACK}.; }
  vec2 uv=p/(uHalf*2.)+.5, at=vec2(mod(cell,${COLS}.),floor(cell/${COLS}.)), q=clamp(uv,.004,.996);
  vec3 c=texture(uSheet,vec2((at.x+q.x)/${COLS}.,1.-(at.y+1.-q.y)/${ROWS}.)).rgb;
  ivec2 k=ivec2(gl_FragCoord.xy/uPx); if(hash(vec2(k)+4.)>uShow) discard;
  float z=texelFetch(uDepth,k,0).r; z=z>=1.?1e4:uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));
  if(abs(texelFetch(uInfo,k,0).x*255.-uId)>.5&&z<vZ-.003-slope*uPx*1.6) discard;
  float edge=uHot>.5?.0042:0.; if(d>edge+w) discard;
  if(uGrey>.5) c=vec3(dot(c,vec3(.3,.59,.11)));
  c*=1.-.45*smoothstep(-.0011,-.0003,d); if(edge>0.) c=mix(c,uGold,smoothstep(-w,w,d));
  o=vec4(c,1.-smoothstep(edge-w,edge+w,d));
}`
const plane = new THREE.PlaneGeometry(2, 2), at = new THREE.Vector3()
export class Paint {
  constructor(press) { this.press = press; this.scene = new THREE.Scene(); this.pool = []; this.sheet = null; this.grey = false; const g = press.g; this.shared = { uSheet: { value: null }, uDepth: { value: g.depthTexture }, uInfo: { value: g.textures[1] }, uHalf: { value: HALF }, uNF: { value: new THREE.Vector2() }, uPx: { value: 1 }, uGrey: { value: 0 }, uGold: { value: new THREE.Vector3(1, .7, .2) } } }
  // Take a new deck. The old one stays on the table until the new picture is there.
  use(image) { const t = new THREE.Texture(image); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(8, this.press.r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; this.sheet?.dispose(); this.sheet = this.shared.uSheet.value = t }
  mesh(i) { return this.pool[i] ||= (() => { const m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.shared, uId: { value: 0 }, uShow: { value: 1 }, uHot: { value: 0 }, uCell: { value: 0 } } })); m.matrixAutoUpdate = false; m.frustumCulled = false; this.scene.add(m); return m })() }
  // Before the plate: the printed cards underneath lose their outline and take the slimmer shape.
  before(list) { if (this.sheet) for (const { card } of list) { card.edge = card.thick = 0; if (!card.slim) { card.slim = true; for (const m of [card.front, card.back]) m.scale.x = SLIM } } }
  after(list, camera) {
    if (!this.sheet) return; const { r, px, w, h } = this.press, s = this.shared; s.uPx.value = px; s.uNF.value.set(camera.near, camera.far); s.uGrey.value = this.grey ? 1 : 0
    list.forEach(({ card, hot }, i) => { const m = this.mesh(i), u = m.material.uniforms, g = card.group, f = card.front.material.uniforms; m.visible = true; m.matrix.copy(g.matrixWorld); m.matrixWorldNeedsUpdate = true; u.uId.value = f.uId.value % 254 + 1; u.uShow.value = f.uInk.value * 1.02; u.uHot.value = hot ? 1 : 0; u.uCell.value = card.n < 0 ? BACK : card.n; m.renderOrder = -at.setFromMatrixPosition(g.matrixWorld).applyMatrix4(camera.matrixWorldInverse).length() })
    for (let i = list.length; i < this.pool.length; i++) this.pool[i].visible = false
    r.setRenderTarget(null); r.render(this.scene, camera)
  }
}
