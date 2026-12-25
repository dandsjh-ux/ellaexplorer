// First-person walking: click a place and Ella walks there; arrow keys / buttons walk and turn; drag to look round.
import { THREE, group, mesh, glow, cyl, ball, tube, box, torus, slab, clamp, lerp, at, dark, INKY } from './kit.js';
import { audio } from './audio.js';
const EYE = 1.25, wrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export class Player {
  constructor(cam) {
    this.cam = cam; this.pos = new THREE.Vector3(0, 0, 0); this.yaw = 0; this.pitch = 0; this.keys = { f: 0, b: 0, l: 0, r: 0 }; this.path = null; this.lock = 0; this.bob = 0; this.sw = 0; this.speed = 2.7; this.shake = 0; this.kick = 0; this.lift = 0; this.liftTo = 0; this.lookT = null; this.steps = 0; this.vx = 0; this.eye = EYE; this.zoom = 1; this.zoomTo = 1; this.sat = 0;
    const coat = '#f5b92e', skin = '#e8a97c'; // Ella's hand and torch
    this.hand = group(mesh(tube([[.30, -.52, .12], [.20, -.36, -.12], [.13, -.25, -.33]], .075, coat, { seg2: 12, seg: 14 }), torus(.066, .02, dark(coat, .2), { x: .128, y: -.245, z: -.335, rx: .5, ry: .3 }), ball(.062, skin, { x: .115, y: -.212, z: -.40, sz: 1.15 }), [0, 1, 2, 3].map(i => ball(.026, skin, { x: .082, y: -.183 - i * .004, z: -.365 - i * .031, sx: 1.5, seg: 9, segy: 7 })), ball(.024, skin, { x: .13, y: -.165, z: -.43, sz: 1.8, seg: 9, segy: 7 }), cyl(.03, .03, .34, INKY, { mid: true, rx: -Math.PI / 2 + .1, x: .11, y: -.187, z: -.43 }), cyl(.058, .034, .1, '#d8433f', { mid: true, rx: -Math.PI / 2 + .1, x: .11, y: -.165, z: -.64 })));
    this.lens = at(glow(cyl(.05, .05, .01, '#fff3b8', { mid: true, rx: -Math.PI / 2 + .1 })), .11, -.160, -.692); this.hand.add(this.lens); this.hand.traverse(o => { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; }); this.hand.position.set(.13, -.05, .04); this.hand.scale.setScalar(.8); cam.add(this.hand);
    this.torch = new THREE.SpotLight('#fff0c4', 0, 15, .5, .25, .55); this.torch.position.set(.2, -.1, 0); this.torch.target.position.set(0, -.12, -6); cam.add(this.torch, this.torch.target); this.fill = new THREE.PointLight('#cfd0ff', .3, 5, 1); cam.add(this.fill); this.torchOn = 1; this.torchK = 1;
  }
  enter(world, x, z, face = 0) { world.scene.add(this.cam); this.world = world; this.place(x, z, face); }
  place(x, z, yaw = this.yaw) { this.pos.set(x, this.world.y(x, z), z); this.yaw = yaw; this.pitch = 0; this.path = null; this.lookT = null; this.apply(0); }
  get busy() { return !!this.path; }
  // walk along a path. opts.near + opts.target: stop when this close to the target and it can be seen
  go(x, z, { near = 0, target = null, speed = 1 } = {}) { return new Promise(res => { this.path?.res(false); const P = this.world.path(this.pos.x, this.pos.z, x, z); this.path = { P, i: 1, near, target, speed, res, t: 0 }; if (P.length < 2) { this.path = null; res(true); } }); }
  stop() { const p = this.path; this.path = null; p?.res(false); }
  faceTo(v, k = 5) { this.lookT = v ? { v: v.clone ? v.clone() : new THREE.Vector3(...v), k } : null; }
  angles(v) { const dx = v.x - this.pos.x, dy = v.y - (this.pos.y + this.eye), dz = v.z - this.pos.z; return [Math.atan2(-dx, -dz), clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.75, .8)]; }
  drag(dx, dy) { if (this.lock) return; this.lookT = null; this.yaw += dx * .0042; this.pitch = clamp(this.pitch + dy * .0032, -.7, .75); }
  update(dt) {
    const K = this.keys, w = this.world; let mv = 0;
    if (!this.lock) { const turn = K.l - K.r; this.vx = lerp(this.vx, turn * 1.9, 1 - Math.exp(-dt * 12)); this.yaw += this.vx * dt; if (turn) this.lookT = null; const f = K.f - K.b; if (f) { this.stop(); this.lookT = null; mv = this.step(-Math.sin(this.yaw) * f, -Math.cos(this.yaw) * f, this.speed * dt * (f < 0 ? .7 : 1)); this.pitch = lerp(this.pitch, 0, 1 - Math.exp(-dt * 2.5)); } } else this.vx = 0;
    const p = this.path; if (p) {
      p.t += dt; const q = p.P[p.i], dx = q[0] - this.pos.x, dz = q[1] - this.pos.z, d = Math.hypot(dx, dz), s = this.speed * p.speed * dt; const last = p.i === p.P.length - 1;
      if (!this.lookT) { const ty = Math.atan2(-dx, -dz), dy = wrap(ty - this.yaw); if (d > .25) this.yaw += dy * (1 - Math.exp(-dt * 4.5)); this.pitch = lerp(this.pitch, 0, 1 - Math.exp(-dt * 3)); }
      const slow = Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw)) > 1.2 && d > .5 ? .35 : 1;
      if (d <= s * slow) { this.pos.x = q[0]; this.pos.z = q[1]; if (last) { this.path = null; p.res(true); } else p.i++; } else { this.pos.x += dx / d * s * slow; this.pos.z += dz / d * s * slow; } mv = s * slow;
      if (this.path && p.target && Math.hypot(p.target.x - this.pos.x, p.target.z - this.pos.z) < p.near && w.clearish(this.pos, p.target)) { this.path = null; p.res(true); }
    }
    if (this.lookT) { const [a, b] = this.angles(this.lookT.v), k = 1 - Math.exp(-dt * this.lookT.k); this.yaw += wrap(a - this.yaw) * k; this.pitch += (b - this.pitch) * k; }
    this.sw = lerp(this.sw, mv > 0 ? 1 : 0, 1 - Math.exp(-dt * 8)); if (mv > 0) { this.bob += mv * 4.4; this.steps += mv; if (this.steps > .72) { this.steps = 0; if (!this.quiet) audio.sfx('step_' + w.surfaceAt(this.pos.x, this.pos.z), { rate: .92 + Math.random() * .16, vol: .8 }); } }
    this.pos.y = lerp(this.pos.y, w.y(this.pos.x, this.pos.z), 1 - Math.exp(-dt * 12)); this.shake = Math.max(0, this.shake - dt * 1.7); this.kick = lerp(this.kick, 0, 1 - Math.exp(-dt * 6)); this.lift = lerp(this.lift, this.liftTo, 1 - Math.exp(-dt * 6)); this.zoom = lerp(this.zoom, this.zoomTo, 1 - Math.exp(-dt * 4)); this.apply(w.t);
  }
  step(x, z, s) { const { pos, world: w } = this; const tx = pos.x + x * s, tz = pos.z + z * s; if (w.free(tx, tz) || !w.free(pos.x, pos.z)) { pos.x = tx; pos.z = tz; return s; } if (w.free(tx, pos.z)) { pos.x = tx; return s * Math.abs(x); } if (w.free(pos.x, tz)) { pos.z = tz; return s * Math.abs(z); } return 0; }
  apply(t) {
    const c = this.cam, sh = this.shake * this.shake, b = this.sw; c.position.set(this.pos.x, this.pos.y + this.eye + Math.abs(Math.sin(this.bob)) * .035 * b, this.pos.z); c.rotation.order = 'YXZ';
    c.rotation.set(this.pitch + Math.sin(t * 47) * .035 * sh, this.yaw + Math.sin(t * 39 + 1) * .035 * sh, Math.sin(this.bob) * .006 * b + Math.sin(t * 43) * .02 * sh); const f = 62 / this.zoom + this.kick; if (Math.abs(c.fov - f) > .01) { c.fov = f; }
    const w = innerWidth, h = innerHeight; if (Math.abs(this.lift) > .002) c.setViewOffset(w, h, 0, h * this.lift, w, h); else c.clearViewOffset(); c.updateProjectionMatrix();
    this.hand.position.set(.13 + Math.sin(this.bob) * .012 * b, -.05 - Math.abs(Math.cos(this.bob)) * .014 * b + Math.sin(t * 1.3) * .004 - this.lift * .9, .04); this.hand.rotation.set(Math.sin(t * 1.1) * .008, Math.sin(this.bob) * .02 * b, 0);
    this.torchK = lerp(this.torchK, this.torchOn, .15); this.torch.intensity = 2.3 * this.torchK * w0(this.world); this.fill.intensity = .32 * w0(this.world); this.lens.visible = this.torchK > .4;
  }
}
const w0 = w => w?.torchPower ?? 1;
