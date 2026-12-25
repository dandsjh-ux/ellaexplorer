import css from './style.css'; import { THREE, ella, cat, group, at, mesh, torus, glow } from './kit.js'; import { Gfx } from './gfx.js'; import { World } from './world.js'; import { Player } from './player.js'; import { UI } from './ui.js'; import { Story, ABORT } from './story.js'; import { audio } from './audio.js'; import { chapters } from './chapters/index.js';
if (new URLSearchParams(location.search).has('manual')) document.body.classList.add('still');
const st = document.createElement('style'); st.textContent = css; document.head.append(st);
const Q = new URLSearchParams(location.search), KEY = 'ella-mystery-hunter'; let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const app = window.__app = {
  set: { scares: Q.get('scares') || save.scares || 'big', muted: !!save.muted }, speed: +Q.get('speed') || 1, held: 0, timers: new Set(), manual: Q.has('manual'),
  after(s, f) { const o = { t: s, f }; this.timers.add(o); }, hold(n) { this.held = Math.max(0, this.held + n); },
  saveAt(id, i) { (save.at ||= {})[id] = i; store(); }, done(id) { (save.done ||= {})[id] = 1; delete save.at?.[id]; store(); }, nextOf(id) { const i = chapters.findIndex(c => c.id === id) + 1; return i < chapters.length ? i : null; },
  pickSpot(id) { if (this.story?.onPick && this.story.active) { audio.sfx('ui_tap'); this.story.idle = 0; this.story.onPick(id); } },
  setScares() { this.set.scares = save.scares = this.set.scares === 'big' ? 'small' : 'big'; store(); }, setMute() { this.set.muted = save.muted = !this.set.muted; audio.mute(this.set.muted); store(); },
  menu() { this.stop(); audio.amb('menu'); audio.music('menu'); this.gfx.fx.iris = 0; const o = { pic: this.ellaPic, scares: () => this.set.scares, muted: () => this.set.muted, scare: () => this.setScares(), mute: () => this.setMute(), full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }), play: i => { const c = chapters[i], a = save.at?.[c.id]; if (a > 0) this.ui.resume(c.title, { on: () => this.play(i, a), again: () => this.play(i, 0) }); else this.play(i, 0); } }; this.ui.menu(chapters.map(c => ({ ...c, done: save.done?.[c.id] })), o); },
  stop() { this.story?.kill(); this.story = null; this.world?.dispose(); this.world = null; this.ui.menuE?.remove(); this.ui.close(); this.ui.goal(null); this.ui.setMarks([]); this.ui.showHud(false); this.ui.root.querySelectorAll('.page,#plate').forEach(e => e.remove()); this.held = 0; this.timers.clear(); audio.stopAll(); Object.assign(this.gfx.fx, { flash: 0, iris: 1, grey: 0 }); const p = this.player; p.stop(); p.lookT = null; p.liftTo = p.lift = 0; p.zoomTo = p.zoom = 1; p.torchOn = 1; p.shake = 0; p.eye = 1.25; p.keys = { f: 0, b: 0, l: 0, r: 0 }; },
  async play(i, from = 0) {
    this.stop(); const c = chapters[i]; this.cur = i; document.documentElement.style.setProperty('--ac', c.accent); const w = this.world = new World(); const s = this.story = new Story(this, c); this.player.enter(w, 0, 0);
    try { s.r = await c.build(w, s) || {}; const a = c.scenes[0].at || [0, 0, 0]; this.player.place(...a); w.applyLook(); w.update(0, this.player.pos); this.ui.showHud(true); this.ui.pad.hidden = true; this.ui.wordCount(0); await s.run(from); } catch (e) { if (e !== ABORT) { console.error(e); this.fail(e); } }
  },
  leave(next) { if (next != null) this.play(next, 0); else this.menu(); },
  pause() { if (!this.story || this.paused) return; this.paused = true; this.hold(1); const c = chapters[this.cur], done = f => () => { this.paused = false; this.hold(-1); f?.(); }; this.pauseE = this.ui.pauseMenu({ title: c.title, scenes: c.scenes.map(s => s.name), now: this.story.scene, scares: this.set.scares, muted: this.set.muted, go: done(), scare: done(() => { this.setScares(); this.pause(); }), mute: done(() => { this.setMute(); this.pause(); }), home: done(() => this.menu()), scene: n => done(() => this.play(this.cur, n))() }); },
  fail(e) { const d = document.createElement('div'); d.className = 'fatal'; d.textContent = 'Something went wrong. Open the menu and pick the part again.\n' + (e.stack || e); document.body.append(d); setTimeout(() => d.remove(), 15000); (window.__errors ||= []).push(String(e.stack || e)); },
};
// ---- one frame ----
const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), v = new THREE.Vector3(), v2 = new THREE.Vector3(); let markT = 0;
function step(dt) {
  if (app.held) return; for (const o of [...app.timers]) if ((o.t -= dt) <= 0) { app.timers.delete(o); o.f(); }
  if (!app.world) return; app.story.update(dt); if (!app.world) return; app.player.update(dt); app.world.update(dt, app.player.pos); app.bot?.(dt); ring.visible && (ring.material.opacity = 1, ring.scale.setScalar(1 + .12 * Math.sin(app.world.t * 8)), !app.player.path && (ring.visible = false)); markT -= dt; placeMarks(markT <= 0); if (markT <= 0) markT = .22;
}
function placeMarks(check) {
  const { ui, world: w, gfx } = app, c = gfx.cam; if (!ui.mk.size) return; c.updateMatrixWorld(); const used = [];
  const L = [...ui.mk].map(([id, e]) => { const h = w.hot.get(id), t = h.top(); return { id, e, h, t, d: t.distanceTo(c.position) }; }).sort((a, b) => a.d - b.d);
  for (const { id, e, h, t, d } of L) { v.copy(t).project(c); let on = v.z < 1 && Math.abs(v.x) < 1.04 && Math.abs(v.y) < 1.1 && d < (h.range ?? 16); if (on && check) h.blocked = blocked(h, t, d); if (h.blocked) on = false; e.hidden = !on; if (!on) continue; const x = (v.x * .5 + .5) * gfx.w; let y = (-.5 * v.y + .5) * gfx.h; y = Math.max(y, gfx.h * .16); for (const u of used) if (Math.abs(u[0] - x) < 70 && Math.abs(u[1] - y) < 46) y = u[1] - 48; used.push([x, y]); const k = Math.min(1.1, Math.max(.62, 1.25 - d * .055)); e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`; }
}
const hits = (o, d, far) => { ray.set(o, d); ray.far = far; ray.near = .1; return ray.intersectObject(app.world.root, true).filter(h => { let n = h.object; if (!h.object.isMesh) return false; for (; n; n = n.parent) if (!n.visible || n.userData.noHit) return false; return !h.object.material.transparent; }); };
function spotOf(n) { for (; n; n = n.parent) if (n.userData.spot) return n.userData.spot; return null; }
function blocked(h, t, d) { const c = app.gfx.cam.position, test = p => { const dd = p.distanceTo(c); v2.subVectors(p, c).normalize(); const a = hits(c.clone(), v2.clone(), dd - .12)[0]; return !!a && spotOf(a.object) !== h.id; }; return test(t) && test(h.center()); }
const ring = mesh(torus(.24, .035, '#ffd84a', { rx: Math.PI / 2 }), torus(.1, .03, '#ffd84a', { rx: Math.PI / 2 })); ring.material = glow(torus(.1, .1, '#fff')).material; ring.castShadow = false; ring.visible = false; ring.userData.noHit = true;
function tapAt(x, y) {
  const w = app.world, p = app.player; if (!w || p.lock || app.held) return; nd.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(nd, app.gfx.cam); const H = hits(ray.ray.origin.clone(), ray.ray.direction.clone(), 40), a = app.story.active; for (const h of H.slice(0, 1)) { const id = spotOf(h.object); if (id && a?.ids.includes(id)) return app.pickSpot(id); }
  let q = H[0]?.point; if (!q) { const d = ray.ray.direction; const t = d.y < -.02 ? Math.min(12, -ray.ray.origin.y / d.y) : 6; q = ray.ray.origin.clone().addScaledVector(d, t); } app.story.idle = 0; app.story.pickTok = null; const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz) || .01, wall = hits(app.gfx.cam.position.clone(), v2.set(dx / d, 0, dz / d).clone(), 14)[0], k = Math.min(d, 12, wall ? Math.max(0, wall.distance - 1.5) : 12) / d; /* stop a step before a wall, so there is always something to see */ p.lookT = null; p.go(p.pos.x + dx * k, p.pos.z + dz * k).catch(() => { }); const e = p.path?.P.at(-1); if (e) { ring.position.set(e[0], w.y(...e) + .05, e[1]); ring.visible = true; w.scene.add(ring); audio.sfx('ui_tap', { vol: .5 }); }
}
// ---- input ----
const cv = document.createElement('canvas'); cv.id = 'c'; document.body.prepend(cv); let dn = null; const first = () => audio.unlock(); addEventListener('pointerdown', first, true); addEventListener('keydown', first, true);
cv.addEventListener('pointerdown', e => { if (dn) return; dn = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, far: false }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!dn || e.pointerId !== dn.id) return; if (!dn.far && Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 9) dn.far = true; if (dn.far) app.player.drag(e.clientX - dn.lx, e.clientY - dn.ly); dn.lx = e.clientX; dn.ly = e.clientY; });
cv.addEventListener('pointerup', e => { if (dn && e.pointerId === dn.id) { if (!dn.far) tapAt(e.clientX, e.clientY); dn = null; } }); cv.addEventListener('pointercancel', () => dn = null); cv.addEventListener('contextmenu', e => e.preventDefault());
const KM = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => { if (KM[e.code]) { app.player.keys[KM[e.code]] = 1; if (app.world) e.preventDefault(); } else if ((e.code === 'Space' || e.code === 'Enter') && app.ui.card && !e.repeat) { if (app.ui.card.querySelector('#next')) { app.ui.adv?.(); e.preventDefault(); } } else if (e.code === 'Escape') { if (app.paused) app.pauseE?.querySelector('[data-a=go]')?.click(); else app.pause(); } });
addEventListener('keyup', e => { if (KM[e.code]) app.player.keys[KM[e.code]] = 0; }); addEventListener('blur', () => { app.player.keys = { f: 0, b: 0, l: 0, r: 0 }; }); document.addEventListener('visibilitychange', () => audio.pauseAll(document.hidden));
// ---- go ----
async function boot() {
  await Promise.all(['700 40px Andika', '400 40px Andika', '900 40px Londrina', '400 40px Londrina'].map(f => document.fonts.load(f))); const g = app.gfx = new Gfx(cv); if (Q.get('q')) { g.setQuality(+Q.get('q')); g.slow = -1e9; } app.player = new Player(g.cam); app.ui = new UI(app); audio.mute(app.set.muted);
  const bust = f => { const e = ella({ face: f, torch: false }); return e; }; app.faces = {}; for (const f of ['happy', 'wow', 'think', 'scared']) app.faces[f] = g.sticker(bust(f).head, { size: 300, yaw: -.22, pitch: .04, zoom: 1.02 }); app.ellaPic = g.sticker(group(ella({ face: 'happy' }), at(cat(), .52, 0, .12, -.35)), { size: 700, yaw: .22, pitch: .06, zoom: 1.0 });
  document.getElementById('boot')?.remove(); const n = chapters.findIndex(c => c.id === Q.get('ch')); if (n >= 0) app.play(n, +Q.get('scene') || 0); else app.menu();
  let last = performance.now(), t0 = 0; const frame = now => { requestAnimationFrame(frame); const rd = (now - last) / 1000; last = now; if (app.manual) return; let dt = Math.min(rd, .06) * app.speed; while (dt > 0) { step(Math.min(dt, .05)); dt -= .05; } if (app.world) g.render(app.world.scene, app.world.t, rd); }; requestAnimationFrame(frame);
  window.__step = async (s, d = .04, draw = true) => { for (let t = 0; t < s; t += d) { step(d); await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } if (draw && app.world) g.render(app.world.scene, app.world.t); }; window.__ready = true;
}
boot().catch(e => { console.error(e); app.fail(e); });
export { app };
