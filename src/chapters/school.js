import * as K from '../kit.js';
import { wall, boards, tiles, ceiling } from '../world.js';
const { THREE, TAU, toon, box, cyl, cone, ball, lathe, tube, torus, shape, slab, mesh, glow, group, at, put, join, dark, light, rng } = K;
const PI = Math.PI;

export default {
  id: 'school', title: 'The School at Night', accent: '#7fe6b8',
  build(w, s) {
    const r = {};
    w.look({ fog: '#0e2c38', near: 11, far: 38, shade: '#2b5566', ambient: .2 });
    w.sky({ top: '#0a1c30', bottom: '#2f6f7a', stars: 200, moon: { az: -.9, el: .45, size: 10, color: '#eafff2' }, clouds: 4 });
    w.sun({ from: [-6, 10, 5], power: .5, color: '#bfe6ff' });

    // ---------- moonlight: glowing panes of light on floors and faint shafts in the air ----------
    const mPatch = toon({ transparent: true, opacity: .27, glow: 1 }), mBeam = toon({ transparent: true, opacity: .055, glow: 1, side: THREE.DoubleSide }); mPatch.depthWrite = mBeam.depthWrite = false;
    const quad = (p, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[1], p[2], p[0], p[2], p[3]].flat(), 3)); g.computeVertexNormals(); return K.paint(g, c); };
    const patches = [], beams = [];
    // window on a side wall at x, centred on z; the light falls towards dir (+1 = +x) and slants to -z
    const moonbeam = (x, z, dir, { len = 2.3, wd = 1, slant = 1.1, y0 = .9, y1 = 2.6 } = {}) => {
      const P = (u, v) => [x + dir * (.35 + u * len), .012, z + wd / 2 - v * wd - u * slant];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const u0 = i / 3 + .02, u1 = (i + 1) / 3 - .02, v0 = j / 2 + .03, v1 = (j + 1) / 2 - .03, q = [P(u0, v0), P(u0, v1), P(u1, v1), P(u1, v0)]; if (dir < 0) q.reverse(); patches.push(quad(q, '#bdf2e8')); }
      for (const v of [0, 1]) beams.push(quad([[x + dir * .12, y0, z + wd / 2 - v * wd], [x + dir * .12, y1, z + wd / 2 - v * wd], P(1, v), P(0, v)], '#c8fff0'));
    };
    const moonWindow = (x, z, dir, { wd = 1, h = 1.7, y = .9 } = {}) => { const pane = K.windowPane({ w: wd, h, sky: '#6fc0d8', frame: '#e9e0c0' }); pane.add(glow(put([ball(.15, '#f4ffe8', { sz: .1 }), ball(.012, '#fff', { x: .3, y: -.2, seg: 6, segy: 4 }), ball(.012, '#fff', { x: -.1, y: -.45, seg: 6, segy: 4 })], { x: -wd * .22, y: h * .74, z: -.01 }))); w.add(pane, x + dir * .12, y, z, dir * PI / 2); };
    const lining = (x0, y0, z0, x1, y1, z1, c) => box(x1 - x0, y1 - y0, z1 - z0, c, { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2 });
    // cream tile band along a wall face: from (x0,z0) to (x1,z1)
    const dado = (x0, z0, x1, z1, { c = '#e8dcb4', line = '#8c9a86', h = 1.0 } = {}) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), g = [box(L, h, .02, c, { x: L / 2 }), box(L, .07, .05, '#2f7a68', { x: L / 2, y: h }), box(L, .012, .026, line, { x: L / 2, y: h * .36 }), box(L, .012, .026, line, { x: L / 2, y: h * .68 }), box(L, .14, .05, '#27404a', { x: L / 2 })]; for (let x = .34; x < L; x += .34) g.push(box(.012, h, .026, line, { x })); return put(g, { x: x0, z: z0, ry: a }); };

    // ================= the long hall (corridor) =================
    const green = '#4f9a84', green2 = '#46907b';
    tiles(w, -1.8, -14, 1.8, 0, { c: '#d9d2ae', c2: '#41706c', size: .72 });
    wall(w, -1.8, -14, -1.8, 0, { h: 3.1, c: green, stripe: green2 }); wall(w, 1.8, -14, 1.8, 0, { h: 3.1, c: green, stripe: green2 }); wall(w, -1.8, 0, 1.8, 0, { h: 3.1, c: green });
    ceiling(w, -1.8, -14, 1.8, 0, { h: 3.05, c: '#2c5450' });
    w.add(mesh(dado(-1.71, 0, -1.71, -13.9), dado(1.71, -13.9, 1.71, -12), dado(1.71, -8.4, 1.71, 0), dado(-1.7, -.11, 1.7, -.11),
      [-2.6, -7, -11].map(z => box(3.6, .14, .22, '#203f42', { y: 2.9, z })), box(3.6, .1, .05, '#b5893f', { y: 2.5, z: -13.9 })));
    for (const z of [-2.2, -5.6, -9.8]) { moonWindow(-1.8, z, 1, {}); moonbeam(-1.8, z, 1); }
    // dark red lockers
    const lockerGeo = (c) => [box(.66, 1.9, .06, dark(c, .2)), box(.56, 1.72, .03, c, { y: .1, z: .035 }), [1.62, 1.54, 1.46, .42, .34, .26].map(y => box(.3, .026, .02, dark(c, .55), { y, z: .055 })), box(.05, .16, .03, '#c9a24a', { x: .2, y: .9, z: .06 }), box(.18, .09, .02, '#f3e3b8', { y: 1.26, z: .055 })];
    const lockRow = (x, z, ry) => put(lockerGeo('#8c3440'), { x, z, ry });
    w.add(mesh([-12.3, -13].map(z => lockRow(1.66, z, -PI / 2)), [-2.2, -2.9, -3.6, -4.3, -5, -5.7, -6.4, -7.1, -7.8].map(z => lockRow(1.66, z, -PI / 2)), [-7.2, -11.2, -11.9, -12.6].map(z => lockRow(-1.66, z, PI / 2))));
    w.solid(1.3, -8.4, 1.8, -1.8); w.solid(1.3, -13.4, 1.8, -12);
    // paper birds and children's drawings
    const bird = (c, o) => put([shape([[0, 0], [-.3, .16], [-.06, -.04]], .012, c), shape([[0, 0], [.26, .22], [.08, -.05]], .012, light(c, .25)), shape([[-.08, -.06], [.1, -.04], [.02, .03]], .016, c), shape([[.1, -.04], [.2, -.01], [.1, .02]], .014, '#f2c14e')], o);
    w.add(mesh([[-1.4, 2.55, -3.6, .2, '#f29ab0'], [-.7, 2.7, -4.3, -.3, '#f7e27a'], [1.1, 2.6, -6.4, .4, '#8fd4f0'], [.3, 2.75, -8.6, -.2, '#ffffff'], [-1.1, 2.6, -11.4, .1, '#f7a95a'], [1.2, 2.55, -2.6, -.4, '#b9e27a']].map(([x, y, z, rz, c]) => [bird(c, { x, y, z, rz: rz * .5, ry: rz, s: .85 }), box(.006, 3.02 - y, .006, '#cfd8d0', { x, y, z })])));
    const kidArt = (kind, W = .62, H = .48) => K.picture(W, H, (g, X, Y) => {
      g.fillStyle = '#fbf6e4'; g.fillRect(0, 0, X, Y); g.lineWidth = 6; g.lineCap = 'round';
      const C = (x, y, rr, c) => { g.fillStyle = c; g.beginPath(); g.arc(x * X, y * Y, rr * Y, 0, TAU); g.fill(); };
      g.fillStyle = '#8ccf6a'; g.fillRect(0, Y * .8, X, Y * .2);
      if (kind === 0) { C(.8, .22, .14, '#f7c531'); g.fillStyle = '#e8607a'; g.fillRect(X * .2, Y * .45, X * .34, Y * .36); g.fillStyle = '#6b5fc0'; g.beginPath(); g.moveTo(X * .15, Y * .45); g.lineTo(X * .37, Y * .18); g.lineTo(X * .59, Y * .45); g.fill(); }
      else if (kind === 1) { g.strokeStyle = '#7a4a2c'; g.beginPath(); g.moveTo(X * .5, Y * .82); g.lineTo(X * .5, Y * .4); g.stroke(); for (let i = 0; i < 6; i++) C(.5 + Math.cos(i) * .14, .32 + Math.sin(i) * .14, .13, i % 2 ? '#e8485b' : '#f7a93a'); C(.5, .32, .1, '#f7e27a'); }
      else { C(.5, .5, .24, '#8a63c8'); C(.42, .45, .04, '#fff'); C(.58, .45, .04, '#fff'); g.strokeStyle = '#2a2145'; g.beginPath(); g.arc(X * .5, Y * .55, Y * .1, .3, 2.8); g.stroke(); }
    }, { px: 200 });
    [[-1.68, 1.75, -3.9, PI / 2, 0], [-1.68, 1.8, -11.9, PI / 2, 1], [1.68, 2.3, -4.2, -PI / 2, 2], [-1.68, 1.7, -.95, PI / 2, 2]].forEach(([x, y, z, ry, k]) => w.add(kidArt(k), x, y, z, ry));

    // the bag on its hook
    const bagGeo = () => [box(.56, .56, .26, '#e02f3d', { y: .02, taper: .84 }), ball(.235, '#e02f3d', { y: .54, sy: .6, sz: .55 }), box(.4, .28, .09, '#b81f30', { y: .06, z: .15 }), box(.42, .06, .1, '#f2c14e', { y: .32, z: .16 }), box(.5, .26, .05, '#f4525c', { y: .46, z: .14 }), [-1, 1].map(a => [box(.07, .14, .03, '#2a2145', { x: a * .13, y: .36, z: .185 }), box(.09, .06, .04, '#f2c14e', { x: a * .13, y: .4, z: .19 }), tube([[a * .2, .62, -.06], [a * .34, .45, -.08], [a * .33, .15, -.06], [a * .24, .06, -.03]], .028, '#7d1a28')]), torus(.09, .025, '#7d1a28', { y: .7, arc: PI })];
    r.bag = w.add(mesh(bagGeo()), -1.45, .82, -4.1, PI / 2);
    w.add(mesh(box(.04, .12, .12, '#c9a24a', { x: -1.69, y: 1.53, z: -4.1 }), tube([[-1.68, 1.58, -4.1], [-1.5, 1.57, -4.1], [-1.46, 1.66, -4.1]], .022, '#c9a24a')));
    // one yellow welly
    const bootGeo = () => [lathe([[0, .1], [.14, .1], [.13, .25], [.135, .4], [.16, .58], [.165, .6], [.14, .6], [0, .56]], '#ffd21f', { z: -.06 }), ball(.14, '#ffd21f', { y: .13, z: .07, sz: 1.55, sy: .8 }), ball(.15, '#c98a12', { y: .05, z: .055, sz: 1.55, sy: .33 }), torus(.152, .022, '#e0a012', { y: .59, z: -.06, rx: PI / 2 }), box(.03, .2, .03, '#fff2a8', { x: -.09, y: .28, z: .065 })];
    r.boot = w.add(mesh(bootGeo()), -.95, 0, -6.4, 1.1); r.boot.scale.setScalar(1.15); w.post(-1.2, -6.4, .3);
    // the round school clock
    const clockFace = (R) => { const face = K.picture(R * 2, R * 2, (g, W) => { const c = W / 2; g.fillStyle = '#fbf6e4'; g.beginPath(); g.arc(c, c, c - 2, 0, TAU); g.fill(); g.fillStyle = '#1c1433'; g.font = `700 ${W * .1}px ${K.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) g.fillText(i, c + Math.sin(i * PI / 6) * c * .76, c - Math.cos(i * PI / 6) * c * .76); }, { px: 512, transparent: true, glow: .3 });
      const hand = (l, t, c, a) => { const g = group(mesh(box(t, l, .014, c, { y: -t }), cone(t * 1.3, t * 2.6, c, { y: l - t, sz: .2 }))); g.rotation.z = -a; g.position.z = .03; return g; };
      const h = hand(R * .46, R * .1, '#1c1433', 2.83 * PI / 6), m = hand(R * .72, R * .07, '#c23b3b', 10 * PI / 6); m.position.z = .045;
      const o = group(mesh(cyl(R * 1.18, R * 1.18, .06, '#c9a24a', { mid: true, rx: PI / 2, z: -.04, seg: 32 }), torus(R * 1.07, R * .11, '#e6c264', { seg: 36 }), ball(R * .07, '#c9a24a', { z: .055 })), face, h, m); o.h = h; o.m = m; return o; };
    r.clock = w.add(clockFace(.34), -1.65, 2.0, -8, PI / 2);
    // three lockers to choose from
    const locker = (c) => { const d = dark(c, .6); const body = mesh(box(.72, 2.0, .04, d, { z: -.2 }), [-1, 1].map(a => box(.05, 2.0, .42, c, { x: a * .36 })), box(.76, .06, .46, c, { y: 1.98 }), box(.76, .08, .46, c), box(.68, .04, .4, dark(c, .4), { y: 1.35 }));
      const leaf = group(mesh(box(.68, 1.9, .05, light(c, .05), { x: .34, y: .07 }), box(.56, 1.78, .06, c, { x: .34, y: .13 }), [1.72, 1.63, 1.54, .46, .37, .28].map(y => box(.36, .034, .08, d, { x: .34, y })), box(.07, .2, .08, '#e6c264', { x: .57, y: .92 }), ball(.045, '#e6c264', { x: .57, y: 1.0, z: .06 }), box(.22, .12, .075, '#fbf6e4', { x: .34, y: 1.2 }))); leaf.position.set(-.34, 0, .21); const o = group(body, leaf); o.leaf = leaf; return o; };
    r.lockR = w.add(locker('#d6303c'), 1.5, 0, -9.2, -PI / 2); r.lockG = w.add(locker('#2fae58'), 1.5, 0, -10.05, -PI / 2); r.lockB = w.add(locker('#2f6fd8'), 1.5, 0, -10.9, -PI / 2); w.solid(1.25, -11.3, 1.8, -8.8);
    // the mop (a mop with hair and a face) and the balls
    const mopGeo = () => { const q = rng(7), g = [cyl(.028, .028, 1.15, '#b07a45'), cyl(.1, .14, .12, '#c23b3b', { y: 1.08 }), ball(.19, '#efe6c6', { y: 1.3, sy: .9 })]; for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, k = Math.sin(a) > .5 ? .2 : .52 + q() * .14, x = Math.cos(a), z = Math.sin(a); g.push(tube([[x * .03, 1.5, z * .03], [x * .2, 1.45, z * .2], [x * .27, 1.45 - k * .4, z * .27], [x * (.25 + q() * .1), 1.45 - k, z * (.25 + q() * .1)]], .03, i % 3 ? '#f4e7b0' : '#e2c878', { seg: 7, seg2: 5 })); } for (let i = -2; i <= 2; i++) g.push(tube([[i * .05, 1.5, .02], [i * .07, 1.47, .15], [i * .085, 1.38 - Math.abs(i) * .015, .22]], .032, '#f4e7b0', { seg: 6, seg2: 5 })); g.push([-1, 1].map(a => [ball(.055, '#ffffff', { x: a * .075, y: 1.27, z: .175, sz: .6 }), ball(.027, '#1c1433', { x: a * .068, y: 1.265, z: .215, sz: .5 })]), ball(.04, '#e2866a', { y: 1.2, z: .19, sy: .7 })); return g; };
    r.mop = w.add(mesh(mopGeo()), 1.55, 0, -10.05, -PI / 2); r.mop.visible = false; r.mop.scale.setScalar(1.05);
    r.balls = [['#e8483c', .17], ['#f7a93a', .14], ['#3f8fe0', .15], ['#f7e24a', .12], ['#a85fd0', .13]].map(([c, R]) => { const b = w.add(mesh(ball(R, c, { y: 0 }), torus(R * .99, R * .09, '#fbf6e4', { rx: 1.2 })), 1.55, 1.4, -10.05); b.R = R * 1.25; b.scale.setScalar(1.25); b.visible = false; return b; });
    r.toClassDoor = w.add(K.door({ w: 1.3, h: 2.25, c: '#2f7a68', window: true }), 0, 0, -14); r.toClassDoor.userData.leaf.rotation.y = 1.75; w.gate('class', -.8, -14.3, .8, -13.7);  w.open('class');
    w.add(K.sign('CLASS', { w: .9, h: .34 }), 0, 2.62, -13.88);
    w.lamp(0, 2.6, -3.5, { color: '#bff0d8', power: .8, dist: 7 }); w.lamp(0, 2.6, -10.5, { color: '#ffe0a0', power: .9, dist: 7, flicker: .1 });
    w.add(group([-3.5, -10.5].map(z => [mesh(cyl(.012, .012, .3, '#203f42', { y: 2.72, z }), cone(.24, .16, '#b5893f', { y: 2.6, z })), glow(ball(.09, '#ffe9b0', { y: 2.59, z }))]).flat()), 0, 0, 0);

    // ================= the class =================
    const cw = '#c9b06a', cw2 = '#bfa45e';
    boards(w, -4.5, -23, 4.5, -14, { c: '#8a5f42', c2: '#74503a', along: 'z' });
    wall(w, -4.5, -14, -1.8, -14, { h: 3.3, c: cw, stripe: cw2 }); wall(w, 1.8, -14, 4.5, -14, { h: 3.3, c: cw, stripe: cw2 }); wall(w, -1.8, -14, 1.8, -14, { h: 3.3, c: cw, holes: [{ at: 1.8, w: 1.3, h: 2.25 }] });
    w.add(mesh(lining(-1.8, 0, -13.93, -.66, 3.1, -13.9, green), lining(.66, 0, -13.93, 1.8, 3.1, -13.9, green), lining(-.66, 2.26, -13.93, .66, 3.1, -13.9, green), dado(-1.7, -13.88, -.72, -13.88), dado(.72, -13.88, 1.7, -13.88)));
    wall(w, -4.5, -23, -4.5, -14, { h: 3.3, c: cw, stripe: cw2 }); wall(w, 4.5, -23, 4.5, -14, { h: 3.3, c: cw, stripe: cw2 });
    wall(w, -4.5, -23, 4.5, -23, { h: 3.6, c: cw, holes: [{ at: 7.9, w: 1.3, h: 2.25 }] });
    ceiling(w, -4.5, -23, 4.5, -14, { h: 3.3, c: '#4a5a4a' });
    w.add(mesh(dado(-4.41, -14.1, -4.41, -22.9, { c: '#7d9c7a', line: '#5c7a60' }), dado(4.41, -22.9, 4.41, -14.1, { c: '#7d9c7a', line: '#5c7a60' }), dado(-4.4, -22.89, 2.68, -22.89, { c: '#7d9c7a', line: '#5c7a60', h: .7 }), dado(4.12, -22.89, 4.4, -22.89, { c: '#7d9c7a', line: '#5c7a60', h: .7 })));
    for (const z of [-16.6, -20.4]) { moonWindow(-4.5, z, 1, { wd: 1.2 }); moonbeam(-4.5, z, 1, { len: 3, wd: 1.2 }); }
    // the blackboard
    w.add(mesh(box(4.75, 1.85, .08, '#8a5638', { mid: true, y: 2.06 }), box(4.5, 1.62, .1, '#20594a', { mid: true, y: 2.06 }), box(4.5, .07, .22, '#8a5638', { y: 1.17, z: .06 }), box(.16, .05, .06, '#fbf6e4', { x: 1.5, y: 1.24, z: .1 }), box(.12, .05, .06, '#f29ab0', { x: 1.7, y: 1.24, z: .1 }), box(.34, .1, .14, '#c23b3b', { x: -1.7, y: 1.24, z: .1 })), -.6, 0, -22.87);
    const BW = 4.3, BH = 1.54, chalkFont = K.FONT;
    const bt = K.canvasTex(1075, 385, g => g), bm = toon({ map: bt, transparent: true, glow: .9 }); bm.depthWrite = false;
    r.board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), bm); r.board.renderOrder = 4; r.board.userData.noSticker = true; w.add(r.board, -.6, 2.06, -22.8);
    const catStrokes = () => { const S = [], arc = (x, y, rx, ry, a0, a1, n = 24) => S.push(Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; })), L = (...p) => S.push(p);
      arc(0, -20, 62, 52, 0, TAU); L([-55, -45], [-58, -103], [-20, -69]); L([20, -69], [58, -103], [55, -45]); arc(-22, -30, 6, 9, 0, TAU, 10); arc(22, -30, 6, 9, 0, TAU, 10); L([-7, -10], [7, -10], [0, -1], [-7, -10]); arc(-10, 0, 10, 9, 0, PI, 8); arc(10, 0, 10, 9, 0, PI, 8);
      for (const d of [-1, 1]) { L([d * 35, -8], [d * 110, -22]); L([d * 36, 4], [d * 112, 6]); L([d * 34, 15], [d * 104, 34]); } arc(0, 75, 55, 45, -PI * .35, PI * 1.35); arc(78, 70, 35, 40, PI * .6, -PI * .55); return S; };
    const drawCat = (g, cx, cy, k, sc) => { const S = catStrokes(), total = S.reduce((n, p) => n + p.length - 1, 0); let left = total * k; g.strokeStyle = '#fbfff2'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; let tip = null; for (const p of S) { if (left <= 0) break; g.beginPath(); g.moveTo(cx + p[0][0] * sc, cy + p[0][1] * sc); for (let i = 1; i < p.length && left > 0; i++, left--) { g.lineTo(cx + p[i][0] * sc, cy + p[i][1] * sc); tip = [cx + p[i][0] * sc, cy + p[i][1] * sc]; } g.stroke(); } return tip; };
    // show(lines, letters shown, cat part 0..1); returns where the chalk is (canvas pixels)
    const boardShow = (text, n = 999, cat = null) => { const { g, c } = bt.userData; g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#fbfff2'; g.textBaseline = 'middle'; g.textAlign = 'left'; let tip = null; const fs = cat == null ? 150 : 100; g.font = `700 ${fs}px ${chalkFont}`; let k = 0; const cx = cat == null ? c.width / 2 : c.width * .34;
      const lines = text ? text.split('\n') : []; lines.forEach((l, i) => { let x = cx - g.measureText(l).width / 2; const y = c.height / 2 + (i - (lines.length - 1) / 2) * fs * 1.15; for (const ch of l) { if (k++ >= n) return; g.save(); g.translate(x, y); g.rotate(Math.sin(k * 12.9) * .05); g.fillText(ch, 0, 0); g.restore(); x += g.measureText(ch).width; tip = [x, y]; } });
      if (cat) tip = drawCat(g, c.width * .8, c.height * .47, cat, 1.3) || tip; bt.needsUpdate = true; return tip && [(tip[0] / c.width - .5) * BW - .6, 2.06 - (tip[1] / c.height - .5) * BH]; };
    r.boardShow = boardShow; boardShow('');
    r.catPic = group(mesh(box(.9, .8, .04, '#20594a', { mid: true })), at(K.picture(.84, .74, (g, W, h) => { g.fillStyle = '#20594a'; g.fillRect(0, 0, W, h); drawCat(g, W / 2, h * .5, 1, W / 260); }, { glow: .7 }), 0, 0, .03));
    // the chalk: writes on the board, then floats
    const chalkGeo = () => [cyl(.06, .072, .44, '#ffffff', { mid: true, seg: 9 }), cyl(.061, .061, .04, '#d8e4e8', { mid: true, y: .08, seg: 9 })];
    r.chalk = group(mesh(chalkGeo())); w.add(r.chalk); r.chalk.position.set(1.7, 1.26, -22.72); r.chalk.rotation.z = PI / 2;
    r.chalkFloat = false; w.tick((dt, t) => { if (r.chalkFloat) { r.chalk.position.y = 1.32 + Math.sin(t * 2.2) * .07; r.chalk.rotation.z = .35 + Math.sin(t * 1.3) * .2; } });
    // the gold star that flies off the board
    r.boardStar = w.add(glow(K.star(.3, .08, '#ffd21f'), K.star(.17, .1, '#fff09a')), .6, 2, -22.6); r.boardStar.visible = false;
    w.tick((dt, t) => { if (r.boardStar.visible) r.boardStar.rotation.y = Math.sin(t * 2) * .5; });
    // desks
    const deskGeo = (c = '#b9773f') => [box(1, .08, .68, c, { y: .68 }), box(.9, .14, .58, dark(c, .25), { y: .54 }), [-1, 1].flatMap(a => [-1, 1].map(b => box(.07, .68, .07, '#3b4a58', { x: a * .42, z: b * .27 }))), box(.46, .07, .4, dark(c, .1), { y: .4, z: .52 }), box(.46, .34, .05, dark(c, .1), { y: .55, z: .72 }), [-1, 1].map(a => box(.05, .75, .05, '#3b4a58', { x: a * .2, z: .72 }))];
    const appleGeo = () => [ball(.17, '#e3262f', { y: .16, sy: .95 }), ball(.11, '#e3262f', { x: -.07, y: .18 }), ball(.11, '#e3262f', { x: .07, y: .18 }), ball(.04, '#ff9a8a', { x: -.09, y: .24, z: .13, sz: .4 }), tube([[0, .28, 0], [.01, .36, 0], [.05, .41, 0]], .016, '#6b3f2e'), ball(.07, '#54b83a', { x: .11, y: .37, sy: .28, sz: .6, rz: .45 })];
    const bookFlat = () => [box(.52, .04, .4, '#3457b8'), box(.49, .09, .37, '#fbf6e4', { x: .01, y: .04 }), box(.52, .04, .4, '#3457b8', { y: .13 }), box(.05, .17, .4, '#27408c', { x: -.255 }), box(.3, .006, .14, '#f2c14e', { y: .17 })];
    const penGeo = () => put([cyl(.045, .045, .42, '#7a3fb0', { mid: true }), cyl(.05, .05, .2, '#9a5fd0', { mid: true, y: .2 }), cone(.045, .13, '#e6c264', { y: -.34, rx: PI, mid: true }), cyl(.052, .052, .035, '#e6c264', { mid: true, y: .11 }), box(.022, .18, .02, '#e6c264', { mid: true, y: .22, z: .058 }), ball(.048, '#e6c264', { y: .31, sy: .6 })], { y: .06, rz: 1.25, ry: .35 });
    const deskWith = (item, o) => { const top = group(mesh(put(item, o || {}))); top.position.y = .76; const d = group(mesh(deskGeo()), top); d.item = top; return d; };
    r.deskBook = w.add(deskWith(bookFlat(), { ry: .2 }), -1.9, 0, -18.5); r.deskApple = w.add(deskWith(appleGeo(), { s: 1 }), 0, 0, -18.5); r.deskPen = w.add(deskWith(penGeo(), { s: 1.15 }), 1.9, 0, -18.5);
    for (const x of [-1.9, 0, 1.9]) w.solid(x - .5, -18.85, x + .5, -17.75);
    w.add(mesh([[-3.3, -16.2], [3.3, -16.2], [-3.3, -18.6], [3.4, -18.6]].map(([x, z]) => put(deskGeo('#a5693a'), { x, z })))); for (const [x, z] of [[-3.3, -16.2], [3.3, -16.2], [-3.3, -18.6], [3.4, -18.6]]) w.solid(x - .5, z - .35, x + .5, z + .75);
    // teacher's desk and the big register book
    w.add(mesh(box(1.5, .1, .8, '#6b3f2e', { y: .74 }), box(1.38, .74, .68, '#8a5638'), [-.35, .35].map(x => [box(.5, .2, .02, '#a86f46', { x, y: .4, z: .35 }), ball(.035, '#e6c264', { x, y: .5, z: .37 })]), box(.16, .2, .16, '#4f9fd8', { x: -.6, y: .84, z: -.1 })), -3.1, 0, -21.3, .35); w.solid(-4, -21.9, -2.2, -20.7);
    const pageTex = (word, side) => K.picture(.46, .58, (g, W, h) => { g.fillStyle = '#fbf2d6'; g.fillRect(0, 0, W, h); g.fillStyle = '#1c1433'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${W * .34}px ${K.FONT}`; g.fillText(word, W / 2, h * .24); g.strokeStyle = '#9ab0b8'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(W * .12, h * (.46 + i * .085)); g.lineTo(W * (.88 - (i % 3) * .08), h * (.46 + i * .085)); g.stroke(); } if (side) { g.fillStyle = '#c23b3b'; g.fillRect(W * .8, h * .88, W * .1, h * .12); } }, { px: 420, glow: .25 });
    const openBook = group(mesh(box(1.04, .68, .06, '#7a2f8c', { mid: true, z: -.05 }), box(.05, .62, .05, '#d9b25a', { mid: true, z: -.005 }), [-1, 1].map(a => box(.48, .6, .04, '#e6dcc0', { mid: true, x: a * .24, z: -.02 }))), at(pageTex('MISS', 0), -.245, 0, .005), at(pageTex('MOSS', 1), .245, 0, .005));
    const flip = group(at(new THREE.Mesh(new THREE.PlaneGeometry(.45, .56), toon({ color: '#fff8e4', vertexColors: false, side: THREE.DoubleSide, glow: .3 })), .225, 0, 0)); flip.position.z = .02; flip.visible = false; openBook.add(flip); r.flip = flip;
    openBook.position.set(0, 1.14, .1); openBook.rotation.x = -.32; r.book = group(openBook, mesh(box(.5, .06, .3, '#6b3f2e', { y: .83 }))); w.add(r.book, -3.05, 0, -21.15, .35);
    // globe
    const globeSphere = () => { const g = [ball(.3, '#2f86d8', { seg: 24, segy: 18 })]; const q = rng(12); for (const [la, lo, k] of [[.5, 0, 1.2], [.2, .5, .9], [-.4, .3, 1], [.6, 2.2, 1.3], [-.1, 2.6, 1.1], [-.7, 2, .8], [.3, 4.1, 1.2], [-.3, 4.5, .9], [.8, 4.8, .8], [-.5, 5.6, .7]]) for (let i = 0; i < 4; i++) { const a = la + (q() - .5) * .45, b = lo + (q() - .5) * .5, R = .272; g.push(ball(.075 * k * (.6 + q() * .5), i % 3 ? '#4fc04a' : '#8fd05a', { x: Math.cos(a) * Math.sin(b) * R, y: Math.sin(a) * R, z: Math.cos(a) * Math.cos(b) * R, seg: 8, segy: 6 })); } return g; };
    const globeStand = () => [cyl(.2, .26, .06, '#c9a24a'), cyl(.035, .05, .2, '#c9a24a', { y: .05 }), torus(.34, .022, '#e6c264', { y: .59, arc: PI * 1.15, rz: PI * .92 })];
    r.globeBall = at(mesh(globeSphere()), 0, .59, 0); r.globeBall.rotation.z = .3; r.globe = group(at(group(mesh(globeStand()), r.globeBall), 0, .68, 0), mesh(box(.6, .07, .6, '#6b3f2e', { y: .61 }), cyl(.05, .07, .62, '#6b3f2e'), cyl(.24, .26, .05, '#6b3f2e'))); w.add(r.globe, 3.6, 0, -20.4); w.post(3.6, -20.4, .4);
    r.spinG = .2; w.tick(dt => { r.globeBall.rotation.y += dt * r.spinG; });
    w.add(K.sign('a b c', { w: 1.1, h: .42, bg: '#fbf6e4' }), -4.38, 2.55, -18.5, PI / 2); w.add(kidArt(1), 4.38, 1.7, -17, -PI / 2); w.add(kidArt(0), 4.38, 1.75, -18.2, -PI / 2); w.add(kidArt(2), 4.38, 1.68, -19.4, -PI / 2);
    r.classClock = w.add(clockFace(.22), 3.4, 2.8, -22.85);
    // the lab door has a real window in it
    const glassDoor = (c) => { const W = 1.26, H = 2.22, hw = .34, y0 = 1.02, y1 = 1.82; const leaf = group(mesh(box(W, y0, .08, c, { x: W / 2 }), box(W, H - y1, .08, c, { x: W / 2, y: y1 }), box(W / 2 - hw, y1 - y0, .08, c, { x: (W / 2 - hw) / 2, y: y0 }), box(W / 2 - hw, y1 - y0, .08, c, { x: W - (W / 2 - hw) / 2, y: y0 }), [y0, y1].map(y => box(hw * 2 + .1, .05, .11, '#e6c264', { x: W / 2, y: y - .025 })), [-1, 1].map(a => box(.05, y1 - y0, .11, '#e6c264', { x: W / 2 + a * hw, y: y0 })), box(W * .6, .55, .11, dark(c, .2), { x: W / 2, y: .22 }), ball(.06, '#f2c14e', { x: W - .14, y: .92, z: .09 }), ball(.06, '#f2c14e', { x: W - .14, y: .92, z: -.09 })));
      const pane = new THREE.Mesh(K.join(box(hw * 2, y1 - y0, .012, '#a9e8e0', { x: W / 2, y: y0 })), toon({ transparent: true, opacity: .2, glow: 1 })); pane.material.depthWrite = false; leaf.add(pane); leaf.position.x = -W / 2; const g = group(mesh(box(.12, H + .1, .24, '#6b3f2e', { x: -W / 2 - .07 }), box(.12, H + .1, .24, '#6b3f2e', { x: W / 2 + .07 }), box(W + .4, .14, .28, '#6b3f2e', { y: H + .02 })), leaf); g.userData.leaf = leaf; return g; };
    r.labDoor = w.add(glassDoor('#2f7a8c'), 3.4, 0, -23); w.gate('lab', 2.7, -23.3, 4.1, -22.7);
    w.add(K.sign('LAB', { w: .7, h: .3 }), 3.4, 2.47, -22.88);
    // the pale shape that goes past the window
    r.shade = w.add(group(K.ghost(ball(.23, '#c8ffe4', { y: .2 }), ball(.14, '#c8ffe4', { x: -.15, y: .36 }), lathe([[0, -.75], [.2, -.45], [.26, -.15], [.12, .05]], '#c8ffe4')), glow([-1, 1].map(a => ball(.035, '#1c4a44', { x: a * .08, y: .22, z: .22, sz: .4, sy: 1.4 })))), 2.3, 1.3, -23.6); r.shade.visible = false;
    w.lamp(-2, 2.8, -17, { color: '#ffdc98', power: 1, dist: 8 }); w.lamp(.6, 2.7, -21, { color: '#d8fff0', power: .9, dist: 7 });

    // ================= the lab =================
    const lw = '#4f8fa8', lw2 = '#4885a0';
    tiles(w, .5, -31, 8.5, -23, { c: '#cfe4dc', c2: '#8fb8bc', size: .8 });
    wall(w, 4.5, -23, 8.5, -23, { h: 3.3, c: lw }); wall(w, 8.5, -31, 8.5, -23, { h: 3.3, c: lw, stripe: lw2 }); wall(w, .5, -31, 8.5, -31, { h: 3.3, c: lw, stripe: lw2 });
    wall(w, .5, -33, .5, -23, { h: 3.6, c: lw, holes: [{ at: 6.5, w: 1.3, h: 2.25 }] });
    w.add(mesh(lining(.6, 0, -23.12, 2.68, 3.2, -23.09, lw), lining(4.12, 0, -23.12, 4.5, 3.2, -23.09, lw), lining(2.68, 2.3, -23.12, 4.12, 3.2, -23.09, lw), dado(.62, -30.9, 8.4, -30.9, { c: '#dfeee6' }), dado(8.4, -30.9, 8.4, -23.1, { c: '#dfeee6' }), dado(.61, -23.1, .61, -25.78, { c: '#dfeee6' }), dado(.61, -27.22, .61, -30.9, { c: '#dfeee6' })));
    ceiling(w, .5, -31, 8.5, -23, { h: 3.25, c: '#2c4a5a' });
    // shelves of glowing jars
    const shelfG = [], glowG = [], qq = rng(21), jarCols = ['#7dff8a', '#ff7ac8', '#6fd8ff', '#ffd25e', '#b98cff'];
    for (const [x, y] of [[1.9, 1.9], [3.9, 1.9], [6, 1.9], [1.9, 2.45], [6, 2.45], [3.9, 2.45]]) { shelfG.push(box(1.6, .06, .26, '#6b3f2e', { x, y, z: -30.78 })); for (let i = 0; i < 4; i++) { const R = .07 + qq() * .05, h = .16 + qq() * .2, c = jarCols[qq() * 5 | 0], X = x - .6 + i * .4; glowG.push(cyl(R, R, h, c, { x: X, y: y + .06, z: -30.76, seg: 9 })); shelfG.push(cyl(R * .7, R * .7, .05, '#c9a24a', { x: X, y: y + .06 + h, z: -30.76, seg: 9 })); } }
    w.add(mesh(shelfG)); w.add(glow(glowG));
    const bench = (x, z, W = 1.3) => [box(W, .09, .75, '#f0ead2', { x, y: .75, z }), box(W - .14, .66, .62, '#2f6f7a', { x, y: .09, z }), box(W - .06, .09, .68, '#27404a', { x, z }), [-.25, .25].map(a => box(.06, .14, .03, '#e6c264', { x: x + a * W, y: .5, z: z + .33 }))];
    w.add(mesh(bench(2.2, -29.4), bench(4.5, -29.6, 1.6), bench(6.9, -29.4))); w.solid(1.5, -30, 2.9, -29); w.solid(3.65, -30.2, 5.35, -29.2); w.solid(6.2, -30, 7.6, -29);
    // bubbling tubes on the side
    w.add(mesh(box(.6, .8, 1.6, '#2f6f7a', { x: 8.05, z: -28.6 }), box(.7, .08, 1.7, '#f0ead2', { x: 8.05, y: .8, z: -28.6 }), [-29.2, -28.6, -28].map(z => cyl(.04, .04, .06, '#c9a24a', { x: 8, y: 1.55, z })), tube([[8, 1.4, -29.2], [8, 1.75, -28.9], [8, 1.35, -28.6], [8, 1.8, -28.3], [8, 1.4, -28]], .022, '#cfeef0'))); w.solid(7.7, -29.5, 8.5, -27.7);
    const tubes = [[-29.2, '#ff7ac8'], [-28.6, '#7dff8a'], [-28, '#6fd8ff']].map(([z, c]) => { w.add(glow(cyl(.085, .085, .5, c, { x: 8, y: .9, z }), ball(.085, c, { x: 8, y: .93, z }))); return w.add(glow([0, 1, 2].map(i => ball(.035 - i * .006, light(c, .6), { y: i * .12, x: (i % 2) * .03 - .015, seg: 7, segy: 5 }))), 7.93, 1.4, z); });
    w.tick((dt, t) => tubes.forEach((b, i) => { b.position.y = 1.35 + ((t * .22 + i * .37) % 1) * .2; }));
    // the jar of green goo
    const jarSolid = () => [cyl(.29, .29, .05, '#cfeee4', { y: 0 }), torus(.29, .02, '#eafff8', { y: .05, rx: PI / 2 }), torus(.29, .016, '#eafff8', { y: .56, rx: PI / 2 }), torus(.2, .024, '#eafff8', { y: .68, rx: PI / 2 }), cyl(.22, .22, .11, '#c9a24a', { y: .69 }), ball(.07, '#e6c264', { y: .82 }), [-1, 1].map(a => box(.025, .46, .025, '#ffffff', { x: -.2, z: .2 + a * .012, y: .08 }))];
    const goo = () => [cyl(.26, .26, .4, '#35e04a', { y: .05 }), ball(.09, '#8dff6a', { x: -.1, y: .45, sy: .5 }), ball(.11, '#8dff6a', { x: .09, y: .44, z: .05, sy: .5 })];
    const glassMat = toon({ transparent: true, opacity: .2, glow: 1 }); glassMat.depthWrite = false;
    const jarGlass = new THREE.Mesh(K.join(lathe([[.29, .02], [.29, .56], [.2, .66], [.2, .7]], '#bff8ee', { seg: 24 })), glassMat); jarGlass.userData.noSticker = true; jarGlass.renderOrder = 6;
    const bubbles = [0, 1, 2, 3].map(i => glow(ball(.035 + (i % 2) * .018, '#e6ffd0', { seg: 8, segy: 6 })));
    r.jar = group(mesh(jarSolid()), glow(goo()), jarGlass, ...bubbles); w.add(r.jar, 2.2, .84, -29.3);
    w.tick((dt, t) => bubbles.forEach((b, i) => { const k = (t * (.3 + i * .08) + i * .29) % 1; b.position.set(Math.sin(i * 2.3 + t) * .13, .1 + k * .38, .2); }));
    w.lamp(2.2, 1.4, -28.6, { color: '#6dff7a', power: .9, dist: 3.5 });
    // the snake tank
    const snakePts = []; for (let i = 0; i <= 34; i++) { const k = i / 34, a = k * TAU * 1.7 + 1.2, R = .36 - k * .14; snakePts.push([Math.cos(a) * R * 1.45, .09 + k * .2, Math.sin(a) * R * .6]); }
    const snakeBody = () => [tube(snakePts, .065, '#4fc23a', { seg: 90, seg2: 9 }), snakePts.filter((p, i) => i % 2).map(p => ball(.04, '#ffd83a', { x: p[0], y: p[1] + .048, z: p[2], sy: .45, seg: 8, segy: 6 }))];
    const headEnd = snakePts.at(-1);
    const snakeHeadGeo = () => [tube([[0, -.19, 0], [0, 0, 0], [.03, .14, .03], [0, .28, .08]], .058, '#4fc23a'), ball(.11, '#4fc23a', { y: .33, z: .12, sz: 1.3, sy: .78 }), [-1, 1].map(a => [ball(.045, '#ffffff', { x: a * .065, y: .38, z: .2 }), ball(.022, '#1c1433', { x: a * .07, y: .385, z: .24 })]), box(.13, .008, .02, '#1c5c24', { y: .3, z: .245 })];
    const tongue = group(mesh(box(.022, .008, .13, '#e8283c', { z: .06 }), [-1, 1].map(a => box(.016, .008, .07, '#e8283c', { x: a * .02, z: .14, ry: a * .55 })))); tongue.position.set(0, .29, .25);
    const sHead = group(mesh(snakeHeadGeo()), tongue); sHead.position.set(headEnd[0], headEnd[1], headEnd[2]);
    const tankGlass = new THREE.Mesh(K.join(box(1.3, .68, .66, '#bff8ee', { y: .07 })), glassMat); tankGlass.userData.noSticker = true; tankGlass.renderOrder = 6;
    r.snake = group(mesh(box(1.36, .07, .72, '#27404a'), box(1.22, .02, .58, '#d9b878', { y: .07 }), [-1, 1].flatMap(a => [-1, 1].map(b => box(.035, .7, .035, '#c9a24a', { x: a * .66, z: b * .33, y: .05 }))), [-1, 1].map(b => [box(1.36, .045, .045, '#c9a24a', { y: .74, z: b * .33 }), box(.045, .045, .7, '#c9a24a', { y: .74, x: b * .66 })])), group(mesh(snakeBody(), ball(.065, '#4fc23a', { x: snakePts[0][0], y: snakePts[0][1], z: snakePts[0][2], sx: 1.8 })), sHead), tankGlass); w.add(r.snake, 4.5, .84, -29.55);
    r.tongue = tongue; r.sHead = sHead; w.tick((dt, t) => { sHead.rotation.y = Math.sin(t * 1.1) * .35; const k = (t % 2.4); tongue.scale.z = k < .6 ? .3 + Math.abs(Math.sin(t * 22)) : .001; });
    // the magnet and the spoons
    const magnetGeo = () => [torus(.21, .085, '#e3262f', { y: .295, arc: PI, rz: PI, seg: 30, seg2: 12 }), [-1, 1].map(a => [cyl(.085, .085, .26, '#e3262f', { x: a * .21, y: .29, seg: 14 }), cyl(.087, .087, .15, '#dfe8f2', { x: a * .21, y: .55, seg: 14 })])];
    r.magnet = w.add(group(mesh(magnetGeo()), mesh(cyl(.16, .2, .05, '#6b3f2e'))), 6.75, .84, -29.45);
    const spoonGeo = () => [ball(.065, '#dfe8f2', { sy: .3, sz: 1.35, z: -.2 }), cyl(.014, .019, .3, '#dfe8f2', { mid: true, rx: PI / 2 })];
    r.spoons = [[-.55, .25, .5, -.21, .74, 1.4, -.3], [.5, .22, -.6, .21, .76, 1.75, .3], [.3, .3, 1.9, .28, .56, .4, 1.2]].map(([x, z, ry, tx, ty, trx, trz]) => { const m = w.add(mesh(spoonGeo()), 6.75 + x, .87, -29.4 + z, ry); m.home = [6.75 + x, .87, -29.4 + z, ry]; m.to = [6.75 + tx, .84 + ty + .06, -29.45 + .08, trx, trz]; return m; });
    // the tall box (cupboard) and the skeleton
    r.cup = group(mesh(box(1.34, 2.06, .06, '#3a1f18', { y: .16, z: -.3 }), [-1, 1].map(a => [box(.09, 2.06, .66, '#8a3f36', { x: a * .66, y: .16 }), box(.16, .16, .16, '#4a2018', { x: a * .6, z: .26 })]), box(1.56, .12, .82, '#5c261e', { y: 2.2 }), box(1.4, .12, .74, '#8a3f36', { y: 2.32 }), shape([[-.6, 0], [.6, 0], [0, .3]], .12, '#8a3f36', { y: 2.44, z: .28 }), ball(.09, '#e6c264', { y: 2.78, z: .28 }), box(1.42, .12, .72, '#5c261e', { y: .14 })));
    const cupLeaf = group(mesh(box(1.22, 1.92, .06, '#a84a3c', { x: .61, y: .27 }), [.45, 1.4].map(y => [box(.9, .66, .08, '#6e2c24', { x: .61, y }), box(.76, .52, .09, '#bd5c48', { x: .61, y: y + .07 })]), [.5, 1.9].map(y => box(.3, .07, .08, '#e6c264', { x: .16, y })), ball(.07, '#e6c264', { x: 1.1, y: 1.23, z: .08 }))); cupLeaf.position.set(-.61, 0, .33); r.cup.add(cupLeaf); r.cupLeaf = cupLeaf; w.add(r.cup, 8.0, 0, -25.5, -PI / 2); w.solid(7.55, -26.3, 8.5, -24.7);
    const BONE = '#f6efd8';
    const sk = () => {
      const rod = (l, rr = .028) => [cyl(rr, rr, l, BONE, { y: -l, seg: 8 }), ball(rr * 1.7, BONE, { seg: 9, segy: 7 }), ball(rr * 1.6, BONE, { y: -l, seg: 9, segy: 7 })];
      const body = [cyl(.2, .26, .04, '#3b4a58'), cyl(.022, .022, .6, '#3b4a58', { z: -.1 }),
        Array.from({ length: 8 }, (_, i) => ball(.04, BONE, { y: .78 + i * .075, seg: 9, segy: 7 })),
        [0, 1, 2, 3].map(i => torus(.17 - i * .012, .022, BONE, { y: 1.25 - i * .085, rx: PI / 2, sz: 1, arc: TAU, seg: 20 })), box(.06, .34, .035, BONE, { y: .98, z: .165 }),
        tube([[-.24, 1.33, 0], [0, 1.36, .05], [.24, 1.33, 0]], .028, BONE), ball(.1, BONE, { y: .74, sx: 1.7, sy: .7, sz: .8 }),
        [-1, 1].map(a => put([rod(.33, .032), put([rod(.33, .028), ball(.065, BONE, { y: -.38, z: .05, sz: 1.6, sy: .6 })], { y: -.33 })], { x: a * .11, y: .72 }))];
      const skull = group(mesh(ball(.19, BONE, { y: .14, sy: .95 }), box(.2, .1, .17, BONE, { y: -.055, z: .05 }), [-1, 1].map(a => [ball(.058, '#1c1433', { x: a * .072, y: .14, z: .162, sz: .5 }), ball(.016, '#8dffc8', { x: a * .072, y: .142, z: .19 })]), cone(.022, .05, '#1c1433', { y: .065, z: .185, seg: 4 }), [-2, -1, 0, 1, 2].map(i => box(.007, .05, .012, '#1c1433', { x: i * .033, y: -.05, z: .138 }))));
      const jaw = mesh(box(.19, .05, .15, BONE, { z: .06 }), box(.17, .025, .012, '#1c1433', { y: .034, z: .136 })); jaw.position.set(0, -.13, 0); skull.add(jaw); skull.position.y = 1.52;
      const arm = a => { const sh = group(mesh(rod(.3))); sh.position.set(a * .25, 1.32, 0); const el = group(mesh(rod(.27, .024), ball(.05, BONE, { y: -.31, sy: 1.1, sz: .5 }), [-1, 0, 1].map(k => tube([[k * .025, -.33, 0], [k * .06, -.42, .01]], .012, BONE)))); el.position.y = -.3; sh.add(el); sh.el = el; return sh; };
      const o = group(mesh(body), skull); o.aL = arm(-1); o.aR = arm(1); o.add(o.aL, o.aR); o.skull = skull; o.jaw = jaw; return o; };
    r.bones = sk(); w.add(r.bones, 8.05, 0, -25.5, -PI / 2); r.bones.visible = false;
    r.pose = (aL, eL, aR, eR) => { r.bones.aL.rotation.z = aL; r.bones.aL.el.rotation.z = eL; r.bones.aR.rotation.z = aR; r.bones.aR.el.rotation.z = eR; }; r.pose(-.2, 0, .2, 0);
    r.boneMode = 0; w.tick((dt, t) => { const b = r.bones; if (!b.visible) return; b.jaw.position.y = -.13 - (r.boneMode === 1 ? Math.abs(Math.sin(t * 24)) * .05 : 0); if (r.boneMode === 2) { b.aR.el.rotation.z = .75 + Math.sin(t * 7) * .5; b.skull.rotation.z = Math.sin(t * 3.5) * .1; } if (r.boneMode === 3) { b.aR.rotation.z = 1.62 + Math.sin(t * 5) * .06; b.skull.rotation.y = .5; } });
    r.libDoor = w.add(K.door({ w: 1.3, h: 2.25, c: '#7a3fa0', window: true }), .5, 0, -26.5, PI / 2); w.gate('library', .2, -27.2, .8, -25.8);
    w.add(K.sign('LIBRARY', { w: 1.1, h: .32 }), .63, 2.5, -26.5, PI / 2);
    w.lamp(4.5, 2.9, -27, { color: '#d8f4ff', power: 1.1, dist: 8 }); w.lamp(7, 2.4, -25, { color: '#ffe0a8', power: .8, dist: 5 });
    moonWindow(8.5, -26.9 - 4.5, -1, {});

    // ================= the library =================
    const pw = '#6a4a78', pw2 = '#614270';
    boards(w, -9.5, -33, .5, -23, { c: '#6e4438', c2: '#5e3a32' });
    wall(w, -9.5, -23, -4.5, -23, { h: 3.6, c: pw, stripe: pw2 }); wall(w, -9.5, -33, -9.5, -23, { h: 3.6, c: pw, stripe: pw2 });
    w.add(mesh(lining(-4.5, 0, -23.14, .4, 3.6, -23.09, pw), lining(.37, 0, -25.82, .42, 3.6, -23.1, pw), lining(.37, 0, -33, .42, 3.6, -27.18, pw), lining(.37, 2.3, -27.18, .42, 3.6, -25.82, pw), lining(-9.5, 0, -32.9, -3.66, 3.6, -32.86, pw), lining(-2.34, 0, -32.9, .42, 3.6, -32.86, pw), lining(-3.66, 2.3, -32.9, -2.34, 3.6, -32.86, pw)));
    ceiling(w, -9.5, -33, .5, -23, { h: 3.6, c: '#2f2745' });
    const shelf = (x, z, ry, seed, h = 2.7) => put(K.bookshelf({ w: 1.5, h, d: .34, seed, full: .9, c: '#7a4a30' }).geometry, { x, z, ry });
    w.add(mesh([-8.6, -7.05, -5.5].map((x, i) => shelf(x, -32.65, 0, i + 2)), [-1.4, -.2].map((x, i) => shelf(x - .2, -32.65, 0, i + 6)), [-31.6, -30, -28.4, -26.8, -25.2].map((z, i) => shelf(-9.2, z, PI / 2, i + 9)), [-24.6, -30, -31.6].map((z, i) => shelf(.2, z, -PI / 2, i + 15)), [-3, -1.4].map((x, i) => shelf(x, -23.35, PI, i + 20)), box(3.4, .06, .06, '#c9a24a', { x: -7.05, y: 2.55, z: -32.4 })));
    w.solid(-9.5, -33, -4.7, -32.35); w.solid(-2.3, -33, .5, -32.35); w.solid(-9.5, -32.5, -8.95, -24.4); w.solid(.1, -32.4, .5, -29.2); w.solid(.1, -25.4, .5, -23.8); w.solid(-3.8, -23.7, -.6, -23);
    // a big round window high up, with moonlight
    w.add(mesh(torus(.62, .09, '#e9e0c0', { seg: 30 }), box(1.2, .05, .05, '#e9e0c0', { mid: true }), box(.05, 1.2, .05, '#e9e0c0', { mid: true })), -9.0, 3.0, -28, PI / 2); w.add(glow(cyl(.6, .6, .03, '#7fd0e0', { mid: true, rx: PI / 2 }), ball(.17, '#f4ffe8', { x: -.18, y: .2, sz: .2 })), -9.04, 3.0, -28, PI / 2);
    moonbeam(-9.3, -27.6, 1, { len: 4, wd: 1.3, y0: 2.55, y1: 3.45, slant: .6 }); moonbeam(-9.3, -30.6, 1, { len: 3.4, wd: .9, y0: 2.6, y1: 3.3, slant: .5 });
    // reading table with the three books
    w.add(mesh(box(.85, .1, 3, '#8a5638', { y: .72 }), box(.7, .1, 2.8, '#6b3f2e', { y: .62 }), [-1, 1].flatMap(a => [-1, 1].map(b => box(.1, .72, .1, '#5c3626', { x: a * .32, z: b * 1.35 })))), -6.3, 0, -27.4); w.solid(-6.75, -28.95, -5.85, -25.85);
    const bookCover = (title, kind, c) => { const pic = K.picture(.62, .8, (g, W, h) => {
        g.fillStyle = c; g.fillRect(0, 0, W, h); g.fillStyle = '#fbf6e4'; g.fillRect(W * .05, h * .04, W * .9, h * .34);
        g.fillStyle = '#1c1433'; g.textAlign = 'center'; g.textBaseline = 'middle'; const T = title.split(' '); g.font = `700 ${h * .1}px ${K.FONT}`; g.fillText(T[0], W / 2, h * .11); g.font = `700 ${h * .17}px ${K.FONT}`; g.fillText(T[1], W / 2, h * .27);
        const C = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x * W, y * h, rx * W, ry * W, 0, 0, TAU); g.fill(); };
        g.fillStyle = kind === 'fog' ? '#8fa4b8' : '#a9dcf0'; g.fillRect(W * .08, h * .42, W * .84, h * .53);
        if (kind === 'frog') { C(.5, .86, .36, .09, '#2f8a48'); C(.5, .73, .26, .2, '#5cd23a'); C(.5, .78, .14, .1, '#d8f59a'); for (const a of [-1, 1]) { C(.5 + a * .14, .58, .1, .1, '#5cd23a'); C(.5 + a * .14, .58, .065, .065, '#fff'); C(.5 + a * .14, .585, .033, .033, '#1c1433'); C(.5 + a * .25, .85, .11, .045, '#46b830'); } g.strokeStyle = '#1c1433'; g.lineWidth = 6; g.beginPath(); g.arc(W * .5, h * .66, W * .13, .5, 2.64); g.stroke(); }
        else if (kind === 'dog') { for (const a of [-1, 1]) C(.5 + a * .27, .65, .11, .2, '#6b3f2e'); C(.5, .68, .25, .24, '#c98a4a'); C(.5, .77, .15, .12, '#f3d9ac'); for (const a of [-1, 1]) { C(.5 + a * .1, .63, .045, .055, '#1c1433'); C(.5 + a * .09, .62, .014, .014, '#fff'); } C(.5, .73, .06, .045, '#1c1433'); C(.5, .855, .05, .06, '#e8607a'); }
        else { C(.72, .53, .1, .1, '#e8eed8'); C(.3, .82, .3, .22, '#6f8498'); C(.75, .86, .34, .18, '#62778c'); g.fillStyle = '#566a80'; g.fillRect(W * .6, h * .62, W * .035, h * .2); C(.62, .62, .1, .12, '#566a80'); for (const [y, x, a] of [[.6, .35, 1], [.71, .62, .95], [.82, .4, 1], [.91, .62, .9]]) { g.globalAlpha = a; for (let i = -2; i <= 2; i++) C(x + i * .13, y + (i % 2) * .012, .11, .05, '#eef4f6'); } g.globalAlpha = 1; }
      }, { px: 420, glow: .35 }); return group(mesh(box(.68, .86, .09, dark(c, .2), { mid: true, z: -.055, y: .43 }), box(.64, .82, .075, '#fbf6e4', { mid: true, z: -.04, x: .03, y: .43 }), box(.055, .86, .11, c, { mid: true, x: -.34, z: -.05, y: .43 })), at(pic, 0, .43, .008)); };
    r.bFrog = w.add(bookCover('THE FROG', 'frog', '#2f9a50'), -6.25, .83, -26.4, PI / 2); r.bFog = w.add(bookCover('THE FOG', 'fog', '#7b5fb8'), -6.25, .83, -27.4, PI / 2); r.bDog = w.add(bookCover('THE DOG', 'dog', '#d8663a'), -6.25, .83, -28.4, PI / 2);
    for (const b of [r.bFrog, r.bFog, r.bDog]) b.visible = false;
    // books that fly like birds
    r.flyers = [['#c9485b', -7, 2.6, -28.6], ['#3f8f83', -4.2, 2.9, -31], ['#e0a04a', -3.2, 2.7, -25], ['#4f6fb8', -7.6, 2.8, -25.6], ['#8f5fae', -5, 3.05, -29], ['#5a9f3e', -1.8, 2.85, -30.4]].map(([c, x, y, z], i) => { const wing = a => { const g = group(mesh(box(.34, .035, .44, c, { x: a * .17 }), box(.31, .03, .4, '#fbf6e4', { x: a * .165, y: .03 }))); return g; }; const L = wing(-1), R = wing(1), b = group(L, R, mesh(box(.06, .09, .46, dark(c), { y: -.02 }))); w.add(b, x, y, z); w.tick((dt, t) => { const f = Math.sin(t * 5 + i * 1.7) * .6; L.rotation.z = -f; R.rotation.z = f; const a = t * .28 + i * 1.3; b.position.set(x + Math.cos(a) * 1.1, y + Math.sin(t * 1.4 + i) * .14, z + Math.sin(a) * .9); b.rotation.y = -a; b.rotation.x = .25; }); return b; });
    // rolling ladder
    const ladderGeo = () => [[-1, 1].map(a => [tube([[a * .36, .12, .72], [a * .36, 2.55, .02]], .045, '#e0a04a'), torus(.09, .04, '#1c1433', { x: a * .36, y: .12, z: .74, ry: PI / 2 }), torus(.07, .03, '#c9a24a', { x: a * .36, y: 2.58, z: 0, ry: PI / 2 })]), [1, 2, 3, 4, 5, 6, 7].map(i => { const k = i / 8; return box(.76, .06, .13, '#c98a3a', { y: .12 + 2.43 * k, z: .72 - .7 * k }); })];
    r.ladder = w.add(mesh(ladderGeo()), -7.6, 0, -32.42); w.solid(-8.2, -32.4, -5.9, -31.6);
    // the old page on the floor
    const parchment = () => K.picture(.55, .72, (g, W, h) => { g.fillStyle = '#ecd59a'; g.beginPath(); g.moveTo(3, 8); for (let i = 1; i <= 8; i++) g.lineTo(W * i / 8, i % 2 ? 2 : 14); g.lineTo(W - 4, h - 6); for (let i = 7; i >= 0; i--) g.lineTo(W * i / 8, h - (i % 2 ? 16 : 3)); g.fill(); g.fillStyle = '#8a5638'; g.beginPath(); g.moveTo(W * .32, h * .36); g.quadraticCurveTo(W * .36, h * .12, W * .5, h * .11); g.quadraticCurveTo(W * .64, h * .12, W * .68, h * .36); g.lineTo(W * .74, h * .4); g.lineTo(W * .26, h * .4); g.fill(); g.beginPath(); g.arc(W * .5, h * .43, W * .05, 0, TAU); g.arc(W * .5, h * .1, W * .04, 0, TAU); g.fill(); g.strokeStyle = '#8a5638'; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.beginPath(); let x = W * .14; g.moveTo(x, h * (.54 + i * .07)); while (x < W * (.84 - (i % 3) * .1)) { x += 14; g.lineTo(x, h * (.54 + i * .07) + Math.sin(x * .2 + i) * 4); } g.stroke(); } }, { px: 360, glow: .75, transparent: true });
    const pageLeaf = parchment(); pageLeaf.position.y = .36; pageLeaf.rotation.x = -.6; r.page = group(pageLeaf); w.add(r.page, -4.7, 0, -29.3, PI / 2 - .25); r.page.visible = false;
    w.add(mesh(box(.4, .09, .5, '#3f8f83', { x: -.06 }), box(.34, .08, .44, '#c9485b', { x: -.08, y: .09, ry: .25 })), -4.95, 0, -29.35);
    // the photo of Miss Moss
    const photoPic = K.picture(1.16, .86, (g, W, h) => {
      g.fillStyle = '#d8c494'; g.fillRect(0, 0, W, h); g.fillStyle = '#b89c6c'; g.fillRect(0, h * .76, W, h);
      const C = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x * W, y * h, rx * h, ry * h, 0, 0, TAU); g.fill(); };
      const face = (x, y, k) => { for (const a of [-1, 1]) C(x + a * .028 * k, y, .012 * k, .016 * k, '#2a1c2c'); g.strokeStyle = '#7a2436'; g.lineWidth = 4; g.beginPath(); g.arc(x * W, (y + .02 * k) * h, .032 * k * h, .4, 2.7); g.stroke(); };
      for (const [x, c, hc] of [[.13, '#c9485b', '#6b3f2e'], [.29, '#3f6fb8', '#2a2145'], [.73, '#3f8f63', '#8a4a20'], [.88, '#d8903a', '#2a2145']]) { C(x, .78, .11, .17, c); C(x, .53, .105, .1, hc); C(x, .56, .085, .085, '#e8b088'); face(x, .55, 1); }
      C(.51, .72, .16, .33, '#3f9a86'); C(.51, .3, .13, .13, '#8a9a8c'); C(.51, .17, .06, .055, '#8a9a8c'); C(.51, .34, .1, .11, '#f0c49a');
      g.strokeStyle = '#b8862a'; g.lineWidth = 6; for (const a of [-1, 1]) { g.beginPath(); g.arc((.51 + a * .033) * W, h * .325, h * .036, 0, TAU); g.stroke(); } face(.51, .325, 1.2); C(.51, .47, .09, .035, '#fbf6e4');
      g.fillStyle = '#f2b81f'; g.beginPath(); g.moveTo(W * .45, h * .74); g.quadraticCurveTo(W * .46, h * .55, W * .51, h * .545); g.quadraticCurveTo(W * .56, h * .55, W * .57, h * .74); g.closePath(); g.fill(); g.strokeStyle = '#6b3f2e'; g.lineWidth = 8; g.stroke(); C(.51, .755, .024, .024, '#6b3f2e'); g.fillStyle = '#6b3f2e'; g.fillRect(W * .493, h * .46, W * .034, h * .09); for (const a of [-1, 1]) C(.51 + a * .045, .68, .032, .03, '#f0c49a');
    }, { px: 340, glow: .3 });
    r.photo = group(mesh(box(1.34, 1.04, .06, '#c9a24a', { mid: true }), box(1.24, .94, .07, '#8a5638', { mid: true })), at(photoPic, 0, 0, .045)); w.add(r.photo, -6.6, 1.5, -23.16, PI);
    r.hallDoor = w.add(K.door({ w: 1.3, h: 2.25, c: '#a83a4a', window: true }), -3, 0, -33); w.gate('hall', -3.7, -33.3, -2.3, -32.7);
    w.add(K.sign('BIG HALL', { w: 1.2, h: .32 }), -3, 2.52, -32.8);
    w.lamp(-5.2, 2.3, -27, { color: '#ffc77a', power: 1.2, dist: 7, flicker: .1 }); w.lamp(-3, 2.6, -30.6, { color: '#bfd8ff', power: .9, dist: 6 });
    w.add(group(mesh(cyl(.012, .012, .9, '#1c1433', { y: 2.7 }), cone(.32, .22, '#3f8f63', { y: 2.55 })), glow(ball(.1, '#ffe6a0', { y: 2.54 }))), -5.2, 0, -27);

    // ================= the big hall =================
    const hw1 = '#33608a', hw2 = '#2d577f';
    boards(w, -10, -48, 4, -33, { c: '#9a6a44', c2: '#865a3c', along: 'z', size: .5 });
    wall(w, -10, -33, 4, -33, { h: 5.3, c: hw1, holes: [{ at: 7, w: 1.3, h: 2.25 }] }); wall(w, -10, -48, -10, -33, { h: 5.3, c: hw1, stripe: hw2 }); wall(w, 4, -48, 4, -33, { h: 5.3, c: hw1, stripe: hw2 }); wall(w, -10, -48, 4, -48, { h: 5.3, c: '#1d2f55' });
    ceiling(w, -10, -48, 4, -33, { h: 5.3, c: '#1f3858' });
    w.add(mesh(dado(-9.9, -33.1, -9.9, -43.9, { c: '#8a5638', line: '#6b3f2e', h: 1.1 }), dado(3.9, -43.9, 3.9, -33.1, { c: '#8a5638', line: '#6b3f2e', h: 1.1 })));
    for (const z of [-35.6, -38.9, -42.2]) { moonWindow(-10, z, 1, { wd: 1.3, h: 2.6, y: 1.3 }); moonbeam(-10, z, 1, { len: 4.6, wd: 1.3, y0: 1.3, y1: 3.9, slant: 1.4 }); moonWindow(4, z, -1, { wd: 1.3, h: 2.6, y: 1.3 }); }
    // stage, steps, arch
    const curtainRed = '#c22440';
    w.add(mesh(box(14, .55, 4.2, '#7a4a30', { x: -3, z: -45.9 }), box(14, .07, .12, '#e6c264', { x: -3, y: .5, z: -43.78 }), Array.from({ length: 13 }, (_, i) => box(.07, .4, .04, '#5c3626', { x: -9 + i, y: .06, z: -43.8 })),
      box(3.6, .18, .5, '#8a5638', { x: -3, z: -43.55 }), box(3.6, .36, .26, '#a06a42', { x: -3, z: -43.68 }),
      [-1, 1].map(a => [box(.9, 4.6, .4, '#e9d9a8', { x: -3 + a * 5.05, y: .5, z: -44 }), box(1.1, .25, .5, '#c9a24a', { x: -3 + a * 5.05, y: .55, z: -44 }), box(2.3, 4.7, .2, curtainRed, { x: -3 + a * 6.2, y: .5, z: -44.2 })]),
      box(11.2, .8, .4, '#e9d9a8', { x: -3, y: 4.5, z: -44 }), box(11.2, .12, .5, '#c9a24a', { x: -3, y: 4.45, z: -44 })));
    w.add(mesh(Array.from({ length: 12 }, (_, i) => [ball(.52, i % 2 ? curtainRed : '#a81a36', { x: -7.15 + i * .755, y: 4.42, z: -43.95, sy: .72, sz: .35 }), ball(.07, '#e6c264', { x: -7.15 + i * .755, y: 4.0, z: -43.82 })])));
    w.solid(-10, -48, 4, -43.3);
    // the curtains (each half hangs from its outer edge)
    const curtain = dir => { const g = new THREE.PlaneGeometry(4.65, 3.95, 48, 4).translate(dir * 2.325, 1.975, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9.4) * .11 * (1.3 - p.getY(i) / 5)); g.computeVertexNormals(); const col = K.paint(g, curtainRed); const P = col.attributes.position, C = col.attributes.color, a = new THREE.Color(curtainRed), b = new THREE.Color('#8a1030'); for (let i = 0; i < P.count; i++) { const k = .5 + .5 * Math.sin(P.getX(i) * 9.4); C.setXYZ(i, b.r + (a.r - b.r) * k, b.g + (a.g - b.g) * k, b.b + (a.b - b.b) * k); } const m = new THREE.Mesh(col, K.mats.double); m.receiveShadow = true; return group(m, mesh(box(4.65, .1, .06, '#e6c264', { x: dir * 2.325, y: .04, z: .14 }))); };
    r.curL = w.add(curtain(1), -7.62, .55, -44.15); r.curR = w.add(curtain(-1), 1.62, .55, -44.15);
    // behind the curtain: a night sky backcloth
    w.add(mesh(box(9.3, 4, .06, '#22406a', { x: -3, y: .5, z: -47.8 }))); w.add(glow(Array.from({ length: 22 }, (_, i) => K.star(.07 + (i % 3) * .025, .02, '#ffe9a0', { x: -6.8 + (i * 1.73) % 7.6, y: 1.2 + (i * 1.31) % 3, z: -47.74 })), ball(.4, '#f4ffe0', { x: -5.4, y: 3.4, z: -47.76, sz: .1 })));
    r.bigClock = w.add(clockFace(.45), -3, 4.93, -43.7); r.tickOn = 0;
    w.tick((dt, t) => { if (r.tickOn) { r.bigClock.m.rotation.z = -10 * PI / 6 - Math.floor(t * 1.4) * PI / 30; r.bigClock.h.rotation.z = -2.83 * PI / 6 - Math.floor(t * 1.4) * PI / 360; r.clock.m.rotation.z = r.bigClock.m.rotation.z; } });
    // stacked chairs and a few paper birds
    w.add(mesh([[-9.2, -34.2], [3.2, -34.4], [3.2, -36.6]].map(([x, z]) => [0, 1, 2].map(i => put(K.chair({ c: ['#c9485b', '#3f8f83', '#e0a04a'][i] }).geometry, { x, y: i * .2, z, ry: x < 0 ? PI / 2 : -PI / 2 }))))); w.solid(-10, -34.7, -8.7, -33); w.solid(2.7, -37, 4, -33);
    w.add(mesh([[-6, 3.8, -38, .2, '#f29ab0'], [-.4, 4.1, -36.5, -.3, '#f7e27a'], [.8, 3.7, -40, .4, '#8fd4f0'], [-7.4, 3.6, -41.4, -.2, '#ffffff']].map(([x, y, z, rz, c]) => [bird(c, { x, y, z, rz: rz * .5, ry: rz, s: 1.4 }), box(.008, 5.25 - y, .008, '#cfd8d0', { x, y, z })])));
    r.hallL = w.lamp(-3, 3.6, -41, { color: '#bfe4ff', power: 1.3, dist: 11 }); w.lamp(-3, 3.8, -36, { color: '#d8f0ff', power: .9, dist: 9 }); r.stageL = w.lamp(-3, 2.8, -45.4, { color: '#c8ffe4', power: 1.4, dist: 7 });
    r.warm = w.lamp(-3, 3, -39.5, { color: '#ffd070', power: 3.2, dist: 17 }); r.warm.userData.on = 0;
    const ringMat = toon({ transparent: true, opacity: .5, glow: 1 }); ringMat.depthWrite = false; r.ring = new THREE.Mesh(K.join(torus(1, .1, '#ffe27a', { rx: PI / 2, seg: 48 })), ringMat); w.add(r.ring, -3, .2, -41); r.ring.visible = false;
    r.gold = w.motes({ n: 130, area: [-8.5, .3, -43, 2.5, 4.8, -34], color: '#ffe27a', size: .06, drift: .2, rise: .25 }); r.gold.visible = false;

    // ---------- moonlight meshes, dust ----------
    const pm = new THREE.Mesh(join(patches), mPatch), bmm = new THREE.Mesh(join(beams), mBeam); pm.renderOrder = 2; bmm.renderOrder = 7; pm.userData.noHit = bmm.userData.noHit = true; w.add(pm); w.add(bmm);
    w.motes({ n: 70, area: [-1.6, .2, -13.8, 1.6, 2.8, 0], color: '#d8fff0', size: .018 }); w.motes({ n: 60, area: [-4.3, .2, -22.6, 4.3, 3, -14.2], color: '#fff0c8', size: .018 });
    w.motes({ n: 50, area: [.7, .2, -30.8, 8.2, 3, -23.2], color: '#c8ffd8', size: .018 }); w.motes({ n: 60, area: [-9.2, .2, -32.5, 0, 3.3, -23.3], color: '#ffe8c0', size: .02 }); w.motes({ n: 80, area: [-9.8, .2, -47, 3.8, 4.8, -33.2], color: '#d8f4ff', size: .025 });

    // ================= Miss Moss =================
    const mossMake = (bust) => {
      const pale = '#c4f6dc', deep = '#6fd0aa', hairC = '#c9cfee', ink = '#1d3d40';
      const solid = toon({ glow: .62 }), veil = (o) => { const m = toon({ transparent: true, opacity: o, glow: .85 }); m.depthWrite = o > .5; return m; };
      const veils = []; const V = (o, ...g) => { const m = new THREE.Mesh(join(g), veil(o)); m.renderOrder = 5; veils.push(m); return m; };
      const S = (...g) => new THREE.Mesh(join(g), solid);
      const inner = new THREE.Group(), o = group(inner);
      const hem = v => { const a = Math.atan2(v.z, v.x), k = 1 + Math.sin(a * 7) * .11; v.x *= k; v.z *= k; };
      const tail = group();
      if (!bust) { tail.add(V(.2, tube([[0, .34, 0], [.06, .2, -.02], [-.05, .08, -.05], [.03, -.04, -.1]], .035, '#8ce8c0'), lathe([[.02, .12], [.18, .26], [.24, .36]], '#8ce8c0', { fn: hem })));
        inner.add(tail, V(.42, lathe([[.24, .36], [.31, .48], [.29, .56]], '#86dfbc', { fn: hem, seg: 28 })), V(.72, lathe([[.29, .56], [.25, .68], [.17, .82], [.12, .92]], '#74d4ae', { fn: hem, seg: 28 }), ...[-2, -1, 0, 1, 2].map(i => tube([[i * .04, .9, .11 - Math.abs(i) * .008], [i * .075, .7, .235 - Math.abs(i) * .025], [i * .1, .48, .3 - Math.abs(i) * .04]], .012, '#c4f6dc')))); }
      if (!bust) inner.add(V(.82, lathe([[.12, .9], [.16, 1.0], [.2, 1.1], [.17, 1.18], [.06, 1.24]], '#57b899', { seg: 24 })), S(torus(.125, .026, '#eafff4', { y: .915, rx: PI / 2 }), [-1, 1].map(a => shape([[0, 0], [a * .17, -.005], [a * .14, -.1], [a * .05, -.085]], .03, '#ffffff', { y: 1.215, z: .15, rx: -.45 })), [-1, 0, 1].map(k => ball(.035, '#ffffff', { x: k * .085, y: 1.135 - Math.abs(k) * -.012, z: .175 - Math.abs(k) * .02, sz: .35 })), ball(.038, '#ffd45a', { y: 1.19, z: .2, sz: .5 }), ball(.018, '#ff8fa8', { y: 1.19, z: .222 }), [1.07, 1.0].map(y => ball(.016, '#eafff4', { y, z: .2 - (1.07 - y) * .4 }))));
      const head = group(); head.position.y = 1.42; inner.add(head);
      head.add(S(ball(.205, pale, { sy: 1.02, sz: .92, seg: 28, segy: 22 }), ball(.228, hairC, { y: .028, z: -.035, sy: 1.0, cut: 1.5, rx: -.55, seg: 28, segy: 18 }), ball(.19, hairC, { y: -.02, z: -.085 }), [-1, 1].map(a => [ball(.085, hairC, { x: a * .165, y: .085, z: .055, sy: 1.25, sx: .7 }), ball(.042, hairC, { x: a * .2, y: -.05, z: .03, sy: 1.6, sx: .6 }), ball(.02, '#ffd45a', { x: a * .2, y: -.1, z: .02 })]),
        ball(.12, hairC, { y: .27, z: -.06, sy: .9 }), torus(.082, .02, '#8a90c0', { y: .2, z: -.05, rx: PI / 2 - .2 }), torus(.075, .012, '#9aa0cc', { y: .295, z: -.055, rx: PI / 2 + .3 }), tube([[-.2, .34, -.04], [.19, .24, -.08]], .012, '#ffd21f'), cone(.012, .04, '#f08a8a', { x: .2, y: .225, z: -.082, rz: -1.82 }),
        ball(.03, '#a8e8cc', { y: -.035, z: .192, seg: 10, segy: 8 }), [-1, 1].map(a => ball(.038, '#f4a8c4', { x: a * .12, y: -.06, z: .15, sz: .3, sy: .7 }))));
      const eyes = group(S([-1, 1].map(a => [ball(.047, '#ffffff', { x: a * .082, y: 0, z: .17, sz: .4, sy: 1.15 }), ball(.028, ink, { x: a * .078, y: -.004, z: .188, sz: .4, sy: 1.2 }), ball(.009, '#ffffff', { x: a * .078 + .01, y: .015, z: .2, sz: .5 })]))); head.add(eyes);
      const glasses = group(S([-1, 1].map(a => [torus(.07, .009, '#ffe07a', { x: a * .084, z: .21, seg: 26, seg2: 8 }), tube([[a * .15, .01, .205], [a * .2, .015, .12], [a * .205, -.01, .02]], .008, '#f4c95a')]), tube([[-.02, .02, .212], [0, .035, .216], [.02, .02, .212]], .009, '#f4c95a'))); head.add(glasses);
      const brows = [-1, 1].map(a => { const b = S(box(.085, .018, .02, '#4f8880', { mid: true })); b.position.set(a * .088, .095, .188); head.add(b); return b; });
      const mouths = { happy: S(torus(.055, .013, ink, { arc: PI, rz: PI, y: -.09, z: .18, rx: .15 }), ball(.04, '#e86a8a', { y: -.125, z: .165, sy: .45, sz: .3 })), sad: S(torus(.045, .012, ink, { arc: PI, y: -.14, z: .172 })), stern: S(box(.085, .018, .018, ink, { y: -.12, z: .178 })), o: S(ball(.042, ink, { y: -.115, z: .17, sy: 1.3, sz: .35 })) };
      for (const m of Object.values(mouths)) head.add(m);
      const arm = a => { const g = group(S(tube([[-a * .03, 0, 0], [a * .09, -.11, .03], [a * .12, -.24, .08]], .055, '#6fcfae'), ball(.082, '#6fcfae', { sy: .9 }), cyl(.05, .075, .1, '#6fcfae', { x: a * .112, y: -.25, z: .065, rx: -.4, rz: a * .25 })), S(torus(.045, .014, '#ffffff', { x: a * .12, y: -.24, z: .08, rx: PI / 2 - .5 }), ball(.045, pale, { x: a * .132, y: -.285, z: .1 }), ball(.02, pale, { x: a * .1, y: -.28, z: .13 }))); g.position.set(a * .17, 1.13, 0); inner.add(g); return g; };
      const aL = arm(-1), aR = arm(1); if (bust) aL.visible = aR.visible = false;
      const halo = new THREE.Mesh(join(ball(.62, '#8cffc8', { y: .9, sy: 1.35, sz: .5, z: -.2 })), veil(.07)); halo.userData.noSticker = true; halo.renderOrder = 4; halo.material.depthWrite = false; if (!bust) inner.add(halo);
      o.head = head; o.glasses = glasses; o.aL = aL; o.aR = aR; o.hug = 0;
      o.face = m => { for (const [k, v] of Object.entries(mouths)) v.visible = k === m; brows.forEach((b, i) => { const a = i ? 1 : -1; b.rotation.z = a * (m === 'stern' ? .38 : m === 'sad' ? -.45 : m === 'o' ? -.1 : -.08); b.position.y = m === 'happy' ? .1 : m === 'o' ? .115 : m === 'sad' ? .09 : .08; }); };
      o.face('happy');
      o.fade = k => { const all = []; inner.traverse(n => { if (n.isMesh) all.push(n); }); for (const n of all) { if (!n.userData.fm) { n.userData.fm = 1; const c = toon({ transparent: true, opacity: 1, glow: .7 }); c.depthWrite = false; n.userData.o0 = n.material === solid ? 1 : n.material.opacity; n.material = c; } n.material.opacity = n.userData.o0 * (1 - k); n.visible = n.visible && k < .99; } };
      o.update = (dt, t) => { inner.position.y = Math.sin(t * 1.5) * .07; inner.rotation.z = Math.sin(t * .9) * .045; inner.rotation.y = Math.sin(t * .55) * .09; head.rotation.z = Math.sin(t * .8 + 1) * .05; tail.rotation.z = Math.sin(t * 2.1) * .16; tail.rotation.x = Math.sin(t * 1.6) * .1; eyes.scale.y = (t + 1.7) % 3.4 < .14 ? .12 : 1;
        const sw = Math.sin(t * 1.5 + .6) * .07; aL.rotation.set(-o.hug * 1.0, o.hug * .5, sw * -1 + o.hug * .55); aR.rotation.set(-o.hug * 1.0, -o.hug * .5, sw - o.hug * .55); };
      o.update(0, 0); return o;
    };
    r.moss = w.add(mossMake(), -3, .9, -46); r.moss.scale.setScalar(1.45); r.moss.visible = false;
    r.portrait = mossMake(true);

    // ---------- things for the hall ----------
    const bellGeo = () => [lathe([[.2, 0], [.19, .03], [.15, .09], [.125, .2], [.1, .27], [.05, .31], [0, .32]], '#ffc61f', { seg: 26 }), torus(.19, .022, '#ffe27a', { y: .02, rx: PI / 2 }), torus(.128, .012, '#c98a12', { y: .19, rx: PI / 2 }), ball(.05, '#c98a12', { y: -.005 }), cyl(.035, .035, .05, '#c9a24a', { y: .31 }), cyl(.045, .035, .2, '#8a4a28', { y: .36 }), ball(.055, '#8a4a28', { y: .57 }), box(.025, .14, .025, '#fff2a8', { x: -.09, y: .07, z: .1, rz: -.25 })];
    r.bell = w.add(group(mesh(bellGeo()), glow(K.star(.05, .01, '#fff7c0', { x: .22, y: .34 }), K.star(.035, .01, '#fff7c0', { x: -.2, y: .2 }))), -3, 1.2, -41.3); r.bell.visible = false;
    r.apple2 = w.add(mesh(put(appleGeo(), { s: 1.4 })), -4.7, .55, -43.95); r.chalk2 = w.add(mesh(put(chalkGeo(), { rz: 1.35, ry: .4, y: .08, s: 1.3 })), -1.85, .55, -43.95); r.apple2.visible = r.chalk2.visible = false;
    const stoneCat = () => { const c = '#9aa4ac', c2 = '#7c858f', ink = '#2a3038'; return [box(.34, .07, .3, '#6a737d'), ball(.13, c, { y: .2, sy: 1.25, sz: .95 }), [-1, 1].map(a => [ball(.085, c2, { x: a * .1, y: .14, z: -.02, sy: .9 }), cyl(.032, .038, .2, c, { x: a * .055, y: .06, z: .1 }), ball(.042, c, { x: a * .055, y: .085, z: .13, sy: .7 })]), tube([[.1, .09, -.1], [.2, .09, .04], [.12, .09, .16], [-.02, .09, .17]], .03, c2), ball(.135, c, { y: .42, z: .03, sy: .9 }), [-1, 1].map(a => [cone(.06, .12, c, { x: a * .08, y: .49, z: .02, rz: -a * .22, seg: 4, ry: .78 }), ball(.03, '#8cf0d0', { x: a * .05, y: .44, z: .152, sz: .35 }), ball(.014, ink, { x: a * .05, y: .44, z: .165, sz: .3, sy: 1.7 }), box(.1, .006, .006, ink, { x: a * .11, y: .39, z: .15, rz: a * .12 })]), ball(.018, ink, { y: .4, z: .166 }), torus(.085, .016, '#5fd8c0', { y: .31, z: .025, rx: PI / 2 + .1 }), ball(.022, '#5fd8c0', { y: .285, z: .12 })]; };
    const catGlow = new THREE.Mesh(join(ball(.34, '#8cffd8', { y: .28, sz: .6, z: -.08 })), (() => { const m = toon({ transparent: true, opacity: .14, glow: 1 }); m.depthWrite = false; return m; })()); catGlow.userData.noSticker = true;
    r.stone = w.add(group(mesh(stoneCat()), catGlow), -2.3, .36, -43.66, .45); r.stone.scale.setScalar(1.15); r.stone.visible = false;
    r.star2 = w.add(glow(K.star(.22, .08, '#ffd21f', { y: .22 }), K.star(.12, .1, '#fff09a', { y: .22 })), -3.9, .36, -43.66); r.star2.visible = false;
    // little ghost children
    r.kids = Array.from({ length: 9 }, (_, i) => { const c = ['#c8ffe4', '#bfe8ff', '#e4d8ff', '#ffe4f0'][i % 4]; const armG = a => { const g = group(K.ghost(tube([[0, 0, 0], [a * .13, .05, 0], [a * .19, .2, 0]], .035, c), ball(.045, c, { x: a * .2, y: .22 }))); g.position.set(a * .11, .42, 0); return g; }; const a1 = armG(1), body = group(K.ghost(ball(.2, c, { y: .66 }), lathe([[.01, -.02], [.1, .12], [.18, .22], [.13, .42], [.08, .5]], c), i % 2 ? [ball(.09, c, { x: -.2, y: .74 }), ball(.09, c, { x: .2, y: .74 })] : ball(.1, c, { y: .87 })), glow([-1, 1].map(a => [ball(.03, '#1d3d55', { x: a * .07, y: .68, z: .185, sz: .4, sy: 1.3 }), ball(.022, '#ff9ab8', { x: a * .12, y: .61, z: .16, sz: .3 })]), torus(.045, .01, '#1d3d55', { arc: PI, rz: PI, y: .615, z: .19 })), a1, armG(-1)); const k = w.add(group(body), [-5.5, -.5, -4.6, -1.4, -6.5, .5, -4.2, -1.8, -5.8][i], 0, [-42.2, -42.2, -41.4, -41.4, -41, -41, -42.9, -42.9, -43][i]); k.visible = false; w.tick((dt, t) => { a1.rotation.z = Math.sin(t * 6 + i) * .4; body.rotation.z = Math.sin(t * 1.7 + i * 2) * .12; body.position.x = Math.sin(t * 1.1 + i) * .12; }); return k; });
    r.pocket = w.add(mesh(bellGeo()), 0, -5, 0); r.pocket.visible = false;

    r.jet = w.add(K.cat(), .5, 0, -2.6, PI); r.jet.sit();

    // only draw Ella's room and the rooms next to it (0 corridor, 1 class, 2 lab, 3 library, 4 hall)
    const roomOf = (x, z) => z > -13.95 ? 0 : z > -23.02 && x > -4.6 && x < 4.6 ? 1 : z > -33 ? (x > .45 ? 2 : 3) : 4, rooms = [0, 1, 2, 3, 4].map(() => new THREE.Group());
    const roamers = [r.jet, r.moss, r.shade, r.chalk, r.bell, r.pocket, r.bones, pm, bmm], c = new THREE.Vector3();
    w.root.updateMatrixWorld(true);
    for (const o of [...w.root.children]) { if (roamers.includes(o)) continue; const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) o.getWorldPosition(c); else b.getCenter(c); rooms[roomOf(c.x, c.z)].add(o); }
    rooms.forEach(g => w.root.add(g));
    w.tick(() => { if (!s.p) return; const here = roomOf(s.p.pos.x, s.p.pos.z); rooms.forEach((g, i) => g.visible = Math.abs(i - here) <= 1); });

    // ================= things to click =================
    w.spot('bag', r.bag, { stand: [.95, -4.1], h: 1.65, zoom: 1.1, read: async s => { await s.read('This is a red *bag*.'); if (r.bag.position.y > .1) { await s.move(r.bag, { y: 0, x: -1.3 }, .7, 'bounce'); s.sfx('plop', { at: r.bag }); s.sfx('thud', { at: r.bag, vol: .6 }); } s.look([r.bag.position.x, -.05, r.bag.position.z], .3); await s.read('Plop! It fell.'); } });
    w.spot('boot', r.boot, { stand: [1.0, -6.4], h: .95, zoom: 1.15, read: async s => { await s.read('This is one *boot*.'); for (let i = 0; i < 2; i++) { s.sfx('boing', { at: r.boot }); const z = r.boot.position.z; await s.tween(.45, k => { r.boot.position.y = Math.sin(k * PI) * .5; r.boot.position.z = z - .22 * k; }, 'lin'); r.boot.position.y = 0; s.sfx('thud', { at: r.boot, vol: .6 }); } s.look([r.boot.position.x, .2, r.boot.position.z], .3); await s.read('Hop, hop!'); } });
    w.spot('clock', r.clock, { stand: [.55, -8], h: 2.5, read: async s => { await s.read('This *clock* has stopped.'); const a = r.clock.m.rotation.z; r.clock.m.rotation.z = a - PI / 30; s.sfx('clock_tick'); await s.wait(.5); r.clock.m.rotation.z = a; s.sfx('clock_tick', { rate: .7 }); await s.read('It is stuck.'); } });
    w.spot('red', r.lockR, { word: '', stand: [-.9, -9.3], h: 2.2, nope: ['This one is red. Open the green one.'] });
    w.spot('green', r.lockG, { word: '', stand: [-.9, -10.05], h: 2.2 });
    w.spot('blue', r.lockB, { word: '', stand: [-.9, -10.8], h: 2.2, nope: ['This one is blue. Open the green one.'] });
    w.spot('mop', r.mop, { stand: [-1.1, -10], sticker: { yaw: .25, pitch: .1 } });
    w.spot('apple', r.deskApple, { stand: [0, -17], h: 1.3, pic: () => mesh(appleGeo()), sticker: { yaw: .2, pitch: .15 } });
    w.spot('deskBook', r.deskBook, { word: '', stand: [-1.9, -17], h: 1.2, nope: ['This desk has a book. Look for the apple.'] });
    w.spot('deskPen', r.deskPen, { word: '', stand: [1.9, -17], h: 1.2, nope: ['This desk has a pen. Look for the apple.'] });
    w.spot('globe', r.globe, { stand: [2.4, -19.5], h: 1.8, sticker: { yaw: .2, pitch: .15 }, pic: () => group(mesh(globeStand()), at(mesh(globeSphere()), 0, .59, 0)), read: async s => { await s.read('This is a *globe*.'); s.sfx('whoosh', { at: r.globe, vol: .6 }); r.spinG = 9; await s.wait(.9); await s.read('It spins and spins.'); r.spinG = .2; } });
    w.spot('chalk', r.chalk, { stand: [.6, -19.8], h: 1.75, zoom: 1.05, sticker: { yaw: 0, pitch: .1 }, pic: () => mesh(put(chalkGeo(), { rz: .7 })), read: async s => { await s.read('This is white *chalk*.'); r.chalkFloat = false; s.sfx('magic', { at: r.chalk, vol: .6 }); const z = r.chalk.rotation.z; await s.tween(1.1, k => { r.chalk.rotation.x = Math.sin(k * PI) * 1.2; r.chalk.position.y = 1.32 - Math.sin(k * PI) * .12; }); r.chalk.rotation.x = 0; r.chalkFloat = true; await s.read('Who held it?'); } });
    w.spot('book', r.book, { stand: [-2.5, -19.7], h: 1.7, zoom: 1.2, sticker: { yaw: .35, pitch: .2 }, read: async s => { await s.read('This is a big *book*.'); r.flip.visible = true; for (let i = 0; i < 2; i++) { s.sfx('paper', { at: r.book }); await s.tween(.5, k => r.flip.rotation.y = -k * PI, 'io'); } r.flip.visible = false; await s.read('It says MISS MOSS.'); } });
    w.spot('jar', r.jar, { stand: [2.3, -27.6], h: 1.95, sticker: { yaw: .1, pitch: .15 }, pic: () => group(mesh(jarSolid()), glow(goo())), read: async s => { await s.read('This is a *jar*.'); s.sfx('splash', { at: r.jar, vol: .4 }); await s.wobble(r.jar, .7, .03); await s.read('It has green goo in it.'); } });
    w.spot('snake', r.snake, { stand: [4.5, -27.6], h: 1.85, sticker: { yaw: .2, pitch: .25 }, read: async s => { await s.read('This is a *snake*.'); s.sfx('cat_hiss', { at: r.snake, rate: 1.4 }); await s.tween(.8, k => { r.sHead.position.y = headEnd[1] + Math.sin(k * PI) * .07; }); await s.read('Hiss! It is not a toy.'); } });
    w.spot('magnet', r.magnet, { stand: [6.7, -27.7], h: 1.85, sticker: { yaw: .1, pitch: .1 }, read: async s => { await s.read('This is a *magnet*.'); for (const sp of r.spoons) { s.sfx('whoosh', { at: sp, vol: .35, rate: 1.6 }); const [x, y, z, ry] = [sp.position.x, sp.position.y, sp.position.z, sp.rotation.y], [tx, ty, tz, rx, rz] = sp.to; await s.tween(.35, k => { sp.position.set(x + (tx - x) * k, y + (ty - y) * k + Math.sin(k * PI) * .12, z + (tz - z) * k); sp.rotation.set(rx * k, ry * (1 - k), rz * k); }, 'in'); s.sfx('cup_rattle', { at: sp, rate: 1.6, vol: .6 }); } await s.read('The spoons stick to it.'); } });
    w.spot('skeleton', r.bones, { stand: [6.8, -27.8], sticker: { yaw: .25, pitch: .05 } });
    w.spot('frog', r.bFrog, { word: '', stand: [-4.4, -26.7], h: 1.85, nope: ['This says THE FROG. Look for THE FOG.'] });
    w.spot('fog', r.bFog, { stand: [-4.4, -27.4], h: 1.85, sticker: { yaw: .3, pitch: .1 } });
    w.spot('dog', r.bDog, { word: '', stand: [-4.4, -28.1], h: 1.85, nope: ['This says THE DOG. Look for THE FOG.'] });
    w.spot('ladder', r.ladder, { stand: [-6.4, -30.2], h: 2.2, sticker: { yaw: .55, pitch: .15 }, read: async s => { await s.read('This is a *ladder*.'); s.sfx('stone_slide', { at: r.ladder, vol: .5 }); s.sfx('squeak', { at: r.ladder }); await s.move(r.ladder, { x: -5.9 }, 1.3); s.look(r.ladder, .3); await s.read('It can roll.'); } });
    w.spot('page', r.page, { stand: [-3.1, -29.3], h: 1.0, zoom: 1.25, sticker: { yaw: .15, pitch: .45 }, read: ['This is an old *page*. It is about Miss Moss.', 'Miss Moss rang the bell each day. Then the bell was lost.'] });
    w.spot('photo', r.photo, { word: 'bell', stand: [-6.6, -25.1], h: 2.2, pic: () => mesh(bellGeo()), sticker: { yaw: .3, pitch: .15 }, read: ['This is Miss Moss. She has a gold *bell*.'] });
    w.spot('ghost', r.moss, { stand: [-3, -39], sticker: { yaw: .15, pitch: .05 } });
    w.spot('bell', r.bell, { stand: [-3, -39.1], h: 1.45, zoom: 1.05 });
    w.spot('apple2', r.apple2, { word: '', stand: [-4.2, -42.2], h: 1.2, nope: ['This is an apple. Give her the bell.'] });
    w.spot('chalk2', r.chalk2, { word: '', stand: [-1.8, -42.2], h: 1.2, nope: ['This is chalk. Give her the bell.'] });
    w.spot('stone cat', r.stone, { stand: [-1.35, -42.2], h: 1.3, zoom: 1.45, sticker: { yaw: .1, pitch: .12 } });
    w.spot('star', r.star2, { word: '', stand: [-4.6, -42.2], h: 1.2, nope: ['This is a star. Get the stone cat.'] });
    // arrows
    w.way('toClass', { x: 0, z: -12.5, dir: 0, to: [0, -15.3], word: 'class' });
    w.way('toLab', { x: 3.4, z: -21.4, dir: 0, to: [3.5, -24.8], word: 'lab' });
    w.way('toLib', { x: 1.7, z: -26.5, dir: PI / 2, to: [-1.3, -26.6], word: 'library' });
    w.way('toHall', { x: -3, z: -31.4, dir: 0, to: [-3, -35.3], word: 'big hall' });
    return r;
  },
  scenes: [
    { name: 'The Long Hall', at: [0, -.9, 0], async run(s, r) {
      s.amb('school'); s.music('calm'); s.speaker('jet', 'Jet', r.jet); r.portrait.face('happy'); s.speaker('moss', 'Miss Moss', s.app.gfx.sticker(r.portrait, { size: 300, yaw: .2, pitch: .04, zoom: 1.12 }));
      await s.look([0, 1.3, -9], .5);
      await s.read('This is dot four. It is an old school.', 'Ella: It is night. No one is here.');
      s.sfx('door_slam', { vol: .35, rate: .8 }); await s.wait(1.1);
      await s.read('Ella?: Or are they?');
      s.run2(r.jet, [[-.3, -9]], { speed: 2.6, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.explore({ goal: 'Look in the hall.', need: ['bag', 'boot', 'clock'] });
      await s.spell(['b', 'a', 'g'], { pic: 'bag' });
      s.music('tense'); r.jet.stand(); await s.run2(r.jet, [[-.2, -8.2]], { speed: 3 }); r.jet.sit();
      await s.walk(-.9, -10.05, { face: [1.5, 1.1, -10.05] });
      await s.wobble(r.lockG, .9, .035, 'rattle');
      s.wobble(r.lockG, 1.2, .03, 'locker').catch(() => { });
      await s.read('A locker shakes. Rattle, rattle!');
      await s.find({ goal: 'Open the green locker.', answer: 'green', among: ['red', 'blue'] });
      await s.walk(-1.35, -10.05, { face: [.9, 1.0, -10.05] });
      await s.scare(() => {
        s.sfx('locker'); s.move(r.lockG.leaf, { ry: -2.2 }, .18, 'out').catch(() => { });
        r.mop.visible = true; s.move(r.mop, { x: .45 }, .35, 'back').catch(() => { });
        r.balls.forEach((b, i) => { b.visible = true; const tx = [.5, .1, .85, -.2, .9][i], tz = [-9.3, -10.75, -11, -9.65, -9.2][i]; const x = b.position.x, y = b.position.y, z = b.position.z; s.tween(.9 + i * .12, k => { b.position.set(x + (tx - x) * k, y + (b.R - y) * K.ease.bounce(k), z + (tz - z) * k); b.rotation.z = k * 7; }, 'lin').catch(() => { }); });
        s.wait(.5).then(() => s.sfx('thud')).catch(() => { });
      }, { at: [.7, 1.15, -10.05], hold: 1.2 });
      await s.look([.45, .95, -10.05], .5); s.snap('a');
      await s.read('Ella~: Oh! It is just a mop!');
      s.music('calm'); s.word('mop', r.mop, 'mop', { yaw: .25, pitch: .1 });
      await s.read('This is a *mop*. It looks like hair.');
      r.jet.stand(); s.run2(r.jet, [[-.6, -11.4], [-.45, -13]], { face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.look([0, .9, -13.5], .5);
      await s.go('Go to the class.', 'toClass');
    } },
    { name: 'The Class', at: [0, -15.3, 0], async run(s, r) {
      s.amb('school'); s.music('tense'); r.jet.position.set(.9, 0, -16); r.jet.rotation.y = PI; r.jet.sit();
      await s.look([-.6, 1.6, -22.8], .6);
      s.sfx('lock_click'); s.sfx('door_slam', { vol: .5 }); r.toClassDoor.userData.leaf.rotation.y = 0; s.w.shut('class'); await s.wait(.9);
      await writeBoard(s, r, 'SIT DOWN');
      await s.read('The chalk can write! It says SIT DOWN.', 'Ella~: Yes, Miss!');
      await s.walk(0, -16.4, { face: [0, 1, -18.5] });
      await s.find({ goal: 'Sit at the desk with the apple.', answer: 'apple', among: ['deskBook', 'deskPen'], ok: ['This is an *apple*. I will sit here.'] });
      await s.walk(0, -16.85, { face: [-.6, 1.75, -22.8] }); s.sfx('chair_scrape'); await s.tween(.6, k => s.p.eye = 1.25 - .12 * k);
      await writeBoard(s, r, 'WHAT IS\nTHIS?', true);
      await s.look([-.6, 1.75, -22.8], .4);
      await s.read('The board has a picture.');
      await s.spell(['c', 'a', 't'], { pic: r.catPic });
      await writeBoard(s, r, 'WELL\nDONE');
      r.boardStar.visible = true; s.sfx('star'); await s.tween(1, k => { r.boardStar.position.set(-.6 + 1.9 * k, 2.1 + Math.sin(k * PI) * .5 + .45 * k, -22.6 + .7 * k); r.boardStar.scale.setScalar(.3 + .7 * k); }, 'out');
      await s.look([-.4, 1.85, -22.8], .5); s.snap('b');
      await s.read('The board says WELL DONE.');
      await s.tween(.5, k => s.p.eye = 1.13 + .12 * k); r.chalkFloat = false; await s.move(r.chalk, { x: .85, y: 1.32, z: -21.9, rz: .35 }, .8); r.chalkFloat = true;
      s.music('calm');
      await s.explore({ goal: 'Look in the class.', need: ['globe', 'chalk', 'book'] });
      await s.ask('Whose book is it?', ['Miss Moss', 'Ella', 'Jet'], 0, { pic: 'book' });
      await s.walk(2.7, -20.5, { face: [3.3, 1.45, -23] });
      await s.read('Ella?: Who is Miss Moss?');
      s.music('tense'); s.sfx('wind_gust'); r.boardStar.visible = false; await s.wait(.6);
      s.sfx('ghost_ooh', { vol: .6 }); r.shade.visible = true; r.shade.position.set(2.5, 1.35, -23.55);
      await s.move(r.shade, { x: 4.3 }, 2.2, 'lin'); r.shade.visible = false;
      s.wobble(r.labDoor, .5, .015, 'rattle').catch(() => { });
      await s.read('Something went by the door!');
      s.sfx('door_creak'); s.w.open('lab'); await s.move(r.labDoor.userData.leaf, { ry: 1.75 }, 1.1);
      r.jet.stand(); s.run2(r.jet, [[1.4, -20], [3.0, -21.9], [3.4, -23.4], [4.4, -24.4]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.go('Go to the lab.', 'toLab');
    } },
    { name: 'The Lab', at: [3.5, -24.8, 0], async run(s, r) {
      s.amb('school'); s.music('calm'); r.jet.position.set(4.4, 0, -24.4); r.jet.rotation.y = .9; r.jet.sit();
      await s.look([4.5, 1.2, -30], .5);
      await s.explore({ goal: 'Look in the lab.', need: ['jar', 'snake', 'magnet'] });
      s.music('tense'); await s.walk(4.5, -25.5, { face: [8, 1.35, -25.5] });
      s.sfx('creak', { at: r.cup }); await s.wobble(r.cup, .6, .02); await s.move(r.cupLeaf, { ry: -.22 }, .7);
      await s.read('Creak... The tall box opens.');
      await s.scare(() => {
        r.bones.visible = true; r.boneMode = 1; s.sfx('bones'); s.move(r.cupLeaf, { ry: -2.3 }, .2, 'out').catch(() => { });
        r.pose(-2.55, -.3, 2.55, .3); s.move(r.bones, { x: 6.9 }, .3, 'back').catch(() => { }); s.wait(.5).then(() => s.sfx('bones')).catch(() => { });
      }, { at: [6.9, 1.45, -25.5], hold: 1.2 });
      await s.look([6.9, 1.3, -25.5], .4); s.snap('c');
      await s.read('Ella~: Eek! Bones!');
      s.music('calm'); s.sfx('bones', { at: r.bones, vol: .6, rate: .8 });
      await s.tween(.8, k => r.pose(-2.55 + 2.35 * k, -.3 + .3 * k, 2.55 - .65 * k, .3 + .45 * k)); r.boneMode = 2;
      s.word('skeleton', r.bones, 'skeleton', { yaw: .25, pitch: .05 });
      await s.read('It is a *skeleton*. It just wants to wave.');
      await s.yesno('Is the skeleton made of bones?', true, { pic: 'skeleton' });
      await s.walk(3.5, -28.6, { face: [3.6, 1.2, -25.4] });
      r.boneMode = 0; r.bones.skull.rotation.z = 0; s.sfx('bones', { at: r.bones }); await s.move(r.bones, { x: 3.1, z: -25.4, ry: -PI }, .9); await s.tween(.4, k => r.pose(-.2, 0, .65 + .97 * k, .75 * (1 - k))); r.boneMode = 3;
      s.sfx('lock_click'); await s.look([1.9, 1.15, -25.8], .6);
      await s.read('It points to the library.');
      await s.look([.5, 1.2, -26.5], .6); s.sfx('door_creak'); s.w.open('library'); await s.move(r.libDoor.userData.leaf, { ry: 1.75 }, 1.1);
      r.jet.stand(); s.run2(r.jet, [[1.5, -26.5], [-.2, -26.5], [-1.8, -25.6]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(3, -26.6, { face: [.5, 1, -26.5] });
      await s.go('Go to the library.', 'toLib');
    } },
    { name: 'The Library', at: [-1.3, -26.6, PI / 2], async run(s, r) {
      s.amb('school'); s.music('calm'); r.jet.position.set(-3.4, 0, -25.6); r.jet.rotation.y = 1.2; r.jet.sit();
      r.bones.position.set(3.1, 0, -25.4); r.bones.rotation.y = -PI;
      await s.look([-6, 2.2, -27.5], .6); s.sfx('bat_flap'); s.sfx('paper');
      await s.read('Look! The books can fly!', 'Ella!: They flap like birds.');
      await s.walk(-3.6, -27.4, { face: [-6.3, 1.1, -27.4] });
      for (const [i, b] of [r.bFrog, r.bFog, r.bDog].entries()) { const y = b.position.y; b.visible = true; s.sfx('bat_flap', { at: b }); if (!s.fast) b.position.y = 3; s.move(b, { y }, .9, 'out').catch(() => { }); await s.wait(.35); b.userData.i = i; }
      await s.wait(.8); s.sfx('book_drop', { at: r.bFog });
      await s.find({ goal: 'Get the book THE FOG.', answer: 'fog', among: ['frog', 'dog'], ok: ['This is THE FOG. A page falls out!'] });
      r.page.visible = true; s.sfx('paper', { at: r.page }); await s.look([-5, 1, -29], .4);
      if (!s.fast) { r.page.position.set(-5.9, 1.1, -27.6); await s.tween(1.3, k => { r.page.position.set(-5.9 + 1.2 * k + Math.sin(k * 9) * .25 * (1 - k), 1.1 * (1 - k), -27.6 - 1.7 * k); r.page.rotation.z = Math.sin(k * 11) * .5 * (1 - k); }, 'lin'); }
      r.page.position.set(-4.7, 0, -29.3); r.page.rotation.z = 0; s.sfx('magic', { at: r.page, vol: .5 });
      await s.explore({ goal: 'Look in the library.', need: ['ladder', 'page', 'photo'] });
      await s.walk(-6, -25.2, { face: [-6.6, 1.5, -23.2] }); await s.look([-6.6, 1.45, -23.2], .4); s.snap('d');
      await s.gap('Miss Moss lost her ___.', ['bell', 'bag', 'boot'], 0, { pic: 'photo' });
      await s.walk(-4.4, -28.6, { face: [-3, 1.2, -33] });
      r.pocket.visible = true; s.sfx('bell_ring', { vol: .5 });
      { const p = s.p.pos, dx = -3 - p.x, dz = -33 - p.z, d = Math.hypot(dx, dz); r.pocket.position.set(p.x + dx / d * 1.3, -.1, p.z + dz / d * 1.3); }
      r.pocket.scale.setScalar(1.1); await s.move(r.pocket, { y: .95, ry: TAU }, .9, 'out'); await s.look([r.pocket.position.x, 1.2, r.pocket.position.z], .4);
      await s.read('Ella!: I have a bell! It is from Bim!');
      s.sfx('ghost_ooh'); s.music('tense'); await s.wait(1.2); await s.move(r.pocket, { y: -.6 }, .5); r.pocket.visible = false;
      await s.look([-3, 1.3, -33], .5);
      await s.read('Ooooh... Who is that?');
      s.sfx('door_creak'); s.w.open('hall'); await s.move(r.hallDoor.userData.leaf, { ry: 1.75 }, 1.1);
      r.jet.stand(); s.run2(r.jet, [[-3, -30.6], [-3, -33.6], [-1.7, -36]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.go('Go to the big hall.', 'toHall');
    } },
    { name: 'Miss Moss', at: [-3, -35.3, 0], async run(s, r) {
      s.amb('school'); s.music('tense'); r.jet.position.set(-1.6, 0, -37.6); r.jet.rotation.y = PI; r.jet.sit();
      await s.walk(-3, -38.6, { face: [-3, 1.8, -44.2] });
      s.sfx('wind_gust'); await s.tween(1.4, k => { r.curL.rotation.y = Math.sin(k * 14) * .025 * (1 - k); r.curR.rotation.y = -Math.sin(k * 14) * .025 * (1 - k); r.curL.scale.z = r.curR.scale.z = 1 + Math.abs(Math.sin(k * 10)) * .9 * (1 - k); }, 'lin');
      await s.read('It is cold. The curtain can move.');
      await s.wait(.6);
      const M = r.moss;
      await s.scare(() => {
        s.sfx('whoosh'); s.sfx('ghost_ooh'); M.visible = true; M.face('o'); M.position.set(-3, .7, -45.5); M.scale.setScalar(1.45);
        s.move(r.curL.children[0], { x: 0 }, .1).catch(() => { }); s.move(r.curL, { x: -7.62 }, .1).catch(() => { });
        s.tween(.22, k => { r.curL.scale.x = r.curR.scale.x = 1 - .74 * k; }, 'out').catch(() => { });
        s.move(M, { z: -40.4, y: -1.75, s: 2.3 }, .38, 'out').catch(() => { });
      }, { at: [-3, 1.5, -40.6], hold: 1.3 });
      s.snap('e');
      await s.read('Ella~: A ghost!');
      s.sfx('whoosh', { vol: .5, rate: 1.5 }); M.face('stern'); await s.move(M, { z: -41.5, y: .1, s: 1.45 }, 1, 'io');
      await s.walk(-3, -38.9, { face: [-3, 1.7, -41.5] });
      s.sfx('chalk', { vol: .5 }); await s.tween(.8, k => { M.glasses.position.y = Math.sin(k * PI * 2) * .035; M.glasses.rotation.z = Math.sin(k * PI) * .12; M.aR.userData.f = k; });
      await s.read('Moss: Do not run in the hall, please.');
      s.music('calm'); M.face('happy'); s.word('ghost', M, 'ghost', { yaw: .15, pitch: .05, zoom: 1.3 });
      await s.read('It is a *ghost*. She is Miss Moss.');
      M.face('sad'); s.sfx('ghost_ooh', { vol: .4, rate: .8 });
      await s.read('Moss: Have you seen my bell? I must ring it at the end of the day.', 'Moss: No bell. No end. The day went on and on.');
      await s.ask('What does she want?', ['her bell', 'a cat', 'an apple'], 0, { pic: 'ghost' });
      r.apple2.visible = r.chalk2.visible = true; r.bell.visible = true; s.sfx('bell_ring', { vol: .5 });
      r.bell.position.set(-3, -.2, -40); await s.move(r.bell, { y: .98, z: -40.75, ry: TAU }, 1.2, 'out'); r.bell.rotation.y = 0;
      await s.walk(-3, -39.1, { face: [-3, 1.5, -41.5] });
      await s.look([-3, 1.6, -41.5], .7);
      await s.find({ goal: 'Give the bell to Miss Moss.', answer: 'bell', among: ['apple2', 'chalk2'] });
      s.sfx('magic'); await s.move(r.bell, { x: -3, y: 1.0, z: -40.98 }, 1.1); M.face('happy');
      await s.tween(.6, k => M.hug = k); s.sfx('giggle', { vol: .5, rate: .8 });
      await s.look([-3, 1.6, -41.5], .4);
      await s.read('Miss Moss is so happy. She hugs the bell.');
      r.apple2.visible = r.chalk2.visible = false;
      await s.order('She can ring the bell.');
    } },
    { name: 'Home Time', at: [-3, -39.6, 0], async run(s, r) {
      const M = r.moss; s.amb('school'); s.music('warm'); r.jet.position.set(-1.6, 0, -40.8); s.turnTo(r.jet, 'ella'); r.jet.sit();
      M.visible = true; M.face('happy'); M.position.set(-3, .1, -41.5); M.scale.setScalar(1.45); r.curL.scale.x = r.curR.scale.x = .26; r.bell.visible = true; r.bell.position.set(-3, 1.0, -40.98); M.hug = 1;
      await s.walk(-3, -38.8, { face: [-3, 1.75, -41.5] });
      await s.read('Moss: One, two, three. Ring it with me!');
      await s.tween(.4, k => { M.hug = 1 - k * .7; }); await s.move(r.bell, { x: -2.35, y: 1.45 }, .4);
      for (let i = 0; i < 3; i++) { s.sfx('bell_ring'); await s.tween(.55, k => { r.bell.rotation.z = Math.sin(k * PI * 4) * .5; }, 'lin'); } r.bell.rotation.z = 0;
      r.tickOn = 1; r.warm.userData.on = 1; r.gold.visible = true; s.sfx('magic'); s.sfx('clock_chime', { at: r.bigClock }); s.flash('#ffe9a0', .45, 1);
      r.ring.visible = true; s.tween(1.8, k => { r.ring.scale.set(.3 + 9 * k, 1, .3 + 9 * k); r.ring.material.opacity = .6 * (1 - k); }, 'out').then(() => r.ring.visible = false).catch(() => { });
      r.kids.forEach((k, i) => { k.visible = true; const x = k.position.x; if (!s.fast) k.position.y = -.8; s.wait(i * .12).then(() => s.tween(1, a => k.position.y = -.8 + 1.1 * a, 'out')).then(() => s.tween(20 + i * 2.2, a => { k.position.y = .3 + 6 * a; k.position.x = x + Math.sin(a * 8 + i) * .3; }, 'lin')).then(() => k.visible = false).catch(() => { }); });
      s.sfx('giggle'); await s.look([-3, 1.95, -41.5], 1.2);
      await s.read('Ding, ding, ding! It is home time!', 'The clock can tick. The kids can go home.');
      await s.look([-3, 1.7, -41.5], .5); await s.move(r.bell, { x: -3, y: 1.0 }, .5); await s.tween(.5, k => M.hug = .3 + .7 * k);
      await s.read('Moss: Well done, Ella. You get a gold star.');
      r.star2.visible = true; s.sfx('star'); r.star2.position.set(-3, 1.5, -40.8); await s.move(r.star2, { x: -3.9, y: .36, z: -43.66, ry: TAU * 2 }, 1.4);
      await s.match(['globe', 'snake', 'magnet', 'ghost']);
      await s.sequence(['a', 'b', 'c', 'e'], 'Tell the story. What came first?');
      r.stone.visible = true; s.sfx('magic', { at: r.stone });
      await s.read('Moss: Take this. It is very, very old.');
      await s.find({ goal: 'Get the little stone cat.', answer: 'stone cat', among: ['star'], ok: ['It is a cat made of stone. It looks like Jet!'] });
      r.jet.stand(); await s.run2(r.jet, [[-1.65, -43]], { speed: 1.8 }); s.turnTo(r.jet, r.stone); r.jet.sit();
      await s.walk(-1.5, -41.1, { face: [-2, -.1, -43.5] });
      await s.read('Ella?: Look, Jet! Is it you?');
      s.sfx('cat_meow', { at: r.jet }); s.turnTo(r.jet, 'ella');
      await s.read('Jet: Meow?');
      await s.walk(-3, -39, { face: [-3, 1.7, -41.5] });
      await s.read('Moss: It is from the cave. Good night, Ella.');
      s.sfx('ghost_ooh', { vol: .5, rate: 1.2 }); s.sfx('bell_ring', { vol: .35 });
      await s.tween(2.6, k => { M.fade(k); r.bell.position.y = 1.0 + k * .4; M.position.y = .1 + k * .5; });
      M.visible = false; r.bell.visible = false;
      await s.irisClose(1); await s.finish('The end', 'Miss Moss lost her bell. Ella gave it back. Now she can rest.');
    } },
  ],
};
// the chalk flies to the board and writes; with cat = true it draws a cat too
async function writeBoard(s, r, text, cat = false) {
  r.chalkFloat = false; const c = r.chalk, put = p => { if (p) c.position.set(p[0] + .03, p[1] - .02, -22.66); };
  s.sfx('magic', { at: c, vol: .5 }); await s.move(c, { x: -2, y: 2.2, z: -22.66, rz: .6 }, .5);
  const n = text.replace('\n', '').length;
  for (let i = 1; i <= n; i++) { put(r.boardShow(text, i, cat ? 0 : null)); s.sfx('chalk', { at: c, vol: .7 }); await s.wait(.2); }
  if (cat) for (let i = 1; i <= 16; i++) { put(r.boardShow(text, n, i / 16)); if (i % 3 === 1) s.sfx('chalk', { at: c, vol: .7 }); await s.wait(.14); }
  r.boardShow(text, 999, cat ? 1 : null);
  await s.move(c, { x: 1.7, y: 1.26, z: -22.7, rz: PI / 2 }, .5);
}
