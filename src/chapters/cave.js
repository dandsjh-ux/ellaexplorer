import * as K from '../kit.js';
const { THREE, box, cyl, cone, ball, rock, lathe, tube, torus, shape, mesh, glow, group, at, dark, light, mix, rng, scatter, TAU } = K;
const V3 = THREE.Vector3, PI = Math.PI;

// ---------------- palette ----------------
const RUST = '#96432f', RUST2 = '#ab5630', OCHRE = '#c4843a', PLUM = '#71333c', SAND = '#c99a5e', TURQ = '#4fe0dc', TURQ2 = '#2bb3c0', GOLD = '#f5bd35', GOLD2 = '#ffd766', INK = '#1d1020';
const STONE = '#4a8b92', STONE_L = '#86c0b6', STONE_D = '#2c5a68', PALE = '#d9b47c';

// ---------------- the cave: one long rough tunnel. [z, half width, height] ----------------
const KEY = [[12.8, 5.2, 5], [9, 6.6, 6], [3, 6, 5.6], [-1.5, 3.1, 4.1], [-6, 2.9, 4.3], [-9, 5, 4.6], [-11, 6, 5], [-20, 6, 5.2], [-23, 2.6, 3.7], [-25.5, 5, 4.4], [-28, 6.4, 5], [-35, 6, 5.2], [-38, 3.6, 4.6], [-40.5, 5, 4.8], [-44, 6, 6.2], [-50, 6, 6], [-54, 3.6, 4.4], [-56.5, 5, 6], [-62, 11, 12.5], [-70, 11.6, 14], [-78, 11.4, 14], [-83, 9, 11.5]];
const prof = z => { for (let i = 1; i < KEY.length; i++) if (z >= KEY[i][0]) { const [z0, a0, h0] = KEY[i - 1], [z1, a1, h1] = KEY[i], k = K.clamp((z0 - z) / (z0 - z1)), t = k * k * (3 - 2 * k); return [K.lerp(a0, a1, t), K.lerp(h0, h1, t)]; } return KEY.at(-1).slice(1); };
const hash = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
const flatPatch = (z, x) => (x < 0 && z < -8.6 && z > -21.6) || (z < -59 && z > -75);
const ZONES = [[13, -8.5], [-8.5, -23.5], [-23.5, -38], [-38, -55], [-55, -85]];
const zoneOf = z => Math.max(0, ZONES.findIndex(q => z <= q[0] && z > q[1]));

function triMesh(T, C) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, K.mats.solid); m.receiveShadow = true; return m; }
function caveShell(Z) {
  const zs = []; let z = 12.8; while (z > -83) { zs.push(z); z -= z < -57 ? 1.3 : 1.05; } zs.push(-83);
  const N = 28, rings = zs.map((z, k) => { const [a, H] = prof(z); return Array.from({ length: N + 1 }, (_, i) => { const u = i / N, c = Math.cos(PI * u), sn = Math.max(0, Math.sin(PI * u)); let x = -a * Math.sign(c) * Math.abs(c) ** .5, y = i === 0 || i === N ? -.6 : H * sn ** .7; const amp = (.35 + a * .035) * (flatPatch(z, x) && y < 4.2 ? .12 : 1), d = (hash(k, i) - .42) * 2 * amp; x += Math.sign(x) * d * Math.abs(c) ** .3; if (i && i < N) y += d * sn; return [x, y, z + (hash(i, k + 9) - .5) * .5]; }); });
  const T = Z.map(() => []), C = Z.map(() => []), col = new THREE.Color();
  const tri = (zn, a, b, c, shade, m) => { const y = m ? m[1] : (a[1] + b[1] + c[1]) / 3, zz = m ? m[2] : (a[2] + b[2] + c[2]) / 3, band = Math.floor((y + Math.sin(zz * .45 + a[0]) * .35) / .95); col.set(y > prof(zz)[1] * .82 ? PLUM : [RUST, RUST2, OCHRE, RUST, PLUM, RUST2][((band % 6) + 6) % 6]); if (shade) col.multiplyScalar(shade); for (const p of [a, b, c]) { T[zn].push(...p); C[zn].push(col.r, col.g, col.b); } };
  for (let k = 0; k < zs.length - 1; k++) { const zn = zoneOf((zs[k] + zs[k + 1]) / 2); for (let i = 0; i < N; i++) { const A = rings[k][i], B = rings[k + 1][i], Cc = rings[k][i + 1], D = rings[k + 1][i + 1]; const m = [0, (A[1] + D[1]) / 2, (A[2] + D[2]) / 2]; tri(zn, A, B, Cc, 0, m); tri(zn, B, D, Cc, 0, m); } }
  // the back wall: a rough grid a bit bigger than the arch
  const G = Array.from({ length: 11 }, (_, j) => Array.from({ length: 15 }, (_, i) => [-11 + i * 22 / 14 + (hash(i, j + 40) - .5) * .9, -1 + j * 1.45 + (hash(j, i + 70) - .5) * .7, -83.3 + (hash(i + 3, j) - .5) * 1.1]));
  for (let j = 0; j < 10; j++) for (let i = 0; i < 14; i++) { const A = G[j][i], B = G[j][i + 1], Cc = G[j + 1][i], D = G[j + 1][i + 1], m = [0, (A[1] + D[1]) / 2, -83]; tri(4, A, B, Cc, .8, m); tri(4, B, D, Cc, .8, m); }
  T.forEach((t, i) => Z[i].add(triMesh(t, C[i])));
}
// height of the roof above (x,z)
const roof = (x, z) => { const [a, H] = prof(z), c = Math.min(1, Math.abs(x) / a) ** 2; return H * Math.sqrt(Math.max(0, 1 - c * c)) ** .7; };

// flat rocky floor strip
function floorStrip(g, z0, z1, c, c2, seed = 1) {
  const q = rng(seed), T = [], C = [], A = new THREE.Color(c), B = new THREE.Color(c2), col = new THREE.Color(), nz = Math.ceil((z0 - z1) / 1.4), nx = 18, W = 26;
  const P = []; for (let j = 0; j <= nz; j++) P.push(Array.from({ length: nx + 1 }, (_, i) => [-W / 2 + W * i / nx + (i && i < nx ? (q() - .5) * .7 : 0), -.02 - q() * .03, z0 - (z0 - z1) * j / nz + (j && j < nz ? (q() - .5) * .7 : 0)]));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const t of [[P[j][i], P[j][i + 1], P[j + 1][i]], [P[j][i + 1], P[j + 1][i + 1], P[j + 1][i]]]) { col.copy(A).lerp(B, q() * .7); for (const p of t) { T.push(...p); C.push(col.r, col.g, col.b); } }
  const m = triMesh(T, C); g.add(m); return m;
}
// a rock wall that closes the tunnel, with a doorway
function partition(z, { dw = 2.2, dh = 2.6, c = RUST, seed = 3 } = {}) {
  const [a, H] = prof(z), q = rng(seed), top = []; for (let i = 0; i <= 14; i++) { const u = i / 14, cs = Math.cos(PI * u); top.push([-(a + .7) * Math.sign(cs) * Math.abs(cs) ** .5, i === 0 || i === 14 ? 0 : (H + .9) * Math.sin(PI * u) ** .7]); }
  const pts = [[-dw / 2, 0], [-dw / 2, dh * .86], [-dw * .34, dh], [dw * .34, dh], [dw / 2, dh * .86], [dw / 2, 0], ...top.reverse()];
  const stones = []; for (let i = 0; i < 26; i++) { const x = (q() - .5) * 2 * a, y = q() * H; if (Math.abs(x) < dw / 2 + .5 && y < dh + .5) continue; if (Math.abs(x) < 3 && y < 4.4) continue; stones.push(rock(.25 + q() * .35, q() < .5 ? RUST2 : PLUM, { x, y, z: 0, sz: .7 })); }
  return mesh(shape(pts, .8, c), stones, [-1, 1].map(s => [0, 1, 2, 3].map(i => box(.34, dh * .22, .95, i % 2 ? OCHRE : light(OCHRE, .12), { x: s * (dw / 2 + .17), y: i * dh * .22 }))), box(dw + .9, .34, .95, OCHRE, { y: dh }));
}
// turquoise crystals
function crystals(n, s = 1, seed = 1) { const q = rng(seed), g = []; for (let i = 0; i < n; i++) { const h = (.35 + q() * .6) * s * (i ? 1 : 1.5), r = h * .16, x = i ? (q() - .5) * .7 * s : 0, z = i ? (q() - .5) * .6 * s : 0, rz = i ? (q() - .5) * .9 - x * .6 : 0, rx = i ? (q() - .5) * .8 : 0; g.push(cyl(r, r * .85, h, i % 2 ? TURQ2 : TURQ, { seg: 6, flat: true, x, z, rz, rx }), cone(r, r * 1.8, light(TURQ, .45), { seg: 6, flat: true, x: x - Math.sin(rz) * h, y: Math.cos(rz) * Math.cos(rx) * h, z: z + Math.sin(rx) * h, rz, rx })); } return glow(g); }
const beamMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
function beam(x, y, z, h, r, c = '#9fe9ff', o = .07, tilt = .18) { const g = new THREE.Group(); for (const [k, ko] of [[1, 1], [.55, 1.2]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .35 * k, r * k, h, 16, 1, true), beamMat(c, o * ko)); m.position.y = -h / 2; g.add(m); } g.position.set(x, y, z); g.rotation.z = tilt; g.userData.noHit = true; g.userData.noSticker = true; return g; }
function pool(r, c = TURQ2) { const g = group(); const water = new THREE.Mesh(new THREE.CircleGeometry(r, 26).rotateX(-PI / 2), K.toon({ color: c, vertexColors: false, glow: .75, transparent: true, opacity: .93 })); water.position.y = .015; const rim = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; rim.push(rock(.17 + (i % 3) * .05, i % 2 ? PLUM : RUST, { x: Math.cos(a) * r, z: Math.sin(a) * r, sy: .6 })); } const rip = glow(torus(1, .014, '#c9fff8', { rx: PI / 2 })); rip.position.y = .03; g.add(water, mesh(rim), rip); g.rip = rip; g.r = r; return g; }

// ---------------- cave paintings (our own simple old style) ----------------
const P_RED = '#b5351c', P_OCHRE = '#d9861c', P_BLACK = '#201012', P_WHITE = '#fff4dc';
const art = (w, h, draw, px = 200) => { const m = K.picture(w, h, (g, W, H) => { g.lineCap = g.lineJoin = 'round'; g.translate(W / 2, H / 2); draw(g, W / 2, H / 2); }, { px, transparent: true }); m.castShadow = false; return m; };
const line = (g, c, lw, pts) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
const blob = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
const dot = (g, c, x, y, rx, ry = rx, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); };
function patch(w, h, seed = 1) { return art(w, h, (g, X, Y) => { const q = rng(seed), P = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU, c = Math.cos(a), s = Math.sin(a), k = .9 + q() * .1; return [X * k * Math.sign(c) * Math.abs(c) ** .5, Y * k * Math.sign(s) * Math.abs(s) ** .5]; }); blob(g, '#e8c690', P); g.strokeStyle = '#8c4a28'; g.lineWidth = 7; g.stroke(); for (let i = 0; i < 90; i++) dot(g, q() < .5 ? '#d9ad72' : '#f0d6a6', (q() - .5) * X * 1.7, (q() - .5) * Y * 1.7, 2 + q() * 5); for (let i = 0; i < 16; i++) { const t = i / 16 * 2 - 1; dot(g, P_RED, t * X * .78, Y * .8 + q() * 4, 5); dot(g, P_RED, t * X * .78, -Y * .8 + q() * 4, 5); } }); }
const ART = {
  sun: {
    under: null,
    parts: [(g) => { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a); line(g, P_OCHRE, 17, [[c * 88, s * 88], [c * 128, s * 128]]); line(g, P_RED, 7, [[Math.cos(a + .26) * 90, Math.sin(a + .26) * 90], [Math.cos(a + .26) * 108, Math.sin(a + .26) * 108]]); } }, (g) => { dot(g, '#f7ad12', 0, 0, 74); dot(g, P_RED, 0, 0, 52); g.strokeStyle = P_OCHRE; g.lineWidth = 9; g.beginPath(); for (let a = 0; a < 15; a += .25) { const r = a * 2.6; g[a ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }],
  },
  boat: {
    under: g => { for (let k = 0; k < 2; k++) { g.strokeStyle = k ? P_WHITE : '#23767a'; g.lineWidth = 9; g.beginPath(); for (let x = -130; x <= 130; x += 4) g[x > -130 ? 'lineTo' : 'moveTo'](x, 80 + k * 30 + Math.sin(x * .075 + k) * 10); g.stroke(); } },
    parts: [g => { blob(g, P_RED, [[-145, -5], [-110, 30], [-80, 62], [80, 62], [110, 30], [145, -20], [95, 18], [-95, 18]]); line(g, P_WHITE, 7, [[-92, 40], [92, 40]]); for (const x of [-62, 0, 62]) { dot(g, P_BLACK, x, -55, 17); line(g, P_BLACK, 13, [[x, -38], [x, 16]]); line(g, P_BLACK, 9, [[x - 26, -10], [x, -28], [x + 26, -10]]); } line(g, P_OCHRE, 7, [[26, -10], [46, 86]]); line(g, P_OCHRE, 7, [[-88, -10], [-108, 86]]); }],
  },
  deer: {
    under: g => { line(g, '#8c4a28', 6, [[-135, 108], [-40, 112], [60, 106], [135, 110]]); },
    parts: [g => { dot(g, P_RED, -12, 15, 78, 40, -.06); blob(g, P_RED, [[30, 0], [68, -62], [92, -52], [62, 30]]); dot(g, P_RED, 90, -62, 30, 18, .25); blob(g, P_RED, [[76, -74], [66, -98], [88, -78]]); dot(g, P_WHITE, 92, -66, 5); dot(g, P_BLACK, 118, -56, 7); for (const [a, b, c] of [[[30, 35], [78, 62], [112, 94]], [[20, 40], [48, 82], [52, 108]], [[-60, 35], [-102, 58], [-128, 92]], [[-48, 40], [-52, 80], [-82, 108]]]) line(g, P_RED, 13, [a, b, c]); blob(g, P_WHITE, [[-84, 0], [-116, -18], [-92, 20]]); for (const s of [0, 1]) { const x = 72 + s * 16, d = s ? 1 : -1; line(g, P_BLACK, 8, [[x, -76], [x + d * 8 - 12, -104], [x - 34 + s * 66, -118]]); line(g, P_BLACK, 6, [[x + d * 4 - 8, -96], [x + d * 24, -112]]); } for (const [x, y] of [[-40, 6], [-16, 18], [10, 4], [-58, 22]]) dot(g, P_OCHRE, x, y, 8); }],
  },
  king: {
    under: g => { for (const x of [-105, 105]) for (let i = 0; i < 6; i++) dot(g, P_OCHRE, x, -40 + i * 28, 7); },
    parts: [g => { blob(g, P_RED, [[-28, -22], [28, -22], [52, 82], [-52, 82]]); for (const y of [12, 44]) line(g, P_WHITE, 7, [[-42 + y * .1, y], [42 - y * .1, y]]); line(g, P_BLACK, 13, [[-22, 84], [-28, 120]]); line(g, P_BLACK, 13, [[22, 84], [28, 120]]); dot(g, P_BLACK, 0, -44, 27); dot(g, P_WHITE, -10, -47, 5); dot(g, P_WHITE, 10, -47, 5); line(g, P_WHITE, 4, [[-10, -32], [0, -28], [10, -32]]); line(g, P_BLACK, 11, [[-30, -10], [-68, 22], [-76, 0]]); line(g, P_BLACK, 11, [[30, -10], [72, 8]]); line(g, P_OCHRE, 10, [[76, -60], [76, 120]]); dot(g, P_OCHRE, 76, -68, 15); },
      g => { blob(g, P_OCHRE, [[-52, -66], [-34, -138], [0, -150], [34, -138], [52, -66]]); line(g, P_BLACK, 8, [[-56, -66], [56, -66]]); line(g, P_RED, 11, [[-42, -96], [42, -96]]); line(g, P_WHITE, 9, [[-35, -120], [35, -120]]); dot(g, P_RED, 0, -143, 9); }],
  },
};
function catPainting() {
  const g = new THREE.Group(), back = patch(1.7, 1.55, 9); g.add(back);
  const body = art(1.7, 1.55, c => { c.strokeStyle = P_BLACK; c.lineWidth = 17; c.beginPath(); c.moveTo(-55, 100); c.bezierCurveTo(-150, 110, -150, 20, -105, -5); c.stroke(); dot(c, P_BLACK, -18, 58, 62, 58); blob(c, P_BLACK, [[-48, 30], [-26, -42], [30, -42], [48, 40], [40, 112], [-50, 112]]); line(c, P_BLACK, 24, [[-2, 50], [-2, 112]]); line(c, P_WHITE, 5, [[-18, 80], [-20, 112]]); for (const x of [-42, -2]) dot(c, P_BLACK, x, 113, 20, 11); }, 200);
  const head = art(1.0, .9, c => { dot(c, P_BLACK, 0, 6, 56, 47); blob(c, P_BLACK, [[-53, -8], [-50, -78], [-10, -36]]); blob(c, P_BLACK, [[53, -8], [50, -78], [10, -36]]); blob(c, P_RED, [[-42, -24], [-42, -58], [-22, -36]]); blob(c, P_RED, [[42, -24], [42, -58], [22, -36]]); for (const s of [-1, 1]) { dot(c, P_WHITE, s * 22, -2, 14, 11); dot(c, P_BLACK, s * 22, -2, 4, 9); line(c, P_WHITE, 3, [[s * 18, 22], [s * 72, 14]]); line(c, P_WHITE, 3, [[s * 18, 28], [s * 70, 34]]); } blob(c, P_RED, [[-7, 17], [7, 17], [0, 26]]); }, 200);
  const ring = art(1.0, .5, c => { c.strokeStyle = '#8a5206'; c.lineWidth = 26; c.beginPath(); c.ellipse(0, -14, 40, 25, 0, .15, PI - .15); c.stroke(); c.strokeStyle = '#ffc61e'; c.lineWidth = 17; c.stroke(); c.lineWidth = 9; c.beginPath(); c.arc(0, 24, 13, 0, TAU); c.stroke(); });
  const paw = art(.34, .8, (c, X, Y) => { line(c, P_BLACK, 25, [[0, -Y + 16], [0, Y - 24]]); dot(c, P_BLACK, 0, Y - 22, 22, 20); for (const x of [-11, 0, 11]) line(c, P_WHITE, 3, [[x, Y - 14], [x, Y - 3]]); });
  const headG = group(head), pawG = group(paw); paw.position.y = -.34;
  body.position.z = .012; headG.position.set(.03, .25, .022); ring.position.set(.03, .0, .03); pawG.position.set(.13, -.08, .036); g.add(body, headG, ring, pawG); g.head = headG; g.paw = pawG; return g;
}
function painting(kind, seed) {
  if (kind === 'cat') return catPainting();
  const g = new THREE.Group(), A = ART[kind]; g.add(patch(1.7, 1.55, seed));
  if (A.under) { const u = art(1.5, 1.35, A.under); u.position.z = .012; g.add(u); }
  g.bits = A.parts.map((d, i) => { const m = art(1.5, 1.5, d); m.position.z = .022 + i * .01; g.add(m); return m; }); return g;
}
function girlPainting() {
  const g = new THREE.Group(); g.add(patch(3.4, 2.7, 21)); const p = art(3.2, 2.5, c => {
    c.fillStyle = 'rgba(255,190,20,.55)'; c.beginPath(); c.moveTo(-18, 0); c.lineTo(296, -150); c.lineTo(296, 60); c.closePath(); c.fill(); for (const [a, b] of [[240, -105], [260, -40], [250, 25]]) line(c, '#f7a90c', 8, [[a - 40, b * .65], [a, b]]);
    const x = -130; blob(c, '#ffc814', [[x - 34, -50], [x + 34, -50], [x + 72, 130], [x - 72, 130]]); line(c, '#8a4a06', 9, [[x - 34, -50], [x - 72, 130], [x + 72, 130], [x + 34, -50]]); for (const y of [-10, 30, 70]) dot(c, '#8a4a06', x, y, 8);
    dot(c, P_BLACK, x, -105, 70, 66); dot(c, '#d98a58', x + 6, -96, 46, 44); blob(c, P_BLACK, [[x - 48, -118], [x + 52, -122], [x + 40, -152], [x - 30, -156]]); dot(c, P_BLACK, x - 8, -96, 6); dot(c, P_BLACK, x + 28, -96, 6); line(c, P_RED, 6, [[x - 2, -74], [x + 10, -68], [x + 24, -74]]);
    line(c, P_RED, 17, [[x - 32, -48], [x + 32, -48]]); line(c, '#ffc814', 22, [[x + 30, -30], [x + 100, -5]]); dot(c, '#d98a58', x + 108, -3, 14); line(c, P_BLACK, 24, [[x + 100, -2], [x + 140, -12]]); dot(c, P_RED, x + 146, -13, 20); dot(c, '#fff6b0', x + 154, -15, 12);
    line(c, P_BLACK, 18, [[x - 28, 132], [x - 30, 196]]); line(c, P_BLACK, 18, [[x + 28, 132], [x + 30, 196]]); dot(c, P_RED, x - 22, 200, 26, 13); dot(c, P_RED, x + 40, 200, 26, 13);
    const k = 120; dot(c, P_BLACK, k, 140, 58, 66); dot(c, P_BLACK, k, 55, 52, 45); blob(c, P_BLACK, [[k - 50, 40], [k - 44, -30], [k - 8, 14]]); blob(c, P_BLACK, [[k + 50, 40], [k + 44, -30], [k + 8, 14]]); for (const s of [-1, 1]) { dot(c, P_WHITE, k + s * 21, 48, 13, 10); dot(c, P_BLACK, k + s * 21, 48, 4, 8); } blob(c, P_OCHRE, [[k - 7, 66], [k + 7, 66], [k, 75]]); line(c, '#ffc61e', 14, [[k - 36, 90], [k, 102], [k + 36, 90]]); c.strokeStyle = P_BLACK; c.lineWidth = 20; c.beginPath(); c.moveTo(k + 40, 190); c.bezierCurveTo(k + 150, 200, k + 140, 90, k + 100, 80); c.stroke(); for (const s of [-24, 24]) dot(c, P_BLACK, k + s, 200, 22, 13);
    for (const [hx, hy] of [[-260, -130], [262, 150]]) { dot(c, P_RED, hx, hy, 17, 20); for (let i = -2; i <= 2; i++) line(c, P_RED, 9, [[hx + i * 6, hy - 8], [hx + i * 12, hy - 40 + Math.abs(i) * 7]]); }
  }, 190); p.position.z = .016; g.add(p); return g;
}

// ---------------- things ----------------
function ropeThing() { const top = 3.3, len = 2.05, g = [], strand = k => tube(Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = t * 34 + k * TAU / 3; return [Math.cos(a) * .045, -t * len, Math.sin(a) * .045]; }), .048, k ? (k === 1 ? '#e5bd78' : '#d5a862') : '#f0d196', { seg: 90, seg2: 6 }); g.push(strand(0), strand(1), strand(2), torus(.09, .05, '#9a6a34', { y: -.12, rx: PI / 2 }), ball(.15, '#dcb06a', { y: -len + .25, sy: .85 }), torus(.12, .035, '#9a6a34', { y: -len + .25, rx: PI / 2 })); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.push(cyl(.008, .022, .32, '#f0d196', { x: Math.cos(a) * .06, z: Math.sin(a) * .06, y: -len - .2, rz: Math.cos(a) * .28, rx: -Math.sin(a) * .28, seg: 5 })); } const swing = group(mesh(g)); swing.position.y = top; const o = group(swing); o.swing = swing; return o; }
// a tube that gets thinner, coloured in bands: f(t) -> [x, y, z, radius]
function horn(f, n, m, colour) { const rings = Array.from({ length: n + 1 }, (_, i) => { const [x, y, z, r] = f(i / n), [x2, y2] = f(Math.min(1, i / n + .004)), [x0, y0] = f(Math.max(0, i / n - .004)); const tx = x2 - x0, ty = y2 - y0, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l; return Array.from({ length: m + 1 }, (_, j) => { const a = j / m * TAU; return [x + nx * Math.cos(a) * r, y + ny * Math.cos(a) * r, z + Math.sin(a) * r * .8]; }); }); const T = [], C = [], c = new THREE.Color(); for (let i = 0; i < n; i++) { c.set(colour(i)); for (let j = 0; j < m; j++) for (const p of [rings[i][j], rings[i + 1][j], rings[i][j + 1], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]]) { T.push(...p); C.push(c.r, c.g, c.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(T), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals(); return g; }
function shellThing() {
  const path = t => { const a = -1.25 + t * 4.6 * PI, k = Math.exp(-t * 2.7), R = .5 * k; return [Math.cos(a) * R, .64 + Math.sin(a) * R, t * .16, .27 * k + .012]; };
  const body = horn(path, 130, 16, i => i % 8 < 2 ? '#e8705c' : i % 8 < 5 ? '#ffd9b8' : '#fff0d8'), line = tube(Array.from({ length: 80 }, (_, i) => { const [x, y, z, r] = path(i / 79), d = Math.hypot(x, y - .64) || 1; return [x - x / d * r * .8, y - (y - .64) / d * r * .8, z + r * .62]; }), .018, '#a8402f', { seg: 160, seg2: 5 });
  const lip = path(0), o = group(mesh(body, line, torus(.2, .065, '#ff8fa0', { x: lip[0], y: lip[1], z: lip[2] + .1, ry: .3, rz: .5, sy: .82 })));
  o.inside = glow(ball(.19, '#8df6f0', { sz: .5, sy: .8 })); o.inside.position.set(lip[0], lip[1], lip[2] + .08); o.add(o.inside); return o;
}
function crabThing() {
  const red = '#e8412f', red2 = '#c22c25', body = mesh(ball(.3, red, { sx: 1.45, sy: .72, sz: .95, y: .27, seg: 20 }), [-1, 0, 1].map(i => ball(.05, '#ff8a5a', { x: i * .17, y: .47 - Math.abs(i) * .03, z: -.03, sy: .5 })), [-1, 1].map(a => [cyl(.028, .032, .2, red, { x: a * .12, y: .42, z: .17 }), ball(.085, '#fff', { x: a * .12, y: .66, z: .17 }), ball(.042, INK, { x: a * .12, y: .66, z: .245 }), [-.2, .02, .22].map((z, k) => tube([[a * .34, .26, z * .7], [a * .62, .32, z], [a * .74, .02, z * 1.25]], .036, red2, { seg: 8 }))]), torus(.11, .016, INK, { arc: PI, rz: PI, y: .28, z: .285 }));
  const claws = [-1, 1].map(a => { const arm = mesh(tube([[0, 0, 0], [a * .2, .08, .1], [a * .24, .26, .16]], .055, red2, { seg: 8 })), top = group(mesh(shape([[0, 0], [.04, .2], [-.02, .29], [-.12, .16], [-.1, 0]].map(([x, y]) => [x * a * -1, y]), .11, red))), low = group(mesh(shape([[0, 0], [.1, .06], [.14, .22], [.04, .16], [-.02, .05]].map(([x, y]) => [x * a, y]), .1, red))), hand = group(mesh(ball(.13, red, { sy: .9, sz: .8 })), top, low); hand.position.set(a * .25, .3, .17); top.position.set(-a * .04, .08, 0); low.position.set(a * .03, .06, 0); const c = group(arm, hand); c.position.set(a * .36, .28, .16); c.low = low; c.top = top; return c; });
  const o = group(body, claws); o.claws = claws; return o;
}
function batThing({ hang = true } = {}) {
  const c = '#7a5294', wing = (a, open) => mesh(shape(open ? [[0, .05], [.22, .2], [.5, .16], [.44, .03], [.38, .08], [.3, -.05], [.22, .02], [.12, -.1], [0, -.08]].map(([x, y]) => [x * a, y]) : [[0, .12], [.11, .06], [.14, -.12], [.07, -.08], [.03, -.2], [0, -.13]].map(([x, y]) => [x * a, y]), .025, '#54346e'));
  const body = mesh(ball(.15, c, { sy: 1.12 }), ball(.09, light(c, .28), { y: -.02, z: .1, sz: .6 }), [-1, 1].map(a => [cone(.07, .17, c, { x: a * .085, y: .11, rz: -a * .35, seg: 8 }), cone(.035, .1, '#e58aa6', { x: a * .09, y: .13, z: .035, rz: -a * .35, seg: 8 })]));
  const eyes = group(glow([-1, 1].map(a => [ball(.042, '#fff', { x: a * .056, sz: .5 }), ball(.022, INK, { x: a * .056, z: .022 })]))); eyes.position.set(0, .04, .14);
  const mouth = group(mesh(ball(.035, '#4a1830', { sz: .4 }))); mouth.position.set(0, -.042, .155); mouth.scale.y = .3;
  const wings = [-1, 1].map(a => { const w = group(wing(a, !hang)); w.position.set(a * (hang ? .1 : .11), hang ? -.02 : 0, hang ? .06 : 0); w.a = a; return w; });
  const inner = group(body, eyes, mouth, wings), o = group(inner); o.inner = inner; o.eyes = eyes; o.mouth = mouth; o.wings = wings; return o;
}
function potThing() {
  const clay = '#d2693a', pot = mesh(lathe([[0, 0], [.24, 0], [.42, .28], [.45, .55], [.34, .86], [.2, 1.02], [.2, 1.14], [.29, 1.2], [.27, 1.26], [.18, 1.24], [.16, 1.1], [0, 1.1]], clay, { seg: 24 }), [[.452, .5], [.365, .8]].map(([r, y]) => cyl(r - .012, r + .004, .07, '#fff0d0', { y, open: true, seg: 24 })), Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return shape([[-.08, 0], [0, .15], [.08, 0]], .02, '#2b8f96', { x: Math.sin(a) * .452, z: Math.cos(a) * .452, y: .6, ry: a, rx: -.12 }); }), cyl(.17, .17, .02, INK, { y: 1.11 }));
  const mouse = group(mesh(ball(.13, '#b9b0c8', { sy: 1.15 }), [-1, 1].map(a => [ball(.085, '#b9b0c8', { x: a * .11, y: .15, sz: .35 }), ball(.055, '#f2a0b4', { x: a * .11, y: .15, z: .028, sz: .25 }), ball(.024, INK, { x: a * .05, y: .05, z: .12 }), cyl(.003, .003, .2, '#fff', { mid: true, rz: PI / 2 + a * .15, x: a * .12, y: -.01, z: .12 })]), ball(.028, '#ff7a9a', { y: -.005, z: .145 })));
  mouse.position.y = .92; mouse.visible = false; const o = group(pot, mouse); o.mouse = mouse; return o;
}
function crownThing() { const g = [cyl(.26, .24, .16, GOLD, { open: true, seg: 30 }), cyl(.235, .215, .15, dark(GOLD, .3), { open: true, seg: 30, sx: -1 }), torus(.262, .022, GOLD2, { rx: PI / 2, y: .16 }), torus(.243, .026, GOLD2, { rx: PI / 2 })]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.push(cone(.085, .25, GOLD, { x: Math.sin(a) * .245, z: Math.cos(a) * .245, y: .15, seg: 4, sz: .5, ry: a }), ball(.038, GOLD2, { x: Math.sin(a) * .245, z: Math.cos(a) * .245, y: .41 })); if (i) g.push(ball(.035, '#ff5a6e', { x: Math.sin(a) * .262, z: Math.cos(a) * .262, y: .08, sz: .6, ry: a })); } const m = mesh(g), gem = glow(ball(.072, '#3a8cff', { y: .09, z: .26, sz: .5, sy: 1.15 }), ball(.022, '#d8f0ff', { x: -.022, y: .115, z: .295 })); return group(m, gem); }
function drumThing() {
  const g = [lathe([[0, 0], [.38, 0], [.47, .2], [.49, .38], [.45, .66], [.4, .74], [0, .74]], '#b8302f', { seg: 26 }), cyl(.42, .42, .05, '#f7e3b8', { y: .74, seg: 28 }), torus(.425, .035, GOLD, { rx: PI / 2, y: .74 }), torus(.39, .035, GOLD, { rx: PI / 2, y: .03 })];
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + .5) / 10 * TAU, c = (i + 1) / 10 * TAU, p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; g.push(tube([p(a, .43, .7), p(b, .52, .12), p(c, .43, .7)], .017, '#fff0c8', { seg: 14, seg2: 5 })); }
  const stick = a => group(mesh(cyl(.022, .022, .55, '#8a5638', { rz: a * 1.0, x: a * .0 }), ball(.07, '#f7e3b8', { x: -Math.sin(a * 1.0) * .55, y: Math.cos(1.0) * .55 }))); const s1 = stick(1), s2 = stick(-1); s1.position.set(.08, .8, .05); s2.position.set(-.08, .8, -.05); const o = group(mesh(g), s1, s2); o.sticks = [s1, s2]; return o;
}
const catFace = size => K.picture(size, size, (g, W, H) => { const X = W / 2; g.translate(X, X); g.lineCap = g.lineJoin = 'round'; dot(g, '#1f8d92', 0, 0, X); dot(g, '#f8e3b4', 0, 0, X * .8); blob(g, P_BLACK, [[-78, -10], [-84, -100], [-22, -55]]); blob(g, P_BLACK, [[78, -10], [84, -100], [22, -55]]); dot(g, P_BLACK, 0, 10, 82, 72); blob(g, '#e0685a', [[-66, -38], [-70, -74], [-40, -52]]); blob(g, '#e0685a', [[66, -38], [70, -74], [40, -52]]); for (const s of [-1, 1]) { dot(g, '#ffd227', s * 34, -5, 22, 18); dot(g, P_BLACK, s * 34, -5, 6, 15); for (const dy of [0, 16]) line(g, P_WHITE, 5, [[s * 22, 34 + dy * .5], [s * 100, 24 + dy * 1.6]]); } blob(g, '#e0685a', [[-11, 26], [11, 26], [0, 39]]); line(g, P_WHITE, 4, [[-17, 52], [0, 42], [17, 52]]); }, { px: 240, transparent: true });
function shieldThing() {
  const face = catFace(1.1); face.position.z = .07;
  const disc = group(mesh(cyl(.6, .6, .1, '#1f8d92', { mid: true, rx: PI / 2, seg: 32 }), torus(.6, .06, GOLD, { seg: 40 }), Array.from({ length: 10 }, (_, i) => ball(.035, GOLD2, { x: Math.cos(i / 10 * TAU) * .52, y: Math.sin(i / 10 * TAU) * .52, z: .06 }))), face); disc.position.set(0, 1.05, 0); disc.rotation.x = -.08;
  const o = group(mesh(box(.12, .5, .12, '#8a5638', { x: -.3, z: -.12, rz: -.12 }), box(.12, .5, .12, '#8a5638', { x: .3, z: -.12, rz: .12 }), box(1, .1, .45, '#6b3f2e')), disc); o.disc = disc; return o;
}
function maskThing() {
  const face = [ball(.56, GOLD, { sy: 1.2, sz: .38 }), ball(.11, GOLD2, { y: -.03, z: .22, sy: 1.8, sz: .9 }), ball(.1, GOLD2, { x: -.29, y: -.12, z: .15, sz: .4 }), ball(.1, GOLD2, { x: .29, y: -.12, z: .15, sz: .4 })];
  const hd = []; for (let i = 0; i <= 10; i++) { const a = -.32 + i / 10 * (PI + .64), c = Math.cos(a), sn = Math.sin(a); hd.push(box(.3, .44, .1, i % 2 ? '#1f9aa4' : GOLD2, { x: c * .66, y: sn * .74, z: -.06, rz: Math.atan2(sn, c) - PI / 2, mid: true })); }
  for (const a of [-1, 1]) hd.push(box(.2, .62, .09, '#1f9aa4', { x: a * .64, y: -.48, mid: true, z: -.05 }), box(.21, .08, .1, GOLD2, { x: a * .64, y: -.4, mid: true, z: -.04 }), torus(.1, .025, GOLD2, { x: a * .66, y: -.86, z: -.02 }));
  hd.push(ball(.1, '#d8433f', { y: .52, z: .18, sz: .6 }), torus(.11, .028, GOLD2, { y: .52, z: .21 }));
  const shut = group(mesh([-1, 1].map(a => [ball(.15, dark(GOLD, .12), { x: a * .22, y: .13, z: .18, sy: .7, sz: .35 }), torus(.12, .026, INK, { x: a * .22, y: .17, z: .245, arc: PI, rz: PI })])));
  const eyes = group(glow([-1, 1].map(a => [ball(.15, '#4dff7a', { x: a * .22, y: 0, sy: .8, sz: .25 }), ball(.045, INK, { x: a * .22, z: .04, sy: 1.6, sz: .3 })]))); eyes.position.set(0, .14, .235); eyes.scale.y = .01; eyes.visible = false;
  const brows = mesh([-1, 1].map(a => box(.3, .055, .07, INK, { x: a * .22, y: .3, z: .19, rz: a * .12, mid: true })));
  const hole = group(mesh(ball(.2, '#2a0d20', { sy: .9, sz: .15 }))); hole.position.set(0, -.34, .17); hole.scale.y = .15;
  const jaw = group(mesh(ball(.3, GOLD, { y: -.14, sy: .55, sz: .42 }), torus(.17, .03, '#b0332c', { y: -.015, z: .1, arc: PI, rz: PI, sy: .25 }), box(.3, .04, .05, '#b0332c', { y: -.035, z: .11, mid: true }))); jaw.position.set(0, -.36, .1);
  const o = group(mesh(face, hd), shut, eyes, brows, hole, jaw); o.eyes = eyes; o.shut = shut; o.jaw = jaw; o.hole = hole;
  o.pose = k => { eyes.visible = k > .02; eyes.scale.y = Math.max(.01, k); shut.visible = k < .4; jaw.position.y = -.36 - .2 * k; hole.scale.y = .15 + .95 * k; hole.position.y = -.36 - .03 * k; brows.position.y = .06 * k; }; return o;
}
// a tail: a round tube that gets thinner towards the tip
function tail(pts, r0, r1, c) { const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n = 40, m = 14, g = new THREE.TubeGeometry(curve, n, 1, m), P = g.attributes.position, o = new V3(), v = new V3(); for (let i = 0; i <= n; i++) { curve.getPointAt(i / n, o); for (let j = 0; j <= m; j++) { const k = i * (m + 1) + j; v.fromBufferAttribute(P, k).sub(o).multiplyScalar(K.lerp(r0, r1, i / n)).add(o); P.setXYZ(k, v.x, v.y, v.z); } } g.computeVertexNormals(); return K.paint(g, c); }
// the Great Cat. About 8.6 m high, faces +z, stands on y=0.
function greatCat([S, L, D] = [STONE, STONE_L, STONE_D]) {
  const g = [];
  g.push(box(7.4, .5, 6, D, { z: .1 }), box(7.6, .12, 6.2, GOLD, { y: .38, z: .1 }), Array.from({ length: 9 }, (_, i) => ball(.11, i % 2 ? TURQ2 : GOLD2, { x: -3.2 + i * .8, y: .22, z: 3.1, sz: .4 })));
  for (const a of [-1, 1]) g.push(ball(1.35, S, { x: a * 1.75, y: 1.85, z: -.9, sx: .85, sy: 1.12, sz: 1.25, seg: 24, segy: 18 }), ball(.62, S, { x: a * 2.3, y: .9, z: .65, sx: .9, sy: .7, sz: 1.35 }), [-1, 0, 1].map(k => ball(.2, L, { x: a * 2.3 + k * .3, y: .72, z: 1.42, sz: 1.2 })), torus(.95, .05, D, { x: a * 2.83, y: 1.95, z: -.9, ry: PI / 2, arc: PI * 1.25, rz: .1 }));
  g.push(lathe([[0, .5], [1.5, .6], [1.85, 1.6], [1.68, 2.9], [1.38, 4.2], [1.08, 5.1], [.92, 5.9], [0, 5.9]], S, { seg: 30, sz: .92, z: -.55 }));
  g.push(ball(1.1, L, { y: 3.9, z: .12, sy: 1.45, sz: .72, seg: 24, segy: 18 }));
  for (const a of [-1, 1]) g.push(tube([[a * .72, 4.1, .35], [a * .9, 3, .95], [a * .96, 1.8, 1.45], [a * .98, .95, 1.75]], .46, S, { seg: 18, seg2: 14 }), ball(.5, S, { x: a * .73, y: 4.05, z: .35 }), torus(.49, .075, GOLD, { x: a * .965, y: 1.75, z: 1.46, rx: PI / 2 - .35 }));
  // paws: blocks. The right one has a little niche: the gap.
  const paw = [[-.82, 0], [.82, 0], [.84, .55], [.7, 1.02], [.36, 1.26], [-.36, 1.26], [-.7, 1.02], [-.84, .55]];
  g.push(shape(paw, 1.3, S, { x: -1.0, y: .5, z: 2.0 }), [-1, 0, 1].map(k => ball(.29, L, { x: -1.0 + k * .5, y: .77, z: 2.66, sy: .95, sz: .85 })));
  const gap = [[-.42, .14], [-.42, .68], [-.3, .91], [0, 1.02], [.3, .91], [.42, .68], [.42, .14]];
  g.push(shape(paw, .9, S, { x: 1.0, y: .5, z: 2.2, hole: gap }), shape(paw, .45, S, { x: 1.0, y: .5, z: 1.52 }), shape(gap, .03, '#12262f', { x: 1.0, y: .5, z: 1.76 }), box(.84, .07, .62, GOLD, { x: 1.0, y: .58, z: 2.34 }), [-1, 1].map(k => ball(.2, L, { x: 1.0 + k * .68, y: .68, z: 2.64, sz: .7 })));
  g.push(torus(.43, .045, GOLD2, { x: 1.0, y: 1.18, z: 2.66, arc: PI }), [-1, 1].map(k => box(.085, .54, .09, GOLD2, { x: 1.0 + k * .43, y: .64, z: 2.66 })));
  g.push(tail([[.6, 1.1, -2.2], [2.4, .88, -2.1], [3.2, .8, -.4], [3.2, .76, 1.3], [2.75, .74, 2.55], [2.05, .78, 2.95]], .44, .17, S), ball(.2, L, { x: 2.05, y: .78, z: 2.95, sx: 1.4 }), torus(.36, .06, GOLD, { x: 3.2, y: .8, z: -.4 }), torus(.29, .06, GOLD, { x: 3.2, y: .76, z: 1.3, ry: -.1 }));
  // collar and pendant
  g.push(torus(1.04, .17, GOLD, { y: 5.3, z: -.45, rx: PI / 2 + .22, sz: 1.4, seg: 40 }), torus(1.14, .07, TURQ2, { y: 5.08, z: -.38, rx: PI / 2 + .22, sz: 1.4, seg: 40 }), Array.from({ length: 11 }, (_, i) => { const a = -1.25 + i * .25; return cone(.11, .34, GOLD2, { x: Math.sin(a) * 1.16, z: -.38 + Math.cos(a) * 1.1, y: 4.98 - Math.cos(a) * .24, rx: PI, seg: 4 }); }));
  g.push(cyl(.55, .55, .2, GOLD, { mid: true, rx: PI / 2, y: 4.4, z: .94, seg: 30 }), torus(.55, .08, GOLD2, { y: 4.4, z: 1.02 }), ball(.3, TURQ, { y: 4.4, z: 1.02, sz: .45 }), box(.16, .34, .12, GOLD, { y: 4.85, z: .9, mid: true }));
  const statue = mesh(g); statue.castShadow = false;
  // head (turns and nods from the neck)
  const h = [];
  h.push(ball(1.42, S, { y: 1.0, z: .1, sx: 1.12, sy: .93, sz: .94, seg: 36, segy: 26 }));
  for (const a of [-1, 1]) {
    h.push(ball(.6, L, { x: a * .42, y: .46, z: 1.05, sx: 1.05, sy: .76, sz: .78, seg: 22, segy: 16 }), cone(.66, 1.55, S, { x: a * .9, y: 1.78, z: -.05, rz: -a * .25, seg: 4, ry: PI / 4, sz: .55 }), cone(.4, 1.1, '#c96a5c', { x: a * .91, y: 1.93, z: .17, rz: -a * .25, seg: 4, ry: PI / 4, sz: .3 }), torus(.19, .05, GOLD2, { x: a * 1.5, y: 2.0, z: .12 }), cone(.45, .7, S, { x: a * 1.35, y: .55, z: .25, rz: -a * 1.95, seg: 4, sz: .45 }));
    for (const [dy, e] of [[.55, .22], [.4, -.04], [.25, -.28]]) h.push(tube([[a * .62, dy, 1.52], [a * 1.3, dy + e * .5, 1.5], [a * 1.95, dy + e, 1.2]], .022, GOLD2, { seg: 8, seg2: 5 }));
    h.push(box(.6, .11, .2, D, { x: a * .56, y: 1.55, z: 1.3, rz: a * .2, mid: true }), tube([[a * .92, 1.12, 1.33], [a * 1.22, 1.02, 1.12], [a * 1.42, .84, .84]], .05, D, { seg: 8 }));
  }
  h.push(ball(.17, L, { y: .26, z: 1.22, sx: 1.6 }), shape([[-.21, 0], [.21, 0], [.04, -.21], [-.04, -.21]], .12, '#b75564', { y: .82, z: 1.66 }), tube([[0, .64, 1.68], [0, .5, 1.68]], .03, D, { seg: 4 }), tube([[-.36, .42, 1.55], [-.16, .3, 1.68], [0, .5, 1.68], [.16, .3, 1.68], [.36, .42, 1.55]], .035, D, { seg: 18 }));
  h.push(box(.14, .75, .14, GOLD, { y: 1.45, z: 1.2, rx: -.45, mid: true }), ball(.2, TURQ, { y: 1.72, z: 1.28, sz: .5 }), torus(.21, .05, GOLD, { y: 1.72, z: 1.31, rx: -.45 }), [-1, 1].map(a => [box(.09, .5, .1, D, { x: a * .3, y: 2.0, z: .94, rx: -.75, rz: -a * .2, mid: true }), box(.08, .36, .1, D, { x: a * .58, y: 1.93, z: .86, rx: -.75, rz: -a * .45, mid: true })]));
  const hm = mesh(h); hm.castShadow = false;
  const almond = (w, h) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [Math.cos(a) * w, Math.sin(a) * h * Math.abs(Math.sin(a)) ** .2]; });
  const eyes = [-1, 1].map(a => {
    const open = group(glow(shape(almond(.36, .24), .06, '#3dff8a'), shape(almond(.24, .2), .03, '#b8ffc8', { z: .025 })), glow(ball(.075, INK, { z: .055, sy: 2.4, sz: .25 }), ball(.035, '#ffffff', { x: -.08, y: .08, z: .085 }))); open.position.z = .03; open.scale.y = .01; open.visible = false;
    const lid = group(mesh(shape(almond(.35, .22), .05, dark(S, .12)), torus(.27, .028, INK, { y: .12, z: .04, arc: PI * .7, rz: PI * 1.15 }))); lid.position.z = .035;
    const rim = mesh(shape(almond(.45, .32), .08, GOLD)), e = group(rim, lid, open); e.position.set(a * .56, 1.14, 1.45); e.rotation.set(-.08, a * .27, a * .1); e.set = k => { rim.scale.y = lid.scale.y = .5 + .5 * Math.min(1, k * 2); open.visible = k > .02; open.scale.y = Math.max(.01, k); lid.visible = k < .5; }; e.open = open; return e;
  });
  const head = group(hm, eyes); head.position.set(0, 5.6, -.4);
  const o = group(statue, head); o.head = head; o.eyes = eyes; return o;
}
const mapPic = () => { const p = K.picture(1.3, .96, g => g); const { g, c } = p.userData.tex.userData, W = c.width, H = c.height, P = [[.13, .74], [.31, .3], [.5, .66], [.7, .28], [.86, .68]]; p.gold = n => { g.fillStyle = '#eed39a'; g.fillRect(0, 0, W, H); g.strokeStyle = '#8a5638'; g.lineWidth = 10; g.strokeRect(6, 6, W - 12, H - 12); g.lineWidth = 6; g.setLineDash([14, 12]); g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, y * H)); g.stroke(); g.setLineDash([]); P.forEach(([x, y], i) => { const on = i < n; dot(g, on ? '#8a5206' : '#6d1c18', x * W, y * H, on ? 30 : 22); dot(g, on ? '#ffc81e' : '#d8362c', x * W, y * H, on ? 23 : 17); if (on) dot(g, '#fff6c0', x * W - 7, y * H - 7, 7); }); p.userData.tex.needsUpdate = true; }; p.gold(0); p.userData.glow = 1; p.material = K.toon({ map: p.userData.tex, glow: .85 }); return p; };
function stoneThing(kind, seed) {
  const pics = { sun: (g) => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; line(g, '#ffd21e', 22, [[Math.cos(a) * 76, Math.sin(a) * 76], [Math.cos(a) * 110, Math.sin(a) * 110]]); } dot(g, '#ffd21e', 0, 0, 62); },
    moon: g => { g.fillStyle = '#e9f4ff'; g.beginPath(); g.arc(8, 0, 100, PI * .42, PI * 1.58); g.bezierCurveTo(-30, -50, -30, 50, 8 + Math.cos(PI * .42) * 100, Math.sin(PI * .42) * 100); g.fill(); },
    fish: g => { dot(g, '#ff8a4a', -14, 0, 80, 50); blob(g, '#ff8a4a', [[55, 0], [112, -55], [102, 0], [112, 55]]); blob(g, '#ff8a4a', [[-30, -40], [10, -76], [28, -40]]); dot(g, '#fff', -56, -10, 15); dot(g, INK, -58, -10, 8); line(g, INK, 6, [[-30, -36], [-18, 0], [-30, 36]]); },
    star: g => blob(g, '#fff06a', Array.from({ length: 10 }, (_, i) => { const a = i * PI / 5 - PI / 2, r = i % 2 ? 46 : 112; return [Math.cos(a) * r, Math.sin(a) * r + 6]; })),
    hand: g => { dot(g, '#ffb0c0', 0, 36, 55, 58); [[-44, 8, -84, -44], [-24, -4, -36, -98], [4, -8, 6, -108], [30, -4, 48, -92]].forEach(([a, b, c, d]) => line(g, '#ffb0c0', 28, [[a, b], [c, d]])); line(g, '#ffb0c0', 30, [[34, 50], [98, 4]]); } };
  const top = K.picture(1.1, 1.1, (g, W) => { g.translate(W / 2, W / 2); g.lineCap = g.lineJoin = 'round'; dot(g, '#2c5a68', 0, 0, W / 2); g.strokeStyle = '#86c0b6'; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, W / 2 - 12, 0, TAU); g.stroke(); g.scale(W / 282, W / 282); g.shadowColor = '#7ff'; g.shadowBlur = 14; pics[kind](g); }, { px: 240, transparent: true, glow: .9 });
  top.rotation.x = -PI / 2; top.position.y = .035; const tilt = group(mesh(cyl(.6, .56, .22, STONE, { y: -.2, seg: 9, flat: true })), top); tilt.rotation.x = .34; tilt.position.y = .04; const o = group(tilt, mesh(cyl(.45, .55, .5, STONE_D, { y: -.6, seg: 8, flat: true }))); o.top = top; return o;
}

export default {
  id: 'cave', title: 'The Cave of the Cat', accent: '#55dfe6',
  build(w, s) {
    const r = {}, q = rng(11);
    r.look = (gold) => w.look(gold ? { fog: '#6a4320', near: 16, far: 56, shade: '#8a3a30', ambient: .42, hatch: .1, torch: .5 } : { fog: '#12323f', near: 12, far: 46, shade: '#5a2548', ambient: .24, hatch: .13, torch: .7 });
    r.look(); w.sky({ top: '#071430', bottom: '#2a6f86', stars: 240, moon: { az: PI + .2, el: .2, size: 12, color: '#fff1c8' }, clouds: 4 }); r.sun = w.sun({ from: [3, 9, 5], power: .5, color: '#ffe0c0', shadow: true });
    const Z = ZONES.map(() => w.add(new THREE.Group()));
    w.tick(() => { const k = zoneOf(s.p.pos.z); Z.forEach((g, i) => g.visible = i >= k - 1 && i <= k + 1); });
    const W = ZONES.map(() => w.add(new THREE.Group())); caveShell(W); // the rock itself is always there, so there are never holes
    floorStrip(W[0], 13, -8.5, SAND, '#a86e40', 2); floorStrip(W[1], -8.5, -23.5, '#a5603a', '#7c3f34', 3); floorStrip(W[2], -23.5, -38, '#9c6a40', '#76443a', 4); floorStrip(W[3], -38, -42.2, '#97583a', '#6f3a36', 5); floorStrip(W[3], -51.6, -55, '#97583a', '#6f3a36', 6); floorStrip(W[4], -55, -86, '#8a5644', '#62394a', 7);
    // stalactites, stalagmites, boulders, crystals
    const stal = Z.map(() => []), stag = Z.map(() => []), rubble = Z.map(() => []);
    for (let z = 11.5; z > -82; z -= .55) { const [a, H] = prof(z), zn = zoneOf(z); for (let k = 0; k < 2; k++) { const x = (q() - .5) * a * 1.7, y = roof(x, z), big = z < -56 ? 2.3 : 1; if (y < 3.3 || (z < -36.8 && z > -39.5) || (z < -52.5 && z > -56) || (z < -70 && Math.abs(x) < 6)) continue; const sc = (.35 + q() * q() * .9) * big; stal[zn].push({ x, y: y + .15, z, s: Math.min(sc, (y - 3) / 1.5 + .15), ry: q() * 6 }); } if (q() < .55) for (const side of [-1, 1]) { if (q() < .5 || (side < 0 && flatPatch(z, -1))) continue; rubble[zn].push({ x: side * (a - .35 - q() * .3), y: .05, z, s: .4 + q() * .6, ry: q() * 6 }); if (q() < .4) stag[zn].push({ x: side * (a - .6), y: 0, z: z - .3, s: (.5 + q() * .8) * (z < -58 ? 1.7 : 1), ry: q() * 6 }); } }
    const stalM = mesh(cone(.24, 1.5, '#8a3a34', { rx: PI, seg: 7, flat: true }), cone(.14, .8, OCHRE, { rx: PI, x: .28, z: .1, seg: 6, flat: true })), stagM = mesh(cone(.34, 1.3, RUST2, { seg: 7, flat: true }), cone(.2, .7, OCHRE, { x: .34, seg: 6, flat: true })), rubM = mesh(rock(.5, '#8c4434', { sy: .7 }), rock(.28, OCHRE, { x: .5, z: .2 }));
    Z.forEach((g, i) => { for (const [m, l] of [[stalM, stal[i]], [stagM, stag[i]], [rubM, rubble[i]]]) if (l.length) { const im = scatter(m, l); im.castShadow = false; g.add(im); } });
    const CR = Z.map(() => []), crys = (zn, x, y, z, sc, seed, ry = 0, rz = 0) => { const c = crystals(6, sc, seed); c.position.set(x, y, z); c.rotation.set(0, ry, rz); c.updateMatrix(); CR[zn].push(c.geometry.applyMatrix4(c.matrix)); };
    crys(0, -5.3, 0, 5.5, 1.3, 2); crys(0, 5.2, 0, 1.5, 1.1, 3); crys(0, -3.4, 0, -.8, .8, 4); crys(0, 2.6, 0, -4, .6, 5); crys(0, -2.55, 1.4, -6.5, .5, 6, 0, -.9); crys(0, 5.6, 2.2, 7, .9, 7, 0, 1.1);
    crys(1, 5.2, 0, -12, 1.2, 8); crys(1, 5.0, 0, -18.5, 1.5, 9); crys(1, -4.9, 0, -21.3, .9, 10); crys(1, 5.6, 2.4, -15, .9, 11, 0, 1.2);
    crys(2, -5.4, 0, -26.5, 1.1, 12); crys(2, 5.6, 0, -35.5, 1.2, 13); crys(2, -1.9, 0, -23, .5, 14);
    crys(3, -5, 0, -43.5, 1.5, 15); crys(3, 5.2, 0, -47, 1.8, 16); crys(3, -5.4, 0, -50, 1.3, 17); crys(3, 4.4, 0, -51.8, .9, 18); crys(3, -5.2, 2.6, -46, 1.1, 19, 0, -1.1); crys(3, 4.9, 3, -43, 1, 20, 0, 1.1);
    for (const [x, z, sc, sd] of [[-9.5, -60, 2, 21], [9.6, -61, 2.4, 22], [-10.3, -73, 3, 23], [10, -74, 3.2, 24], [-7, -81, 3.5, 25], [7.2, -80.5, 3.8, 26], [5.6, -77, 2.2, 27], [-5.8, -76.5, 2, 28]]) crys(4, x, 0, z, sc, sd);
    CR.forEach((l, i) => { if (l.length) Z[i].add(glow(l)); });
    // pools, drips, light shafts
    const pools = [[0, 4.2, 4.6, 1.05], [1, 3.6, -20, .9], [4, -6.2, -70.6, 2], [4, 6.4, -70.8, 2.1]].map(([zn, x, z, rad]) => { const p = pool(rad); p.position.set(x, 0, z); Z[zn].add(p); return p; });
    w.tick((dt, t) => pools.forEach((p, i) => { const k = (t * .35 + i * .37) % 1; p.rip.scale.setScalar(.05 + k * p.r * .85); }));
    const drop = ball(.03, '#bffbff', { sy: 2 }), drops = [[0, 4.6, 4.6, 5.2], [1, 3.6, -20, 4.8], [0, .6, -3.4, 3.8], [3, -2.9, -45, 5]].map(([zn, x, z, h]) => { const d = glow(drop.clone()); d.position.set(x, h, z); d.userData.noHit = true; Z[zn].add(d); return { d, h }; });
    w.tick((dt, t) => drops.forEach(({ d, h }, i) => { const k = (t * .6 + i * .29) % 1; d.position.y = h * (1 - k * k); }));
    Z[0].add(beam(-2.4, 6, 4, 6.4, 1.5), beam(2, 4.6, -7.5, 4.8, .8, '#9fe9ff', .09, -.2)); Z[1].add(beam(3, 5.4, -15, 5.6, 1.3, '#ffe6b0', .05, -.2)); Z[2].add(beam(0, 5.4, -30, 5.6, 1.6, '#ffe08a', .09, .1)); Z[3].add(beam(1.5, 6.4, -45, 6.8, 2, '#9ff6ff', .08, -.15), beam(-2.5, 6, -50, 6.4, 1.2, '#9ff6ff', .08, .2));
    for (const [x, z, sc] of [[-6, -64, 1], [6.5, -68, .8]]) Z[4].add(beam(x, 13, z, 13.5, 2.4 * sc, '#bff4ff', .055, x < 0 ? .12 : -.12));
    w.motes({ n: 140, area: [-5, .3, -55, 5, 3.6, 11], color: '#ffd9a0', size: .025 }); w.motes({ n: 90, area: [-9, .5, -80, 9, 9, -56], color: '#bff8ff', size: .045 });

    // ---------- sea outside the mouth ----------
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 190).rotateX(-PI / 2), K.toon({ color: '#14546c', vertexColors: false, glow: .55 })); sea.position.set(0, -.45, 13 + 95); sea.userData.noHit = true; Z[0].add(sea);
    const waves = Z[0].add(group()) && Z[0].children.at(-1); for (let i = 0; i < 70; i++) { const d = 3 + q() * q() * 90, spread = i < 34 ? 2 + d * .12 : 30, m = glow(box(.5 + q() * 1.6 + d * .03, .02, .05 + d * .003, i < 34 ? '#ffeec0' : '#5fc4cc')); m.position.set((i < 34 ? -d * .2 : 0) + (q() - .5) * spread, -.42, 13 + d); m.userData.noHit = true; m.userData.p = q() * 6; m.userData.x = m.position.x; waves.add(m); }
    w.tick((dt, t) => waves.children.forEach(m => { m.position.x = m.userData.x + Math.sin(t * .8 + m.userData.p) * .35; m.scale.x = .75 + .25 * Math.sin(t * 1.7 + m.userData.p); }));
    Z[0].add(mesh([[-9, 16, 1.6], [8.5, 17, 2.2], [13, 26, 3], [-14, 30, 3.4]].map(([x, z, k]) => [rock(k, '#1d3346', { x, z, y: -.2, sy: 1.1 }), rock(k * .6, '#243d52', { x: x + k * .8, z: z + .5, y: -.3 })])));
    Z[0].add(mesh([-1, 1].flatMap(a => [0, 1, 2, 3, 4].map(i => rock(.75 - i * .06, i % 2 ? RUST : PLUM, { x: a * (5.3 - i * .25), y: .2 + i * .9, z: 12.6, wob: .3 })))));

    // ---------- floors ----------
    w.floor(-4, -.6, 4, 11.4, 'stone'); w.floor(-1.7, -10, 1.7, 0); w.floor(-4.6, -21, 4.6, -9); w.floor(-1.6, -26, 1.6, -20); w.floor(-4.8, -36.6, 4.8, -25); w.floor(-.95, -40, .95, -36); w.gate('in', -1.2, -38.6, 1.2, -37.4);
    w.floor(-4, -41.9, 4, -39.4); w.floor(-3, -53.4, 3, -51.8); w.floor(-.95, -57.5, .95, -53); w.gate('stone', -1.2, -54.6, 1.2, -53.6); w.floor(-8, -69.8, 8, -56.6);
    w.solid(-5.2, -80, 5.2, -71);

    // ---------- lights ----------
    const tl = (x, y, z, c, p, d, f = 0) => w.lamp(x, y, z, { color: c, power: p, dist: d, flicker: f });
    tl(0, 3.6, 5, '#ffb066', 1.5, 11); tl(-4.6, 1.2, 5.4, TURQ, 1.6, 7); tl(0, 3, -4.5, '#7fd8ff', 1.0, 8);
    r.paintLamps = [-11.8, -15, -18.4].map(z => tl(-3.2, 2.7, z, '#ffab50', 1.5, 8, .18)); r.paintLamps.forEach(l => l.userData.on = 0); tl(4, 1.8, -16, TURQ, 1.3, 8);
    tl(0, 3.7, -29, '#ffd060', 1.7, 11); tl(0, 3.3, -35.4, '#ff9a48', 1.2, 7, .12); tl(-4.5, 1.4, -27, TURQ, 1, 6);
    tl(-3.4, 2.4, -46, TURQ, 1.8, 10); tl(3.4, 2.4, -49, TURQ, 1.6, 10); tl(0, 3.4, -52.2, '#ffc070', 1.1, 8);
    r.hallL = tl(0, 10, -68, '#ffe2b8', 3.6, 28); tl(-7, 3, -71, TURQ, 1.8, 14); tl(7, 3, -71, TURQ, 1.8, 14); r.rimL = tl(0, 12.5, -77.5, '#ff9a60', 1.6, 14);
    r.eyeL = tl(0, 8.4, -69.8, '#4dff9a', 0, 12);

    // ---------- Jet ----------
    r.jet = w.add(K.cat({ c: '#241c3a' }), 1.1, 0, 7.6, PI); r.jet.sit(); s.speaker('jet', 'Jet', r.jet);
    r.tag = glow(ball(.026, '#fff2a0'), K.star(.09, .008, '#ffe25a', { z: -.008 })); r.tag.position.set(0, .265, .23); r.tag.visible = false; r.jet.add(r.tag);
    w.tick((dt, t) => { if (r.tag.visible) { r.tag.rotation.z = t * 2.4; r.tag.scale.setScalar(.8 + .4 * Math.abs(Math.sin(t * 4))); } });

    // ---------- scene 1: rope, shell, crab, bats ----------
    Z[0].add(mesh(shape([[-.2, 0], [2.4, .25], [2.4, .8], [.1, .55]], 1.3, PLUM, { x: 2.55, y: 3.15, z: 4.4 }), rock(.45, RUST, { x: 3.9, y: 3.6, z: 4.4 }), cyl(.09, .09, .9, '#8a5638', { mid: true, rx: PI / 2, x: 2.7, y: 3.34, z: 4.4 }), torus(.13, .05, '#dcb06a', { x: 2.7, y: 3.34, z: 4.75 })));
    r.rope = ropeThing(); r.rope.position.set(2.7, 0, 4.75); Z[0].add(r.rope); r.swing = .05; w.tick((dt, t) => r.rope.swing.rotation.z = Math.sin(t * 1.9) * r.swing); w.post(2.7, 4.75, .25);
    Z[0].add(mesh(rock(.62, '#7a3d40', { y: .16, sy: .55 }), rock(.3, RUST, { x: -.6, y: .1, z: .2 })).translateX(-2.6).translateZ(4.4));
    r.shell = shellThing(); r.shell.position.set(-2.55, .38, 4.55); r.shell.rotation.y = .45; r.shell.scale.setScalar(.95); Z[0].add(r.shell); w.post(-2.6, 4.45, .6); w.tick((dt, t) => r.shell.inside.scale.setScalar(1 + .06 * Math.sin(t * 2.4)));
    r.crab = crabThing(); r.crab.position.set(.3, 0, 2.6); Z[0].add(r.crab); r.snap = 0; r.crabX = .3; w.tick((dt, t) => { const k = r.snap ? Math.abs(Math.sin(t * 14)) : Math.max(0, Math.sin(t * 2.3)) * .5; r.crab.claws.forEach((c, i) => { c.low.rotation.z = (i ? -1 : 1) * k * .5; c.top.rotation.z = (i ? 1 : -1) * k * .35; }); r.crab.children[0].position.y = Math.abs(Math.sin(t * 5)) * .012; });
    // sleeping rock with the little bat
    r.bat = batThing(); r.bat.position.set(.85, 2.02, -5.2); r.bat.scale.setScalar(1.35); r.bat.inner.rotation.z = PI; r.bat.eyes.rotation.z = PI; r.bat.mouth.rotation.z = PI; Z[0].add(r.bat);
    Z[0].add(mesh(cone(.34, 2.2, '#8a3a34', { rx: PI, x: .85, y: 4.35, z: -5.22, seg: 8, flat: true }), [-1, 1].map(a => cyl(.018, .018, .16, '#3a2248', { x: .85 + a * .07, y: 2.17, z: -5.18 }))));
    r.yawnT = 9; w.tick((dt, t) => { r.yawnT += dt; const y = r.yawnT < 2 ? Math.sin(r.yawnT / 2 * PI) : 0, cyc = (t % 4.5) < .9 ? Math.sin((t % 4.5) / .9 * PI) * .6 : 0, k = Math.max(y, cyc); r.bat.mouth.scale.setScalar(1 + k * .9); r.bat.mouth.scale.y = .3 + k * 1.6; r.bat.eyes.scale.y = 1 - k * .85; r.bat.rotation.z = Math.sin(t * 1.3) * .08; });
    r.eyesUp = glow(Array.from({ length: 26 }, (_, i) => { const x = (q() - .5) * 4.2, z = -5 - q() * 3.4, y = 2.55 + q() * .9 - Math.abs(x) * .18; return [-1, 1].map(a => ball(.05, i % 3 ? '#ffe86a' : '#ff9a5a', { x: x + a * .07, y, z, sy: .85, seg: 8, segy: 6 })); })); r.eyesUp.visible = false; Z[0].add(r.eyesUp);
    w.tick((dt, t) => { if (r.eyesUp.visible) r.eyesUp.position.y = (t % 2.7) < .12 ? .02 : 0; });
    r.swarm = Array.from({ length: 16 }, (_, i) => { const b = batThing({ hang: false }); b.visible = false; b.scale.setScalar(.95 + q() * .45); b.userData.noHit = true; Z[0].add(b); return { b, i, from: new V3((q() - .5) * 2.4, 2.7 + q() * .8, -5.4 - q() * 2), mid: new V3((q() - .5) * 2.6, 1.3 + q() * 1.2, -1.6 - q() * 1.2), to: new V3((i % 4 - 1.5) * .85 + (q() - .5) * .5, 1.75 + Math.floor(i / 4) * .42 + q() * .25, -4.6 - q() * 1.6), away: new V3((q() - .5) * 7, 3.6 + q() * 2, 4 + q() * 5) }; });
    w.tick((dt, t) => r.swarm.forEach(({ b, i, to, hover }) => { if (b.userData.hover) { b.position.set(to.x + Math.sin(t * 2.3 + i) * .18, to.y + Math.sin(t * 5 + i * 2) * .07, to.z); b.rotation.set(0, Math.sin(t * 1.7 + i) * .4, 0); } if (b.visible) b.wings.forEach(wg => wg.rotation.y = wg.a * Math.sin(t * 20 + i) * .9); }));

    // ---------- scene 2: the painted wall ----------
    const PZ = { sun: -10.9, boat: -13, deer: -15.1, king: -17.2, cat: -19.3 };
    r.paint = {}; for (const [k, z] of Object.entries(PZ)) { const p = painting(k, k.length + Math.round(-z)); p.position.set(-5.42, 1.62, z); p.rotation.y = PI / 2; Z[1].add(p); r.paint[k] = p; }
    Z[1].add(mesh(box(.5, 3.1, 11.4, '#a86438', { x: -5.72, z: -15.1, y: -.1 }), Array.from({ length: 16 }, (_, i) => rock(.34, i % 2 ? RUST : OCHRE, { x: -5.7, y: 2.95 + (i % 3) * .1, z: -9.6 - i * .74 })), Array.from({ length: 14 }, (_, i) => rock(.2 + (i % 3) * .06, i % 2 ? PLUM : RUST2, { x: -5.4, y: .08, z: -9.7 - i * .82 }))));
    r.torches = [-9.85, -11.95, -14.05, -16.15, -18.25, -20.35].map(z => { const f = group(glow(ball(.11, '#ff7a2a', { sy: 1.9, y: .1 }), cone(.07, .22, '#ff9a3a', { y: .22 })), glow(ball(.065, '#ffe27a', { sy: 1.7, y: .07, x: .06 }))); f.position.set(-5.15, 2.55, z); f.visible = false; Z[1].add(f); Z[1].add(mesh(cyl(.05, .035, .42, '#6b3f2e', { rz: -.4, x: -5.32, y: 2.14, z }), cyl(.11, .07, .12, '#3a2a40', { x: -5.16, y: 2.47, z }))); return f; });
    w.tick((dt, t) => r.torches.forEach((f, i) => { if (f.visible) f.children[0].scale.set(1, 1 + .2 * Math.sin(t * 11 + i * 2.1), 1); }));
    Z[1].add(mesh([-10, -16, -22].map(z => [cyl(.4, .5, .5, RUST, { x: 5.1, z, seg: 9, flat: true }), lathe([[.14, 0], [.26, .25], [.1, .42], [.13, .48]], '#2b8f96', { x: 5.1, y: .5, z, seg: 14 })])));

    // ---------- scene 3: the gold room ----------
    const gz = Z[2], heaps = [[-4.9, -30.6, 1.3], [-4.4, -35.6, 1.45], [4.8, -27.6, 1.15], [4.9, -31.8, 1.35], [4.2, -36, 1.2], [-4.6, -26.4, .8]];
    gz.add(mesh(heaps.map(([x, z, k]) => [lathe([[1.25 * k, 0], [.9 * k, .3 * k], [.45 * k, .66 * k], [0, .82 * k]], GOLD, { x, z, seg: 14 }), ball(.25 * k, GOLD2, { x: x + .5, y: .25 * k, z: z + .45 })])));
    const coins = []; for (const [x, z, k] of heaps) for (let i = 0; i < 42; i++) { const a = q() * TAU, d = q() ** .7 * 1.45 * k; coins.push({ x: x + Math.cos(a) * d, y: Math.max(.02, .82 * k * (1 - d / (1.25 * k))) + .03, z: z + Math.sin(a) * d, rx: (q() - .5) * 1.1, rz: (q() - .5) * 1.1 }); }
    for (let i = 0; i < 80; i++) coins.push({ x: (q() < .5 ? -1 : 1) * (2 + q() * 3), y: .03, z: -26 - q() * 10.5, rx: (q() - .5) * .2 });
    { const c = scatter(mesh(cyl(.11, .11, .034, GOLD2, { mid: true, seg: 9 })), coins); c.castShadow = false; gz.add(c); }
    const glint = Array.from({ length: 22 }, (_, i) => { const c = coins[(i * 17) % coins.length], m = glow(K.star(.09, .01, '#fffbe0')); m.position.set(c.x, c.y + .12, c.z); m.userData.noHit = true; gz.add(m); return m; }); w.tick((dt, t) => glint.forEach((m, i) => m.scale.setScalar(Math.max(.001, Math.sin(t * 2 + i * 1.7) ** 9))));
    const chest = (x, z, ry) => gz.add(at(mesh(box(.9, .45, .6, '#8a4a2c'), box(.94, .08, .64, GOLD, { y: .4 }), [-.3, .3].map(a => box(.1, .46, .64, GOLD, { x: a })), ball(.32, GOLD2, { y: .45, sx: 1.25, sy: .55, sz: .85 }), box(.9, .12, .6, '#8a4a2c', { y: .66, z: -.45, rx: -1.0 })), x, 0, z, ry)); chest(4, -34.6, -.9); chest(-4.2, -32.6, 1.1);
    const stand = (x, z, h) => gz.add(at(mesh(cyl(.42, .5, .12, PALE, { seg: 12 }), cyl(.24, .3, h - .2, PALE, { seg: 12, y: .1 }), cyl(.4, .3, .12, light(PALE, .2), { y: h - .12, seg: 12 }), torus(.28, .03, TURQ2, { rx: PI / 2, y: h * .55 })), x, 0, z));
    r.pot = potThing(); r.pot.position.set(-2.9, 0, -29.3); r.pot.rotation.y = .5; gz.add(r.pot); w.post(-2.9, -29.3, .5);
    r.drum = drumThing(); r.drum.position.set(2.9, 0, -29.6); r.drum.rotation.y = -.5; gz.add(r.drum); w.post(2.9, -29.6, .55);
    stand(-2.3, -33.2, .85); w.post(-2.3, -33.2, .5); r.crown = crownThing(); r.crown.position.set(-2.3, .87, -33.2); r.crown.rotation.y = .35; r.crown.scale.setScalar(1.25); gz.add(r.crown); w.tick((dt, t) => { if (!r.floating) r.crown.rotation.y = .35 + Math.sin(t * .8) * .25; });
    r.shield = shieldThing(); r.shield.position.set(2.45, 0, -33.4); r.shield.rotation.y = -.35; gz.add(r.shield); w.post(2.45, -33.4, .55);
    r.part = partition(-38, { seed: 4, c: '#8f4434' }); r.part.position.set(0, 0, -38); W[2].add(r.part); w.solid(-5, -38.5, -1.1, -37.5); w.solid(1.1, -38.5, 5, -37.5);
    r.slab = mesh(box(2.3, 2.62, .28, STONE, { mid: false }), [.45, 1.35, 2.25].map(y => box(2.32, .1, .32, STONE_D, { y })), torus(.45, .06, GOLD, { y: 1.3, z: .16 })); r.slab.position.set(0, 0, -38.1); gz.add(r.slab);
    r.sign = K.sign('LOOK.\nDO NOT TAKE.', { w: 1.75, h: 1.0, edge: '#8a5638' }); r.sign.position.set(-2.2, 1.75, -37.48); r.sign.rotation.y = .06; gz.add(r.sign);
    r.mask = maskThing(); r.mask.position.set(0, 3.45, -37.4); r.mask.scale.setScalar(1.14); gz.add(r.mask); r.mask.pose(1); s.speaker('mask', 'Mask', s.app.gfx.sticker(r.mask, { size: 300, yaw: .12, pitch: 0 })); r.mask.pose(0);
    r.maskL = w.lamp(0, 3.3, -36.4, { color: '#4dff7a', power: 0, dist: 7 });
    const dust = Array.from({ length: 70 }, () => ({ x: (q() - .5) * 2.6, y: q() * 4, z: -36.9 - q() * .7, s: .5 + q() })); r.sand = scatter(mesh(box(.035, .12, .035, '#eac27c', { mid: true })), dust); r.sand.visible = false; r.sand.userData.noHit = true; gz.add(r.sand); r.sandT = 9;
    const M4 = new THREE.Matrix4(); w.tick((dt) => { if (r.sandT > 3) { r.sand.visible = false; return; } r.sandT += dt; r.sand.visible = true; dust.forEach((d, i) => { M4.makeScale(d.s, d.s, d.s).setPosition(d.x, 4.4 - ((d.y + r.sandT * 3) % 4.4), d.z); r.sand.setMatrixAt(i, M4); }); r.sand.instanceMatrix.needsUpdate = true; });

    // ---------- scene 4: the pool and stones ----------
    const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 9.8).rotateX(-PI / 2), K.toon({ color: '#17929e', vertexColors: false, glow: .72 })); water.position.set(0, -.2, -46.9); Z[3].add(water); w.surface = 'stone';
    Z[3].add(mesh([-42.15, -51.65].map(z => Array.from({ length: 22 }, (_, i) => rock(.2 + (i % 3) * .06, i % 2 ? PLUM : RUST2, { x: -5.6 + i * .53, y: -.12, z: z + (i % 2) * .08 - (z < -45 ? 0 : .08), sy: .55 })))));
    const ripples = Array.from({ length: 9 }, (_, i) => { const m = glow(torus(1, .012, '#bffff6', { rx: PI / 2 })); m.position.set((q() - .5) * 8, -.17, -43 - q() * 8); m.userData.noHit = true; Z[3].add(m); return m; }); w.tick((dt, t) => ripples.forEach((m, i) => { const k = (t * .22 + i * .31) % 1; m.scale.setScalar(.1 + k * 1.1); }));
    const STONES = { m1: ['moon', -1.75, -44.2], s1: ['sun', 0, -44.2], f1: ['fish', 1.75, -44.2], s2: ['star', -1.75, -47], u2: ['sun', 0, -47], h2: ['hand', 1.75, -47], s3: ['star', -1.75, -49.8], f3: ['fish', 0, -49.8], m3: ['moon', 1.75, -49.8] };
    r.st = {}; Object.entries(STONES).forEach(([id, [k, x, z]], i) => { const o = stoneThing(k, i); o.position.set(x, 0, z); Z[3].add(o); r.st[id] = o; });
    for (const id of ['s1', 's2', 'm3']) w.round(STONES[id][1], STONES[id][2], .5);
    w.tick((dt, t) => Object.values(r.st).forEach((o, i) => { if (!o.sunk) o.position.y = Math.sin(t * 1.6 + i) * .012; }));
    r.part2 = partition(-54, { seed: 8, c: '#7e3c38' }); r.part2.position.set(0, 0, -54); W[3].add(r.part2); w.solid(-5, -54.5, -1.1, -53.5); w.solid(1.1, -54.5, 5, -53.5);
    r.door = group(mesh(box(2.3, 2.64, .3, STONE), box(2.32, .14, .34, STONE_D, { y: 2.3 }), box(2.32, .14, .34, STONE_D, { y: .35 }), torus(.4, .06, GOLD, { y: 2.08, z: .17 })));
    { const f = catFace(.84); f.position.set(0, 2.08, .175); r.door.add(f); }
    r.tiles = [-.68, 0, .68].map(x => { const p = K.picture(.6, .66, g => g, { glow: .8 }); const { g, c } = p.userData.tex.userData; p.set = ch => { g.fillStyle = ch ? '#10505e' : '#122c38'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = GOLD2; g.lineWidth = 14; g.strokeRect(7, 7, c.width - 14, c.height - 14); if (ch) { g.fillStyle = '#aefdf4'; g.font = `700 ${c.height * .72}px ${K.FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, c.width / 2, c.height * .53); } p.userData.tex.needsUpdate = true; }; p.set(''); p.position.set(x, 1.3, .17); r.door.add(p); return p; });
    r.door.position.set(0, 0, -53.85); Z[3].add(r.door);
    r.blue = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 2.6), new THREE.MeshBasicMaterial({ color: '#7ff4ff', transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false })); r.blue.position.set(0, 1.3, -54.3); r.blue.visible = false; r.blue.userData.noHit = true; Z[3].add(r.blue);
    r.blueL = w.lamp(0, 1.8, -54.6, { color: '#6fe6ff', power: 0, dist: 9 });

    // ---------- scene 5: the Great Cat ----------
    const hz = Z[4];
    r.cat = greatCat(); r.cat.scale.setScalar(1.3); r.cat.position.set(0, 0, -75); hz.add(r.cat); r.cat.eyes[1].set(.8); r.catTilt = 0; r.catTurn = null;
    w.tick((dt, t) => { const h = r.cat.head; h.rotation.x = r.catTilt + Math.sin(t * .6) * .012; h.rotation.y = Math.sin(t * .37) * (r.catTilt ? .02 : .05); });
    r.cat.head.rotation.x = 0; { const tilt = r.catTilt; r.cat.eyes.forEach(e => e.set(1)); s.speaker('great', 'Great Cat', s.app.gfx.sticker(r.cat.head, { size: 300, yaw: .15, pitch: 0 })); r.cat.eyes[0].set(0); r.cat.eyes[1].set(.8); r.catTilt = tilt; }
    hz.add(mesh(cyl(1.6, 2, .3, STONE_D, { x: -6, z: -78, seg: 10 }), [-1, 1].map(a => [cyl(.7, .9, 1.2, PALE, { x: a * 7.4, z: -71.4, seg: 10 }), cyl(.55, .62, 3.4, PALE, { x: a * 7.4, y: 1.1, z: -71.4, seg: 10 }), cyl(.85, .6, .5, GOLD, { x: a * 7.4, y: 4.4, z: -71.4, seg: 10 }), [1.6, 3.7].map(y => torus(.63, .07, TURQ2, { x: a * 7.4, y, z: -71.4, rx: PI / 2 }))])));
    hz.add(mesh(torus(6.2, .5, STONE_D, { y: 8.2, z: -82, seg: 60 }), torus(5.6, .16, GOLD, { y: 8.2, z: -81.7, seg: 60 }), Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU; return ball(.24, i % 2 ? TURQ2 : GOLD2, { x: Math.cos(a) * 6.2, y: 8.2 + Math.sin(a) * 6.2, z: -81.5, sz: .5 }); })));
    for (const [rad, o] of [[5.5, .16], [3.9, .13]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(rad, 48), beamMat('#7ff0e8', o * 1.25)); m.position.set(0, 8.2, -81.9 + (6 - rad) * .05); m.userData.noHit = true; hz.add(m); }
    r.flames = [-1, 1].map(a => { const f = glow(ball(.4, '#ffb03a', { sy: 1.6, y: .5 }), ball(.22, '#ffee8a', { sy: 1.6, y: .35, z: .2 })); f.position.set(a * 7.4, 4.9, -71.4); hz.add(f); return f; }); w.tick((dt, t) => r.flames.forEach((f, i) => f.scale.set(1, 1 + .16 * Math.sin(t * 9 + i * 3), 1)));
    r.little = greatCat(['#eccf94', '#fff0c8', '#b08a58']); r.little.scale.setScalar(.09); r.little.eyes.forEach(e => e.set(1)); r.little.position.set(1.3, .9, -71.95); r.little.visible = false; hz.add(r.little);
    r.stand = group(mesh(box(.7, .05, .5, GOLD2), shape([[-.2, .09], [-.24, .3], [-.12, .44], [-.17, .6], [-.11, .72], [-.05, .65], [.05, .65], [.11, .72], [.17, .6], [.12, .44], [.24, .3], [.2, .09]], .02, '#54a6a8', { z: -.3 }), shape([[-.14, .1], [-.18, .3], [-.07, .43], [-.11, .58], [-.04, .55], [.04, .55], [.11, .58], [.07, .43], [.18, .3], [.14, .1]], .02, '#173440', { z: -.28 }))); r.stand.position.set(1.3, .83, -71.95); r.stand.scale.setScalar(1.3); hz.add(r.stand);
    r.bowl = group(mesh(lathe([[0, 0], [.2, 0], [.22, .06], [.1, .12], [.16, .18], [.46, .42], [.52, .55], [.47, .55], [.4, .45], [0, .3]], GOLD, { seg: 24 }), torus(.5, .035, GOLD2, { rx: PI / 2, y: .55 }), Array.from({ length: 8 }, (_, i) => ball(.04, TURQ2, { x: Math.sin(i / 8 * TAU) * .42, y: .4, z: Math.cos(i / 8 * TAU) * .42 })))); r.bowl.position.set(-1.9, 0, -68.8); hz.add(r.bowl); w.post(-1.9, -68.8, .5);
    r.drum2 = drumThing(); r.drum2.position.set(4.4, 0, -68.9); r.drum2.rotation.y = -.5; r.drum2.scale.setScalar(.9); hz.add(r.drum2); w.post(4.4, -68.9, .55);
    // paintings round the hall
    r.lit = []; const niche = (side, x, z, ry, W = 2.4, H = 3.2) => hz.add(at(mesh(box(W, H, .6, '#9a5636'), Array.from({ length: 7 }, (_, i) => rock(.35, i % 2 ? RUST : OCHRE, { x: -W / 2 + i * W / 6, y: H + (i % 2) * .15, z: -.05 })), rock(.45, PLUM, { x: -W / 2, y: .2 }), rock(.5, RUST, { x: W / 2, y: .2 })), x, 0, z, ry));
    for (const [k, x, z, ry, sc] of [['sun', -8.6, -68.6, .95, 1.3], ['boat', 8.6, -68.6, -.95, 1.3], ['deer', 9.5, -63, -PI / 2, 1.4], ['king', 7.6, -74.5, -.55, 1.5], ['cat', -7.6, -74.5, .55, 1.5]]) { niche(1, x - Math.sin(ry) * .34, z - Math.cos(ry) * .34, ry); const p = painting(k, 30 + x); p.position.set(x, 2, z); p.rotation.y = ry; p.scale.setScalar(sc); hz.add(p); r.lit.push(p); }
    niche(-1, -9.55, -63.4, PI / 2, 3.7, 3.4); r.girl = girlPainting(); r.girl.position.set(-9.2, 1.75, -63.4); r.girl.rotation.y = PI / 2; hz.add(r.girl);
    // ---------- map and little crown ----------
    r.map = mapPic(); r.map.visible = false; r.map.userData.noHit = true; hz.add(r.map);
    r.tiny = crownThing(); r.tiny.scale.setScalar(.36); r.tiny.visible = false; hz.add(r.tiny);

    // ---------- things to click ----------
    w.spot('rope', r.rope, { stand: [1.0, 6.7], h: 2.7, zoom: .9, sticker: { yaw: .2, pitch: .05 }, read: async s => { r.swing = .22; s.sfx('creak', { at: r.rope }); await s.read('This is a *rope*. It hangs down.'); r.swing = .05; } });
    w.spot('shell', r.shell, { stand: [-1.5, 6.1], h: 1.6, sticker: { yaw: -.45, pitch: .12 }, read: async s => { s.sfx('wind_gust', { at: r.shell, vol: .6 }); s.sfx('gem', { at: r.shell }); await s.read('This is a *shell*. It came from the sea.'); } });
    w.spot('crab', r.crab, { stand: [.2, 4.5], h: 1.0, sticker: { yaw: .15, pitch: .3 }, read: async s => { for (const x of [1.15, -.6, .3]) { s.sfx('rustle', { at: r.crab, vol: .5 }); await s.move(r.crab, { x }, .45); } r.snap = 1; for (let i = 0; i < 2; i++) { s.sfx('snap_twig', { at: r.crab }); await s.wait(.28); } await s.read('This is a red *crab*. Snap, snap!'); r.snap = 0; } });
    w.spot('bat', r.bat, { stand: [.1, -3.1], h: 2.45, zoom: 1.45, sticker: { yaw: .15, pitch: 0 }, pic: () => { const b = batThing(); b.wings.forEach(wg => wg.rotation.z = -wg.a * .55); return b; }, read: async s => { r.yawnT = 0; s.sfx('ghost_ooh', { vol: .25, rate: 1.8 }); await s.read('This is a *bat*. It just wants to sleep.'); } });
    const glowUp = async (s, p, on = true) => { const ms = []; p.traverse(n => { if (n.isMesh && n.material.userData?.glow) ms.push(n.material.userData.glow); }); const a = ms.map(m => m.value); await s.tween(.6, k => ms.forEach((m, i) => m.value = K.lerp(a[i], on ? .9 : .35, k))); };
    r.glowUp = glowUp;
    const paintSpot = (id, text, anim) => w.spot(id, r.paint[id], { stand: [-3.05, PZ[id] + .1], h: 2.62, zoom: 1.05, sticker: { yaw: 0, pitch: 0 }, read: async s => { s.sfx('magic', { at: r.paint[id], vol: .7 }); await glowUp(s, r.paint[id]); const p = r.paint[id]; await anim(s, p); await s.read(text); } });
    paintSpot('sun', 'This is the *sun*. It is red and gold.', (s, p) => s.tween(1.6, k => { p.bits[0].rotation.z = -k * TAU / 6; p.bits[1].scale.setScalar(1 + Math.sin(k * PI * 4) * .08); }));
    paintSpot('boat', 'This is a *boat*. The men are in it.', async (s, p) => { s.sfx('splash', { at: p, vol: .5 }); await s.tween(1.8, k => { const b = p.bits[0]; b.rotation.z = Math.sin(k * PI * 4) * .13 * (1 - k * .5); b.position.x = Math.sin(k * PI * 2) * .12; }, 'lin'); });
    paintSpot('deer', 'This is a *deer*. It can run.', async (s, p) => { await s.tween(1.8, k => { const b = p.bits[0]; b.position.x = Math.sin(k * PI * 2) * .2; b.position.y = Math.abs(Math.sin(k * PI * 6)) * .09; b.rotation.z = Math.sin(k * PI * 12) * .06; }, 'lin'); });
    paintSpot('king', 'This is a *king*. He has a big hat.', async (s, p) => { s.sfx('bell_ding', { at: p, vol: .5 }); await s.tween(1.4, k => { p.bits[1].position.y = Math.abs(Math.sin(k * PI * 3)) * .13 * (1 - k * .4); }, 'lin'); });
    w.spot('pcat', r.paint.cat, { word: 'cat', stand: [-3.05, PZ.cat + .1], h: 2.62, zoom: 1.1, sticker: { yaw: 0, pitch: 0 } });
    w.spot('pot', r.pot, { stand: [-1.3, -27.9], h: 1.75, zoom: .95, sticker: { yaw: .2, pitch: .2 }, read: async s => { const m = r.pot.mouse; m.visible = true; s.sfx('mouse_squeak', { at: r.pot }); await s.move(m, { y: 1.33 }, .4, 'back'); await s.read('This is a clay *pot*. A mouse lives in it!'); s.sfx('mouse_squeak', { at: r.pot, rate: 1.3 }); await s.move(m, { y: .9 }, .3, 'in'); m.visible = false; } });
    w.spot('crown', r.crown, { stand: [-1.35, -31.4], h: 1.95, zoom: 1.05, sticker: { yaw: -.25, pitch: .2 }, read: async s => { r.floating = 1; s.sfx('gem', { at: r.crown }); await s.move(r.crown, { y: 1.12, ry: .35 + TAU }, 1.3); await s.read('This is a *crown*. It was for the king.'); await s.move(r.crown, { y: .87, ry: .35 }, .6, 'bounce'); r.floating = 0; } });
    w.spot('drum', r.drum, { stand: [1.45, -28.3], h: 1.65, sticker: { yaw: .2, pitch: .35 }, read: async s => { for (let i = 0; i < 3; i++) { s.sfx('thud', { at: r.drum, rate: .75 }); s.sfx('bang_far', { at: r.drum, vol: .5 }); s.shake(.25); r.drum.sticks[i % 2].rotation.z = (i % 2 ? 1 : -1) * .5; await s.tween(.4, k => { const d = Math.sin(k * PI) * .1; r.drum.scale.set(1 + d, 1 - d, 1 + d); }, 'lin'); r.drum.sticks.forEach(t => t.rotation.z = 0); } await s.read('This is a *drum*. Boom, boom, boom!'); } });
    w.spot('shield', r.shield, { stand: [1.3, -31.5], h: 1.9, sticker: { yaw: .1, pitch: .08 }, read: async s => { s.sfx('gem', { at: r.shield, rate: .7 }); await s.tween(.8, k => r.shield.disc.rotation.z = Math.sin(k * PI * 4) * .1 * (1 - k), 'lin'); await s.read('This is a *shield*. It has a cat on it.'); } });
    w.spot('mask', r.mask, { stand: [.1, -34.3], h: 4.3, zoom: 1.3, sticker: { yaw: .15, pitch: 0 } });
    w.spot('st_m1', r.st.m1, { word: '', stand: [0, -41.6], h: .65 }); w.spot('st_s1', r.st.s1, { word: 'sun', stand: [0, -41.6], h: .65, zoom: 1.0 }); w.spot('st_f1', r.st.f1, { word: '', stand: [0, -41.6], h: .65 });
    w.spot('st_s2', r.st.s2, { word: 'star', stand: [0, -44.2], h: .65, zoom: 1.0 }); w.spot('st_u2', r.st.u2, { word: '', stand: [0, -44.2], h: .65 }); w.spot('st_h2', r.st.h2, { word: '', stand: [0, -44.2], h: .65 });
    w.spot('st_s3', r.st.s3, { word: '', stand: [-1.75, -47], h: .65 }); w.spot('st_f3', r.st.f3, { word: '', stand: [-1.75, -47], h: .65 }); w.spot('st_m3', r.st.m3, { word: 'moon', stand: [-1.75, -47], h: .65, zoom: 1.0 });
    w.spot('stand', r.stand, { word: '', stand: [1.2, -69], h: 2.3, zoom: 1.15 });
    w.spot('bowl', r.bowl, { word: '', stand: [-1.2, -66.7], h: .95 }); w.spot('drum2', r.drum2, { word: '', stand: [3.2, -67], h: 1.55 });
    w.spot('girl', r.girl, { stand: [-6, -63.3], h: 3.3, zoom: 1.0, sticker: { yaw: 0, pitch: 0 }, read: async s => { s.sfx('magic', { at: r.girl }); await glowUp(s, r.girl); await s.read('This is a girl. She has a yellow coat and a light.'); } });
    w.way('deep', { x: .9, z: -18.2, dir: 0, to: [.4, -19.8], word: 'deep cave' });
    w.way('sea', { x: -1.7, z: -17.4, dir: PI, to: [-1.7, -16.6], word: 'sea' });
    w.way('in', { x: 0, z: -36, dir: 0, to: [0, -36.5], word: 'in' });
    return r;
  },
  scenes: [
    { name: 'In the Cave', at: [0, 9.6, Math.PI], async run(s, r) {
      s.amb('cave'); s.music('calm'); s.sfx('wind_gust', { vol: .7 });
      await s.wait(1.2); await s.look([0, 1.3, 0], 1.6); s.place(0, 9.6, 0);
      await s.read('This is the last dot. It is a big cave.', 'Ella: I have my light. Come on, Jet!');
      s.sfx('torch_click'); s.sfx('cat_meow', { at: r.jet });
      s.run2(r.jet, [[1.3, 6], [1.4, 1.6]], { speed: 3.2, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.look([1.3, .5, 4], .8); await s.read('Jet runs in. Jet is not afraid.'); await s.look([0, 1.1, 3], .5);
      await s.explore({ goal: 'Look in the cave.', need: ['rope', 'shell', 'crab'] });
      await s.ask('What went snap, snap?', ['the crab', 'the rope', 'the shell'], 0);
      s.music('tense'); s.run2(r.jet, [[.6, 1], [-.7, -2.6], [-.9, -4.2]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -1.2, { face: [0, 1.7, -6] });
      for (let i = 0; i < 3; i++) { s.sfx('drip', { rate: 1 - i * .1 }); await s.wait(.45); }
      r.eyesUp.visible = true; await s.look([0, 3, -6.4], .9);
      await s.read('Drip, drip, drip. Look up!');
      await s.scare(() => {
        r.eyesUp.visible = false; s.sfx('bat_flap'); s.wait(.35).then(() => s.sfx('bat_flap', { rate: 1.25 })).catch(() => { });
        for (const { b, i, from, mid, to } of r.swarm) { b.visible = true; b.userData.hover = 0; b.position.copy(from); s.wait(i * .05).then(() => s.tween(1.1, k => { const a = 1 - k; b.position.set(a * a * from.x + 2 * a * k * mid.x + k * k * to.x, a * a * from.y + 2 * a * k * (mid.y - .1) + k * k * to.y, a * a * from.z + 2 * a * k * (mid.z + 2) + k * k * to.z); b.lookAt(to.x, to.y, 3); }, 'lin')).then(() => b.userData.hover = 1).catch(() => { }); }
        if (s.fast) r.swarm.forEach(({ b }) => b.visible = false);
      }, { at: [0, 2.3, -5], hold: 1.6 });
      await s.look([0, 2.3, -5.4], .4);
      s.snap('a');
      await s.read('Ella~: Bats! Lots of bats!');
      s.sfx('bat_flap'); for (const { b, i, to, away } of r.swarm) { b.userData.hover = 0; const p0 = to.clone(); s.tween(1 + (i % 5) * .12, k => b.position.lerpVectors(p0, away, k), 'in').then(() => b.visible = false).catch(() => { }); }
      await s.wait(1.1); await s.walk(.1, -2.9, { face: r.bat });
      await s.explore({ goal: 'Look at the bat.', need: ['bat'] });
    } },
    { name: 'The Old Paintings', at: [.1, -3.1, 0], async run(s, r) {
      s.music('calm'); r.eyesUp.visible = false;
      s.run2(r.jet, [[0, -8], [-1.6, -10.5], [-2.3, -12]], { speed: 2.8, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -8.6, { face: [-4, 1.4, -14] }); await s.walk(-1.2, -11.6, { face: [-5.4, 1.7, -14.5] });
      for (let i = 0; i < r.torches.length; i++) { r.torches[i].visible = true; if (i % 2 === 0) r.paintLamps[i / 2].userData.on = 1; s.sfx('whoosh', { at: r.torches[i], vol: .5, rate: 1 + i * .05 }); await s.wait(.3); }
      await s.read('Whoosh! The wall has paintings on it. They are very old.');
      await s.explore({ goal: 'Look at the wall.', need: ['sun', 'boat', 'deer', 'king'] });
      await s.spell(['s', 'u', 'n'], { pic: 'sun' });
      await s.walk(-1.3, -17.8, { face: [-5.4, 1.5, -16.4] });
      s.run2(r.jet, [[-2.4, -17.4], [-3.4, -20.6]], { speed: 2.4, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.find({ goal: 'Look for the cat.', answer: 'pcat', among: ['deer', 'boat'], no: { deer: ['This is a deer. Look for the cat.'], boat: ['This is a boat. Look for the cat.'] }, ok: async s => { s.sfx('magic'); await r.glowUp(s, r.paint.cat); await s.read('Here is a black *cat*. It has a gold ring on.'); } });
      s.run2(r.jet, [[-4.6, -18.5]], { speed: 1.8 }).then(() => { s.turnTo(r.jet, 'ella'); r.jet.sit(); }).catch(() => { });
      await s.walk(-1.6, -18.8, { face: [-5.4, 1.05, -18.8] }); r.jet.position.set(-4.6, 0, -18.5); s.turnTo(r.jet, 'ella'); r.tag.visible = true; s.sfx('gem', { at: r.jet });
      await s.look([-5.4, 1.05, -18.8], .6); await s.read('Ella?: Jet, it looks like you!');
      await s.walk(-2.7, -19.2, { face: [-5.4, 1.55, -19.25] }); s.snap('b'); r.tag.visible = false;
      await s.yesno('Is the cat red?', false, { pic: 'pcat' });
      const c = r.paint.cat; await s.look(c, .5); s.sfx('stone_slide', { at: c, vol: .6 });
      await s.tween(.5, k => { c.head.scale.x = 1 - Math.sin(k * PI) * .25; c.head.rotation.z = -.28 * k; c.head.position.x = .03 + .14 * k; });
      s.sfx('cat_meow', { at: c, rate: .8 }); await s.tween(.7, k => { c.paw.rotation.z = 1.62 * k; }, 'back'); await s.wait(1);
      s.run2(r.jet, [[-3, -18.8], [.2, -21.2]], { speed: 2.6, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(-.5, -13.6, { face: [-.3, .6, -19] });
      await s.find({ goal: 'Go the way the cat points.', answer: 'deep', among: ['sea'], no: { sea: ['This is the way out. Go to the deep cave.'] } });
      s.run2(r.jet, [[0, -22], [1, -25.4]], { speed: 2.8, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -23, { face: [0, 1.3, -30] }); await s.walk(0, -26.2, { face: [0, 1.4, -34] });
    } },
    { name: 'The Gold Room', at: [0, -26.2, 0], async run(s, r) {
      s.music('calm'); r.torches.forEach(f => f.visible = true); r.paintLamps.forEach(l => l.userData.on = 1);
      s.run2(r.jet, [[1.2, -30], [1.3, -34.4]], { speed: 2.2, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      s.sfx('gem'); await s.read('Oh! Gold! Lots and lots of gold!');
      await s.walk(-1.1, -34.6, { face: [-2.2, 1.6, -37.5] });
      await s.read('A sign is on the wall. It says LOOK. DO NOT TAKE.');
      await s.walk(0, -28.4, { face: [0, 1.2, -34] });
      await s.explore({ goal: 'Look at the old things.', need: ['pot', 'crown', 'drum', 'shield'] });
      await s.gap('The crown was for the ___.', ['king', 'crab', 'mouse'], 0, { pic: 'crown' });
      await s.walk(0, -32.6, { face: [0, 3, -37.4] }); s.music('tense'); await s.look(r.mask, .8);
      await s.read('Look at that mask. Its eyes are shut.');
      await s.find({ goal: 'Look at the gold *mask*.', answer: 'mask', among: ['crown', 'shield'], no: { crown: ['This is the crown. Look at the gold mask.'], shield: ['This is the shield. Look at the gold mask.'] }, ok: [] });
      await s.look(r.mask, .4);
      await s.scare(() => { s.sfx('rumble'); s.sfx('ghost_ooh', { rate: .6 }); r.sandT = 0; r.maskL.userData.on = 1; r.maskL.userData.power = 1.1; s.tween(.18, k => r.mask.pose(k), 'out').catch(() => { }); }, { at: r.mask });
      r.mask.pose(1); s.p.zoomTo = 1.45; await s.look(r.mask, .5); s.snap('c');
      await s.read('Mask: WHO ARE YOU?', 'Ella~: I am Ella! I will not take a thing!', 'Mask: Good. You may go on.');
      await s.tween(.8, k => { r.mask.pose(1 - k * .55); r.maskL.userData.power = 1.1 * (1 - k * .6); }); s.p.zoomTo = 1;
      await s.look([0, 1.6, -38], .5); s.sfx('stone_slide'); s.sfx('rumble', { vol: .5 }); s.shake(.45); await s.move(r.slab, { x: 2.35 }, 1.8); s.w.open('in');
      s.run2(r.jet, [[0, -36.4], [0, -39], [1.6, -40.8]], { speed: 2.6, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.go('Go in.', 'in', []);
      await s.walk(0, -39.2, { face: [0, .6, -46] }); await s.walk(0, -41.6, { face: [0, .2, -45.6] });
    } },
    { name: 'The Stones', at: [0, -41.6, 0], async run(s, r) {
      s.music('calm'); r.slab.position.x = 2.35; s.w.open('in'); r.mask.pose(.45); r.maskL.userData.on = 0;
      r.jet.position.set(1.7, 0, -41.1); s.turnTo(r.jet, 'ella'); r.jet.sit();
      await s.read('We must cross the water. Read and step!');
      const step = async (id, goal, wrong, to) => {
        const no = {}; for (const [wid, name] of wrong) { no[wid] = async s => { const o = r.st[wid.slice(3)]; o.sunk = 1; s.sfx('plop', { at: o }); s.sfx('splash', { at: o, vol: .5 }); await s.tween(.4, k => o.position.y = -.3 * k, 'out'); await s.read(`Plop! That is the ${name}. ${goal}`); await s.tween(.5, k => o.position.y = -.3 * (1 - k), 'back'); o.sunk = 0; }; }
        await s.walk(s.p.pos.x, s.p.pos.z, { face: [0, -.1, to[1] - .2] });
        await s.find({ goal, answer: id, among: wrong.map(x => x[0]), no, ok: [] });
        const o = r.st[id.slice(3)]; s.sfx('bell_ding', { at: o }); s.sfx('gem', { at: o }); o.sunk = 1;
        const x0 = s.p.pos.x, z0 = s.p.pos.z, y0 = o.position.y; s.p.path = null; s.p.lookT = null; if (!s.fast) s.p.faceTo(new V3(to[0], .1, to[1] - 2.2), 4);
        await s.wait(.3); await s.tween(.7, k => { s.p.pos.x = K.lerp(x0, to[0], k); s.p.pos.z = K.lerp(z0, to[1], k); s.p.eye = 1.25 + Math.sin(k * PI) * .42; o.position.y = y0 - Math.max(0, Math.sin((k - .75) * 4 * PI)) * .08; }, 'io'); s.p.eye = 1.25; s.sfx('thud', { vol: .5 }); o.sunk = 0;
      };
      await step('st_s1', 'Step on the *sun* stone.', [['st_m1', 'moon'], ['st_f1', 'fish']], [0, -44.2]);
      s.run2(r.jet, [[1.75, -44.2], [1.6, -44.2]], { speed: 2 }).catch(() => { });
      await step('st_s2', 'Step on the *star* stone.', [['st_u2', 'sun'], ['st_h2', 'hand']], [-1.75, -47]);
      await step('st_m3', 'Step on the *moon* stone.', [['st_s3', 'star'], ['st_f3', 'fish']], [1.75, -49.8]);
      r.jet.position.set(1.3, 0, -52.3); s.turnTo(r.jet, 'ella'); r.jet.sit();
      s.sfx('whoosh'); await s.walk(s.p.pos.x, s.p.pos.z, { face: [0, 1, -53.8] });
      { const x0 = s.p.pos.x, z0 = s.p.pos.z; await s.tween(.8, k => { s.p.pos.x = K.lerp(x0, 0, k); s.p.pos.z = K.lerp(z0, -52.1, k); s.p.eye = 1.25 + Math.sin(k * PI) * .42; }); s.p.eye = 1.25; }
      s.p.zoomTo = .85; await s.look([0, .9, -53.8], .5);
      await s.read('We did it! Here is a stone door.');
      await s.spell(['c', 'a', 't']);
      for (const [i, ch] of ['C', 'A', 'T'].entries()) { r.tiles[i].set(ch); s.sfx('gem', { rate: 1 + i * .2 }); await s.wait(.45); }
      r.blue.visible = true; r.blueL.userData.on = 1; r.blueL.userData.power = 2.6; s.sfx('stone_slide'); s.sfx('rumble', { vol: .6 }); s.shake(.5);
      await s.move(r.door, { y: .9 }, 1.5); await s.look([0, 1.5, -53.8], .4); s.snap('d');
      await s.read('The word was CAT! The door opens.'); s.p.zoomTo = 1; s.sfx('stone_slide'); await s.move(r.door, { y: 2.95 }, .9); s.w.open('stone');
    } },
    { name: 'The Great Cat', at: [0, -52.1, 0], async run(s, r) {
      s.music('calm'); r.door.position.y = 2.95; s.w.open('stone'); r.tiles.forEach((t, i) => t.set('CAT'[i])); r.blue.visible = false; r.blueL.userData.on = 1; r.blueL.userData.power = 1.4;
      s.run2(r.jet, [[.5, -53], [.4, -57], [-1.2, -64.4]], { speed: 3, face: 'ella' }).then(() => r.jet.sit()).catch(() => { });
      await s.walk(0, -56.8, { face: [0, 4, -75] }); r.blue.visible = false; s.sfx('magic', { vol: .5 }); await s.walk(0, -63.4, { face: [0, 1.4, -72] }); s.sfx('magic', { rate: .6 }); await s.wait(.5); await s.look([0, 5.2, -74.5], 2.4); s.p.zoomTo = .83;
      await s.read('This is a very big stone cat. It is as big as a house!'); s.p.zoomTo = 1;
      await s.walk(.9, -66.8, { face: [1.1, 1.5, -71.7] });
      await s.read('One paw has a gap. A little thing is lost.');
      await s.ask('What did Miss Moss give Ella?', ['a stone cat', 'a bell', 'a map'], 0);
      await s.find({ goal: 'Put the little *cat* in the gap.', answer: 'stand', among: ['bowl', 'drum2'], no: { bowl: ['This is a gold bowl. Look for the gap.'], drum2: ['This is a drum. Look for the gap.'] }, ok: async s => { r.stand.visible = true; r.little.visible = true; r.little.position.y = 1.35; s.sfx('stone_slide', { rate: 1.6, vol: .6 }); await s.move(r.little, { y: .9 }, .8, 'bounce'); s.sfx('lock_click'); s.sfx('gem'); await s.wait(.4); await s.read('It fits! Click.'); } });
      r.little.visible = true; r.little.position.y = .9;
      s.music('tense'); await s.walk(0, -62.6, { face: [0, 5.4, -74] }); r.jet.position.set(-1.6, 0, -65.6); s.turnTo(r.jet, [0, 0, -74]); r.jet.sit();
      s.sfx('rumble'); s.sfx('rocks_fall'); s.shake(.9); r.sandT2 = 0; await s.wait(.7);
      await s.read('Rumble, rumble! The cave shakes!');
      s.sfx('rumble'); s.shake(.6); await s.wait(.6);
      await s.scare(() => { r.eyeL.userData.power = 3; r.eyeL.userData.on = 1; s.sfx('cat_hiss', { rate: .45, vol: .8 }); s.tween(.16, k => r.cat.eyes.forEach((e, i) => e.set(K.lerp(i ? .8 : 0, 1.2, k))), 'out').catch(() => { }); s.tween(.9, k => r.catTilt = .34 * k, 'back').catch(() => { }); }, { at: [0, 7.2, -73.6], hold: 1.3 });
      r.cat.eyes.forEach(e => e.set(1.2)); s.p.zoomTo = 1.5; await s.look([0, 7.1, -73.6], .7); s.snap('e');
      await s.read('Ella~: It can see us!');
      s.music('warm'); s.sfx('cat_purr', { rate: .5, vol: 1 }); s.shake(.3); await s.tween(1.1, k => { r.cat.eyes.forEach(e => e.set(K.lerp(1.2, .7, k))); r.catTilt = K.lerp(.34, .22, k); r.eyeL.userData.power = 3 - 2 * k; });
      await s.read('Purr, purr, purr. It is happy.'); s.p.zoomTo = 1;
      s.sfx('magic'); for (const p of r.lit) { s.sfx('gem', { at: p, vol: .5 }); r.glowUp(s, p).catch(() => { }); await s.wait(.28); } r.glowUp(s, r.girl).catch(() => { });
      await s.look([-9.2, 2, -64], .9);
      await s.read('Look at the walls.');
      await s.walk(-4.6, -63.3, { face: [-9.2, 1.7, -63.4] });
      s.run2(r.jet, [[-5.2, -61.9]], { speed: 3 }).then(() => { s.turnTo(r.jet, 'ella'); r.jet.sit(); }).catch(() => { });
      await s.explore({ goal: 'Look at the girl.', need: ['girl'] });
      await s.walk(-5.6, -63.3, { face: [-9.2, 1.7, -63.4] });
      await s.read('Ella!: That is me! And that is Jet!');
      await s.order('Jet is the cave cat.');
    } },
    { name: 'Home', at: [-5.6, -63.3, Math.PI / 2], async run(s, r) {
      s.music('warm'); r.look(true); r.hallL.color.set('#ffd060'); r.hallL.userData.power = 3.6; r.rimL.color.set('#ffd060'); r.rimL.userData.power = 2.2; r.sun.color.set('#ffe6a8'); r.sun.intensity = .75; r.eyeL.userData.power = 1; r.eyeL.userData.on = 1;
      r.cat.eyes.forEach(e => e.set(.75)); r.catTilt = .24; r.lit.forEach(p => r.glowUp(s, p).catch(() => { }));
      s.sfx('magic'); r.jet.position.set(-.3, 0, -66.3); s.turnTo(r.jet, [0, 0, -60]); r.jet.sit();
      await s.walk(0, -62.6, { face: [0, 5.2, -74] });
      await s.read('Long ago, Jet kept this cave safe. Then Jet was lost.');
      s.p.zoomTo = 1.35; await s.look([0, 7.2, -74], .8); s.sfx('cat_purr', { rate: .55 });
      await s.read('Great: Thank you, Ella. You found Jet.');
      await s.walk(0, -64.6, { face: [-.2, .5, -66.3] }); s.turnTo(r.jet, 'ella'); s.p.zoomTo = 1.35;
      r.tiny.visible = true; r.tiny.position.set(r.jet.position.x, 1.9, r.jet.position.z + .05); s.sfx('gem');
      const hy = .59; await s.tween(1.6, k => { r.tiny.position.set(r.jet.position.x, K.lerp(1.9, hy, k), r.jet.position.z + .04); r.tiny.rotation.y = (1 - k) * TAU * 2; });
      r.jet.head.add(r.tiny); r.tiny.position.set(0, .1, -.01); r.tiny.rotation.set(-.05, 0, 0); r.tiny.scale.setScalar(.34); s.sfx('magic');
      await s.read('Jet has a *crown*.'); s.word('crown', r.crown, 'crown', { yaw: -.25, pitch: .2 });
      await s.read('Ella~: Will you stay here, Jet?');
      s.turnTo(r.jet, [0, 0, -74]); await s.wait(.9); s.turnTo(r.jet, 'ella'); await s.wait(.7);
      await s.run2(r.jet, [[.45, -66]], { speed: 2.2, snd: 'cat_meow' }); s.turnTo(r.jet, [-2, 0, -65.5]); await s.look([.1, .4, -66.1], .5); s.sfx('cat_purr');
      await s.run2(r.jet, [[-.35, -66.05]], { speed: .9 }); await s.run2(r.jet, [[.2, -66.15]], { speed: .9 }); s.turnTo(r.jet, 'ella'); r.jet.sit(); s.sfx('cat_meow', { at: r.jet });
      await s.read('Jet: Meow! Purr!', 'Jet wants to go with Ella!');
      s.p.zoomTo = 1.35; await s.look([0, 7.2, -74], .8); s.sfx('cat_purr', { rate: .55 });
      await s.read('Great: Go and play, Jet. Come back soon.'); s.p.zoomTo = 1; await s.look([0, 5, -74], .5);
      await s.match(['crown', 'drum', 'mask', 'shield']);
      const mz = s.p.pos.z - 2.3; r.map.visible = true; r.map.position.set(0, .2, mz); r.map.gold(0); s.sfx('paper'); await s.look([0, 1.45, mz], .6); await s.move(r.map, { y: 1.55 }, 1.2, 'back');
      for (let i = 1; i <= 5; i++) { r.map.gold(i); s.sfx('gem', { rate: .8 + i * .12 }); s.sfx('bell_ding', { vol: .4, rate: .8 + i * .12 }); await s.wait(.6); }
      await s.read('Five dots. Five mysteries.'); r.map.visible = false;
      await s.sequence(['a', 'c', 'd', 'e'], 'Tell the story. What came first?');
      await s.gap('Ella is a mystery ___.', ['hunter', 'hat', 'house'], 0);
      await s.look([0, 6.4, -74], .7); s.sfx('cat_meow', { at: r.jet });
      await s.read('Ella!: We did it! What will we look for next?');
      await s.irisClose(1); await s.finish('The end', 'Jet is home, and Jet has a pal. The end of the map, but not the end of Ella!');
    } },
  ],
};
