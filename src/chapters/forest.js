import * as K from '../kit.js';
import { ground } from '../world.js';
const { THREE, box, cyl, cone, ball, lathe, tube, torus, shape, mesh, glow, group, at, dark, light, rng, scatter, TAU, clamp, lerp } = K;

// ---------------- palette: deep teal and moss, acid green and hot pink ----------------
const BARK = '#4a3848', BARK2 = '#2f4249', MOSS = '#4f9a45', LEAF = '#14525a', ACID = '#b8ff45', PINK = '#ff4fae', CYAN = '#48f0d8', INK = '#0d1a22';
const PI = Math.PI;
let SOFT; // lit, but with a little light of its own, so friends stay bright at night
const soft = (...g) => { const m = mesh(...g); m.material = SOFT ||= K.toon({ glow: .3 }); return m; };
const UP = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _e = new THREE.Euler();
// a cone growing from p in direction d
const spike = (p, d, r, l, c, seg = 4) => { _q.setFromUnitVectors(UP, new THREE.Vector3(...d).normalize()); _e.setFromQuaternion(_q); return cone(r, l, c, { x: p[0], y: p[1], z: p[2], rx: _e.x, ry: _e.y, rz: _e.z, seg }); };
// shaggy fur over an egg: centre c, radii R; skip(x,y,z of the unit direction) leaves bare places
function fur(c, R, n, len, rad, cols, { skip, droop = .7, seed = 1, seg = 4 } = {}) {
  const q = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, k = Math.sqrt(1 - y * y), a = i * 2.39996, x = Math.cos(a) * k, z = Math.sin(a) * k;
    if (skip?.(x, y, z)) continue;
    out.push(spike([c[0] + x * R[0] * .93, c[1] + y * R[1] * .93, c[2] + z * R[2] * .93], [x / R[0] * R[1], y - droop, z / R[2] * R[1]], rad * (.8 + q() * .5), len * (.7 + q() * .6), cols[i % cols.length], seg));
  }
  return out;
}
// a soft round glow that always faces us
let HALO;
function halo(w, color, size, x, y, z, op = .5) {
  HALO ||= K.canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); s.position.set(x, y, z); s.raycast = () => { }; s.userData.noSticker = s.userData.noHit = true; w.scene.add(s); return s;
}

// ---------------- eyes: white ball, gazing iris, two eyelids that really blink ----------------
function eye(r, iris, skin, { lashes = 0 } = {}) {
  const gaze = group(glow(ball(r * .62, iris, { z: r * .68, sz: .5, seg: 20 }), ball(r * .38, INK, { z: r * .93, sz: .34, seg: 16 }), ball(r * .15, '#ffffff', { x: r * .2, y: r * .23, z: r * 1.03, sz: .35, seg: 10, segy: 8 }), ball(r * .075, '#ffffff', { x: -r * .2, y: -r * .18, z: r * 1.03, sz: .35, seg: 8, segy: 6 })));
  const lidG = k => [ball(r * 1.14, skin, { cut: PI / 2, seg: 20, segy: 9, rz: k }), torus(r * 1.13, r * .085, dark(skin, .5), { rx: PI / 2, seg: 24, seg2: 6 })];
  const up = group(soft(lidG(0), lashes ? [-2, -1, 0, 1, 2].map(i => spike([Math.sin(i * .36) * r * 1.1, 0, Math.cos(i * .36) * r * 1.1], [Math.sin(i * .36), .55, Math.cos(i * .36)], r * .07, r * .55 * lashes, INK)) : []));
  const low = group(soft(lidG(PI)));
  const e = group(glow(ball(r, '#fffdf0', { seg: 22, segy: 16 })), gaze, up, low);
  e.set = (open, sad = 0, smile = 0, side = 1) => { up.rotation.x = lerp(1.62, -.95 + sad * .62 + smile * .1, open); up.rotation.z = -side * sad * .5; low.rotation.x = lerp(-.05, 1.05 - smile * 1.15, open); };
  e.gaze = (x, y) => { gaze.rotation.y = x; gaze.rotation.x = -y; };
  e.set(1); return e;
}
// blinking and looking about, shared by every creature. p: {sad, smile, wide, shut}
function face(eyes, seed = 1) {
  const q = rng(seed); let t = q() * 9, next = 1 + q() * 3, gx = 0, gy = 0, gn = 0;
  const p = { sad: 0, smile: 0, shut: 0 };
  p.update = dt => {
    t += dt; let b = 1; if (t > next) { const k = (t - next) / .22; if (k >= 1) next = t + 1.6 + q() * 3.2; else b = Math.abs(1 - k * 2); }
    if (p.steady) b = 1;
    if (t > gn) { gn = t + 1 + q() * 2.5; gx = (q() - .5) * .34; gy = (q() - .5) * .2; }
    eyes.forEach((e, i) => { e.set(b * (1 - p.shut), p.sad, p.smile, eyes.length > 1 ? (i ? 1 : -1) : 0); e.gaze(gx, gy); });
  };
  p.open = () => eyes.forEach((e, i) => { e.set(1, p.sad, p.smile, eyes.length > 1 ? (i ? 1 : -1) : 0); e.gaze(0, 0); });
  return p;
}
// a bendy limb or neck drawn as many short pieces along a curve
function noodle(n, r0, r1, color) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).scale(.001, .001, .001); const gg = K.paint(g, color);
  const im = new THREE.InstancedMesh(gg, SOFT ||= K.toon({ glow: .3 }), n); im.frustumCulled = false; im.castShadow = true;
  const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()), m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), mid = new THREE.Vector3(), q = new THREE.Quaternion();
  im.bend = (A, B, C) => { c.v0.copy(A); c.v1.copy(B); c.v2.copy(C); for (let i = 0; i < n; i++) { c.getPoint(i / n, a); c.getPoint((i + 1) / n, b); d.subVectors(b, a); const l = d.length(), r = lerp(r0, r1, i / n); q.setFromUnitVectors(UP, d.normalize()); m.compose(mid.addVectors(a, b).multiplyScalar(.5), q, s.set(r, l * 1.35, r).multiplyScalar(1000)); im.setMatrixAt(i, m); } im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; im.computeBoundingBox(); };
  return im;
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ================ ZOG: round, shaggy, orange, one big eye, two tiny feet ================
function makeZog(pic = false) {
  const C = '#ff8c22', C2 = '#ff6a14', C3 = '#ffb23e', R = .3, rig = group(), body = group();
  const q = rng(7);
  body.add(soft(ball(R, C, { seg: 24, segy: 18 }), fur([0, 0, 0], [R, R, R], pic ? 90 : 250, pic ? .12 : .115, pic ? .055 : .038, [C, C2, C3, C], { skip: (x, y, z) => z > .5 && y > -.62 && y < .72 && Math.abs(x) < .7, droop: .75, seed: 7 }),
    // ruff round the eye
    Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU; return spike([Math.cos(a) * .15, .06 + Math.sin(a) * .15, .25], [Math.cos(a), Math.sin(a), .25 + q() * .3], .026, .07 + q() * .035, i % 2 ? C3 : C); })));
  const e = eye(.135, '#18b7a0', C2); e.position.set(0, .06, .22); body.add(e);
  // mouth: a grin, or wide open
  const grin = soft(tube([[-.11, -.128, .262], [-.05, -.165, .292], [.02, -.172, .298], [.11, -.125, .262]], .014, '#5a1430', { seg: 16 }), box(.032, .036, .014, '#fff8e6', { x: .045, y: -.195, z: .296, rz: .1 }));
  const gape = group(soft(ball(.095, '#4a0f28', { y: -.165, z: .245, sy: .66, sz: .55 }), ball(.055, '#ff6f9c', { y: -.195, z: .275, sy: .42, sz: .55 }), [-1, 1].map(a => box(.033, .038, .016, '#fff8e6', { x: a * .033, y: -.14, z: .296 })))); gape.visible = false; body.add(grin, gape);
  // three curly hairs on top
  const top = group(soft([[-.07, -.16, C2], [0, .02, C3], [.07, .17, C2]].map(([x, b, c]) => [tube([[x, 0, 0], [x + b * .3, .09, 0], [x + b * .9, .15, .01], [x + b * 1.15, .1, .02], [x + b * .9, .08, .02]], .014, c, { seg: 16, seg2: 6 }), ball(.022, c, { x: x + b * .9, y: .08, z: .02 })]))); top.position.y = R - .03; body.add(top);
  const arm = a => { const g = group(soft(tube([[0, 0, 0], [a * .09, -.02, .03], [a * .15, -.01, .08]], .034, C2, { seg: 8 }), ball(.05, C3, { x: a * .16, z: .09 }), [-1, 0, 1].map(i => tube([[a * .17, 0, .1], [a * .215, i * .035, .12]], .016, C3, { seg: 3 })))); g.position.set(a * .26, -.07, .06); body.add(g); return g; };
  const armL = arm(-1), armR = arm(1);
  // name tag on a string
  const tag = K.picture(.23, .13, (g, W, H) => { g.fillStyle = '#fff6da'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a2145'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = '#1c1433'; g.font = `700 ${H * .72}px ${K.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ZOG', W / 2, H * .55); }, { px: 600, glow: .8 });
  tag.position.set(.02, -.268, .325); tag.rotation.x = -.05;
  body.add(tag, soft(tube([[-.21, -.1, .2], [-.1, -.2, .3], [-.08, -.215, .322]], .008, '#2a2145'), tube([[.23, -.1, .19], [.14, -.2, .295], [.12, -.215, .32]], .008, '#2a2145'), ball(.016, '#ffe24a', { x: -.08, y: -.212, z: .328 }), ball(.016, '#ffe24a', { x: .12, y: -.212, z: .328 })));
  body.position.y = .39; rig.add(body);
  const foot = a => { const f = group(soft(ball(.085, '#b84a12', { y: .045, sy: .55, sz: 1.3, z: .02 }), [-1, 0, 1].map(i => ball(.033, '#ffd9a0', { x: i * .05, y: .033, z: .125 - Math.abs(i) * .012, sy: .8 })), cyl(.03, .035, .1, '#b84a12', { y: .03, z: -.02 }))); f.position.set(a * .13, 0, .09); rig.add(f); return f; };
  const fL = foot(-1), fR = foot(1);
  const z = group(rig); const F = face([e], 3); z.f = F; z.walk = false; z.open = false; z.point = 0; z.cheer = 0; z.fluff = 0; z.hop = 0;
  let t = 0;
  z.update = dt => {
    t += dt; F.update(dt); const br = Math.sin(t * 2.6) * .025;
    body.scale.set(1 - br * .6 + z.fluff * .12, 1 + br + z.fluff * .12, 1 - br * .6 + z.fluff * .12);
    const wd = z.walk ? Math.sin(t * 11) : 0; rig.rotation.z = wd * .2; fL.position.y = Math.max(0, wd) * .07; fR.position.y = Math.max(0, -wd) * .07;
    rig.position.y = z.hop + (z.cheer ? Math.abs(Math.sin(t * 7)) * .13 : 0) + Math.abs(wd) * .03;
    top.rotation.z = Math.sin(t * 2.1) * .16 + wd * .3; top.rotation.x = Math.sin(t * 1.7) * .1;
    armL.rotation.z = z.cheer ? -.9 - Math.sin(t * 9) * .35 : -.15 + Math.sin(t * 2.6) * .08;
    armR.rotation.z = z.cheer ? .9 + Math.sin(t * 9 + 1) * .35 : z.point ? .25 : .15 - Math.sin(t * 2.6) * .08;
    armR.rotation.y = z.point * -.25; armR.scale.setScalar(1 + z.point * 1.1);
    grin.visible = !z.open; gape.visible = !!z.open; if (z.open) gape.scale.y = 1 + Math.sin(t * 12) * .12;
  };
  z.update(0); return z;
}

// ================ BLIM: a small pink floating jelly lantern that giggles ================
const bellPts = r => [[r * .86, -r * .5], [r * 1.02, -r * .2], [r, r * .25], [r * .8, r * .66], [r * .45, r * .92], [.001, r]];
const blimBody = (r, few) => [lathe(bellPts(r), PINK, { seg: few ? 14 : 24, c2: '#c43fd0' }), ball(r * .87, '#ffb8e4', { y: -r * .42, sy: .22, seg: few ? 10 : 16, segy: few ? 6 : 12 }), Array.from({ length: few ? 8 : 11 }, (_, i) => { const n = few ? 8 : 11, a = i / n * TAU; return ball(r * (few ? .25 : .2), '#ff86cd', { x: Math.cos(a) * r * .84, y: -r * .5, z: Math.sin(a) * r * .84, seg: few ? 6 : 16, segy: few ? 4 : 12 }); }),
  ball(r * .2, '#ffe6f6', { x: -r * .42, y: r * .58, z: r * .58, sy: .7, sz: .4, rz: .5 }), torus(r * .22, r * .06, '#ffe27a', { y: r * 1.13, seg: few ? 10 : 22, seg2: few ? 4 : 8 }), cyl(r * .26, r * .32, r * .12, '#ffe27a', { y: r * .93 })];
const tent = (r, i, n, few) => { const a = i / n * TAU + .3, x = Math.cos(a) * r * .6, z = Math.sin(a) * r * .6, s = i % 2 ? 1 : -1; return [tube([[x, -r * .5, z], [x * 1.2 + s * r * .18, -r * 1.05, z], [x - s * r * .14, -r * 1.55, z * 1.1], [x + s * r * .2, -r * (2 + (i % 3) * .18), z]], r * .075, i % 2 ? '#ff9ad6' : '#d86bff', { seg: few ? 7 : 16, seg2: few ? 3 : 5 }), ball(r * .12, '#ffe6f6', { x: x + s * r * .2, y: -r * (2 + (i % 3) * .18), z, seg: few ? 5 : 16, segy: few ? 4 : 12 })]; };
function makeBlim(w, { r = .17, hero = false, seed = 1 } = {}) {
  const g = group(), rig = group(); let F = null, tents = [], bell;
  if (hero) {
    bell = group(glow(blimBody(r))); rig.add(bell);
    tents = [0, 1, 2, 3, 4, 5].map(i => { const t = group(glow(tent(r, i, 6))); rig.add(t); return t; });
    const eyes = [-1, 1].map(a => { const e = eye(r * .28, '#6a2ad8', '#ff8fd0', { lashes: .7 }); e.position.set(a * r * .36, r * .06, r * .86); e.rotation.y = a * .2; bell.add(e); return e; }); F = face(eyes, seed); F.smile = .25;
    bell.add(glow(tube([[-r * .18, -r * .27, r * 1.0], [0, -r * .36, r * 1.02], [r * .18, -r * .27, r * 1.0]], r * .04, '#7a1450'), [-1, 1].map(a => ball(r * .13, '#ff2f86', { x: a * r * .64, y: -r * .18, z: r * .73, sz: .35, ry: a * .7 }))));
  } else {
    bell = group(glow(blimBody(r, true), [0, 1, 2, 3, 4].map(i => tent(r, i, 5, true)), [-1, 1].map(a => [ball(r * .2, '#fffdf0', { x: a * r * .34, y: r * .05, z: r * .92, sz: .5, seg: 8, segy: 6 }), ball(r * .12, INK, { x: a * r * .34, y: r * .04, z: r * 1.02, sz: .4, seg: 8, segy: 6 }), ball(r * .04, '#ffffff', { x: a * r * .34 + r * .05, y: r * .1, z: r * 1.08, seg: 8, segy: 6 })]), tube([[-r * .14, -r * .25, r], [0, -r * .33, r * 1.02], [r * .14, -r * .25, r]], r * .04, '#7a1450'))); rig.add(bell);
  }
  g.add(rig); const h = halo(w, '#ff5fc0', r * 6.5, 0, 0, 0, .42); let t = seed * 1.7; g.giggle = 0;
  g.update = dt => {
    t += dt; const p = Math.sin(t * 2.4); bell.scale.set(1 + p * .05, 1 - p * .06, 1 + p * .05); rig.position.y = Math.sin(t * 1.5) * .07 + (g.giggle ? Math.abs(Math.sin(t * 17)) * .05 : 0); rig.rotation.z = Math.sin(t * 1.1) * .12 + (g.giggle ? Math.sin(t * 23) * .1 : 0);
    tents.forEach((c, i) => { c.rotation.z = Math.sin(t * 2.4 - i) * .1; c.rotation.x = Math.cos(t * 2 - i * 1.3) * .1; }); F?.update(dt);
    h.position.set(g.position.x, g.position.y + rig.position.y, g.position.z); h.visible = g.visible;
  };
  return g;
}

// ================ QUIB: blue, long thin legs and neck, flat beak, very shy ================
function makeQuib() {
  const C = '#2f7dff', C2 = '#1f55c8', C3 = '#a6dcff', g = group(), rig = group();
  const legs = [-1, 1].map(a => { const l = group(soft(tube([[a * .11, .9, -.02], [a * .14, .62, .06], [a * .13, .5, -.1]], .032, C2, { seg: 10 }), ball(.055, C, { x: a * .13, y: .5, z: -.1 }), tube([[a * .13, .5, -.1], [a * .13, .25, -.02], [a * .14, .03, .02]], .028, C2, { seg: 10 }), [-1, 0, 1].map(i => [tube([[a * .14, .035, .02], [a * .14 + i * .07, .025, .14], [a * .14 + i * .11, .015, .2]], .022, '#ffb03a', { seg: 5 }), ball(.026, '#ffb03a', { x: a * .14 + i * .11, y: .02, z: .2 })]))); rig.add(l); return l; });
  const body = group(soft(ball(.27, C, { sx: .95, sy: .82, sz: 1.12, seg: 22 }), ball(.21, C3, { y: -.055, z: .14, sx: .95, sy: .8 }), fur([0, 0, -.02], [.27, .23, .3], 130, .09, .028, [C, C2], { skip: (x, y, z) => z > .25 || y < -.3, droop: .2 }),
    [-2, -1, 0, 1, 2].map(i => [tube([[i * .04, .03, -.26], [i * .11, .17, -.42], [i * .17, .32 - Math.abs(i) * .04, -.46], [i * .2, .37 - Math.abs(i) * .05, -.38]], .022, i % 2 ? C2 : C, { seg: 14 }), ball(.042, i % 2 ? PINK : C3, { x: i * .2, y: .37 - Math.abs(i) * .05, z: -.38 })])));
  body.position.y = 1; rig.add(body);
  const wing = a => { const w = group(soft([0, 1, 2, 3, 4].map(i => ball(.095, i % 2 ? C2 : C, { x: a * .01, y: -.02 - i * .012, z: -.05 - i * .035, sx: .28, sy: .62, sz: 2 - i * .12, rx: -.18 - i * .2 })), ball(.1, C3, { x: a * .024, sx: .25, sy: .8, sz: 1.3 }))); rig.add(w); return w; };
  const wL = wing(-1), wR = wing(1);
  const neck = noodle(26, .075, .05, C); rig.add(neck);
  const head = group(soft(ball(.17, C, { sy: .95, seg: 22 }), ball(.12, C3, { y: -.055, z: .085, sx: 1.05, sy: .7 }),
    [[-.06, -.5], [0, 0], [.07, .55]].map(([x, b], i) => [tube([[x * .4, .14, -.02], [x, .25, -.05], [x * 1.9, .31 + (i === 1 ? .06 : 0), -.02]], .011, C2, { seg: 10 }), ball(.036, PINK, { x: x * 1.9, y: .31 + (i === 1 ? .06 : 0), z: -.02 })]),
    [-1, 1].map(a => ball(.033, '#ff8fc4', { x: a * .13, y: -.04, z: .1, sz: .35, ry: a * .9 }))));
  const eyes = [-1, 1].map(a => { const e = eye(.072, '#8a3cff', C2, { lashes: 1 }); e.position.set(a * .078, .045, .125); e.rotation.y = a * .2; head.add(e); return e; });
  const flat = (y, z, sx, sy) => ball(.1, '#ffb03a', { y, z, sx, sy, sz: 1.35, seg: 20 });
  head.add(soft(tube([[0, -.035, .11], [0, -.05, .2]], .045, '#ff9a2a', { seg: 4 }), flat(-.052, .235, 1.05, .2), flat(-.085, .215, .9, .14), [-1, 1].map(a => ball(.01, '#8a4a10', { x: a * .025, y: -.03, z: .24 }))));
  rig.add(head); g.add(rig);
  const F = face(eyes, 11); g.f = F; g.up = 0; g.shy = 0; g.walk = false; let t = 2, up = 0, shy = 0;
  const A = V3(0, 1.03, .2), B = V3(0, 0, 0), H = V3(0, 0, 0), lo = V3(0, .72, .62), hi = V3(0, 1.74, .27), hide = V3(.02, 1.2, .3);
  g.update = dt => {
    t += dt; F.shut = shy > .5 ? 1 : 0; F.update(dt); const k = 1 - Math.exp(-dt * 7); up = dt ? lerp(up, g.up, k) : g.up; shy = dt ? lerp(shy, g.shy, k) : g.shy;
    H.lerpVectors(lo, hi, up).lerp(hide, shy); H.x += Math.sin(t * 1.3) * .04 * (1 - shy) + (shy > .5 ? Math.sin(t * 30) * .006 : 0); H.y += Math.sin(t * 1.9) * .025;
    B.set(H.x * .3, lerp(1.25, 1.35, up), lerp(.62, .55, up) - .06 * shy); neck.bend(A, B, H); head.position.copy(H); head.rotation.y = Math.sin(t * .8) * .2 * (1 - shy) - shy * .35; head.rotation.x = shy * .28; head.rotation.z = Math.sin(t * .6) * .08 + shy * .12;
    body.position.y = 1 + Math.sin(t * 1.9) * .012;
    // wings rest on the sides; when shy one comes up in front of the face
    wL.position.set(-.27, 1.02, 0); wL.rotation.set(-.1 - Math.max(0, Math.sin(t * .9) - .92) * 4, 0, 0);
    wR.position.set(lerp(.27, .1, shy), lerp(1.02, 1.17, shy), lerp(0, .5, shy)); wR.rotation.set(lerp(-.1, .3, shy), shy * 1.35, shy * .25); wR.scale.setScalar(1 + shy * .6);
    const wd = g.walk ? Math.sin(t * 8) : 0; legs[0].position.y = Math.max(0, wd) * .12; legs[1].position.y = Math.max(0, -wd) * .12; rig.rotation.z = wd * .05;
  };
  g.update(0); return g;
}

// ================ FROG ================
function makeFrog() {
  const C = '#63dc2f', C2 = '#3aa82c', C3 = '#e8ff9a', g = group(), rig = group();
  rig.add(soft(ball(.2, C, { y: .17, sx: 1.2, sy: .82, sz: 1.02, seg: 24 }), ball(.155, C3, { y: .12, z: .09, sx: 1.3, sy: .72 }),
    [-1, 1].map(a => [ball(.115, C2, { x: a * .235, y: .11, z: -.05, sx: .75, sy: .85, sz: 1.35, ry: a * .25 }), tube([[a * .29, .1, -.05], [a * .34, .045, .07], [a * .28, .025, .17]], .034, C2, { seg: 8 }), [-1, 0, 1].map(i => ball(.027, C3, { x: a * .28 + i * .045, y: .022, z: .2, sy: .7 })), tube([[a * .12, .12, .14], [a * .15, .03, .2]], .035, C, { seg: 4 }), [-1, 0, 1].map(i => ball(.024, C3, { x: a * .15 + i * .038, y: .022, z: .23, sy: .7 }))]),
    [[-.1, .31, -.05], [.06, .32, -.1], [.14, .27, -.04], [-.02, .33, -.02]].map(([x, y, z]) => ball(.028, C2, { x, y, z, sy: .45 })),
    tube([[-.17, .2, .14], [-.08, .155, .215], [0, .148, .228], [.08, .155, .215], [.17, .2, .14]], .011, '#14502a', { seg: 20 }), [-1, 1].map(a => [ball(.011, '#14502a', { x: a * .035, y: .23, z: .2 }), ball(.032, '#ff9ab0', { x: a * .17, y: .17, z: .13, sz: .4, ry: a * .8, sy: .7 })]),
    [-1, 1].map(a => ball(.095, C, { x: a * .11, y: .32, z: .04 }))));
  const eyes = [-1, 1].map(a => { const e = eye(.075, '#ffb51e', C2); e.position.set(a * .112, .355, .085); e.rotation.y = a * .15; rig.add(e); return e; });
  const throat = group(soft(ball(.09, '#fbffc8', { sy: .7 }))); throat.position.set(0, .11, .16); rig.add(throat); g.add(rig);
  const F = face(eyes, 5); g.f = F; g.puff = 0; let t = 0;
  g.update = dt => { t += dt; F.update(dt); const c = g.puff || (t % 5 < .7 ? 1 : 0); throat.scale.setScalar(.55 + c * (.6 + Math.sin(t * 22) * .25)); rig.scale.y = 1 + Math.sin(t * 2.4) * .02; };
  g.update(0); return g;
}

// ================ FISH ================
function makeFish() {
  const S = '#d8ecff', S2 = '#8fb8e8', F = '#ff9a5a';
  const tail = group(soft(shape([[0, .015], [-.19, .16], [-.14, 0], [-.19, -.16], [0, -.015]], .03, F, { ry: -PI / 2 })));
  tail.position.z = -.22;
  const body = soft(ball(.15, S, { sx: .62, sy: .95, sz: 1.75, seg: 24, c2: S2 }),
    shape([[-.1, 0], [-.02, .13], [.09, .09], [.11, 0]], .025, F, { ry: -PI / 2, y: .11, z: -.02 }),
    [-1, 1].map(a => [shape([[0, 0], [-.11, -.07], [-.02, -.09]], .016, F, { x: a * .095, y: -.04, z: .04, ry: -PI / 2 }), ball(.056, '#fffdf0', { x: a * .072, y: .035, z: .155, sx: .55 }), ball(.033, INK, { x: a * .1, y: .035, z: .165, sx: .45 }), ball(.011, '#ffffff', { x: a * .116, y: .05, z: .178 }),
      [[.02, .05], [-.045, .075], [-.05, -.01], [-.11, .045], [-.115, -.035]].map(([z, y]) => ball(.014, S2, { x: a * .09, y, z, sx: .5, seg: 8, segy: 6 }))]),
    torus(.033, .012, '#e8687a', { z: .262, y: -.02, seg: 12 }));
  const g = group(body, tail); let t = 0; g.update = dt => { t += dt; tail.rotation.y = Math.sin(t * 7) * .35; }; return g;
}

// ================ OWL ================
function makeOwl() {
  const C = '#a8693a', C2 = '#6f4026', C3 = '#f0d29a', g = group();
  g.add(soft(lathe([[0, .02], [.14, .05], [.2, .17], [.185, .3], [.13, .4], [0, .42]], C, { seg: 22 }), ball(.15, C3, { y: .19, z: .075, sy: 1.1, sz: .8 }),
    [[-.06, .25], [.06, .25], [0, .19], [-.08, .14], [.08, .14], [0, .09]].map(([x, y]) => tube([[x - .028, y + .016, .2 - Math.abs(x) * .5], [x, y - .008, .212 - Math.abs(x) * .5], [x + .028, y + .016, .2 - Math.abs(x) * .5]], .008, C2, { seg: 6 })),
    [-1, 0, 1].map(i => cone(.04, .15, C2, { x: i * .05, y: .09, z: -.14, rx: -2.3 - Math.abs(i) * .1, rz: i * .3 })),
    [-1, 1].map(a => [-1, 0, 1].map(i => tube([[a * .07 + i * .025, .05, .06], [a * .07 + i * .035, .012, .11], [a * .07 + i * .035, -.035, .1]], .014, '#ffa62b', { seg: 6 })))));
  const wing = a => { const w = group(soft(ball(.11, C2, { x: a * .02, y: -.11, sx: .34, sy: 1.35, sz: .95 }), [-1, 0, 1].map(i => cone(.028, .1, C2, { x: a * .02, y: -.22, z: i * .045, rx: PI + i * .2 })), [0, 1].map(i => ball(.025, C3, { x: a * .058, y: -.07 - i * .07, z: .02, sx: .3 })))); w.position.set(a * .17, .31, 0); g.add(w); return w; };
  const wL = wing(-1), wR = wing(1);
  const head = group(soft(ball(.175, C, { sx: 1.12, sy: .92, seg: 24 }), [-1, 1].map(a => [ball(.105, C3, { x: a * .082, y: .005, z: .11, sz: .55 }), torus(.1, .016, C2, { x: a * .082, y: .008, z: .155 }), cone(.052, .14, C2, { x: a * .12, y: .11, rz: -a * .55, seg: 5 }), cone(.028, .09, C3, { x: a * .125, y: .125, z: .02, rz: -a * .55, seg: 4 })]), cone(.033, .09, '#ffa62b', { y: -.025, z: .18, rx: 2.5, seg: 8 })));
  const eyes = [-1, 1].map(a => { const e = eye(.07, '#ffb000', C2); e.position.set(a * .082, .015, .148); head.add(e); return e; });
  head.position.y = .52; g.add(head);
  const F = face(eyes, 21); g.f = F; g.spin = 0; g.flap = 0; let t = 0;
  g.update = dt => { t += dt; F.update(dt); head.rotation.y = g.spin || Math.sin(t * .6) * .3; head.rotation.z = Math.sin(t * .9) * .07; const f = g.flap ? Math.abs(Math.sin(t * 13)) * 1.5 : Math.max(0, Math.sin(t * .8) - .93) * 3; wL.rotation.z = -f; wR.rotation.z = f; };
  g.update(0); return g;
}
function makeBug() {
  const g = group(soft(ball(.09, '#a94cff', { y: .08, sy: .75, sz: 1.2, z: -.04 }), tube([[0, .15, -.11], [0, .157, -.03], [0, .14, .05]], .007, INK), [[-.045, .135, -.06], [.05, .135, -.02], [.035, .125, -.1]].map(([x, y, z]) => ball(.018, ACID, { x, y, z, sy: .5 })), ball(.062, '#ffd23a', { y: .08, z: .08 }),
    [-1, 1].map(a => [tube([[a * .025, .13, .09], [a * .05, .2, .12], [a * .085, .21, .14]], .007, INK), ball(.016, PINK, { x: a * .085, y: .21, z: .14 }), [-.08, -.02, .04].map(z => tube([[a * .06, .06, z], [a * .11, .065, z + .01], [a * .13, .005, z + .03]], .009, INK, { seg: 5 }))])),
    glow([-1, 1].map(a => [ball(.027, '#fffdf0', { x: a * .028, y: .1, z: .125 }), ball(.015, INK, { x: a * .03, y: .1, z: .148 }), ball(.005, '#ffffff', { x: a * .036, y: .108, z: .163 })])));
  return g;
}

// ================ GROMP: a mossy hill that is alive ================
function makeGromp() {
  const C = '#6f8c3c', C2 = '#55702f', C3 = '#8aa646', BR = '#7a5c34', PAD = '#e0b078', g = group(), rig = group();
  const q = rng(31);
  const moss = []; // things growing on its back, like on a hill
  for (const [x, y, z, k] of [[-1.35, 2.62, -.9, 1], [1.2, 2.85, -.75, .8], [.2, 3.14, -1, 1.15], [-.6, 3.02, -.35, .65], [1.7, 2.05, -.8, .7]]) moss.push(cyl(.035 * k, .06 * k, .3 * k, '#e8dcc0', { x, y, z }), ball(.17 * k, k > .9 ? PINK : ACID, { x, y: y + .3 * k, z, cut: PI / 2, sy: .7 }));
  for (const [x, y, z, h] of [[-.8, 2.95, -.95, .8], [.9, 2.96, -1.15, .6], [-1.75, 2.15, -.6, .55]]) moss.push(cyl(.04, .07, h * .4, BARK, { x, y, z }), cone(h * .3, h * .55, '#2f7a4a', { x, y: y + h * .25, z, seg: 8 }), cone(h * .22, h * .45, '#3f9455', { x, y: y + h * .55, z, seg: 8 }));
  rig.add(mesh(ball(1.6, C2, { y: 1.45, z: -.55, sx: 1.18, sy: 1.08, sz: .92, seg: 40, segy: 28, c2: BR }),
    fur([0, 1.45, -.55], [1.89, 1.73, 1.47], 850, .34, .085, [C, C2, C3, BR, C], { skip: (x, y, z) => y < -.72 || (z > .55 && y < .45 && Math.abs(x) < .62), droop: 1.1, seed: 3 }),
    Array.from({ length: 16 }, (_, i) => { const a = q() * TAU, y = .3 + q() * .6, k = Math.sqrt(1 - y * y); return ball(.24 + q() * .15, i % 2 ? '#64b04a' : MOSS, { x: Math.cos(a) * k * 1.85, y: 1.45 + y * 1.7, z: -.55 + Math.sin(a) * k * 1.42, sy: .45 }); }), moss));
  rig.add(soft(ball(.95, '#b9a96a', { y: 1.15, z: .5, sx: 1.12, sy: 1.05, sz: .62, seg: 28 }), [0, 1, 2].map(i => torus(.35 - i * .04, .02, '#9a8a50', { y: 1.25 - i * .28, z: 1.08 - i * .02 - (i === 2 ? .08 : 0), rz: PI, arc: PI, seg: 16 }))));
  // ---- head ----
  const head = group(); head.position.set(0, 2.55, .5);
  head.add(soft(ball(.98, C, { sx: 1.14, sy: .95, sz: .9, seg: 36, segy: 26 }), fur([0, 0, 0], [1.12, .93, .88], 430, .24, .062, [C, C3, C2, C], { skip: (x, y, z) => z > .42 && y < .72, droop: .85, seed: 5 }),
    ball(.56, C3, { y: -.42, z: .42, sx: 1.45, sy: .8, sz: .9, seg: 26 }),
    // hair on top
    Array.from({ length: 16 }, (_, i) => spike([(i - 7.5) * .055, .86 - Math.abs(i - 7.5) * .012, .2 + (i % 3) * .08], [(i - 7.5) * .12, 1, .35 - (i % 3) * .2], .055, .28 + q() * .18, i % 2 ? C3 : C2))));
  const eyes = [-1, 1].map(a => { const e = eye(.235, '#ffc814', C2); e.position.set(a * .41, .17, .75); e.rotation.y = a * .1; head.add(e); return e; });
  const brows = [-1, 1].map(a => { const b = group(soft(Array.from({ length: 9 }, (_, i) => spike([(i - 4) * .058, -Math.abs(i - 4) * .014, -Math.abs(i - 4) * .012], [(i - 4) * .12 + a * .25, .55, .75], .05, .15 + (i % 2) * .06, i % 2 ? C3 : BR)), tube([[-.24, -.05, -.03], [0, .012, .03], [.24, -.05, -.03]], .06, C2, { seg: 8 }))); b.position.set(a * .43, .5, .88); head.add(b); return b; });
  const nose = group(soft(ball(.25, '#d98a70', { sx: 1.3, sy: .9, sz: 1.05, seg: 28 }), ball(.09, '#ffb8a0', { x: -.09, y: .1, z: .2, sx: 1.3, sy: .7, sz: .5 }), [-1, 1].map(a => ball(.066, '#5a2a28', { x: a * .125, y: -.055, z: .235, sy: .8, sz: .55, rz: a * .4 })))); nose.position.set(0, -.19, .98); head.add(nose);
  // mouth: sad, happy and open
  const mY = -.6, frown = soft(tube([[-.42, mY - .1, .86], [-.2, mY + .03, .98], [0, mY + .05, 1.0], [.2, mY + .03, .98], [.42, mY - .1, .86]], .032, '#3a1d18', { seg: 24 }));
  const smile = soft(tube([[-.5, mY + .1, .82], [-.25, mY - .09, .96], [0, mY - .12, .99], [.25, mY - .09, .96], [.5, mY + .1, .82]], .034, '#3a1d18', { seg: 24 }), [-1, 1].map(a => ball(.13, '#e8806a', { x: a * .68, y: -.3, z: .66, sz: .3, sy: .7, ry: a * .7 })));
  const gape = soft(ball(.26, '#4a1420', { y: mY - .03, z: .84, sx: 1.4, sy: .78, sz: .55 }), ball(.15, '#f0788a', { y: mY - .13, z: .93, sx: 1.4, sy: .45, sz: .6 }));
  head.add(frown, smile, gape);
  head.add(soft([-1, 1].map(a => [tube([[a * .5, -.72, .74], [a * .66, -.66, .9], [a * .72, -.46, .98], [a * .68, -.28, .98]], .09, '#fff2cc', { seg: 14, seg2: 10 }), spike([a * .68, -.3, .98], [-a * .12, 1, -.05], .09, .22, '#fff2cc', 10), torus(.11, .04, C2, { x: a * .52, y: -.71, z: .76, rx: 1.1, ry: a * .5 })])));
  const ears = [-1, 1].map(a => { const e = group(soft(ball(.17, C3, { x: a * .1, y: .07, sx: .95, sy: 1.1, sz: .45 }), ball(.11, '#ff8fa8', { x: a * .1, y: .07, z: .055, sy: 1.15, sz: .35 }), tube([[0, -.03, 0], [a * .08, .03, 0]], .07, C3, { seg: 4 }), spike([a * .14, .2, 0], [a * .55, 1, 0], .085, .17, C3, 8), spike([a * .2, .3, 0], [a * .55, 1, 0], .03, .1, C2, 5))); e.position.set(a * 1.04, .43, .12); e.rotation.z = -a * .35; e.scale.setScalar(1.12); head.add(e); return e; });
  rig.add(head);
  // ---- big arms and hands ----
  const hand = (a, c = C2) => [ball(.3, c, { sy: .62, sz: 1.1 }), ball(.21, PAD, { y: .1, z: .08, sy: .45, sz: 1.1 }), [-1, 0, 1].map(i => [ball(.13, c, { x: i * .2, y: .02, z: .34 - Math.abs(i) * .05 }), ball(.06, '#fff2cc', { x: i * .21, y: .01, z: .46 - Math.abs(i) * .06, sz: 1.3 })]), ball(.12, c, { x: -a * .31, y: .03, z: .08 })];
  const arms = [-1, 1].map(a => { const limb = noodle(22, .34, .19, C2), h = group(mesh(hand(a))), sh = V3(a * 1.55, 2.0, -.2), rest = V3(a * 1.92, .24, .75), g2 = group(limb, h, at(mesh(ball(.42, C, {}), fur([0, 0, 0], [.42, .42, .42], 70, .22, .06, [C, C2], { droop: 1, seed: 9 })), sh.x, sh.y, sh.z)); rig.add(g2);
    const mid = V3(0, 0, 0); g2.set = p => { h.position.copy(p); mid.addVectors(sh, p).multiplyScalar(.5); mid.x += a * .55; mid.z += .1; limb.bend(sh, mid, p); }; g2.set(rest); g2.rest = rest; g2.hand = h; return g2; });
  // ---- feet: one stuck right out, the other tucked in ----
  const sole = [ball(.47, PAD, { sx: 1.0, sy: 1.14, sz: .34, z: .06, seg: 26 }), ball(.25, '#c8906a', { y: -.1, z: .2, sx: 1.1, sy: .95, sz: .22 }), [[-.34, .5], [0, .61], [.34, .5]].map(([x, y]) => [ball(.19, C, { x, y, z: -.02 }), ball(.125, '#c8906a', { x, y: y - .015, z: .14, sz: .5 }), spike([x, y + .15, 0], [x * .5, 1, .25], .06, .16, '#fff2cc', 8)])];
  const foot = group(mesh(ball(.56, C2, { sy: 1.14, sz: .55, z: -.14, seg: 24 }), fur([0, 0, -.2], [.57, .66, .36], 110, .2, .055, [C, C2, C3], { skip: (x, y, z) => z > .25, droop: .8, seed: 13 })), soft(sole)); foot.position.set(-.85, .72, 2.12); rig.add(foot);
  const leg = noodle(14, .5, .38, C2); leg.bend(V3(-.9, .8, .2), V3(-1.1, 1.0, 1.3), V3(-.85, .72, 1.9)); rig.add(leg);
  const foot2 = group(mesh(ball(.45, C2, { sy: .62, sz: 1.25 }), fur([0, 0, 0], [.45, .29, .56], 90, .18, .05, [C, C2], { droop: 1, seed: 17, skip: (x, y, z) => z > .7 || y < -.4 }), [-1, 0, 1].map(i => [ball(.16, C, { x: i * .24, y: -.1, z: .52 - Math.abs(i) * .08 }), spike([i * .25, -.1, .64 - Math.abs(i) * .08], [i * .2, .2, 1], .05, .14, '#fff2cc', 8)]))); foot2.position.set(1.05, .3, 1.25); foot2.rotation.y = .35; rig.add(foot2);
  // ---- the stick in the foot ----
  const stick = group(mesh(cyl(.072, .09, .8, '#c78a4a', { y: -.05, seg: 9, fn: v => { v.x += Math.sin(v.y * 6) * .025; } }), cyl(.076, .076, .07, '#e8c089', { y: .73, seg: 9 }), tube([[0, .42, 0], [.14, .55, 0], [.2, .7, .02]], .032, '#c78a4a', { seg: 8 }), [[.23, .76, .03, -.7], [.13, .69, .01, .8]].map(([x, y, z, r]) => ball(.09, ACID, { x, y, z, sx: .55, sz: .18, rz: r })), [.18, .4].map(y => torus(.084, .014, '#8a5a32', { y, rx: PI / 2 }))));
  stick.rotation.x = 1.12; stick.position.set(-.85, .66, 2.3); rig.add(stick);
  const sore = soft(torus(.15, .045, '#ff6f8e', { seg: 20 })); sore.position.set(-.85, .66, 2.35); rig.add(sore);
  const tears = [-1, 1].map(a => { const t = glow(lathe([[0, 0], [.055, .025], [.06, .065], [.035, .12], [0, .19]], '#8fe4ff')); head.add(t); t.visible = false; return t; });
  g.add(rig);
  const F = face(eyes, 41); g.f = F; g.head = head; g.nose = nose; g.ears = ears; g.foot = foot; g.stick = stick; g.sore = sore; g.arms = arms; g.rig = rig; g.mood = 'sad'; g.sniff = 0; g.flap = 0; g.yelp = 0; g.hop = 0; let t = 0;
  g.update = dt => {
    t += dt; const sad = g.mood === 'sad', hap = g.mood === 'happy'; F.sad = sad ? .75 : 0; F.smile = hap ? .32 : 0; F.update(dt);
    const br = Math.sin(t * 1.3) * .012; rig.scale.set(1 - br * .5, 1 + br, 1 - br * .5); rig.position.y = g.hop;
    head.position.y = 2.55 + Math.sin(t * 1.3) * .025 - (sad ? .03 : 0); head.rotation.z = Math.sin(t * .5) * .03; head.rotation.x = sad ? .05 : hap ? -.04 : 0;
    brows.forEach((b, i) => { const a = i ? 1 : -1; b.rotation.z = -a * (sad ? .42 : hap ? -.06 : .05); b.position.y = .5 + (hap ? .07 : 0) + (g.yelp ? .12 : 0); });
    frown.visible = sad && !g.yelp; smile.visible = hap && !g.yelp; gape.visible = !!g.yelp;
    const sn = (g.sniff ? Math.abs(Math.sin(t * 11)) * .14 : Math.max(0, Math.sin(t * 1.7) - .8) * .3); nose.scale.set(1 + sn, 1 + sn * .7, 1 + sn);
    ears.forEach((e, i) => { const a = i ? 1 : -1; e.rotation.y = g.flap ? Math.sin(t * 17) * .7 * a : Math.max(0, Math.sin(t * 1.9 + i * 2) - .9) * 5 * a; });
    tears.forEach((tr, i) => { const a = i ? 1 : -1, k = (t * .55 + i * .47) % 1; tr.visible = sad; tr.position.set(a * (.55 + k * .1), -.04 - k * .62, .99 - k * .05); tr.scale.setScalar(.6 + Math.min(1, k * 3) * .6); });
  };
  g.update(0); return g;
}

// ---------------- plants and things ----------------
// a tall twisted tree with thick roots; the trunk leans and winds
function twisted(seed, { h = 8, r = .34, bark = BARK, leaf = LEAF, cheap = false } = {}) {
  const q = rng(seed), a0 = q() * 6, sway = y => [Math.sin(y * .75 + a0) * .28 * Math.min(1, y / 2), Math.cos(y * .6 + a0) * .2 * Math.min(1, y / 2)];
  const g = [cyl(r * .5, r * 1.15, h, bark, { seg: cheap ? 6 : 8, segy: cheap ? 4 : 8, fn: v => { const [x, z] = sway(v.y), k = 1 + Math.max(0, .7 - v.y) * .7 + Math.sin(Math.atan2(v.z, v.x) * 3 + v.y * 2.4) * .14; v.x = v.x * k + x; v.z = v.z * k + z; } })];
  for (let i = 0, n = cheap ? 3 : 5; i < n; i++) { const a = i / n * TAU + q(), l = r * (2.6 + q() * 2); g.push(tube([[Math.cos(a) * r * .6, .7 + q() * .3, Math.sin(a) * r * .6], [Math.cos(a) * r * 1.6, .18, Math.sin(a) * r * 1.6], [Math.cos(a + .35) * l * .8, .1, Math.sin(a + .35) * l * .8], [Math.cos(a + .15) * l, -.08, Math.sin(a + .15) * l]], r * .24, bark, { seg: cheap ? 4 : 8, seg2: cheap ? 3 : 5 })); }
  for (let i = 0; i < (cheap ? 2 : 4); i++) { const a = q() * TAU, y = h * (.45 + i * .12), l = 1.1 + q() * 1.2, [x, z] = sway(y); g.push(tube([[x, y, z], [x + Math.cos(a) * l * .5, y + .5, z + Math.sin(a) * l * .5], [x + Math.cos(a + .5) * l, y + .55, z + Math.sin(a + .5) * l], [x + Math.cos(a + .35) * l * 1.35, y + 1.2, z + Math.sin(a + .35) * l * 1.35]], r * .2, bark, { seg: cheap ? 4 : 10, seg2: cheap ? 3 : 5 })); g.push(K.rock(.7 + q() * .5, i % 2 ? leaf : light(leaf, .07), { x: x + Math.cos(a + .4) * l * 1.2, y: y + 1.2, z: z + Math.sin(a + .4) * l * 1.2, sy: .55, detail: cheap ? 0 : 1 })); }
  const [tx, tz] = sway(h); g.push(K.rock(1.5, leaf, { x: tx, y: h, z: tz, sy: .6, detail: cheap ? 0 : 1 }));
  if (!cheap) for (let i = 0; i < 4; i++) { const y = .3 + q() * 2.2, a = q() * TAU, [x, z] = sway(y); g.push(ball(r * .55, i % 2 ? MOSS : '#3d8448', { x: x + Math.cos(a) * r * .9, y, z: z + Math.sin(a) * r * .9, sy: .55, sx: .8, sz: .8 })); }
  return mesh(g);
}
// giant glowing mushroom: cap, gills, spots and a stalk with a skirt
function shroom(w, x, z, h, cap, { dots = '#fff6da', lean = 0, ring = true, glowR = 1 } = {}) {
  const R = h * .36, g = group(mesh(cyl(h * .07, h * .12, h * .76, '#d9e8d0', { seg: 10, segy: 4, fn: v => { v.x += Math.sin(v.y / h * 3) * h * .05; } }), ring && cyl(h * .085, h * .16, h * .09, '#c4d8c4', { y: h * .42, open: false, seg: 12 })),
    glow(ball(R, cap, { x: h * .04, y: h * .7, sy: .72, cut: PI / 2, seg: 24 }), torus(R * .97, h * .022, light(cap, .35), { x: h * .04, y: h * .7, rx: PI / 2, seg: 28 }), cyl(R * .93, h * .09, h * .08, light(cap, .55), { x: h * .04, y: h * .62, seg: 24 }), Array.from({ length: 12 }, (_, i) => box(R * .8, h * .012, h * .012, dark(cap, .25), { x: h * .04 + Math.cos(i / 12 * TAU) * R * .46, z: Math.sin(i / 12 * TAU) * R * .46, y: h * .665, ry: -i / 12 * TAU, rz: .1 })),
      [[0, 1, 0], [.72, .55, .42], [-.66, .6, .46], [.08, .42, .9], [-.3, .62, -.72], [.66, .5, -.55], [-.9, .4, -.1]].map(([a, b, c], i) => ball(h * (i ? .04 : .06), dots, { x: h * .04 + a * R * .98, y: h * .7 + b * R * .72, z: c * R * .98, sy: .55, seg: 9, segy: 6 }))));
  w.add(g, x, 0, z, lean); g.rotation.z = lean * .04; if (glowR) halo(w, cap, h * 1.25 * glowR, x, h * .72, z, .26); return g;
}
// a hank of soft green fur caught on a twig: round puffs with long strands that hang and curl
function furTuft() {
  const q = rng(23), c = ['#a6f04a', '#8cdc3a', '#c6fb72'], g = [[0, 0, 0, .19], [-.18, -.03, 0, .13], [.18, -.01, 0, .14], [-.07, .12, 0, .13], [.1, .11, .02, .12], [-.08, -.12, .03, .12], [.11, -.12, .02, .11]].map(([x, y, z, r], i) => K.rock(r, c[i % 3], { x, y, z, detail: 2, wob: r * .14, sz: .8 }));
  for (let i = 0; i < 110; i++) { const a = i * 2.39996, k = Math.sqrt((i + .5) / 110), x = Math.cos(a) * k * .3, y = Math.sin(a) * k * .21, z = .06 + (1 - k) * .13, dx = x * .3 + (q() - .5) * .03; g.push(tube([[x, y, z], [x + dx, y + y * .25 - .02, z + .05], [x + dx * 1.6, y + y * .3 - .065, z + .025]], .012, c[(i + 1) % 3], { seg: 4, seg2: 3 })); }
  return soft(g, tube([[-.42, .1, -.08], [0, .04, -.1], [.44, .14, -.09]], .028, '#5a3a58', { seg: 8 }));
}
// a small round spotted mushroom in one strong colour
function littleShroom(c) {
  const g = group(mesh(cyl(.07, .11, .32, '#fff1cf', { seg: 12 }), cyl(.11, .14, .04, '#e8d4a8', { y: .0 })), soft(ball(.24, c, { y: .28, sy: .82, cut: PI / 2, seg: 24 }), cyl(.235, .16, .045, '#fff1cf', { y: .24, seg: 24 }), [[0, 1, 0], [.72, .55, .42], [-.66, .6, .46], [.08, .42, .9], [-.3, .62, -.72], [.66, .5, -.55]].map(([a, b, d]) => ball(.035, '#ffffff', { x: a * .235, y: .28 + b * .19, z: d * .235, sy: .6, seg: 9, segy: 6 }))));
  return g;
}
const fern = (c, n = 6, l = .7) => mesh(Array.from({ length: n }, (_, i) => { const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), h = l * (.6 + (i % 3) * .2); return [tube([[0, 0, 0], [ca * h * .3, h * .65, sa * h * .3], [ca * h * .75, h * .7, sa * h * .75], [ca * h, h * .45, sa * h]], .012, dark(c, .2), { seg: 4, seg2: 3 }), [.35, .6, .82].map(k => { const p = k < .5 ? [ca * h * k * .9, h * (.3 + k * .8), sa * h * k * .9] : [ca * h * k, h * (.95 - k * .5), sa * h * k]; return [-1, 1].map(s => cone(.04 * (1.3 - k), h * .28 * (1.2 - k), i % 2 ? c : light(c, .1), { x: p[0], y: p[1], z: p[2], rz: s * 1.3 * Math.cos(a + PI / 2) - ca * .5, rx: -s * 1.3 * Math.sin(a + PI / 2) + sa * .5, seg: 3 })); })]; }));
const bulb = c => [group(mesh([0, 1, 2].map(i => tube([[0, 0, 0], [(i - 1) * .07, .2, .02 * i], [(i - 1) * .16, .3 + i * .05, .03]], .009, '#2f7a52', { seg: 6, seg2: 3 })))), glow([0, 1, 2].map(i => [ball(.045, c, { x: (i - 1) * .16, y: .3 + i * .05, z: .03, seg: 6, segy: 4 }), cone(.03, .05, light(c, .5), { x: (i - 1) * .16, y: .33 + i * .05, z: .03, seg: 5 })]))];

function leaves(w, n = 90) {
  const g = new THREE.BufferGeometry(); const m = shape([[0, -.09], [.055, 0], [0, .1], [-.055, 0]], .008, '#c8ff5a'), o = shape([[0, -.09], [.055, 0], [0, .1], [-.055, 0]], .008, '#ff9a4a');
  const im = new THREE.InstancedMesh(m, K.mats.glow, n), im2 = new THREE.InstancedMesh(o, K.mats.glow, n / 3 | 0); let t = 9, cx = 0, cz = 0; const q = rng(8), L = Array.from({ length: n }, () => [q(), q(), q(), q()]), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = V3(0, 0, 0), S = V3(1, 1, 1);
  for (const x of [im, im2]) { x.visible = false; x.frustumCulled = false; x.userData.noHit = true; w.add(x); }
  w.tick(dt => { if (t > 5) { im.visible = im2.visible = false; return; } t += dt; im.visible = im2.visible = true; for (const [k, mm] of [[0, im], [1, im2]]) { for (let i = 0; i < mm.count; i++) { const [a, b, c, d] = L[(i + k * 31) % n]; const y = 2.2 + b * 2.6 - t * (.55 + c * .5); P.set(cx + (a - .5) * 6 + Math.sin(t * 2 + d * 9) * .25, Math.max(.04, y), cz + (c - .5) * 4.5 + k * .3); E.set(y > .05 ? t * (2 + d * 3) : PI / 2, d * 9, y > .05 ? Math.sin(t * 3 + a * 9) : 0); M.compose(P, Q.setFromEuler(E), S); mm.setMatrixAt(i, M); } mm.instanceMatrix.needsUpdate = true; } });
  return { fall(x, z) { cx = x; cz = z; t = 0; } };
}

// ================ the chapter ================
export default {
  id: 'forest', title: 'The Strange Forest', accent: '#9be35a',
  build(w, s) {
    SOFT = null; HALO = null;
    const r = {}, q = rng(12);
    w.look({ fog: '#0e3a44', near: 9, far: 33, shade: '#1d566a', ambient: .2, hatch: .13 });
    w.sky({ top: '#05131f', bottom: '#1d6d69', stars: 260, moon: { az: -.45, el: .5, size: 9, color: '#dcffd6' }, clouds: 6, seed: 9 });
    r.sun = w.sun({ from: [-4, 10, 7], power: .72, color: '#aef2d8' });

    // ---------- the ground: moss, and an earth path that shows the way ----------
    const pathX = z => z > -16 ? Math.sin(z * .28) * .6 : 0;
    ground(w, -24, -84, 24, 26, { step: .8, c: '#2e6b48', c2: '#1c4c50', col: (x, z) => { const d = Math.abs(x - pathX(z)) + Math.sin(x * 3.1 + z * 2.3) * .22; if (z < -51) return Math.hypot(x, z + 58) < 5.2 ? (Math.sin(x * 2 + z) > .3 ? '#3f8a50' : '#347a4c') : null; if (d < 1.05 && z < 12) return Math.sin(z * 2.1) * Math.cos(x * 3) > .2 ? '#7a5a62' : '#69505c'; if (d < 1.6) return '#4d7a46'; return null; } });
    w.surface = 'grass';
    // walking places
    w.floor(-3.6, -14.6, 3.6, 10.5, 'grass'); w.floor(-1.2, -16.5, 1.2, -14, 'stone'); w.floor(-5, -21.3, 5, -15.8, 'grass'); w.floor(-.95, -28.6, .95, -21, 'wood'); w.floor(-4.4, -42, 4.4, -28.3, 'grass'); w.floor(-5, -61.5, 5, -51, 'grass');
    w.gate('bridge', -1.2, -23, 1.2, -22);

    // ---------- trees: near ones by hand, the deep forest in bunches ----------
    const near = [[-4.6, 9.4, 1], [4.4, 8, 2], [-4.3, 2.6, 3], [4.7, .8, 4], [-4.6, -4, 5], [4.4, -5.5, 6], [-4.5, -12.5, 7], [4.3, -13.8, 8], [5.6, 4.5, 9], [-6.2, -9, 10], [6.3, -10, 11], [-5.5, -30.5, 12], [4.9, -31, 13], [-5.2, -35, 14], [5.2, -37.5, 15], [-5.4, -41.5, 16], [5.4, -43, 17], [-2.8, -45.5, 18], [3.8, -46, 19], [-6.6, -54, 20], [6.6, -53, 21], [-7.2, -62, 22], [7.2, -63, 23], [-5.6, -17, 24], [6.8, -17.4, 25]];
    const tA = [twisted(1), twisted(2, { bark: BARK2, leaf: '#1b6055', h: 9 }), twisted(3, { r: .4, h: 7.4 })];
    near.forEach(([x, z, sd], i) => { const m = tA[i % 3].clone(); m.scale.setScalar(.85 + (sd % 4) * .08); w.add(m, x, 0, z, sd * 2.1); w.post(x, z, .6); });
    const tB = [twisted(4, { cheap: true, bark: '#243c48', leaf: '#0f434c' }), twisted(6, { cheap: true, bark: '#2b3148', leaf: '#135058', h: 10 }), twisted(9, { cheap: true, bark: '#1f4248', leaf: '#104a4a', r: .3 })];
    const water = (x, z) => (z < -20.5 && z > -30 && x > -10 && x < 10) || (z <= -19 && z >= -26 && x > 2.5 && x < 10);
    for (const [za, zb] of [[26, 0], [0, -20], [-20, -44], [-44, -66], [-66, -84]]) {
      const L = [[], [], []];
      for (let z = zb; z < za; z += 3.4) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const x = side * (6.6 + k * 3.6 + q() * 2.4), zz = z + q() * 2.6; if (water(x, zz) || (zz < -51 && zz > -68 && Math.abs(x) < 9)) continue; L[q() * 3 | 0].push({ x, z: zz, ry: q() * 6, s: .8 + q() * .55 }); }
      if (za === -66) for (let x = -10; x <= 10; x += 2.6) L[q() * 3 | 0].push({ x, z: -68 - q() * 9, ry: q() * 6, s: 1 + q() * .5 });
      if (za === 26) for (let x = -10; x <= 10; x += 2.8) L[q() * 3 | 0].push({ x, z: 15 + q() * 5, ry: q() * 6, s: .9 + q() * .4 });
      L.forEach((l, i) => { if (!l.length) return; const im = scatter(tB[i], l); im.castShadow = false; im.receiveShadow = false; w.add(im); });
    }
    // ---------- undergrowth ----------
    const spread = (make, n, zz, { min = 1.7, max = 5.5, s0 = .7, s1 = .7 } = {}) => { for (const [za, zb] of zz) { const l = []; for (let i = 0; i < n; i++) { const z = zb + q() * (za - zb), x = (q() < .5 ? -1 : 1) * (min + q() * (max - min)) + pathX(z); if (water(x, z)) continue; l.push({ x, z, ry: q() * 6, s: s0 + q() * s1 }); } const im = scatter(make, l); im.castShadow = false; w.add(im); } };
    const Z = [[12, -2], [-2, -20], [-28, -46], [-50, -66]];
    spread(K.grass({ c: '#4fb06a', n: 7, h: .34 }), 55, Z, { min: 1.3 }); spread(K.grass({ c: '#2f8a7a', n: 6, h: .5 }), 30, Z, { min: 2.6, max: 7 });
    spread(fern('#2f9a5e'), 9, Z, { min: 2.9, max: 6.5, s0: .8, s1: .6 }); spread(mesh(K.rock(.22, '#40606a', { y: .06, sy: .7 }), ball(.15, MOSS, { y: .17, sy: .4, seg: 7, segy: 5 })), 9, Z, { min: 1.5, max: 5, s0: .5, s1: 1 });
    for (const c of [ACID, PINK]) { const [stem, head] = bulb(c); const l = []; for (const [za, zb] of Z) for (let i = 0; i < 9; i++) { const z = zb + q() * (za - zb), x = (q() < .5 ? -1 : 1) * (1.8 + q() * 3.6); if (!water(x, z)) l.push({ x, z, ry: q() * 6, s: .7 + q() * .7 }); } const a = scatter(stem.children[0], l), b = scatter(head, l); a.castShadow = b.castShadow = false; w.add(a); w.add(b); }
    // giant mushrooms: the glow of the forest
    for (const [x, z, h, c] of [[-6, 6.6, 3.2, CYAN], [6.4, 1.6, 2.4, PINK], [-5.8, -1.4, 2.1, PINK], [6, -12, 3.4, CYAN], [-6.4, -14, 2.6, ACID], [7.8, -25.6, 2.8, PINK], [-7.6, -27.6, 3.2, CYAN], [5.4, -29.8, 1.7, ACID], [-5.6, -38.8, 2.4, PINK], [5.6, -40, 1.9, CYAN], [-7.6, -58, 3.8, PINK], [7.6, -57, 3.4, ACID], [-5.8, -66, 3, ACID], [5.8, -66.5, 4, CYAN], [4.6, 11, 1.5, ACID], [-11, -5, 4.5, ACID], [11, -34, 4.5, PINK]]) { shroom(w, x, z, h, c, { lean: (x * 7 % 5) - 2 }); if (Math.abs(x) < 9) { w.post(x, z, .35); shroom(w, x + (x < 0 ? .7 : -.7), z + .5, h * .3, c, { glowR: 0 }); } }
    // hanging vines
    const vine = [tube([[0, 0, 0], [.08, -.5, .03], [-.05, -1.1, 0], [.04, -1.6, .02]], .022, '#1f5a48', { seg: 10, seg2: 4 }), [-.3, -.6, -.9, -1.25].map((y, i) => ball(.07, i % 2 ? '#2f8a5a' : '#3fa060', { x: (i % 2 ? .08 : -.05), y, sy: .4, rz: i, seg: 6, segy: 4 }))]; const vm = mesh(vine);
    for (const [za, zb] of [[10, -16], [-30, -44]]) { const l = []; for (let i = 0; i < 26; i++) { const x = (q() < .5 ? -1 : 1) * (1.5 + q() * 4), z = zb + q() * (za - zb); l.push({ x, y: 4.2 + q() * 1.2, z, ry: q() * 6, s: .8 + q() * .9 }); } const im = scatter(vm, l); im.castShadow = false; w.add(im); }

    // eyes far off in the dark, that blink
    const pair = mesh([-1, 1].map(a => [ball(.075, '#f4ff9a', { x: a * .13, sy: .85, sz: .4 }), ball(.032, INK, { x: a * .13, z: .033, sy: 1.6, sz: .4 })])).geometry;
    const spots = [[-7.5, 1.3, 2], [8, 2.2, -3], [-8.2, .9, -8], [7.4, 1.6, -15], [-9, 2.8, -18], [9.4, 1.2, -29], [-8, 1.8, -33], [7.8, 2.6, -39], [-7.4, .8, -44], [6, 1.5, -50], [-9.5, 2.2, -55], [9.5, 1.7, -60], [-3.4, 3.2, -70], [4, 2, -71], [-7, 2.4, 8], [8.4, 3, 9]];
    const eyesIM = new THREE.InstancedMesh(pair, K.mats.glow, spots.length); eyesIM.frustumCulled = false; eyesIM.userData.noHit = true; w.add(eyesIM);
    const M = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), P0 = V3(0, 0, 0), S0 = V3(1, 1, 1);
    w.tick((dt, t) => { spots.forEach(([x, y, z], i) => { const k = (t * .3 + i * .37) % 1, away = (t * .07 + i * .29) % 1; P0.set(x, y, z); Q0.setFromAxisAngle(UP, x < 0 ? 1.2 : -1.2); S0.set(1, k < .05 || (k > .12 && k < .15) ? .08 : 1, 1); if (away > .82) S0.set(.001, .001, .001); M.compose(P0, Q0, S0); eyesIM.setMatrixAt(i, M); }); eyesIM.instanceMatrix.needsUpdate = true; });

    // low mist
    const mistT = K.canvasTex(256, 64, (g, W, H) => { const q2 = rng(5); for (let i = 0; i < 26; i++) { const x = 40 + q2() * (W - 80), y = 24 + q2() * 18, rr = 14 + q2() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); } });
    const mistM = new THREE.MeshBasicMaterial({ map: mistT, color: '#8ff0d8', transparent: true, opacity: .2, depthWrite: false }), mistG = new THREE.PlaneGeometry(9, 1.5);
    const mists = [[0, -1], [-4, 3], [5, -3], [-3, -15], [4, -26], [-4, -27], [0, -31], [3, -44], [-4, -47], [-7, -63], [7, -64], [0, -67], [-6, -7], [6, 6]].map(([x, z], i) => { const m = new THREE.Mesh(mistG, mistM); m.position.set(x, .5, z); m.userData = { noHit: true, noSticker: true }; m.renderOrder = 6; w.add(m); return [m, x, i]; });
    w.tick((dt, t) => mists.forEach(([m, x, i]) => { m.position.x = x + Math.sin(t * .13 + i * 2) * 1.6; m.position.y = .45 + Math.sin(t * .2 + i) * .12; }));

    // fireflies and spores
    for (const [z0, z1] of [[-4, 11], [-17, -4], [-29, -17], [-46, -29], [-66, -52]]) w.motes({ n: 34, area: [-5.5, .3, z0, 5.5, 2.8, z1], color: '#e4ff70', size: .045, drift: .3 });
    for (const [z0, z1] of [[-10, 8], [-45, -20], [-66, -50]]) w.motes({ n: 20, area: [-5, .2, z0, 5, 3.5, z1], color: '#ff8fd0', size: .026, drift: .1, rise: .12 });
    // pools of coloured light
    w.lamp(-2.8, 1.9, 6.6, { color: '#7affd8', power: 1.1, dist: 7 }); w.lamp(3, 1.6, 4.4, { color: '#ff62bc', power: 1.3, dist: 6 }); w.lamp(-1.5, 1.8, 2.4, { color: '#c9ff70', power: .8, dist: 5 });
    w.lamp(0, 2.4, -8, { color: '#b8ffd0', power: 1.2, dist: 8 }); w.lamp(-4, 2, -19.5, { color: '#ff70c8', power: 1.1, dist: 7 }); w.lamp(3.5, 2.2, -23, { color: '#68f0ff', power: 1.25, dist: 9 });
    w.lamp(-2.4, 2.2, -33, { color: '#9dff6a', power: .9, dist: 7 }); w.lamp(2.4, 2.4, -38.5, { color: '#5ae8ff', power: .9, dist: 7 });
    r.gL1 = w.lamp(-3.5, 3, -57, { color: '#ff9ad2', power: 1.2, dist: 10 }); r.gL2 = w.lamp(3.5, 3.2, -57.5, { color: '#c8ff9a', power: 1.2, dist: 10 }); r.gL3 = w.lamp(0, 4.5, -56, { color: '#bfefff', power: .8, dist: 11 });
    r.leaves = leaves(w);

    // ================ scene 1: owl, mushroom, log ================
    const owlTree = twisted(14, { h: 7, r: .3 }); w.add(owlTree, -3.25, 0, 5.3, 1); w.post(-3.25, 5.3, .6);
    w.add(mesh(tube([[-3.25, .95, 5.3], [-2.7, .72, 5.35], [-2.1, .8, 5.4], [-1.45, .84, 5.45], [-1.05, 1.0, 5.5]], .075, '#6a4c50', { seg: 20 }), ball(.075, '#c9a070', { x: -1.05, y: 1, z: 5.5 }), tube([[-1.5, .84, 5.45], [-1.35, .7, 5.55], [-1.3, .62, 5.6]], .03, '#6a4c50'), [[-1.28, .6, 5.62], [-1.02, 1.05, 5.55], [-2.6, .86, 5.4]].map(([x, y, z]) => ball(.09, '#4fbf62', { x, y, z, sy: .35, rz: .5 }))));
    r.owl = w.add(makeOwl(), -1.65, .9, 5.45, .5); r.owl.scale.setScalar(1.15);
    r.owlHalo = halo(w, '#b8ffd8', 1.6, -1.8, 1.3, 5.2, .22);
    r.mush = group(); { const big = shroom(w, 0, 0, 1.45, PINK, { glowR: 0 }); r.mush.add(big); for (const [x, z2, h] of [[.55, .1, .55], [-.45, .3, .4]]) r.mush.add(shroom(w, x, z2, h, PINK, { glowR: 0 })); } w.add(r.mush, 2.3, 0, 4.6); w.post(2.3, 4.6, .5); r.mushHalo = halo(w, PINK, 2.6, 2.3, 1.1, 4.6, .34);
    // the hollow log, its open end toward the path
    { const R = .36, L = 1.7, st = [], n = 16; for (let i = 0; i < n; i++) { const a = i / n * TAU; st.push(box(TAU * R / n * 1.07, .085, L, i % 3 ? '#8a5c3c' : '#744a32', { mid: true, x: Math.cos(a) * R, y: R + Math.sin(a) * R, rz: a + PI / 2 })); st.push(box(TAU * (R - .09) / n * 1.1, .02, L - .02, '#20121a', { mid: true, x: Math.cos(a) * (R - .06), y: R + Math.sin(a) * (R - .06), rz: a + PI / 2 })); }
      for (const z2 of [-L / 2, L / 2]) st.push(torus(R - .012, .055, '#e8bc7c', { y: R, z: z2 }), torus(R - .012, .012, '#8a5c3c', { y: R, z: z2 * 1.065 }), torus(R + .04, .03, '#5e3a2a', { y: R, z: z2 * .97 }));
      st.push(cyl(R - .08, R - .08, .04, '#140a12', { mid: true, rx: PI / 2, y: R, z: -.45 }), [[-.12, .74, -.3], [.16, .72, .3], [0, .75, .05]].map(([x, y, z2]) => ball(.15, MOSS, { x, y, z: z2, sy: .35 })), tube([[.3, .5, -.2], [.55, .7, -.25], [.62, .85, -.2]], .045, '#744a32'), ball(.1, '#62d060', { x: .66, y: .9, z: -.2, sy: .3 }));
      r.log = group(mesh(st)); r.bug = makeBug(); r.bug.position.set(0, .1, .84); r.bug.scale.setScalar(1.6); r.log.add(r.bug); w.add(r.log, -1.95, 0, 2.2, .85); w.post(-1.95, 2.2, .7); }
    let bugRun = 0; w.tick((dt, t) => { r.bug.position.z = bugRun ? .9 + Math.sin(t * 7) * .16 : .84 + Math.max(0, Math.sin(t * .9) - .7) * .25; r.bug.position.x = bugRun ? Math.sin(t * 23) * .05 : 0; r.bug.rotation.y = bugRun ? Math.sin(t * 9) * .6 : Math.sin(t * 1.3) * .25; });
    r.bugRun = v => bugRun = v;

    r.jet = w.add(K.cat(), .75, 0, 7.5, -.5); r.jet.sit();

    // ================ scene 2: the bush, the zog, three mushrooms ================
    { const b = [], c = ['#1f8a62', '#2aa56c', '#17705a']; for (const [x, y, z2, s2] of [[-.52, .3, 0, .34], [.52, .3, 0, .34], [-.42, .66, -.02, .3], [.42, .68, -.02, .3], [0, .86, -.12, .32], [0, .35, -.36, .45], [-.62, .14, .18, .22], [.62, .14, .18, .22], [-.22, .06, .3, .17], [.24, .06, .3, .17], [-.2, .72, -.2, .3], [.22, .74, -.2, .3]]) { b.push(K.rock(s2, c[b.length % 3], { x, y, z: z2, wob: s2 * .2 })); for (let i = 0; i < 16; i++) { const a = q() * TAU, e = q() * 1.4 - .2; const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e); if (dz > .3 && Math.abs(x) < .3 && y > .2) continue; b.push(spike([x + dx * s2 * .85, y + dy * s2 * .85, z2 + dz * s2 * .85], [dx, dy + .3, dz], .06, .17, i % 2 ? '#56d884' : '#35b873')); } }
      for (const [x, y, z2] of [[-.62, .55, .2], [.66, .5, .16], [-.3, .98, .08], [.34, .96, .05], [.05, 1.1, -.1]]) b.push(ball(.035, '#ffd0f0', { x, y, z: z2 }));
      r.bush = w.add(mesh(b), .2, 0, -8.6); }
    r.zog = w.add(makeZog(), .2, 0, -8.42); r.zog.visible = false;
    r.red = w.add(littleShroom('#ff2b2b'), -1.35, 0, -7.55); r.blue = w.add(littleShroom('#2a62ff'), 1.4, 0, -7.5); r.yellow = w.add(littleShroom('#ffd21f'), .05, 0, -6.9);
    for (const m of [r.red, r.blue, r.yellow]) { m.scale.setScalar(1.15); w.post(m.position.x, m.position.z, .2); m.visible = false; }

    // ================ scene 3: pond, bog, bridge, hill ================
    { const wat = new THREE.CircleGeometry(1, 48).rotateX(-PI / 2); const waterM = K.toon({ vertexColors: true, glow: .4 });
      const pool = (x, z2, sx, sz, c, y = .006) => { const m = new THREE.Mesh(K.paint(wat.clone(), c, { sx, sz }), waterM); m.position.set(x, y, z2); m.receiveShadow = true; w.add(m); return m; };
      pool(-1.8, -25.2, 8.2, 3.7, '#12607c'); pool(-1.6, -25.4, 6, 2.6, '#0d4a68', .009); pool(-2, -25.6, 3.6, 1.5, '#0b3a58', .012);
      // moon sparkles and ripple rings
      const glints = []; for (let i = 0; i < 46; i++) { const x = -8.6 + q() * 13, z2 = -28.2 + q() * 6.2; if (((x + 1.8) / 8) ** 2 + ((z2 + 25.2) / 3.5) ** 2 > 1) continue; glints.push({ x, y: .022, z: z2, s: .5 + q() }); }
      const gl = scatter(glow(ball(.13, '#8ff2e0', { sy: .02, sz: .11, seg: 6, segy: 4 })), glints); gl.castShadow = false; w.add(gl); w.tick((dt, t) => { gl.position.x = Math.sin(t * .7) * .12; gl.visible = true; });
      const rim = []; for (let i = 0; i < 54; i++) { const a = i / 54 * TAU, x = -1.8 + Math.cos(a) * 8.15, z2 = -25.2 + Math.sin(a) * 3.66; if (Math.abs(x) < 1.3) continue; rim.push({ x, z: z2, y: .02, s: .6 + q() * .8, ry: q() * 6 }); }
      const rm = scatter(mesh(K.rock(.22, '#4a6a78', { sy: .6 }), ball(.14, '#55a852', { y: .11, sy: .4, seg: 7, segy: 5 })), rim); rm.castShadow = false; w.add(rm);
      // lily pads
      const pad = (x, z2, rr) => { const p = []; for (let i = 0; i <= 22; i++) { const a = .28 + i / 22 * (TAU - .56); p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } p.push([0, 0]); return w.add(group(mesh(shape(p, .045, '#2f9a48', { rx: -PI / 2 }), shape(p.map(v => [v[0] * .82, v[1] * .82]), .05, '#48bc58', { rx: -PI / 2 }), [1.2, 2.4, 3.6, 4.8].map(a => box(rr * .75, .01, .014, '#2f9a48', { x: Math.cos(a) * rr * .38, z: -Math.sin(a) * rr * .38, y: .025, ry: a })))), x, .045, z2, q() * 6); };
      pad(-1.75, -22.5, .46); pad(-2.95, -23.5, .42); pad(-.15 - 3.9, -22.5, .3); pad(2.7, -24.4, .4); pad(-6, -24, .34); pad(1.7, -26.8, .3); pad(-4.6, -26.2, .42); pad(-2.3, -26.9, .28);
      for (const [x, z2] of [[2.7, -24.4], [-4.6, -26.2]]) w.add(mesh([0, 1, 2, 3, 4, 5, 6].map(i => ball(.07, i % 2 ? '#ff8fd0' : PINK, { x: Math.cos(i / 7 * TAU) * .09, z: Math.sin(i / 7 * TAU) * .09, y: .08, sx: .55, sy: 1.3, rz: Math.cos(i / 7 * TAU) * -.7, rx: Math.sin(i / 7 * TAU) * .7 })), ball(.05, '#ffe24a', { y: .1 })), x, .04, z2);
      // reeds with bulrushes
      const reed = mesh([0, 1, 2, 3, 4, 5].map(i => { const x = (q() - .5) * .34, z2 = (q() - .5) * .22, h = .4 + q() * .5; return [tube([[x, 0, z2], [x + (q() - .5) * .08, h * .6, z2], [x + (q() - .5) * .22, h, z2]], .012, '#4fae5a', { seg: 5, seg2: 3 }), i < 2 && [cyl(.035, .035, .17, '#8a4a2c', { x: x * 1.4, z: z2, y: h }), cyl(.006, .006, .34, '#4fae5a', { x: x * 1.4, z: z2, y: h * .2 + .1 })]]; }));
      for (const [za, list] of [[0, [[-5.3, -22.4], [-6.3, -22.9], [-7.4, -23.6], [-5.8, -27.7], [-3.6, -28.4], [-7.8, -26.6], [3.2, -27.6], [1.9, -28.5], [-1.7, -28.7], [4.9, -23], [5.6, -25.4], [-4.75, -21.9], [-3.35, -22.05]]]]) { const im = scatter(reed, list.map(([x, z2], i) => ({ x, z: z2, ry: i * 2.1, s: i > 10 ? .62 : .9 + q() * .4 }))); im.castShadow = false; w.add(im); }
      // the bog: brown, green, bubbling
      pool(6.3, -20.4, 3, 2.3, '#4d5a26', .02); pool(6.6, -20.2, 1.9, 1.5, '#66702a', .026); pool(5.3, -21.2, 1.1, .8, '#3c4420', .032);
      const bub = []; for (const [x, z2, k] of [[4.6, -20.2, 0], [5.4, -19.6, .3], [6.2, -21, .55], [5.0, -21.3, .8], [7.2, -20, .15], [6.3, -19.2, .65]]) { const b = w.add(mesh(ball(.13, '#9aa83a', { cut: PI / 2 }), ball(.03, '#e8ff9a', { x: -.05, y: .1, z: .06 })), x, .03, z2); bub.push([b, k]); }
      w.tick((dt, t) => bub.forEach(([b, k]) => { const p = (t * .55 + k) % 1; b.scale.setScalar(p < .85 ? .2 + p * 1.2 : .01); }));
      w.add(mesh([[3.7, -21.7], [7.9, -21.6], [6.8, -18.3]].map(([x, z2], i) => [cyl(.13, .2, .5 + i * .15, '#4a3a2c', { x, z: z2, seg: 8 }), tube([[x, .35, z2], [x + .3, .6, z2], [x + .34, .85, z2 + .05]], .035, '#4a3a2c')])));
      // the steep hill
      w.add(mesh(lathe([[2.9, 0], [2.2, .5], [1.35, 2.1], [.75, 3.3], [.3, 3.75], [0, 3.82]], '#3f7a52', { seg: 26, c2: '#4a4a50', fn: v => { const a = Math.atan2(v.z, v.x); const k = 1 + Math.sin(a * 5 + v.y * 2) * .08; v.x *= k; v.z *= k; } }), [[1.9, .75, .7], [1.45, 1.55, -.5], [1, 2.5, .3], [1.5, 1.4, .9], [2.1, .4, -.9], [.9, 2.7, -.3]].map(([x, y, z2], i) => K.rock(.34 - i * .02, '#6a7a86', { x: x * .9, y, z: z2 })), tube([[2.6, .15, .1], [1.9, 1.2, .3], [1.1, 2.6, 0], [.3, 3.8, 0]], .12, '#69505c')), -7.3, 0, -18.4);
      w.solid(-9.8, -21, -5.3, -16);
      // the wooden bridge
      const by = z2 => .34 * Math.sin(clamp((z2 + 28.6) / 7.4) * PI), br = [];
      for (let z2 = -21.3, i = 0; z2 > -28.6; z2 -= .34, i++) { br.push(box(1.9, .09, .31, ['#b97c48', '#a86c3c', '#c48a54'][i % 3], { z: z2, y: by(z2) - .075, rx: -(by(z2 - .17) - by(z2 + .17)) / .34 * -1 }), [-.82, .82].map(x => ball(.022, '#3a2a30', { x, y: by(z2) + .018, z: z2, sy: .5 }))); }
      for (const x of [-1.02, 1.02]) { const rail = []; for (let i = 0; i <= 6; i++) { const z2 = -21.4 - i * 1.18; br.push(box(.14, .8, .14, '#8a5638', { x, z: z2, y: by(z2) - .1 }), ball(.11, '#e0b074', { x, z: z2, y: by(z2) + .76 })); rail.push([x, by(z2) + .62, z2]); } br.push(tube(rail, .055, '#c48a54', { seg: 30 }), tube(rail.map(p => [p[0], p[1] - .3, p[2]]), .035, '#8a5638', { seg: 30 })); }
      r.bridge = w.add(mesh(br)); r.by = by;
    }
    r.frog = w.add(makeFrog(), -1.75, .06, -22.5, .15); r.frog.scale.setScalar(1.2);
    r.fishW = w.add(group(), 1.95, 0, -22.45); r.fish = makeFish(); r.fish.scale.setScalar(1.4); r.fishW.add(r.fish); r.fish.rotation.y = -1.2; r.fish.position.y = .13;
    const rings = [0, 1].map(() => w.add(glow(torus(.3, .013, '#bff8ea', { rx: PI / 2, seg: 30 })), 1.95, .025, -22.45));
    r.fishBusy = 0; w.tick((dt, t) => { if (!r.fishBusy) { r.fish.position.y = .12 + Math.sin(t * 2.2) * .03; r.fish.rotation.x = Math.sin(t * 2.2) * .1; } rings.forEach((g, i) => { const k = (t * .5 + i * .5) % 1; g.position.x = 1.95; g.scale.set(.6 + k * 1.3, .5, .6 + k * 1.3); g.visible = k < .9; }); });
    r.quib = w.add(makeQuib(), -4.05, -.02, -22.9, .65); w.add(mesh([0, 1, 2, 3].map(i => torus(.25 + i * .001, .01, '#bff8ea', { x: (i % 2 ? .14 : -.14), z: .02, y: .03, rx: PI / 2, s: 1 - (i > 1 ? .4 : 0) }))), -4.05, 0, -22.9);
    r.blim = w.add(makeBlim(w, { r: .21, hero: true, seed: 2 }), .1, 7, -23); r.blim.visible = false;
    r.blims = [[-3.2, 2.0, -23.6], [-1.6, 2.7, -25], [1.5, 2.3, -24.2], [3.1, 1.7, -23], [-5, 2.6, -24.5], [2.3, 3.0, -26], [-.4, 2.0, -26.5], [-2.6, 1.4, -27], [4, 2.5, -25], [.9, 3.3, -23.5]].map((p, i) => { const b = w.add(makeBlim(w, { r: .13 + (i % 3) * .02, seed: i + 3 }), p[0], p[1] + 6, p[2]); b.visible = false; b.home = p; return b; });

    // ================ scene 4: clues and the hollow tree ================
    { const circ = [[0, .22, .62, .8], [-.55, -.68, .27, .4], [0, -.86, .28, .42], [.55, -.68, .27, .4]];
      const outline = (cx, cz, grow = 0) => Array.from({ length: 90 }, (_, i) => { const a = i / 90 * TAU, dx = Math.cos(a), dz = Math.sin(a); let best = 0; for (let d = 0; d < 1.8; d += .012) if (circ.some(([x, z2, rx, rz]) => ((cx + dx * d - x) / (rx + grow)) ** 2 + ((cz + dz * d - z2) / (rz + grow)) ** 2 < 1)) best = d; return [cx + dx * best, cz + dz * best]; });
      const out = outline(0, 0), flat = (p, c, y, t = .02) => shape(p.map(v => [v[0], -v[1]]), t, c, { rx: -PI / 2, y });
      r.print = group(mesh(flat(outline(0, 0, .19), '#8a6644', .004), flat(out, '#2b1c1a', .022), tube(out.map(v => [v[0] * 1.07, .045, v[1] * 1.07]), .075, '#c39a66', { closed: true, seg: 140 }), circ.map(([x, z2, rx, rz]) => flat(Array.from({ length: 20 }, (_, i) => [x + Math.cos(i / 20 * TAU) * rx * .62, z2 + Math.sin(i / 20 * TAU) * rz * .62]), '#160d10', .036))), glow([[-.14, .42, 1], [.22, .08, .6], [0, -.9, .5]].map(([x, z2, s2]) => ball(.09 * s2, '#7fe8e0', { x, y: .052, z: z2, sy: .05, sz: .45 }))));
      w.add(r.print, -1.35, .012, -33.3, -.25); }
    r.branch = w.add(group(mesh(tube([[-1.05, .14, .05], [-.6, .2, 0], [-.18, .42, 0], [-.04, .52, 0]], .14, '#8a5a3a', { seg: 16, seg2: 10 }), tube([[1.15, .14, .1], [.7, .17, .05], [.32, .4, .02], [.18, .5, .02]], .14, '#8a5a3a', { seg: 16, seg2: 10 }), [[-.04, .52, 0, -.9], [.18, .5, .02, .9]].map(([x, y, z2, a]) => [cyl(.138, .138, .03, '#ffd99a', { x, y: y - .02, z: z2, rz: a }), [[0, 0, .3], [.07, .05, -.2], [-.07, -.04, .15], [.02, -.08, -.3]].map(([dx, dz, b]) => spike([x + dx, y - .02, z2 + dz], [-Math.sign(a) * -.7 + b * .4, 1, b], .055, .26, '#ffe2aa'))]),
      tube([[-.6, .2, 0], [-.75, .55, .1], [-.9, .72, .1]], .05, '#8a5a3a'), tube([[.7, .17, 0], [.95, .48, -.1], [1.0, .68, -.1]], .05, '#8a5a3a'), [[-.9, .76, .1], [-.78, .62, .2], [1.02, .72, -.1], [.9, .55, .02], [-1.1, .2, .15], [1.2, .2, .2]].map(([x, y, z2], i) => ball(.16, i % 2 ? '#62d060' : '#3fa850', { x, y, z: z2, sy: .3, rz: i * .7, rx: .6 })), [0, 1, 2, 3, 4].map(i => box(.03, .02, .16, '#ffd99a', { x: -.2 + i * .11, y: .02, z: .2 + (i % 2) * .15, ry: i * 1.3 })))), 1.75, 0, -35.2, -.2); r.branch.scale.setScalar(1.15);
    const thorns = (list, rad, len, col = '#f6e8c0') => list.map(([p, d]) => spike(p, d, rad, len, col, 6));
    { const br = [], th = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, h = .7 + (i % 3) * .22, p = [[0, 0, 0], [Math.cos(a) * .2, h * .6, Math.sin(a) * .2], [Math.cos(a + .5) * .48, h, Math.sin(a + .5) * .48], [Math.cos(a + .8) * .6, h * .82, Math.sin(a + .8) * .6]]; br.push(tube(p, .03, '#5a3a58', { seg: 12, seg2: 5 })); for (let k = 1; k < 4; k++) th.push([p[k], [Math.cos(a + k * 2), .5, Math.sin(a + k * 2)]], [[p[k][0] * .7, p[k][1] * .8, p[k][2] * .7], [-Math.sin(a * k), -.2, Math.cos(a * k)]]); }
      r.fur = group(mesh(br, thorns(th, .022, .1)), furTuft()); r.fur.children[1].position.set(.05, 1.05, .5); r.fur.children[1].scale.setScalar(1.15); w.add(r.fur, -2.45, 0, -37.2, .7); w.post(-2.45, -37.2, .55); }
    r.rock = w.add(mesh(K.rock(.34, '#7a8a9a', { y: .22, sy: .82, wob: .07, detail: 2 }), K.rock(.14, '#66788a', { x: .34, y: .08 }), ball(.2, MOSS, { x: -.05, y: .45, sy: .28 })), -2.6, 0, -40.9); w.post(-2.6, -40.9, .45);
    { const th = [], b = [K.rock(.42, '#6a3a6a', { y: .38, wob: .07 }), K.rock(.3, '#7a4474', { x: -.38, y: .24 }), K.rock(.3, '#5a3260', { x: .38, y: .26 }), K.rock(.27, '#7a4474', { y: .72 })];
      for (let i = 0; i < 80; i++) { const y = 1 - 1.6 * (i + .5) / 80, k = Math.sqrt(1 - y * y), a = i * 2.39996, d = [Math.cos(a) * k, y, Math.sin(a) * k]; th.push([[d[0] * .48, .42 + d[1] * .42, d[2] * .42], d]); }
      r.thorn = w.add(mesh(b, thorns(th, .035, .22)), 2.85, 0, -40.9); w.post(2.85, -40.9, .65); }
    // the hollow tree: a ring of bark with a hole, big enough to stand in
    { const R = 1.3, n = 40, out = [], inn = [], half = .47, lo = .34, hi = 1.95, H = 4.4;
      for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, da = Math.atan2(Math.sin(a), Math.cos(a)), hole = Math.abs(da) < half, wdt = TAU * R / n * 1.1;
        for (const [rr, c, list, t] of [[R, i % 2 ? '#6a4650' : '#5a3a48', out, .13], [R - .1, i % 2 ? '#3a2430' : '#32202c', inn, .06]]) { const piece = (y0, y1) => list.push(box(wdt, y1 - y0, t, c, { x: Math.sin(a) * rr, z: Math.cos(a) * rr, y: y0, ry: a })); if (!hole) piece(0, H); else { const top = hi - (da / half) ** 2 * .32; piece(0, lo); piece(top, H); } } }
      const arch = []; for (let i = 0; i <= 14; i++) { const a = -half + i / 14 * half * 2, k = a / half; arch.push([Math.sin(a) * (R + .08), hi - k * k * .32, Math.cos(a) * (R + .08)]); }
      const sideA = s2 => [Math.sin(s2 * half) * (R + .08), lo, Math.cos(s2 * half) * (R + .08)];
      const rim = [tube([sideA(-1), [arch[0][0], 1, arch[0][2]], ...arch, [arch[14][0], 1, arch[14][2]], sideA(1), [0, lo - .04, R + .12]], .085, '#d89a62', { closed: true, seg: 90, seg2: 8 })];
      const roots = []; for (let i = 0; i < 9; i++) { const a = .75 + i / 9 * (TAU - 1.3); roots.push(tube([[Math.sin(a) * R, .9, Math.cos(a) * R], [Math.sin(a) * (R + .35), .2, Math.cos(a) * (R + .35)], [Math.sin(a + .25) * (R + 1), -.05, Math.cos(a + .25) * (R + 1)]], .17, '#5a3a48', { seg: 10 })); }
      for (const [x, y, z2, a] of [[-1, 4, .2, -1], [1, 3.8, -.2, 1], [0, 4.2, -1, .2]]) roots.push(tube([[x * .8, y - .8, z2], [x * 1.6, y, z2], [x * 2.1 + a * .2, y + .9, z2 + .2]], .2, '#5a3a48', { seg: 10 }), K.rock(1.1, LEAF, { x: x * 2.2, y: y + 1.2, z: z2, sy: .6 }));
      roots.push(cyl(R + .05, R + .05, .2, '#2a1a26', { y: H - .1, seg: 24 }), K.rock(1.5, '#135058', { y: H + .9, sy: .6 }), [[-1.3, 2.4, .95], [1.45, 1.2, .72], [.4, 3.1, 1.45], [-1, 3.5, 1.15]].map(([x, y, z2]) => ball(.3, MOSS, { x, y, z: z2, sy: .4, sz: .6 })), [-1, 1].map(a => [0, 1].map(i => [cyl(.03, .045, .2, '#e8dcc0', { x: a * (1.0 + i * .2), y: .02, z: 1.08 - i * .25 }), ball(.1 - i * .025, CYAN, { x: a * (1.0 + i * .2), y: .2, z: 1.08 - i * .25, cut: PI / 2 })])));
      const tooth = []; for (let i = -2; i <= 2; i++) tooth.push(cone(.06, .16 - Math.abs(i) * .03, '#3a2430', { x: i * .18, z: R - .06, y: hi - (i * .18 / (R * half)) ** 2 * .32 - .14, rx: PI }));
      const glowy = []; for (const [a, y, k] of [[.66, .5, 1], [.72, .9, .7], [-.7, 1.55, .8], [-.62, 1.85, .6], [.6, 2.0, .7], [-.8, .45, .9]]) { const x = Math.sin(a) * (R - .2), z2 = Math.cos(a) * (R - .2); glowy.push(ball(.09 * k, CYAN, { x, y, z: z2, cut: PI / 2, sy: .8 }), cyl(.02 * k, .028 * k, .09 * k, '#d8fff4', { x, y: y - .09 * k, z: z2 })); }
      r.hollow = group(glow(glowy), mesh(out, rim, roots, tooth), mesh(inn, cyl(R - .1, R - .1, .03, '#4a3238', { y: .012, seg: 28 }), box(.95, .24, .34, '#4a3040', { z: R - .14, y: lo }), box(.99, .05, .4, '#a8744c', { z: R - .14, y: lo + .23 }))); w.add(r.hollow, .3, 0, -43.6); w.post(.3, -43.6, 1.45); }
    // the shadow that goes by
    r.shadow = w.add(glow(ball(1.5, '#041014', { y: 1.3, sy: 1.1, sz: .15 }), ball(.95, '#041014', { x: 1.1, y: 2.1, sz: .15 }), [-1, 1].map(a => ball(.16, '#041014', { x: 1.1 + a * .85, y: 2.85, sz: .2 })), fur([0, 1.3, 0], [1.5, 1.65, .2], 150, .34, .1, ['#041014'], { droop: .5 }), ball(.55, '#041014', { x: -.9, y: .35, sz: .15 })), -9, 0, -40.2); r.shadow.visible = false;
    // the eye at the hole
    { const e = eye(.5, '#ffc814', '#6f8c3c'); r.peekEye = e;
      const C = '#6f8c3c', ring = []; for (let i = 0; i < 90; i++) { const a = i * 2.39996, d = .6 + (i % 6) * .12; ring.push(spike([Math.cos(a) * d, Math.sin(a) * d, -.12 + (i % 3) * .05], [Math.cos(a), Math.sin(a) - .5, .35], .09, .34, [C, '#8aa646', '#55702f'][i % 3])); }
      r.peek = group(mesh(cyl(1.5, 1.5, .1, '#55702f', { mid: true, rx: PI / 2, z: -.45, seg: 24 }), torus(.6, .14, C, { z: -.05 }), ring), e); e.position.z = .02; r.peek.rotation.y = PI;
      w.add(r.peek, .3, 1.16, -41.7); r.peek.rotation.y = PI; r.peek.visible = false; r.peekF = face([e], 51); r.peekF.steady = true; w.tick(dt => r.peekF.update(dt));
      r.tear = w.add(glow(lathe([[0, 0], [.08, .025], [.11, .09], [.07, .17], [0, .3]], '#7fdcff'), ball(.028, '#ffffff', { x: -.045, y: .1, z: -.1 })), .12, .8, -42.3); r.tear.visible = false;
      r.splash = w.add(glow(torus(.16, .02, '#9fe8ff', { rx: PI / 2 }), [0, 1, 2, 3, 4, 5, 6].map(i => ball(.026, '#bff0ff', { x: Math.cos(i) * .24, z: Math.sin(i) * .1, y: .04 + (i % 2) * .05 }))), .05, .625, -42.42); r.splash.visible = false; }

    // ================ scenes 5 and 6: the gromp ================
    r.gromp = w.add(makeGromp(), 0, 0, -62); r.gromp.visible = false;
    w.solid(-2.3, -65, 2.3, -60.2); w.post(-.85, -59.8, .5);
    // stumps for friends to sit on, and lanterns for later
    w.add(mesh([[-3.3, -58.6, .3], [3.55, -59.2, .42]].map(([x, z, h]) => [cyl(.34, .46, h, '#6a4650', { x, z, seg: 10 }), cyl(.335, .335, .03, '#e0b074', { x, z, y: h, seg: 10 }), torus(.18, .012, '#a87850', { x, z, y: h + .035, rx: PI / 2 })]))); w.post(-3.3, -58.6, .5); w.post(3.55, -59.2, .5);
    r.lanterns = group(); { const cols = ['#ffe24a', PINK, CYAN, ACID], l = [[], [], [], []], wire = []; for (const [ax, az, bx, bz] of [[-6.4, -55, -3.4, -64], [-3.4, -64, 3.4, -64], [3.4, -64, 6.4, -55]]) { const pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push([lerp(ax, bx, k), 4.6 - Math.sin(k * PI) * .7, lerp(az, bz, k)]); } wire.push(tube(pts, .014, '#2a3a40', { seg: 24, seg2: 4 })); pts.slice(1, -1).forEach((p, i) => l[i % 4].push({ x: p[0], y: p[1] - .16, z: p[2] })); }
      r.lanterns.add(mesh(wire)); l.forEach((list, i) => { const im = scatter(glow(ball(.12, cols[i], { sy: 1.2 }), cyl(.05, .05, .05, '#fff6da', { y: .13 })), list); im.castShadow = false; r.lanterns.add(im); }); w.add(r.lanterns, 0, 0, 0); r.lanterns.visible = false; }
    // the gift ticket, on the gromp's hand
    const tick = () => { const p = K.picture(.56, .3, (g, W, H) => { g.fillStyle = '#e0222e'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffe9a8'; g.lineWidth = 7; g.strokeRect(10, 10, W - 20, H - 20); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * .27}px ${K.FONT}`; g.fillText('FUN PARK', W / 2, H * .63); g.fillStyle = '#ffe24a'; for (const x of [.3, .5, .7]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, rr = i % 2 ? 6 : 14; g.lineTo(W * x + Math.cos(a) * rr, H * .27 + Math.sin(a) * rr); } g.fill(); } g.fillStyle = '#7a0f1c'; for (let y = 22; y < H - 12; y += 16) { g.beginPath(); g.arc(W * .1, y, 3, 0, 7); g.arc(W * .9, y, 3, 0, 7); g.fill(); } }, { px: 500, glow: .75 }); p.position.z = .018; return group(mesh(box(.59, .33, .025, '#a8141f', { mid: true })), p); };
    r.ticket = tick(); r.ticket.position.set(0, .36, .12); r.ticket.rotation.x = -.18; r.gromp.arms[1].hand.add(r.ticket); r.ticket.visible = false; r.mkTicket = tick;

    // ================ things to click ================
    w.spot('owl', r.owl, { stand: [-1.05, 7], h: 1.75, sticker: { yaw: .1, pitch: .1 }, read: async s => { s.sfx('hoot', { at: r.owl }); await s.wait(.5); s.sfx('hoot', { at: r.owl, rate: .9 }); await s.read('Hoot, hoot! It is an *owl*.'); s.sfx('whoosh', { at: r.owl, vol: .5 }); await s.tween(2.2, k => r.owl.spin = k * TAU, 'io'); r.owl.spin = 0; s.sfx('squeak', { at: r.owl }); await s.read('The owl can spin its head!'); } });
    w.spot('mushroom', r.mush, { stand: [1.3, 6.3], h: 1.7, read: async s => { s.sfx('magic', { at: r.mush }); await s.tween(.9, k => { r.mush.scale.setScalar(1 + Math.sin(k * PI * 3) * .07 * (1 - k)); r.mushHalo.scale.setScalar(2.6 + Math.sin(k * PI) * 1.8); }, 'lin'); r.mush.scale.setScalar(1); await s.read('This is a *mushroom*. It glows in the dark.'); } });
    w.spot('log', r.log, { zoom: 1.05, stand: [-.15, 4.1], h: 1.05, sticker: { yaw: .55, pitch: .3 }, read: async s => { r.bugRun(1); s.sfx('snap_twig', { at: r.log }); await s.wait(.35); s.sfx('chirp', { at: r.log }); s.sfx('snap_twig', { at: r.log, rate: 1.2 }); await s.look([-1.35, -.1, 2.8], .5); await s.read('This is a *log*. A bug lives in it.'); r.bugRun(0); } });
    w.spot('zog', r.zog, { stand: [0, -5.8] });
    w.spot('red', r.red, { word: '', stand: [-1.05, -6], h: .9 }); w.spot('blue', r.blue, { word: '', stand: [1.1, -6], h: .9 }); w.spot('yellow', r.yellow, { word: '', stand: [.05, -5.6], h: .9 });
    w.spot('frog', r.frog, { stand: [-1.45, -20.6], h: .85, sticker: { yaw: .35, pitch: .3 }, read: async s => {
      s.sfx('croak', { at: r.frog }); r.frog.puff = 1; await s.wait(.5); r.frog.puff = 0;
      const away = r.frog.position.x > -2.3, a = r.frog.position.clone(), b = away ? V3(-2.95, .06, -23.5) : V3(-1.75, .06, -22.5);
      s.sfx('boing', { at: r.frog, vol: .7 }); s.look([(a.x + b.x) / 2, .5, (a.z + b.z) / 2], .5).catch(() => { }); await s.tween(.7, k => { r.frog.position.lerpVectors(a, b, k); r.frog.position.y = .06 + Math.sin(k * PI) * .85; r.frog.rotation.x = Math.sin(k * PI * 2) * -.35; }, 'lin'); r.frog.rotation.x = 0; s.sfx('plop', { at: r.frog }); await s.read('This is a green *frog*. It can hop!'); } });
    w.spot('fish', r.fishW, { stand: [1.6, -20.6], h: .95, pic: () => makeFish(), sticker: { yaw: 1.45, pitch: .1 }, read: async s => {
      r.fishBusy = 1; s.sfx('splash', { at: r.fishW }); const jump = () => s.tween(1.25, k => { r.fish.position.set(-.9 + k * 1.8 - (k >= 1 ? .9 : 0), .1 + Math.sin(k * PI) * 1.05, 0); r.fish.rotation.set(-Math.cos(k * PI) * 1.0 * (k < 1 ? 1 : 0), PI / 2, 0, 'YXZ'); }, 'lin');
      await jump(); s.sfx('plop', { at: r.fishW }); await s.wait(.2); s.sfx('splash', { at: r.fishW }); await jump(); r.fish.position.set(0, .13, 0); r.fish.rotation.set(0, -1.2, 0); r.fishBusy = 0; await s.read('Splash! A *fish* can jump.'); } });
    w.spot('quib', r.quib, { stand: [-2.45, -20.3], h: 1.9, zoom: .92, sticker: { yaw: .35, pitch: .1 }, pic: () => { const k = makeQuib(); k.up = 1; k.update(0); return k; }, read: async s => {
      s.sfx('chirp', { at: r.quib, rate: .6 }); r.quib.up = 1; r.quib.shy = 0; await s.look([-4, .95, -22.7], 1.4); await s.read('This is a *quib*. It has long, long legs.'); r.quib.shy = 1; s.sfx('squeak', { at: r.quib }); await s.wait(.9); await s.read('The quib is shy. It hid its face!'); r.quib.shy = 0; } });
    w.spot('blim', r.blim, { stand: [.1, -19.4], h: 2.1, sticker: { yaw: .15, pitch: .05 }, read: async s => { r.blim.giggle = 1; s.sfx('giggle', { at: r.blim }); await s.wait(.6); await s.read('This is a *blim*. A blim can glow.'); r.blim.giggle = 0; } });
    // the three ways
    w.way('bridge', { x: 0, z: -19.7, dir: 0, to: [0, -20.7], word: 'bridge' }); w.way('bog', { x: 1.4, z: -19.3, dir: -PI / 2, to: [3.5, -19.6], word: 'bog' }); w.way('hill', { x: -1.4, z: -19.3, dir: PI / 2, to: [-4.1, -18.9], word: 'hill' });

    w.spot('footprint', r.print, { stand: [-.7, -31.4], h: .75, zoom: 1, sticker: { yaw: 0, pitch: 1.25 }, read: async s => { s.sfx('splash', { at: r.print, vol: .4 }); await s.look([-1.35, -.1, -33.3], .8); await s.read('This is a *footprint*. It is as big as a bed!'); } });
    w.spot('branch', r.branch, { stand: [1.1, -33.4], h: 1.25, sticker: { yaw: 0, pitch: .4 }, read: async s => { s.sfx('snap_twig', { at: r.branch }); s.sfx('thud', { at: r.branch, vol: .4 }); await s.read('This *branch* is broken. A big thing did that.'); } });
    w.spot('fur', r.fur, { stand: [-1.35, -35.7], h: 1.6, pic: () => group(furTuft()), sticker: { yaw: .2, pitch: .1 }, read: async s => { s.sfx('rustle', { at: r.fur }); s.wobble(r.fur, .7, .03).catch(() => { }); await s.look([-2.1, .65, -36.9], .4); await s.read('This is green *fur*. It is soft.'); } });
    w.spot('tree', r.hollow, { stand: [.3, -40.4], h: 2.35, pic: () => r.hollow, sticker: { yaw: .25, pitch: .12 }, zoom: .85 });
    w.spot('rock', r.rock, { stand: [-1.7, -39.6], h: 1.0 }); w.spot('bush', r.thorn, { stand: [1.8, -39.6], h: 1.4 });

    w.spot('nose', r.gromp.nose, { stand: [.85, -57.6], h: 2.85, zoom: 1.15, sticker: { yaw: .2, pitch: 0 }, read: async s => { r.gromp.sniff = 1; s.sfx('wind_gust', { vol: .45, rate: 1.7 }); await s.wait(.5); s.sfx('wind_gust', { vol: .45, rate: 1.9 }); await s.read('This is its *nose*. Sniff, sniff!'); r.gromp.sniff = 0; } });
    w.spot('ear', r.gromp.ears[1], { stand: [2.5, -57.9], h: 3.55, zoom: 1.3, sticker: { yaw: .2, pitch: 0 }, read: async s => { r.gromp.flap = 1; s.sfx('bat_flap', { at: [1.3, 3, -61] }); await s.wait(.7); s.sfx('bat_flap', { at: [1.3, 3, -61] }); await s.look([1.15, 2.35, -61.35], .5); await s.read('This *ear* is very small.'); r.gromp.flap = 0; } });
    w.spot('foot', r.gromp.foot, { stand: [-1.6, -57.4], h: 1.75, sticker: { yaw: .3, pitch: .1 }, read: async s => { s.sfx('growl', { vol: .4, rate: 1.3 }); s.wobble(r.gromp.foot, .7, .05).catch(() => { }); await s.look([-.85, .75, -59.6], .7); await s.read('This is its *foot*. A stick is in it!'); } });
    w.spot('stick', r.gromp.stick, { stand: [-.75, -57.5], h: 1.45, sticker: { yaw: 1.4, pitch: .25 } });
    w.spot('ticket', r.ticket, { stand: [1.15, -57.5], h: 1.75, pic: () => r.mkTicket(), sticker: { yaw: .15, pitch: .05 } });
    // scenery beyond the mist (or well behind us) is not drawn: the story never shows or hides these itself
    { const actors = new Set([r.jet, r.zog, r.blim, ...r.blims, r.gromp, r.shadow, r.peek, r.tear, r.splash, r.lanterns, r.frog, r.quib, r.owl, r.fishW, r.red, r.blue, r.yellow]), b = new THREE.Box3(), list = [];
      w.root.updateMatrixWorld(true);
      for (const o of [...w.root.children, ...w.scene.children]) { if (actors.has(o) || !(o.isMesh || o.isSprite || (o.isGroup && o !== w.root && !o.userData.noHit))) continue; if (o.isSprite) { list.push([o, o.position.z, o.position.z]); continue; } if (o === r.owlHalo || rings.includes(o) || w.pts.includes(o)) continue; b.setFromObject(o); if (!b.isEmpty() && b.max.z - b.min.z < 60) list.push([o, b.min.z, b.max.z]); }
      w.tick(() => { const z = s.p.pos.z; for (const [o, z0, z1] of list) o.visible = z1 > z - 33 && z0 < z + 24; }); }
    return r;
  },

  scenes: [
    { name: 'In the Trees', at: [0, 9, 0], async run(s, r) {
      s.amb('forest'); s.music('calm'); r.jet.sit(); s.speaker('jet', 'Jet', r.jet);
      await s.look([0, 1.3, 1], .5);
      await s.read('This is dot two on the map. It is a forest.'); s.sfx('howl', { vol: .25 });
      await s.read('Ella!: It is very dark. Stay with me, Jet!'); await s.look(r.jet, .7); s.sfx('cat_meow', { at: r.jet }); await s.read('Jet: Meow!'); await s.look([0, 1.3, 1], .5);
      s.run2(r.jet, [[.4, 5.8], [.45, 3.6]], { speed: 2, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.explore({ goal: 'Look in the forest.', need: ['owl', 'mushroom', 'log'] });
      await s.ask('What went hoot?', [{ t: 'the owl', pic: 'owl' }, { t: 'the log', pic: 'log' }, { t: 'the cat', pic: r.jet }]);
      await s.walk(-.3, 6.9, { face: [-1.6, 1.15, 5.3] });
      for (let i = 0; i < 2; i++) { s.sfx('bang_far'); s.sfx('thud', { rate: .6 }); s.shake(.55 + i * .15); if (!i) r.leaves.fall(-1.2, 3.6); r.owl.flap = 1; r.owl.f.shut = 0; if (!s.fast) s.wobble(r.owl, .4, .05).catch(() => { }); await s.wait(.85); }
      s.sfx('rustle'); await s.wait(.35); s.snap('a');
      await s.read('THUMP! THUMP!', 'Ella~: What was that?'); r.owl.flap = 0;
      s.run2(r.jet, [[.3, 1], [.4, -3.4]], { speed: 2.6, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, 0, { face: [.2, .8, -8] });
    } },
    { name: 'The Zog', at: [0, 0, 0], async run(s, r) {
      s.music('tense'); r.jet.position.set(.9, 0, -5.9); r.jet.sit(); s.turnTo(r.jet, [.2, 0, -8.4]);
      await s.walk(0, -5.9, { face: [.2, .55, -8.6] });
      r.zog.visible = true; r.zog.position.set(.2, 0, -8.44);
      s.sfx('rustle', { at: r.bush }); if (!s.fast) s.wobble(r.bush, 1.1, .07).catch(() => { }); await s.wait(1); if (!s.fast) s.p.zoomTo = 1.35;
      s.sfx('rustle', { at: r.bush, rate: 1.2 }); await s.read('The bush can move. An eye looks out!'); s.p.zoomTo = 1;
      await s.scare(() => {
        s.sfx('boing'); r.zog.fluff = 1; r.zog.open = true; const a = r.zog.position.clone(), b = V3(0, 0, -7.45);
        s.tween(.32, k => { r.zog.position.lerpVectors(a, b, k); r.zog.hop = Math.sin(k * PI) * .55 + k * 0; r.zog.scale.setScalar(1 + .3 * k); }, 'lin').catch(() => { });
      }, { at: [0, .45, -7.35] });
      await s.look([0, .15, -7.4], .5);
      await s.read('Ella~: Oh! What are you?');
      s.sfx('squeak', { at: r.zog }); r.zog.fluff = 0; r.zog.open = false; await s.move(r.zog, { z: -7.6, s: 1.05 }, .7, 'back'); r.zog.f.open(); s.sfx('plop', { at: r.zog });
      s.speaker('zog', 'Zog', makeZog(true)); await s.look([0, -.05, -7.45], .7);
      if (!s.fast) s.p.zoomTo = 1.5;
      await s.read('It has a tag. It says ZOG.'); s.p.zoomTo = 1.1;
      s.word('zog', makeZog(true), 'zog', { yaw: .25, pitch: .08 });
      await s.read('This is a *zog*. It has one big eye.'); s.p.zoomTo = 1;
      await s.yesno('Has the zog got two eyes?', false, { pic: 'zog' });
      await s.spell(['z', 'o', 'g'], { pic: 'zog' });
      s.sfx('growl', { at: r.zog, rate: .75 }); s.sfx('rumble', { vol: .35 }); if (!s.fast) await s.wobble(r.zog, .9, .045);
      r.zog.open = true; await s.look([0, .05, -7.6], .5); await s.read('Zog: Yum, yum?', 'Ella: The zog wants to eat!'); r.zog.open = false;
      s.music('calm'); await s.move(r.zog, { z: -8.0 }, .5); await s.walk(0, -5.1, { face: [0, -.1, -7.4] });
      for (const [i, m] of [r.red, r.yellow, r.blue].entries()) { m.visible = true; m.scale.setScalar(.01); s.sfx('pop', { at: m, rate: 1 + i * .2 }); await s.move(m, { s: 1.15 }, .35, 'back'); }
      await s.find({ goal: 'Get the red mushroom.', answer: 'red', among: ['blue', 'yellow'], no: { blue: ['This is the blue one. Get the red one.'], yellow: ['This is the yellow one. Get the red one.'] } });
      // the zog waddles over and Ella gives it the mushroom
      s.sfx('pop', { at: r.red }); await s.walk(-.9, -6.3, { face: [-1.3, 0, -7.8] });
      await s.run2(r.zog, [[-1.4, -8.15]], { speed: 1.6, face: 'ella', snd: 'squeak' }); r.zog.open = true; r.zog.cheer = 1;
      const a = r.red.position.clone(), b = V3(-1.31, .02, -7.72); s.sfx('whoosh', { at: r.red, vol: .5 });
      await s.tween(.8, k => { r.red.position.lerpVectors(a, b, k); r.red.position.y = lerp(0, .02, k) + Math.sin(k * PI) * .8; r.red.scale.setScalar(lerp(1.15, .72, k)); }, 'io');
      r.zog.f.smile = .4; await s.look([-1.38, 0, -7.95], .5); s.sfx('giggle', { at: r.zog }); await s.wait(.7); r.zog.cheer = 0; r.zog.f.open(); await s.wait(.05); s.snap('b');
      for (let i = 0; i < 3; i++) { s.sfx('snap_twig', { at: r.zog, rate: 1.7, vol: .6 }); await s.move(r.red, { y: .16 - i * .02, z: -7.8 - i * .06, s: .66 - i * .2 }, .28); } r.red.visible = false; r.zog.open = false; r.zog.cheer = 1; s.sfx('magic', { at: r.zog });
      for (const m of [r.yellow, r.blue]) s.move(m, { y: -.6 }, .7).then(() => m.visible = false).catch(() => { });
      await s.read('This is the red one. The zog ate it. Yum!'); r.zog.cheer = 0;
      await s.read('Zog: I am a zog. I will help!');
      r.zog.f.smile = 0; s.run2(r.jet, [[.8, -9], [.55, -11.4]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      s.sfx('squeak', { at: r.zog }); const wd = s.run2(r.zog, [[-1.2, -10], [-.7, -12.4]], { speed: 1.9 }); s.walk(0, -9.3, { face: [-.3, .5, -13] }).catch(() => { }); await wd; await s.wait(.3);
      r.zog.rotation.y = .35; r.zog.point = 1; s.sfx('chirp', { at: r.zog }); await s.look([-.4, .55, -12.4], .8); await s.wait(1.1); r.zog.point = 0;
      s.music('tense'); for (let i = 0; i < 2; i++) { s.sfx('bang_far'); s.sfx('thud', { rate: .55 }); s.shake(.65); await s.wait(.7); } r.leaves.fall(0, -12);
      s.turnTo(r.zog, 'ella'); r.zog.open = true; r.zog.fluff = .7; await s.look([-.6, 0, -12.4], .3); await s.read('Zog: The gromp! Run!');
      // it runs to hide behind Jet, who is much too small
      await s.run2(r.zog, [[.55, -12.15]], { speed: 3.6, face: 'ella', snd: 'squeak' }); r.zog.open = false; r.zog.fluff = 0; r.jet.position.set(.55, 0, -11.4); s.turnTo(r.jet, 'ella'); s.sfx('cat_meow', { at: r.jet, rate: .9 }); r.zog.f.sad = .5;
      await s.walk(.25, -9.5, { face: [.45, .15, -11.8] }); if (!s.fast) s.p.zoomTo = 1.35; s.wobble(r.zog, 1.6, .02).catch(() => { });
      await s.read('Ella?: What is a gromp?'); s.p.zoomTo = 1; r.zog.f.sad = 0;
      s.run2(r.jet, [[.2, -14], [0, -17.6]], { speed: 3, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -14, { face: [0, 1, -22] });
    } },
    { name: 'The Pond', at: [0, -14, 0], async run(s, r) {
      s.music('calm'); r.jet.position.set(.75, 0, -20.2); r.jet.rotation.y = -.5; r.jet.sit(); r.zog.visible = false; r.w3 = 1;
      await s.walk(0, -18.6, { face: [-.6, .5, -23] });
      r.jet.position.set(.75, 0, -20.2);
      await s.explore({ goal: 'Look at the pond.', need: ['frog', 'fish', 'quib'] });
      await s.walk(0, -17.6, { face: [-.5, .7, -23] });
      await s.spell(['f', 'r', 'o', 'g'], { pic: 'frog' });
      s.sfx('magic'); r.quib.shy = 0; await s.look([0, 3, -24], .8);
      for (const b of r.blims) b.visible = true; r.blim.visible = true;
      s.sfx('giggle', { vol: .7 }); s.sfx('gem', { vol: .6 });
      await s.tween(3.2, k => { r.blims.forEach(b => { b.position.y = b.home[1] + 6 * (1 - k); }); r.blim.position.set(lerp(.1, .1, k), lerp(7, 2.2, k), lerp(-24, -22.4, k)); }, 'out');
      s.sfx('gem', { rate: 1.3 }); await s.read('Look up! It is full of lights.');
      s.sfx('giggle', { at: r.blim, rate: 1.2 }); await s.move(r.blim, { x: .15, y: 1.45, z: -21.3 }, 1.4);
      await s.explore({ goal: 'Look at the light.', need: ['blim'] });
      s.speaker('blim', 'Blim', r.blim);
      await s.walk(0, -18.2, { face: [.1, 1.5, -21.3] }); r.blim.giggle = 0;
      await s.read('Blim: The gromp is big! The gromp is loud!');
      await s.move(r.blim, { x: 1.1, y: 2.3, z: -23 }, 1);
      await s.walk(0, -17.2, { face: [0, .0, -21] });
      await s.find({ goal: 'Go over the bridge.', answer: 'bridge', among: ['bog', 'hill'], no: { bog: ['The bog is wet. Go over the bridge.'], hill: ['The hill is too steep. Go over the bridge.'] } });
      s.w.open('bridge'); s.w.height = (x, z) => Math.abs(x) < 1.15 && z < -21.2 && z > -28.6 ? r.by(z) : 0;
      s.word('bridge', r.bridge, 'bridge', { yaw: 1.2, pitch: .3 });
      s.run2(r.jet, [[0, -21.4, r.by(-21.4)], [0, -24.9, .34], [0, -28.6, 0], [.7, -31, 0]], { speed: 2.8, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      for (let i = 0; i < 5; i++) s.wait(.3 + i * .55).then(() => s.sfx('creak', { vol: .5, rate: .9 + i % 3 * .15 })).catch(() => { });
      await s.walk(0, -24.9, { face: [0, 1, -31], speed: .8 }); s.sfx('croak', { vol: .4 }); await s.walk(0, -29.6, { face: [0, 1, -36], speed: .85 });
    } },
    { name: 'Big Feet', at: [0, -29.6, 0], async run(s, r) {
      s.w.height = (x, z) => Math.abs(x) < 1.15 && z < -21.2 && z > -28.6 ? r.by(z) : 0; s.w.open('bridge');
      s.music('tense'); r.jet.position.set(.7, 0, -31.2); s.turnTo(r.jet, [0, 0, -29]); r.jet.sit();
      s.w.scene.fog.near = 7; s.w.scene.fog.far = 27; r.sun.intensity = .55;
      s.sfx('wind_gust', { vol: .5 }); s.sfx('howl', { vol: .2, rate: .8 });
      await s.explore({ goal: 'Look for clues.', need: ['footprint', 'branch', 'fur'] });
      await s.ask('Is the gromp big or small?', ['big', 'small'], 0, { pic: 'footprint' });
      await s.walk(0, -37.6, { face: [0, 1.2, -43] });
      s.run2(r.jet, [[1.3, -40]], { speed: 2.5, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      for (let i = 0; i < 3; i++) { s.sfx('bang_far', { vol: 1 }); s.sfx('thud', { rate: .45 }); s.shake(.85 + i * .08); if (!i) r.leaves.fall(0, -40.5); if (!s.fast) for (const o of [r.thorn, r.fur, r.branch]) s.wobble(o, .5, .06, 'rustle').catch(() => { }); await s.wait(.7); }
      await s.read('THUMP! THUMP! THUMP!', 'Ella~: It is here! We must hide!');
      await s.find({ goal: 'Hide in the tree.', answer: 'tree', among: ['rock', 'bush'], no: { rock: ['The rock is too small. Hide in the tree.'], bush: ['The bush has thorns. Hide in the tree.'] } });
      await s.cut(() => { s.place(.3, -44.25, PI); r.jet.position.set(-.3, .0, -43.35); r.jet.rotation.y = .2; r.jet.sit(); s.torch(false); s.p.hand.visible = false; });
      s.music('calm'); s.amb('forest'); await s.wait(.6);
      // something very big goes past
      r.shadow.visible = true; r.shadow.position.set(-6, 0, -39.8); s.sfx('rumble'); for (let i = 0; i < 3; i++) s.wait(i * .8).then(() => { s.sfx('thud', { rate: .4 }); s.shake(.4); }).catch(() => { });
      await s.tween(2.8, k => { r.shadow.position.x = lerp(-5, 5.5, k); r.shadow.position.y = Math.abs(Math.sin(k * PI * 3)) * .2; }, 'lin'); r.shadow.visible = false;
      s.music('tense'); s.sfx('heartbeat'); await s.wait(.8); s.sfx('heartbeat');
      await s.look([.3, .7, -42], .6); await s.read('Shh. It is still now.'); s.sfx('heartbeat'); await s.wait(1);
      await s.scare(() => { r.peek.visible = true; r.peekF.sad = .15; r.peek.scale.setScalar(.6); s.tween(.14, k => r.peek.scale.setScalar(.6 + .4 * k), 'out').catch(() => { }); }, { at: [.3, .8, -42], sound: 'sting_big' });
      await s.look([.3, .78, -42], .4); r.peekF.open(); await s.wait(.05); s.snap('c');
      await s.read('Ella~: Eek! I see a big, big eye!');
      s.music('calm'); r.peekF.sad = .8; await s.wait(.7); r.tear.visible = true; r.tear.position.set(.05, .9, -42.42); s.sfx('ghost_ooh', { vol: .3, rate: .7 });
      await s.tween(.5, k => r.tear.scale.setScalar(.3 + 1.2 * k), 'out'); await s.wait(.4);
      await s.tween(.5, k => { r.tear.position.y = lerp(.9, .63, k); }, 'in');
      r.tear.scale.set(1.9, .8, 1.9); r.splash.visible = true; s.sfx('plop'); s.sfx('drip');
      await s.look([.3, .7, -42], .4); await s.read('Plop! What is that? It is a tear.'); s.p.hand.visible = true;
    } },
    { name: 'The Gromp', at: [.3, -44.25, PI], async run(s, r) {
      await s.cut(() => {
        r.peek.visible = r.tear.visible = r.splash.visible = false; s.place(0, -54, 0); s.torch(true); s.p.hand.visible = true;
        r.gromp.visible = true; r.gromp.mood = 'sad'; r.jet.position.set(1.45, 0, -57.6); s.turnTo(r.jet, [0, 0, -62]); r.jet.sit();
        r.zog.visible = true; r.zog.position.set(2.35, 0, -58.3); r.zog.rotation.y = -.45; r.zog.scale.setScalar(1.05); r.zog.open = false; r.zog.f.sad = 0;
        r.blim.visible = true; r.blim.position.set(-2.9, 2.6, -59.5); r.blims.forEach((b, i) => { b.visible = true; const side = i % 2 ? 1 : -1; b.position.set(side * (2.7 + (i % 5) * .6), 2.2 + (i % 4) * .55, -58.5 - (i % 3) * 2); });
        r.gL3.userData.on = 1; s.w.scene.fog.near = 10; s.w.scene.fog.far = 36; r.sun.intensity = .8;
      });
      s.music('calm'); r.gromp.f.sad = .75; r.gromp.f.open(); s.speaker('gromp', 'Gromp', r.gromp.head);
      await s.look([0, .9, -61], .9); s.sfx('rumble', { vol: .25 });
      r.gromp.f.sad = 0; r.gromp.f.open(); s.word('gromp', r.gromp.head, 'gromp', { yaw: .15, pitch: .05 }); r.gromp.f.sad = .75;
      await s.read('This is the *gromp*. It is not bad. It is sad.'); s.sfx('drip');
      await s.read('Ella: Do not cry! What is the matter?'); s.sfx('growl', { rate: .55, vol: .6 }); r.gromp.yelp = 1; await s.wait(.5); r.gromp.yelp = 0;
      await s.read('Gromp: My foot! My foot!');
      await s.explore({ goal: 'Look at the gromp.', need: ['nose', 'ear', 'foot'] });
      await s.walk(0, -55.6, { face: [-.3, 1.2, -60.5] });
      await s.order('It has a bad foot.', 'Put the words in order.', { pic: 'foot' });
      await s.read('Ella: I can help. One, two, three...');
      await s.walk(-.4, -56.2, { face: [-.6, 1.0, -60] });
      await s.find({ goal: 'Pull out the stick.', answer: 'stick', among: ['ear', 'nose'], no: { ear: ['This is the ear. Pull out the stick.'], nose: ['This is the nose. Pull out the stick.'] } });
      await s.walk(-.55, -56.6, { face: [-.85, .7, -59.4] });
      const st = r.gromp.stick, z0 = st.position.z;
      for (let i = 0; i < 3; i++) { s.sfx('creak', { rate: 1 + i * .25 }); s.shake(.25 + i * .1); await s.tween(.45, k => { st.position.z = z0 + Math.sin(k * PI) * (.07 + i * .06); st.rotation.z = Math.sin(k * 30) * .08; }, 'lin'); }
      s.sfx('pop'); s.sfx('sting_small', { vol: .5 }); r.gromp.yelp = 1; r.gromp.sore.visible = false; s.flash('#eaffd0', .35);
      s.look([-.6, 1.4, -60], .5).catch(() => { });
      const a = st.position.clone(), b = V3(-2.1, .1, 3.0);
      await s.tween(.8, k => { st.position.lerpVectors(a, b, k); st.position.y = lerp(a.y, .1, k) + Math.sin(k * PI) * 1.2; st.rotation.x = 1.12 + k * (TAU + PI / 2 - 1.12); st.rotation.y = k * 1.1; }, 'lin'); s.sfx('thud', { vol: .5 });
      s.sfx('growl', { rate: .9, vol: .5 }); await s.wait(.6); r.gromp.yelp = 0; r.gromp.mood = 'happy'; s.sfx('magic'); s.music('warm');
      await s.look([-.4, 1.8, -60.5], .7); await s.wait(.6); r.gromp.f.sad = 0; r.gromp.f.smile = .32; r.gromp.f.open(); s.speaker('gromp', 'Gromp', r.gromp.head); await s.wait(.05); s.snap('d');
      await s.read('Gromp: It does not hurt now! Thank you!');
      s.sfx('giggle'); await s.walk(0, -54.4, { face: [0, 1.35, -61] }); r.zog.cheer = 1;
      const zy = r.zog.position.y, by = r.blims.map(x => x.position.y), jy = r.jet.position.y;
      for (let i = 0; i < 3; i++) { s.sfx('boing', { rate: .55, vol: .7 }); await s.tween(.55, k => { const h = Math.sin(k * PI); r.gromp.hop = h * .75; r.zog.position.y = zy + h * .8; r.jet.position.y = jy + h * .55; r.blims.forEach((x, j) => x.position.y = by[j] + h * .7); }, 'lin'); s.sfx('bang_far'); s.sfx('thud', { rate: .5 }); s.shake(.8); if (!i) r.leaves.fall(0, -57); }
      r.zog.cheer = 0; s.sfx('cat_meow', { at: r.jet });
      await s.read('The THUMP was just the gromp. It had to hop!');
    } },
    { name: 'Good Night', at: [0, -54.4, 0], async run(s, r) {
      s.music('warm'); r.gromp.visible = true; r.gromp.mood = 'happy';
      s.sfx('gem'); s.sfx('giggle'); r.lanterns.visible = true; r.gL1.userData.on = 1;
      r.quib.shy = 0; r.quib.up = 1; r.quib.position.set(-7, 0, -57); r.quib.visible = true; r.frog.position.set(-3.3, .34, -58.6); r.frog.rotation.y = .55; r.owl.position.set(3.55, .46, -59.2); r.owl.rotation.y = -.55; r.owlHalo.position.set(3.55, .8, -59.2);
      r.blim.visible = true; r.blim.position.set(1.5, 2.35, -58.6); r.zog.visible = true; r.zog.cheer = 0;
      s.run2(r.zog, [[1.9, -58.2]], { speed: 1.6, face: 'ella' }).catch(() => { });
      s.sfx('croak', { at: r.frog }); s.sfx('hoot', { at: r.owl });
      await s.run2(r.quib, [[-4.6, -58.2], [-2.45, -58.7]], { speed: 2.6, face: 'ella' });
      s.sfx('chirp', { rate: .6 }); r.blim.giggle = 1; await s.look([0, 1.25, -60.5], .8);
      await s.read('All of them come out to play.'); r.blim.giggle = 0;
      r.zog.cheer = 1; s.sfx('squeak', { at: r.zog }); await s.look([1.2, 1.1, -59.2], .7); await s.read('Zog: The gromp is my pal!'); r.zog.cheer = 0;
      await s.look([0, 1.3, -60.5], .6);
      await s.match(['zog', 'quib', 'blim', 'gromp'], 'Match the names.');
      await s.gap('The stick was in its ___.', ['foot', 'ear', 'nose'], 0, { pic: 'stick' });
      await s.sequence(['a', 'b', 'c', 'd'], 'Tell the story. What came first?');
      // the big hand comes forward with a present
      const arm = r.gromp.arms[1], from = arm.rest, to = V3(1.15, .72, 3.05), p = V3(0, 0, 0);
      r.ticket.visible = true; s.sfx('rumble', { vol: .3 }); r.jet.position.set(2.2, 0, -57.4); r.zog.position.set(2.6, 0, -58.5); s.turnTo(r.jet, 'ella'); r.blim.position.set(2.6, 2.5, -58.8);
      await s.walk(.6, -55.8, { face: [1.15, 1.0, -59] });
      await s.tween(1.6, k => { p.lerpVectors(from, to, k); p.y += Math.sin(k * PI) * .45; arm.set(p); }, 'io'); s.sfx('gem');
      await s.read('Gromp: I have a gift for you.');
      await s.find({ goal: 'Get the red ticket.', answer: 'ticket', ok: ['This is a *ticket*. It says FUN PARK.'] }); s.sfx('key_get'); r.ticket.visible = false;
      await s.walk(.3, -54.8, { face: [0, 1.7, -61] });
      s.sfx('cat_meow', { at: r.jet }); await s.read('Ella!: Dot three is a fun park! Come on, Jet!');
      s.sfx('hoot', { at: r.owl }); r.gL3.userData.on = .4; r.gromp.f.shut = .55; r.zog.f.shut = .45; await s.read('Good night, gromp. Good night, zog.');
      r.gromp.f.shut = 1; await s.wait(.8);
      await s.irisClose(1); await s.finish('The end', 'The gromp had a bad foot. Ella helped. Now it has lots of pals!');
    } },
  ],
};
