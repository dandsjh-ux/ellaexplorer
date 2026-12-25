// Sound for "Ella - Mystery Hunter". Everything is synthesised here: no files, no dependencies.
// Part 1 is pure DSP (Float32Array, runs in Node too). Part 2 is the Web Audio engine.

const SR = 32000;
const TAU = Math.PI * 2;

// ───────────────────────────── DSP helpers ─────────────────────────────

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const buf = dur => new Float32Array(Math.round(dur * SR));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const semi = n => Math.pow(2, n / 12);

// piecewise-linear curve from [[x, y], ...]
function curve(pts) {
  return x => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
      }
    }
    return pts[pts.length - 1][1];
  };
}

// RBJ biquad
class Biquad {
  constructor(type, f, q = 0.707) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.type = type; this.set(f, q); }
  set(f, q) {
    const w = TAU * clamp(f, 10, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    let b0, b1, b2;
    if (this.type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
    else if (this.type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; } // bandpass, 0 dB peak
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}
function filter(data, type, f, q) {
  const b = new Biquad(type, f, q);
  for (let i = 0; i < data.length; i++) data[i] = b.run(data[i]);
  return data;
}

// struck resonant modes: [frequency, amplitude, decay seconds (to -60 dB)]
function modes(out, t0, list, gain = 1, attack = 0.001) {
  const s = Math.round(t0 * SR);
  for (const [f, a, d] of list) {
    if (f > SR * 0.45) continue;
    const w = TAU * f / SR, r = Math.exp(-6.9 / (d * SR)), c = 2 * r * Math.cos(w), r2 = r * r;
    let y1 = 0, y2 = -Math.sin(w) / r;
    const n = Math.min(out.length - s, Math.round(d * SR)), at = Math.max(1, attack * SR), g = a * gain;
    for (let i = 0; i < n; i++) {
      const y = c * y1 - r2 * y2;
      y2 = y1; y1 = y;
      out[s + i] += g * y * (i < at ? i / at : 1) * (n - i < 200 ? (n - i) / 200 : 1);
    }
  }
  return out;
}

// filtered noise burst. f may be a number or a function of 0..1; env is a function of 0..1
function noise(out, rng, t0, dur, { type = 'bp', f = 1000, q = 1, amp = 1, env, wrap = false } = {}) {
  const s = Math.round(t0 * SR), n = Math.round(dur * SR);
  const fv = typeof f === 'function', b = new Biquad(type, fv ? f(0) : f, q);
  const e = env || (x => Math.min(1, x * 40) * (1 - x) * (1 - x));
  let g = 0, gStep = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 63) === 0) {
      const x = i / n;
      if (fv) b.set(f(x), q);
      g = e(x); gStep = (e(Math.min(1, (i + 64) / n)) - g) / 64;
    }
    const y = b.run(rng() * 2 - 1) * g * amp;
    g += gStep;
    let j = s + i;
    if (wrap) j %= out.length;
    if (j < out.length) out[j] += y;
  }
  return out;
}

// sine tone with pitch function f(x) and envelope env(x), optional harmonics [[mult, amp]]
function tone(out, t0, dur, f, amp, env, harm = [[1, 1]], wrap = false) {
  const s = Math.round(t0 * SR), n = Math.round(dur * SR);
  const fv = typeof f === 'function';
  const e = env || (x => Math.min(1, x * 30) * Math.pow(1 - x, 2));
  let ph = 0, fr = fv ? f(0) : f, g = e(0), gStep = 0;
  for (let i = 0; i < n; i++) {
    if ((i & 31) === 0) {
      const x = i / n;
      if (fv) fr = f(x);
      g = e(x); gStep = (e(Math.min(1, (i + 32) / n)) - g) / 32;
    }
    ph += TAU * fr / SR;
    let y = 0;
    for (let h = 0; h < harm.length; h++) if (fr * harm[h][0] < SR * 0.45) y += Math.sin(ph * harm[h][0]) * harm[h][1];
    let j = s + i;
    if (wrap) j %= out.length;
    if (j < out.length) out[j] += y * g * amp;
    g += gStep;
  }
  return out;
}

// voiced source shaped by moving formants (additive, so never aliases).
// f0(x) pitch, formants: [[freqFn, bandwidth, gain]], env(x)
function voice(out, rng, t0, dur, { f0, formants, env, amp = 1, tilt = 1.1, breath = 0, jitter = 0.01, maxF = 4500 }) {
  const s = Math.round(t0 * SR), n = Math.round(dur * SR), BL = 128;
  const H = 40, ph = new Float64Array(H), cur = new Float32Array(H), next = new Float32Array(H);
  const amps = (x, fr, into) => {
    for (let k = 0; k < H; k++) {
      const f = fr * (k + 1);
      if (f > maxF) { into[k] = 0; continue; }
      let g = 0.015;
      for (const [ff, bw, a] of formants) { const d = (f - ff(x)) / bw; g += a / (1 + d * d); }
      into[k] = g / Math.pow(k + 1, tilt);
    }
  };
  let jit = 0;
  const br = breath ? formants.slice(0, 2).map(([ff, bw]) => new Biquad('bp', ff(0), Math.max(1, ff(0) / (bw * 2)))) : null;
  amps(0, f0(0), cur);
  for (let i0 = 0; i0 < n; i0 += BL) {
    const x1 = Math.min(1, (i0 + BL) / n), x0 = i0 / n;
    jit = jit * 0.6 + (rng() * 2 - 1) * jitter;
    const fr = f0(x0) * (1 + jit);
    amps(x1, fr, next);
    if (br) br.forEach((b, k) => b.set(formants[k][0](x0), Math.max(1, formants[k][0](x0) / (formants[k][1] * 2))));
    const e0 = env(x0), e1 = env(x1), len = Math.min(BL, n - i0);
    for (let i = 0; i < len; i++) {
      const u = i / BL;
      let y = 0;
      for (let k = 0; k < H; k++) {
        const a = cur[k] + (next[k] - cur[k]) * u;
        if (a === 0) continue;
        ph[k] += TAU * fr * (k + 1) / SR;
        y += a * Math.sin(ph[k]);
      }
      if (br) { const w = rng() * 2 - 1; y += (br[0].run(w) + br[1].run(w) * 0.7) * breath; }
      const j = s + i0 + i;
      if (j < out.length) out[j] += y * (e0 + (e1 - e0) * u) * amp;
    }
    cur.set(next);
  }
  return out;
}

// stick-slip friction: irregular pulses ringing a set of resonances (creaks, squeaks, slides)
function stickSlip(out, rng, t0, dur, { rate, env, res, amp = 1, jit = 0.18 }) {
  const s = Math.round(t0 * SR), n = Math.round(dur * SR);
  const bank = res.map(([f, q, g]) => [new Biquad('bp', f, q), g]);
  let next = 0, pulse = 0;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    if (i >= next) {
      pulse = (0.6 + rng() * 0.4) * env(x) * 8;
      next = i + SR / rate(x) * (1 + (rng() * 2 - 1) * jit);
    }
    const src = pulse + (rng() * 2 - 1) * pulse * 0.25;
    pulse *= 0.93;
    let y = 0;
    for (let k = 0; k < bank.length; k++) y += bank[k][0].run(src) * bank[k][1];
    if (s + i < out.length) out[s + i] += y * amp;
  }
  return out;
}

const bell = (f, d, bright = 1) => [[f, 1, d], [f * 2.0, 0.45 * bright, d * 0.6], [f * 2.76, 0.25 * bright, d * 0.4], [f * 5.4, 0.08 * bright, d * 0.2]];
const celesta = (f, d) => [[f, 1, d], [f * 1.002, 0.35, d], [f * 3.0, 0.16, d * 0.35], [f * 4.2, 0.05, d * 0.15]];
const hump = (a, r) => x => Math.min(1, x / a, (1 - x) / r);
const decay = (a, k) => x => Math.min(1, x / a) * Math.exp(-k * x) * Math.min(1, (1 - x) * 8);

// ───────────────────────────── sound recipes ─────────────────────────────
// def(name, peak, make(rng, variant), {variants, send, loop:'seamless'})

const DEFS = {};
function def(name, peak, make, opt = {}) { DEFS[name] = { peak, make, variants: 1, send: 0.25, ...opt }; }
const V = (r, c, w = 0.1) => c * (1 + (r() * 2 - 1) * w);

// steps (quiet)
def('step_wood', 0.15, r => {
  const o = buf(0.22);
  modes(o, 0.004, [[V(r, 135), 0.8, 0.11], [V(r, 245), 0.8, 0.09], [V(r, 510), 0.55, 0.06], [V(r, 980), 0.2, 0.03]], 1, 0.003);
  noise(o, r, 0.002, 0.05, { type: 'lp', f: V(r, 2000), amp: 1.1 });
  noise(o, r, V(r, 0.07), 0.05, { f: V(r, 700), q: 1.5, amp: 0.25 });
  return o;
}, { variants: 4 });
def('step_grass', 0.13, r => {
  const o = buf(0.3);
  noise(o, r, 0, 0.26, { f: V(r, 2200, 0.2), q: 0.7, amp: 0.5, env: hump(0.25, 0.6) });
  for (let i = 0; i < 14; i++) noise(o, r, r() * 0.2, 0.012 + r() * 0.015, { f: 1500 + r() * 3000, q: 1.2, amp: 0.3 + r() * 0.6 });
  modes(o, 0.02, [[V(r, 90), 0.35, 0.09]], 1, 0.008);
  return filter(o, 'lp', 5500);
}, { variants: 4 });
def('step_stone', 0.15, r => {
  const o = buf(0.2);
  noise(o, r, 0.002, 0.035, { f: V(r, 1700), q: 1.1, amp: 1.2 });
  noise(o, r, 0.012, 0.13, { type: 'lp', f: V(r, 800), amp: 0.5, env: decay(0.05, 5) });
  modes(o, 0.002, [[V(r, 140), 0.45, 0.07], [V(r, 520), 0.15, 0.04]], 1, 0.002);
  return o;
}, { variants: 4 });
def('step_tile', 0.14, r => {
  const o = buf(0.18);
  modes(o, 0.003, [[V(r, 1750, 0.06), 0.3, 0.05], [V(r, 2900, 0.06), 0.12, 0.03], [V(r, 620), 0.4, 0.06], [V(r, 170), 0.5, 0.06]], 1, 0.001);
  noise(o, r, 0.002, 0.025, { f: V(r, 2600), q: 0.9, amp: 0.7 });
  return o;
}, { variants: 4 });
def('step_metal', 0.14, r => {
  const o = buf(0.5);
  const k = V(r, 1, 0.05);
  modes(o, 0.004, [[310 * k, 0.8, 0.4], [783 * k, 0.5, 0.3], [1307 * k, 0.3, 0.22], [2140 * k, 0.12, 0.13], [128, 0.7, 0.1]], 1, 0.002);
  noise(o, r, 0.002, 0.03, { f: 1800, q: 0.8, amp: 0.5 });
  return o;
}, { variants: 4 });

// ui
def('ui_tap', 0.22, () => modes(buf(0.12), 0, [[560, 1, 0.09], [1120, 0.2, 0.05], [280, 0.4, 0.06]], 1, 0.004), { send: 0 });
def('ui_next', 0.25, () => {
  const o = buf(0.3);
  modes(o, 0, celesta(587, 0.16), 0.8, 0.005);
  return modes(o, 0.075, celesta(880, 0.22), 1, 0.005);
}, { send: 0.1 });
def('ui_open', 0.25, r => {
  const o = buf(0.34);
  noise(o, r, 0, 0.3, { f: curve([[0, 400], [1, 2200]]), q: 1.2, amp: 0.7, env: hump(0.5, 0.45) });
  return tone(o, 0, 0.3, curve([[0, 300], [1, 600]]), 0.3, hump(0.2, 0.6));
}, { send: 0.1 });
def('ui_close', 0.25, r => {
  const o = buf(0.3);
  noise(o, r, 0, 0.26, { f: curve([[0, 2000], [1, 350]]), q: 1.2, amp: 0.7, env: hump(0.2, 0.7) });
  return tone(o, 0, 0.26, curve([[0, 560], [1, 260]]), 0.3, hump(0.15, 0.7));
}, { send: 0.1 });
def('right', 0.28, () => {
  const o = buf(0.9);
  [523.25, 659.25, 783.99].forEach((f, i) => modes(o, i * 0.09, celesta(f, 0.6), 1, 0.006));
  return o;
}, { send: 0.3 });
def('wrong', 0.22, () => {
  // gentle "not quite": two soft, warm falling notes
  const o = buf(0.62), h = [[1, 1], [2, 0.3], [3, 0.08]];
  tone(o, 0, 0.26, 330, 1, hump(0.08, 0.7), h);
  return tone(o, 0.22, 0.38, curve([[0, 262], [1, 255]]), 1, hump(0.06, 0.75), h);
}, { send: 0.15 });
def('word', 0.25, r => {
  const o = buf(1.2);
  [1047, 1319, 1568, 2093].forEach((f, i) => modes(o, i * 0.07, celesta(f, 0.7 - i * 0.08), 0.9 - i * 0.14, 0.006));
  for (let i = 0; i < 9; i++) modes(o, 0.2 + r() * 0.5, [[2000 + r() * 2200, 0.08, 0.2]], 1, 0.008);
  return o;
}, { send: 0.4 });
def('star', 0.34, r => {
  const o = buf(2.4);
  const seq = [[0, 523.25], [0.14, 659.25], [0.28, 783.99], [0.42, 1046.5], [0.7, 783.99], [0.86, 1046.5]];
  for (const [t, f] of seq) modes(o, t, celesta(f, 0.9), 0.8, 0.006);
  for (const f of [261.63, 329.63, 392, 523.25]) tone(o, 0.86, 1.5, f, 0.22, hump(0.1, 0.8), [[1, 1], [2, 0.15]]);
  for (let i = 0; i < 16; i++) modes(o, 0.9 + r() * 1.0, [[1600 + r() * 2200, 0.07, 0.3]], 1, 0.01);
  return o;
}, { send: 0.4 });
def('page', 0.22, r => {
  const o = buf(0.55);
  noise(o, r, 0, 0.45, { f: curve([[0, 1800], [0.5, 4200], [1, 1500]]), q: 0.6, amp: 0.8, env: x => Math.sin(Math.PI * x) * (0.55 + 0.45 * Math.sin(x * 47) * Math.sin(x * 29)) });
  noise(o, r, 0.4, 0.1, { type: 'lp', f: 1500, amp: 0.9 });
  return filter(o, 'lp', 6500);
}, { variants: 3, send: 0.1 });
def('torch_click', 0.28, r => {
  const o = buf(0.16);
  for (const [t, g] of [[0.002, 0.6], [0.06, 1]]) {
    noise(o, r, t, 0.012, { f: 2400, q: 1.5, amp: 1.2 * g });
    modes(o, t, [[1350, 0.3, 0.03], [420, 0.6, 0.04]], g);
  }
  return o;
});

// doors and objects
def('door_open', 0.42, r => {
  const o = buf(1.1);
  noise(o, r, 0.002, 0.02, { f: 2100, q: 2, amp: 1.5 });
  modes(o, 0.003, [[640, 0.4, 0.07], [180, 0.8, 0.12]]);
  stickSlip(o, r, 0.12, 0.75, { rate: curve([[0, 30], [0.6, 85], [1, 50]]), env: hump(0.25, 0.4), res: [[520, 12, 1], [930, 14, 0.6], [1600, 10, 0.25]], amp: 0.35 });
  noise(o, r, 0.15, 0.85, { type: 'lp', f: 400, amp: 0.3, env: hump(0.4, 0.5) });
  return o;
});
def('door_creak', 0.45, r => {
  const o = buf(2.3);
  stickSlip(o, r, 0, 2.25, {
    rate: curve([[0, 16], [0.18, 42], [0.35, 75], [0.5, 30], [0.62, 22], [0.82, 95], [1, 18]]),
    env: curve([[0, 0], [0.05, 0.6], [0.3, 1], [0.52, 0.35], [0.6, 0.3], [0.8, 1], [0.95, 0.5], [1, 0]]),
    res: [[390, 16, 1], [710, 20, 0.8], [1180, 18, 0.5], [1900, 14, 0.2]], jit: 0.12
  });
  noise(o, r, 0, 2.2, { type: 'lp', f: 300, amp: 0.06, env: hump(0.2, 0.3) });
  return filter(o, 'lp', 4500);
}, { variants: 2, send: 0.35 });
function slam(o, r, t, g) {
  noise(o, r, t, 0.035, { type: 'lp', f: 5000, amp: 1.6 * g, env: decay(0.01, 6) });
  noise(o, r, t + 0.004, 0.3, { type: 'lp', f: 1100, amp: 1.2 * g, env: decay(0.01, 6) });
  modes(o, t + 0.001, [[68, 0.9, 0.45], [113, 0.8, 0.35], [187, 0.8, 0.28], [342, 0.6, 0.18], [640, 0.35, 0.1]], g);
  return o;
}
def('door_slam', 0.6, r => {
  const o = slam(buf(0.9), r, 0.002, 1);
  for (let i = 0; i < 5; i++) noise(o, r, 0.06 + i * 0.035 + r() * 0.02, 0.02, { f: 900 + r() * 1800, q: 4, amp: 0.7 / (i + 1) });
  return o;
}, { send: 0.45 });
def('knock', 0.45, r => {
  const o = buf(1.3);
  for (const [t, g] of [[0.005, 0.9], [0.36, 0.8], [0.72, 1]]) {
    modes(o, t, [[V(r, 165, 0.04), 1, 0.16], [V(r, 320, 0.04), 0.65, 0.11], [V(r, 610, 0.04), 0.3, 0.07], [1150, 0.1, 0.04]], g, 0.0015);
    noise(o, r, t, 0.025, { type: 'lp', f: 2200, amp: 0.8 * g });
  }
  return o;
}, { send: 0.4 });
def('lock_click', 0.4, r => {
  const o = buf(0.45);
  for (const [t, f, g] of [[0.003, 2300, 0.5], [0.11, 1500, 0.7], [0.19, 950, 1]]) {
    noise(o, r, t, 0.015, { f, q: 2, amp: 1.6 * g });
    modes(o, t, [[f * 0.5, 0.25, 0.06], [f * 1.37, 0.12, 0.04], [210, 0.35 * g, 0.07]], g);
  }
  return o;
});
def('key_get', 0.36, r => {
  const o = buf(1.1);
  for (let i = 0; i < 9; i++) {
    const t = 0.004 + i * 0.038 + r() * 0.02, f = 1700 + r() * 900;
    modes(o, t, [[f, 0.3, 0.12], [f * 1.62, 0.15, 0.08], [f * 2.31, 0.05, 0.05]], 0.6 + r() * 0.4, 0.001);
  }
  modes(o, 0.42, celesta(784, 0.45), 0.55, 0.008);
  modes(o, 0.52, celesta(1175, 0.55), 0.55, 0.008);
  return o;
});
def('drawer', 0.4, r => {
  const o = buf(0.85);
  noise(o, r, 0, 0.55, { f: curve([[0, 380], [1, 620]]), q: 1.3, amp: 1.1, env: x => hump(0.2, 0.15)(x) * (0.7 + 0.3 * Math.sin(x * 90)) });
  stickSlip(o, r, 0, 0.55, { rate: () => 55, env: hump(0.3, 0.3), res: [[450, 8, 1], [1100, 9, 0.4]], amp: 0.12 });
  modes(o, 0.56, [[130, 0.9, 0.18], [270, 0.6, 0.12], [610, 0.25, 0.07]]);
  noise(o, r, 0.56, 0.04, { type: 'lp', f: 2000, amp: 0.8 });
  return o;
});
def('chair_scrape', 0.4, r => {
  const o = buf(1.0);
  stickSlip(o, r, 0, 0.95, { rate: curve([[0, 70], [0.4, 120], [0.7, 85], [1, 100]]), env: x => hump(0.08, 0.2)(x) * (0.65 + 0.35 * Math.sin(x * 23)), res: [[280, 9, 1], [620, 12, 0.7], [1350, 9, 0.3]], jit: 0.3 });
  noise(o, r, 0, 0.95, { f: 900, q: 0.7, amp: 0.15, env: hump(0.1, 0.2) });
  return filter(o, 'lp', 3500);
});
def('clock_tick', 0.2, (r, v) => {
  const o = buf(0.12), k = v % 2 ? 0.8 : 1;
  noise(o, r, 0.001, 0.008, { f: 2800 * k, q: 2, amp: 1 });
  return modes(o, 0.001, [[V(r, 1900, 0.04) * k, 0.25, 0.035], [V(r, 780, 0.04) * k, 0.4, 0.05], [260 * k, 0.3, 0.05]]);
}, { variants: 2 });
def('clock_chime', 0.42, () => {
  const o = buf(3.2);
  modes(o, 0.005, bell(392, 2.0, 0.7), 1, 0.008);
  modes(o, 1.0, bell(311, 2.2, 0.7), 1, 0.008);
  return o;
}, { send: 0.45 });
def('cup_rattle', 0.35, r => {
  const o = buf(1.1);
  for (let t = 0.005, i = 0; t < 0.9; t += 0.045 + r() * 0.05, i++) {
    const g = Math.sin(Math.PI * (t + 0.08) / 1.0) * (0.5 + r() * 0.5);
    modes(o, t, [[V(r, 2150, 0.02), 0.5, 0.09], [V(r, 3420, 0.02), 0.22, 0.06], [V(r, 890, 0.05), 0.35, 0.05]], g);
    noise(o, r, t, 0.008, { f: 3000, q: 1, amp: 0.4 * g });
  }
  return o;
}, { variants: 2 });
def('cup_smash', 0.48, r => {
  const o = buf(1.3);
  noise(o, r, 0.002, 0.14, { type: 'hp', f: 1400, amp: 0.9, env: decay(0.01, 5) });
  modes(o, 0.002, [[240, 0.8, 0.1], [760, 0.5, 0.12]]);
  for (let i = 0; i < 34; i++) {
    const t = 0.005 + Math.pow(r(), 2.2) * 0.75;
    modes(o, t, [[1100 + r() * 3600, 0.45 * (1 - t), 0.04 + r() * 0.12]], 1, 0.0008);
    if (i % 3 === 0) noise(o, r, t, 0.015, { f: 2000 + r() * 3000, q: 1.5, amp: 0.5 * (1 - t) });
  }
  return filter(o, 'lp', 7000);
}, { send: 0.35 });
def('piano_note', 0.4, () => {
  const o = buf(2.2), f = 261.63, list = [];
  [1, 0.5, 0.28, 0.16, 0.09, 0.05, 0.03].forEach((a, i) => {
    const n = i + 1, fn = f * n * Math.sqrt(1 + 0.0004 * n * n);
    list.push([fn, a, 2.0 / Math.sqrt(n)], [fn * 1.0025, a * 0.5, 1.6 / Math.sqrt(n)]);
  });
  modes(o, 0.003, list, 1, 0.006);
  noise(o, mulberry(7), 0.002, 0.03, { type: 'lp', f: 1200, amp: 0.4 });
  return o;
}, { send: 0.4 });
def('music_box', 0.3, r => {
  const o = buf(4.0);
  const tune = [76, 79, 83, 81, 79, 76, 74, 76, 79, 72, 71];
  let t = 0.02, gap = 0.27;
  for (const m of tune) {
    const f = 440 * semi(m - 69) * semi((r() - 0.5) * 0.45);
    modes(o, t, celesta(f, 1.1), 0.7 + r() * 0.3, 0.003);
    noise(o, r, t, 0.006, { f: 3000, q: 2, amp: 0.12 });
    t += gap; gap *= 1.045;
  }
  return o;
}, { send: 0.45 });
def('thud', 0.48, r => {
  const o = buf(0.6);
  tone(o, 0, 0.35, curve([[0, 130], [0.3, 65], [1, 45]]), 1, decay(0.02, 4), [[1, 1], [2, 0.35]]);
  noise(o, r, 0.002, 0.18, { type: 'lp', f: 450, amp: 1.2, env: decay(0.02, 5) });
  modes(o, 0.002, [[210, 0.55, 0.14], [390, 0.3, 0.08]]);
  return o;
}, { variants: 2, send: 0.35 });
def('rattle', 0.4, r => {
  const o = buf(1.0);
  for (let t = 0.005; t < 0.85; t += 0.05 + r() * 0.045) {
    const g = 0.4 + r() * 0.6;
    modes(o, t, [[V(r, 420, 0.15), 0.7, 0.06], [V(r, 1150, 0.15), 0.35, 0.05], [V(r, 180, 0.1), 0.5, 0.07]], g);
    noise(o, r, t, 0.015, { f: 1600, q: 1, amp: 0.7 * g });
  }
  return o;
}, { variants: 2 });
def('creak', 0.34, (r, v) => {
  const o = buf(0.75), base = [430, 340, 520][v % 3];
  stickSlip(o, r, 0, 0.72, { rate: curve([[0, 22], [0.5, V(r, 55, 0.25)], [1, 20]]), env: hump(0.25, 0.4), res: [[base, 18, 1], [base * 1.83, 20, 0.6], [base * 2.9, 15, 0.25]] });
  return filter(o, 'lp', 4000);
}, { variants: 3, send: 0.35 });
def('bang_far', 0.3, r => {
  const o = buf(1.6);
  slam(o, r, 0.01, 1);
  slam(o, r, 0.19, 0.25);
  noise(o, r, 0.05, 1.4, { type: 'lp', f: 350, amp: 0.5, env: decay(0.05, 4) });
  return filter(filter(o, 'lp', 850), 'lp', 1400);
}, { send: 0.8 });

// spooky
def('whoosh', 0.4, r => {
  const o = buf(0.9);
  noise(o, r, 0, 0.88, { f: curve([[0, 200], [0.5, 1500], [1, 250]]), q: 1.6, amp: 1, env: x => Math.pow(Math.sin(Math.PI * x), 2) });
  noise(o, r, 0, 0.88, { type: 'lp', f: curve([[0, 120], [0.5, 500], [1, 120]]), amp: 0.5, env: x => Math.sin(Math.PI * x) });
  return o;
}, { variants: 2 });
def('wind_gust', 0.35, r => {
  const o = buf(3.0);
  noise(o, r, 0, 2.95, { f: curve([[0, 250], [0.4, V(r, 800)], [0.65, 520], [1, 220]]), q: 2.2, amp: 1, env: curve([[0, 0], [0.35, 1], [0.55, 0.6], [0.7, 0.85], [1, 0]]) });
  noise(o, r, 0, 2.95, { type: 'lp', f: 280, amp: 0.6, env: hump(0.4, 0.5) });
  return o;
}, { variants: 2, send: 0.2 });
// detuned saw "strings"
function strings(o, t0, dur, freqs, amp, env, cut) {
  const s = Math.round(t0 * SR), n = Math.min(o.length - s, Math.round(dur * SR));
  const tmp = new Float32Array(n);
  freqs.forEach((f, k) => {
    for (const d of [0.996, 1.005]) {
      let p = (k * 0.37 + d * 13) % 1;
      const dt = f * d / SR;
      for (let i = 0; i < n; i++) {
        p += dt * (1 + 0.006 * Math.sin(i / SR * TAU * (5.5 + k * 0.4)));
        if (p >= 1) p -= 1;
        let y = 2 * p - 1;
        if (p < dt) { const t = p / dt; y -= t + t - t * t - 1; }
        else if (p > 1 - dt) { const t = (p - 1) / dt; y -= t * t + t + t + 1; }
        tmp[i] += y;
      }
    }
  });
  filter(tmp, 'lp', cut, 0.8);
  filter(tmp, 'lp', cut * 1.6);
  for (let i = 0; i < n; i++) o[s + i] += tmp[i] * amp * env(i / n);
  return o;
}
def('sting_big', 0.85, r => {
  const o = buf(1.45);
  tone(o, 0, 0.9, curve([[0, 140], [0.15, 62], [1, 44]]), 1.3, decay(0.006, 3.5), [[1, 1], [2, 0.5], [3, 0.2]]);
  noise(o, r, 0.001, 0.25, { type: 'lp', f: 1800, amp: 1.1, env: decay(0.008, 5) });
  modes(o, 0.001, [[97, 0.6, 0.7], [146, 0.4, 0.5]]);
  strings(o, 0.004, 1.4, [196, 207.65, 277.2, 293.7, 415.3, 440], 0.21, curve([[0, 0], [0.02, 1], [0.15, 0.7], [0.55, 0.55], [1, 0]]), 2200);
  return o;
}, { send: 0.45 });
def('sting_small', 0.45, r => {
  const o = buf(0.9);
  tone(o, 0, 0.35, curve([[0, 120], [1, 55]]), 0.9, decay(0.01, 4), [[1, 1], [2, 0.4]]);
  strings(o, 0.005, 0.85, [293.7, 311.1, 440], 0.22, curve([[0, 0], [0.04, 1], [0.4, 0.45], [1, 0]]), 1800);
  noise(o, r, 0, 0.1, { f: 900, q: 0.8, amp: 0.4 });
  return o;
}, { send: 0.45 });
def('heartbeat', 0.4, () => {
  const o = buf(1.0), h = [[1, 1], [2, 0.55], [3, 0.2]];
  tone(o, 0.005, 0.19, curve([[0, 85], [1, 48]]), 1, decay(0.08, 4), h);
  return tone(o, 0.27, 0.17, curve([[0, 98], [1, 55]]), 0.7, decay(0.08, 4), h);
}, { send: 0.05 });
def('giggle', 0.3, (r, v) => {
  const o = buf(1.25), base = v ? 430 : 470;
  const notes = [1.12, 1.24, 1.1, 0.98, 0.9];
  let t = 0.01;
  notes.forEach((m, i) => {
    const p = base * m * V(r, 1, 0.03), d = 0.12 + (i === 4 ? 0.08 : 0);
    // breathy "h" then a short "ee/eh"
    noise(o, r, t, 0.05, { f: 2000, q: 0.9, amp: 0.12, env: hump(0.4, 0.5) });
    voice(o, r, t + 0.025, d, {
      f0: curve([[0, p * 0.94], [0.35, p * 1.05], [1, p * 0.85]]),
      formants: [[() => 620, 120, 1], [() => 2100, 220, 0.8], [() => 3100, 300, 0.3]],
      env: hump(0.2, 0.55), breath: 0.25, tilt: 0.8, amp: 0.5 - i * 0.04
    });
    t += 0.17 + i * 0.008;
  });
  return o;
}, { variants: 2, send: 0.55 });
def('whisper', 0.25, r => {
  const o = buf(1.8);
  const syl = [[0, 0.32, 600, 1900], [0.36, 0.24, 350, 2400], [0.66, 0.4, 800, 1200], [1.15, 0.55, 450, 850]];
  for (const [t, d, f1, f2] of syl) {
    const a = V(r, 1, 0.12);
    noise(o, r, t, d, { f: curve([[0, f1 * a], [1, f1 * 0.8]]), q: 4, amp: 1, env: hump(0.3, 0.5) });
    noise(o, r, t, d, { f: curve([[0, f2 * a], [1, f2 * 0.85]]), q: 6, amp: 0.8, env: hump(0.3, 0.5) });
    noise(o, r, t, 0.07, { f: 3800, q: 1.5, amp: 0.2, env: hump(0.4, 0.5) });
  }
  return o;
}, { variants: 3, send: 0.6 });
def('ghost_ooh', 0.3, (r, v) => {
  const o = buf(2.4), p = v ? 270 : 310;
  for (const [det, g] of [[1, 1], [1.007, 0.6]]) {
    const vib = x => 1 + 0.018 * Math.sin(x * 2.3 * TAU * 4.8) * Math.min(1, x * 3);
    const c = curve([[0, p * 0.88], [0.35, p * 1.15], [0.7, p * 1.02], [1, p * 0.8]]);
    voice(o, r, 0, 2.35, {
      f0: x => c(x) * det * vib(x),
      formants: [[curve([[0, 340], [0.5, 430], [1, 330]]), 90, 1], [() => 820, 130, 0.45], [() => 2500, 300, 0.05]],
      env: curve([[0, 0], [0.3, 1], [0.6, 0.85], [1, 0]]), breath: 0.12, tilt: 1.3, amp: 0.3 * g, jitter: 0.004, maxF: 3000
    });
  }
  return o;
}, { variants: 2, send: 0.65 });
def('rumble', 0.45, r => {
  const o = buf(2.8);
  noise(o, r, 0, 2.75, { type: 'lp', f: 110, amp: 2.2, env: x => hump(0.25, 0.45)(x) * (0.7 + 0.3 * Math.sin(x * 31) * Math.sin(x * 13)) });
  noise(o, r, 0, 2.75, { f: 190, q: 1.2, amp: 0.8, env: x => hump(0.3, 0.45)(x) * (0.6 + 0.4 * Math.sin(x * 47)) });
  return filter(o, 'lp', 800);
}, { send: 0.3 });
def('magic', 0.32, r => {
  const o = buf(2.0);
  [0, 2, 4, 7, 9, 12, 14, 16, 19, 24].forEach((s, i) => modes(o, i * 0.075, celesta(523.25 * semi(s), 0.8 - i * 0.03), 0.6, 0.008));
  noise(o, r, 0, 1.7, { f: curve([[0, 900], [1, 4500]]), q: 3, amp: 0.12, env: hump(0.5, 0.4) });
  for (const f of [523.25, 784]) tone(o, 0.3, 1.6, f * 1.003, 0.1, hump(0.3, 0.6));
  return o;
}, { send: 0.5 });

// animals
function meow(o, r, k) {
  return voice(o, r, 0.01, 0.82, {
    f0: curve([[0, 480 * k], [0.12, 560 * k], [0.4, 760 * k], [0.62, 690 * k], [1, 430 * k]]),
    formants: [
      [curve([[0, 320], [0.12, 420], [0.3, 500], [0.55, 950], [0.75, 800], [1, 450]]), 160, 1],
      [curve([[0, 1100], [0.12, 2300], [0.3, 2500], [0.55, 1700], [0.75, 1300], [1, 900]]), 230, 0.85],
      [() => 3300, 350, 0.22]
    ],
    env: curve([[0, 0], [0.06, 0.3], [0.14, 0.35], [0.3, 0.9], [0.5, 1], [0.72, 0.75], [1, 0]]),
    breath: 0.08, tilt: 0.75, jitter: 0.006
  });
}
def('cat_meow', 0.38, (r, v) => meow(buf(0.88), r, [1, 0.92, 1.08][v % 3]), { variants: 3 });
def('cat_purr', 0.3, r => {
  // periodic: 25 purr pulses per second over 2 s
  const o = buf(2.0), n = o.length;
  noise(o, r, 0, 2.0, { type: 'lp', f: 600, amp: 1, env: x => {
    const t = x * 2, breathe = t < 1 ? 0.55 + 0.45 * Math.sin(Math.PI * t) : 0.35 + 0.4 * Math.sin(Math.PI * (t - 1));
    return breathe * (0.15 + Math.pow(Math.max(0, Math.sin(TAU * 25 * t)), 2));
  } });
  for (let i = 0; i < 50; i++) {
    const t = i / 25 + 0.006, br = i < 25 ? 1 : 0.7;
    modes(o, t, [[105, 0.3 * br, 0.05], [210, 0.15 * br, 0.035]], 1, 0.004);
  }
  for (let i = 0; i < 400; i++) { const u = i / 400; o[i] *= u; o[n - 1 - i] *= u; }
  return o;
});
def('cat_hiss', 0.3, r => {
  const o = buf(0.85);
  noise(o, r, 0, 0.82, { f: curve([[0, 3200], [0.3, 4300], [1, 3000]]), q: 1.1, amp: 1, env: curve([[0, 0], [0.08, 1], [0.45, 0.75], [1, 0]]) });
  noise(o, r, 0, 0.82, { f: 1400, q: 1.5, amp: 0.35, env: hump(0.1, 0.6) });
  return filter(o, 'lp', 6500);
});
def('hoot', 0.3, (r, v) => {
  const o = buf(1.6), p = v ? 340 : 370, h = [[1, 1], [2, 0.12], [3, 0.04]];
  const one = (t, d, g) => {
    tone(o, t, d, curve([[0, p * 0.93], [0.2, p], [0.8, p * 0.99], [1, p * 0.92]]), g, hump(0.2, 0.4), h);
    noise(o, r, t, d, { f: p, q: 5, amp: g * 0.35, env: hump(0.2, 0.4) });
  };
  one(0.01, 0.36, 0.8); one(0.52, 0.16, 0.6); one(0.74, 0.72, 1);
  return o;
}, { variants: 2, send: 0.5 });
def('howl', 0.3, r => {
  const o = buf(2.8);
  const c = curve([[0, 290], [0.18, 500], [0.35, 560], [0.7, 520], [1, 330]]);
  voice(o, r, 0, 2.75, {
    f0: x => c(x) * (1 + 0.012 * Math.sin(x * 2.75 * TAU * 5) * Math.min(1, x * 2.5)),
    formants: [[curve([[0, 350], [0.3, 620], [0.7, 520], [1, 350]]), 130, 1], [curve([[0, 800], [0.3, 1150], [1, 750]]), 180, 0.55], [() => 2600, 300, 0.06]],
    env: curve([[0, 0], [0.15, 0.85], [0.45, 1], [0.75, 0.7], [1, 0]]), breath: 0.07, tilt: 1.0, jitter: 0.004, maxF: 3200
  });
  return o;
}, { send: 0.6 });
def('croak', 0.34, (r, v) => {
  const o = buf(0.65), p = v ? 96 : 110;
  const croakOne = (t, d, g) => voice(o, r, t, d, {
    f0: curve([[0, p * 0.9], [1, p * 1.12]]),
    formants: [[curve([[0, 450], [1, 700]]), 110, 1], [curve([[0, 1150], [1, 1500]]), 160, 0.7], [() => 2300, 250, 0.2]],
    env: x => hump(0.12, 0.25)(x) * (0.25 + 0.75 * Math.pow(Math.abs(Math.sin(x * d * Math.PI * 34)), 1.5)),
    breath: 0.1, tilt: 0.5, amp: g, jitter: 0.015, maxF: 3200
  });
  croakOne(0.01, 0.2, 0.7); croakOne(0.28, 0.33, 1);
  return o;
}, { variants: 2 });
def('buzz', 0.2, r => {
  const o = buf(1.5);
  const wob = x => 1 + 0.07 * Math.sin(x * 11) + 0.04 * Math.sin(x * 37);
  tone(o, 0, 1.5, x => 185 * wob(x), 1, x => hump(0.2, 0.3)(x) * (0.75 + 0.25 * Math.sin(x * 23)), [[1, 1], [2, 0.6], [3, 0.4], [4, 0.2], [5, 0.12], [7, 0.06]]);
  noise(o, r, 0, 1.5, { f: 1200, q: 1, amp: 0.15, env: hump(0.2, 0.3) });
  return filter(o, 'lp', 2500);
});
def('chirp', 0.2, (r, v) => {
  const o = buf(0.55), p = [2300, 2700, 2000][v % 3];
  const one = (t, d, a, b) => tone(o, t, d, curve([[0, a], [0.4, b], [1, a * 0.95]]), 1, hump(0.25, 0.5), [[1, 1], [2, 0.08]]);
  one(0.005, 0.09, p, p * 1.3); one(0.13, 0.07, p * 1.1, p * 1.4); one(0.3, 0.16, p * 1.25, p * 0.9);
  return o;
}, { variants: 3, send: 0.35 });
def('growl', 0.34, r => {
  const o = buf(1.6);
  voice(o, r, 0, 1.55, {
    f0: curve([[0, 68], [0.3, 88], [0.7, 80], [1, 62]]),
    formants: [[curve([[0, 300], [0.4, 520], [1, 320]]), 140, 1], [() => 950, 220, 0.5], [() => 2200, 350, 0.1]],
    env: x => curve([[0, 0], [0.25, 0.9], [0.6, 1], [1, 0]])(x) * (0.55 + 0.45 * Math.pow(Math.abs(Math.sin(x * 1.55 * Math.PI * 23)), 0.7)),
    breath: 0.35, tilt: 0.6, jitter: 0.04, maxF: 2600
  });
  return o;
}, { send: 0.3 });
def('bat_flap', 0.28, r => {
  const o = buf(0.9);
  let t = 0.005;
  for (let i = 0; i < 8; i++) {
    const g = Math.sin(Math.PI * (i + 1) / 9.5);
    noise(o, r, t, 0.065, { f: curve([[0, V(r, 900, 0.2)], [1, 280]]), q: 0.9, amp: g, env: hump(0.2, 0.7) });
    modes(o, t + 0.01, [[V(r, 130, 0.15), 0.25 * g, 0.05]], 1, 0.008);
    t += 0.085 + r() * 0.02;
  }
  return o;
}, { variants: 3 });
def('mouse_squeak', 0.2, (r, v) => {
  const o = buf(0.32), p = v ? 2300 : 2600;
  const one = (t, d) => tone(o, t, d, curve([[0, p * 0.85], [0.35, p * 1.18], [1, p * 0.95]]), 1, hump(0.2, 0.5), [[1, 1], [2, 0.07]]);
  one(0.004, 0.08); one(0.15, 0.11);
  return o;
}, { variants: 2 });

// forest
def('snap_twig', 0.34, r => {
  const o = buf(0.25);
  noise(o, r, 0.002, 0.018, { type: 'hp', f: 900, amp: 1.4, env: decay(0.02, 5) });
  modes(o, 0.002, [[V(r, 950, 0.25), 0.7, 0.05], [V(r, 2100, 0.25), 0.3, 0.03], [V(r, 320, 0.2), 0.4, 0.06]], 1, 0.0005);
  noise(o, r, V(r, 0.035, 0.5), 0.015, { f: V(r, 2400, 0.3), q: 1.5, amp: 0.8 });
  noise(o, r, V(r, 0.09, 0.3), 0.01, { f: 1500, q: 2, amp: 0.4 });
  return filter(o, 'lp', 7000);
}, { variants: 4, send: 0.2 });
def('rustle', 0.24, r => {
  const o = buf(0.9);
  noise(o, r, 0, 0.85, { f: V(r, 2800, 0.2), q: 0.7, amp: 0.3, env: hump(0.3, 0.5) });
  for (let i = 0; i < 45; i++) {
    const t = r() * 0.75;
    noise(o, r, t, 0.012 + r() * 0.03, { f: 1400 + r() * 3500, q: 1.3, amp: (0.2 + r() * 0.8) * Math.sin(Math.PI * (t + 0.05) / 0.85) });
  }
  return filter(o, 'lp', 6000);
}, { variants: 4 });
function bubbles(o, r, t0, n, spread, amp) {
  for (let i = 0; i < n; i++) {
    const t = t0 + r() * spread, f = 350 + r() * 900;
    tone(o, t, 0.03 + r() * 0.05, curve([[0, f], [1, f * 1.6]]), amp * (0.3 + r() * 0.7), decay(0.1, 4));
  }
}
def('splash', 0.4, r => {
  const o = buf(1.1);
  noise(o, r, 0.002, 0.6, { type: 'lp', f: curve([[0, 5000], [1, 900]]), amp: 1, env: decay(0.02, 4.5) });
  tone(o, 0, 0.2, curve([[0, 180], [1, 70]]), 0.7, decay(0.03, 4));
  bubbles(o, r, 0.08, 18, 0.75, 0.25);
  return o;
}, { variants: 2 });
def('plop', 0.32, r => {
  const o = buf(0.3);
  tone(o, 0.004, 0.13, curve([[0, 260], [0.6, 620], [1, 800]]), 1, decay(0.04, 3.5));
  noise(o, r, 0.002, 0.05, { type: 'lp', f: 1400, amp: 0.4 });
  bubbles(o, r, 0.12, 3, 0.08, 0.15);
  return o;
}, { variants: 3 });

// park
def('ride_motor', 0.3, r => {
  // exactly 3 s, everything periodic
  const o = buf(3.0);
  tone(o, 0, 3.0, 55, 0.7, x => 0.85 + 0.15 * Math.sin(TAU * 6 * x), [[1, 1], [2, 0.7], [3, 0.35], [4, 0.2], [6, 0.08]]);
  tone(o, 0, 3.0, 166, 0.35, x => 0.7 + 0.3 * Math.sin(TAU * 9 * x), [[1, 1], [2, 0.6], [3, 0.35], [5, 0.15]]);
  const n = o.length, x = Math.round(0.2 * SR), nz = new Float32Array(n + x);
  noise(nz, r, 0, 3.2, { f: 520, q: 0.8, amp: 0.9, env: () => 1 });
  for (let i = 0; i < n; i++) {
    let v = nz[i];
    if (i < x) { const u = i / x; v = v * Math.sqrt(u) + nz[n + i] * Math.sqrt(1 - u); }
    o[i] += v * (0.6 + 0.4 * Math.sin(TAU * 8 * i / SR));
  }
  for (let k = 0; k < 12; k++) {
    modes(o, k * 0.25 + 0.01, [[310, 0.25, 0.08], [890, 0.1, 0.05]], 1, 0.003);
    noise(o, r, k * 0.25 + 0.01, 0.015, { f: 1500, q: 1.5, amp: 0.35 });
  }
  return o;
}, { loop: 'seamless' });
def('ride_stop', 0.4, r => {
  const o = buf(2.2);
  const env = curve([[0, 0], [0.03, 1], [0.8, 0.5], [1, 0]]);
  tone(o, 0, 1.8, curve([[0, 55], [0.5, 40], [1, 22]]), 0.8, env, [[1, 1], [2, 0.7], [3, 0.35], [4, 0.2]]);
  noise(o, r, 0, 1.8, { f: curve([[0, 500], [1, 120]]), q: 0.8, amp: 0.4, env });
  stickSlip(o, r, 0.5, 1.2, { rate: curve([[0, 110], [1, 14]]), env: hump(0.3, 0.3), res: [[780, 14, 1], [1500, 14, 0.4]], amp: 0.25 });
  modes(o, 1.75, [[90, 1, 0.3], [233, 0.6, 0.25], [617, 0.3, 0.18]]);
  noise(o, r, 1.75, 0.05, { type: 'lp', f: 1800, amp: 0.8 });
  return o;
});
def('bell_ding', 0.32, () => modes(buf(1.3), 0.003, bell(880, 1.2, 0.6), 1, 0.003), { send: 0.3 });
def('bell_ring', 0.38, r => {
  const o = buf(1.9);
  for (let t = 0.005, i = 0; t < 1.25; t += 0.105 + r() * 0.012, i++) {
    modes(o, t, bell(i % 2 ? 740 : 734, 0.6, 0.6), 0.7 + r() * 0.3, 0.002);
    noise(o, r, t, 0.008, { f: 2500, q: 2, amp: 0.3 });
  }
  return filter(o, 'lp', 5500);
}, { send: 0.4 });
def('squeak', 0.26, (r, v) => {
  const o = buf(0.8), p = v ? 1 : 1.18;
  const f = curve([[0, 620 * p], [0.4, 880 * p], [0.65, 810 * p], [1, 560 * p]]);
  stickSlip(o, r, 0, 0.75, { rate: x => f(x) / 4, env: hump(0.2, 0.3), res: [[f(0.2), 14, 0.6], [f(0.5) * 1.6, 16, 0.3]], amp: 0.3, jit: 0.04 });
  tone(o, 0, 0.75, f, 0.3, x => hump(0.2, 0.35)(x) * (0.7 + 0.3 * Math.sin(x * 70)), [[1, 1], [2, 0.25], [3, 0.08]]);
  return filter(o, 'lp', 3800);
}, { variants: 2, send: 0.35 });
def('clown_laugh', 0.34, r => {
  const o = buf(2.0);
  let t = 0.01;
  for (let i = 0; i < 7; i++) {
    const p = 270 * semi([4, 6, 4, 2, 0, -2, -5][i]), d = i === 6 ? 0.45 : 0.17;
    const c = curve([[0, p * 0.9], [0.3, p * 1.08], [1, p * 0.82]]);
    voice(o, r, t, d, {
      f0: x => c(x) * (1 + 0.035 * Math.sin((t + x * d) * TAU * 11)), // mechanical warble
      formants: [[() => 780, 90, 1], [() => 1250, 110, 0.8], [() => 2600, 200, 0.2]],
      env: hump(0.08, 0.45), tilt: 0.5, jitter: 0, amp: 1 - i * 0.04, maxF: 3600
    });
    noise(o, r, t, 0.012, { f: 1300, q: 2, amp: 0.3 });
    t += 0.2 + i * 0.006;
  }
  return filter(o, 'lp', 3200);
}, { send: 0.4 });
function powerSweep(r, up) {
  const o = buf(1.6);
  const f = up ? curve([[0, 35], [0.5, 130], [0.85, 220], [1, 220]]) : curve([[0, 220], [0.4, 120], [1, 28]]);
  const env = up ? curve([[0, 0], [0.1, 0.5], [0.75, 1], [1, 0]]) : curve([[0, 0], [0.04, 1], [0.6, 0.6], [1, 0]]);
  tone(o, 0, 1.55, f, 0.7, env, [[1, 1], [2, 0.5], [3, 0.3], [4, 0.15], [6, 0.08]]);
  noise(o, r, 0, 1.55, { f: x => f(x) * 5, q: 2, amp: 0.25, env });
  noise(o, r, 0.002, 0.04, { type: 'lp', f: 2200, amp: 1 });
  modes(o, 0.002, [[120, 0.8, 0.15], [380, 0.3, 0.1]]);
  return o;
}
def('power_up', 0.4, r => powerSweep(r, true));
def('power_down', 0.4, r => powerSweep(r, false));
def('horn', 0.36, () => {
  const o = buf(0.95), h = [[1, 1], [2, 0.7], [3, 0.5], [4, 0.28], [5, 0.16], [6, 0.08]];
  for (const [t, d] of [[0.005, 0.2], [0.3, 0.6]]) {
    for (const f of [220, 277]) tone(o, t, d, curve([[0, f * 0.93], [0.1, f], [0.85, f], [1, f * 0.96]]), 0.5, hump(0.08, 0.2), h);
  }
  return filter(o, 'lp', 1800);
});
def('boing', 0.34, () => {
  const o = buf(0.8);
  const c = curve([[0, 120], [0.15, 330], [1, 220]]);
  return tone(o, 0, 0.78, x => c(x) * (1 + 0.28 * Math.sin(x * 0.78 * TAU * 12) * Math.exp(-3 * x)), 1, decay(0.015, 3.5), [[1, 1], [2, 0.35], [3, 0.12]]);
});
def('pop', 0.3, r => {
  const o = buf(0.14);
  tone(o, 0.001, 0.07, curve([[0, 750], [1, 180]]), 1, decay(0.03, 3.5));
  noise(o, r, 0.001, 0.025, { f: 1200, q: 0.8, amp: 0.8 });
  return o;
}, { variants: 3 });
def('fair_music', 0.3, r => {
  // 8 bars of 3/4, one bar per second, tails wrap so it loops
  const o = buf(8.0);
  const TB = 2048, wave = new Float32Array(TB), vib = new Float32Array(TB);
  for (let i = 0; i < TB; i++) {
    const p = TAU * i / TB;
    vib[i] = Math.sin(p);
    wave[i] = Math.sin(p) + 0.45 * Math.sin(2 * p) + 0.3 * Math.sin(3 * p) + 0.1 * Math.sin(4 * p) + 0.06 * Math.sin(5 * p);
  }
  const pipe = (t, d, m, g) => {
    const f = 440 * semi(m - 69), s = Math.round(t * SR), n = Math.round(d * SR);
    for (const [det, a] of [[0.994 + r() * 0.004, 1], [1.006 + r() * 0.004, 0.6]]) {
      const step = f * det * TB / SR, gain = g * a;
      let ph = 0;
      for (let i = 0; i < n; i++) {
        ph += step * (1 + 0.006 * vib[((s + i) * 6 * TB / SR) & (TB - 1)]);
        const e = Math.min(1, i / (0.035 * SR), (n - i) / (0.06 * SR));
        o[(s + i) % o.length] += wave[ph & (TB - 1)] * e * gain;
      }
    }
    noise(o, r, t, 0.06, { f: f * 3, q: 3, amp: g * 0.5, wrap: true });
  };
  const chords = [[48, 64, 67], [48, 64, 67], [43, 62, 65], [43, 62, 65], [41, 65, 69], [48, 64, 67], [43, 62, 65], [48, 64, 67]];
  chords.forEach(([bass, a, b], i) => {
    pipe(i, 0.3, bass, 0.3);
    for (const beat of [1, 2]) { pipe(i + beat / 3, 0.19, a, 0.1); pipe(i + beat / 3, 0.19, b, 0.1); }
  });
  const mel = [[76, 1], [79, 1], [76, 1], [72, 2], [76, 1], [74, 1], [77, 1], [74, 1], [71, 3], [69, 1], [72, 1], [77, 1], [76, 2], [72, 1], [74, 1], [77, 1], [71, 1], [72, 3]];
  let beat = 0;
  for (const [m, len] of mel) { pipe(beat / 3, len / 3 - 0.02, m, 0.22); beat += len; }
  noise(o, r, 0, 8.0, { f: 1800, q: 0.7, amp: 0.03, env: x => 0.6 + 0.4 * Math.sin(TAU * 16 * x) });
  return o;
}, { loop: 'seamless', send: 0.35 });

// school
def('chalk', 0.22, r => {
  const o = buf(1.0);
  for (const [t, d] of [[0, 0.22], [0.27, 0.14], [0.46, 0.36], [0.86, 0.1]]) {
    noise(o, r, t + 0.002, 0.012, { f: 1700, q: 2, amp: 1.2 });
    noise(o, r, t + 0.005, d, { f: V(r, 2900), q: 1.4, amp: 0.8, env: x => hump(0.1, 0.3)(x) * (0.5 + 0.5 * Math.abs(Math.sin(x * d * 190))) });
  }
  return filter(o, 'lp', 5200);
}, { variants: 2 });
def('book_drop', 0.45, r => {
  const o = buf(0.7);
  noise(o, r, 0.002, 0.12, { type: 'lp', f: 2600, amp: 1.2, env: decay(0.02, 6) });
  modes(o, 0.002, [[95, 1, 0.2], [170, 0.7, 0.14], [330, 0.3, 0.08]]);
  noise(o, r, 0.13, 0.08, { type: 'lp', f: 1600, amp: 0.45 });
  noise(o, r, 0.18, 0.3, { f: 2600, q: 0.8, amp: 0.15, env: hump(0.2, 0.6) });
  return o;
}, { variants: 2, send: 0.4 });
def('bones', 0.34, r => {
  const o = buf(1.3);
  for (let i = 0, t = 0.005; t < 1.1; i++, t += 0.04 + r() * 0.07) {
    const f = [520, 660, 780, 930, 1100][Math.floor(r() * 5)], g = 0.4 + r() * 0.6;
    modes(o, t, [[f, 0.8, 0.07], [f * 2.57, 0.35, 0.035], [f * 4.3, 0.1, 0.02]], g, 0.0008);
    noise(o, r, t, 0.007, { f: 2200, q: 1.5, amp: 0.5 * g });
  }
  return o;
}, { variants: 2, send: 0.35 });
def('locker', 0.45, r => {
  const o = buf(1.0);
  noise(o, r, 0.002, 0.04, { type: 'lp', f: 4500, amp: 1.2 });
  modes(o, 0.002, [[105, 0.9, 0.3], [236, 0.8, 0.5], [397, 0.6, 0.6], [611, 0.4, 0.45], [1043, 0.25, 0.3], [1730, 0.12, 0.2]], 1, 0.001);
  for (let i = 0; i < 6; i++) modes(o, 0.07 + i * 0.04, [[V(r, 900, 0.3), 0.3 / (i + 1), 0.08], [V(r, 300, 0.2), 0.4 / (i + 1), 0.1]]);
  return o;
}, { send: 0.4 });
def('paper', 0.22, r => {
  const o = buf(0.7);
  for (let i = 0; i < 38; i++) {
    const t = r() * 0.55;
    noise(o, r, t, 0.008 + r() * 0.03, { f: 1800 + r() * 3500, q: 1, amp: (0.2 + r() * r()) * Math.sin(Math.PI * (t + 0.04) / 0.65) });
  }
  return filter(o, 'lp', 6500);
}, { variants: 3, send: 0.1 });

// cave
def('drip', 0.22, r => {
  const o = buf(0.3), f = V(r, 850, 0.25);
  tone(o, 0.012, 0.14, curve([[0, f], [0.35, f * 1.9], [1, f * 2.2]]), 1, decay(0.05, 4));
  noise(o, r, 0.001, 0.008, { f: 2500, q: 1.5, amp: 0.35 });
  tone(o, 0.09, 0.08, curve([[0, f * 1.4], [1, f * 2.4]]), 0.18, decay(0.1, 4));
  return o;
}, { variants: 4, send: 0.6 });
def('rocks_fall', 0.48, r => {
  const o = buf(2.0);
  for (let i = 0; i < 28; i++) {
    const t = 0.01 + Math.pow(r(), 1.4) * 1.4, g = (0.3 + r() * 0.7) * (1 - t / 2);
    modes(o, t, [[90 + r() * 260, 0.8, 0.06 + r() * 0.1], [400 + r() * 900, 0.3, 0.04]], g);
    noise(o, r, t, 0.02 + r() * 0.05, { f: 500 + r() * 2000, q: 0.9, amp: g });
  }
  noise(o, r, 0, 1.9, { type: 'lp', f: 250, amp: 1, env: hump(0.15, 0.6) });
  return filter(o, 'lp', 4000);
}, { variants: 2, send: 0.5 });
def('stone_slide', 0.45, r => {
  const o = buf(2.2);
  noise(o, r, 0, 2.0, { f: 260, q: 0.9, amp: 1.5, env: x => hump(0.1, 0.1)(x) * (0.7 + 0.3 * Math.sin(x * 40) * Math.sin(x * 17)) });
  stickSlip(o, r, 0, 2.0, { rate: curve([[0, 25], [0.5, 40], [1, 22]]), env: hump(0.1, 0.1), res: [[170, 6, 1], [430, 7, 0.6], [1200, 3, 0.25]], amp: 0.25, jit: 0.5 });
  modes(o, 1.98, [[64, 1.3, 0.22], [130, 0.8, 0.18]]);
  noise(o, r, 1.98, 0.08, { type: 'lp', f: 900, amp: 1.2 });
  return filter(o, 'lp', 3000);
}, { send: 0.5 });
def('gem', 0.28, r => {
  const o = buf(1.6);
  for (const [t, f] of [[0.005, 1318.5], [0.09, 1760], [0.2, 2217]]) modes(o, t, [[f, 0.7, 1.1], [f * 1.004, 0.5, 1.1], [f * 1.51, 0.15, 0.4]], 1, 0.006);
  for (let i = 0; i < 6; i++) modes(o, 0.3 + r() * 0.6, [[2500 + r() * 1800, 0.07, 0.2]], 1, 0.005);
  return o;
}, { variants: 2, send: 0.5 });

export const SFX_NAMES = Object.keys(DEFS);

// ── internal sounds: ambience beds and music instruments ──
// Bed loops are periodic and normalised to unit RMS; level is set where they are used.
function bed(name, secs, layers) {
  def(name, 0, r => {
    const n = Math.round(secs * SR), x = Math.round(0.5 * SR), tmp = new Float32Array(n + x), o = new Float32Array(n);
    for (const [type, f, q, amp] of layers.noise || []) noise(tmp, r, 0, (n + x) / SR, { type, f, q, amp, env: () => 1 });
    for (let i = 0; i < n; i++) {
      let v = tmp[i];
      if (i < x) { const u = i / x; v = v * Math.sqrt(u) + tmp[n + i] * Math.sqrt(1 - u); }
      const t = i / n;
      // slow swell, whole cycles per loop
      o[i] = v * (1 + (layers.swell || 0) * (0.6 * Math.sin(TAU * t + 1) + 0.4 * Math.sin(TAU * 3 * t + 4)));
    }
    for (const [f, a] of layers.hum || []) {
      const fr = Math.round(f * secs) / secs;
      tone(o, 0, secs, fr, a, x => 0.8 + 0.2 * Math.sin(TAU * 2 * x));
    }
    return o;
  }, { loop: 'seamless', rms: 1, internal: true });
}
bed('bed_house', 9, { noise: [['lp', 330, 0.9, 1], ['bp', 520, 3, 0.25]], swell: 0.45 });
bed('bed_leaves', 7, { noise: [['bp', 2600, 0.6, 1], ['bp', 4200, 1, 0.3]], swell: 0.55 });
bed('bed_air', 8, { noise: [['lp', 420, 0.7, 1]], swell: 0.25 });
bed('bed_openwind', 11, { noise: [['bp', 420, 1.6, 1], ['bp', 780, 4, 0.45], ['lp', 200, 0.7, 0.6]], swell: 0.7 });
bed('bed_corridor', 8, { noise: [['lp', 650, 0.7, 1], ['bp', 240, 2, 0.5]], swell: 0.15 });
bed('bed_pipes', 6, { hum: [[100, 1], [150, 0.5], [201, 0.3], [302, 0.1]] });
bed('bed_deep', 10, { noise: [['lp', 170, 1, 1], ['bp', 380, 2.5, 0.2]], swell: 0.35 });

def('amb_cricket', 0.3, (r, v) => {
  const o = buf(0.35), f = [3900, 4200, 3650][v % 3];
  for (let i = 0; i < 4; i++) tone(o, 0.005 + i * 0.055, 0.032, f, 1 - (i === 0 ? 0.4 : 0), hump(0.3, 0.4));
  return o;
}, { variants: 3, internal: true, send: 0.15 });
// instruments: celesta C5, pizzicato C3, pad C3
def('mus_celesta', 0.5, () => modes(buf(2.2), 0.004, celesta(523.25, 2.1), 1, 0.008), { internal: true });
def('mus_pizz', 0.5, r => {
  const o = buf(0.8), f = 130.81, list = [];
  for (let n = 1; n <= 9; n++) list.push([f * n, 1 / Math.pow(n, 1.3), 0.7 / Math.sqrt(n)]);
  modes(o, 0.003, list, 1, 0.006);
  noise(o, r, 0.002, 0.02, { type: 'lp', f: 1500, amp: 0.3 });
  return o;
}, { internal: true });
def('mus_pad', 0.5, () => {
  const o = buf(6.0), env = curve([[0, 0], [0.3, 1], [0.6, 0.8], [1, 0]]);
  for (const [d, a] of [[0.997, 0.7], [1.003, 0.7], [2.001, 0.18], [3.0, 0.06]]) tone(o, 0, 6.0, 130.81 * d, a, env);
  return o;
}, { internal: true });

// edges, DC and level
function finalize(o, d) {
  const n = o.length;
  if (d.loop !== 'seamless') {
    // one-pole DC blocker
    let px = 0, py = 0;
    for (let i = 0; i < n; i++) { const y = o[i] - px + 0.995 * py; px = o[i]; py = y; o[i] = y; }
    const fi = Math.min(n >> 2, Math.round(0.001 * SR)), fo = Math.min(n >> 1, Math.round(Math.max(0.008, n / SR * 0.08) * SR));
    for (let i = 0; i < fi; i++) o[i] *= i / fi;
    for (let i = 0; i < fo; i++) o[n - 1 - i] *= i / fo;
  } else {
    let m = 0;
    for (let i = 0; i < n; i++) m += o[i];
    m /= n;
    for (let i = 0; i < n; i++) o[i] -= m;
  }
  let ref = 0;
  if (d.rms) { for (let i = 0; i < n; i++) ref += o[i] * o[i]; ref = Math.sqrt(ref / n); }
  else for (let i = 0; i < n; i++) ref = Math.max(ref, Math.abs(o[i]));
  const g = (d.rms || d.peak) / (ref || 1);
  for (let i = 0; i < n; i++) o[i] *= g;
  return o;
}

/** Pure render of one sound (or internal bed/instrument). Works in Node. */
export function _render(name, variant = 0) {
  const d = DEFS[name];
  if (!d) return null;
  return finalize(d.make(mulberry(hash(name) + variant * 7919), variant), d);
}

/** Turn a one-shot into a seamless loop by crossfading its tail into its head. */
export function _renderLoop(name, variant = 0) {
  const d = DEFS[name], a = _render(name, variant);
  if (!a || d.loop === 'seamless') return a;
  return crossLoop(a);
}
function crossLoop(a) {
  const n = a.length, x = Math.min(Math.round(0.25 * SR), n >> 2), m = n - x, o = a.slice(0, m);
  for (let i = 0; i < x; i++) {
    const u = i / x;
    o[i] = a[i] * Math.sin(u * Math.PI / 2) + a[m + i] * Math.cos(u * Math.PI / 2);
  }
  return o;
}

export const _info = { SR, defs: DEFS };

// ───────────────────────────── ambience and music scores ─────────────────────────────

// layers: [bed, rms]. events: {s: sound, every:[min,max] seconds, vol, rate:[min,max], pan: spread, first}
const AMBS = {
  house: {
    layers: [['bed_house', 0.0115]],
    events: [
      { s: 'clock_tick', every: [2, 2], vol: 0.13, rate: [0.8, 0.8], pan: 0, at: 0.5 },
      { s: 'creak', every: [9, 22], vol: 0.16, rate: [0.6, 0.85], pan: 0.8 }
    ]
  },
  forest: {
    layers: [['bed_leaves', 0.0075], ['bed_air', 0.008]],
    events: [
      { s: 'amb_cricket', every: [0.7, 2.2], vol: 0.09, rate: [0.95, 1.05], pan: 0.9 },
      { s: 'rustle', every: [7, 18], vol: 0.18, rate: [0.8, 1.1], pan: 0.9 },
      { s: 'hoot', every: [20, 45], vol: 0.14, rate: [0.9, 1], pan: 0.9 }
    ]
  },
  park: {
    layers: [['bed_openwind', 0.0118]],
    events: [
      { s: 'squeak', every: [13, 28], vol: 0.1, rate: [0.65, 0.9], pan: 0.9 },
      { s: 'music_box', every: [28, 50], vol: 0.09, rate: [0.8, 0.9], pan: 0.6 }
    ]
  },
  school: {
    layers: [['bed_corridor', 0.0095], ['bed_pipes', 0.0065]],
    events: [
      { s: 'bang_far', every: [18, 40], vol: 0.2, rate: [0.8, 1], pan: 0.8 },
      { s: 'creak', every: [20, 40], vol: 0.08, rate: [0.7, 0.9], pan: 0.8 }
    ]
  },
  cave: {
    layers: [['bed_deep', 0.0115]],
    events: [
      { s: 'drip', every: [0.8, 3.2], vol: 0.2, rate: [0.7, 1.25], pan: 0.9 },
      { s: 'drip', every: [2.5, 7], vol: 0.1, rate: [0.6, 0.9], pan: 0.9 },
      { s: 'rocks_fall', every: [30, 60], vol: 0.07, rate: [0.7, 0.9], pan: 0.7 }
    ]
  },
  menu: {
    layers: [['bed_air', 0.0095], ['bed_leaves', 0.004]],
    events: [
      { s: 'amb_cricket', every: [1.5, 4], vol: 0.07, rate: [0.95, 1.05], pan: 0.9 },
      { s: 'hoot', every: [25, 50], vol: 0.1, rate: [0.9, 1], pan: 0.8 }
    ]
  }
};
export const AMB_NAMES = Object.keys(AMBS);

// each mood composes one bar at a time: returns events {t, s, rate, vol, pan}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const cel = (t, s, vol, pan = 0) => ({ t, s: 'mus_celesta', rate: semi(s), vol, pan }); // s: semitones from C5
const piz = (t, s, vol, pan = 0) => ({ t, s: 'mus_pizz', rate: semi(s), vol, pan });    // from C3
const pad = (t, s, vol, pan = 0) => ({ t, s: 'mus_pad', rate: semi(s), vol, pan });     // from C3
const MOODS = {
  menu: { bar: 4.8, level: 0.145, make(i, r) {
    const ch = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2]][i % 4];
    const ev = ch.map((s, k) => pad(0, s, 0.55, (k - 1) * 0.4));
    [0, 0.6, 1.2, 2.4].forEach((t, k) => { if (k < 3 || r() < 0.6) ev.push(cel(t, ch[k % 3] + (r() < 0.3 ? 12 : 0), 0.55, r() - 0.5)); });
    return ev;
  } },
  calm: { bar: 5.6, level: 0.18, make(i, r) {
    const ch = [[0, 7], [-3, 4], [-7, 0], [-5, 2]][i % 4];
    const ev = ch.map((s, k) => pad(0, s + (s < -4 ? 12 : 0), 0.6, k - 0.5));
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) ev.push(cel(0.6 + k * 1.4, pick(r, [0, 2, 4, 7, 9, 12]), 0.45, r() - 0.5));
    return ev;
  } },
  tense: { bar: 5.0, level: 0.198, make(i, r) {
    const ev = [pad(0, -3, 0.6, -0.3), pad(0, i % 2 ? -2 : 4, 0.3, 0.3)];
    const t = 0.5 + r() * 0.5;
    ev.push(piz(t, -3, 0.5), piz(t + 0.45, i % 3 === 2 ? -2 : 0, 0.35));
    if (r() < 0.5) ev.push(piz(3.2, pick(r, [3, 8, 9]), 0.35, r() - 0.5));
    if (i % 2) ev.push(cel(2.4, pick(r, [-3, 3, 4]), 0.28, r() - 0.5));
    return ev;
  } },
  warm: { bar: 4.0, level: 0.13, make(i, r) {
    const ch = [[0, 4, 7], [5, 9, 12], [-3, 0, 4], [-5, -1, 2]][i % 4];
    const ev = ch.map((s, k) => pad(0, s > 7 ? s - 12 : s, 0.55, (k - 1) * 0.4));
    const mel = [[7, 4, 0, 4], [9, 12, 9, 5], [4, 0, 4, 9], [7, 11, 14, 7]][i % 4];
    mel.forEach((s, k) => ev.push(cel(k * 1.0, s, k ? 0.45 : 0.6, (k - 1.5) * 0.25)));
    ev.push(piz(0, ch[0], 0.4), piz(2, ch[2] - (ch[2] > 7 ? 12 : 0), 0.3));
    return ev;
  } },
  chase: { bar: 2.4, level: 0.235, make(i, r) {
    const root = [-3, -3, -7, -5][i % 4];
    const ev = [pad(0, root + (root < -4 ? 12 : 0), 0.35)];
    for (let k = 0; k < 8; k++) ev.push(piz(k * 0.3, root + [0, 0, 7, 0, 3, 0, 7, 5][k], k % 4 === 0 ? 0.6 : 0.33, k % 2 ? 0.2 : -0.2));
    if (i % 2) ev.push(cel(1.2, root + 3, 0.3, r() - 0.5), cel(1.8, root, 0.25, r() - 0.5));
    return ev;
  } }
};
export const MUSIC_NAMES = Object.keys(MOODS);

const between = (r, [a, b]) => a + r() * (b - a);
// generators shared by the live engine and the offline measurement
function ambScore(name, r) {
  const next = AMBS[name].events.map(e => e.at ?? between(r, e.every) * (0.2 + r() * 0.8));
  return until => {
    const out = [];
    AMBS[name].events.forEach((e, i) => {
      while (next[i] < until) {
        out.push({ t: next[i], s: e.s, vol: e.vol * (0.75 + r() * 0.25), rate: between(r, e.rate), pan: (r() * 2 - 1) * e.pan });
        next[i] += between(r, e.every);
      }
    });
    return out;
  };
}
function musicScore(name, r) {
  const m = MOODS[name];
  let bar = 0;
  return until => {
    const out = [];
    while (bar * m.bar < until) {
      for (const e of m.make(bar, r)) out.push({ ...e, t: bar * m.bar + e.t + 0.02, vol: e.vol * m.level });
      bar++;
    }
    return out;
  };
}

function mixInto(o, data, ev) {
  const s = Math.round(ev.t * SR), len = Math.floor((data.length - 1) / ev.rate);
  for (let i = 0; i < len && s + i < o.length; i++) {
    const p = i * ev.rate, j = p | 0;
    o[s + i] += (data[j] + (data[j + 1] - data[j]) * (p - j)) * ev.vol;
  }
}
function offline(secs, score, layers) {
  const o = buf(secs), cache = {};
  const get = (n, v) => cache[n + v] || (cache[n + v] = _render(n, v));
  for (const [n, level] of layers) {
    const b = get(n, 0);
    for (let i = 0; i < o.length; i++) o[i] += b[i % b.length] * level;
  }
  const r = mulberry(99);
  for (const ev of score(secs)) mixInto(o, get(ev.s, Math.floor(r() * DEFS[ev.s].variants)), ev);
  return o;
}
/** Dry mono mixdown of an ambience bed / music mood, for measurement. */
export const _renderAmb = (name, secs = 60) => offline(secs, ambScore(name, mulberry(5)), AMBS[name].layers);
export const _renderMusic = (name, secs = 60) => offline(secs, musicScore(name, mulberry(5)), []);

// reverb rooms: tail seconds, brightness (one-pole 0..1), pre-delay, wet level, echo taps [time, gain]
const ROOMS = {
  house: { len: 0.6, bright: 0.35, pre: 0.008, wet: 0.5, taps: [[0.011, 0.5], [0.019, 0.35], [0.027, 0.3]] },
  forest: { len: 0.35, bright: 0.3, pre: 0.03, wet: 0.14, taps: [] },
  park: { len: 0.7, bright: 0.3, pre: 0.04, wet: 0.28, taps: [[0.17, 0.9], [0.31, 0.45]], thin: 0.3 },
  school: { len: 1.9, bright: 0.45, pre: 0.015, wet: 0.55, taps: [[0.041, 0.55], [0.082, 0.45], [0.123, 0.35], [0.164, 0.28], [0.205, 0.2]] },
  cave: { len: 3.6, bright: 0.25, pre: 0.035, wet: 0.7, taps: [[0.09, 0.6], [0.163, 0.45], [0.271, 0.35]] },
  menu: { len: 1.4, bright: 0.3, pre: 0.02, wet: 0.35, taps: [] }
};
/** Stereo impulse response with unit energy per channel. */
export function _renderIR(name, sr = SR) {
  const p = ROOMS[name], n = Math.round((p.len + p.pre) * sr), r = mulberry(hash('ir' + name));
  return [0, 1].map(ch => {
    const o = new Float32Array(n), start = Math.round(p.pre * sr);
    const k = Math.exp(-6.9 / (p.len * sr));
    let env = p.thin ?? 1, lp = 0;
    for (let i = start; i < n; i++) {
      lp += p.bright * (r() * 2 - 1 - lp);
      o[i] = lp * env * Math.min(1, (i - start) / (0.01 * sr));
      env *= k;
    }
    let e = 0;
    for (let i = 0; i < n; i++) e += o[i] * o[i];
    const g = 1 / Math.sqrt(e || 1);
    for (let i = 0; i < n; i++) o[i] *= g * 0.7;
    for (const [t, a] of p.taps) {
      const i = Math.round(t * (ch ? 1.07 : 1) * sr);
      for (let j = 0; j < 12 && i + j < n; j++) o[i + j] += a * 0.2 * (1 - j / 12);
    }
    return o;
  });
}

// ───────────────────────────── Web Audio engine ─────────────────────────────

let ctx = null, master, sfxBus, ambBus, musBus, sendIn, roomNow = null;
let masterVol = 1, muted = false, paused = false;
let wantAmb = null, wantMusic = null, curAmb = null, curMusic = null, timer = 0;
const cache = new Map(), irCache = new Map(), lastVariant = {}, warned = new Set();
const loops = new Set();

function toBuffer(data) {
  const b = ctx.createBuffer(1, data.length, SR);
  b.getChannelData(0).set(data);
  return b;
}
function getBuffer(name, variant = 0, loop = false) {
  const d = DEFS[name], key = `${name}#${variant}${loop && d.loop !== 'seamless' ? 'L' : ''}`;
  let b = cache.get(key);
  if (!b) {
    b = toBuffer(loop ? _renderLoop(name, variant) : _render(name, variant));
    cache.set(key, b);
  }
  return b;
}
function chooseVariant(name) {
  const n = DEFS[name].variants;
  if (n < 2) return 0;
  let v = Math.floor(Math.random() * (n - 1));
  if (v >= (lastVariant[name] ?? 0)) v++;
  return (lastVariant[name] = v);
}
function known(name, list, kind) {
  if (list.includes(name)) return true;
  if (!warned.has(kind + name)) { warned.add(kind + name); console.warn(`audio: unknown ${kind} "${name}"`); }
  return false;
}
const num = (v, d) => Number.isFinite(v) ? v : d;
function ramp(param, v, t) {
  const now = ctx.currentTime;
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else { const cur = param.value; param.cancelScheduledValues(now); param.setValueAtTime(cur, now); }
  if (t > 0.005) param.linearRampToValueAtTime(v, now + t);
  else param.setValueAtTime(v, now);
}
const gainNode = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

// source -> gain -> pan -> bus (+ reverb send)
function chain(buffer, { vol, rate, pan, send, bus }) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = gainNode(vol);
  src.connect(g);
  let tail = g, p = null;
  if (ctx.createStereoPanner) {
    p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    g.connect(p);
    tail = p;
  }
  tail.connect(bus);
  let s = null;
  if (send > 0) { s = gainNode(send, sendIn); tail.connect(s); }
  src.onended = () => { src.disconnect(); g.disconnect(); p?.disconnect(); s?.disconnect(); };
  return { src, g, p };
}

function setRoom(name) {
  if (!ctx || !ROOMS[name] || roomNow?.name === name) return;
  let ir = irCache.get(name);
  if (!ir) {
    const data = _renderIR(name, ctx.sampleRate);
    ir = ctx.createBuffer(2, data[0].length, ctx.sampleRate);
    data.forEach((d, i) => ir.getChannelData(i).set(d));
    irCache.set(name, ir);
  }
  const conv = ctx.createConvolver();
  conv.normalize = false;
  conv.buffer = ir;
  const inG = gainNode(0), outG = gainNode(ROOMS[name].wet, master);
  sendIn.connect(inG); inG.connect(conv); conv.connect(outG);
  ramp(inG.gain, 1, 0.8);
  const old = roomNow;
  roomNow = { name, inG, conv, outG };
  if (old) {
    ramp(old.inG.gain, 0, 0.8);
    setTimeout(() => { sendIn.disconnect(old.inG); old.inG.disconnect(); old.conv.disconnect(); old.outG.disconnect(); }, 5000);
  }
}

// run slow generation jobs one per task so the page never hitches
function inChunks(jobs, done) {
  const step = () => {
    const j = jobs.shift();
    if (!j) return done();
    j();
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

// a running ambience or music track
function startTrack(kind, name, fade) {
  const bus = gainNode(0, kind === 'amb' ? ambBus : musBus);
  const send = gainNode(0, sendIn);
  const track = { kind, name, bus, send, sources: [], dead: false, score: null, t0: 0, queue: [] };
  const defs = kind === 'amb'
    ? [...AMBS[name].layers.map(l => l[0]), ...AMBS[name].events.map(e => e.s)]
    : ['mus_celesta', 'mus_pizz', 'mus_pad'];
  const jobs = [];
  for (const s of new Set(defs)) for (let v = 0; v < DEFS[s].variants; v++) jobs.push(() => getBuffer(s, v));
  inChunks(jobs, () => {
    if (track.dead) return;
    if (kind === 'amb') {
      for (const [n, level] of AMBS[name].layers) {
        const b = getBuffer(n), src = ctx.createBufferSource(), g = gainNode(level, bus);
        src.buffer = b; src.loop = true; src.connect(g);
        src.start(0, Math.random() * b.duration);
        track.sources.push(src);
      }
    }
    track.score = (kind === 'amb' ? ambScore : musicScore)(name, mulberry(Date.now() & 0xffff));
    track.t0 = ctx.currentTime + 0.05;
    ramp(bus.gain, 1, fade);
    ramp(send.gain, kind === 'music' ? 0.55 : 0.5, fade);
    tick();
  });
  return track;
}
function stopTrack(track, fade) {
  if (!track || track.dead) return;
  track.dead = true;
  ramp(track.bus.gain, 0, fade);
  ramp(track.send.gain, 0, fade);
  setTimeout(() => {
    for (const s of track.sources) { try { s.stop(); } catch { /* already stopped */ } }
    track.bus.disconnect();
    track.send.disconnect();
  }, fade * 1000 + 200);
}
function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const tr of [curAmb, curMusic]) {
    if (!tr?.score || tr.dead) continue;
    tr.queue.push(...tr.score(now - tr.t0 + 1.6));
    const later = [];
    for (const ev of tr.queue) {
      const at = tr.t0 + ev.t;
      if (at > now + 1.6) { later.push(ev); continue; }
      if (at < now - 0.2) continue; // missed (background tab): skip, do not pile up
      const c = chain(getBuffer(ev.s, chooseVariant(ev.s)), { vol: ev.vol, rate: ev.rate, pan: ev.pan, send: 0, bus: tr.bus });
      (c.p || c.g).connect(tr.send);
      c.src.start(Math.max(now, at));
    }
    tr.queue = later;
  }
}

function startLoop(rec) {
  const o = rec.opt;
  const b = getBuffer(rec.name, 0, true);
  const c = chain(b, { vol: 0, rate: o.rate, pan: o.pan, send: DEFS[rec.name].send, bus: sfxBus });
  c.src.loop = true;
  c.src.start(ctx.currentTime);
  ramp(c.g.gain, o.vol, o.fade);
  rec.node = c;
}

function init() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  // limiter; trim cancels the compressor's built-in make-up gain
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -5; comp.knee.value = 4; comp.ratio.value = 16;
  comp.attack.value = 0.003; comp.release.value = 0.2;
  const trim = gainNode(0.72, ctx.destination);
  comp.connect(trim);
  master = gainNode(muted ? 0 : masterVol, comp);
  sfxBus = gainNode(1, master);
  ambBus = gainNode(1, master);
  musBus = gainNode(1, master);
  sendIn = gainNode(1);
  setRoom(AMBS[wantAmb] ? wantAmb : 'menu');
  timer = setInterval(tick, 200);
  return true;
}

export const audio = {
  unlock() {
    try {
      const first = !ctx;
      if (first && !init()) return;
      if (ctx.state !== 'running' && !paused) ctx.resume()?.then(tick, () => {});
      if (first) {
        if (wantAmb) curAmb = startTrack('amb', wantAmb, 1);
        if (wantMusic) curMusic = startTrack('music', wantMusic, 1);
        for (const rec of loops) startLoop(rec);
      }
    } catch (e) { console.warn('audio: could not start', e); }
  },

  sfx(name, { vol = 1, rate = 1, pan = 0, delay = 0 } = {}) {
    if (!known(name, SFX_NAMES, 'sound') || !ctx || paused) return;
    try {
      const c = chain(getBuffer(name, chooseVariant(name)), {
        vol: Math.max(0, num(vol, 1)), rate: clamp(num(rate, 1), 0.1, 4), pan: num(pan, 0), send: DEFS[name].send, bus: sfxBus
      });
      c.src.start(ctx.currentTime + Math.max(0, num(delay, 0)));
    } catch (e) { console.warn('audio: sfx failed', name, e); }
  },

  loop(name, { vol = 1, rate = 1, pan = 0, fade = 0.3 } = {}) {
    const rec = { name, opt: { vol, rate, pan, fade }, node: null, stopped: false };
    const ok = known(name, SFX_NAMES, 'sound');
    if (ok) {
      loops.add(rec);
      if (ctx) startLoop(rec);
    }
    return {
      stop(f = 0.3) {
        if (rec.stopped) return;
        rec.stopped = true;
        loops.delete(rec);
        if (!rec.node) return;
        ramp(rec.node.g.gain, 0, f);
        rec.node.src.stop(ctx.currentTime + f + 0.05);
      },
      vol(v, t = 0.1) { rec.opt.vol = Math.max(0, num(v, 1)); if (rec.node && !rec.stopped) ramp(rec.node.g.gain, rec.opt.vol, t); },
      pan(v) { rec.opt.pan = clamp(num(v, 0), -1, 1); if (rec.node?.p) ramp(rec.node.p.pan, rec.opt.pan, 0.05); },
      rate(v) { rec.opt.rate = clamp(num(v, 1), 0.1, 4); if (rec.node) ramp(rec.node.src.playbackRate, rec.opt.rate, 0.05); }
    };
  },

  amb(name, fade = 2) {
    if (name != null && !known(name, AMB_NAMES, 'ambience')) return;
    name = name ?? null;
    if (ctx && name) setRoom(name);
    if (name === wantAmb && (curAmb || !ctx)) return;
    wantAmb = name;
    if (!ctx) return;
    stopTrack(curAmb, fade);
    curAmb = name ? startTrack('amb', name, fade) : null;
  },

  music(mood, fade = 2) {
    if (mood != null && !known(mood, MUSIC_NAMES, 'music')) return;
    mood = mood ?? null;
    if (mood === wantMusic && (curMusic || !ctx)) return;
    wantMusic = mood;
    if (!ctx) return;
    stopTrack(curMusic, fade);
    curMusic = mood ? startTrack('music', mood, fade) : null;
  },

  volume(v) {
    masterVol = clamp(num(v, 1), 0, 1);
    if (ctx) ramp(master.gain, muted ? 0 : masterVol, 0.05);
  },
  mute(b) {
    muted = !!b;
    if (ctx) ramp(master.gain, muted ? 0 : masterVol, 0.05);
  },
  pauseAll(b) {
    paused = !!b;
    if (!ctx) return;
    (paused ? ctx.suspend() : ctx.resume())?.catch(() => {});
  },
  stopAll() {
    for (const rec of loops) {
      rec.stopped = true;
      if (rec.node) { ramp(rec.node.g.gain, 0, 0.2); rec.node.src.stop(ctx.currentTime + 0.25); }
    }
    loops.clear();
    this.amb(null, 0.3);
    this.music(null, 0.3);
  }
};
