// host.js — 게임 규칙 전부. 인터넷 서버(Cloudflare)와 혼자 하기가 이 파일을 똑같이 씁니다.
// 누가 귀신인지는 여기만 압니다. 화면에는 그 사람 눈에 보일 만한 것만 보냅니다.
const Host = (() => {
  const W = typeof World !== 'undefined' ? World : require('./world.js'), AI_ = typeof AI !== 'undefined' ? AI : require('./ai.js'), Meet_ = typeof Meet !== 'undefined' ? Meet : require('./meet.js'), Habit_ = typeof Habit !== 'undefined' ? Habit : require('./habit.js'), Chase_ = typeof Chase !== 'undefined' ? Chase : require('./chase.js');
  const STEP = .05, NEED = 8, HOLD = 2, COOL = 57, BITE = 2.62, SCENE = 3.7, MAXP = 6, MAXALL = 8, PALETTE = 9, AWAY = 12, GONE = 90, CLUES = ['shadow', 'step', 'flicker'];
  const rand = Math.random, r2 = v => Math.round(v * 100) / 100, shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const num = v => typeof v === 'number' && Number.isFinite(v), clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 10);
  const secret = () => { const b = new Uint8Array(12); crypto.getRandomValues(b); return [...b].map(v => v.toString(16).padStart(2, '0')).join(''); };
  const fuseMsg = f => [f.id, r2(f.x), r2(f.y), r2(f.z), r2(f.a), ...(f.box === undefined ? [] : [f.box])];
  const real = (a, b) => Math.hypot(W.rx(a.x) - W.rx(b.x), a.z - b.z, W.height(a.x, a.z) - W.height(b.x, b.z)), OPEN = new Set(['hall', 'yard', 'stairs', 'lobby']);

  class Room {
    constructor({ solo = false, code = '', habit = null, onEnd = null, last = [], mode = 'hide', pick = 'r' } = {}) { this.mode = mode; this.pick = pick; this.need = NEED; this.chase = null; this.last = last; this.habit = habit; this.onEnd = onEnd; this.solo = solo; this.code = code; this.players = new Map(); this.next = 1; this.phase = 'lobby'; this.ai = null; this.t = 0; this.n = 0; }
    get list() { return [...this.players.values()]; }
    say(p, o) { if (p.send) p.send(JSON.stringify(o)); }
    all(o) { const s = JSON.stringify(o); for (const p of this.players.values()) if (p.send) p.send(s); }

    // ---- 들어오고 나가기 ----
    join(send, m = {}) {
      let p = typeof m.key === 'string' && this.list.find(q => q.key === m.key);
      if (p) { p.send = send; p.away = 0; if (p.me) p.me.human = true; }
      else { if (this.phase !== 'lobby') { send('{"t":"busy"}'); return 0; } if (this.players.size >= MAXP) { send('{"t":"full"}'); return 0; } p = { id: this.next++, key: secret(), name: clean(m.n) || '이름 없음', send, away: 0, q: 0, me: null, teach: m.teach !== 0 }; this.players.set(p.id, p); }
      this.say(p, { t: 'hi', key: p.key, code: this.code }); this.lobby(); if (this.phase !== 'lobby' && p.me) this.resync(p); return p.id;
    }
    leave(id) { const p = this.players.get(id); if (!p) return; this.players.delete(id); if (p.me) { p.me.human = false; p.me.player = null; } this.lobby(); this.lonely(); }
    lost(id) { const p = this.players.get(id); if (!p) return; p.send = null; p.away = this.t || .001; if (p.me) { p.me.vx = p.me.vz = 0; } this.lobby(); }
    host() { return this.list.find(p => p.send) || this.list[0]; }
    students() { return Math.max(0, Math.min(MAXALL - 1 - this.players.size, this.ai ?? 5 - this.players.size)); }
    lobby() { if (this.solo) return; const h = this.host(); for (const p of this.list) this.say(p, { t: 'lobby', code: this.code, l: this.list.map(q => [q.name, q === h ? 1 : 0, q.send ? 0 : 1, q === p ? 1 : 0]), ai: this.students(), max: MAXALL - 1 - this.players.size, m: this.mode, k: typeof this.pick === 'number' ? this.list.findIndex(q => q.id === this.pick) : this.pick, live: this.phase === 'lobby' ? 0 : 1 }); }
    // 진짜 사람이 아무도 안 남으면 판을 접음
    lonely() { if (this.phase !== 'lobby' && !this.players.size) this.phase = 'lobby'; }

    // ---- 판 시작 ----
    begin() {
      const hs = this.list.filter(p => p.send), k = this.students(), chase = this.mode === 'chase', human = chase && this.pick !== 'a', n = hs.length + k + (human ? 0 : 1); if (hs.length + k < 2) return false; const boss = human ? hs.find(p => p.id === this.pick) || hs[Math.floor(rand() * hs.length)] : null; if (boss) hs.sort((a, b) => (a === boss ? 1 : 0) - (b === boss ? 1 : 0)); this.chase = null; this.need = NEED; for (const p of this.list) if (!p.send) this.players.delete(p.id);
      const H = Habit_.model(this.habit), spot = shuffle([...Array(n).keys()]).map(i => ({ x: 25 + (i % 4) * 1.9, z: 32 + Math.floor(i / 4) * 1.7 })); this.people = [...Array(n).keys()].map(i => { const a = AI_.create(i, null, spot[i].x, spot[i].z, H); a.yaw = rand() - .5; a.human = false; a.player = null; a.put = 0; return a; });
      hs.forEach((p, i) => { p.me = this.people[p === boss ? n - 1 : i]; p.me.human = true; p.me.player = p; p.watch = p.teach && !chase ? new Habit_.Watch() : null; p.body = p.me.yaw; }); this.stat = { h: hs.length, a: k, kill: 0, meet: 0, hit: 0, miss: 0 }; const g = this.people[n - 1]; g.ghost = true; g.cd = COOL + 8; this.ghost = g; if (chase) { this.chase0 = n - 1; this.need = Chase_.R.fuse[Math.min(n - 1, 6) - 1]; const far = [[128, 9.5], [128, 28.5], [229, 9.5], [229, 28.5], [28, 9.5]][Math.floor(rand() * 5)]; g.x = far[0]; g.z = far[1]; g.yaw = 0; const q = g.player; if (q) q.body = 0; }
      this.clue = CLUES[Math.floor(rand() * 3)]; const spots = AI_.pickFuses(this.need + (chase ? Chase_.R.spare + Math.max(0, 3 - this.chase0) * 3 : 0), this.last); this.last = spots.map(f => f.room); this.fuses = spots.map((f, i) => ({ id: i, x: f.x, y: f.y, z: f.z, a: f.a, got: false, box: f.box, hid: f.box !== undefined })); this.deep = this.fuses.find(f => W.fl(f.x) === 3); this.last1 = false; this.police = false; { let k; do k = Math.floor(rand() * W.HATCH.length); while (k === this.hatK); this.hatK = k; this.hatch = { k, x: W.HATCH[k][0], z: W.HATCH[k][1], open: false, t: 0 }; } this.opened = new Set(); this.fid = this.fuses.length; this.bodies = []; this.bid = 0; this.scenes = []; this.known = new Set(); this.steps = []; this.placed = 0; this.gate = false; this.gateT = 0; this.app = null; this.appNext = 35 + rand() * 20; this.t = 0; this.n = 0; this.M = null; this.phase = 'play'; this.log = [];
      this.plan ||= new AI_.Planner(); this.rules(); if (chase) { this.clue = ''; this.chase = new Chase_.Game(this, g); }
      for (const p of hs) { // 사람마다 번호와 색이 다름. 0번은 언제나 자기 자신
        p.order = [p.me, ...shuffle(this.people.filter(a => a !== p.me))]; p.idx = new Map(p.order.map((a, i) => [a, i])); const c = shuffle([...Array(PALETTE).keys()]); p.cols = c.slice(0, n); p.ac = c[n]; p.seen = new Set(); p.lin = new Map(); p.sayT = -9; p.hat = false; p.gens = null; p.q++; this.say(p, this.intro(p)); } if (this.chase) this.chase.tell();
      this.lobby(); return true;
    }
    rules() { const self = this; this.G = { get hatch() { return self.hatch; }, get last() { return self.last1; }, get deepLeft() { return !!self.deep && !self.deep.got; }, get people() { return self.people; }, get fuses() { return self.fuses; }, get bodies() { return self.bodies; }, get opened() { return self.opened; }, cooldown: COOL, get need() { return self.need; }, get placed() { return self.placed; }, get fallen() { return self.known.size > 0; }, maxCarry: HOLD, plan: this.plan, get gateOpen() { return self.gate; }, get app() { return self.app; }, on: (e, a, b) => self.on(e, a, b) }; }
    intro(p) { return { t: 'begin', n: this.people.length, cols: p.cols, ac: p.ac, need: this.need, hold: HOLD, ...(this.chase ? { c: p.idx.get(this.ghost), w: this.chase.walk } : {}), q: p.q, x: r2(p.me.x), z: r2(p.me.z), y: r2(p.me.yaw), f: this.fuses.filter(f => !f.got && !f.hid).map(fuseMsg), o: [...this.opened], placed: this.placed, known: [...this.known].map(a => p.idx.get(a)), tm: r2(this.t) }; }
    // 끊겼다 돌아온 사람에게 지금 상태를 다시 알려 줌
    resync(p) { p.q++; p.seen = new Set(); p.hat = false; p.gens = null; if (this.chase) for (const t of this.chase.traps) t.seen.delete(p); this.say(p, { ...this.intro(p), re: 1 }); if (this.last1 && !this.deep.got && p.me !== this.ghost) this.say(p, { t: 'last', v: 1 }); if (this.chase) this.chase.tell(p); if (this.gate) this.say(p, { t: 'gate' }); if (p.me.dead) this.say(p, { t: 'dead' }); else if (p.me.gone) this.say(p, { t: 'esc' }); if (this.phase === 'meet') { this.say(p, this.meetFor(p)); for (const m of this.M.log) this.say(p, this.line(p, m)); for (const v of this.M.votes.keys()) this.say(p, { t: 'voted', i: p.idx.get(v) }); } }

    // ---- 받은 말 처리 ----
    receive(id, raw) {
      const p = this.players.get(id); if (!p) return; let m = raw; if (typeof raw === 'string') { if (raw.length > 400) return; try { m = JSON.parse(raw); } catch { return; } } if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') return this.say(p, { t: 'pong', a: m.a, ...(this.health ? this.health() : {}) });
      if (this.phase === 'lobby') { if (p !== this.host()) return; if (m.t === 'start') this.begin(); else if (m.t === 'mode' && (m.m === 'chase' || m.m === 'hide')) { this.mode = m.m; this.lobby(); } else if (m.t === 'pick') { const q = Number.isInteger(m.i) ? this.list[m.i] : null; this.pick = q ? q.id : m.i === 'a' ? 'a' : 'r'; this.lobby(); } else if (m.t === 'ai' && num(m.n)) { this.ai = Math.max(0, Math.min(5, Math.round(m.n))); this.lobby(); } return; }
      const a = p.me; if (!a) return; if (this.chase && a.st) { if (m.t === 'p' && num(m.y)) p.view = m.y; if (m.t === 'p') return; }
      if (this.phase === 'play') { if (!a.human && a.player === p && p.send) { a.human = true; p.body = a.yaw; } if (m.t === 'p') this.moved(p, a, m); else if (m.t === 'act' && !a.gone) this.act(p, a, m); }
      else if (this.phase === 'meet') {
        const who = Number.isInteger(m.w) ? p.order[m.w] : null, room = Number.isInteger(m.r) && W.ROOMS[m.r] && W.ROOMS[m.r].kind !== 'void' ? m.r : null;
        if (m.t === 'say' && !a.gone && typeof m.k === 'string' && Object.hasOwn(Meet_.KINDS, m.k) && this.t - p.sayT > .8) { const need = Meet_.KINDS[m.k].need; if ((need.includes('who') && (!who || !this.M.people.includes(who) || who === a)) || (need.includes('room') && room === null)) return; p.sayT = this.t; p.watch?.said(this.M.t); this.M.say(a, m.k, { ...(need.includes('who') ? { who } : {}), ...(need.includes('room') ? { room } : {}) }); }
        else if (m.t === 'vote' && !a.gone && (m.w === -1 || (who && who !== a && this.M.people.includes(who)))) { if (!this.M.votes.has(a)) p.watch?.voted(this.M.t); this.M.vote(a, m.w === -1 ? null : who); }
        else if (m.t === 'go' && this.M.done && !a.gone) { p.go = true; if (this.list.every(q => !q.send || !q.me || q.me.gone || q.go)) this.after = 0; }
      }
    }
    // 움직임은 화면에서 먼저 계산하고, 서버는 너무 빠르거나 벽 속이면 되돌림
    moved(p, a, m) {
      if (m.q !== p.q || a.gone || !a.human || !num(m.x) || !num(m.z) || !num(m.y)) return; const now = this.t, gap = Math.min(1, now - (p.pt ?? now)), dt = Math.min(1, gap + .08), fix = () => { p.q++; this.say(p, { t: 'tp', x: r2(a.x), z: r2(a.z), q: p.q }); };
      const d = Math.hypot(W.rx(m.x) - W.rx(a.x), m.z - a.z); p.slack = Math.min(1.2, (p.slack ?? .6) + dt * (this.chase ? 5.9 : 4.75)) - d; if (this.chase && a.ghost && m.z > 37.4) return fix(); if (p.slack < -.6) { p.slack = .3; return fix(); }
      if (W.fl(m.x) !== W.fl(a.x) && !W.stairAt(m.x, m.z)) return fix(); const c = W.collide(m.x, m.z, .2, this.gate); if (Math.hypot(c[0] - m.x, c[1] - m.z) > .2 || (m.z < 37.8 && !W.roomAt(m.x, m.z))) return fix();
      p.pt = now; const run = m.r === 1; a.stride += d * (run ? .775 : .975); const ft = Math.floor(a.stride + .25); if (ft !== a.foot) { a.foot = ft; if (d > .01) this.on('step', a); } p.watch?.move(gap, d, m.y, run, m.l === 1); this.pose(a, p, W.rx(m.x) - W.rx(a.x), m.z - a.z, d, Math.max(.05, gap), m.y); a.x = m.x; a.z = m.z; a.run = run; a.torch = m.l === 1; a.clock = now;
      const id = W.idAt(a.x, a.z), tr = a.trail[a.trail.length - 1]; if (!tr || tr.id !== id) { a.trail.push({ id, t0: now, t1: now }); if (a.trail.length > 14) a.trail.shift(); } else tr.t1 = now;
      if (this.gate && a.z > 38.3) this.escape(a);
    }
    // 사람의 몸은 걷는 방향으로, 고개는 보는 방향으로 돌림. AI와 움직이는 모습이 같아야 티가 안 남
    pose(a, p, dx, dz, d, dt, view) {
      const wrap = v => Math.atan2(Math.sin(v), Math.cos(v)); let want = p.body; if (d / dt > .5) { want = Math.atan2(dx, -dz); if (Math.abs(wrap(want - view)) > 1.9) want += Math.PI; } const off = wrap(view - want); if (Math.abs(off) > 1.2) want = view - Math.sign(off) * 1.2; const w = wrap(want - p.body); p.body += Math.max(-7 * dt, Math.min(7 * dt, w)); a.yaw = p.body; a.head = Math.max(-1.25, Math.min(1.25, wrap(view - p.body))); p.view = view;
    }
    act(p, a, m) {
      if (m.k === 'lid' || m.k === 'hop') { if (a.st || a.blind > 0 || a.gone || this.scenes.some(s => s.by === a || s.who === a)) return; const h = this.hatch, low = W.fl(a.x) === 3; if (W.fl(a.x) < 2 || Math.hypot(W.rx(a.x) - W.rx(h.x), a.z - h.z) > 2) return; a.work = null; a.put = 0; if (m.k === 'lid') { if (!low) this.lid(); } else if ((h.open || low) && this.t - h.t > .6 && this.t - (a.hopT ?? -9) > .8) this.hop(a); return; }
      if (this.chase && this.chase.act(p, a, m)) return;
      if (m.k === 'pick') { const f = this.fuses.find(f => f.id === m.i); if (f && !f.got && !f.hid && a.carry < HOLD && !this.gate && real(a, f) < 2.6) { f.got = true; a.carry++; this.all({ t: 'fu', i: f.id }); } }
      else if (m.k === 'open') { const b = Number.isInteger(m.i) && W.BOXES[m.i]; if (b && real(a, { x: b.sx, z: b.sz }) < 2.2 && !(q => q.solid + q.win)(W.sight(a.x, a.z, b.sx, b.sz))) this.open(b.id); }
      else if (m.k === 'put') { if (a.carry && !a.put && Math.hypot(a.x - W.PANEL.x, a.z - W.PANEL.z) < 2.5) a.put = .001; }
      else if (m.k === 'rep') { const b = this.bodies.find(b => b.id === m.i); if (b && !this.gate && (real(a, { x: b.fx, z: b.fz }) < 3 || real(a, b) < 3)) this.report(a, b); }
    }

    // ---- 지하 2층 ---- 뚜껑문의 자리는 눈으로 본 사람에게만 알려 줌
    lid() { const h = this.hatch; if (h.open) return; h.open = true; h.t = this.t; for (const p of this.list) if (p.hat) this.say(p, { t: 'lid' }); }
    hop(a) { this.lid(); a.hopT = this.t; const up = W.fl(a.x) === 3, h = this.hatch, n = this.people.filter(o => o !== a && !o.gone && W.fl(o.x) === (up ? 2 : 3) && Math.hypot(W.rx(o.x) - W.rx(h.x), o.z - h.z) < .5).length; let x = h.x + (up ? 0 : W.OFF), z = h.z; { const s = z + (W.HATCH[h.k][2] ? -.45 : .45), c = W.collide(x, s, .28); if (Math.hypot(c[0] - x, c[1] - s) < .02) z = s; } if (n) { const c = W.collide(x + (rand() - .5) * .7, z + (rand() - .5) * .7, .3); if (!W.sight(x, z, c[0], c[1]).solid) [x, z] = c; } Object.assign(a, { x, z, vx: 0, vz: 0, path: null, req: null }); const p = a.player; if (p && p.send) { p.q++; p.slack = .6; this.say(p, { t: 'tp', x: r2(x), z: r2(z), q: p.q, h: up ? 1 : -1, y: W.HATCH[h.k][2] ? 0 : 3.14 }); } }
    // 하나만 더 있으면 되는데 지하 2층의 퓨즈가 남아 있으면, 그것이 마지막 퓨즈가 됨. 귀신에게는 알리지 않음
    final() {
      const d = this.deep; if (!d || this.gate) return; if (this.last1) { if (d.got && !this.told2) { this.told2 = true; for (const p of this.list) if (p.me && p.me !== this.ghost) this.say(p, { t: 'last', v: 0 }); } return; } if (d.got) return; let held = this.placed; for (const a of this.people) if (!a.gone) held += a.carry; if (held !== this.need - 1) return;
      if (this.chase) { for (const f of this.fuses) if (!f.got && f !== d) { f.got = true; if (!f.hid) this.all({ t: 'fu', i: f.id }); } } else if (this.fuses.some(f => !f.got && f !== d)) return; this.last1 = true; this.told2 = false; for (const p of this.list) if (p.me && p.me !== this.ghost) this.say(p, { t: 'last', v: 1 });
    }

    // 여는 순간에야 안에 무엇이 있는지 모두에게 알려 줌
    open(id) { if (this.opened.has(id)) return; this.opened.add(id); const f = this.fuses.find(f => f.box === id && f.hid && !f.got); if (f) f.hid = false; this.all({ t: 'op', i: id, ...(f ? { f: fuseMsg(f) } : {}) }); }
    // 손전등을 끄고 가까이 있는 사람에게만, 퓨즈가 든 곳의 틈으로 새는 빛을 보여 줌
    glow(a) { const l = []; if (!a.gone && !a.torch) for (const f of this.fuses) if (f.hid && !f.got) { const b = W.BOXES[f.box], q = { x: b.cx, z: b.cz }; if (real(a, q) < (W.fl(a.x) === 3 ? 14 : 6) && W.fl(a.x) === W.fl(b.cx) && !(s => s.solid + s.win)(W.sight(a.x, a.z, b.sx, b.sz))) l.push(b.id); } return l; }

    shut(id) { if (this.opened.delete(id)) this.all({ t: 'cl', i: id }); }

    // ---- 사건 ----
    on(e, a, b) {
      if (e === 'lid') return this.lid(); if (e === 'hop') return this.hop(a);
      if (this.chase && (e === 'report' || e === 'kill' || (e === 'open' && a.ghost))) return;
      if (e === 'step') this.steps.push({ a, x: a.x, z: a.z, run: a.run || !!(this.chase && a.ghost), t: this.t + (a.ghost && this.clue === 'step' ? .26 : 0) });
      else if (e === 'pick') this.all({ t: 'fu', i: a.goal.id }); else if (e === 'put') this.put1(); else if (e === 'open') this.open(b.id); else if (e === 'kill') this.kill(a, b); else if (e === 'report') this.report(a, b);
    }
    put1() { this.placed++; this.all({ t: 'pl', n: this.placed }); this.unlockGate(); }
    unlockGate() { if (this.placed >= this.need && !this.gate) { this.gate = true; this.gateT = this.t; this.app = null; this.all({ t: 'gate' }); } }
    sees(p, x, z) { const a = p.me; if (a.gone) return true; const F = W.fl(x), F2 = W.fl(a.x), f = F === F2; if (!f && (F === 3 || F2 === 3)) return false; if (f) return Math.hypot(x - a.x, z - a.z) < 7 || !W.sight(a.x, a.z, x, z).solid; const r = W.roomAt(a.x, a.z), q = W.roomAt(x, z); return !!(r && q && OPEN.has(r.kind) && OPEN.has(q.kind)); }
    spill(n, x, z, yaw) { const l = Array.from({ length: n }, (_, k) => ({ id: this.fid++, x: x + Math.cos(yaw) * (.6 + k * .18), y: .01, z: z - Math.sin(yaw) * (.6 + k * .18), a: k + yaw, got: false })); if (!l.length) return; this.fuses.push(...l); this.all({ t: 'fa', f: l.map(f => [f.id, r2(f.x), f.y, r2(f.z), r2(f.a)]) }); }
    kill(by, who) {
      this.stat.kill++;       const { x, z } = who; let yaw = 0, bs = -9; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, hx = x - Math.sin(a) * 1.25, hz = z - Math.cos(a) * 1.25, c = W.collide(hx, hz, .3, this.gate), s = 1 - Math.hypot(c[0] - hx, c[1] - hz) - W.sight(x, z, hx, hz).solid * 3 + rand() * .05; if (s > bs) { bs = s; yaw = a; } }
      const s = { by, who, x, z, t: 0, bit: false, look: 0, n: who.carry, body: { id: this.bid++, who, x: x - Math.sin(yaw) * .3, z: z - Math.cos(yaw) * .3, fx: x, fz: z, yaw, torch: who.torch } }; this.scenes.push(s); by.torch = false; by.hold = SCENE; who.carry = 0; who.put = 0; who.dead = who.gone = true; this.watch(s);
      for (const p of this.list) if (p.send && p.me) { const mine = p.me === who; if (mine || this.sees(p, x, z)) { p.seen.add(s.body.id); this.say(p, { t: 'kl', k: p.idx.get(by), v: p.idx.get(who), x: r2(x), z: r2(z), kx: r2(by.x), kz: r2(by.z), b: this.corpse(p, s.body) }); } }
    }
    corpse(p, b) { return [b.id, p.idx.get(b.who), r2(b.x), r2(b.z), r2(b.fx), r2(b.fz), r2(b.yaw), b.torch ? 1 : 0]; }
    watch(s) { for (const o of this.people) if (!o.human && o !== s.by && !o.gone && o.witness === null && AI_.inView(o, s.x, s.z, 14, .1) && !W.hidden(o.x, o.z, s.x, s.z)) { o.witness = s.by.id; o.recall = { x: s.x, z: s.z }; o.scared = 1; o.hold = .7; } }
    bite(s) { s.bit = true; this.bodies.push(s.body); this.spill(s.n, s.x, s.z, s.body.yaw); }
    runScenes(dt) { for (const s of this.scenes) { s.t += dt; if (!s.bit && s.t >= BITE) this.bite(s); if ((s.look -= dt) <= 0) { s.look = .25; this.watch(s); } } const done = this.scenes.filter(s => s.t >= SCENE); if (done.length) { this.scenes = this.scenes.filter(s => s.t < SCENE); for (const s of done) s.by.torch = true; this.judge(); } }
    alive() { return this.people.filter(a => !a.ghost && !a.dead); }
    judge() {
      if (this.phase !== 'play' || this.scenes.length) return; if (this.chase) { if (this.chase.over()) this.end('chase'); return; } const l = this.alive(); if (!this.gate) { if (l.length <= 1) this.end('ghost'); return; }
      // 산 사람이 모두 나갔거나, 나간 사람이 있고 안에 남은 진짜 사람이 없으면 끝
      const ps = this.list.filter(p => p.me && p.send).map(p => p.me); if (l.every(a => a.gone) || (ps.some(a => a.gone && !a.dead) && !ps.some(a => !a.gone))) this.end('escape');
    }
    escape(a) { if (a.gone) return; a.gone = true; const p = a.player; if (p) { p.q++; if (!this.solo) this.say(p, { t: 'esc' }); } this.judge(); }

    // ---- 회의 ----
    report(by, body) {
      if (this.phase !== 'play' || this.gate) return; for (const s of this.scenes) { if (!s.bit) this.bite(s); s.by.torch = true; } this.scenes = []; this.judge(); if (this.phase !== 'play') return;
      this.fresh = this.bodies.map(b => b.who); for (const w of this.fresh) this.known.add(w); this.bodies = []; this.app = null; this.repBy = by; this.repBody = body; this.phase = 'meet'; this.stat.meet++; this.after = null; for (const p of this.list) p.watch?.meeting(); for (const a of this.people) a.put = 0;
      for (const p of this.list) p.go = false; const people = this.people.filter(a => !a.gone);
      this.M = Meet_.create({ people, by, victim: body.who, room: W.idAt(body.fx, body.fz), on: (e, d) => { if (e === 'say') { for (const p of this.list) if (p.me && p.send) this.say(p, this.line(p, d)); } else if (e === 'vote') { for (const p of this.list) if (p.me && p.send) this.say(p, { t: 'voted', i: p.idx.get(d) }); } else if (e === 'end') this.verdict(d); } });
      for (const p of this.list) if (p.me && p.send) this.say(p, this.meetFor(p));
    }
    line(p, m) { return { t: 'say', f: p.idx.get(m.from), k: m.kind, ...(m.who ? { w: p.idx.get(m.who) } : {}), ...(m.room !== undefined ? { r: m.room } : {}) }; }
    meetFor(p) { return { t: 'meet', by: p.idx.get(this.repBy), v: p.idx.get(this.repBody.who), r: this.M.room, a: this.M.people.map(a => p.idx.get(a)), fresh: this.fresh.map(a => p.idx.get(a)), left: r2(this.M.left) }; }
    verdict(r) {
      const o = r.out; this.after = 7; this.outNow = o; if (o) { this.stat[o.ghost ? 'hit' : 'miss']++; this.known.add(o); if (!o.ghost) for (const a of this.people) if (a.mind) for (const m of this.M.log) if (m.kind === 'accuse' && m.who === o && m.from !== a) a.mind.set(m.from, (a.mind.get(m.from) || 0) + .7); const n = o.carry; o.carry = 0; o.dead = o.gone = true; this.spill(n, 26.2, 31.4, 0); }
      for (const p of this.list) if (p.me && p.send) this.say(p, { t: 'res', o: o ? p.idx.get(o) : -1, g: o && o.ghost ? 1 : 0, c: [...r.counts].map(([a, n]) => [p.idx.get(a), n]), tie: r.tie ? 1 : 0 });
    }
    disperse() {
      const o = this.outNow; this.outNow = null; this.M = null; this.phase = 'play'; if (o && o.ghost) return this.end('vote'); const l = shuffle(this.people.filter(a => !a.gone));
      l.forEach((a, i) => { const q = i / l.length * 6.283, R = l.length > 6 ? 2.3 : 2, x = 28 + Math.sin(q) * R, z = 33.7 + Math.cos(q) * R; AI_.regroup(a, x, z, 28, 33.7, COOL * 1.1); });
      for (const p of this.list) if (p.me && p.send) { p.q++; p.lin.clear(); p.slack = .6; p.body = p.me.yaw; this.say(p, { t: 'back', x: r2(p.me.x), z: r2(p.me.z), y: r2(p.me.yaw), q: p.q, dead: p.me.dead ? 1 : 0, known: [...this.known].map(a => p.idx.get(a)) }); } this.appNext = Math.max(this.appNext, 12); this.judge();
    }

    // ---- 없는 색 아바타: 산 사람 한 명을 골라 그 근처에 잠깐 세움. 근처에 있던 모두가 같은 것을 봄 ----
    haunt(dt) {
      const A = this.app, ps = this.list.filter(p => p.me && !p.me.gone && p.send).map(p => p.me);
      if (!A) { if ((this.appNext -= dt) > 0 || this.gate || !ps.length) return; this.appNext = .4; const m = ps[Math.floor(rand() * ps.length)], here = W.roomAt(m.x, m.z); let best = null, bs = -1;
        for (let i = 0; i < 30; i++) { const an = (m.player.view ?? m.yaw) + (rand() < .5 ? -1 : 1) * .52 * (.35 + rand() * .65), d = 7.5 + rand() * 10, x = m.x + Math.sin(an) * d, z = m.z - Math.cos(an) * d, r = W.roomAt(x, z); if (!r || r.kind === 'void' || r.kind === 'stairs') continue; const c = W.collide(x, z, .36); if (Math.hypot(c[0] - x, c[1] - z) > .02 || W.hidden(m.x, m.z, x, z)) continue; const s = rand() + (r.kind === 'yard' ? .5 : 0) + (r.kind === 'hall' ? .4 : 0) + (r !== here ? .3 : 0); if (s > bs) { bs = s; best = { x, z }; } }
        if (best) this.app = { ...best, a: Math.atan2(m.x - best.x, -(best.z - m.z)), t: 0, life: 2.2 + rand(), lit: 0, slide: rand() < .45 ? (rand() < .5 ? -.5 : .5) : 0 }; return; }
      A.t += dt; if (A.slide) { [A.x, A.z] = W.collide(A.x + Math.cos(A.a) * A.slide * dt, A.z - Math.sin(A.a) * A.slide * dt, .36); }
      let near = false; for (const m of ps) { const dx = A.x - m.x, dz = A.z - m.z, d = Math.hypot(dx, dz); if (d < 5) near = true; if (m.torch && d < 13 && (dx * Math.sin(m.player.view ?? m.yaw) - dz * Math.cos(m.player.view ?? m.yaw)) / d > .982) A.lit += dt; }
      if (A.t > A.life || A.lit > .35 || near) { this.app = null; this.appNext = 60 + rand() * 60 + (rand() < .2 ? 70 : 0); }
    }

    // ---- 1초에 20번 ----
    step() {
      const dt = STEP; this.t += dt; this.n++; for (const p of this.list) if (!p.send && p.away) { if (this.phase === 'lobby' ? (p.idle = (p.idle || 0) + dt) > 30 : this.t - p.away > GONE) { this.leave(p.id); } else if (p.me && p.me.human && this.t - p.away > AWAY) { p.me.human = false; const st = p.me.st, tk = p.me.held; AI_.regroup(p.me, p.me.x, p.me.z, p.me.x, p.me.z - 1, 0); if (st !== undefined) p.me.st = st; p.me.held = tk; } }
      if (this.phase === 'meet') { if (!this.M.done) this.M.step(dt); else if ((this.after -= dt) <= 0) this.disperse(); return; }
      if (this.phase !== 'play') return;
      this.plan.tick(); this.runScenes(dt); if (this.phase !== 'play') return; if (this.chase) { this.chase.step(dt); if (this.phase !== 'play') return; } else this.haunt(dt);
      for (const a of this.people) { if (!a.human) { if (this.chase) continue; const was = a.gone; AI_.step(a, dt, this.G); if (this.phase !== 'play') return; if (a.gone && !was) this.judge(); if (this.phase !== 'play') return; }
        else if (a.put) { if (a.gone || Math.hypot(a.x - W.PANEL.x, a.z - W.PANEL.z) > 2.6) a.put = 0; else if ((a.put += dt) > .6) { if (a.carry && this.placed < this.need) { a.carry--; this.put1(); } a.put = a.carry && this.placed < this.need ? .001 : 0; } } }
      if (this.gate && this.t - this.gateT > 90 && !(this.chase && (this.chase.cops || this.chase.last))) { if (this.chase) { for (const a of this.chase.crew) if (!a.gone) a.dead = a.gone = true; return this.end('chase'); } return this.end('escape'); }
      if (this.n % 5 === 0) this.final(); if (this.n % 2 === 0) this.snap();
    }
    snap() {
      const T = Math.round(this.t * 1000), S = this.steps; this.steps = []; const A = this.app;
      for (const p of this.list) { if (!p.send || !p.me) continue; const m = p.me, e = [], b = [], H = this.hatch; if (!p.hat) { const F = W.fl(m.x); if (m.gone || F === 3 || (F === 2 && Math.hypot(m.x - H.x, m.z - H.z) < 15 && !W.sight(m.x, m.z, H.x, H.z).solid)) { p.hat = true; this.say(p, { t: 'ht', k: H.k, o: H.open ? 1 : 0 }); } }
        if (this.chase) this.chase.look(p);
        for (const a of this.people) { if (a === m || a.gone || (a.st && a.st !== 'down')) continue; if (this.sees(p, a.x, a.z)) p.lin.set(a, this.t); else if (this.t - (p.lin.get(a) ?? -9) > .8) continue;
          const d = m.gone ? 0 : real(m, a), lit = a.torch && !(a.ghost && this.clue === 'flicker' && this.t % 6.3 < .2), bare = a.ghost && this.clue === 'shadow' && d < 16;
          e.push([p.idx.get(a), r2(a.x), r2(a.z), r2(a.yaw), r2(a.head), r2(a.stride % 200), (lit ? 1 : 0) | (a.run ? 2 : 0) | (bare ? 4 : 0) | ((a.state === 'strike' && d < 14) || a.swing > 0 ? 8 : 0) | (a.blind > 0 ? 16 : 0)]); }
        for (const q of this.bodies) if (!p.seen.has(q.id) && this.sees(p, q.fx, q.fz)) { p.seen.add(q.id); b.push(this.corpse(p, q)); }
        const lit = m.ghost ? [] : this.glow(m), v = S.filter(s => s.a !== m && (m.gone || real(m, s) < (s.run ? 28 : 16))).map(s => [Math.round(s.t * 1000), r2(s.x), r2(s.z), s.run ? 1 : 0]);
        this.say(p, { t: 's', k: T, e, c: m.carry, u: m.put ? 1 : 0, ...(lit.length ? { h: lit } : {}), ...(this.chase ? { x: this.chase.view(p) } : {}), ...(v.length ? { v } : {}), ...(b.length ? { b } : {}), ...(A && this.sees(p, A.x, A.z) ? { a: [r2(A.x), r2(A.z), r2(A.a)] } : {}) }); }
    }

    // ---- 저장과 되살리기 ---- 서버가 갑자기 다시 켜져도 하던 판을 이어 감
    save() {
      if (this.phase === 'lobby' || !this.people || this.chase) return null; const at = a => this.people.indexOf(a);
      return { v: 3, hat: [this.hatch.k, this.hatch.open ? 1 : 0], last1: this.last1, deep: this.deep ? this.deep.id : -1, opened: [...this.opened], t: r2(this.t), n: this.n, last: this.last, next: this.next, ai: this.ai, clue: this.clue, placed: this.placed, gate: this.gate, gateT: this.gateT, fid: this.fid, bid: this.bid, meet: this.phase === 'meet', stat: this.stat, fuses: this.fuses.filter(f => !f.got).map(f => [f.id, r2(f.x), f.y, r2(f.z), r2(f.a), f.hid ? f.box : -1]), known: [...this.known].map(at),
        bodies: [...this.bodies, ...this.scenes.filter(s => !s.bit).map(s => s.body)].map(b => ({ ...b, who: at(b.who) })), people: this.people.map(a => [r2(a.x), r2(a.z), r2(a.yaw), a.carry, a.ghost ? 1 : 0, a.dead ? 1 : 0, a.gone ? 1 : 0, r2(a.cd), a.torch ? 1 : 0]),
        players: this.list.filter(p => p.me).map(p => ({ id: p.id, key: p.key, name: p.name, teach: p.teach, q: p.q, me: at(p.me), order: p.order.map(at), cols: p.cols, ac: p.ac })) };
    }
    load(d) {
      if (!d || d.v !== 3) return false; const H = Habit_.model(this.habit); Object.assign(this, { t: d.t, n: d.n, last: d.last || [], next: d.next, ai: d.ai, clue: d.clue, placed: d.placed, gate: d.gate, gateT: d.gateT, fid: d.fid, bid: d.bid, stat: d.stat, scenes: [], steps: [], app: null, appNext: 20, M: null, phase: 'play', log: [] });
      this.people = d.people.map((q, i) => { const a = AI_.create(i, null, q[0], q[1], H); Object.assign(a, { yaw: q[2], carry: q[3], ghost: !!q[4], dead: !!q[5], gone: !!q[6], cd: Math.max(12, q[7]), torch: !!q[8], human: false, player: null, put: 0, clock: d.t }); return a; }); this.ghost = this.people.find(a => a.ghost); this.fuses = d.fuses.map(f => ({ id: f[0], x: f[1], y: f[2], z: f[3], a: f[4], got: false, box: f[5] < 0 ? undefined : f[5], hid: f[5] >= 0 })); this.deep = this.fuses.find(f => f.id === d.deep) || { got: true }; this.last1 = d.last1; this.told2 = false; this.hatK = d.hat[0]; this.hatch = { k: d.hat[0], x: W.HATCH[d.hat[0]][0], z: W.HATCH[d.hat[0]][1], open: !!d.hat[1], t: -9 }; this.opened = new Set(d.opened); this.known = new Set(d.known.map(i => this.people[i])); this.bodies = d.meet ? [] : d.bodies.map(b => ({ ...b, who: this.people[b.who] })); if (d.meet) for (const b of d.bodies) this.known.add(this.people[b.who]);
      for (const q of d.players) { const me = this.people[q.me], p = { id: q.id, key: q.key, name: q.name, teach: q.teach, q: q.q + 1, me, send: null, away: d.t || .001, order: q.order.map(i => this.people[i]), cols: q.cols, ac: q.ac, seen: new Set(), lin: new Map(), sayT: -9, watch: q.teach ? new Habit_.Watch() : null, body: me.yaw }; p.idx = new Map(p.order.map((a, i) => [a, i])); me.human = true; me.player = p; this.players.set(p.id, p); }
      this.plan ||= new AI_.Planner(); this.rules(); if (d.meet) { const l = this.people.filter(a => !a.gone); l.forEach((a, i) => { const q = i / l.length * 6.283; AI_.regroup(a, 28 + Math.sin(q) * 2, 33.7 + Math.cos(q) * 2, 28, 33.7, COOL); }); } return true;
    }

    // ---- 끝: 이때 처음으로 누가 누구였는지 알려 줌 ----
    end(how) {
      let H = null; for (const p of this.list) if (p.watch && p.watch.h.sec > 20) { H = Habit_.merge(H, p.watch.h); p.watch = null; } if (H) this.habit = Habit_.merge(this.habit, H);
      if (this.onEnd) this.onEnd({ habit: H, stat: { ...this.stat, how, clue: this.clue, t: Math.round(this.t), fuse: this.placed, ...(this.chase ? { mode: 'chase', out: this.chase.crew.filter(a => a.gone && !a.dead).length, all: this.chase.crew.length, ...(this.police ? { cop: 1 } : {}) } : {}) } });
      const g = this.ghost, out = this.people.filter(a => !a.ghost && !a.dead && (how === 'vote' || a.gone)).length, chase = this.chase; this.chase = null; this.phase = 'lobby'; this.M = null;
      for (const p of this.list) { if (!p.me) continue; const mine = how === 'chase' ? (p.me.ghost ? 'hunt' : p.me.dead ? 'caught' : p.me.gone ? 'out' : 'left') : how === 'vote' ? 'vote' : how === 'escape' ? (p.me.gone && !p.me.dead ? 'out' : 'others') : p.me.dead ? 'dead' : 'last'; this.say(p, { t: 'end', how: mine, g: p.idx.get(g), clue: this.clue, n: out, ...(chase ? { c: chase.crew.length, ...(this.police ? { po: 1 } : {}) } : {}), tm: Math.round(this.t), l: p.order.map((a, i) => [i, a.ghost ? 2 : a.player || a.human ? 0 : 1, a.player ? a.player.name : '', a.dead ? (this.known.has(a) || a.dead ? 1 : 0) : a.gone ? 2 : 0]) }); }
      for (const p of this.list) { p.me = null; } this.people = []; this.lobby();
    }
  }
  return { Room, STEP, NEED, HOLD, BITE, SCENE, MAXP, clean };
})();
if (typeof module !== 'undefined') module.exports = Host;
