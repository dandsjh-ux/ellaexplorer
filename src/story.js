// The story runner: everything a chapter script can ask for. See docs/GUIDE.md
import { THREE, ease, lerp, clamp, pawprint, scatter, mesh, group, torus, glow } from './kit.js';
import { audio } from './audio.js';
const ABORT = Symbol('left the story'); export { ABORT };
const V = o => Array.isArray(o) ? new THREE.Vector3(...o) : o.isVector3 ? o.clone() : o.center ? o.center() : (() => { const b = new THREE.Box3().setFromObject(o); return b.isEmpty() ? o.getWorldPosition(new THREE.Vector3()) : b.getCenter(new THREE.Vector3()); })();

export class Story {
  constructor(app, ch) { this.app = app; this.ch = ch; this.ui = app.ui; this.p = app.player; this.w = app.world; this.words = new Map(); this.fast = false; this.timers = new Set(); this.rej = new Set(); this.shots = {}; this.who = { ella: { name: 'Ella', pics: app.faces } }; this.active = null; this.idle = 0; this.stats = { pages: 0, words: 0, quiz: 0, finds: 0, text: [], t0: 0 }; this.trail = null; }
  // ---- plumbing ----
  guard(p) { if (this.dead) return Promise.reject(ABORT); return new Promise((res, rej) => { this.rej.add(rej); p.then(v => { this.rej.delete(rej); this.dead ? rej(ABORT) : res(v); }, e => { this.rej.delete(rej); rej(e); }); }); }
  kill() { this.dead = true; for (const r of this.rej) r(ABORT); this.rej.clear(); this.timers.clear(); }
  update(dt) { for (const t of [...this.timers]) t(dt); if (this.active) { this.idle += dt; const lim = this.active.find ? 45 : 28; if (this.idle > lim && !this.hinted) { this.hinted = true; this.ui.bHint.classList.add('call'); } if (this.trail) { this.trail.t -= dt; if (this.trail.t < 0) this.clearTrail(); } } }
  async run(from = 0) {
    const { scenes } = this.ch; this.p.lock = 1; this.app.gfx.fx.iris = 1;
    if (from) { this.fast = true; for (let i = 0; i < from; i++) { this.scene = i; await scenes[i].run(this, this.r); if (this.dead) throw ABORT; } this.fast = false; const a = scenes[from].at; if (a) this.p.place(a[0], a[1], a[2] || 0); this.ui.wordCount(this.words.size); this.stats.base = { ...this.stats }; }
    for (let i = from; i < scenes.length; i++) { this.scene = i; this.app.saveAt(this.ch.id, i); const a = scenes[i].at; if (i === 0 && a) this.p.place(a[0], a[1], a[2] || 0); if (this.app.gfx.fx.iris > .5) { this.ui.plate(i + 1, scenes[i].name); await this.wait(.7); await this.irisOpen(); } else this.ui.plate(i + 1, scenes[i].name); await this.wait(1.1); await scenes[i].run(this, this.r); if (this.dead) throw ABORT; }
  }
  every(fn) { this.timers.add(fn); return () => this.timers.delete(fn); }
  wait(sec) { if (this.fast) return this.guard(Promise.resolve()); return this.guard(new Promise(res => { let t = 0; const f = dt => { if ((t += dt) >= sec) { this.timers.delete(f); res(); } }; this.timers.add(f); })); }
  tween(sec, fn, e = 'io') { const E = ease[e] || e; if (this.fast) { fn(1); return this.guard(Promise.resolve()); } return this.guard(new Promise(res => { let t = 0; const f = dt => { t += dt; const k = clamp(t / sec); fn(E(k)); if (k >= 1) { this.timers.delete(f); res(); } }; this.timers.add(f); })); }
  // move(obj, {x,y,z,rx,ry,rz,s}, seconds, ease): slide / turn / grow a thing to these values
  move(o, to, sec = 1, e = 'io') { const a = { x: o.position.x, y: o.position.y, z: o.position.z, rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z, s: o.scale.x }; return this.tween(sec, k => { for (const n in to) { const v = lerp(a[n], to[n], k); if (n === 's') o.scale.setScalar(Math.max(v, 1e-4)); else if (n[0] === 'r') o.rotation[n[1]] = v; else o.position[n] = v; } }, e); }
  // short shake of a thing on the spot
  async wobble(o, sec = .8, amt = .06, snd) { if (snd) this.sfx(snd, { at: o }); const { x, z } = o.position, r = o.rotation.z; await this.tween(sec, k => { const d = (1 - k) * amt; o.position.x = x + Math.sin(k * 60) * d; o.position.z = z + Math.cos(k * 47) * d * .6; o.rotation.z = r + Math.sin(k * 53) * d * .9; }, 'lin'); o.position.x = x; o.position.z = z; o.rotation.z = r; }
  // ---- sound ----
  sfx(n, { at, vol = 1, ...o } = {}) { if (this.fast) return; if (at) { const v = V(at), p = this.p, dx = v.x - p.pos.x, dz = v.z - p.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(-dx, -dz) - p.yaw; o.pan = clamp(-Math.sin(a) * Math.min(1, d / 2) * .8, -.85, .85); vol *= clamp(1.35 - d / 16, .25, 1); } audio.sfx(n, { ...o, vol }); }
  loop(n, o) { return audio.loop(n, { ...o, vol: this.fast ? 0 : o?.vol ?? 1 }); }
  amb(n) { audio.amb(n); } music(n) { audio.music(n); }
  // ---- camera ----
  look(o, sec = .8) { if (!this.fast) this.p.faceTo(V(o), 4 / Math.max(sec, .2) + 1); return this.wait(sec); }
  async walk(x, z, { face, speed = 1 } = {}) { if (this.fast) { this.p.place(x, z); if (face) { const [a] = this.p.angles(V(face)); this.p.yaw = a; } return; } this.p.faceTo(null); await this.guard(this.p.go(x, z, { speed })); if (face) await this.look(face, .6); }
  place(x, z, yaw) { this.p.place(x, z, yaw); }
  async irisClose(sec = .7) { const f = this.app.gfx.fx; await this.tween(sec, k => f.iris = k); } async irisOpen(sec = .8) { const f = this.app.gfx.fx; if (this.fast) { f.iris = 1; return; } await this.tween(sec, k => f.iris = 1 - k); }
  // close the picture, do something (move Ella, swap the set), open it again
  async cut(fn) { await this.irisClose(); fn?.(); await this.wait(.25); await this.irisOpen(); }
  torch(on) { this.p.torchOn = on ? 1 : 0; this.sfx('torch_click'); }
  shake(v = .6) { if (!this.fast) this.p.shake = Math.max(this.p.shake, v * (this.app.set.scares === 'big' ? 1 : .4)); }
  flash(c = '#ffffff', v = .9, sec = .35) { if (this.fast) return; const f = this.app.gfx.fx; f.flashC.set(c); const k0 = this.app.set.scares === 'big' ? v : v * .3; this.tween(sec, k => f.flash = k0 * (1 - k), 'out').catch(() => { f.flash = 0; }); }
  // JUMP SCARE. act(): the thing that springs out (start it, do not await it inside). Loud and shaky, or small when the teacher picks small scares.
  async scare(act, { at, sound = 'sting_big', hold = 1.1 } = {}) { if (this.fast) { await act?.(); return; } const big = this.app.set.scares === 'big'; if (at) this.p.faceTo(V(at), 16); this.sfx(big ? sound : 'sting_small', { vol: big ? 1 : .6 }); this.shake(1); this.p.kick = big ? -13 : -4; this.flash('#fff6dc', .75, .3); const a = act?.(); await this.wait(hold); await a; if (big) this.sfx('heartbeat', { vol: .6 }); }
  // ---- reading ----
  // a page is a string. *star* the words to learn. Start with who speaks: "Ella: ..." (happy) "Ella!: ..." (wow) "Ella?: ..." (thinking) "Ella~: ..." (scared), or a name from s.speaker(). No name = the story is told.
  speaker(id, name, pic) { this.who[id] = { name, pic: typeof pic === 'string' ? pic : this.app.gfx.sticker(pic, { size: 300 }) }; }
  page(p, extra = {}) { const m = /^(\w+)([!?~]?):\s+([^]*)$/.exec(p); if (m && this.who[m[1].toLowerCase()]) { const w = this.who[m[1].toLowerCase()], f = { '': 'happy', '!': 'wow', '?': 'think', '~': 'scared' }[m[2]]; return { t: m[3], pic: w.pics ? w.pics[f] : w.pic, word: w.name, who: true }; } return { t: p, ...extra }; }
  async read(...pages) { return this.readAs({}, pages.flat()); }
  async readAs(extra, pages) { if (!pages.length) return; extra = { ...this.ctx, ...extra }; for (const p of pages) { const t = this.page(p).t; this.stats.pages++; this.stats.words += t.split(/\s+/).length; this.stats.text.push([this.scene, t]); } if (this.fast) return; const was = this.p.lock; this.p.lock = 1; this.p.liftTo = .15; this.ui.pad.hidden = true; this.ui.marks.hidden = true; this.ui.goalHide(true); await this.guard(this.ui.pages(pages.map(p => this.page(p, extra)))); this.p.liftTo = 0; this.p.lock = was; this.ui.goalHide(false); }
  async task(fn, ...say) { this.stats.quiz = (this.stats.quiz || 0) + 1; for (const t of say) if (t) { this.stats.text.push([this.scene, '? ' + t]); this.stats.words += t.split(/\s+/).length; } if (this.fast) return 0; this.p.lock = 1; this.p.liftTo = .17; const m = await this.guard(fn()); this.p.liftTo = 0; await this.wait(.15); return m; }
  pic(id) { return this.words.get(id)?.toString() ?? this.stickers?.[id] ?? null; }
  asPic(x) { return !x ? null : typeof x === 'string' ? (x.startsWith('data:') ? x : this.pics?.[x]) : this.app.gfx.sticker(x); }
  // question with word (or picture) answers. a: list of words, or [{t, pic}] ; ok = the right one's place in the list
  ask(q, a, ok = 0, o = {}) { return this.task(() => this.ui.choice(q, a.map((x, i) => ({ ...(typeof x === 'string' ? { t: x } : { t: x.t, pic: this.asPic(x.pic) }), ok: i === ok })), { ...o, pic: this.asPic(o.pic) }), q, a.map(x => x.t ?? x).join(' / ')); }
  yesno(q, yes, o = {}) { return this.task(() => this.ui.choice(q, [{ t: 'Yes', ok: yes }, { t: 'No', ok: !yes }], { keep: true, ...o, pic: this.asPic(o.pic) }), q); }
  gap(q, a, ok = 0, o = {}) { return this.task(() => this.ui.choice(q, a.map((t, i) => ({ t, ok: i === ok })), { gap: true, ...o, pic: this.asPic(o.pic) }), q, a.join(' / ')); } // q has ___ in it
  order(sentence, q = 'Put the words in order.', o = {}) { return this.task(() => this.ui.build(q, sentence.split(' '), { ...o, pic: this.asPic(o.pic) }), q, sentence); }
  spell(parts, o = {}) { return this.task(() => this.ui.build(o.q || 'Make the word.', parts, { ...o, pic: this.asPic(o.pic) }), 'Make the word. ' + parts.join('')); } // ['m','oo','n']
  match(ids, q = 'Match the words.') { return this.task(() => this.ui.match(q, ids.map(id => ({ t: this.pics[id + '#w'] || id, pic: this.pics[id] }))), q); } // ids of spots that have been read
  snap(id) { if (this.fast) return; const f = this.app.gfx.fx, i = f.iris, l = f.flash, hv = this.p.hand.visible; f.iris = f.flash = 0; this.p.hand.visible = false; this.shots[id] = this.app.gfx.snap(this.w.scene, this.w.t); f.iris = i; f.flash = l; this.p.hand.visible = hv; } // keep a picture of the view, for sequence()
  sequence(ids, q = 'What came first?') { const s = ids.map(i => this.shots[i]).filter(Boolean); if (s.length < ids.length) return this.guard(Promise.resolve()); return this.task(() => this.ui.sequence(q, s), q); }
  // ---- words to learn ----
  word(w, obj, id = w, opt) { this.pics ||= {}; if (!w || this.words.has(w)) return false; const u = this.app.gfx.sticker(obj, opt); this.pics[id] = u; this.pics[id + '#w'] = w; this.words.set(w, u); if (!this.fast) { this.ui.newWord(u, this.words.size); audio.sfx('word', { vol: .8 }); } return true; }
  // ---- exploring ----
  setActive(a) { for (const id of this.w.hot.keys()) this.w.heat(id, 0); this.active = a; this.idle = 0; this.hinted = false; this.ui.bHint.classList.remove('call'); this.clearTrail(); if (!a) { this.ui.setMarks([]); this.ui.pad.hidden = true; this.p.lock = 1; return; } for (const id of a.ids) this.w.heat(id, a.got?.has(id) ? 0 : 1); this.ui.setMarks(a.ids.map(id => { const h = this.w.hot.get(id); return { id, kind: h.kind, seen: a.got?.has(id), label: h.kind === 'way' || a.labels || (h.seen && !a.find) ? h.word : '' }; })); this.ui.marks.hidden = false; this.ui.pad.hidden = false; this.p.lock = 0; this.p.lookT = null; }
  // wait until the child clicks a thing and Ella gets there
  pick() { return this.guard(new Promise(res => { this.onPick = async id => { const h = this.w.hot.get(id), tok = this.pickTok = {}; const c = h.center(); let ok; this.p.lookT = null; if (h.stand) { if (Math.hypot(h.stand[0] - this.p.pos.x, h.stand[1] - this.p.pos.z) < .25) { this.p.stop(); ok = true; } else ok = await this.p.go(h.stand[0], h.stand[1]); } else if (Math.hypot(c.x - this.p.pos.x, c.z - this.p.pos.z) < h.dist && this.w.clearish(this.p.pos, c)) { this.p.stop(); ok = true; } else ok = await this.p.go(c.x, c.z, { near: h.dist, target: c }); if (this.dead || tok !== this.pickTok || !ok) return; this.onPick = null; res(id); }; })); }
  // zoom so that the whole thing shows above the reading card
  fit(h) { const b = new THREE.Box3().setFromObject(h.obj); if (b.isEmpty()) return 1.1; const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), d = Math.max(.6, Math.hypot(c.x - this.p.pos.x, c.y - this.p.eye - this.p.pos.y, c.z - this.p.pos.z) - Math.min(s.x, s.z) * .3), need = 2 * Math.atan(Math.max(s.y / .54, Math.min(s.x, 9) / Math.min(1.5, this.app.gfx.cam.aspect * .8)) / 2 / d) * 57.3; return clamp(62 / need, .74, 1.55); }
  async visit(h, pages) { this.ui.setMarks([]); this.ui.pad.hidden = true; this.p.lock = 1; if (!this.fast) { this.p.faceTo(h.center(), 5); this.p.zoomTo = h.zoom ?? this.fit(h); this.p.liftTo = .17; } this.w.heat(h.id, 0); h.seen = true; const nw = this.word(h.word, h.pic ? (typeof h.pic === 'function' ? h.pic() : h.pic) : h.obj, h.id, h.sticker); this.ctx = { pic: this.pics?.[h.id], word: h.word }; await this.wait(.35); if (typeof pages === 'function') await pages(this, h); else await this.readAs({}, pages); this.ctx = null; this.p.zoomTo = 1; this.p.liftTo = 0; this.p.lookT = null; return nw; }
  // free exploring: the child must click and read everything in need (any order). also: extra things that may be read. n: only this many of need.
  async explore({ goal, need, also = [], n = need.length, labels = false } = {}) {
    const got = new Set(), ids = [...need, ...also]; for (const id of ids) if (!this.w.hot.has(id)) throw new Error('explore: no spot called ' + id); this.stats.text.push([this.scene, '# ' + goal]);
    if (this.fast) { for (const id of need.slice(0, n)) { const h = this.w.hot.get(id); await this.visit(h, typeof h.read === 'function' ? h.read : h.read || []); h.reads = 1; } return [...need]; }
    const cnt = () => need.filter(i => got.has(i)).length; const order = []; while (cnt() < n) { this.ui.goal(goal, cnt(), n); this.setActive({ ids, got, need, labels }); const id = await this.pick(), h = this.w.hot.get(id); this.active = null; await this.visit(h, h.reads && h.again ? h.again : h.read || [h.word]); h.reads = (h.reads || 0) + 1; if (!got.has(id)) order.push(id); got.add(id); this.ui.goalDots(cnt()); }
    this.setActive(null); this.ui.goal(null); return order;
  }
  // read and do: the goal tells the child which ONE thing to click. among: the wrong ones. no: {id: [pages]} for a wrong click (or the spot's own nope). ok: pages for the right one.
  async find({ goal, answer, among = [], ok = [], no = {}, labels = false } = {}) {
    const ids = [answer, ...among]; for (const id of ids) if (!this.w.hot.has(id)) throw new Error('find: no spot called ' + id); this.stats.finds = (this.stats.finds || 0) + 1; this.stats.words += goal.split(' ').length; this.stats.text.push([this.scene, '! ' + goal]); const a = this.w.hot.get(answer);
    if (this.fast) { if (a.kind === 'way') this.p.place(...a.to); else await this.visit(a, ok); return; }
    const got = new Set(); for (;;) { this.ui.goal(goal); this.setActive({ ids, got, need: [answer], find: true, labels }); const id = await this.pick(), h = this.w.hot.get(id); this.active = null;
      if (id === answer) { audio.sfx('right'); if (h.kind === 'way') { this.setActive(null); this.p.lock = 1; if (ok.length) await this.read(ok); } else await this.visit(h, ok); break; }
      audio.sfx('wrong'); const N = no[id] || h.nope || ['No. This is not it.']; if (h.kind === 'way') { this.setActive(null); await this.read(N); } else await this.visit(h, N); }
    this.setActive(null); this.ui.goal(null);
  }
  // go through one arrow (no wrong ones needed)
  go(goal, id, ok) { return this.find({ goal, answer: id, ok }); }
  target() { const a = this.active; if (!a) return null; const l = a.need.filter(i => !a.got?.has(i)).map(i => this.w.hot.get(i)); let b = null, d = 1e9; for (const h of l) { const c = h.center(), k = Math.hypot(c.x - this.p.pos.x, c.z - this.p.pos.z); if (k < d) { d = k; b = h; } } return b; }
  hint(click) { const h = this.target(); if (!h) return; if (click) audio.sfx('cat_meow', { vol: .5 }); this.clearTrail(); const e = h.stand || [h.center().x, h.center().z], P = this.w.path(this.p.pos.x, this.p.pos.z, ...e), L = []; let side = 1, acc = .5; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], d = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bx - ax), -(bz - az)); for (; acc < d; acc += .42) { side = -side; const k = acc / d, x = lerp(ax, bx, k) + Math.cos(ry) * .09 * side, z = lerp(az, bz, k) - Math.sin(ry) * .09 * side; L.push({ x, z, y: this.w.y(x, z) + .035, ry, s: 1.35 }); } acc -= d; } if (L.length) { const t = scatter(glow(pawprint('#ffd84a').geometry), L); t.castShadow = false; t.t = 9; this.trail = t; this.w.scene.add(t); } this.p.faceTo(P.length > 1 && Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) > .6 ? [P[1][0], .8, P[1][1]] : h.center(), 4); this.idle = 0; this.hinted = false; this.ui.bHint.classList.remove('call'); }
  clearTrail() { if (this.trail) { this.w.scene.remove(this.trail); this.trail.dispose?.(); this.trail = null; } }
  // ---- Jet and other walkers ---- walks a creature along points; face: turn to this at the end
  async run2(o, pts, { speed = 1.8, face, snd } = {}) { if (this.fast) { const l = pts.at(-1); o.position.set(l[0], l[2] ?? this.w.y(l[0], l[1]), l[1]); if (pts.length > 1) o.rotation.y = Math.atan2(l[0] - pts.at(-2)[0], l[1] - pts.at(-2)[1]); if (face) this.turnTo(o, face); return; } if (snd) this.sfx(snd, { at: o }); o.stand?.(); o.walk = true; for (const p of pts) { const a = o.position.clone(), y = p[2] ?? this.w.y(p[0], p[1]), b = new THREE.Vector3(p[0], y, p[1]), d = a.distanceTo(b); if (d < .02) continue; const ry = Math.atan2(b.x - a.x, b.z - a.z), r0 = o.rotation.y; let dr = ry - r0; while (dr > Math.PI) dr -= 2 * Math.PI; while (dr < -Math.PI) dr += 2 * Math.PI; await this.tween(d / speed, k => { o.position.lerpVectors(a, b, k); if (Math.abs(b.y - a.y) > .15) o.position.y += Math.sin(k * Math.PI) * .25; o.rotation.y = r0 + dr * Math.min(1, k * d / speed * 6); }, 'lin'); } o.walk = false; if (face) this.turnTo(o, face); }
  turnTo(o, v) { const t = v === 'ella' ? this.p.pos : V(v); o.rotation.y = Math.atan2(t.x - o.position.x, t.z - o.position.z); }
  // the end of the chapter
  async finish(title, text) { if (this.fast) return; this.setActive(null); this.ui.goal(null); this.app.done(this.ch.id); audio.music('warm'); audio.sfx('star'); const r = await this.guard(this.ui.finish({ title, text, words: [...this.words], next: this.app.nextOf(this.ch.id) != null })); this.app.after(.01, () => this.app.leave(r === 'next' ? this.app.nextOf(this.ch.id) : null)); await new Promise(() => { }); }
}
