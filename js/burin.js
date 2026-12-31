// Burin: a small engraving engine on three.js. A burin is the tool that cuts lines into a printing plate.
// 1. Every surface is drawn as ink numbers, not colours: light sets how thick its hatch lines are.
// 2. Outlines are found where one thing ends and another begins.
// 3. The plate is printed at half size and scaled up without smoothing, so a line is always whole pixels.
import * as THREE from '../vendor/three.module.js'
export { THREE }
export const INK = { paper: 0, green: 1, pink: 2, blue: 3, gold: 4, white: 5, violet: 6, light: 10, dark: 11, lip: 12, skinA: 13, lineA: 14, skinB: 15, lineB: 16, hairA: 17, shineA: 18, hairB: 19, shineB: 20, irisA: 21, irisB: 22, skinC: 23, lineC: 24, hairC: 25, shineC: 26, irisC: 27 }
// The seven code colours. Pictures drawn on a canvas use these, whatever palette is printed.
export const COLOURS = ['#1f1f1f', '#00d070', '#cf009b', '#0a66d0', '#d08a00', '#dedede', '#6b58d8']
const V3 = THREE.Vector3, rgb = c => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace)
const NOISE = `float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}`
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true

// Shared by every material, so one change lights the whole room.
export const U = {
  uTime: { value: 0 }, uInk: { value: 1 }, uFocal: { value: 900 }, uGap: { value: 3.1 },
  uFlip: { value: 0 }, uWeight: { value: 1 }, uLamp: { value: new V3(0, 1.6, 0) }, uLampDir: { value: new V3(0, -1, 0) }, uLampOn: { value: 1 }, uKey: { value: new V3(-.5, .7, .6).normalize() }, uKeyOn: { value: .5 }, uRim: { value: new V3(.8, .35, -.5).normalize() }, uRimOn: { value: .9 },
  uShade: { value: blank }, uShadeMatrix: { value: new THREE.Matrix4() }, uShadeOn: { value: 0 },
}
const vertex = `
in float hatch; in float solid; in float ao; in float part;
#ifdef BONES
uniform mat4 bones[6]; in vec2 bone; in float split;
#endif
#ifdef SWAY
uniform vec4 uSway;
#endif
out vec3 vN; out vec3 vW; out vec3 vP; out float vH; out float vAo; out vec2 vUv; flat out float vSolid; flat out float vId; out float vDepth;
uniform float uId; uniform float uEach; uniform float uTime;
void main(){
  vec3 p=position,n=normal;
  #ifdef BONES
  mat4 m=bones[int(bone.x)]*(1.-split)+bones[int(bone.y)]*split; p=(m*vec4(p,1.)).xyz; n=mat3(m)*n;
  #endif
  #ifdef SWAY
  float k=clamp((uSway.w-position.y)*1.6,0.,1.); k*=k; p.x+=k*(uSway.x+.012*sin(position.z*14.+uSway.z)); p.z+=k*(uSway.y+.012*sin(position.x*13.+uSway.z));
  #endif
  vP=p; vId=uId+part;
  #ifdef USE_INSTANCING
  p=(instanceMatrix*vec4(p,1.)).xyz; n=mat3(instanceMatrix)*n; vId=uId+floor(float(gl_InstanceID)*uEach+.01);
  #endif
  vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); vH=hatch; vAo=ao; vSolid=solid; vUv=uv;
  vec4 v=viewMatrix*w; vDepth=-v.z; gl_Position=projectionMatrix*v;
}`
const fragment = `
precision highp float; precision highp sampler2D;
layout(location=0) out vec4 oInk; layout(location=1) out vec4 oInfo;
in vec3 vN; in vec3 vW; in vec3 vP; in float vH; in float vAo; in vec2 vUv; flat in float vSolid; flat in float vId; in float vDepth;
uniform float uTime,uInk,uFocal,uGap,uLampOn,uKeyOn,uRimOn,uShadeOn; uniform vec3 uLamp,uLampDir,uKey,uRim; uniform sampler2D uShade; uniform mat4 uShadeMatrix;
uniform float uA,uB,uEdge,uThick,uTone,uBias,uWave,uFine,uFlat,uFlip,uWeight,uFill,uShady;
#ifdef FACE
uniform vec4 uLook,uFace,uShape; uniform vec2 uMouth; // uShape: eye height, eye tilt, brow arch, crease
// The face is drawn on the head: x is mirrored, p is one printed pixel in the head's own size.
float face(vec3 P,float p){
  if(P.z<.03||P.y<-.1||P.y>.06) return -1.; float s=P.x<0.?-1.:1.; vec2 q=vec2(abs(P.x),P.y);
  vec2 e=q-vec2(.0308,.0005); e.y-=e.x*uShape.y; float a=.0181,k=1.-(e.x/a)*(e.x/a),kk=max(k,0.),up=mix(.0097*uShape.x*pow(kk,.72),-.0042*kk,uLook.z),lo=-.0056*pow(kk,.9);
  float lash=max(.0013+.0017*smoothstep(-.012,.016,e.x),p*.62),wing=e.x>a*.8?(e.x-a*.8)*.55:0.;
  if(e.x>-a*.96&&e.x<a*1.36&&abs(e.y-(k>0.?up:0.)-wing-lash*.45)<lash) return 11.;
  if(k>0.&&e.y<up&&e.y>lo){ vec2 g=e-vec2(uLook.x*.0052*s,uLook.y*.0032+.0015); float r=length(g); if(p<.0016&&length(g-vec2(.0022*s,.0026))<max(.0014,p*.7)) return 10.; if(r<max(.0033,p*.7)) return 11.; if(r<.0077) return uFace.y; return 10.; }
  if(p<.0011&&k>0.&&abs(e.y-lo)<p*.6) return uFace.w;
  if(e.x>-a*.8&&e.x<a*1.2&&e.y>0.&&e.y<.0165*pow(max(1.-e.x*e.x/(a*a*1.5),0.),.6)&&uFace.z>0.&&fract((e.y-e.x*.4)/max(p*3.,.0021))<.42) return uFace.z;
  float bx=clamp((q.x-.0125)/.0425,0.,1.),by=.0236+uShape.z*(.0074*sin(bx*2.1)-bx*bx*.0036),bw=max(mix(.0029,.0007,bx*bx)*uFace.x,p*.55); if(q.x>.0125&&q.x<.055&&abs(q.y-by)<bw) return 11.;
  if(length((q-vec2(.0056,-.0372))*vec2(1.,1.7))<max(.0021,p*.5)&&p<.0026) return uFace.w;
  float w=.0212+uLook.w*.0032,m=q.x/w,n=max(1.-m*m,0.),mid=-.0641+uLook.w*.0052*m*m,open=uMouth.x*.0125*pow(n,.7);
  if(m<1.){ float top=mid+open*.35+.0076*pow(n,.8)*uMouth.y-.0019*exp(-(q.x/.0042)*(q.x/.0042)),low=mid-open-.0092*pow(n,.72)*uMouth.y; if(q.y<top&&q.y>low){ if(open>.0008&&q.y<mid+open*.35-.0008&&q.y>mid-open){ return q.y>mid-open*.35?10.:11.; } if(open<=.0008&&abs(q.y-mid)<max(.0008,p*.52)) return 11.; if(p<.0017&&abs(q.y-mid+open+.0048)<max(.0007,p*.5)&&q.x<.0062) return 10.; return 12.; } }
  return -1.; }
#endif
#ifdef MAP
uniform sampler2D uMap; uniform vec4 uFrame; uniform vec3 uPal[7];
#endif
#ifdef WINDOWS
uniform vec4 uGrid;
#endif
${NOISE}
float shade(vec3 w){ if(uShadeOn<.5) return 1.; vec4 q=uShadeMatrix*vec4(w,1.); vec3 s=q.xyz/q.w*.5+.5; if(q.w<0.||any(lessThan(s.xy,vec2(0)))||any(greaterThan(s.xy,vec2(1)))) return 1.; float o=0.; for(int i=0;i<4;i++){ vec2 j=vec2(float(i&1),float(i>>1))-.5; o+=step(s.z-.0012,texture(uShade,s.xy+j*.0016).r); } return o*.25; }
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  float ink=0.; vec3 vn=normalize(mat3(viewMatrix)*n);
  // The wipe: ink arrives in patches, the outlines are always there.
  float wipe=smoothstep(0.,.18,uInk*1.2-.02-noise(vW*3.1)*.75-noise(vW*17.)*.25);
  oInfo=vec4((mod(vId,254.)+1.)/255.,vn.xy*.5+.5,((uEdge>6.5&&wipe<.5?1.:uEdge)+uThick*8.)/255.);
  float solidInk=vSolid;
  #ifdef MAP
  vec4 tx=texture(uMap,uFrame.xy+vUv*uFrame.zw); if(tx.a>.45){ float best=9.; vec3 c=tx.rgb/max(tx.a,.01); for(int i=0;i<7;i++){ vec3 d=c-uPal[i]; float e=dot(d,d); if(e<best){best=e;solidInk=float(i);} } if(solidInk<.5) solidInk=9.; }
  #ifdef CLEAR
  else discard;
  #endif
  #endif
  #ifdef WINDOWS
  vec2 g=vUv*uGrid.xy,c=floor(g),q=fract(g); float lit=hash(c+uGrid.z); if(q.x>.28&&q.y>.3&&lit>uGrid.w&&hash(c*1.7+floor(uTime*.5+lit*9.)+uGrid.z)>.06) solidInk=3.;
  #endif
  if(solidInk>7.5&&solidInk<8.5) solidInk=uA;
  #ifdef FACE
  { float f=face(vP,vDepth/uFocal); if(f>0.) solidInk=wipe>.5?f+100.:(f==11.||f==12.?101.:100.); }
  #endif
  if(solidInk>99.) ink=solidInk-100.; else
  if(solidInk>-.5){ ink=solidInk>8.?0.:solidInk; if(ink!=5.&&ink!=1.&&wipe<.5) ink=0.; }
  else if(uFlat<.5){
    vec3 L=uLamp-vW; float r=length(L); L/=r; float cone=smoothstep(.2,.62,dot(-L,uLampDir)), s=shade(vW+n*.006);
    float a=max(dot(n,L),0.)*cone*uLampOn*1.5/(.35+r*r*.62)*s+max(dot(n,uKey),0.)*uKeyOn, b=max(dot(n,uRim),0.)*uRimOn;
    a*=vAo; b*=vAo; float t=1.-exp(-max(0.,max(a,b)*uTone+uBias)*1.05); float who=a>=b?uA:uB;
    if(uFill>.5){ if(uShady>.5) t=(1.-smoothstep(.02,.95,t))*.86-.06; else t*=.8; } else t=mix(t,(1.-t)*.92-.03,uFlip)*uWeight;
    float l=log2(uFocal*uFine/(max(vDepth,.05)*uGap)), fl=floor(l), fr=l-fl, f=exp2(fl);
    float h=vH+uWave*(noise(vP*vec3(5.,5.,9.))-.5)+uWave*.35*(noise(vP*23.)-.5), u=h*f, d1=abs(fract(u+.5)-.5)*2.;
    t=mix(t,smoothstep(0.,1.,t),.6); t-=(.5-abs(t-.5))*.34*noise(vec3(u*.5,vW.xy*41.+vW.z*37.));
    t*=wipe; float w1=t*mix(1.,.5,fr), w2=t*.5*fr;
    if(uFill>.5) ink=wipe<.5?0.:uFill; if(t>0.&&(d1<w1||1.-d1<w2)) ink=uFill>.5?(wipe<.5?0.:uA):who;
  }
  oInk=vec4(ink/255.,0.,0.,1.);
}`
let ids = 1
export const nextId = (n = 1) => { const i = ids; ids = (ids + n * 7) % 251 + 1; return i }
// ink: lamp colour, rim colour, outline colour.
export function engrave({ a = 1, b = a, edge = 1, thick = 0, tone = 1, bias = 0, wave = 0, fine = 1, flat = 0, bones = null, sway = null, map = null, frame = [0, 0, 1, 1], clear = false, windows = null, fill = 0, shady = true, face = null, side = THREE.DoubleSide, each = 1, id = nextId() } = {}) {
  const uniforms = { ...U, uId: { value: id }, uEach: { value: each }, uA: { value: a }, uB: { value: b }, uEdge: { value: edge }, uThick: { value: thick }, uTone: { value: tone }, uBias: { value: bias }, uWave: { value: wave }, uFine: { value: fine }, uFlat: { value: flat }, uFill: { value: fill }, uShady: { value: shady ? 1 : 0 } }, defines = {}
  if (bones) { defines.BONES = 1; uniforms.bones = { value: bones } } if (sway) { defines.SWAY = 1; uniforms.uSway = { value: sway } }
  if (face) { defines.FACE = 1; Object.assign(uniforms, face) } if (clear) defines.CLEAR = 1; if (map) { defines.MAP = 1; uniforms.uMap = { value: map }; uniforms.uFrame = { value: new THREE.Vector4(...frame) }; uniforms.uPal = { value: PAL } } if (windows) { defines.WINDOWS = 1; uniforms.uGrid = { value: new THREE.Vector4(...windows) } }
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms, defines, side })
}
const vec = c => { const k = rgb(c); return new V3(k.r, k.g, k.b) }, PAL = COLOURS.map(vec), OUT = Array.from({ length: 28 }, () => new V3()), WAS = Array.from({ length: 28 }, () => new V3())
// Changes every ink at once. The new print rolls over the old one while uTurn goes from 0 to 1.
export function inks(p, snap) { OUT.forEach((v, i) => { WAS[i].copy(v); const c = p.inks[i]; if (c) v.copy(vec(c)) }); if (snap) WAS.forEach((v, i) => v.copy(OUT[i])); U.uFlip.value = p.flip ? 1 : 0; U.uWeight.value = p.weight ?? 1 }

// Give any geometry what the plate needs. hatch: (x, y, z, u, v) => height of the hatch line there. solid: ink number or function.
export function plate(g, hatch = (x, y) => y, { solid = -1, ao = 1, part = 0 } = {}) {
  const p = g.attributes.position, uv = g.attributes.uv, n = p.count, h = new Float32Array(n), s = new Float32Array(n), o = new Float32Array(n), q = new Float32Array(n)
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = uv ? uv.getX(i) : 0, b = uv ? uv.getY(i) : 0; h[i] = hatch(x, y, z, a, b); s[i] = typeof solid === 'function' ? solid(x, y, z, a, b, i) : solid; o[i] = typeof ao === 'function' ? ao(x, y, z) : ao; q[i] = typeof part === 'function' ? part(i) : part }
  g.setAttribute('hatch', new THREE.BufferAttribute(h, 1)); g.setAttribute('solid', new THREE.BufferAttribute(s, 1)); g.setAttribute('ao', new THREE.BufferAttribute(o, 1)); g.setAttribute('part', new THREE.BufferAttribute(q, 1)); if (!uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g
}

const QUAD = 'void main(){gl_Position=vec4(position.xy,0.,1.);}'
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: 'precision highp float;precision highp sampler2D;' + frag, uniforms, depthTest: false, depthWrite: false })
const PRINT = `out vec4 o; uniform sampler2D uInkMap,uInfo,uDepthMap,uBoard; uniform vec2 uNF; uniform vec3 uPal[7],uOut[28],uWas[28]; uniform vec4 uCut[4]; uniform float uCutOn[4]; uniform float uTime,uGlitch,uBoardInk,uTurn; ${NOISE}
float depth(ivec2 p){ float d=texelFetch(uDepthMap,p,0).r; return d>=1.?1e4:uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 nrm(vec4 i){ vec2 q=i.yz*2.-1.; return vec3(q,sqrt(max(0.,1.-dot(q,q)))); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),S=textureSize(uInkMap,0);
  if(uGlitch>0.){ float row=floor(gl_FragCoord.y/7.); float g=hash(vec2(row,floor(uTime*18.))); if(g>1.-uGlitch*.5) p.x=clamp(p.x+int((hash(vec2(row,3.+floor(uTime*18.)))-.5)*uGlitch*60.),0,S.x-1); }
  float ink=floor(texelFetch(uInkMap,p,0).r*255.+.5); vec4 c=texelFetch(uInfo,p,0); float e=floor(c.a*255.+.5),thick=floor(e/8.); e-=thick*8.; bool thing=c.x>0.;
  float z=depth(p); bool line=false;
  if(thing&&e>0.){
    vec3 n=nrm(c); ivec2 D[4]=ivec2[4](ivec2(1,0),ivec2(0,-1),ivec2(-1,0),ivec2(0,1));
    for(int i=0;i<4&&!line;i++){ ivec2 q=p+D[i]; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,S))) continue; vec4 k=texelFetch(uInfo,q,0); float zq=depth(q);
      if(k.x!=c.x){ if(zq>z||(abs(zq-z)<1e-5&&k.x<c.x)) line=true; }
      else { if(zq-z>.03+z*.012) line=true; else if(i<2&&dot(n,nrm(k))<.42) line=true; }
      if(thick>.5&&!line){ ivec2 q2=p+D[i]*2; if(all(greaterThanEqual(q2,ivec2(0)))&&all(lessThan(q2,S))){ vec4 k2=texelFetch(uInfo,q2,0); if(k2.x!=c.x&&depth(q2)>z+.02) line=true; } }
    }
  }
  if(!thing){ vec4 b=texelFetch(uBoard,p,0); if(b.a>.42){ float best=9.; vec3 k=b.rgb/b.a; for(int i=0;i<7;i++){ vec3 d=k-uPal[i]; float m=dot(d,d); if(m<best){best=m;ink=float(i);} } if(hash(vec2(p)*.37+3.)>uBoardInk) ink=0.; } }
  if(line) ink=e==7.?11.:e;
  // Leave the paper bare where words go.
  for(int i=0;i<4;i++) if(uCutOn[i]>0.){ vec4 r=uCut[i]; vec2 q=max(r.xy-vec2(p),vec2(p)-r.zw); float d=max(q.x,q.y); if(d<0.||hash(vec2(p))*26.>d+26.*(1.-uCutOn[i])+2.) { if(hash(vec2(p)+9.)<uCutOn[i]*1.01) ink=0.; } }
  int I=int(ink+.5); float roll=float(p.x)/float(S.x)*.55+(1.-float(p.y)/float(S.y))*.3+hash(floor(vec2(p)/2.)+1.7)*.14; o=vec4(uTurn>=1.||roll<uTurn?uOut[I]:uWas[I],1.);
}`
const SHOW = 'out vec4 o; uniform sampler2D uPrint; uniform float uPx; void main(){ o=vec4(texelFetch(uPrint,ivec2(gl_FragCoord.xy/uPx),0).rgb,1.); }'
// Packs a finished print as I420 video bytes, four to a texel.
const YUV = `out vec4 o; uniform sampler2D uPrint; uniform float uPx; uniform ivec2 uSize;
vec3 at(ivec2 p){ return texelFetch(uPrint,ivec2(vec2(p.x,uSize.y-1-p.y)/uPx),0).rgb; }
float Y(ivec2 p){ return (16.+219.*dot(at(p),vec3(.2126,.7152,.0722)))/255.; }
vec3 mid(ivec2 p){ p*=2; return (at(p)+at(p+ivec2(1,0))+at(p+ivec2(0,1))+at(p+ivec2(1,1)))*.25; }
float byte(int i,int row){ int w=uSize.x,h=uSize.y; if(row<h) return Y(ivec2(i,row)); int k=(row-h)*w+i,n=(w/2)*(h/2); bool v=k>=n; if(v)k-=n; vec3 c=mid(ivec2(k%(w/2),k/(w/2))); float y=dot(c,vec3(.2126,.7152,.0722)); return (128.+224.*(v?(c.r-y)/1.5748:(c.b-y)/1.8556))/255.; }
void main(){ int x=int(gl_FragCoord.x)*4,r=int(gl_FragCoord.y); o=vec4(byte(x,r),byte(x+1,r),byte(x+2,r),byte(x+3,r)); }`

export class Press {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl')
    this.canvas = canvas; this.gl = gl; const r = this.r = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, depth: false }); r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setPixelRatio(1); THREE.ColorManagement.enabled = false
    const flat = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }
    this.g = new THREE.WebGLRenderTarget(4, 4, { ...flat, count: 2, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.p = new THREE.WebGLRenderTarget(4, 4, { ...flat, depthBuffer: false })
    this.s = new THREE.WebGLRenderTarget(1024, 1024, { ...flat, count: 2, depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType) }); this.lampEye = new THREE.PerspectiveCamera(128, 1, .06, 9)
    this.board = document.createElement('canvas'); this.boardMap = new THREE.CanvasTexture(this.board); Object.assign(this.boardMap, flat)
    this.cut = [0, 1, 2, 3].map(() => new THREE.Vector4()); this.cutOn = [0, 0, 0, 0]
    this.print = pass(PRINT, { uInkMap: { value: this.g.textures[0] }, uInfo: { value: this.g.textures[1] }, uDepthMap: { value: this.g.depthTexture }, uBoard: { value: this.boardMap }, uNF: { value: new THREE.Vector2(.05, 80) }, uPal: { value: PAL }, uOut: { value: OUT }, uWas: { value: WAS }, uTurn: { value: 1 }, uCut: { value: this.cut }, uCutOn: { value: this.cutOn }, uTime: U.uTime, uGlitch: { value: 0 }, uBoardInk: { value: 1 } })
    this.show = pass(SHOW, { uPrint: { value: this.p.texture }, uPx: { value: 2 } }); this.yuv = pass(YUV, { uPrint: { value: this.p.texture }, uPx: { value: 2 }, uSize: { value: new THREE.Vector2() } })
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.show); this.quad.frustumCulled = false; this.flatScene = new THREE.Scene(); this.flatScene.add(this.quad); this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  }
  // Plate size: one printed pixel is `px` screen pixels.
  size(w, h, px) { this.px = px; this.w = Math.ceil(w / px); this.h = Math.ceil(h / px); this.r.setSize(this.w * px, this.h * px, false); this.g.setSize(this.w, this.h); this.p.setSize(this.w, this.h); this.board.width = this.w; this.board.height = this.h; this.boardMap.dispose(); this.show.uniforms.uPx.value = px }
  run(material, target) { this.quad.material = material; this.r.setRenderTarget(target); this.r.render(this.flatScene, this.eye) }
  draw(scene, camera, { shadow = true, show = true } = {}) {
    const r = this.r; U.uFocal.value = this.h / 2 / Math.tan(camera.fov * Math.PI / 360) * (camera.zoom || 1); this.print.uniforms.uNF.value.set(camera.near, camera.far); r.setClearColor(0, 0)
    U.uShade.value = blank; U.uShadeOn.value = 0
    if (shadow === 'keep') { U.uShade.value = this.s.depthTexture; U.uShadeOn.value = 1 } else if (shadow) { const L = this.lampEye; L.position.copy(U.uLamp.value); L.up.set(0, 0, 1); L.lookAt(L.position.x + U.uLampDir.value.x, L.position.y + U.uLampDir.value.y, L.position.z + U.uLampDir.value.z); L.updateMatrixWorld(); L.layers.set(1); r.setRenderTarget(this.s); r.clear(); r.render(scene, L); U.uShadeMatrix.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse); U.uShade.value = this.s.depthTexture; U.uShadeOn.value = 1 }
    r.setRenderTarget(this.g); r.clear(); r.render(scene, camera); this.boardMap.needsUpdate = true; this.run(this.print, this.p); if (show) this.run(this.show, null)
  }
  bytes(w, h) { if (!this.out || this.out.width !== w / 4) { this.out?.dispose(); this.out = new THREE.WebGLRenderTarget(w / 4, h * 1.5, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.raw = new Uint8Array(w * h * 1.5) } this.yuv.uniforms.uSize.value.set(w, h); this.yuv.uniforms.uPx.value = this.px; this.run(this.yuv, this.out); this.r.readRenderTargetPixels(this.out, 0, 0, w / 4, h * 1.5, this.raw); return this.raw }
}
