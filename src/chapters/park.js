import * as K from '../kit.js';
import { ground } from '../world.js';
const { THREE, TAU, box, cyl, cone, lathe, tube, torus, shape, slab, mesh, glow, ghost, group, at, dark, light, rng, scatter, paint } = K;

// round shapes with no more sides than their size needs
const ball = (r, c, o = {}) => K.ball(r, c, { seg: r < .05 ? 6 : r < .12 ? 7 : r < .3 ? 10 : 18, segy: r < .05 ? 4 : r < .12 ? 5 : r < .3 ? 7 : 13, ...o });
const RED = '#d8434f', CREAM = '#f6e8c4', MINT = '#6fc7a8', RUST = '#a4563c', RUST2 = '#7d4034', GOLD = '#f2bd3e', INK = '#1a1533', PINK = '#ff7a9c', BLUE = '#3f74d0', YEL = '#ffd23c';
const BULBS = ['#ffe36a', '#ff6f8f', '#6fe8c4', '#69b8ff', '#ffa447', '#d68cff'];
const V3 = (p) => new THREE.Vector3(...p);

// ---------- shape helpers ----------
// a smooth body through points [x, y, z, radius up/down, radius sideways]
function body(pts, c, o = {}) {
  const n = o.seg || 9, pos = [], idx = [];
  pts.forEach((p, i) => {
    const a = V3(pts[Math.max(0, i - 1)].slice(0, 3)), b = V3(pts[Math.min(pts.length - 1, i + 1)].slice(0, 3)), T = b.sub(a).normalize();
    let S = new THREE.Vector3().crossVectors(T, new THREE.Vector3(0, 1, 0)); if (S.lengthSq() < .001) S.set(0, 0, 1); S.normalize(); const U = new THREE.Vector3().crossVectors(S, T).normalize();
    const r = p[3], rz = p[4] ?? p[3];
    for (let j = 0; j <= n; j++) { const t = j / n * TAU; pos.push(p[0] + S.x * Math.cos(t) * rz + U.x * Math.sin(t) * r, p[1] + S.y * Math.cos(t) * rz + U.y * Math.sin(t) * r, p[2] + S.z * Math.cos(t) * rz + U.z * Math.sin(t) * r); }
  });
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return paint(g, c, o);
}
// a rod from a to b
function bar(a, b, r, c, r2 = r, seg = 8) {
  const A = V3(a), d = V3(b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r2, r, l, seg); g.translate(0, l / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(A.x, A.y, A.z); return paint(g, c);
}
const rod = bar;
// turn a surface to be seen from inside
function inward(g) { const p = g.attributes.position.array, n = g.attributes.normal.array, col = g.attributes.color.array; for (let i = 0; i < p.length; i += 9) for (const a of [p, n, col]) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; }
// striped round wall or cone
const stripes = (rt, rb, h, n, a, b, o = {}) => Array.from({ length: n }, (_, i) => cyl(rt, rb, h, i % 2 ? b : a, { ...o, open: true, arc: TAU / n, ry: i * TAU / n + (o.turn || 0), seg: o.seg || 2 }));
const scallops = (r, y, n, a, b, o = {}) => Array.from({ length: n }, (_, i) => { const t = i * TAU / n; return shape([[-r * Math.PI / n, 0], [r * Math.PI / n, 0], [0, -(o.h || .3)]], .04, i % 2 ? b : a, { x: (o.x || 0) + Math.sin(t) * r, z: (o.z || 0) + Math.cos(t) * r, y, ry: t }); });

// ---------- bulbs: a lit set and a dead set, switched by showing one of them ----------
function bulbs(list, r = .07) {
  const lit = glow(list.map(([x, y, z], i) => ball(r * 1.4, BULBS[i % BULBS.length], { x, y, z, seg: 5, segy: 4 }))), dead = mesh(list.map(([x, y, z], i) => ball(r * .9, i % 3 ? '#6a6488' : '#7d708c', { x, y, z, seg: 5, segy: 4 })));
  dead.castShadow = false; const g = group(lit, dead); g.set = v => { lit.visible = !!v; dead.visible = !v; }; g.lit = lit; g.set(0); return g;
}

// ---------- a merry-go-round horse, facing +x, standing over y=0 ----------
function horse({ c = '#fbf6ee', mane = '#f2bd3e', saddle = PINK, hoof = '#4a3350' } = {}) {
  const g = [];
  const torus = (r, t, c, o) => K.torus(r, t, c, { seg2: 4, seg: 14, ...o }), tube = (p, r, c) => K.tube(p, r, c, { seg: p.length * 3, seg2: 4 }), rod = (a, b, r, c, r2) => bar(a, b, r, c, r2, 6), loft = (p, c, o) => body(p, c, { ...o, seg: Math.min(o.seg, 9) });
  g.push(loft([[-.62, .98, 0, .02], [-.57, 1.0, 0, .17, .15], [-.42, 1.0, 0, .25, .2], [-.18, .93, 0, .21, .18], [.08, .92, 0, .215, .18], [.3, .97, 0, .26, .19], [.45, 1.0, 0, .2, .15], [.52, 1.02, 0, .02]], c, { seg: 14 }));
  g.push(loft([[.24, .98, 0, .2, .14], [.42, 1.16, 0, .17, .11], [.54, 1.36, 0, .13, .085], [.62, 1.52, 0, .11, .075], [.66, 1.6, 0, .08, .06]], c, { seg: 12 }));
  g.push(loft([[.57, 1.6, 0, .02], [.62, 1.6, 0, .11, .085], [.74, 1.55, 0, .125, .09], [.84, 1.44, 0, .085, .066], [.95, 1.34, 0, .066, .055], [1.01, 1.29, 0, .07, .062], [1.04, 1.26, 0, .01]], c, { seg: 12 }));
  for (const s of [-1, 1]) {
    g.push(cone(.04, .15, c, { x: .63, y: 1.66, z: s * .065, rz: .12, rx: s * .25, seg: 6 }), cone(.02, .09, PINK, { x: .645, y: 1.69, z: s * .075, rz: .12, rx: s * .25, seg: 5 }));
    g.push(ball(.037, '#ffffff', { x: .76, y: 1.57, z: s * .082, sz: .5 }), ball(.026, INK, { x: .772, y: 1.567, z: s * .096, sz: .5 }), ball(.008, '#ffffff', { x: .78, y: 1.578, z: s * .11 }), ball(.016, INK, { x: 1.0, y: 1.31, z: s * .056 }));
    g.push(tube([[.93, 1.27, s * .052], [.98, 1.25, s * .055], [1.02, 1.27, s * .04]], .008, INK));
  }
  // bridle and reins
  g.push(torus(.078, .014, RED, { x: .93, y: 1.36, ry: Math.PI / 2, rx: -.75, sy: 1.0 }), torus(.11, .014, RED, { x: .74, y: 1.53, ry: Math.PI / 2, rx: -.8 }), tube([[.9, 1.34, .075], [.68, 1.2, .16], [.35, 1.2, .14], [.2, 1.18, .05]], .012, RED), tube([[.9, 1.34, -.075], [.68, 1.2, -.16], [.35, 1.2, -.14], [.2, 1.18, -.05]], .012, RED));
  // mane: curls down the back of the neck, and a forelock
  const crest = [[.66, 1.7], [.56, 1.64], [.49, 1.55], [.43, 1.45], [.36, 1.35], [.29, 1.26], [.23, 1.18]];
  crest.forEach(([x, y], i) => { g.push(loft([[x + .06, y + .01, 0, .035], [x - .05, y - .03, (i % 2 ? .05 : -.05), .055, .05], [x - .09, y - .13, (i % 2 ? .085 : -.085), .03], [x - .05, y - .19, (i % 2 ? .1 : -.1), .004]], mane, { seg: 7 })); });
  g.push(loft([[.64, 1.69, 0, .03], [.74, 1.69, .02, .045], [.82, 1.62, .04, .004]], mane, { seg: 7 }));
  // tail
  for (const s of [-1, 0, 1]) g.push(loft([[-.57, 1.1, s * .02, .04], [-.76, 1.12, s * .06, .075], [-.9, .93, s * .1, .085], [-.92, .68, s * .1, .06], [-.86, .5, s * .07, .004]], s ? light(mane, .12) : mane, { seg: 8 }));
  // legs: thigh, knee, lower leg, hoof
  const leg = (z, hip, knee, ank, back) => { g.push(ball(back ? .12 : .1, c, { x: hip[0], y: hip[1], z, sz: .65, sy: 1.15 }), rod([hip[0], hip[1], z], [knee[0], knee[1], z], back ? .09 : .075, c, .048), ball(.052, c, { x: knee[0], y: knee[1], z, seg: 9, segy: 7 }), rod([knee[0], knee[1], z], [ank[0], ank[1], z], .045, c, .032)); const dx = ank[0] - knee[0], dy = ank[1] - knee[1], l = Math.hypot(dx, dy); g.push(rod([ank[0], ank[1], z], [ank[0] + dx / l * .09, ank[1] + dy / l * .09, z], .04, hoof, .058), torus(.043, .014, GOLD, { x: ank[0], y: ank[1], z, rx: Math.PI / 2, ry: 0, seg: 12 })); };
  leg(.11, [.36, .86], [.66, .72], [.56, .44]); leg(-.11, [.34, .86], [.5, .55], [.46, .24]);
  leg(.12, [-.42, .88], [-.34, .56], [-.54, .3], true); leg(-.12, [-.44, .88], [-.62, .58], [-.78, .32], true);
  // saddle with cloth, gold trim
  g.push(loft([[-.3, 1.0, 0, .22, .206], [-.27, 1.0, 0, .23, .212], [.1, 1.0, 0, .225, .205], [.13, 1.0, 0, .215, .2]], saddle, { seg: 16 }), torus(.205, .018, GOLD, { x: -.29, y: .98, ry: Math.PI / 2, sy: 1.14 }), torus(.2, .018, GOLD, { x: .12, y: .98, ry: Math.PI / 2, sy: 1.14 }));
  g.push(box(.28, .08, .24, light(saddle, .25), { x: -.08, y: 1.19 }), ball(.07, saddle, { x: -.22, y: 1.28, sz: 1.6, sx: .7 }), ball(.055, saddle, { x: .07, y: 1.26, sz: 1.3, sx: .7 }), ball(.035, GOLD, { x: .09, y: 1.31 }), rod([-.05, 1.0, .212], [-.02, .76, .235], .012, GOLD), torus(.045, .013, GOLD, { x: -.02, y: .71, z: .235 }));
  g.push([-.2, -.08, .04].map(x => K.star(.035, .02, GOLD, { x, y: .9, z: .208 })), torus(.165, .022, RED, { x: .4, y: 1.06, ry: Math.PI / 2, rx: -.5, sy: 1.25 }), ball(.04, GOLD, { x: .58, y: 1.0 }));
  return mesh(g);
}

// ---------- Bim, the old robot clown (faces +z) ----------
function bim() {
  const TIN = '#86b7b4', TIN2 = '#5d8c95', FACE = '#f4e2c6';
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const wheel = group(mesh(torus(.23, .085, '#2d2850', { seg: 28 }), torus(.23, .089, '#474072', { seg: 28, sz: .35 }), torus(.14, .022, GOLD), [0, 1, 2, 3].map(i => box(.035, .3, .035, GOLD, { mid: true, rz: i * Math.PI / 4 })), cyl(.06, .06, .2, RED, { mid: true, rx: Math.PI / 2 })));
  wheel.rotation.y = .0; at(wheel, 0, .31, 0); g.add(wheel);
  const low = [];
  for (const s of [-1, 1]) low.push(rod([s * .15, .31, 0], [s * .15, .64, 0], .032, TIN2), ball(.045, GOLD, { x: s * .17, y: .31 }));
  low.push(rod([-.16, .63, 0], [.16, .63, 0], .035, TIN2));
  // baggy striped trousers
  const prof = [[.12, .6], [.27, .66], [.34, .78], [.3, .9], [.25, .96]].map(p => new THREE.Vector2(...p));
  for (let i = 0; i < 14; i++) low.push(paint(new THREE.LatheGeometry(prof, 2, i * TAU / 14, TAU / 14), i % 2 ? CREAM : RED));
  low.push(torus(.14, .035, GOLD, { y: .62, rx: Math.PI / 2 }));
  // round tin body
  low.push(ball(.37, TIN, { y: 1.22, sy: .97, sz: .9, seg: 24, segy: 18 }), torus(.3, .03, TIN2, { y: .99, rx: Math.PI / 2, sy: .9 }), torus(.2, .028, TIN2, { y: 1.52, rx: Math.PI / 2, sy: .9 }), cyl(.13, .18, .07, TIN2, { y: 1.53 }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; low.push(ball(.02, GOLD, { x: Math.sin(a) * .325, y: 1.02, z: Math.cos(a) * .295, seg: 6, segy: 5 })); }
  low.push(ball(.11, RUST, { x: -.27, y: 1.36, z: -.04, sx: .4, sy: .8 }), ball(.07, RUST, { x: .28, y: 1.08, z: .12, sx: .5 }), box(.3, .3, .06, TIN2, { x: 0, y: 1.08, z: -.34 }));
  for (const s of [-1, 1]) low.push(rod([s * .17, .95, .25], [s * .23, 1.45, .2], .022, RED), ball(.035, GOLD, { x: s * .19, y: 1.02, z: .32 }), ball(.09, TIN2, { x: s * .35, y: 1.38 }));
  low.push(box(.58, .42, .09, GOLD, { x: 0, y: 1.01, z: .31 }), box(.535, .375, .1, INK, { x: 0, y: 1.032, z: .312 }));
  body.add(mesh(low));
  const scr = K.picture(.52, .36, () => { }, { px: 420, glow: 1 }); at(scr, 0, 1.22, .371); body.add(scr);
  g.screen = (what) => {
    g.sad = what === 'sad' || what === 'low'; if (g.mouth) g.mouth(!g.sad);
    const { g: c, c: cv } = scr.userData.tex.userData, W = cv.width, H = cv.height; c.fillStyle = what === 'off' ? '#0b0a18' : what === 'low' ? '#3a1630' : '#12324a'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (what === 'name') { c.fillStyle = '#ffffff'; c.font = `700 ${H * .5}px ${K.FONT}`; c.fillText('I AM', W / 2, H * .28); c.fillText('BIM', W / 2, H * .75); }
    if (what === 'happy') { c.strokeStyle = '#8dffd8'; c.fillStyle = '#8dffd8'; c.lineWidth = 12; c.lineCap = 'round'; for (const x of [.3, .7]) { c.beginPath(); c.arc(W * x, H * .38, H * .09, Math.PI, 0); c.stroke(); } c.beginPath(); c.arc(W / 2, H * .5, H * .3, .2, Math.PI - .2); c.stroke(); }
    if (what === 'sad') { c.strokeStyle = '#9ecbff'; c.fillStyle = '#9ecbff'; c.lineWidth = 12; c.lineCap = 'round'; for (const x of [.3, .7]) { c.beginPath(); c.arc(W * x, H * .34, H * .07, 0, 7); c.fill(); } c.beginPath(); c.arc(W / 2, H * .94, H * .3, Math.PI + .5, TAU - .5); c.stroke(); }
    if (what === 'low') { c.strokeStyle = '#ff7a7a'; c.lineWidth = 12; c.strokeRect(W * .22, H * .28, W * .5, H * .44); c.fillStyle = '#ff7a7a'; c.fillRect(W * .72, H * .4, W * .07, H * .2); c.fillRect(W * .26, H * .34, W * .08, H * .32); }
    if (what === 'star') { c.fillStyle = '#ffe36a'; const st = (x, y, r) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } c.fill(); }; st(W * .5, H * .5, H * .36); c.fillStyle = '#ff7a9c'; st(W * .18, H * .3, H * .17); c.fillStyle = '#6fe8c4'; st(W * .82, H * .7, H * .17); }
    scr.userData.tex.needsUpdate = true;
  };
  // spring neck
  const neck = group(mesh(tube(Array.from({ length: 49 }, (_, i) => { const a = i / 8 * TAU; return [Math.cos(a) * .085, i / 48 * .22, Math.sin(a) * .085]; }), .022, '#c9d2e8', { seg: 120, seg2: 6 }))); at(neck, 0, 1.58, 0); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 1.78, 0); body.add(head);
  const h = [ball(.29, FACE, { y: .24, sz: .92, sy: .98, seg: 28, segy: 20 }), cyl(.12, .14, .06, TIN2, { y: -.04 }), torus(.17, .04, RED, { y: .0, rx: Math.PI / 2 })];
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; h.push(ball(.055, i % 2 ? CREAM : MINT, { x: Math.sin(a) * .2, y: -.01, z: Math.cos(a) * .19, sy: .55 })); }
  for (const s of [-1, 1]) { h.push(cyl(.075, .075, .07, TIN2, { mid: true, rz: Math.PI / 2, x: s * .29, y: .23 }), ball(.04, GOLD, { x: s * .34, y: .23 })); for (const [dx, dy, dz, rr] of [[.27, .37, -.02, .1], [.31, .3, -.1, .085], [.22, .46, -.08, .085], [.26, .2, -.13, .075]]) h.push(ball(rr, '#ff8b3d', { x: s * dx, y: dy, z: dz, wob: .03 })); h.push(ball(.05, '#ff8fa0', { x: s * .17, y: .15, z: .215, sz: .35, sy: .75 }), torus(.075, .012, '#8a4a63', { x: s * .105, y: .37, z: .245, arc: Math.PI * .6, rz: Math.PI * .2 })); }
  
  h.push(cone(.14, .3, MINT, { y: .47, rz: -.22, x: .05 }), ball(.055, PINK, { x: .118, y: .775 }), torus(.13, .025, GOLD, { x: .053, y: .49, rx: Math.PI / 2, ry: -.22 }), K.star(.045, .02, YEL, { x: .08, y: .59, z: .1, rz: -.22 }));
  head.add(mesh(h));
  const smile = mesh(tube([[-.15, .135, .232], [-.09, .08, .262], [0, .058, .272], [.09, .08, .262], [.15, .135, .232]], .022, '#c2304a'), box(.11, .028, .01, '#ffffff', { y: .08, z: .266 })), frown = mesh(tube([[-.11, .055, .248], [-.06, .095, .262], [0, .108, .268], [.06, .095, .262], [.11, .055, .248]], .022, '#c2304a'));
  smile.castShadow = frown.castShadow = false; frown.visible = false; head.add(smile, frown); g.mouth = v => { smile.visible = !!v; frown.visible = !v; };
  const eyes = [], lids = [], pupils = [];
  for (const s of [-1, 1]) {
    const e = group(glow(ball(.085, '#fffdf2', { sz: .5, sy: 1.12 }), torus(.087, .012, INK, { sy: 1.12, z: .005 }))), pu = group(glow(ball(.046, '#3f8fe0', { sz: .4 }), ball(.028, INK, { z: .012, sz: .4 }), ball(.013, '#ffffff', { x: .018, y: .02, z: .026 })));
    at(pu, 0, 0, .042); e.add(pu); at(e, s * .105, .262, .232); head.add(e); eyes.push(e); pupils.push(pu);
    const lid = group(mesh(ball(.102, dark(FACE, .12), { y: -.105, sy: 1.05, sz: .26, seg: 12, segy: 8 }), K.tube([[-.09, -.15, .02], [-.045, -.195, .032], [0, -.208, .034], [.045, -.195, .032], [.09, -.15, .02]], .013, '#8a4a63', { seg: 8, seg2: 4 }))); at(lid, s * .105, .365, .292); head.add(lid); lids.push(lid);
  }
  const nose = glow(ball(.062, '#ff3b4e'), ball(.018, '#ffd0d0', { x: -.022, y: .025, z: .048 })), noseOff = mesh(ball(.06, '#8a2c40')); at(nose, 0, .175, .29); at(noseOff, 0, .175, .29); noseOff.visible = false; head.add(nose, noseOff);
  const arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .37, 1.38, 0);
    const p = [tube([[0, 0, 0], [s * .17, -.1, .02], [s * .26, -.28, .08], [s * .28, -.4, .16]], .042, '#c9d2e8', { seg: 16 })];
    for (const k of [.3, .55, .8]) p.push(torus(.047, .012, TIN2, { x: s * (.05 + k * .22), y: -k * .34, z: k * .1, rx: Math.PI / 2, rz: s * .7 }));
    p.push(cyl(.075, .055, .07, RED, { mid: true, x: s * .28, y: -.42, z: .17, rx: -.5 }), ball(.095, '#ffffff', { x: s * .285, y: -.5, z: .21, sy: .95 }), [-1, 0, 1].map(k => ball(.038, '#ffffff', { x: s * .285 + k * .055, y: -.585, z: .235, sy: 1.5 })), ball(.038, '#ffffff', { x: s * .2, y: -.47, z: .25, sy: 1.3, rz: s * .8 }));
    if (s > 0) p.push(cone(.09, .2, GOLD, { x: .34, y: -.6, z: .33, rx: -Math.PI / 2 - .2 }), ball(.075, '#2d2850', { x: .32, y: -.49, z: .2 }));
    a.add(mesh(p)); body.add(a); return a;
  });
  g.head = head; g.neck = neck; g.arms = arms; g.wheel = wheel; g.body = body;
  g.power = 1; g.lift = 0; g.spread = 0; g.wave = 0; g.holding = 0;
  g.nose = v => { nose.visible = !!v; noseOff.visible = !v; };
  let t = 0, lx = 0, lz = 0;
  g.update = dt => {
    t += dt; const P = g.power; if (P < .6) g.mouth(0); else if (!g.sad) g.mouth(1); const moved = Math.hypot(g.position.x - lx, g.position.z - lz); lx = g.position.x; lz = g.position.z; if (moved < .5) wheel.rotation.x += moved / .3;
    body.rotation.z = Math.sin(t * 1.7) * .035 * P; body.rotation.x = (1 - P) * .16;
    neck.scale.y = 1 + Math.sin(t * 3.1) * .1 * P - (1 - P) * .3; head.position.y = 1.58 + .2 * neck.scale.y; head.rotation.z = Math.sin(t * 1.1) * .09 * P + (1 - P) * .28; head.rotation.x = (1 - P) * .25;
    const blink = t % 3.3 < .14, shut = blink ? 1 : (1 - P) * .72; lids.forEach(l => l.scale.y = Math.max(.04, shut));
    pupils.forEach(p => { p.position.x = Math.sin(t * .9) * .012; p.position.y = -(1 - P) * .03; });
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (g.spread * 1.75 + Math.sin(t * 2 + i) * .05 * P) + (i === 0 ? -g.wave * (2.3 + Math.sin(t * 9) * .35) : 0); a.rotation.x = i && g.holding ? -.75 : 0; });
  };
  g.screen('happy'); g.update(0); return g;
}

function crow() {
  const b = '#2b2a4c';
  return group(mesh(ball(.14, b, { y: .15, sz: 1.3 }), ball(.1, b, { y: .31, z: .11 }), cone(.05, .14, GOLD, { y: .29, z: .24, rx: Math.PI / 2, seg: 6 }), [-1, 1].map(a => [ball(.038, '#ffffff', { x: a * .055, y: .34, z: .185 }), ball(.02, INK, { x: a * .058, y: .34, z: .218 }), ball(.09, dark('#4a4880', .1), { x: a * .13, y: .16, z: -.04, sx: .3, sz: 1.4, sy: .7 }), rod([a * .05, .06, 0], [a * .06, -.02, .02], .012, GOLD)]), cone(.06, .2, b, { y: .14, z: -.24, rx: -Math.PI / 2 - .3, seg: 5 })));
}
function duck() {
  const Y = '#ffd42e';
  return group(mesh(ball(.17, Y, { y: .12, sz: 1.3, sy: .75 }), cone(.09, .16, Y, { y: .12, z: -.2, rx: -.9, seg: 8 }), ball(.12, Y, { y: .32, z: .12 }), ball(.06, '#ff8a2a', { y: .29, z: .245, sy: .45, sz: 1.25 }), ball(.05, '#e86a1a', { y: .265, z: .23, sy: .35 }), [-1, 1].map(a => [ball(.03, INK, { x: a * .07, y: .355, z: .21 }), ball(.01, '#ffffff', { x: a * .072, y: .368, z: .237 }), ball(.1, light(Y, .25), { x: a * .15, y: .14, z: -.03, sx: .3, sz: 1.3, sy: .7 })])));
}
function teddy() {
  const F = '#b0703f', L = '#efc793', g = new THREE.Group();
  g.add(mesh(ball(.3, F, { y: .34, sy: 1.1, sz: .85 }), ball(.19, L, { y: .32, z: .17, sy: 1.15, sz: .55 }), [-1, 1].map(a => [ball(.15, F, { x: a * .26, y: .11, z: .2, sz: 1.35, sy: .8 }), ball(.09, L, { x: a * .27, y: .12, z: .37, sz: .35 })]), tube([[.22, .52, .05], [.37, .38, .14], [.36, .22, .25]], .085, F), ball(.1, F, { x: .36, y: .21, z: .26 })));
  const bow = mesh(cone(.075, .14, RED, { x: -.14, rz: -Math.PI / 2, seg: 8 }), cone(.075, .14, RED, { x: .14, rz: Math.PI / 2, seg: 8 }), ball(.045, RED)); at(bow, 0, .63, .22); g.add(bow);
  const head = group(mesh(ball(.26, F, { y: .22, sy: .95 }), [-1, 1].map(a => [ball(.1, F, { x: a * .2, y: .43, sz: .6 }), ball(.06, L, { x: a * .2, y: .43, z: .05, sz: .4 }), ball(.04, INK, { x: a * .09, y: .27, z: .23 }), ball(.013, '#ffffff', { x: a * .09 + .014, y: .285, z: .265 })]), ball(.13, L, { y: .14, z: .2, sy: .8, sz: .7 }), ball(.05, INK, { y: .18, z: .295, sy: .7 }), torus(.045, .01, INK, { y: .12, z: .29, arc: Math.PI, rz: Math.PI }))); at(head, 0, .62, 0);
  const arm = group(mesh(tube([[0, 0, 0], [-.17, -.1, .05], [-.24, -.24, .12]], .085, F), ball(.1, F, { x: -.245, y: -.26, z: .13 }), ball(.055, L, { x: -.25, y: -.27, z: .21, sz: .45 }))); at(arm, -.22, .54, .05); g.add(head, arm); g.head = head; g.arm = arm; return g;
}
function stall(c, w = 2.3) {
  const g = [box(w, .8, .65, c, { z: .1 }), box(w + .15, .08, .8, CREAM, { y: .8, z: .12 }), box(w, 1.7, .08, dark(c, .35), { y: .8, z: -.75 }), box(w, .8, .08, dark(c, .3), { z: -.75 })];
  for (let i = 0; i < 5; i++) g.push(box(w / 11, .66, .02, CREAM, { x: -w / 2 + (i + .5) * w / 5, y: .07, z: .435 }));
  for (const s of [-1, 1]) g.push(cyl(.05, .05, 2.45, CREAM, { x: s * w / 2, z: .45 }), cyl(.05, .05, 2.5, CREAM, { x: s * w / 2, z: -.75 }), [0, 1, 2, 3].map(i => cyl(.056, .056, .2, RED, { x: s * w / 2, z: .45, y: .15 + i * .6 })));
  const n = 9, sw = (w + .4) / n;
  for (let i = 0; i < n; i++) { const x = -(w + .4) / 2 + (i + .5) * sw, col = i % 2 ? CREAM : c; g.push(box(sw, .07, 1.6, col, { x, y: 2.56, z: -.12, rx: .26, mid: true }), shape([[-sw / 2, 0], [sw / 2, 0], [sw / 2, -.14], [0, -.28], [-sw / 2, -.14]], .04, col, { x, y: 2.38, z: .66 })); }
  return mesh(g);
}
function wrapped(c, o) { return [ball(.075, c, { ...o, sx: 1.15 }), cone(.055, .085, light(c, .25), { x: o.x - .12, y: o.y, z: o.z, rz: -Math.PI / 2, seg: 7 }), cone(.055, .085, light(c, .25), { x: o.x + .12, y: o.y, z: o.z, rz: Math.PI / 2, seg: 7 }), ball(.02, '#ffffff', { x: o.x - .02, y: o.y + .06, z: o.z + .04 })]; }
function tray(c) { const g = [box(.66, .09, .46, light(c, .1)), box(.6, .1, .4, dark(c, .3), { y: .005 })]; let i = 0; for (const [x, y, z] of [[-.17, .15, .1], [.17, .15, .11], [0, .15, -.07], [-.19, .15, -.12], [.2, .15, -.1], [0, .15, .13], [-.08, .26, .02], [.1, .26, .01]]) g.push(wrapped(c, { x, y, z, ry: (i++ % 3) * .3 })); return mesh(g); }

export default {
  id: 'park', title: 'The Empty Fun Park', accent: '#ff7a9c',
  build(w, s) {
    const r = {};
    w.look({ fog: '#7a5382', near: 17, far: 75, shade: '#39437c', ambient: .2, torch: .55 }); w.sky({ top: '#101a52', bottom: '#e0828c', stars: 160, clouds: 9, moon: { az: -.5, el: .5, size: 8, color: '#ffe9d0' }, seed: 11 });
    r.sun = w.sun({ from: [-7, 8, 7], power: .78, color: '#ffc2a4', size: 13 });
    const skyMat = w.skyG.children[0].material;
    const MOOD = {
      dusk: { look: { fog: '#7a5382', near: 17, far: 75, shade: '#39437c', ambient: .2, torch: .5 }, sun: ['#ffc2a4', .78], sky: '#ffffff' },
      evening: { look: { fog: '#46407a', near: 15, far: 70, shade: '#34407a', ambient: .2, torch: .7 }, sun: ['#e0b4d0', .68], sky: '#b9b4e6' },
      night: { look: { fog: '#202a66', near: 20, far: 82, shade: '#32408a', ambient: .24, torch: .65 }, sun: ['#a8bcff', .7], sky: '#8288c8' },
      tent: { look: { fog: '#160f30', near: 6, far: 30, shade: '#3a2c60', ambient: .12, torch: 1 }, sun: ['#8f7fc0', .22], sky: '#444466' },
      black: { look: { fog: '#05040c', near: 3, far: 16, shade: '#0d0a1c', ambient: 0, torch: 0 }, sun: ['#000000', 0], sky: '#222233' },
      spot: { look: { fog: '#160f30', near: 8, far: 30, shade: '#44346e', ambient: .25, torch: .2 }, sun: ['#ffe8c8', .75], sky: '#444466' },
      lit: { look: { fog: '#4c2f80', near: 24, far: 95, shade: '#6a4cae', ambient: .4, torch: .2 }, sun: ['#ffd4b8', .78], sky: '#ffc4ee' },
    };
    r.mood = m => { const M = MOOD[m]; w.look(M.look); r.sun.color.set(M.sun[0]); r.sun.intensity = M.sun[1]; skyMat.color.set(M.sky); };

    const out = w.add(new THREE.Group()), tent = w.add(new THREE.Group()); r.out = out; r.tentIn = tent; tent.visible = false;
    const put = (o, x = 0, y = 0, z = 0, ry = 0, to = out) => { w.add(o, x, y, z, ry); to.add(o); return o; };
    const q = rng(8);

    // ---------- ground ----------
    { const b = w.root.children.length; ground(w, -36, -78, 36, 26, { c: '#59628e', c2: '#4a527c', step: 1.6 }); out.add(w.root.children[b]); }
    w.surface = 'stone';
    w.floor(-7, 2, 7, 12, 'stone'); w.floor(-1.8, -.4, 1.8, 2.4, 'stone'); w.floor(-2.4, -13.5, 7.2, 0, 'stone'); w.floor(6.6, -11, 22, -1, 'stone'); w.floor(-1.5, -24.4, 1.5, -12.6, 'metal'); w.floor(-.62, -26.3, .62, -23.6, 'metal'); w.round(0, -26, .66, 'metal');
    const pave = [];
    for (let z = 12; z > -23.5; z -= .86) for (let i = -2; i < 2; i++) pave.push(box(.82, .03, .8, q() < .5 ? '#a89fbe' : '#958daf', { x: i * .86 + .43 + (q() - .5) * .06, z, y: -.022, ry: (q() - .5) * .06 }));
    for (let x = 1.9; x < 11.4; x += .86) for (let i = 0; i < 2; i++) pave.push(box(.82, .03, .8, q() < .5 ? '#b4aac6' : '#a298b8', { x, z: -7.6 + i * .86, y: -.018, ry: (q() - .5) * .08 }));
    for (let i = 0; i < 170; i++) { const a = q() * TAU, d = q() * 5.4; pave.push(box(.7, .026, .7, q() < .5 ? '#8d86aa' : '#7f7aa0', { x: 15.6 + Math.cos(a) * d * 1.15, z: -6 + Math.sin(a) * d * .8, y: -.026 + q() * .003, ry: q() * 3 })); }
    for (const [fx, fz] of [[-13, -43], [0, -49], [13, -45]]) pave.push(cyl(7, 7, .02, '#8a81a8', { x: fx, z: fz, y: -.02, seg: 28 }));
    for (let z = -28; z > -43; z -= 1.1) pave.push(box(2.2, .03, 1, '#948bb0', { z, y: -.02 }));
    const pm = mesh(pave); pm.castShadow = false; put(pm);
    // weeds and litter
    const weeds = []; for (let i = 0; i < 150; i++) { const x = -20 + q() * 46, z = -24 + q() * 40; if (Math.abs(x) < 1.9 && z < 12) continue; if (x > 9 && x < 22 && z > -10 && z < -2) continue; weeds.push({ x, z, ry: q() * 6, s: .5 + q() * .9 }); }
    put(scatter(K.grass({ c: '#5fae8c', n: 5, h: .36 }), weeds));
    const litter = [];
    for (let i = 0; i < 80; i++) { const x = -7 + q() * 14, z = -13 + q() * 25; litter.push(box(.14, .008, .08, [RED, CREAM, GOLD, MINT, PINK][i % 5], { x, z, y: .004, ry: q() * 3 })); }
    for (let i = 0; i < 40; i++) litter.push(ball(.028, i % 2 ? CREAM : '#ffe7a0', { x: 2.4 + q() * 3, z: -11 + q() * 3, y: .025, wob: .012, seg: 6, segy: 5 }));
    const lm = mesh(litter); lm.castShadow = false; put(lm);

    // ---------- bulbs on strings across the park ----------
    const B = [[], [], [], [], [], []], wires = [], poles = [];
    const string = (gr, a, b, n, sag = .5, post = true) => { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n, p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k]; pts.push(p); if (i > 0 && i < n) B[gr].push([p[0], p[1] - .09, p[2]]); } wires.push(tube(pts, .012, INK, { seg: n, seg2: 3 })); if (post) for (const e of [a, b]) poles.push(cyl(.06, .09, e[1], '#5a4668', { x: e[0], z: e[2], seg: 8 }), ball(.11, GOLD, { x: e[0], y: e[1] + .05, z: e[2] })); };
    for (const x of [-7.6, 7.6]) { string(0, [x, 3.3, 11], [x * .34, 3.9, 1.6], 14, .5); string(0, [x, 3.3, 11], [x * 1.9, 3.1, 4], 12, .5); }
    string(1, [-7, 3.6, -.5], [-2.6, 3.9, -2], 9, .35, false); string(1, [7.6, 3.6, -1], [2.8, 4, -.4], 9, .35); string(1, [7.6, 3.6, -1], [7.8, 3.7, -12.6], 18, .8);
    string(2, [7.8, 3.7, -12.6], [1.8, 4.2, -13.6], 12, .5); string(2, [-2.2, 4.2, -13.6], [-10, 3.8, -13], 12, .7); string(2, [-10, 3.8, -13], [-12, 3.6, -3], 14, .8);
    string(3, [9, 3.6, -11.6], [21.5, 3.6, -10.8], 22, .7); string(3, [9, 3.6, -.6], [21.5, 3.6, -.6], 22, .7); string(3, [21.5, 3.6, -10.8], [21.5, 3.6, -.6], 18, .6);
    for (const x of [-2.6, 2.6]) { string(4, [x, 3.2, -15], [x, 3.2, -19], 8, .35); string(4, [x, 3.2, -19], [x, 3.2, -23], 8, .35); }
    string(3, [21.5, 3.6, -.6], [30, 6.4, 2.6], 16, .8, false); string(3, [21.5, 3.6, -10.8], [30, 6.4, 2.6], 22, 1.1, false);
    for (const x of [-9, 9]) { string(5, [x, 4, -18], [x * 2.1, 4.5, -36], 20, 1.2); string(5, [x * .5, 5, -37], [x * 2.1, 4.5, -36], 14, 1); }
    string(5, [-24, 5, -52], [-7, 6, -58], 18, 1.4); string(5, [24, 5, -52], [7, 6, -58], 18, 1.4);
    put(mesh(poles)); { const wm = mesh(wires); wm.castShadow = false; put(wm); }
    r.bulbs = B.map(l => put(bulbs(l, .085)));
    // lamp posts
    r.posts = [[-3.2, 7.4], [3.4, -.9], [-2.9, -13.8], [8.8, -1.4], [3.2, -18]].map(([x, z], i) => {
      put(mesh(cyl(.16, .2, .12, '#3f3560', { x, z }), cyl(.05, .07, 2.7, '#4a5a86', { x, z }), [.5, 1.1].map(y => cyl(.075, .075, .08, GOLD, { x, z, y })), cone(.24, .18, RUST, { x, z, y: 2.98 }), cyl(.11, .08, .06, RUST, { x, z, y: 2.68 })));
      const on = put(glow(ball(.15, '#ffe2a0', { x, y: 2.87, z }))), off = put(mesh(ball(.145, '#7c7496', { x, y: 2.87, z })));
      const lamp = w.lamp(x, 2.7, z, { color: '#ffc47a', power: 1.25, dist: 8, flicker: .08 });
      const p = { x, z, set: v => { on.visible = !!v; off.visible = !v; lamp.userData.on = v; } }; p.set(0); w.post(x, z, .2); return p;
    });

    // ---------- far away: roller coaster, towers, trees ----------
    const coast = []; const hill = x => 4.5 + Math.sin(x * .17) * 3 + Math.sin(x * .41 + 2) * 1.6;
    for (const [z0, c] of [[-70, '#7a4a78'], [0, null]]) { if (!c) continue; const pts = []; for (let x = -38; x <= 38; x += 2) pts.push([x, hill(x) + 2, z0]); coast.push(tube(pts, .16, c, { seg: 120, seg2: 5 }), tube(pts.map(p => [p[0], p[1] - .6, p[2]]), .1, c, { seg: 120, seg2: 4 })); for (let x = -38; x <= 38; x += 2.6) coast.push(box(.16, hill(x) + 2, .16, c, { x, z: z0 })); }
    { const pts = []; for (let z = -60; z <= 6; z += 2) pts.push([-31, hill(z * 1.3) + 1.5, z]); coast.push(tube(pts, .14, '#66507e', { seg: 80, seg2: 5 })); for (let z = -60; z <= 6; z += 3) coast.push(box(.16, hill(z * 1.3) + 1.5, .16, '#66507e', { x: -31, z })); }
    coast.push(torus(3.4, .18, '#7a4a78', { x: -22, y: 8, z: -70, seg: 40 }));
    for (const [x, z, h, c] of [[30, -44, 9, RED], [-27, -66, 11, MINT], [31, -2, 7, GOLD]]) coast.push(cyl(.5, .9, h, dark(c, .35), { x, z }), cone(1.6, 2, c, { x, z, y: h }), ball(.25, GOLD, { x, z, y: h + 2 }));
    { const m = mesh(coast); m.castShadow = false; put(m); }
    const trees = []; for (let i = 0; i < 28; i++) { const side = i % 2 ? 1 : -1; trees.push({ x: side * (25 + q() * 9), z: -72 + q() * 96, ry: q() * 6, s: .8 + q() * .8 }); } for (let i = 0; i < 11; i++) trees.push({ x: -34 + i * 6.6 + q() * 2, z: 22 + q() * 4, ry: q() * 6, s: .8 + q() * .6 });
    put(scatter(K.tree({ h: 5, r: .3, c: '#3d3560', leaf: '#2c6a70', seed: 6, n: 3 }), trees));

    // ---------- the gate ----------
    const fence = []; for (const s of [-1, 1]) { for (let x = 2.85; x < 17; x += .32) fence.push(cyl(.035, .035, 1.9 + Math.sin(x * 2.3) * .06, q() < .4 ? RUST : RUST2, { x: s * x, z: 1.5, seg: 6 }), ball(.06, GOLD, { x: s * x, y: 1.92 + Math.sin(x * 2.3) * .06, z: 1.5, seg: 7, segy: 5 })); for (const y of [.3, 1.55]) fence.push(box(14.3, .07, .07, RUST2, { x: s * 9.9, z: 1.5, y })); }
    for (const s of [-1, 1]) { fence.push(box(.5, 3.7, .5, CREAM, { x: s * 2.45, z: 1.5 }), box(.64, .2, .64, MINT, { x: s * 2.45, z: 1.5 }), box(.64, .16, .64, MINT, { x: s * 2.45, z: 1.5, y: 3.7 }), ball(.3, RED, { x: s * 2.45, y: 4.15, z: 1.5 })); for (let i = 0; i < 5; i++) fence.push(box(.52, .32, .52, RED, { x: s * 2.45, z: 1.5, y: .4 + i * .66 })); }
    put(mesh(fence)); w.solid(-18, 1.3, -2.15, 1.7); w.solid(2.15, 1.3, 18, 1.7); w.gate('gate', -2.3, 1.3, 2.3, 1.7);
    const arch = []; const ay = x => 3.75 + .45 * (1 - (x / 2.6) ** 2);
    arch.push(tube([-2.55, -1.6, -.8, 0, .8, 1.6, 2.55].map(x => [x, ay(x) - .42, 1.5]), .07, RUST, { seg: 30 }), tube([-2.55, -1.6, -.8, 0, .8, 1.6, 2.55].map(x => [x, ay(x) + .62, 1.5]), .07, RUST, { seg: 30 })); put(mesh(arch));
    put(K.sign('FUN PARK', { w: 3.9, h: .92, bg: '#f6e8c4', fg: '#b8283c', edge: MINT, size: .66, glow: .35 }), 0, ay(0) + .08, 1.52);
    const gb = []; for (let i = 0; i <= 18; i++) { const x = -2.25 + i * .25; gb.push([x, ay(x) + .66, 1.62], [x, ay(x) - .46, 1.62]); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) gb.push([s * 2.45, .7 + i * .55, 1.8]);
    r.gateBulbs = put(bulbs(gb, .085));
    const leaf = sgn => { const g = [], L = 2.14; for (let i = 0; i < 8; i++) { const x = sgn * (.14 + i * .27), h = 2.1 + .5 * (i / 7); g.push(cyl(.035, .035, h, i % 3 ? RUST : '#c06c42', { x, seg: 7 }), ball(.07, GOLD, { x, y: h + .03, seg: 8, segy: 6 })); } for (const y of [.22, 1.2, 1.9]) g.push(box(L, .09, .09, RUST2, { x: sgn * L / 2, y })); g.push(torus(.3, .04, GOLD, { x: sgn * 1.55, y: 1.55 }), box(.09, 2.7, .09, RUST2, { x: sgn * .04 })); const p = group(mesh(g)); p.position.set(-sgn * L, 0, 0); return p; };
    const lock = group(mesh(box(.34, .3, .14, GOLD, { y: -.15 }), torus(.11, .035, '#c9d3e8', { y: .15, arc: Math.PI }), ball(.04, INK, { z: .075, y: .02 }), box(.03, .09, .02, INK, { z: .075, y: -.08 })), mesh(tube([[-.5, .25, 0], [-.2, .05, .05], [0, .28, .05], [.2, .05, .05], [.5, .25, 0]], .035, '#9aa4c4')));
    r.lock = lock; r.leafL = leaf(1); r.leafR = leaf(-1); r.gate = group(r.leafL, r.leafR, lock); at(lock, 0, 1.15, .12); put(r.gate, 0, 0, 1.5);
    // SHUT sign on its own post
    r.shutBoard = group(mesh([-.5, .5].map(x => rod([x, 0, 0], [x, -.22, 0], .018, '#c9d3e8'))), at(K.sign('SHUT', { w: 1.35, h: .66, bg: '#f6e8c4', fg: '#b8283c', edge: RUST }), 0, -.55, 0));
    r.sign = group(mesh(box(.12, 2.15, .12, RUST2, { x: -.85 }), box(1.7, .11, .11, RUST2, { x: -.02, y: 2.02 }), ball(.09, GOLD, { x: -.85, y: 2.18 })), at(r.shutBoard, .03, 2.0, 0)); put(r.sign, 3.3, 0, 3.0, -.3); w.post(2.45, 2.75, .2);
    let swing = 0; r.swing = v => swing = v; w.tick((dt, t) => { r.shutBoard.rotation.z = Math.sin(t * 1.7) * .09 + Math.sin(t * 6) * swing; swing *= Math.exp(-dt * .9); });
    // bin with a crow
    r.binLid = group(mesh(cyl(.34, .36, .09, '#3f8f83'), ball(.34, MINT, { y: .08, cut: Math.PI / 2, sy: .35 }), torus(.09, .025, GOLD, { y: .22, arc: Math.PI })));
    r.crow = crow(); r.crow.scale.setScalar(1.15); at(r.crow, 0, .5, .02); r.crow.visible = false;
    r.bin = group(mesh(cyl(.33, .27, .86, MINT, { seg: 16 }), [.12, .42, .74].map(y => cyl(.34 - (.86 - y) * .07, .34 - (.86 - y) * .07, .06, '#3f8f83', { y })), Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return box(.025, .7, .02, '#3f8f83', { x: Math.sin(a) * .3, z: Math.cos(a) * .3, y: .08, ry: a }); }), ball(.09, RUST, { x: .15, y: .3, z: .26, sz: .3 })), at(r.binLid, 0, .86, 0), r.crow);
    put(r.bin, 3.7, 0, 5.3, -.6); w.post(3.7, 5.3, .38);
    // ticket boxes
    const tbox = c => { const g = group(mesh(cyl(.2, .24, .06, dark(c, .35)), cyl(.07, .07, .62, dark(c, .25)), box(.66, .72, .46, c, { y: .6 }), box(.74, .12, .54, light(c, .18), { y: 1.32 }), cyl(.27, .27, .72, light(c, .18), { mid: true, rz: Math.PI / 2, y: 1.42, sy: 1, sz: .9, sx: .55 }), box(.4, .08, .05, INK, { y: 1.13, z: .22 }), box(.46, .14, .03, GOLD, { y: 1.1, z: .217 })), at(K.picture(.42, .26, (x, W, H) => { x.fillStyle = '#fff3d6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#1a1533'; x.lineWidth = 7; x.strokeRect(6, 6, W - 12, H - 12); x.fillStyle = '#1a1533'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? H * .13 : H * .28; x.lineTo(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); } x.fill(); }), 0, .86, .236)); return g; };
    r.redBox = put(tbox('#e03a46'), -2.55, 0, 3.5, .18); r.blueBox = put(tbox('#2f6fe0'), -3.85, 0, 3.7, .36); w.post(-2.55, 3.5, .36); w.post(-3.85, 3.7, .36);
    r.ticket = group(mesh(box(.34, .19, .015, '#e03a46', { mid: true }), box(.29, .14, .02, '#fff3d6', { mid: true })), at(K.picture(.27, .12, (x, W, H) => { x.fillStyle = '#fff3d6'; x.fillRect(0, 0, W, H); x.fillStyle = '#c22b3b'; x.font = `700 ${H * .62}px ${K.FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TICKET', W / 2, H / 2); }, { px: 512, glow: .5 }), 0, 0, .012)); put(r.ticket); r.ticket.visible = false;
    // ticket booth behind the boxes
    put(mesh(box(1.5, 1.05, 1.2, MINT), box(1.62, .12, 1.32, CREAM, { y: 1.05 }), [-1, 1].flatMap(a => [-1, 1].map(b => box(.1, 1.1, .1, CREAM, { x: a * .68, z: b * .54, y: 1.15 }))), box(1.4, 1.05, .08, '#2a2352', { y: 1.15, z: -.5 }), stripes(.05, 1.15, .7, 12, RED, CREAM, { y: 2.25, seg: 1 }), scallops(1.1, 2.27, 16, RED, CREAM, { h: .22 }), ball(.1, GOLD, { y: 3.02 }), [-.5, 0, .5].map(x => box(.2, .85, .02, CREAM, { x, y: .1, z: .61 }))), -5.6, 0, 3.6, .5); w.post(-5.6, 3.6, .95);
    put(mesh([K.barrel({ c: '#7d5a8a' }).geometry]), -6.6, 0, 6.2); put(K.crate({ s: .6 }), 5.8, 0, 3.0, .4); put(K.crate({ s: .45 }), 5.9, .6, 3.0, -.2); w.post(5.8, 3.0, .45); w.post(-6.6, 6.2, .4);

    // ---------- merry-go-round ----------
    const MX = -5.6, MZ = -8.5;
    const ring = group(); put(ring, MX, 0, MZ);
    const base = [cyl(3.15, 3.25, .2, '#7a5a9a', { seg: 36 }), cyl(3.05, 3.05, .03, '#c98a5a', { y: .19, seg: 36 }), torus(3.14, .06, GOLD, { y: .19, rx: Math.PI / 2, seg: 48, seg2: 6 })];
    for (let i = 0; i < 18; i++) base.push(box(.06, .02, 3, '#a96c48', { x: Math.sin(i * TAU / 18) * 1.5, z: Math.cos(i * TAU / 18) * 1.5, y: .215, ry: i * TAU / 18 }));
    base.push(cyl(.75, .75, 3.1, MINT, { y: .2, seg: 12, flat: true }), cyl(.86, .86, .18, GOLD, { y: .2 }), cyl(.86, .86, .2, GOLD, { y: 2.85 }));
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .5; base.push(box(.46, 1.5, .05, CREAM, { x: Math.sin(a) * .74, z: Math.cos(a) * .74, y: 1, ry: a }), ball(.19, i % 2 ? PINK : BLUE, { x: Math.sin(a) * .76, z: Math.cos(a) * .76, y: 1.75, sz: .3, ry: a })); }
    const HA = Array.from({ length: 6 }, (_, i) => Math.PI / 3 + i * TAU / 6);
    for (const a of HA) { const x = Math.sin(a) * 2.35 + Math.cos(a) * .1, z = Math.cos(a) * 2.35 - Math.sin(a) * .1; base.push(cyl(.035, .035, 3.0, GOLD, { x, z, y: .2, seg: 9 }), [.45, 2.3, 2.6].map(y => ball(.06, light(GOLD, .3), { x, y, z, seg: 8, segy: 6 }))); }
    ring.add(mesh(base));
    const roof = [stripes(.12, 3.45, 1.35, 18, RED, CREAM, { y: 3.2 }), stripes(3.25, 3.25, .36, 36, MINT, CREAM, { y: 2.86, seg: 1 }), stripes(3.25, 3.25, .36, 36, MINT, CREAM, { y: 2.86, seg: 1 }).map(inward), stripes(.12, 3.3, 1.2, 18, '#a8424e', '#c8b79a', { y: 3.14 }).map(inward), scallops(3.42, 3.22, 30, RED, CREAM, { h: .3 }), cyl(.05, .05, .7, GOLD, { y: 4.5 }), ball(.2, GOLD, { y: 4.6 }), shape([[0, 0], [.7, .18], [0, .38]], .03, PINK, { y: 4.85, x: .03 })];
    const rm = mesh(roof); rm.castShadow = false; ring.add(rm);
    const rb = [[], []]; for (let i = 0; i < 36; i++) { const a = i * TAU / 36; rb[i % 2].push([Math.sin(a) * 3.32, 3.04, Math.cos(a) * 3.32]); } for (let i = 0; i < 18; i++) { const a = i * TAU / 18 + .17; for (const k of [.3, .65]) rb[(i + (k > .5 ? 1 : 0)) % 2].push([Math.sin(a) * (3.45 - 3.3 * k) * 1.02, 3.22 + 1.35 * k, Math.cos(a) * (3.45 - 3.3 * k) * 1.02]); }
    r.mgBulbs = rb.map(l => { const b = bulbs(l, .075); ring.add(b); return b; });
    const HC = [{}, { c: '#c9854f', mane: '#6b3f2e', saddle: '#3f74d0' }, { c: '#fff1d0', mane: '#ff8fae', saddle: '#3fa888' }, { c: '#5a4a8a', mane: '#e9e2ff', saddle: '#e0a030' }, { c: '#e8b055', mane: '#fff3d6', saddle: '#d8434f' }, { c: '#bcc4dc', mane: '#5a5a8a', saddle: '#8a55b0' }];
    // the first horse is the white one with the pink saddle
    r.horses = HA.map((a, i) => { const h = horse(HC[(i + 0) % 6]); h.position.set(Math.sin(a) * 2.35, .2, Math.cos(a) * 2.35); h.rotation.y = a; ring.add(h); return h; });
    w.post(MX, MZ, 3.2);
    r.spin = { a: 0, v: 0 }; w.tick((dt, t) => { const S = r.spin; S.a += S.v * dt; ring.rotation.y = S.a; const k = Math.min(1, Math.abs(S.v) * 1.2); r.horses.forEach((h, i) => h.position.y = .2 + (.5 + .5 * Math.sin(S.a * 4 + i * Math.PI)) * .34 * k); if (k > .05) { const f = (t * 3 | 0) % 2; r.mgBulbs.forEach((b, i) => b.set(r.lit ? 1 : i === f)); } });
    r.mgLamp = w.lamp(-4, 2.6, -7, { color: '#ff9ab4', power: 1.6, dist: 7 }); r.mgLamp.userData.on = 0;
    // control post with two big buttons
    const button = (c, txt) => { const g = group(mesh(cyl(.2, .2, .07, dark(c, .3), { mid: true, rx: Math.PI / 2 }), ball(.175, c, { sz: .3, z: .04 }))); g.add(at(K.sign(txt, { w: .33, h: .17, bg: '#fff8e8', edge: dark(c, .3), depth: .015, nails: false, glow: .6 }), 0, 0, .1)); g.scale.setScalar(1.2); return g; };
    put(mesh(cyl(.25, .3, .1, INK, { x: 0 }), box(.16, .95, .16, RUST), box(1.06, .66, .2, CREAM, { y: .9, z: -.04 }), box(1.14, .08, .26, GOLD, { y: 1.55, z: -.04 }), [-1, 1].map(a => ball(.06, GOLD, { x: a * .5, y: 1.66, z: -.04 }))), -1.45, 0, -10.4, .1);
    r.stop = button('#e02f3f', 'STOP'); r.go = button('#2fae5a', 'GO'); put(r.stop, -1.69, 1.23, -10.3, .1); put(r.go, -1.19, 1.23, -10.35, .1); w.post(-1.45, -10.4, .55);

    // ---------- balloon cart ----------
    const cart = (c, extra) => [box(1.1, .55, .62, c, { y: .42 }), box(1.2, .08, .72, CREAM, { y: .97 }), [-1, 1].flatMap(a => [torus(.26, .05, INK, { x: a * .38, y: .31, z: .34 }), cyl(.07, .07, .08, GOLD, { mid: true, rx: Math.PI / 2, x: a * .38, y: .31, z: .34 }), [0, 1, 2].map(i => box(.03, .48, .03, GOLD, { mid: true, x: a * .38, y: .31, z: .34, rz: i * Math.PI / 3 }))]), rod([-.55, .8, 0], [-.95, 1.0, 0], .035, GOLD), ...extra];
    const balloonShape = (c, x, y, z) => [ball(.21, c, { x, y, z, sy: 1.2, seg: 16 }), cone(.05, .07, dark(c, .15), { x, y: y - .3, z, seg: 8 }), ball(.045, light(c, .6), { x: x - .08, y: y + .1, z: z + .17, sz: .3, sy: 1.5 })];
    const bc = cart('#3fa888', [cyl(.035, .035, .8, GOLD, { x: .4, y: 1.0 })]);
    for (const [c, x, y, z] of [[YEL, .28, 2.35, 0], [BLUE, .62, 2.15, -.05], ['#a86ce0', .38, 1.95, -.18], ['#ff9a3c', .66, 2.5, -.1]]) bc.push(balloonShape(c, x, y, z), tube([[.4, 1.78, 0], [(.4 + x) / 2 + .04, (1.78 + y) / 2, z / 2], [x, y - .3, z]], .006, CREAM));
    r.cart = put(mesh(bc), 4.7, 0, -4.7, -1.1); w.post(4.7, -4.7, .75);
    r.balloon = group(mesh(balloonShape('#ee2f45', 0, 0, 0), tube([[0, -.3, 0], [.05, -.5, 0], [-.03, -.72, 0], [.02, -.95, 0]], .008, CREAM))); r.balloon.scale.setScalar(1.3); put(r.balloon, 3.7, 2.0, -3.9); const tie = put(mesh(tube([[3.72, .95, -3.91], [3.95, 1.0, -4.1], [4.3, 1.05, -4.4]], .008, CREAM))); r.tie = tie;
    let floatUp = 0; r.float = v => floatUp = v; w.tick((dt, t) => { if (!floatUp) { r.balloon.position.y = 2.0 + Math.sin(t * 2.1) * .06; r.balloon.rotation.z = Math.sin(t * 1.4) * .1; } });
    // ---------- popcorn cart ----------
    const pc = cart(RED, [[-1, 1].flatMap(a => [-1, 1].map(b => box(.06, .7, .06, GOLD, { x: a * .5, z: b * .28, y: 1.05 }))), box(1.16, .12, .72, RED, { y: 1.74 }), scallops(.42, 1.76, 12, RED, CREAM, { h: .14 })]);
    for (let i = 0; i < 60; i++) pc.push(ball(.055 + q() * .02, i % 3 ? '#ffe9a8' : '#fff8e0', { x: (q() - .5) * .9, z: (q() - .5) * .5, y: 1.07 + q() * q() * .24, wob: .03, seg: 6, segy: 5 }));
    // a big striped tub of popcorn on the roof
    pc.push(Array.from({ length: 12 }, (_, i) => cyl(.34, .24, .48, i % 2 ? '#ffffff' : RED, { y: 1.86, open: true, arc: TAU / 12, ry: i * TAU / 12, seg: 2 })), cyl(.23, .23, .02, RED, { y: 1.87 }));
    for (let i = 0; i < 34; i++) { const a = q() * TAU, d = Math.sqrt(q()) * .28; pc.push(ball(.085, i % 3 ? '#ffe28a' : '#fff6d4', { x: Math.cos(a) * d, z: Math.sin(a) * d, y: 2.35 + (1 - d / .3) * .2 * q() + .02, wob: .045, seg: 7, segy: 5 })); }
    r.popcorn = mesh(pc); put(r.popcorn, 3.8, 0, -10.6, -.55); w.post(3.8, -10.6, .75);
    r.pops = put(scatter(mesh(ball(.06, '#fff2bc', { wob: .035, seg: 6, segy: 5 })), Array.from({ length: 14 }, () => ({ y: 2.4 })))); r.pops.frustumCulled = false; r.pops.visible = false; const dot = new THREE.Object3D();
    r.popping = 0; w.tick((dt, t) => { r.pops.visible = r.popping > 0; if (!r.popping) return; for (let i = 0; i < 14; i++) { const k = (t * 1.3 + i * .137) % 1; dot.position.set(3.8 + Math.sin(i * 2.4) * k * .8, 2.4 + Math.sin(k * Math.PI) * (.5 + (i % 3) * .18) - k * .2, -10.6 + Math.cos(i * 1.7) * k * .6); dot.updateMatrix(); r.pops.setMatrixAt(i, dot.matrix); } r.pops.instanceMatrix.needsUpdate = true; });
    // oil drops
    const dropsAt = (pts, to) => { const g = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], d = Math.hypot(bx - ax, bz - az); for (let k = 0; k < d; k += .52) { const x = ax + (bx - ax) * k / d + (q() - .5) * .16, z = az + (bz - az) * k / d + (q() - .5) * .16, rr = .08 + q() * .07; g.push(cyl(rr, rr, .012, '#08050f', { x, z, y: .012, seg: 14 }), ball(rr * .28, '#8d82d0', { x: x - rr * .35, z: z - rr * .25, y: .022, sy: .2 }), ball(rr * .3, '#08050f', { x: x + rr * 1.3, z: z + (q() - .5) * .2, y: .012, sy: .2 })); } } const m = mesh(g); m.castShadow = false; m.visible = false; return put(m, 0, 0, 0, 0, to); };
    r.drops = dropsAt([[-.9, -9.3], [1, -8.2], [2.4, -7.3], [6, -7], [9, -6.6], [11, -6.2]]);

    // ---------- games ----------
    const ry2 = (x, z) => Math.atan2(11.5 - x, -6 - z);
    // ducks
    const duckSt = group(stall('#3f74d0', 2.4)); const trough = [box(2.1, .16, .62, '#c9d3e8', { y: .86, z: .14 }), box(1.98, .02, .5, '#5ad0e8', { y: 1.02, z: .14 })]; for (let i = 0; i < 12; i++) trough.push(torus(.07, .008, '#c8f4ff', { x: -.9 + i * .165, z: .14 + Math.sin(i * 2.7) * .17, y: 1.042, rx: Math.PI / 2 })); duckSt.add(mesh(trough));
    r.duck = duck(); r.duck.scale.setScalar(1.15); at(r.duck, 0, 1.02, .22); duckSt.add(r.duck);
    const others = [[-.72, .1, .5], [-.38, -.02, -.6], [.45, .02, .7], [.76, .2, -.4]].map(([x, z, a]) => { const d = duck(); d.scale.setScalar(.85); at(d, x, 1.02, z, a); duckSt.add(d); return d; });
    put(duckSt, 15.3, 0, -9.1, ry2(15.3, -9.1)); w.post(15.3, -9.1, 1.05);
    w.tick((dt, t) => [r.duck, ...others].forEach((d, i) => { d.position.y = 1.02 + Math.sin(t * 2.4 + i * 1.7) * .018; d.rotation.z = Math.sin(t * 1.8 + i) * .07; }));
    // teddy
    const tedSt = group(stall(RED, 2.6)); const shelf = [box(2.3, .08, .6, '#8a5638', { y: .9, z: -.32 })]; for (const [x, c] of [[-.85, MINT], [.85, '#a86ce0'], [-.55, YEL], [.58, BLUE]]) shelf.push(ball(.14, c, { x, y: 1.12, z: -.45 }), ball(.1, c, { x, y: 1.34, z: -.43 }), ball(.04, c, { x: x - .08, y: 1.43, z: -.43 }), ball(.04, c, { x: x + .08, y: 1.43, z: -.43 }), ball(.018, INK, { x: x - .035, y: 1.36, z: -.335 }), ball(.018, INK, { x: x + .035, y: 1.36, z: -.335 }));
    tedSt.add(mesh(shelf)); r.teddy = teddy(); r.teddy.scale.setScalar(1.12); at(r.teddy, 0, .95, -.14); tedSt.add(r.teddy); put(tedSt, 17.9, 0, -5.9, -Math.PI / 2); w.post(17.9, -5.9, 1.2);
    w.tick((dt, t) => { if (!r.teddy.busy) { r.teddy.head.rotation.z = Math.sin(t * .8) * .07; } });
    // hoops
    const hoopSt = group(stall('#3fa888', 2.3)); const pegs = [box(1.9, 1.1, .06, '#f6e8c4', { y: 1.0, z: -.68 })];
    for (const [x, y, c] of [[-.6, 1.72, RED], [0, 1.72, BLUE], [.6, 1.72, YEL], [-.3, 1.3, '#a86ce0'], [.3, 1.3, '#ff9a3c']]) pegs.push(cyl(.025, .025, .22, '#8a5638', { mid: true, rx: Math.PI / 2, x, y: y + .17, z: -.56 }), ball(.035, GOLD, { x, y: y + .17, z: -.46 }), torus(.18, .03, c, { x, y: y + .02, z: -.6 }));
    for (const x of [-.7, -.15, .4]) pegs.push(cyl(.07, .1, .28, GOLD, { x, y: .88, z: .1 }), ball(.07, GOLD, { x, y: 1.18, z: .1 }));
    hoopSt.add(mesh(pegs)); put(hoopSt, 15.3, 0, -2.9, ry2(15.3, -2.9)); w.post(15.3, -2.9, 1.05);
    r.hoop = group(mesh(torus(.4, .055, '#ff4f9a', { seg: 34 }), Array.from({ length: 8 }, (_, i) => torus(.4, .06, '#ffe36a', { seg: 4, arc: .16, rz: i * TAU / 8 }))));
    { const a = ry2(15.3, -2.9); put(r.hoop, 15.3 + Math.sin(a) * .72 + Math.cos(a) * .82, .45, -2.9 + Math.cos(a) * .72 - Math.sin(a) * .82, a); } r.hoop.rotation.x = -.18; r.hoopHome = r.hoop.position.clone();
    // jack-in-the-box
    const jb = []; jb.push(box(.86, .72, .86, '#7d4fc0'), [-1, 1].flatMap(a => [-1, 1].map(b => box(.09, .76, .09, GOLD, { x: a * .43, z: b * .43, y: -.01 }))), box(.9, .08, .9, GOLD), K.star(.2, .03, YEL, { y: .37, z: .44 }), K.star(.2, .03, PINK, { y: .37, x: .44, ry: Math.PI / 2 }), [[-.26, .55], [.27, .2], [-.28, .16], [.28, .58]].map(([x, y]) => ball(.05, MINT, { x, y, z: .43, sz: .3 })));
    r.jbox = new THREE.Group(); r.jbox.add(mesh(jb));
    r.lid = group(mesh(box(.94, .1, .94, '#9d6fe0', { z: .47 }), box(.96, .05, .96, GOLD, { z: .47, y: .025 }), ball(.09, RED, { z: .47, y: .13 }))); at(r.lid, 0, .72, -.47); r.jbox.add(r.lid);
    r.handle = group(mesh(cyl(.035, .035, .2, '#c9d3e8', { mid: true, rz: Math.PI / 2, x: .08 }), box(.05, .3, .05, '#c9d3e8', { x: .18 }), cyl(.04, .04, .14, RED, { mid: true, rz: Math.PI / 2, x: .24, y: .3 }), ball(.07, RED, { x: .33, y: .3 }))); at(r.handle, .46, .36, 0); r.jbox.add(r.handle);
    const clown = []; clown.push(tube(Array.from({ length: 41 }, (_, i) => { const a = i / 8 * TAU; return [Math.cos(a) * .12, -.85 + i / 40 * .85, Math.sin(a) * .12]; }), .03, '#c9d3e8', { seg: 100, seg2: 5 }), cone(.3, .24, '#3fa888', { y: .02, rx: Math.PI }), Array.from({ length: 10 }, (_, i) => ball(.09, i % 2 ? YEL : RED, { x: Math.sin(i * TAU / 10) * .24, z: Math.cos(i * TAU / 10) * .2, y: .02, sy: .6 })), ball(.28, '#fbeee0', { y: .32 }), [-1, 1].map(a => [ball(.14, '#ff8b3d', { x: a * .3, y: .4, wob: .06 }), ball(.075, '#ffffff', { x: a * .1, y: .4, z: .24, sy: 1.25 }), ball(.04, INK, { x: a * .1, y: .39, z: .31 }), ball(.012, '#ffffff', { x: a * .1 + .015, y: .41, z: .345 }), ball(.055, '#ff8fa0', { x: a * .17, y: .25, z: .21, sz: .4 })]), ball(.075, RED, { y: .3, z: .29 }), ball(.1, '#8a1c34', { y: .17, z: .22, sx: 1.4, sy: .75, sz: .55 }), ball(.06, '#ff8fa0', { y: .14, z: .265, sx: 1.2, sy: .4 }), cone(.16, .34, BLUE, { y: .55, rz: -.18, x: .03 }), ball(.06, YEL, { x: .09, y: .9 }));
    r.clown = group(mesh(clown)); at(r.clown, 0, .72, 0); r.clown.visible = false; r.clown.scale.setScalar(.2); r.jbox.add(r.clown);
    const boo = K.picture(.62, .42, (x, W, H) => { x.fillStyle = '#fff3d6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#d8434f'; x.lineWidth = 14; x.strokeRect(7, 7, W - 14, H - 14); x.fillStyle = '#1a1533'; x.font = `700 ${H * .66}px ${K.FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BOO', W / 2, H / 2 + 4); }, { glow: .7 });
    r.flag = group(mesh(cyl(.014, .014, .68, GOLD, { mid: true, rz: Math.PI / 2, y: .02 })), at(boo, 0, -.21, .01)); at(r.flag, -.05, .78, .5); r.flag.visible = false; r.flag.scale.set(1, .05, 1); r.jbox.add(r.flag);
    put(r.jbox, 20.2, .22, -2.6, Math.atan2(18.4 - 20.2, -3.6 + 2.6) - .42); w.post(20.2, -2.6, .7);
    put(mesh(cyl(.72, .8, .15, RED, { seg: 20 }), cyl(.76, .76, .07, GOLD, { y: .15, seg: 20 }), Array.from({ length: 10 }, (_, i) => K.star(.09, .03, CREAM, { x: Math.sin(i * TAU / 10) * .77, z: Math.cos(i * TAU / 10) * .77, y: .09, ry: i * TAU / 10 }))), 20.2, 0, -2.6);
    let wob = 0; r.wobClown = v => wob = v; w.tick((dt, t) => { r.clown.rotation.z = Math.sin(t * 8) * wob; r.clown.rotation.x = Math.sin(t * 6.3) * wob * .5; wob = Math.max(.03, wob * Math.exp(-dt * .5)); });
    put(mesh(box(.12, 2.9, .12, RUST2, { x: 0 }), ball(.1, GOLD, { y: 2.95 })), 9.6, 0, -10.2); put(K.sign('GAMES', { w: 1.3, h: .5, bg: '#f6e8c4', fg: '#b8283c', edge: MINT }), 9.6, 2.55, -10.1, -.6); w.post(9.6, -10.2, .2);
    put(mesh([K.barrel({ c: '#9a6238' }).geometry]), 21.3, 0, -9); put(K.crate({ s: .7, c: '#8a5a70' }), 21.2, 0, -.9, .3); w.post(21.3, -9, .4);

    // behind the games: a swing ride and painted wagons
    { const g = [cyl(.5, .8, 5.4, MINT, { seg: 10 }), stripes(.2, 3.4, 1.3, 14, '#3f74d0', CREAM, { y: 5.4, seg: 1 }), scallops(3.4, 5.45, 20, RED, CREAM, { h: .4 }), ball(.3, GOLD, { y: 6.85 }), cyl(2, 2.2, .3, '#7a5a9a', { seg: 20 })];
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9, x = Math.sin(a), z = Math.cos(a); g.push(rod([x * 2.9, 5.4, z * 2.9], [x * 3.7, 2.1, z * 3.7], .025, '#c9d3e8', .025, 4), box(.5, .09, .4, [RED, YEL, PINK][i % 3], { x: x * 3.7, z: z * 3.7, y: 2.0, ry: a }), box(.5, .45, .08, [RED, YEL, PINK][i % 3], { x: x * 3.55, z: z * 3.55, y: 2.05, ry: a })); }
      const sw = mesh(g); sw.castShadow = false; put(sw, 30, 0, 2.6);
      for (const [x, z, c, a] of [[24.6, -2.6, '#c25a5a', -Math.PI / 2], [23.2, 2.4, '#3f8f83', -2.3], [24.4, -8.6, '#8a60b0', -1.4]]) { const wg = mesh(box(3, 1.7, 1.3, c, { y: .55 }), lathe([[0, 0], [.75, 0]], c), cyl(.78, .78, 3.2, CREAM, { mid: true, rz: Math.PI / 2, y: 2.25, sy: 1, sz: 1, sx: .6, seg: 12 }), box(3.1, .12, 1.4, GOLD, { y: 2.18 }), [-.9, .9].flatMap(wx => [torus(.34, .07, INK, { x: wx, y: .36, z: .72 }), cyl(.08, .08, .1, GOLD, { mid: true, rx: Math.PI / 2, x: wx, y: .36, z: .72 })]), [-.75, .75].map(wx => box(.7, .7, .06, '#ffd98a', { x: wx, y: 1.15, z: .66 })), K.star(.3, .04, YEL, { y: 1.45, z: .68 })); wg.castShadow = false; put(wg, x, 0, z, a); } }

    // ---------- the big wheel ----------
    const WX = 0, WZ = -26, WR = 6.5, WY = 8.9, HANG = 2.25, NC = 8;
    const rim = [torus(WR, .1, '#c9556a', { seg: 72, seg2: 6 }), torus(WR - .5, .06, CREAM, { seg: 64, seg2: 5 }), torus(1.6, .06, CREAM, { seg: 32, seg2: 5 }), cyl(.55, .55, .3, GOLD, { mid: true, rx: Math.PI / 2 }), ball(.3, RED, { z: .15 })];
    const wheelB = [[], []];
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, cx = Math.sin(a), cy = -Math.cos(a); rim.push(rod([0, 0, 0], [cx * WR, cy * WR, 0], .045, i % 2 ? MINT : CREAM, .045, 6)); rim.push(rod([cx * (WR - .5), cy * (WR - .5), 0], [Math.sin(a + TAU / 16) * WR, -Math.cos(a + TAU / 16) * WR, 0], .03, CREAM, .03, 5)); for (const k of [.45, .72]) wheelB[i % 2].push([cx * WR * k, cy * WR * k, .09]); }
    for (let i = 0; i < 56; i++) { const a = (i + .5) * TAU / 56; wheelB[i % 2].push([Math.sin(a) * WR, -Math.cos(a) * WR, .14]); }
    r.wheel = group(mesh(rim)); r.wheelBulbs = wheelB.map(l => { const b = bulbs(l, .1); r.wheel.add(b); return b; }); put(r.wheel, WX, WY, WZ + 1.05);
    const legs = []; for (const s of [-1, 1]) { legs.push(rod([s * 4.3, 0, .45], [s * .1, WY, .3], .2, '#4a7a9a', .14), rod([s * 3.4, 0, -.1], [s * .1, WY, .2], .12, '#3d6684', .1), box(.9, .25, 1, INK, { x: s * 4.2, z: .3 }), rod([s * 2.15, WY / 2, .38], [0, WY * .72, .3], .06, '#4a7a9a')); }
    put(mesh(legs), WX, 0, WZ + 1.2); w.post(-4.2, WZ + 1.5, .5); w.post(4.2, WZ + 1.5, .5);
    const car = (c, floor = true) => {
      const g = [cyl(.86, .72, .14, dark(c, .25), { y: -.16, seg: 18 }), cyl(.8, .8, .02, '#c8a070', { y: -.02, seg: 18 }), torus(.86, .06, c, { y: .46, rx: Math.PI / 2, seg: 30 }), torus(.86, .035, GOLD, { y: .28, rx: Math.PI / 2, seg: 30 })];
      for (let i = 0; i < 22; i++) { const a = i * TAU / 22; if (Math.cos(a) > .9) continue; g.push(box(.2, .5, .045, i % 2 ? c : light(c, .18), { x: Math.sin(a) * .84, z: Math.cos(a) * .84, y: -.04, ry: a })); }
      for (const s of [-1, 1]) g.push(rod([s * .84, .5, .15], [s * .78, 1.9, .15], .035, GOLD), rod([s * .78, 1.9, .15], [0, HANG, .15], .035, GOLD));
      g.push(cone(1.04, .34, c, { y: 1.9, seg: 16 }), scallops(1.0, 1.93, 16, c, CREAM, { h: .15 }), ball(.09, GOLD, { y: 2.27 }), rod([0, HANG, .15], [0, HANG, 1.05], .06, '#c9d3e8'), ball(.1, GOLD, { y: HANG, z: .15 }));
      return mesh(g);
    };
    const CC = ['#2fb457', YEL, '#3f74d0', '#ff8fae', '#ff9a3c', '#a86ce0', '#5ad0e8', CREAM];
    r.cars = CC.map(c => { const m = car(c); put(m); return m; }); r.green = r.cars[0];
    r.theta = 0; r.wheelSpin = 0; r.sway = 0;
    const carPos = i => { const a = r.theta + i * TAU / NC; return [WX + Math.sin(a) * WR, WY - Math.cos(a) * WR - HANG, WZ]; };
    r.placeWheel = () => { r.wheel.rotation.z = r.theta; r.cars.forEach((c, i) => { c.position.set(...carPos(i)); }); };
    r.placeWheel();
    w.tick((dt, t) => { r.theta += r.wheelSpin * dt; r.wheel.rotation.z = r.theta; r.cars.forEach((c, i) => { const [x, y, z] = carPos(i); c.position.set(x, y, z); c.rotation.z = r.riding && i === 0 ? Math.sin(t * 3) * r.sway : Math.sin(t * 1.5 + i) * (i ? .05 : 0); });
      if (r.riding) { const [x, y] = carPos(0); r.lift = y; const p = s.p; p.pos.set(x + (p.pos.x - p.rideX || 0), y, p.pos.z); p.rideX = x; if (r.jet) r.jet.position.set(x - .42, y, WZ - .48); r.sway *= Math.exp(-dt * .45); }
      if (r.wheelSpin) { const f = (t * 2 | 0) % 2; r.wheelBulbs.forEach((b, i) => b.set(r.lit || i === f)); } });
    r.lift = 0; r.riding = false; w.height = (x, z) => r.riding ? r.lift : 0;
    r.wheelLamp = w.lamp(0, 7, -21.5, { color: '#ffb0c8', power: 1.5, dist: 15 });
    // the broken red seat on the ground
    const red = car('#e02f3f'); const rg = group(red, mesh(rod([.2, 1.9, .15], [.9, 2.3, .5], .04, RUST), tube([[-.5, .55, .8], [-.3, .3, .9], [-.45, .1, .85], [-.25, -.05, .9]], .018, INK), tube([[.35, .5, .78], [.2, .3, .9], [.4, .12, .86]], .02, INK)));
    r.red = group(rg); rg.rotation.set(0, 0, .26); rg.position.set(0, .22, 0); r.red.scale.setScalar(.8); put(r.red, 2.35, 0, -23.7, -.25); w.post(2.35, -23.7, .75);
    put(mesh(box(.5, .1, .4, RUST, { x: 0, y: 0, ry: .4 }), torus(.2, .04, GOLD, { x: .5, y: .04, rx: Math.PI / 2 })), 1.95, 0, -22.2);
    for (const x of [-1.6, 1.6]) { const rail = []; for (let z = -13.6; z > (x > 0 ? -21.6 : -23.6); z -= 1.25) rail.push(cyl(.04, .04, .8, CREAM, { x, z, seg: 8 }), ball(.07, RED, { x, y: .84, z })); rail.push(box(.06, .06, x > 0 ? 7.6 : 10, MINT, { x, z: x > 0 ? -17.35 : -18.6, y: .66 })); put(mesh(rail)); }

    // ---------- pirate ship ----------
    const hull = [shape([[-3.2, .9], [-2.5, -.2], [-1.4, -.6], [1.4, -.6], [2.5, -.2], [3.2, .9], [2.2, .55], [-2.2, .55]], 1.7, '#a8502f'), shape([[-2.9, .65], [-2.4, .2], [2.4, .2], [2.9, .65], [2.2, .45], [-2.2, .45]], 1.76, GOLD), box(4.3, .14, 1.5, '#c8874a', { y: .5 }), [-1.6, -.8, 0, .8, 1.6].map(x => ball(.2, INK, { x, y: -.05, z: .84, sz: .3 })), [-1.6, -.8, 0, .8, 1.6].map(x => torus(.22, .05, GOLD, { x, y: -.05, z: .88 }))];
    hull.push(cyl(.09, .09, 2.6, '#6b3f2e', { y: .5 }), shape([[0, 0], [1.5, .15], [1.35, 1.0], [0, 1.25]], .05, CREAM, { x: .06, y: 1.3 }), [0, 1, 2].map(i => box(1.25, .14, .07, RED, { x: .72, y: 1.5 + i * .34 })), shape([[0, 0], [.7, .18], [0, .4]], .05, '#2a2145', { y: 3.1, x: .05 }), ball(.42, GOLD, { x: 3.25, y: 1.15 }), cone(.18, .5, GOLD, { x: 3.75, y: 1.15, rz: -Math.PI / 2 }), ball(.09, INK, { x: 3.4, y: 1.3, z: .34 }));
    r.boat = group(mesh(hull, [-1, 1].map(a => rod([a * 1.7, .5, 0], [0, 5.6, 0], .08, '#c9d3e8')))); at(r.boat, 0, -5.6, 0);
    const piv = group(r.boat); piv.position.y = 6.9;
    const frame = []; for (const z of [-1.3, 1.3]) for (const a of [-1, 1]) frame.push(rod([a * 3, 0, z * 1.35], [0, 6.9, z], .18, '#4a9a8a', .13)); frame.push(rod([0, 6.9, -1.5], [0, 6.9, 1.5], .2, GOLD), ball(.34, RED, { y: 6.9, z: 1.55 }));
    r.ship = group(mesh(frame), piv); put(r.ship, -13.2, 0, -44, .28);
    const shipB = []; for (const z of [-1.35, 1.35]) for (const a of [-1, 1]) for (let i = 1; i < 8; i++) shipB.push([a * 3 * (1 - i / 8), 6.9 * i / 8 + .1, z * (1.35 - .35 * i / 8) + .18]);
    r.shipBulbs = bulbs(shipB, .12); r.ship.add(r.shipBulbs);
    r.shipAmp = .32; w.tick((dt, t) => { piv.rotation.z = Math.sin(t * 1.25) * r.shipAmp; });
    // ---------- helter skelter ----------
    const sl = [stripes(1.25, 2.1, 7, 16, CREAM, '#7ad0e8', { seg: 1 }), cyl(2.3, 2.45, .35, BLUE, { seg: 20 }), cyl(1.6, 1.6, .2, GOLD, { y: 6.95 }), stripes(1.2, 1.2, 1.2, 12, RED, CREAM, { y: 7.1, seg: 1 }), stripes(.02, 1.75, 1.7, 12, RED, YEL, { y: 8.3 }), scallops(1.73, 8.35, 16, RED, YEL), cyl(.05, .05, .8, GOLD, { y: 9.9 }), shape([[0, 0], [.95, .22], [0, .5]], .05, PINK, { x: .03, y: 10.2 }), box(.7, 1.0, .1, INK, { y: 7.15, z: 1.18 }), box(.9, 1.3, .1, INK, { y: .3, z: 2.02, rx: -.12 })];
    const chute = k => Array.from({ length: 49 }, (_, i) => { const u = i / 48, a = -u * TAU * 2.4 + .3, rr = 2.1 - .7 * (1 - u) + k; return [Math.sin(a) * rr, 6.9 - u * 6.45, Math.cos(a) * rr]; });
    sl.push(tube(chute(.05), .34, '#ff5f7a', { seg: 140, seg2: 7 }), tube(chute(.42).map(p => [p[0], p[1] + .25, p[2]]), .085, YEL, { seg: 140, seg2: 5 }), rod([chute(0)[48][0], .42, chute(0)[48][2]], [chute(0)[48][0] - 1.6, .12, chute(0)[48][2] + .5], .34, '#ff5f7a'));
    r.slide = mesh(sl); put(r.slide, 12.6, 0, -45, -.25);
    // ---------- the big top, outside ----------
    const tp = [stripes(5.6, 5.9, 3.2, 20, RED, CREAM, { turn: Math.PI / 20 }), stripes(.15, 6.5, 4.6, 20, RED, CREAM, { y: 3.2, turn: Math.PI / 20 }), scallops(6.4, 3.3, 36, GOLD, RED, { h: .6 }), torus(6.25, .1, GOLD, { y: 3.3, rx: Math.PI / 2, seg: 48 }), cyl(.09, .09, 1.6, GOLD, { y: 7.6 }), ball(.3, GOLD, { y: 8.0 }), shape([[0, 0], [1.6, .4], [0, .85]], .06, MINT, { x: .05, y: 8.4 })];
    tp.push(shape([[-1.9, 0], [1.9, 0], [1.3, 2.3], [0, 3.2], [-1.3, 2.3]], .12, '#170f30', { z: 5.92 }), tube([[-2.3, 0, 6.05], [-1.9, 1.6, 6.05], [-1.1, 2.7, 6.05], [0, 3.3, 6.05]], .26, '#ff5f6e'), tube([[2.3, 0, 6.05], [1.9, 1.6, 6.05], [1.1, 2.7, 6.05], [0, 3.3, 6.05]], .26, '#ff5f6e'), ball(.3, GOLD, { y: 3.4, z: 6.1 }));
    r.tentOut = group(mesh(tp)); r.tentGlow = glow(ball(.9, '#ffe27a', { sz: .05, sy: 1.15 }), ball(.55, '#fff8c8', { sz: .05, z: .03 }), Array.from({ length: 8 }, (_, i) => rod([Math.cos(i * TAU / 8) * 1.02, Math.sin(i * TAU / 8) * 1.1, .03], [Math.cos(i * TAU / 8) * 1.4, Math.sin(i * TAU / 8) * 1.5, .03], .07, '#ffe27a', .02, 5))); r.tentGlow.position.set(0, 1.3, 6.01); r.tentOut.add(r.tentGlow);
    const tentB = []; for (let i = 0; i < 40; i++) { const a = i * TAU / 40; tentB.push([Math.sin(a) * 6.55, 3.42, Math.cos(a) * 6.55]); } for (let i = 0; i < 10; i++) for (let k = 1; k < 6; k++) { const a = i * TAU / 10, rr = 6.55 - 6.4 * k / 6; tentB.push([Math.sin(a) * rr, 3.3 + 4.6 * k / 6, Math.cos(a) * rr]); }
    r.tentBulbs = bulbs(tentB, .13); r.tentOut.add(r.tentBulbs); put(r.tentOut, 0, 0, -50);
    w.tick((dt, t) => { r.tentGlow.position.x = Math.sin(t * 1.1) * .75; r.tentGlow.position.y = 1.35 + Math.sin(t * 2.3) * .35; r.tentGlow.scale.setScalar(.85 + Math.sin(t * 7) * .08); });
    // little stalls down there, seen from the top
    for (const [x, z, c, a] of [[-6, -37, MINT, .5], [6.5, -37, '#a86ce0', -.5], [-21, -34, RED, .9], [21, -34, '#3f74d0', -.9], [-7, -58, YEL, .2], [8, -58, RED, -.2]]) { const st = stall(c, 2.4); st.scale.setScalar(1.3); put(st, x, 0, z, a); }

    // ---------- inside the big top ----------
    const TX = 60;
    { const g = [];
      g.push(stripes(11, 11, 4.2, 28, '#c23a4c', '#e9d6b0', { seg: 2 }).map(inward), stripes(.3, 11.05, 6.5, 28, '#a83044', '#cbb894', { y: 4.2 }).map(inward), scallops(10.9, 4.25, 56, GOLD, RED, { h: .55 }), torus(10.9, .09, GOLD, { y: 4.25, rx: Math.PI / 2, seg: 56 }));
      for (let row = 0; row < 3; row++) { const rr = 8.6 + row * .75, y = .35 + row * .55; for (let i = 0; i < 40; i++) { const a = i * TAU / 40; if (Math.cos(a) > .86) continue; const x = Math.sin(a) * rr, z = Math.cos(a) * rr; g.push(box(1.36 * rr / 9, .14, .55, row % 2 ? '#4a6ab0' : '#3f9a90', { x, z, y, ry: a }), box(.12, y, .12, '#4a3358', { x, z }), box(1.25 * rr / 9, .4, .08, row % 2 ? '#5a7ac0' : '#4aaaa0', { x: x + Math.sin(a) * .26, z: z + Math.cos(a) * .26, y: y + .14, ry: a })); } }
      for (const [x, z] of [[-5.6, -4.6], [5.6, -4.6], [-6.6, 4], [6.6, 4]]) { g.push(cyl(.14, .18, 8.2, CREAM, { x, z })); for (let i = 0; i < 8; i++) g.push(cyl(.165, .17, .5, RED, { x, z, y: .4 + i })); g.push(box(1.1, .1, 1.1, '#8a5638', { x, z, y: 5.4 }), ball(.22, GOLD, { x, y: 8.3, z })); }
      g.push(tube([[-5.6, 5.5, -4.6], [0, 5.1, -4.6], [5.6, 5.5, -4.6]], .03, '#c9b890'), tube([[-5.6, 8, -4.6], [-6.6, 8, 4]], .02, '#c9b890'), tube([[5.6, 8, -4.6], [6.6, 8, 4]], .02, '#c9b890'));
      for (const x of [-1.8, 1.8]) { g.push(rod([x - .4, 8, -2], [x - .4, 4.4, -2], .015, '#c9b890'), rod([x + .4, 8, -2], [x + .4, 4.4, -2], .015, '#c9b890'), cyl(.04, .04, .9, GOLD, { mid: true, rz: Math.PI / 2, x, y: 4.4, z: -2 })); }
      for (let i = 0; i < 40; i++) { const a = i * TAU / 40; if (Math.cos(a) > .9) continue; g.push(box(.66, .34, .3, i % 2 ? RED : CREAM, { x: Math.sin(a) * 5.4, z: Math.cos(a) * 5.4, ry: a })); }
      g.push(cyl(.9, 1.05, .7, BLUE, { x: -4.2, z: -2.4 }), cyl(.92, .92, .1, GOLD, { x: -4.2, z: -2.4, y: .7 }), K.star(.3, .04, YEL, { x: -4.2, z: -1.38, y: .35 }), cyl(.6, .72, .5, RED, { x: 4.4, z: -3 }), cyl(.62, .62, .08, GOLD, { x: 4.4, z: -3, y: .5 }), ball(.55, '#ffd23c', { x: 4.4, z: -3, y: 1.1 }), torus(.555, .06, RED, { x: 4.4, y: 1.1, z: -3, rx: 1.2 }));
      at(tent.add(mesh(g)).children.at(-1), TX, 0, 0);
      const sand = [cyl(11.2, 11.2, .02, '#5a4a70', { y: -.04, seg: 40 }), cyl(5.35, 5.35, .03, '#d8ae74', { y: -.022, seg: 44 })]; for (let i = 0; i < 120; i++) { const a = q() * TAU, d = Math.sqrt(q()) * 5.1; sand.push(box(.12 + q() * .2, .006, .06, q() < .5 ? '#c4965f' : '#e8c48c', { x: Math.cos(a) * d, z: Math.sin(a) * d, y: .006, ry: q() * 3 })); }
      for (let z = 5.4; z < 11; z += .8) sand.push(box(2.6, .03, .76, '#a8785a', { z, y: -.022 }));
      const sm = mesh(sand); sm.castShadow = false; sm.position.x = TX; tent.add(sm);
    }
    w.round(TX, 0, 7.6, 'wood'); w.floor(TX - 1.2, 6, TX + 1.2, 9.5, 'wood');
    r.dropsIn = dropsAt([[TX, 7.2], [TX + .5, 4.6], [TX - .3, 2.2], [TX, .4]], tent); r.dropsIn.visible = true;
    // spotlight
    r.beam = ghost(cyl(.25, 1.35, 7, '#fff2c0', { open: true, seg: 24 })); r.beam.material = K.toon({ transparent: true, opacity: .16, glow: 1 }); r.beam.material.depthWrite = false; r.beam.visible = false; put(r.beam, TX, 0, 2.1, 0, tent);
    r.pool = glow(cyl(1.35, 1.35, .01, '#ffe9a8', { y: .012, seg: 30 })); r.pool.visible = false; r.pool.userData.noHit = true; put(r.pool, TX, 0, 2.1, 0, tent);
    r.spotL = w.lamp(TX, 3.6, 3.2, { color: '#fff0c8', power: 2.2, dist: 8 }); r.spotL.userData.on = 0;
    r.tentL = w.lamp(TX, 4.5, -2, { color: '#b890ff', power: .9, dist: 14 }); r.tentL.userData.on = 0;
    // batteries and lamp, on crates
    const crateAt = (x, z, ry) => { const c = K.crate({ s: .52, c: '#9a6a4a' }); put(c, x, 0, z, ry, tent); w.post(x, z, .36); };
    crateAt(TX - 2.1, .9, .3); crateAt(TX + 2.1, .9, -.3); crateAt(TX + 1.45, -.7, -.5);
    const batt = (k) => { const g = [cyl(.2, .2, .1, INK), cyl(.205, .205, .4, '#2fb457', { y: .09 }), cyl(.21, .21, .11, YEL, { y: .17 }), cyl(.21, .21, .11, YEL, { y: .36 }), cyl(.2, .2, .07, INK, { y: .49 }), cyl(.075, .075, .08, '#dfe6f8', { y: .56 }), shape([[.02, .15], [-.09, -.01], [-.01, -.01], [-.04, -.15], [.09, .03], [.01, .03]], .03, '#fffbe0', { y: .33, z: .22 })]; const b = group(mesh(g), glow(torus(.212, .018, '#8dffd8', { y: .555, rx: Math.PI / 2 }))); b.scale.setScalar(k); return b; };
    r.battery = batt(1.1); put(r.battery, TX - 2.1, .52, .9, .25, tent); r.small = batt(.45); put(r.small, TX + 2.1, .52, .9, -.25, tent);
    r.lampIn = group(mesh(cyl(.17, .21, .07, INK), cyl(.05, .07, .28, GOLD, { y: .06 }), cone(.3, .26, RED, { y: .58 }), ball(.045, GOLD, { y: .86 })), glow(cyl(.11, .15, .26, '#ffe4a0', { y: .34 }))); put(r.lampIn, TX + 1.45, .52, -.7, -.4, tent);
    // ---------- Bim ----------
    r.bim = bim(); r.bim.scale.setScalar(.92); put(r.bim, TX, 0, -3, 0, w.root); r.bim.visible = false;
    r.darkEyes = group([-1, 1].map(a => group(glow(ball(.15, '#fff6b0', { x: a * .21, sz: .3, sy: 1.15 }), ball(.06, '#3a2a10', { x: a * .21, z: .05, sz: .3 }), ball(.022, '#ffffff', { x: a * .21 + .025, y: .03, z: .068, sz: .3 }))))); r.darkEyes.visible = false; put(r.darkEyes, TX, 1.82, -3, 0, w.root); r.darkEyes.traverse(n => n.userData.noSticker = true);
    // ---------- finale things ----------
    const sweets = group(stall('#c25a9a', 2.2)); sweets.add(at(K.sign('SWEETS', { w: 1.3, h: .34, bg: '#f6e8c4', fg: '#c2306a', edge: GOLD, nails: false }), 0, 1.9, -.66));
    r.pink = tray('#ff6fae'); r.blue = tray('#3f8fff'); at(r.pink, -.52, .88, .2); at(r.blue, .52, .88, .2); sweets.add(r.pink, r.blue); r.sweets = put(sweets, 5.5, 0, -8.1, -.72); w.post(5.5, -8.1, 1.05);
    r.bell = group(mesh(lathe([[0, .2], [.05, .2], [.09, .17], [.11, .08], [.13, .02], [.17, -.02], [.15, -.03], [0, -.03]], '#ffc52e', { seg: 24 }), torus(.155, .018, '#fff0a0', { y: -.015, rx: Math.PI / 2 }), ball(.04, '#b8841a', { y: -.06 }), cyl(.03, .035, .15, '#8a4a2a', { y: .2 }), ball(.048, '#8a4a2a', { y: .37 }), torus(.035, .012, GOLD, { y: .2, rx: Math.PI / 2 })), at(K.sign('SCHOOL', { w: .4, h: .17, bg: '#fff8e8', edge: RED, depth: .015, nails: false, glow: .5 }), .27, .04, .1), mesh(rod([.03, .21, .02], [.17, .1, .1], .006, RED)));
    r.bell.scale.setScalar(1.05); r.bell.visible = false; put(r.bell, 0, 1.0, -4.45);
    r.fireworks = Array.from({ length: 6 }, (_, i) => { const c = BULBS[i], g = []; for (let k = 0; k < 22; k++) { const a = k * TAU / 22, l = k % 2 ? 1 : .68; g.push(rod([Math.cos(a) * l * .35, Math.sin(a) * l * .35, 0], [Math.cos(a) * l, Math.sin(a) * l, 0], .02, c, .085, 4), ball(.12, light(c, .5), { x: Math.cos(a) * l * 1.1, y: Math.sin(a) * l * 1.1, seg: 6, segy: 4 })); } const m = glow(g); m.visible = false; put(m, [-12, 9, -4, 15, -18, 3][i], [10, 12, 14, 9, 8, 10][i], -36); return m; });
    r.lit = false; w.tick((dt, t) => r.fireworks.forEach((f, i) => { const k = (t * .45 + i * .37) % 1; f.visible = r.lit && k < .7; const sz = .6 + 4.2 * (1 - (1 - k / .7) ** 3); f.scale.setScalar(sz * (k > .55 ? 1 - (k - .55) * 4 : 1) + .01); f.rotation.z = i + k * .4; }));
    // extra colour that only shows at the end: flags, stars, pools of light, balloons, confetti
    const party = new THREE.Group(); party.visible = false; put(party); r.party = party;
    { const flags = [], stars = [], wires = [];
      for (const [a, b, n] of [[[-7, 4.6, -3], [7.6, 4.4, -5], 30], [[-6, 5, -13], [8, 4.6, -9], 28], [[-10, 5.6, -17], [10, 5.6, -17], 34]]) { const pts = []; for (let i = 0; i <= n; i++) { const k = i / n, p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * .9, a[2] + (b[2] - a[2]) * k]; pts.push(p); if (i % 2) flags.push(shape([[-.2, 0], [.2, 0], [0, -.42]], .02, BULBS[(i >> 1) % 6], { x: p[0], y: p[1], z: p[2] })); else stars.push(ball(.1, BULBS[(i >> 1) % 6], { x: p[0], y: p[1] - .1, z: p[2] })); } wires.push(tube(pts, .012, INK, { seg: n, seg2: 3 })); }
      for (const [x, y, z, c] of [[-10, 6.4, -13, 0], [7.8, 4.6, -12.6, 1], [-2.45, 5.1, 1.5, 2], [2.45, 5.1, 1.5, 3], [1.8, 5.2, -13.6, 4], [21.5, 4.6, -10.8, 5]]) stars.push(K.star(.45, .08, BULBS[c], { x, y, z }));
      party.add(glow(flags, stars, wires));
      const pool = [[-1.6, -4.6, 0], [2.6, -6.4, 3], [-.2, -9.6, 2], [3.4, -2.2, 4], [1, -13, 5], [-2.4, -1.4, 1]].map(([x, z, c]) => cyl(1.15, 1.15, .006, BULBS[c], { x, z, y: .03, seg: 22 }));
      const pm = new THREE.Mesh(K.join(pool), K.toon({ transparent: true, opacity: .3, glow: 1 })); pm.material.depthWrite = false; pm.userData.noHit = true; party.add(pm); }
    const bunches = [[-8, -15], [8.5, -14], [-3, -20], [10, -2]].map(([x, z], i) => { const g = []; for (let k = 0; k < 7; k++) g.push(ball(.32, BULBS[(k + i) % 6], { x: Math.sin(k * 2.4) * .9, y: k * .55, z: Math.cos(k * 1.7) * .6, sy: 1.2 })); const m = glow(g); party.add(m); return [m, x, z]; });
    w.tick((dt, t) => { if (!party.visible) return; bunches.forEach(([m, x, z], i) => m.position.set(x + Math.sin(t * .6 + i) * .4, 1 + (t * .8 + i * 3.1) % 14, z)); });
    r.confetti = BULBS.slice(0, 4).map(c => { const m = w.motes({ n: 45, area: [-7, .2, -15, 8, 6, 0], color: c, size: .09, drift: .5, fall: .5 }); m.visible = false; return m; });
    r.partyLamps = [[-2, 3, -5, '#ff5fa8'], [3, 3, -6, '#5fe0ff'], [.5, 3.4, -2.5, '#ffd84a']].map(([x, y, z, c]) => { const l = w.lamp(x, y, z, { color: c, power: 1.1, dist: 7 }); l.userData.on = 0; return l; });
    r.lights = v => { r.gateBulbs.set(v); r.bulbs.forEach(b => b.set(v)); r.posts.forEach(p => p.set(v)); r.mgBulbs.forEach(b => b.set(v)); r.wheelBulbs.forEach(b => b.set(v)); r.shipBulbs.set(v); r.tentBulbs.set(v); r.mgLamp.userData.on = v; };
    r.lights(0);
    w.motes({ n: 70, area: [-9, .3, -16, 9, 4, 12], color: '#ffd8c0', size: .025, drift: .25 }); w.motes({ n: 30, area: [9, .3, -11, 22, 3, -1], color: '#c8f0e0', size: .025 }); w.motes({ n: 30, area: [TX - 5, .3, -5, TX + 5, 5, 7], color: '#d8c0ff', size: .022 });
    // bits of paper tumbling in the wind
    const scraps = put(scatter(mesh(box(.2, .012, .13, CREAM, { mid: true })), Array.from({ length: 6 }, () => ({})))); scraps.frustumCulled = false; scraps.castShadow = false; const bit = new THREE.Object3D(); w.tick((dt, t) => { for (let i = 0; i < 6; i++) { const k = (t * .09 + i * .17) % 1; bit.position.set(-9 + k * 20, .1 + Math.abs(Math.sin(t * 2.2 + i * 2)) * .35, 7 - i * 4); bit.rotation.set(t * 3 + i, t * 2, 0); bit.updateMatrix(); scraps.setMatrixAt(i, bit.matrix); } scraps.instanceMatrix.needsUpdate = true; });

    // only near, solid things throw shadows (keeps the picture quick)
    out.updateMatrixWorld(true); out.traverse(n => { if (n.isInstancedMesh) n.castShadow = false; else if (n.isMesh) { n.geometry.computeBoundingBox(); const b = n.geometry.boundingBox.clone().applyMatrix4(n.matrixWorld); if (b.max.z < -27 || b.max.y < .3 || b.max.x - b.min.x > 24) n.castShadow = false; } });
    [r.duck, ...r.teddy.head.children, r.pink, r.blue, r.ticket, r.crow, r.bim.head, r.sweets, r.wheel, ...r.cars, ...r.horses, r.popcorn, r.cart, r.bin, r.gate, r.tentOut, r.ship, r.slide, ...r.bulbs, r.gateBulbs, ...r.mgBulbs].forEach(o => o.traverse(n => { if (n.isMesh) n.castShadow = false; }));
    r.jet = w.add(K.cat(), .8, 0, 7.4, Math.PI); r.jet.sit();

    // ---------- things to click ----------
    w.spot('gate', r.gate, { stand: [0, 4.6], h: 2.3, zoom: 1.0, read: async s => { await s.read('This is a big *gate*. It is locked.'); s.sfx('squeak', { at: r.gate }); s.sfx('rattle', { at: r.gate }); await s.tween(1.4, k => { const d = Math.sin(k * 40) * .05 * (1 - k); r.leafL.rotation.y = d; r.leafR.rotation.y = d; r.lock.rotation.z = d * 4; }, 'lin'); r.leafL.rotation.y = r.leafR.rotation.y = r.lock.rotation.z = 0; } });
    w.spot('sign', r.sign, { stand: [2.3, 5.3], h: 2.45, read: async s => { r.swing(.35); s.sfx('creak', { at: r.sign }); await s.read('This *sign* says SHUT.'); } });
    w.spot('bin', r.bin, { stand: [2.3, 6.9], h: 1.5, zoom: 1.05, sticker: { yaw: .3, pitch: .25 }, read: async s => { s.sfx('rattle', { at: r.bin }); await s.wobble(r.binLid, .7, .05); r.crow.visible = true; s.sfx('squeak', { at: r.bin }); await s.move(r.binLid, { y: 1.1, rz: -.75, x: .42 }, .25, 'out'); await s.move(r.crow, { y: 1.02 }, .45, 'back'); await s.look([3.7, 1.05, 5.3], .4); await s.read('This is a *bin*. A bird is in it!'); } });
    w.spot('red', r.redBox, { word: '', stand: [-2.3, 5.0], h: 1.75 }); w.spot('blue', r.blueBox, { word: '', stand: [-3.4, 5.2], h: 1.75, nope: ['This box is blue. Look for the red box.'] });
    w.spot('horse', r.horses[0], { stand: [-1.75, -6.2], h: 2.2, zoom: 1.05, sticker: { yaw: 0, pitch: .06, zoom: 1.1 }, read: async s => { s.sfx('magic', { at: r.horses[0], vol: .6 }); await s.read('This is a *horse*. It has a gold pole.'); } });
    w.spot('balloon', r.balloon, { stand: [1.5, -3.2], h: 2.55, zoom: .9, sticker: { yaw: .1, pitch: .05 }, read: async s => { await s.read('This is a red *balloon*. Bye bye, balloon!'); await s.wait(.1); r.float(1); r.tie.visible = false; s.sfx('whoosh', { at: r.balloon, vol: .6 }); s.look([3.9, 5.2, -4.6], 1.2).catch(() => { }); await s.move(r.balloon, { y: 9, x: 3.0, z: -5.0 }, 2.4, 'in'); r.balloon.visible = false; } });
    w.spot('popcorn', r.popcorn, { stand: [1.3, -8.4], h: 2.85, zoom: .9, read: async s => { r.popping = 1; for (let i = 0; i < 6; i++) { s.sfx('pop', { at: r.popcorn, rate: .9 + i * .07 }); await s.wait(.16); } await s.read('Pop, pop, pop! I smell *popcorn*.'); r.popping = 0; } });
    w.spot('stop', r.stop, { stand: [-1.3, -8.9], h: 1.65, sticker: { yaw: .1, pitch: .05 } }); w.spot('go', r.go, { word: '', stand: [-.9, -8.9], h: 1.65, nope: ['This one says GO. Push the one that says STOP.'] });
    w.way('toGames', { x: 4.4, z: -6.9, dir: -Math.PI / 2, to: [10.3, -6], word: 'games' });
    w.spot('duck', r.duck, { stand: [13.85, -7.85], h: 1.75, zoom: 1.35, sticker: { yaw: .7, pitch: .15 }, read: async s => { s.sfx('squeak', { at: r.duck }); await s.move(r.duck, { ry: .75 }, .5, 'back'); s.sfx('splash', { at: r.duck, vol: .5 }); await s.read('This is a yellow *duck*. It can bob.'); await s.move(r.duck, { ry: 0 }, .5); } });
    w.spot('teddy', r.teddy, { stand: [15.6, -5.9], h: 2.35, sticker: { yaw: .25, pitch: .08 }, read: async s => { r.teddy.busy = true; s.sfx('boing', { at: r.teddy, vol: .5 }); await s.move(r.teddy.head, { rz: .5 }, .5, 'bounce'); s.sfx('squeak', { at: r.teddy }); await s.tween(1.5, k => { r.teddy.arm.rotation.z = -Math.sin(Math.min(1, k * 4) * Math.PI / 2) * 1.9 - Math.sin(k * 26) * .35 * (k > .2 ? 1 : 0); }, 'lin'); await s.read('This is a big *teddy*. It waved at me!'); s.move(r.teddy.arm, { rz: 0 }, .6).catch(() => { }); await s.move(r.teddy.head, { rz: 0 }, .5); r.teddy.busy = false; } });
    w.spot('hoop', r.hoop, { stand: [13.85, -4.15], h: 1.15, zoom: 1.1, sticker: { yaw: .3, pitch: .12 }, read: async s => { await s.read('This is a *hoop*. It can roll.'); const p = s.p.pos, h = r.hoopHome, a0 = Math.atan2(h.x - p.x, h.z - p.z), r0 = Math.hypot(h.x - p.x, h.z - p.z), ry0 = r.hoop.rotation.y, yaw0 = s.p.yaw; s.sfx('rattle', { at: r.hoop }); await s.tween(3, k => { const a = a0 - k * TAU, rr = r0 + Math.sin(k * Math.PI) * -.2; r.hoop.position.set(p.x + Math.sin(a) * rr, .45, p.z + Math.cos(a) * rr); r.hoop.rotation.set(0, k > .995 ? ry0 : a + Math.PI / 2 + Math.PI, -k * TAU * 5, 'YXZ'); if (!s.fast) { s.p.lookT = null; s.p.yaw = a + Math.PI; s.p.pitch = -.33; } }, 'io'); r.hoop.position.copy(h); r.hoop.rotation.set(-.18, ry0, 0, 'XYZ'); if (!s.fast) s.p.yaw = yaw0; s.sfx('boing', { at: r.hoop }); } });
    w.spot('box', r.jbox, { word: 'box', stand: [18.5, -3.5], h: 1.45, sticker: { yaw: .35, pitch: .2 } });
    w.spot('wheel', r.wheel, { stand: [0, -14.6], h: 6, range: 40, zoom: .74, sticker: { yaw: 0, pitch: 0 }, read: ['This is the big *wheel*.', 'Ella: I can look out from the top!'] });
    w.spot('green', r.green, { word: 'seat', stand: [0, -23.8], h: 2.55, sticker: { yaw: .3, pitch: .15 } }); w.spot('redseat', r.red, { word: '', stand: [.9, -22.4], h: 1.75, nope: ['This seat is red, and it is broken. Get in the green seat.'] });
    w.spot('ship', r.ship, { stand: [0, WZ], h: 8.6, range: 60, zoom: 2.3, sticker: { yaw: .15, pitch: .08 }, read: async s => { s.sfx('creak', { at: r.ship }); r.shipAmp = .6; s.sfx('whoosh'); await s.read('I see a *ship*. It can swing.'); r.shipAmp = .32; } });
    w.spot('slide', r.slide, { stand: [0, WZ], h: 11.2, range: 60, zoom: 2.0, sticker: { yaw: .15, pitch: .1 }, read: ['I see a tall *slide*. It goes round and round.'] });
    w.spot('tent', r.tentOut, { stand: [0, WZ], h: 9.6, range: 60, zoom: 1.9, sticker: { yaw: .1, pitch: .14 }, read: async s => { s.sfx('magic', { vol: .5 }); await s.read('I see a red *tent*. A light is on in it!'); } });
    w.spot('battery', r.battery, { stand: [TX - 1.5, 2.6], h: 1.45, sticker: { yaw: .1, pitch: .15 } }); w.spot('small', r.small, { word: '', stand: [TX + 1.5, 2.6], h: 1.2, nope: ['This one is too small. Get the big battery.'] }); w.spot('lamp', r.lampIn, { word: 'lamp', stand: [TX + 1.0, .9], h: 1.65, nope: ['This is a *lamp*. Get the big battery.'] });
    w.spot('pink', r.pink, { word: 'sweets', stand: [3.95, -6.75], h: 1.5, sticker: { yaw: .2, pitch: .6 } }); w.spot('bluesweets', r.blue, { word: '', stand: [4.6, -6.0], h: 1.5, nope: ['This is blue. Get the pink sweets.'] });
    w.spot('bell', r.bell, { stand: [.05, -2.7], h: 1.75, zoom: 1.3, sticker: { yaw: .15, pitch: .12 } });
    return r;
  },
  scenes: [
    { name: 'The Gate', at: [0, 9.4, 0], async run(s, r) {
      r.mood('dusk'); s.amb('park'); s.music('calm');
      s.look([0, 2.3, 1.5], .5).catch(() => { });
      await s.read('This is the fun park. It is shut. No one is here.', 'Ella: But I have a ticket!');
      await s.explore({ goal: 'Look at the gate.', need: ['gate', 'sign', 'bin'] });
      s.run2(r.jet, [[-.4, 5.6]], { face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.find({ goal: 'Put the *ticket* in the red box.', answer: 'red', among: ['blue', 'bin'], no: { bin: ['This is the bin. Look for the red box.'] } });
      await s.look([-2.55, 1.15, 3.5], .5);
      const slot = [-2.55 + Math.sin(.18) * .27, 1.17, 3.5 + Math.cos(.18) * .27], p = s.p.pos;
      r.ticket.position.set(p.x + (slot[0] - p.x) * .45, 1.05, p.z + (slot[2] - p.z) * .45); r.ticket.rotation.set(0, .18, -.2); r.ticket.scale.setScalar(1); r.ticket.visible = true; s.sfx('page');
      await s.move(r.ticket, { x: slot[0], y: slot[1], z: slot[2] + .1, rz: 0, rx: -1.35 }, 1.1); await s.move(r.ticket, { z: slot[2] - .2, s: .5 }, .5, 'in'); r.ticket.visible = false; s.sfx('lock_click'); s.sfx('thud', { vol: .6 }); await s.wobble(r.redBox, .4, .03);
      s.word('ticket', r.ticket, 'ticket', { yaw: .15, pitch: .1 });
      await s.read('Clunk! The ticket went in.');
      // the lights come on, one by one, and the gate opens
      await s.cut(() => { s.place(0, 7.6, 0); r.jet.position.set(.9, 0, 4.6); r.jet.rotation.y = Math.PI; });
      await s.look([0, 2.4, 1.5], .5);
      for (const v of [1, 0, 1]) { r.gateBulbs.set(v); s.sfx('torch_click'); await s.wait(.18); }
      r.lock.visible = false; s.sfx('power_up', { vol: .6 }); r.posts[0].set(1); await s.wait(.35); for (const i of [0]) { r.bulbs[i].set(1); s.sfx('bell_ding', { vol: .5 }); } await s.wait(.35); r.posts[1].set(1); s.sfx('torch_click'); await s.wait(.35);
      s.sfx('door_creak'); s.sfx('squeak', { at: r.gate }); s.w.open('gate'); s.move(r.leafL, { ry: 1.75 }, 2.2).catch(() => { }); await s.move(r.leafR, { ry: -1.75 }, 2.2);
      s.snap('a');
      await s.read('The lights came on! The gate opens.', 'Ella?: Who did that?');
      s.run2(r.jet, [[.3, 1.4], [.4, -2], [-.9, -3.4]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { }); await s.walk(0, 1.4); await s.walk(0, -1.6, { face: [-3, 1.6, -8] });
    } },
    { name: 'The Horses', at: [0, -1.6, .45], async run(s, r) {
      r.mood('dusk'); r.gateBulbs.set(1); r.bulbs[0].set(1); r.posts[0].set(1); r.posts[1].set(1); s.w.open('gate'); r.leafL.rotation.y = 1.75; r.leafR.rotation.y = -1.75; r.lock.visible = false; r.jet.position.set(-.9, 0, -3.4); r.jet.sit();
      await s.explore({ goal: 'Look at the rides.', need: ['horse', 'balloon', 'popcorn'] });
      await s.walk(-.4, -4.6, { face: [-5.4, .9, -8.5] });
      s.music('tense'); r.mood('evening'); s.sfx('power_up'); r.mgLamp.userData.on = 1; r.mgBulbs.forEach(b => b.set(1)); r.posts[2].set(1);
      let motor, tune; if (!s.fast) { motor = s.loop('ride_motor', { vol: .7 }); tune = s.loop('fair_music', { vol: .6, rate: .8 }); }
      s.run2(r.jet, [[1.9, -3.6]], { face: [-5, 0, -8.5] }).catch(() => { });
      await s.tween(3.6, k => { r.spin.v = 2.3 * k; }, 'in');
      await s.read('The horses go up and down. They go round and round!', 'Ella~: Too fast! Make it stop!');
      await s.look([-4.6, .9, -9], .7); s.snap('b'); await s.walk(-.5, -7.6, { face: [-2.5, .8, -10.2] });
      await s.find({ goal: 'Push the red STOP button.', answer: 'stop', among: ['go'] });
      await s.move(r.stop, { z: r.stop.position.z - .07 }, .15); s.sfx('lock_click'); s.sfx('ride_stop'); s.sfx('power_down', { vol: .6 });
      await s.move(r.stop, { z: -10.3 }, .2); await s.look([-4.6, .7, -9], .6);
      motor?.stop(); tune?.stop();
      const a0 = r.spin.a, a1 = Math.ceil((a0 + 1.6) / TAU) * TAU; r.spin.v = 0; await s.tween(2.8, k => { r.spin.a = a0 + (a1 - a0) * k; r.horses.forEach((h, i) => h.position.y = .2 + (.5 + .5 * Math.sin(r.spin.a * 4 + i * Math.PI)) * .34 * (1 - k)); }, 'out'); r.spin.a = 0;
      r.mgBulbs.forEach(b => b.set(0)); r.mgLamp.userData.on = 0; s.music('calm');
      await s.read('Phew! It is still now.');
      await s.ask('What did Ella push?', ['the stop button', 'the horse', 'the balloon']);
      r.drops.visible = true; s.sfx('drip'); await s.walk(.1, -7.4, { face: [1.8, -.2, -7.8] }); s.sfx('drip', { rate: 1.2 });
      await s.read('Look at the ground. I see black drops.', 'Ella?: Drip, drip. It is a trail!');
      s.run2(r.jet, [[2.2, -6.6], [7, -6.6], [12.8, -6]], { speed: 2.6, face: [11, 0, -6] }).then(() => r.jet.sit()).catch(() => { });
      await s.look([5, .4, -7], .6);
      await s.go('Follow the black drops.', 'toGames'); await s.look([17, 1.4, -6], .6);
    } },
    { name: 'The Games', at: [10.3, -6, -Math.PI / 2], async run(s, r) {
      r.mood('evening'); r.drops.visible = true; r.bulbs[3].set(1); r.posts[3].set(1); r.jet.position.set(12.8, 0, -6); s.turnTo(r.jet, 'ella'); r.jet.sit(); s.music('calm');
      await s.explore({ goal: 'Look at the games.', need: ['duck', 'teddy', 'hoop'] });
      await s.spell(['d', 'u', 'ck'], { pic: 'duck' });
      s.music('tense'); s.run2(r.jet, [[16.6, -3.3]], { face: r.jbox }).then(() => r.jet.sit()).catch(() => { }); await s.walk(18.3, -3.55, { face: [20.2, .9, -2.6] });
      await s.read('There is one more box. It has a handle.');
      // the handle turns and the music gets slower and slower
      const tune = [0, 2, 4, 0, 0, 2, 4, 0, 4, 5]; let gap = .26;
      for (const n of tune) { s.sfx('music_box', { at: r.jbox, rate: 2 ** (n / 12) }); await s.move(r.handle, { rx: r.handle.rotation.x + 1.1 }, gap, 'lin'); gap *= 1.14; }
      await s.wait(.8);
      await s.read('It stops. It is too still.'); await s.look([20.2, 1.35, -2.6], .4); await s.wait(.9);
      await s.scare(() => {
        s.sfx('boing', { at: r.jbox }); s.sfx('clown_laugh'); r.clown.visible = true; r.flag.visible = true; r.wobClown(.34);
        s.move(r.lid, { rx: -2.2 }, .18, 'out').catch(() => { }); s.move(r.clown, { y: 1.33, s: 1 }, .3, 'back').catch(() => { });
        s.wait(.55).then(() => { s.sfx('page'); return s.tween(.35, k => r.flag.scale.y = .05 + .95 * k, 'back'); }).catch(() => { });
      }, { at: [20.2, 1.6, -2.6] });
      r.flag.scale.y = 1;
      await s.walk(17.4, -4.0, { face: [20.2, 1.5, -2.6] }); await s.wait(.3); s.snap('c');
      await s.read('Ella~: Help! It is just a toy!', 'The flag says BOO.');
      await s.gap('The toy was in the ___.', ['box', 'bin', 'bed'], 0, { pic: 'box' });
      await s.cut(() => { s.place(0, -14.6, 0); r.mood('night'); r.jet.position.set(-.6, 0, -17); r.jet.rotation.y = Math.PI; r.jet.sit(); });
    } },
    { name: 'The Big Wheel', at: [0, -14.6, 0], async run(s, r) {
      r.mood('night'); r.bulbs[4].set(1); r.bulbs[3].set(1); r.posts[4].set(1); r.posts[2].set(1); r.jet.position.set(-.6, 0, -17); r.jet.sit(); s.music('calm');
      await s.look([0, 6.5, -26], .8);
      s.sfx('power_up', { vol: .5 }); r.wheelBulbs.forEach(b => b.set(1));
      await s.explore({ goal: 'Look at the big wheel.', need: ['wheel'] });
      s.run2(r.jet, [[-.45, -25.2]], { speed: 3, face: [0, 0, -14] }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -19.9, { face: [.45, .75, -25] });
      await s.find({ goal: 'Get in the green seat.', answer: 'green', among: ['redseat'] });
      await s.walk(0, -26); await s.cut(() => { s.place(0, -26, Math.PI); r.riding = true; s.p.rideX = 0; r.lift = -.0; r.jet.position.set(-.42, 0, -26.48); r.jet.rotation.y = 0; r.jet.sit(); });
      s.p.quiet = true;
      // up we go, looking out over the back of the park
      await s.look([0, 1.3, -40], .6);
      s.sfx('ride_stop', { vol: .5 }); let motor; if (!s.fast) motor = s.loop('ride_motor', { vol: .5, rate: .7 }); s.sfx('wind_gust');
      const view = [0, 4.5, -48];
      const up = s.tween(9, k => { r.theta = Math.PI * k; r.placeWheel(); if (!s.fast) { const [a, b] = s.p.angles(V3(view)); s.p.yaw = a; s.p.pitch = b * k * .7; } }, 'io');
      up.catch(() => { });
      await s.wait(3.4); s.sfx('creak'); await s.read('Up, up, up we go!'); await up;
      motor?.stop(); r.sway = .09; s.sfx('thud'); s.sfx('creak', { rate: .7 }); s.shake(.9); s.sfx('wind_gust');
      if (s.fast) { r.lift = 13.15; s.p.pos.y = r.lift; r.jet.position.set(-.42, r.lift, -26.48); }
      s.music('tense'); await s.wait(1.2);
      await s.read('Ella~: Oh no! It stopped at the top!');
      if (!s.fast) s.p.zoomTo = 1.15; await s.look(view, .8);
      await s.explore({ goal: 'Look from the top.', need: ['ship', 'slide', 'tent'] });
      await s.look([0, 5, -48], .7);
      await s.yesno('Is a light on in the tent?', true, { pic: 'tent' });
      if (!s.fast) s.p.zoomTo = 1.7; await s.look([0, 3.5, -46], .9); s.snap('e');
      await s.read('Ella!: Someone is in the tent!'); if (!s.fast) s.p.zoomTo = 1;
      s.sfx('ride_stop', { vol: .5 }); s.sfx('creak'); if (!s.fast) motor = s.loop('ride_motor', { vol: .5, rate: .8 });
      await s.tween(6, k => { r.theta = Math.PI + Math.PI * k; r.placeWheel(); if (!s.fast) { const [a, b] = s.p.angles(V3(view)); s.p.yaw = a; s.p.pitch = b * (1 - k); } }, 'io');
      motor?.stop(); s.sfx('thud', { vol: .6 }); r.theta = 0; r.placeWheel(); r.riding = false; r.lift = 0; s.p.pos.y = 0; s.p.quiet = false;
      await s.cut(() => { s.place(60, 7.6, 0); s.torch(true); r.mood('tent'); r.out.visible = false; r.tentIn.visible = true; r.tentL.userData.on = 1; r.jet.position.set(60.8, 0, 5.4); r.jet.rotation.y = Math.PI; r.jet.sit(); });
    } },
    { name: 'The Red Tent', at: [60, 7.6, 0], async run(s, r) {
      r.mood('tent'); r.out.visible = false; r.tentIn.visible = true; r.tentL.userData.on = 1; r.jet.position.set(60.8, 0, 5.4); r.jet.rotation.y = Math.PI; r.jet.sit();
      s.music('tense'); s.speaker('bim', 'Bim', r.bim.head);
      await s.look([60, .8, 0], .6);
      s.run2(r.jet, [[60.9, 2.8]]).then(() => { r.jet.rotation.y = Math.PI; r.jet.sit(); }).catch(() => { });
      await s.walk(60, 4.6, { face: [60, .5, 0] });
      await s.read('It is dark in the tent. The drops stop here.');
      await s.look([60, 1.3, -2], .5);
      for (const v of [0, 1, 0]) { s.torch(!!v); await s.wait(.22); } r.mood('black'); r.tentL.userData.on = 0; r.dropsIn.visible = false;
      await s.wait(.7);
      await s.read('Click! The torch went off.');
      // two round lights open in the dark and come nearer
      r.darkEyes.position.set(60, 1.55, -2); r.darkEyes.visible = true; r.darkEyes.scale.set(1, .05, 1); s.sfx('gem', { vol: .6 }); await s.tween(.5, k => r.darkEyes.scale.y = .05 + .95 * k, 'back'); await s.wait(.5);
      for (let i = 0; i < 4; i++) { s.sfx('squeak', { at: r.darkEyes, rate: .8 + (i % 2) * .15 }); await s.move(r.darkEyes, { z: -2 + (i + 1) * .85 }, .55); await s.wait(.15); }
      await s.look(r.darkEyes, .3);
      await s.read('I see two lights. They are not lights. They are eyes!');
      await s.scare(() => {
        r.darkEyes.visible = false; r.bim.visible = true; r.bim.position.set(60, 0, 2.4); r.bim.rotation.y = 0; r.bim.spread = 1; r.bim.nose(1); r.bim.screen('happy');
        r.mood('spot'); r.beam.visible = r.pool.visible = true; r.spotL.userData.on = 1; s.sfx('horn'); s.sfx('bang_far');
        s.wait(.5).then(() => s.sfx('horn', { rate: 1.3 })).catch(() => { });
      }, { at: [60, 1.7, 2.4] });
      r.jet.position.set(61.5, 0, 3.0); s.turnTo(r.jet, r.bim);
      await s.look([60, 1.7, 2.4], .4); await s.wait(.2); s.snap('d');
      await s.read('Ella~: Eek! A clown!');
      s.torch(true); r.mood('spot'); r.bim.spread = 0; r.bim.screen('name'); s.sfx('bell_ding'); s.music('calm');
      await s.move(r.bim, { z: 1.95 }, .5); await s.look([60, 1.3, 1.95], .4); if (!s.fast) s.p.zoomTo = 1.5;
      await s.read('His tummy says I AM BIM.'); if (!s.fast) s.p.zoomTo = 1; await s.look([60, 1.45, 1.95], .4);
      s.word('robot', r.bim, 'robot', { yaw: .2, pitch: .05 });
      r.bim.wave = 1; s.sfx('boing', { vol: .6 }); await s.read('Bim is a *robot*.', 'Bim: Hello! I made the rides go. Did you have fun?'); r.bim.wave = 0;
      await s.read('Ella?: It was you, Bim! But why?');
      r.bim.screen('sad'); await s.read('Bim: The kids went home. No one came back.');
      await s.ask('Why is Bim sad?', ['No one came back', 'He is wet', 'He lost a hat']);
      // out of power
      s.sfx('power_down'); r.bim.screen('low'); r.spotL.userData.on = .35; r.beam.visible = r.pool.visible = false; r.mood('tent'); r.tentL.userData.on = 1;
      await s.move(r.bim, { z: 1.2 }, .8); await s.tween(1.6, k => { r.bim.power = 1 - .9 * k; }); r.bim.nose(0);
      await s.read('Bim: I am... so... tired...', 'Oh no! Bim is out of power!');
      await s.look([60, 1.2, 1.2], .5);
      await s.find({ goal: 'Get the big *battery*.', answer: 'battery', among: ['small', 'lamp'], ok: ['This is the big one. Click! It fits.'] });
      await s.walk(60, 4.3, { face: [60, 1.35, 1.2] });
      r.battery.visible = true; await s.move(r.battery, { x: 60, y: 1.5, z: 2.1, ry: TAU }, .8); await s.move(r.battery, { y: 1.0, z: 1.2, s: .5 }, .6, 'in'); r.battery.visible = false;
      s.sfx('lock_click'); s.sfx('power_up'); r.bim.nose(1); r.bim.screen('star'); r.spotL.userData.on = 1.1; r.mood('spot'); r.tentL.userData.on = 1.4;
      await s.tween(1.2, k => { r.bim.power = .1 + .9 * k; }); r.bim.spread = .7; s.sfx('boing'); await s.move(r.bim, { ry: TAU }, 1.1); r.bim.rotation.y = 0; r.bim.spread = 0; r.bim.screen('happy'); s.sfx('horn', { vol: .6 }); await s.move(r.bim, { z: 2.0 }, .6); await s.look([60, 1.4, 2.0], .4); await s.wait(.6);
      await s.cut(() => { s.place(.8, -2.6, .25); r.tentIn.visible = false; r.out.visible = true; r.spotL.userData.on = 0; r.tentL.userData.on = 0; r.beam.visible = r.pool.visible = false; r.mood('night'); r.bim.position.set(0, 0, -5.4); r.bim.rotation.y = .15; r.jet.position.set(-1.1, 0, -4.4); r.jet.rotation.y = .5; r.jet.sit(); });
    } },
    { name: 'Lights On!', at: [.8, -2.6, .25], async run(s, r) {
      r.tentIn.visible = false; r.out.visible = true; r.mood('night'); r.bim.visible = true; r.bim.power = 1; r.bim.nose(1); r.bim.screen('happy'); r.bim.position.set(0, 0, -5.4); r.bim.rotation.y = .15; r.jet.position.set(-1.1, 0, -4.4); r.jet.rotation.y = .5; r.jet.sit();
      s.w.open('gate'); r.leafL.rotation.y = 1.75; r.leafR.rotation.y = -1.75; r.lock.visible = false;
      r.lights(0); r.drops.visible = false;
      s.music('warm'); s.speaker('bim', 'Bim', r.bim.head);
      await s.look([0, 1.45, -5.4], .5);
      r.bim.wave = 1; r.bim.screen('star'); s.sfx('horn'); await s.read('Bim: Zoom! I feel good! Lights on!'); r.bim.wave = 0;
      // the lights race across the park
      r.bim.spread = 1; await s.look([-1.5, 3.6, -20], .8);
      const on = async (fn, rate, t = .42) => { fn(); s.sfx('bell_ding', { rate, vol: .6 }); await s.wait(t); };
      await on(() => { r.bulbs[1].set(1); r.posts[1].set(1); r.bulbs[0].set(1); r.gateBulbs.set(1); r.posts[0].set(1); }, .8);
      await on(() => { r.mgBulbs.forEach(b => b.set(1)); r.mgLamp.userData.on = 1; }, .95);
      await on(() => { r.bulbs[2].set(1); r.posts[2].set(1); r.bulbs[3].set(1); r.posts[3].set(1); }, 1.1);
      await on(() => { r.bulbs[4].set(1); r.posts[4].set(1); }, 1.25);
      await on(() => { r.wheelBulbs.forEach(b => b.set(1)); }, 1.4);
      await on(() => { r.bulbs[5].set(1); r.shipBulbs.set(1); r.tentBulbs.set(1); }, 1.6);
      s.sfx('power_up'); r.lit = true; r.party.visible = true; r.confetti.forEach(c => c.visible = true); r.partyLamps.forEach(l => l.userData.on = 1); r.mood('lit'); r.lights(1); r.spin.v = .9; r.wheelSpin = .22; r.shipAmp = .6; r.popping = 1; s.flash('#ffe8b0', .5, .5);
      if (!s.fast) { r.tune = s.loop('fair_music', { vol: .5 }); }
      r.bim.spread = 0; await s.wait(1.4);
      await s.look([-2.6, 2.2, -11], .9);
      await s.read('The wheel spins. The horses go up and down.');
      await s.order('Bim is happy now.');
      await s.look([4.6, 1.1, -7.6], .7);
      await s.find({ goal: 'Get the pink sweets.', answer: 'pink', among: ['bluesweets'], ok: ['These are pink *sweets*. Yum!'] });
      await s.match(['horse', 'duck', 'tent', 'robot']);
      await s.sequence(['a', 'b', 'c', 'd'], 'Tell the story. What came first?');
      await s.walk(.7, -2.4, { face: [0, 1.4, -5.4] }); r.bim.rotation.y = .2;
      r.bim.holding = 1; await s.read('Ella: I will tell the kids. They will come back!', 'Bim: Thank you, Ella! I have a gift for you.');
      r.bell.visible = true; r.bell.position.set(.35, 1.0, -4.9); s.sfx('bell_ring'); await s.move(r.bell, { x: .08, y: 1.08, z: -4.4 }, .9, 'back'); r.bim.holding = 0; r.bim.spread = .35;
      await s.look([.1, 1.25, -4.7], .6); await s.find({ goal: 'Get the gold *bell*.', answer: 'bell', among: [], ok: ['This is a *bell*. It has a tag. It says SCHOOL.', 'Ella!: Dot four is a school! Come on, Jet!'] });
      s.sfx('bell_ring'); await s.wobble(r.bell, .7, .04); r.bell.visible = false; r.bim.spread = 0;
      s.run2(r.jet, [[-.3, -3.2]], { face: 'ella' }).catch(() => { });
      await s.walk(.8, -1.6, { face: [0, 1.3, -5.4] }); r.bim.wave = 1; s.sfx('horn', { vol: .6 });
      await s.read('Ella: Bye bye, Bim!');
      await s.irisClose(1); r.tune?.stop();
      await s.finish('The end', 'Bim was alone in the park. Now the kids can come back to play!');
    } },
  ],
};
