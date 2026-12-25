// Renders every sound in Node and prints measurements.  node tools/audio-check.mjs [name ...]
import { audio, SFX_NAMES, AMB_NAMES, MUSIC_NAMES, _render, _renderLoop, _renderAmb, _renderMusic, _renderIR, _info } from '../src/audio.js';

const { SR, defs } = _info;
const db = x => (20 * Math.log10(x || 1e-9)).toFixed(1);

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + len / 2;
      const tr = re[q] * c - im[q] * s, ti = re[q] * s + im[q] * c;
      re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
    }
  }
}
// energy-weighted spectral centroid, and share of energy above 5 kHz
function spectrum(d) {
  const N = 2048;
  let num = 0, den = 0, hi = 0;
  for (let s = 0; s < d.length; s += N / 2) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N && s + i < d.length; i++) re[i] = d[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const p = re[k] * re[k] + im[k] * im[k], f = k * SR / N;
      num += f * p; den += p;
      if (f > 5000) hi += p;
    }
  }
  return { centroid: num / (den || 1), hi: hi / (den || 1) };
}
function stats(d) {
  let peak = 0, sum = 0, sq = 0, bad = 0;
  for (const v of d) {
    if (!Number.isFinite(v)) bad++;
    peak = Math.max(peak, Math.abs(v)); sum += v; sq += v * v;
  }
  let att = 0;
  while (att < d.length && Math.abs(d[att]) < peak * 0.9) att++;
  return { dur: d.length / SR, peak, rms: Math.sqrt(sq / d.length), dc: sum / d.length, attack: att / SR, bad };
}
// loop seam: jump across the wrap compared with the typical sample-to-sample step
function seam(d) {
  let m = 0;
  for (let i = 1; i < d.length; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1]));
  return Math.abs(d[0] - d[d.length - 1]) / (m || 1);
}

const only = process.argv.slice(2);
const flags = [];
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('name', 15) + 'var  dur(s)  peak   rms(dB)  DC       centroid  >5k%  attack(ms) gen(ms) seam');
for (const name of Object.keys(defs)) {
  if (only.length && !only.includes(name)) continue;
  const d = defs[name];
  let worst = 0, first, maxSeam = 0;
  for (let v = 0; v < d.variants; v++) {
    let t = performance.now();
    const data = _render(name, v);
    const ms = performance.now() - t;
    worst = Math.max(worst, ms);
    const s = stats(data);
    if (v === 0) first = { data, s };
    const tag = `${name}#${v}`;
    if (s.bad) flags.push(`${tag}: ${s.bad} NaN/inf samples`);
    if (s.peak > 1 && !d.rms) flags.push(`${tag}: clipping ${s.peak.toFixed(2)}`);
    if (s.peak < 0.05 || s.rms < 0.002) flags.push(`${tag}: near silent`);
    if (Math.abs(s.dc) > 0.005) flags.push(`${tag}: DC ${s.dc.toFixed(4)}`);
    if (d.loop !== 'seamless') {
      if (Math.abs(data[0]) > 0.02 * s.peak) flags.push(`${tag}: click at start`);
      if (Math.abs(data[data.length - 1]) > 0.02 * s.peak) flags.push(`${tag}: click at end`);
    }
    t = performance.now();
    const loop = _renderLoop(name, v);
    worst = Math.max(worst, performance.now() - t);
    const sm = seam(loop);
    maxSeam = Math.max(maxSeam, sm);
    if (sm > 1) flags.push(`${tag}: loop seam ${sm.toFixed(2)}`);
  }
  if (worst > 60) flags.push(`${name}: slow to generate (${worst.toFixed(0)} ms)`);
  const { s, data } = first, sp = spectrum(data);
  console.log(pad(name, 15) + pad(d.variants, 5) + pad(s.dur.toFixed(2), 8) + pad(s.peak.toFixed(2), 7) + pad(db(s.rms), 9) +
    pad(s.dc.toFixed(4), 9) + pad(sp.centroid.toFixed(0), 10) + pad((sp.hi * 100).toFixed(0), 6) + pad((s.attack * 1000).toFixed(1), 11) +
    pad(worst.toFixed(1), 8) + maxSeam.toFixed(2));
}

if (!only.length) {
  console.log('\nambience (dry mixdown, 90 s; target about -38 dBFS RMS)');
  for (const n of AMB_NAMES) { const s = stats(_renderAmb(n, 90)); console.log(`  ${pad(n, 8)} rms ${db(s.rms)}  peak ${db(s.peak)}`); if (s.bad) flags.push(`amb ${n}: NaN`); }
  console.log('music (dry mixdown, 60 s; target about -32 dBFS RMS)');
  for (const n of MUSIC_NAMES) { const s = stats(_renderMusic(n, 60)); console.log(`  ${pad(n, 8)} rms ${db(s.rms)}  peak ${db(s.peak)}`); if (s.bad) flags.push(`music ${n}: NaN`); }
  console.log('reverb impulse generation (ms)');
  for (const n of AMB_NAMES) { const t = performance.now(); const ir = _renderIR(n); console.log(`  ${pad(n, 8)} ${(performance.now() - t).toFixed(1)} ms, ${(ir[0].length / SR).toFixed(2)} s`); }

  // API must be harmless without an AudioContext
  audio.unlock(); audio.unlock(); audio.sfx('knock'); audio.sfx('nope'); audio.sfx('nope');
  const h = audio.loop('ride_motor'); h.vol(0.5); h.pan(1); h.rate(1.2); h.stop();
  audio.loop('nope').stop(); audio.amb('cave'); audio.amb(null); audio.music('calm'); audio.volume(0.5); audio.mute(true); audio.pauseAll(true); audio.pauseAll(false); audio.stopAll();
  console.log('no-context API calls: ok');
}

console.log(`\n${SFX_NAMES.length} sfx, ${AMB_NAMES.length} ambiences, ${MUSIC_NAMES.length} moods`);
console.log(flags.length ? 'FLAGS:\n  ' + flags.join('\n  ') : 'No flags.');
