// Cel-shaded renderer: banded light, world-anchored hatching in the shadows, and hand-inked outlines drawn from a
// second render target (view normal, depth, colour id). Colours are used exactly as written (no colour management).
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

// every built-in shader also writes "no ink here" to target 1
THREE.ShaderChunk.clipping_planes_pars_fragment += '\nlayout(location = 1) out highp vec4 gInk;\n';
THREE.ShaderChunk.clipping_planes_fragment = 'gInk = vec4(0.0, 0.0, 1.0 / gl_FragCoord.w, 0.0);\n' + THREE.ShaderChunk.clipping_planes_fragment;

export const look = { // shared by every toon material; each chapter sets these through world.look()
  uShade: { value: new THREE.Color('#3b3566') }, uHatch: { value: 0.16 }, uTime: { value: 0 },
};

export function toon({ color = '#ffffff', map = null, glow = 0, transparent = false, opacity = 1, side = THREE.FrontSide, hot = 0, vertexColors = !map, alphaTest = 0 } = {}) {
  const m = new THREE.MeshLambertMaterial({ color, map, transparent, opacity, side, vertexColors, alphaTest });
  m.userData = { hot: { value: hot }, glow: { value: glow } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, look, { uHot: m.userData.hot, uGlow: m.userData.glow });
    sh.vertexShader = sh.vertexShader.replace('varying vec3 vViewPosition;', 'varying vec3 vViewPosition; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed, 1.0); vec3 wn3 = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn3 = mat3(instanceMatrix) * wn3;
        #endif
        vWP = (modelMatrix * wp4).xyz; vWN = mat3(modelMatrix) * wn3;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uShade; uniform float uHatch, uHot, uGlow, uTime; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <lights_lambert_fragment>', '#include <lights_lambert_fragment>\nmaterial.diffuseColor = vec3(1.0);')
      .replace(/vec3 outgoingLight = [^;]+;/, `
        vec3 L = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * PI;
        float l = max(max(L.r, L.g), L.b) + 1e-4, aa = clamp(fwidth(l) * 0.8, 0.004, 0.04);
        #define BAND(e) smoothstep(e - aa, e + aa, l)
        float q = 0.0 + 0.26 * BAND(0.13) + 0.30 * BAND(0.34) + 0.30 * BAND(0.68) + 0.22 * BAND(1.25);
        vec3 tint = mix(vec3(1.0), L / l, 0.85), base = diffuseColor.rgb;
        vec3 an = abs(normalize(vWN)); vec2 hu = an.y > an.x && an.y > an.z ? vWP.xz : (an.x > an.z ? vWP.zy : vWP.xy);
        float hs = (hu.x + hu.y) * 7.0, hw = fwidth(hs), hl = abs(fract(hs) - 0.5) * 2.0;
        float hatch = (1.0 - smoothstep(0.30 - hw, 0.30 + hw, hl)) * (1.0 - smoothstep(0.25, 0.6, hw)) * (1.0 - smoothstep(0.2, 0.5, q));
        q = max(q - hatch * uHatch, -0.12);
        vec3 lit = mix(base * mix(uShade, tint, clamp(q, 0.0, 1.1)), base * uShade * 0.7, clamp(-q * 6.0, 0.0, 1.0));
        vec3 outgoingLight = mix(lit, base, uGlow) + totalEmissiveRadiance;
        outgoingLight = mix(outgoingLight, vec3(1.0, 0.86, 0.35), uHot * (0.10 + 0.08 * sin(uTime * 4.0)));
        vec3 iN = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        #ifdef INKLESS
          gInk = vec4(0.0);
        #else
          gInk = vec4(iN.xy + (uHot > 0.01 ? 4.0 : 0.0), vViewPosition.z, dot(base, vec3(0.9, 1.9, 0.6)));
        #endif`);
  };
  if (transparent) m.defines = { ...m.defines, INKLESS: 1 };
  m.customProgramCacheKey = () => 'ella-toon' + (transparent ? 1 : 0);
  return m;
}
const shared = {};
export const mats = { // the shared vertex-colour materials that nearly everything uses
  get solid() { return shared.solid ||= toon(); }, get glow() { return shared.glow ||= toon({ glow: 1 }); },
  get double() { return shared.double ||= toon({ side: THREE.DoubleSide }); }, get ghost() { return shared.ghost ||= toon({ transparent: true, opacity: 0.55, glow: 0.7 }); },
};

const QUAD = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const INK = /* glsl */`
precision highp float; varying vec2 vUv;
uniform sampler2D tCol, tInk; uniform vec2 px; uniform float uT, uW, uFogN, uFogF, uFlash, uIris, uAspect, uCut, uHotPulse, uGrey; uniform vec3 uInkC, uHotC, uFlashC;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
vec4 S(vec2 u){ vec4 s = texture2D(tInk, u); if (s.x > 2.0) s.xy -= 4.0; if (s.z < 0.01) s.z = 3000.0; return s; }
float hotAt(vec2 u){ return step(2.0, texture2D(tInk, u).x); }
void main(){
  float bt = floor(uT * 5.0);
  vec2 j = (vec2(vn(vUv * vec2(70.0 * uAspect, 70.0) + bt * 7.7), vn(vUv.yx * vec2(70.0, 70.0 * uAspect) + bt * 3.1 + 40.0)) - 0.5) * 1.5 * px * uW * (1.0 - uCut), u = vUv + j;
  vec4 c = S(u); vec2 o = px * uW;
  vec4 a = S(u + o * vec2(-0.7, -0.7)), b = S(u + o * vec2(0.7, 0.7)), d = S(u + o * vec2(0.7, -0.7)), e = S(u + o * vec2(-0.7, 0.7));
  float iz = 1.0 / c.z, lap = max(abs(1.0/a.z + 1.0/b.z - 2.0*iz), abs(1.0/d.z + 1.0/e.z - 2.0*iz)) / max(iz, min(1.0/a.z, 1.0/b.z));
  float ed = smoothstep(0.018, 0.05, lap), en = smoothstep(0.32, 0.65, max(distance(a.xy, b.xy), distance(d.xy, e.xy))), ei = smoothstep(0.09, 0.16, max(abs(a.w - b.w), abs(d.w - e.w)));
  float zn = min(min(min(a.z, b.z), min(d.z, e.z)), c.z);
  float edge = max(ed, max(en * 0.95, ei * 0.75)); 
  float fog = smoothstep(uFogN, uFogF, zn); edge *= (1.0 - fog) * mix(1.0, 0.55, smoothstep(6.0, 26.0, zn));
  vec4 col = texture2D(tCol, vUv);
  float hot = 0.0, me = hotAt(vUv), r = uCut > 0.5 ? 5.0 : 3.2 + 1.2 * uHotPulse;
  for (int i = 0; i < 10; i++) { float t = float(i) * 0.6283; hot = max(hot, hotAt(vUv + vec2(cos(t), sin(t)) * px * uW * r)); }
  float halo = hot * (1.0 - me);
  vec3 rgb = mix(col.rgb, uInkC, edge);
  rgb = mix(rgb, uHotC, halo);
  if (uCut > 0.5) { float solid = max(step(c.z, 2000.0), edge); gl_FragColor = vec4(rgb, max(solid, halo)); return; }
  // printed-dot vignette
  vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0); float v = smoothstep(0.42, 1.05, length(q) / (0.5 * uAspect) );
  vec2 g = mat2(0.866, -0.5, 0.5, 0.866) * vUv * vec2(uAspect, 1.0) * 105.0; float dt = length(fract(g) - 0.5), w = fwidth(g.x) * 1.2;
  rgb = mix(rgb, uInkC, (1.0 - smoothstep(v * 0.62 - w, v * 0.62 + w, dt)) * 0.42 * step(0.04, v));
  rgb = mix(rgb, vec3(dot(rgb, vec3(0.3, 0.55, 0.15))), uGrey);
  rgb = mix(rgb, uFlashC, uFlash);
  float ir = length(q) - (1.0 - uIris) * 1.25 * max(uAspect, 1.0) * 0.62; float iw = 0.004;
  if (uIris > 0.001) rgb = mix(rgb, mix(uInkC, vec3(1.0, 0.86, 0.35), 1.0 - smoothstep(0.012, 0.012 + iw, ir)), smoothstep(0.0, iw, ir));
  if (uIris > 0.999) rgb = uInkC;
  gl_FragColor = vec4(rgb, 1.0);
}`;

export class Gfx {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.05, 260); this.quality = 2; this.slow = 0; this.ft = 16;
    this.fx = { flash: 0, iris: 0, grey: 0, flashC: new THREE.Color('#ffffff') };
    this.u = { tCol: { value: null }, tInk: { value: null }, px: { value: new THREE.Vector2() }, uT: { value: 0 }, uW: { value: 1.4 }, uFogN: { value: 10 }, uFogF: { value: 40 }, uFlash: { value: 0 }, uFlashC: { value: this.fx.flashC }, uIris: { value: 0 }, uAspect: { value: 1 }, uCut: { value: 0 }, uHotPulse: { value: 0 }, uGrey: { value: 0 }, uInkC: { value: new THREE.Color('#120d24') }, uHotC: { value: new THREE.Color('#ffd84a') } };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: INK, uniforms: this.u, depthTest: false, depthWrite: false }));
    this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    this.resize(); addEventListener('resize', () => this.resize());
  }
  target(w, h, samples) {
    const t = new THREE.WebGLRenderTarget(w, h, { count: 2, samples, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    t.textures[1].type = THREE.HalfFloatType; return t;
  }
  resize() {
    const w = innerWidth, h = innerHeight, cap = [0.7, 1, 1.5][this.quality], pr = Math.min(devicePixelRatio || 1, cap);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.max(2, w * pr | 0), H = Math.max(2, h * pr | 0);
    this.rt?.dispose(); this.rt = this.target(W, H, [0, 2, 4][this.quality]); this.W = W; this.H = H; this.w = w; this.h = h;
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  setQuality(q) { if (q !== this.quality) { this.quality = q; this.resize(); } }
  render(scene, t, realDt) {
    const sh = this.r.shadowMap; sh.autoUpdate = this.quality > 1; if (!sh.autoUpdate) sh.needsUpdate = (this.fr = (this.fr | 0) + 1) % 3 === 0; // slow computers: moving shadows every third frame
    if (realDt) { this.ft += (Math.min(realDt, 0.2) * 1000 - this.ft) * 0.04; if (this.ft > 30 && !document.hidden) { if (++this.slow > 100 && this.quality > 0) { this.slow = -160; this.setQuality(this.quality - 1); } } else this.slow = Math.max(0, this.slow - 1); }
    const { r, u } = this; look.uTime.value = t; r.info.reset();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, this.cam);
    u.tCol.value = this.rt.textures[0]; u.tInk.value = this.rt.textures[1]; u.px.value.set(1 / this.W, 1 / this.H); u.uT.value = t; u.uW.value = Math.max(1.05, this.H / 760); u.uAspect.value = this.w / this.h; u.uCut.value = 0;
    u.uFlash.value = this.fx.flash; u.uIris.value = this.fx.iris; u.uGrey.value = this.fx.grey; u.uHotPulse.value = 0.5 + 0.5 * Math.sin(t * 4);
    if (scene.fog) { u.uFogN.value = scene.fog.near; u.uFogF.value = scene.fog.far; }
    r.setRenderTarget(null); r.render(this.qs, this.qc);
  }
  // die-cut sticker picture of an object -> data URL
  sticker(obj, { size = 256, yaw = 0.5, pitch = 0.25, zoom = 1 } = {}) {
    const { r, u } = this; const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 200), holder = new THREE.Group();
    const o = obj.clone(true); o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); const mm = new Map();
    o.traverse(n => { if (n.userData.noSticker) n.visible = false; if (n.isMesh) { const s = Array.isArray(n.material) ? n.material[0] : n.material; if (!mm.has(s)) { const c = s.userData?.hot ? toon({ map: s.map, side: s.side, vertexColors: s.vertexColors, color: s.color, glow: s.userData.glow.value, alphaTest: s.alphaTest, hot: 1 }) : s; if (c !== s) c.userData.hot.value = 0.02; mm.set(s, c); } n.material = mm.get(s); n.castShadow = false; } if (n.isLight) n.visible = false; });
    holder.add(o); sc.add(holder); sc.add(new THREE.AmbientLight('#ffffff', 0.45)); const sun = new THREE.DirectionalLight('#fff4dd', 1.0); sun.position.set(-2, 4, 5); sc.add(sun);
    sc.updateMatrixWorld(true); const bb = new THREE.Box3(); o.traverseVisible(n => { if (n.isMesh) { n.geometry.computeBoundingBox(); bb.union(n.geometry.boundingBox.clone().applyMatrix4(n.matrixWorld)); } });
    const sp = bb.getBoundingSphere(new THREE.Sphere()), dist = sp.radius / Math.sin(12 * Math.PI / 180) * 0.98 / zoom;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(sp.center); cam.lookAt(sp.center);
    const save = { sh: look.uShade.value.clone(), ha: look.uHatch.value, hc: u.uHotC.value.clone() }; look.uShade.value.set('#7a74a8'); look.uHatch.value = 0; u.uHotC.value.set('#ffffff');
    const rt = this.target(size, size, 4), out = new THREE.WebGLRenderTarget(size, size);
    const sm = r.shadowMap.enabled; r.shadowMap.enabled = false;
    r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam);
    u.tCol.value = rt.textures[0]; u.tInk.value = rt.textures[1]; u.px.value.set(1 / size, 1 / size); u.uCut.value = 1; u.uW.value = size / 230; u.uFogN.value = 900; u.uFogF.value = 1000; u.uAspect.value = 1;
    r.setRenderTarget(out); r.setClearColor(0, 0); r.clear(); r.render(this.qs, this.qc);
    const px = new Uint8Array(size * size * 4); r.readRenderTargetPixels(out, 0, 0, size, size, px); r.setRenderTarget(null); r.shadowMap.enabled = sm;
    look.uShade.value.copy(save.sh); look.uHatch.value = save.ha; u.uHotC.value.copy(save.hc); rt.dispose(); out.dispose(); mm.forEach((c, s) => c !== s && c.dispose());
    const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), im = g.createImageData(size, size);
    for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    g.putImageData(im, 0, 0);
    let x0 = size, x1 = 0, y0 = size, y1 = 0; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (im.data[(y * size + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 <= x0) return cv.toDataURL('image/png');
    const c2 = document.createElement('canvas'); c2.width = x1 - x0 + 5; c2.height = y1 - y0 + 5; c2.getContext('2d').drawImage(cv, 2 - x0, 2 - y0); return c2.toDataURL('image/png'); // cut to the edges, so small and thin things show large
  }
  // small picture of what is on screen now -> data URL
  snap(scene, t, w = 360, h = 225) {
    this.render(scene, t); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), s = this.r.domElement, k = Math.max(w / s.width, h / s.height);
    g.drawImage(s, (w - s.width * k) / 2, (h - s.height * k) / 2, s.width * k, s.height * k); return cv.toDataURL('image/jpeg', 0.82);
  }
}
