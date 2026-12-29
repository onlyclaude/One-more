// 시험용 사람: 받은 소식만 보고 퓨즈를 모으고, 신고하고, 투표하고, 나간다
const Bot = (() => {
  const W = typeof World !== 'undefined' ? World : require('./world.js'), A = typeof AI !== 'undefined' ? AI : require('./ai.js');
  return class {
  constructor(send, name) { this.send = o => send(JSON.stringify(o)); this.name = name; this.got = []; this.me = null; this.on = false; this.path = null; this.stuck = 0; this.tp = 0; this.T = 0; }
  recv(s) {
    const m = JSON.parse(s); this.got.push(m); if (this.got.length > 4000) this.got.splice(0, 2000);
    if (m.t === 'hi') this.key = m.key; if (m.t === 'lobby') this.lobby = m; if (m.t === 'none' || m.t === 'full' || m.t === 'busy') this.no = m.t;
    if (m.t === 'begin') Object.assign(this, { on: true, dead: false, out: false, meet: null, end: null, gate: false, q: m.q, me: { x: m.x, z: m.z, y: m.y }, n: m.n, cols: m.cols, ac: m.ac, fuses: m.f.map(f => ({ id: f[0], x: f[1], z: f[3] })), carry: 0, open: new Set(m.o), bodies: [], path: null, e: [], been: new Set(), rest: 0 });
    if (m.t === 's') { this.carry = m.c; this.e = m.e; if (m.b) this.bodies.push(...m.b); } if (m.t === 'fu') this.fuses = this.fuses.filter(f => f.id !== m.i); if (m.t === 'fa') this.fuses.push(...m.f.map(f => ({ id: f[0], x: f[1], z: f[3] })));
    if (m.t === 'op') { this.open.add(m.i); if (m.f) this.fuses.push({ id: m.f[0], x: m.f[1], z: m.f[3] }); } if (m.t === 'tp') { this.me.x = m.x; this.me.z = m.z; this.q = m.q; this.path = null; this.tp++; } if (m.t === 'gate') { this.gate = true; this.path = null; } if (m.t === 'kl') { if (m.v === 0) this.dead = true; this.bodies.push(m.b); } if (m.t === 'dead' || m.t === 'esc') this.dead = true;
    if (m.t === 'meet') { this.meet = { ...m, t: 0, vote: 10 + Math.random() * 20 }; this.bodies = []; } if (m.t === 'res' && this.meet) { this.meet.done = true; if (m.o === 0) this.dead = true; if (!this.dead) this.send({ t: 'go' }); } if (m.t === 'back') { this.meet = null; this.dead = !!m.dead; this.me = { x: m.x, z: m.z, y: m.y }; this.q = m.q; this.path = null; } if (m.t === 'end') { this.on = false; this.end = m; }
  }
  // 사람처럼: 가까이 보이는 퓨즈가 있으면 그리로, 없으면 아직 안 가 본 자리를 뒤짐
  look() {
    const me = this.me, see = f => W.dist(me.x, me.z, f.x, f.z) < 6 && !W.sight(me.x, me.z, f.x, f.z).solid, f = this.fuses.find(see); if (f) return f; const shut = W.BOXES.filter(b => !this.open.has(b.id)).sort((a, b) => W.dist(a.sx, a.sz, me.x, me.z) - W.dist(b.sx, b.sz, me.x, me.z)); if (shut.length && Math.random() < .85) { const b = shut[Math.floor(Math.random() * Math.min(4, shut.length))]; return { x: b.sx, z: b.sz, box: b.id }; } let l = W.SPOTS.filter(s => !this.been.has(s)); if (!l.length) { this.been.clear(); l = W.SPOTS; }
    const s = l.slice().sort((a, b) => W.dist(a[0], a[2], me.x, me.z) - W.dist(b[0], b[2], me.x, me.z))[Math.floor(Math.random() * Math.min(8, l.length))]; this.been.add(s); return { x: s[0], z: s[2], s: 1 };
  }
  step(dt) {
    this.T += dt; if (!this.on || this.dead) return; if (this.meet) { const M = this.meet; if (M.done) return; M.t += dt; if (Math.random() < .004) this.send({ t: 'say', k: ['me', 'saw', 'accuse', 'idk'][Math.floor(Math.random() * 4)], w: M.a.find(i => i) ?? 0, r: 6 }); if (M.t > M.vote && !M.v) { M.v = 1; const l = M.a.filter(i => i); this.send({ t: 'vote', w: Math.random() < .5 ? -1 : l[Math.floor(Math.random() * l.length)] }); } return; }
    const me = this.me, near = (x, z, d) => W.dist(me.x, me.z, x, z) < d; const b = this.bodies[0]; if (b && near(b[4], b[5], 2.6)) this.send({ t: 'act', k: 'rep', i: b[0] });
    if (!this.path) { const f = this.gate ? { x: 28, z: 39.4 } : this.carry >= 2 || (this.carry && !this.fuses.length) ? { x: 33, z: 36.9, p: 1 } : this.look(); this.goal = f; this.path = A.path(me.x, me.z, f.x, f.z, this.gate) || []; this.i = 1; this.stuck = 0; }
    const g = this.goal; this.stuck += dt; if ((this.rest -= dt) > 0) return; if (this.stuck > 25) return void (this.path = null); if (near(g.x, g.z, 1.75)) { if (g.id !== undefined) this.send({ t: 'act', k: 'pick', i: g.id }); else if (g.box !== undefined) { if (!near(g.x, g.z, .7) && this.stuck < 20) g.wait = 1; else { this.send({ t: 'act', k: 'open', i: g.box }); g.wait = 0; } } else if (g.p) this.send({ t: 'act', k: 'put' }); if (g.id !== undefined || (g.p && !this.carry) || (!g.p && !this.gate && !g.wait)) { this.path = null; if (g.s || g.box !== undefined) this.rest = .6 + Math.random() * 1.6; return; } }
    while (this.i < this.path.length - 1 && W.fl(this.path[this.i][0]) !== W.fl(me.x) && W.fl(this.path[this.i - 1][0]) !== W.fl(me.x)) this.i++; const w = this.path[this.i]; if (w) { const dx = W.rx(w[0]) - W.rx(me.x), dz = w[1] - me.z, d = Math.hypot(dx, dz); if (d < .25 && W.fl(w[0]) === W.fl(me.x)) this.i++; else { [me.x, me.z] = W.move(me.x, me.z, dx / d * Math.min(d, 2.7 * dt), dz / d * Math.min(d, 2.7 * dt), .27, this.gate); me.y = Math.atan2(dx, -dz); } }
    if (Math.floor(this.T * 15) !== this.sent) { this.sent = Math.floor(this.T * 15); this.send({ t: 'p', x: me.x, z: me.z, y: me.y, r: 0, l: 1, q: this.q }); }
  }
};
})();
if (typeof module !== 'undefined') module.exports = Bot;
