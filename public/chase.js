// chase.js — 추격 모드의 규칙과 AI. 한 사람이 귀신이 되어 쫓고, 나머지는 퓨즈를 모아 달아남.
// host.js(서버 또는 이 기기 안)가 부름. 화면 코드는 R의 숫자만 같이 씀
const Chase = (() => {
  const W = typeof World !== 'undefined' ? World : require('./world.js'), A = typeof AI !== 'undefined' ? AI : require('./ai.js');
  // 학생이 적을수록 귀신이 느리고 오래 버틸 수 있음. walk는 학생 1명부터, lock은 2명부터의 값
  // fuse 정문을 여는 데 필요한 퓨즈(학생 1명부터), spare 그보다 더 놓아 두는 퓨즈
  // trap 처음에 가진 덫, trapGap 하나 더 생기는 데 걸리는 시간, disarm 덫을 푸는 시간, gen 발전기를 돌리는 시간, gens 켜야 하는 수, police 전화하고 경찰이 올 때까지, end 도착 장면
  // self 처음 갇혔을 때 스스로 나올 수 있기까지, camp 귀신이 이 안에 있으면 갇힌 사람의 시간이 멈춤, guard 구출 직후 맞지 않는 시간(구한 사람, 나온 사람)
  // reach 닿는 거리, walk 귀신 걸음, carry 사람을 든 걸음, lock 가둔 뒤 버티는 시간(첫 번째, 두 번째), bleed 쓰러진 채 버티는 시간
  const R = { reach: 1.95, walk: [2.2, 2, 2.3, 3, 3.4, 3.6], carry: 3, fuse: [3, 3, 5, 8, 10, 12], spare: 24, dazed: 1.2, burst: 5.3, coolHit: 2, coolMiss: 1, lock: [[150, 120], [130, 100], [95, 65], [80, 50]], bleed: 80, heal: 5, raise: 3, free: 1.6, sprint: 3.4, lung: 10, trap: 2, trapGap: 60, trapR: .42, disarm: 3, gen: 8, gens: 5, police: 120, end: 5, stare: .8, blind: 2.6, immune: 15, self: 35, camp: 9, guard: [8, 3] };
  const rand = Math.random, rr = (a, b) => a + (b - a) * rand(), real = (a, b) => Math.hypot(W.rx(a.x) - W.rx(b.x), a.z - b.z, W.height(a.x, a.z) - W.height(b.x, b.z)), LOCKERS = W.BOXES.filter(b => b.k === 0);
  const DEEPB = W.BOXES.filter(b => A.deepOf(b.cx)), TOPB = W.BOXES.filter(b => !A.deepOf(b.cx)); const same = (a, b) => W.fl(a.x) === W.fl(b.x), clear = (a, b) => same(a, b) && !W.hidden(a.x, a.z, b.x, b.z), front = b => ({ x: b.sx, z: b.sz }), viewOf = a => a.human && a.player ? a.player.view ?? a.yaw : a.yaw + a.head, facing = (a, b) => { const y = viewOf(a), dx = W.rx(b.x) - W.rx(a.x), dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; return (dx * Math.sin(y) - dz * Math.cos(y)) / d; };

  class Game {
    constructor(room, ghost) {
      this.r = room; this.g = ghost; this.dirty = true; this.busy = new Map(); const n = room.people.length - 1; this.walk = R.walk[Math.min(n, 6) - 1]; this.lockT = R.lock[Math.max(0, Math.min(n - 2, 3))];
      for (const a of room.people) Object.assign(a, { hp: 2, st: '', locks: 0, left: 0, box2: -1, work: null, burst: 0, lung: R.lung, fled: null, tick2: rand(), flee: 0, aid: null, cd: 1e9, told: '', safe: 0, inT: 0, still: false });
      Object.assign(ghost, { held: null, cool: 5, blind: 0, immune: 0, stare: 0, swing: 0, torch: false, last: null, lastT: 0 });
      this.traps = []; this.tid = 0; this.have = R.trap; this.more = R.trapGap; this.lit = 0; this.phone = null; this.cops = 0; this.last = 0; for (const a of room.people) Object.assign(a, { wary: new Set(), knows: new Set(), numb: 0, dial: 0, job: null });
      // 발전기 7개: 지하 2층에 하나, 나머지 층에 둘씩. 같은 방에 둘은 없고 뚜껑문과 겹치지 않음
      { const h = room.hatch, l = W.GENS.map(g => [rand(), g]).sort((a, b) => a[0] - b[0]).map(q => q[1]), left = [2, 2, 2, 1], used = new Set(); this.gens = []; for (const [x, z, d, sx, sz] of l) { const f = W.fl(x), r = W.idAt(sx, sz); if (!left[f] || used.has(r) || (f > 1 && Math.hypot(W.rx(x) - W.rx(h.x), z - h.z) < 1.8)) continue; left[f]--; used.add(r); this.gens.push({ i: this.gens.length, x, z, d, sx, sz, t: 0, off: 0, on: false }); } }
      const none = { get: () => [] }; this.G = Object.create(room.G, { people: { get: () => this.crew.filter(a => !a.gone && a.st === '') }, bodies: none, app: { get: () => null }, solids: { value: this.gens } }); this.Gf = Object.create(this.G, { fuses: none }); this.Gg = Object.create(room.G, { people: none, fuses: none, bodies: none, app: { get: () => null }, solids: { value: this.gens } });
    }
    get crew() { return this.r.people.filter(a => a !== this.g); }
    acting(a) { return this.r.scenes.some(s => s.by === a || s.who === a); }
    // 자리를 옮긴 사람의 화면에도 알려 줌
    put(a, x, z) { a.x = x; a.z = z; a.vx = a.vz = 0; a.path = null; a.req = null; a.via = null; a.state = 'idle'; a.next = null; a.wait = .4; const p = a.player; if (p && p.send) { p.q++; p.slack = .6; this.r.say(p, { t: 'tp', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, q: p.q }); } }

    // ---- 사람이 한 일 ----
    act(p, a, m) {
      if (this.acting(a) || this.last) return true; const b = Number.isInteger(m.i) ? W.BOXES[m.i] : null;
      if (a === this.g) { if (a.blind > 0) return true; if (m.k === 'hit') this.swing(a); else if (m.k === 'lift') this.lift(a); else if (m.k === 'lock' && b) this.lock(a, b); else if (m.k === 'seek' && b) this.seek(a, b); else if (m.k === 'trap') this.set(a); else if (m.k === 'gen' && this.gens[m.i]) this.crank(a, this.gens[m.i]); return true; }
      if (m.k === 'call') { this.call(a); return true; } if (m.k === 'out') { if (a.st === 'hide') this.leave(a); else if (this.selfT(a) === 0) this.done(a, a); return true; } if (a.st !== '') return true;
      if (m.k === 'hide') { if (b) this.hide(a, b); return true; } if (m.k === 'aid') { const who = Number.isInteger(m.w) ? p.order[m.w] : null; if (who) this.help(a, who); return true; } if (m.k === 'gen') { const g = this.gens[m.i]; if (g) this.crank(a, g); return true; } if (m.k === 'untrap') { const t = this.traps.find(t => t.id === m.i); if (t) this.untrap(a, t); return true; } if (m.k === 'rep') return true;
      a.work = null; if (m.k === 'open' && b && this.busy.has(b.id)) { this.r.say(p, { t: 'cl', i: b.id, in: 1 }); return true; } return false; // 줍기, 열기, 끼우기는 원래 규칙대로
    }
    // ---- 덫 ---- 어디에나 깔 수 있고, 밟으면 한 번 맞은 것과 같음
    set(g) { if (this.have < 1 || g.held || g.blind > 0 || g.cool > 1.2) return; this.have--; g.cool = Math.max(g.cool, 1.5); const t = { id: this.tid++, x: g.x, z: g.z, a: rand() * 3.14, seen: new Set() }; this.traps.push(t); const p = g.player; if (p) this.r.say(p, { t: 'tn', i: t.id, x: Math.round(t.x * 100) / 100, z: Math.round(t.z * 100) / 100, a: t.a }); }
    unset(t, how, who) { this.traps = this.traps.filter(q => q !== t); for (const a of this.crew) a.wary.delete(t); for (const p of this.r.list) if (p.me && p.send) this.r.say(p, { t: 'tx', i: t.id, h: how, ...(how ? { x: Math.round(t.x * 100) / 100, z: Math.round(t.z * 100) / 100 } : {}), ...(who === p.me ? { me: 1 } : {}) }); }
    snap(a, t) { this.unset(t, 1, a); a.numb = 1.5; a.work = null; a.hp--; this.dirty = true; if (a.hp <= 0) this.fall(a); if (!this.g.human) { this.g.last = { x: t.x, z: t.z, who: a }; this.g.lastT = this.r.t; } }
    untrap(a, t) { if (a.st === '' && real(a, t) < 1.9) { a.work = { trap: t, t: 0, need: R.disarm, x: a.x, z: a.z }; a.path = null; a.req = null; } }
    // ---- 발전기와 전화 ---- 다섯 개가 켜져 있으면 마지막에 켠 사람이 경찰에 전화할 수 있음. 귀신은 같은 방법으로 끌 수 있음
    crank(a, g) { const boss = a === this.g; if (a.st === '' && g.on === boss && !(boss && (a.held || a.blind > 0)) && real(a, g) < 1.9) { a.work = { gen: g, t: 0, x: a.x, z: a.z }; a.path = null; a.req = null; } }
    ignite(a, g) { g.on = true; g.off = 0; this.lit++; for (const o of this.crew) if (o.work && o.work.gen === g) o.work = null; this.power(g); const G = this.g, r1 = v => Math.round(v * 10) / 10; for (const p of this.r.list) if (p.me && p.send) this.r.say(p, p.me === G ? { t: 'gf', i: g.i } : { t: 'fl', x: r1(G.x), z: r1(G.z) }); if (!G.human) { G.visit = g; G.visitT = this.r.t; } if (this.lit >= R.gens && !this.phone && !this.cops) this.hand(a); }
    quench(g) { g.on = false; g.t = g.off = 0; this.lit--; this.power(g); if (this.lit < R.gens && this.phone && !this.cops) { this.phone = null; for (const p of this.r.list) if (p.me && p.me !== this.g) this.r.say(p, { t: 'ph', i: -1 }); } }
    // 층마다 [켜진 수, 전체 수]
    floors() { return [0, 1, 2, 3].map(f => { const l = this.gens.filter(g => W.fl(g.x) === f); return [l.filter(g => g.on).length, l.length]; }); }
    power(g) { this.r.all({ t: 'gc', n: this.lit, l: this.floors() }); for (const p of this.r.list) if (p.gens && p.gens.has(g.i)) this.r.say(p, { t: 'gn', l: [[g.i, g.on ? 1 : 0]] }); }
    hand(a) { this.phone = a; a.dial = rr(2, 5); for (const p of this.r.list) if (p.me && p.me !== this.g) this.r.say(p, { t: 'ph', i: p.idx.get(a) }); }
    call(a) { if (this.phone !== a || this.cops || a.gone || (a.st !== '' && a.st !== 'hide')) return; this.cops = R.police; this.r.all({ t: 'cop', s: R.police }); }
    arrive() { this.last = R.end; this.saved = this.crew.filter(a => !a.gone && a.st !== 'down' && a.st !== 'lock'); this.g.held = null; for (const p of this.r.list) if (p.me && p.send) this.r.say(p, { t: 'cops', s: this.saved.includes(p.me) ? 1 : 0 }); }
    swing(g) {
      if (g.cool > 0 || g.held || g.blind > 0) return; g.work = null; g.swing = .45; const l = this.crew.filter(a => !a.gone && a.st === '' && a.safe <= 0 && real(a, g) < R.reach && facing(g, a) > .35 && !W.sight(g.x, g.z, a.x, a.z).solid).sort((a, b) => real(a, g) - real(b, g)), s = l[0]; g.cool = s ? R.coolHit : R.coolMiss; if (s) this.hurt(s);
    }
    hurt(s) { s.work = null; s.hp--; this.dirty = true; if (s.hp > 0) { s.burst = R.sprint; s.wind = 1; s.spent = false; return; } this.fall(s); }
    fall(s) { s.hp = 0; s.st = 'down'; s.left = R.bleed; s.put = 0; s.path = null; s.req = null; s.state = 'idle'; const n = s.carry; s.carry = 0; this.r.spill(n, s.x, s.z, s.yaw); this.dirty = true; }
    lift(g) {
      if (g.held || g.cool > 1.6) return; const s = this.crew.filter(a => a.st === 'down' && real(a, g) < 2.2).sort((a, b) => real(a, g) - real(b, g))[0]; if (!s) return; this.take(g, s);
    }
    // 두 번 갇혔던 사람은 그 자리에서 끝남
    take(g, s) { s.work = null; for (const a of this.crew) if (a.work && a.work.who === s) a.work = null; if (s.locks >= 2) { s.st = ''; this.r.kill(g, s); this.lose(); } else { s.st = 'carry'; s.hp = 0; g.held = s; } this.dirty = true; }
    lock(g, b) { const s = g.held; if (!s || b.k !== 0 || this.busy.has(b.id) || real(g, front(b)) > 1.9) return; g.held = null; g.cool = Math.max(g.cool, 1.3); s.st = 'lock'; s.box2 = b.id; s.left = this.lockT[Math.min(s.locks, 1)]; s.locks++; s.inT = 0; s.still = false; s.safe = 0; this.busy.set(b.id, s); this.put(s, b.sx, b.sz); this.r.shut(b.id); this.dirty = true; }
    seek(g, b) { if (g.cool > 0 || g.held || b.k !== 0 || real(g, front(b)) > 1.9) return; g.cool = .9; g.swing = .3; const s = this.busy.get(b.id); if (!s || s.st !== 'hide') return; this.busy.delete(b.id); if (s.safe > 0) return this.leave(s); this.r.open(b.id); this.put(s, b.sx, b.sz); this.r.spill(s.carry, s.x, s.z, 0); s.carry = 0; this.take(g, s); }
    hide(a, b) { if (b.k !== 0 || !this.r.opened.has(b.id) || this.busy.has(b.id) || real(a, front(b)) > 1.9 || this.r.fuses.some(f => f.box === b.id && !f.got)) return; a.st = 'hide'; a.box2 = b.id; a.work = null; this.busy.set(b.id, a); this.put(a, b.sx, b.sz); this.r.shut(b.id); this.dirty = true; }
    leave(a) { const b = W.BOXES[a.box2]; this.busy.delete(b.id); a.st = ''; a.box2 = -1; this.r.open(b.id); this.put(a, b.sx, b.sz); this.dirty = true; }
    help(a, s) { if (a.st !== '' || s === a || s === this.g || s.gone) return; const d = s.st === 'lock' ? real(a, front(W.BOXES[s.box2])) : real(a, s), need = s.st === 'lock' ? R.free : s.st === 'down' ? R.raise : s.st === '' && s.hp === 1 ? R.heal : 0; if (!need || d > 2) return; a.work = { who: s, st: s.st, t: 0, need, x: a.x, z: a.z }; a.path = null; a.req = null; }
    // 스스로 나올 수 있을 때까지 남은 시간. 처음 갇혔을 때만 되고, 안 되면 -1
    selfT(a) { return a.st === 'lock' && a.locks === 1 && !a.gone ? Math.max(0, Math.ceil(R.self - a.inT)) : -1; }
    // 귀신이 앞을 지키면 시간이 멈춤. 구하러 올 사람이 남아 있을 때만
    stay(a) { const g = this.g; return a.st === 'lock' && same(a, g) && real(a, g) < R.camp + (a.still ? 1 : 0) && this.crew.some(o => o !== a && !o.gone && (o.st === '' || o.st === 'hide')); }
    done(a, s) { this.dirty = true; if (s.st === 'lock') { if (a !== s) a.safe = R.guard[0]; s.safe = R.guard[1]; const b = W.BOXES[s.box2]; this.busy.delete(b.id); s.box2 = -1; s.st = ''; s.hp = 1; s.burst = R.sprint; s.wind = 1; s.spent = false; this.r.open(b.id); this.put(s, b.sx, b.sz); } else if (s.st === 'down') { s.st = ''; s.hp = 1; this.put(s, s.x, s.z); } else s.hp = 2; }
    die(s) { s.st = ''; s.dead = s.gone = true; this.r.known.add(s); this.dirty = true; if (s.carry) { this.r.spill(s.carry, s.x, s.z, 0); s.carry = 0; } for (const p of this.r.list) if (p.me) this.r.say(p, { t: 'cd', v: p.idx.get(s) }); if (s.player) this.r.say(s.player, { t: 'dead' }); this.lose(); this.r.judge(); }
    // 한 사람이 줄면 필요한 퓨즈도 하나 줄어듦
    lose() { const r = this.r; if (r.gate) return; r.need = Math.max(2, r.need - 1); r.all({ t: 'nd', n: r.need }); r.unlockGate(); }

    // ---- 1초에 20번 ----
    step(dt) {
      const r = this.r, g = this.g; if (this.last) { if ((this.last -= dt) <= 0) { for (const a of this.saved) a.gone = true; r.police = true; r.end('chase'); } return; }
      if ((this.more -= dt) <= 0) { this.more = R.trapGap; this.have++; } if (this.cops && (this.cops -= dt) <= 0) return this.arrive();
      if (this.phone && !this.cops && this.phone.gone) { const l = this.crew.filter(a => !a.gone); if (l.length) this.hand(l[Math.floor(rand() * l.length)]); } // 전화를 가진 사람이 없어지면 남은 사람에게 넘어감
      if (this.phone && !this.cops && !this.phone.human && (this.phone.dial -= dt) < 0) this.call(this.phone);
      for (const a of this.crew) { a.numb = Math.max(0, a.numb - dt); if (a.st === '' && !a.gone && !a.numb && a.safe <= 0 && !this.acting(a)) { const t = this.traps.find(t => Math.hypot(t.x - a.x, t.z - a.z) < R.trapR); if (t) this.snap(a, t); } }
      g.torch = false; g.cd = 1e9; g.cool = Math.max(0, g.cool - dt); g.blind = Math.max(0, g.blind - dt); g.immune = Math.max(0, g.immune - dt); g.swing = Math.max(0, g.swing - dt); if (g.held && (g.held.gone || g.held.st !== 'carry')) g.held = null;
      // 손전등으로 얼굴을 비추면 눈이 부심. 들고 있던 사람은 떨어뜨림
      const lit = g.immune <= 0 && g.blind <= 0 && !this.acting(g) && this.crew.some(a => !a.gone && a.st === '' && a.torch && real(a, g) < 8 && facing(a, g) > .982 && facing(g, a) > .45 && clear(a, g)); g.stare = lit ? g.stare + dt : Math.max(0, g.stare - dt * 2);
      if (g.stare > R.stare) { g.stare = 0; g.blind = R.blind; g.immune = R.immune; const s = g.held; if (s) { g.held = null; s.st = 'down'; s.left = R.bleed; this.put(s, g.x, g.z); this.dirty = true; } }
      if (g.held) { g.held.x = g.x; g.held.z = g.z; g.held.yaw = g.yaw; }
      { const w = g.work; if (w) { if (!w.gen || !w.gen.on || g.held || g.blind > 0 || Math.hypot(g.x - w.x, g.z - w.z) > .7) g.work = null; else if ((w.gen.off += dt) >= R.gen) { g.work = null; this.quench(w.gen); } } }
      for (const a of this.crew) {
        if (a.gone) continue; a.burst = Math.max(0, a.burst - dt); a.cd = 1e9; const w = a.work; if (a.safe > 0 && (a.safe -= dt) <= 0) { a.safe = 0; this.dirty = true; }
        if (a.st === 'lock') { a.inT += dt; const s = this.stay(a); if (s !== a.still) { a.still = s; this.dirty = true; } if (!a.human && this.selfT(a) === 0 && (!same(a, g) || real(a, g) > 11 || a.left < 5 || a.inT > R.self + 20)) this.done(a, a); }
        if (w && w.gen) { if (a.st !== '' || w.gen.on || Math.hypot(a.x - w.x, a.z - w.z) > .7) a.work = null; else if ((w.gen.t += dt) >= R.gen) this.ignite(a, w.gen); }
        else if (w && w.trap) { if (a.st !== '' || !this.traps.includes(w.trap) || Math.hypot(a.x - w.x, a.z - w.z) > .7) a.work = null; else if ((w.t += dt) >= w.need) { a.work = null; this.unset(w.trap, 0, a); } }
        else if (w) { const s = w.who; if (a.st !== '' || s.gone || s.st !== w.st || (w.st === '' && s.hp !== 1) || Math.hypot(a.x - w.x, a.z - w.z) > .7 || (w.st !== 'lock' && real(a, s) > 2.2)) a.work = null; else { if (!s.human && s.st === '') s.hold = .3; if ((w.t += dt) >= w.need) { a.work = null; a.aid = null; this.done(a, s); } } }
        if (a.st === 'lock' || a.st === 'down') { if (!(a.st === 'lock' && a.still) && !this.crew.some(o => o.work && o.work.who === a)) a.left -= dt; if (a.left <= 0) { this.die(a); if (r.phase !== 'play') return; } }
      }
      for (const a of this.crew) if (!a.human && a.st === 'hide') { a.out = (a.out ?? 5) - dt; const d = real(a, g); if (a.out < 0 && (d > 9 || !same(a, g) || a.out < -12)) { this.leave(a); a.flee = 0; a.tick4 = 6; } }
      for (const a of r.people) if (!a.human && !a.gone && a.st === '' && !this.acting(a)) { const was = a.gone; a === g ? this.hunt(a, dt) : this.crewAI(a, dt); if (a.gone && !was) { this.dirty = true; r.judge(); } if (r.phase !== 'play') return; }
      if (this.dirty || (r.n % 100 === 0)) { this.dirty = false; this.tell(); }
    }
    // 모두의 상태. 숨은 사람은 귀신에게 알려 주지 않음
    row(p, a) { const ok = a.hp === 1 ? 1 : 0, c = a.dead ? 6 : a.gone ? 7 : a.st === 'lock' ? 4 : a.st === 'carry' ? 3 : a.st === 'down' ? 2 : a.st === 'hide' && p.me !== this.g ? 5 : ok; return [p.idx.get(a), c, a.locks, c === 2 || c === 4 ? Math.ceil(a.left) : 0, c === 4 || (c === 5 && p.me === a) ? a.box2 : -1, (a.safe > 0 && !a.gone ? 1 : 0) + (c === 4 && a.still ? 2 : 0)]; }
    tell(only) { for (const p of only ? [only] : this.r.list) if (p.me && p.send) this.r.say(p, { t: 'st', l: this.crew.map(a => this.row(p, a)) }); }
    // 발전기와 덫은 눈으로 본 것만 알려 줌. 귀신은 발전기 자리를 처음부터 앎
    look(p) {
      const a = p.me; if (!p.gens) { p.gens = new Set(); this.r.say(p, { t: 'gc', n: this.lit, l: this.floors() }); if (this.cops) this.r.say(p, { t: 'cop', s: Math.ceil(this.cops) }); if (this.phone && a !== this.g) this.r.say(p, { t: 'ph', i: p.idx.get(this.phone) }); if (a === this.g) for (const t of this.traps) this.r.say(p, { t: 'tn', i: t.id, x: t.x, z: t.z, a: t.a }); }
      const l = this.gens.filter(g => !p.gens.has(g.i) && (a === this.g || a.gone || (W.fl(a.x) === W.fl(g.x) && Math.hypot(a.x - g.x, a.z - g.z) < 13 && !W.sight(a.x, a.z, g.x, g.z).solid))); if (l.length) { for (const g of l) p.gens.add(g.i); this.r.say(p, { t: 'gn', l: l.map(g => [g.i, g.on ? 1 : 0, g.x, g.z, g.d]) }); }
      if (a !== this.g) for (const t of this.traps) if (!t.seen.has(p) && this.spot(a, t)) { t.seen.add(p); this.r.say(p, { t: 'tn', i: t.id, x: Math.round(t.x * 100) / 100, z: Math.round(t.z * 100) / 100, a: t.a }); }
    }
    spot(a, t) { if (a.gone) return true; if (W.fl(a.x) !== W.fl(t.x)) return false; const d = Math.hypot(a.x - t.x, a.z - t.z); return d < 1.6 || (a.torch && d < 8 && facing(a, t) > .86 && !W.sight(a.x, a.z, t.x, t.z).solid); }
    // 화면에 필요한 숫자: 학생은 [귀신이 가까운 정도, 하던 일 %, 전력 질주, 스스로 나오기까지], 귀신은 [눈부심, 숨 고르기, 든 사람]
    view(p) { const a = p.me, g = this.g; if (a === g) return [Math.ceil(g.blind * 10) / 10, Math.ceil(g.cool * 10) / 10, g.held ? p.idx.get(g.held) : 0, this.have, Math.ceil(this.more), g.work ? Math.max(1, Math.round(g.work.gen.off / R.gen * 100)) : 0]; const d = a.gone ? 99 : real(a, g); return [d < 7 ? 3 : d < 12 ? 2 : d < 18 ? 1 : 0, a.work ? Math.max(1, Math.round((a.work.gen ? a.work.gen.t / R.gen : a.work.t / a.work.need) * 100)) : 0, a.burst > 0 ? 1 : 0, this.selfT(a)]; }
    over() { return !this.last && (this.crew.every(a => a.gone) || !this.r.list.some(p => p.send && p.me && !p.me.gone)); }

    // ---- AI 학생 ---- 평소에는 퓨즈를 찾고, 귀신이 오면 달아나고, 조용하면 갇힌 사람을 구함
    crewAI(a, dt) {
      const g = this.g, d = real(a, g), off = g.blind > 0 || this.acting(g) || g.cool > 1.8, near = same(a, g) && d < 5, sees = d < 13 && clear(a, g), danger = !off && (sees || near) || (g.held && d < 6); a.tick2 -= dt; a.torch = true; a.pace = Math.max(a.pace, 2.3);
      if (this.r.gate && W.dist(a.x, a.z, 28, 38) < 17) { a.work = null; a.aid = null; if (a.next !== 'exit') A.go(a, this.Gf, 28, 39.4, true, 'exit'); a.hold = 0; a.rush = true; return A.step(a, dt, this.Gf); }
      if (danger) { a.work = null; a.aid = null; a.tick3 = (a.tick3 ?? rr(0, 1)) - dt;
        // 숨이 차면 가끔 돌아서서 불을 비춤
        if (a.dare > 0) { a.dare -= dt; a.yaw = Math.atan2(W.rx(g.x) - W.rx(a.x), -(g.z - a.z)); a.head = 0; if (a.dare > 0 && d > 2.6 && g.blind <= 0) return; a.dare = 0; }
        if (a.tick3 < 0) { a.tick3 = 1; if (d > 3.4 && d < 7.5 && g.immune <= 0 && clear(a, g) && rand() < (a.spent ? .5 : .1)) a.dare = 1.3; }
        const f = a.fled; if (a.flee <= 0 || (a.state !== 'walk' && a.state !== 'plan') || (a.tick2 < 0 && (!f || W.dist(g.x, g.z, f.x, f.z) < 9 || W.dist(a.x, a.z, f.x, f.z) < 4))) { a.tick2 = rr(.8, 1.3); this.run(a); } a.flee = 3; } else { a.dare = 0; a.flee -= dt;
        // 귀신이 안 보이는 틈에 가까운 빈 사물함에 숨기도 함
        if (a.flee > 0 && !sees && d > 4 && (a.tick4 = (a.tick4 ?? 0) - dt) < 0) { a.tick4 = .6; const b = LOCKERS.find(b => this.r.opened.has(b.id) && !this.busy.has(b.id) && same(a, front(b)) && real(a, front(b)) < 1.8 && !W.sight(a.x, a.z, b.sx, b.sz).solid); if (b && rand() < .5) { this.hide(a, b); a.out = rr(7, 13); return; } } }
      if (a.state === 'climb') return A.step(a, dt, this.G); if (a.flee > 0) { a.hold = 0; a.scared = 0; if (a.burst > 0) a.wind = 1; return A.step(a, dt, this.Gf); }
      if (a.work) { a.torch = true; if (a.work.gen && !this.gens.includes(a.work.gen)) a.work = null; return; }
      if ((a.tick5 = (a.tick5 ?? rand()) - dt) < 0) { a.tick5 = rr(.25, .5); for (const t of this.traps) if (!a.wary.has(t) && this.spot(a, t) && rand() < (real(a, t) < 1.6 ? .35 : .5)) a.wary.add(t); for (const q of this.gens) if (!a.knows.has(q) && W.fl(a.x) === W.fl(q.x) && real(a, q) < 11 && !W.sight(a.x, a.z, q.x, q.z).solid) a.knows.add(q);
        if (a.job && (a.job.on || this.lit >= R.gens)) a.job = null; if (!a.job && !a.aid && !a.carry && this.lit < R.gens && !this.r.gate && a.state !== 'pick' && a.state !== 'climb' && rand() < .22) a.job = [...a.knows].filter(q => !q.on && (a.hat || A.deepOf(q.x) === A.deepOf(a.x)) && !this.crew.some(o => o !== a && o.job === q) && real(this.g, q) > 9).sort((p, q) => W.dist(a.x, a.z, p.x, p.z) - W.dist(a.x, a.z, q.x, q.z))[0] || null; } if (a.aid && !this.wants(a, a.aid)) a.aid = null; if (!a.aid && a.tick2 < 0 && a.state !== 'pick' && a.state !== 'put') { a.tick2 = rr(.5, 1); a.aid = this.needy(a); a.asked = 0; }
      if (!a.aid && a.job) { const q = a.job; if (same(a, q) && Math.hypot(a.x - q.sx, a.z - q.sz) < .6) { a.vx = a.vz = 0; a.yaw = Math.atan2(q.x - a.x, -(q.z - a.z)); this.crank(a, q); return; } if ((a.asked -= dt) <= 0 || (a.state !== 'walk' && a.state !== 'plan')) { a.asked = 4; A.go(a, this.Gf, q.sx, q.sz, false, 'rest'); } a.hold = 0; return A.step(a, dt, this.Gf); }
      if (a.aid) { const s = a.aid, at = s.st === 'lock' ? front(W.BOXES[s.box2]) : s; if (real(a, at) < (s.st === 'lock' ? .95 : 1.3) && same(a, at)) { this.help(a, s); return; } if ((a.asked -= dt) <= 0 || (a.state !== 'walk' && a.state !== 'plan')) { a.asked = 2.5; A.go(a, this.Gf, at.x, at.z, s.st !== '', 'rest'); } a.hold = 0; return A.step(a, dt, this.Gf); }
      A.step(a, dt, this.G);
    }
    wants(a, s) { return !s.gone && s !== a && (s.st === 'lock' || s.st === 'down' || (s.st === '' && s.hp === 1)); }
    needy(a) {
      let best = null, bs = 1e9; for (const s of this.crew) { if (!this.wants(a, s)) continue; if (!a.hat && A.deepOf(a.x) !== A.deepOf(s.x)) continue; const at = s.st === 'lock' ? front(W.BOXES[s.box2]) : s, d = W.dist(a.x, a.z, at.x, at.z); if (s.st === '' && (d > 9 || rand() < .5)) continue; if (real(this.g, at) < 9 && !(s.left < 14 && s.st !== '')) continue; if (this.crew.some(o => o !== a && (o.aid === s || (o.work && o.work.who === s)))) continue;
        if (s.st !== '' && this.crew.some(o => o !== a && !o.human && !o.gone && o.st === '' && o.flee <= 0 && !o.aid && W.dist(o.x, o.z, at.x, at.z) < d - 3)) continue; const c = d + (s.st === '' ? 12 : 0); if (c < bs) { bs = c; best = s; } } return best;
    }
    run(a) { // 귀신에게서 멀고 내게는 가까운 곳으로
      const g = this.g; if (this.r.gate && W.dist(a.x, a.z, 28, 38) < W.dist(g.x, g.z, 28, 38) - 2) return A.go(a, this.Gf, 28, 39.4, true, 'exit'); const L = A.deepOf(a.x) ? DEEPB : TOPB, H = this.r.hatch, esc = A.deepOf(a.x) === A.deepOf(g.x) && (a.hat || A.deepOf(a.x)) && H.open && W.fl(a.x) > 1 ? { sx: H.x + (A.deepOf(a.x) ? 0 : W.OFF), sz: H.z } : null; let best = null, bs = -1e9; const gx = W.rx(g.x) - W.rx(a.x), gz = g.z - a.z, gd = Math.hypot(gx, gz) || .1;
      for (let i = 0; i < 17; i++) { if (i === 16 && !esc) break; const b = i === 16 ? esc : L[Math.floor(rand() * L.length)], da = W.dist(a.x, a.z, b.sx, b.sz), dx = W.rx(b.sx) - W.rx(a.x), dz = b.sz - a.z, c = (dx * gx + dz * gz) / (Math.hypot(dx, dz) * gd || 1); if (da < 7) continue; const s = Math.min(34, W.dist(g.x, g.z, b.sx, b.sz)) - da * .55 - (c > .3 ? 16 * c : 0) + rand() * 3; if (s > bs) { bs = s; best = b; } } if (best) { a.fled = { x: best.sx, z: best.sz }; A.go(a, this.Gf, best.sx, best.sz, true, 'flee'); }
    }

    // ---- AI 귀신 ---- 보이는 사람을 쫓고, 놓치면 마지막으로 본 곳과 발소리가 난 곳을 뒤짐
    hunt(g, dt) {
      const G = this.Gg, go = (x, z, every) => { if (g.tick2 < 0 || (g.state !== 'walk' && g.state !== 'plan')) { g.tick2 = every; g.chaseGo = true; A.go(g, G, x, z, false, 'flee'); } }; g.tick2 -= dt; g.pace = g.blind > 0 ? R.dazed : g.held ? Math.min(R.carry, this.walk) : this.walk; if (g.cool > 1.2 || g.blind > 0) g.pace = R.dazed; if (this.r.gate && g.z > 37) g.z = 37;
      const move = () => { g.hold = 0; A.step(g, dt, G); }; if (g.state === 'climb') return move(); if (g.work) { if (!this.crew.some(a => !a.gone && a.st === '' && real(a, g) < 12 && (facing(g, a) > -.2 || a.run) && clear(g, a))) return; g.work = null; }
      // 아래층에 내려간 사람이 있으면 가끔 따라 내려가 봄
      if (this.r.hatch.open && this.r.t - this.r.hatch.t > 25) g.hat = true; if (g.hat && !g.held && g.state === 'idle' && g.wait < .15 && rand() < .03) { const low = A.deepOf(g.x), n = this.crew.filter(a => !a.gone && a.st === '' && A.deepOf(a.x) !== low).length; if (n && rand() < (low ? .7 : .2)) { const l = low ? TOPB : DEEPB, b = l[Math.floor(rand() * l.length)]; A.go(g, G, b.sx, b.sz, false, 'rest'); return move(); } } if (this.r.gate && (g.camp ??= rand()) < .5) { if (g.state === 'idle' && g.wait < .2) { const b = W.BOXES[Math.floor(rand() * W.BOXES.length)]; if (W.fl(b.cx) === 0) A.go(g, G, b.sx, b.sz, false, 'rest'); else g.wait = .1; } } // 문이 열려도 늘 문 앞만 지키지는 않음
      if (g.held) { const b = LOCKERS.filter(b => !this.busy.has(b.id)).sort((a, b) => W.dist(g.x, g.z, a.sx, a.sz) - W.dist(g.x, g.z, b.sx, b.sz))[0]; if (!b) return move(); if (real(g, front(b)) < 1) return this.lock(g, b); go(b.sx, b.sz, 3); return move(); }
      const seen = this.crew.filter(a => !a.gone && a.st === '' && real(a, g) < 18 && (facing(g, a) > .15 || real(a, g) < 4) && clear(g, a)).sort((a, b) => (a.safe > 0) - (b.safe > 0) || real(a, g) - real(b, g)), down = this.crew.filter(a => a.st === 'down').sort((a, b) => real(a, g) - real(b, g))[0], s = seen[0];
      if (down && (!s || real(down, g) < real(s, g) + 3 || real(down, g) < 3)) { if (real(down, g) < 1.7) return this.lift(g); go(down.x, down.z, 1.5); return move(); }
      if (s) { g.last = { x: s.x, z: s.z, who: s }; g.lastT = this.r.t; const d = real(s, g); if (d < 1.6 && g.cool <= 0 && s.safe <= 0) { g.yaw = Math.atan2(W.rx(s.x) - W.rx(g.x), -(s.z - g.z)); g.head = 0; return this.swing(g); } if (g.cool > 1.2) return move(); go(s.x, s.z, d < 5 ? .35 : .7); return move(); }
      if (this.have > 0 && g.cool <= 0 && (g.tick6 = (g.tick6 ?? 2) - dt) < 0) { g.tick6 = .5; const far = !this.traps.some(t => W.fl(t.x) === W.fl(g.x) && Math.hypot(t.x - g.x, t.z - g.z) < 3), near = (x, z, r) => W.fl(x) === W.fl(g.x) && Math.hypot(x - g.x, z - g.z) < r, k = !far ? 0 : this.crew.some(a => a.st === 'lock' && near(W.BOXES[a.box2].sx, W.BOXES[a.box2].sz, 1.8)) ? .8 : this.lit < R.gens && this.gens.some(q => !q.on && near(q.sx, q.sz, 1.6)) ? .6 : near(this.r.hatch.x, this.r.hatch.z, 1.5) ? .4 : W.DOORS.some(([a, l, s]) => a === 'v' ? near(l, s + 1, .9) : near(s + 1, l, .9)) ? .3 : .015; if (rand() < k) this.set(g); }
      const loud = this.crew.filter(a => !a.gone && a.st === '' && a.run && real(a, g) < 15 && (g.hat || A.deepOf(a.x) === A.deepOf(g.x))).sort((a, b) => real(a, g) - real(b, g))[0]; if (loud) { g.last = { x: loud.x, z: loud.z, who: loud }; g.lastT = this.r.t - 1; }
      // 쫓던 사람이 사물함에 숨는 것을 봤을 법하면 열어 봄
      const l = g.last; if (l && l.who.st === 'hide' && this.r.t - g.lastT < 5 && real(g, l) < 9) { const b = W.BOXES[l.who.box2]; if (!l.dice) l.dice = rand() < .55 ? 1 : 2; if (l.dice === 1) { if (real(g, front(b)) < 1.2) return this.seek(g, b); go(b.sx, b.sz, 1.5); return move(); } }
      if (l) { if (real(g, l) < 1.6 || this.r.t - g.lastT > 9) { g.last = null; g.path = null; g.state = 'idle'; g.wait = .4; } else { go(l.x, l.z, 1.2); return move(); } }
      // 켜진 발전기로 가서 끔. 방금 켜진 곳이 먼저
      if (g.visit && (!g.visit.on || this.r.t - g.visitT > 60)) g.visit = null; if (!this.cops) { if (!g.visit && g.state === 'idle' && g.wait < .1 && this.lit && rand() < .03 + this.lit * .012) { const l = this.gens.filter(q => q.on && (g.hat || A.deepOf(q.x) === A.deepOf(g.x))).sort((p, q) => W.dist(g.x, g.z, p.x, p.z) - W.dist(g.x, g.z, q.x, q.z)); if (l.length) { g.visit = l[0]; g.visitT = this.r.t; } }
        const q = g.visit; if (q && (g.hat || A.deepOf(q.x) === A.deepOf(g.x))) { if (same(g, q) && Math.hypot(g.x - q.sx, g.z - q.sz) < .6) { g.vx = g.vz = 0; g.yaw = Math.atan2(q.x - g.x, -(q.z - g.z)); return this.crank(g, q); } go(q.sx, q.sz, 3); return move(); } }
      // 가둔 사람 곁과 아직 꺼진 발전기를 가끔 지나감
      if (g.state === 'idle' && g.wait < .1 && rand() < .012 && this.lit < R.gens) { const l = this.gens.filter(q => !q.on && (g.hat || !A.deepOf(q.x)) && W.fl(q.x) === W.fl(g.x)), q = l[Math.floor(rand() * l.length)]; if (q) A.go(g, G, q.sx, q.sz, false, 'rest'); }
      if (g.state === 'idle' && g.wait < .1 && rand() < .02) { const t = this.crew.find(a => a.st === 'lock'); if (t && rand() < .4) { const b = W.BOXES[t.box2]; A.go(g, G, b.sx, b.sz, false, 'rest'); } }
      move();
    }
  }
  return { Game, R, LOCKERS };
})();
if (typeof module !== 'undefined') module.exports = Chase;
