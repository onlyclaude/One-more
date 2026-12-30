// meet.js — 신고 뒤의 회의: 정해진 메시지로만 말하고 투표합니다. 화면과 상관없는 계산만 하므로 서버에서도 그대로 씁니다.
const Meet = (() => {
  const W = typeof World !== 'undefined' ? World : require('./world.js');
  const rand = Math.random, rr = (a, b) => a + (b - a) * rand(), pick = l => l[Math.floor(rand() * l.length)], TIME = 60;
  // 메시지 종류. who: 사람 칸, room: 장소 칸
  const KINDS = {
    accuse: { need: ['who'], text: '( )가 범인이야' }, clear: { need: ['who'], text: '( )는 아니야' }, me: { need: ['room'], text: '나는 ( )에 있었어' }, with: { need: ['who'], text: '( )랑 같이 있었어' },
    saw: { need: ['who', 'room'], text: '( )를 ( )에서 봤어' }, ask: { need: ['who'], text: '( )는 어디 있었어?' }, odd: { need: ['room'], text: '( )에서 이상한 걸 봤어' }, too: { need: [], text: '나도 봤어' }, idk: { need: [], text: '잘 모르겠어' }, skip: { need: [], text: '이번엔 넘기자' },
  };
  // 최근에 있던 방. 복도만 지나왔으면 복도
  function place(a) { const now = a.clock, l = a.trail.filter(t => now - t.t1 < 45 && t.id >= 0); const rooms = l.filter(t => !['hall', 'stairs'].includes(W.ROOMS[t.id].kind) && t.t1 - t.t0 > 1.5); const t = rooms[rooms.length - 1] || l[l.length - 1]; return t ? t.id : W.idAt(a.x, a.z); }

  // people: 살아 있는 사람. bot이면 brain을 가짐. on(event, data)으로 화면에 알림
  function create({ people, by, victim, room, on }) {
    const M = { t: 0, left: TIME, people, by, victim, room, votes: new Map(), log: [], done: false, result: null, heat: new Map(people.map(p => [p, 0])) }, brains = new Map();
    const say = (from, kind, d = {}) => { if (M.done || !people.includes(from)) return; if (from.saw && !from.human && M.log.some(q => q.from === from && q.kind === kind && q.who === d.who && q.room === d.room && M.t - q.t < 25)) return; const m = { from, kind, ...d, t: M.t }; M.log.push(m); on('say', m); hear(m); };
    const vote = (from, to) => { if (M.done || !people.includes(from) || M.votes.has(from)) return; M.votes.set(from, to); on('vote', from); if (people.every(p => M.votes.has(p))) M.left = Math.min(M.left, 1.2); };
    const later = (b, t, fn) => b.queue.push({ t: M.t + t, fn }), near = (a, b) => { const p = W.ROOMS[a], q = W.ROOMS[b]; return p && q && (a === b || (p.f === q.f && Math.hypot((p.x0 + p.x1 - q.x0 - q.x1) / 2, (p.z0 + p.z1 - q.z0 - q.z1) / 2) < 13)); };
    const others = p => people.filter(o => o !== p);

    const best = b => { let w = null, v = -9; for (const [o, s] of b.sus) if (s > v) { v = s; w = o; } return [w, v]; };
    // ---- 회의가 시작될 때 각자 가진 의심 ----
    for (const a of people) if (a.saw && !a.human) {
      const b = { a, sus: new Map(others(a).map(o => [o, rr(0, .5)])), queue: [], said: 0, asked: new Set(), told: new Map(), place: place(a) }; brains.set(a, b);
      if (a.ghost) { ghostPlan(b); continue; }
      for (const o of others(a)) { const s = a.saw.get(o), ago = s ? a.clock - s.t : 99; let v = (a.mind && a.mind.get(o) || 0) * .6; const last = a.saw.get(victim); // 지난 회의의 의심을 기억하고, 쓰러진 사람 곁에 마지막으로 있던 사람을 의심함
        if (s && last && s.id === last.id && Math.abs(s.t - last.t) < 4 && a.clock - last.t < 60) v += 1.4;
        if (s) { if (s.id === room && ago < 30) v += 2.1; else if (near(s.id, room) && ago < 18) v += .8; if (s.was && s.was.id === room && a.clock - s.was.t < 30) v += 1.5; if (a.clock - s.since > 9 && ago < 6) v -= 2.4; }
        if (a.odd === o) v += 2.6; if (o === by) v -= .6; b.sus.set(o, b.sus.get(o) + v); }
      a.mind ||= new Map(); const w = people.find(o => o.id === a.witness && a.witness !== null); if (w) b.sus.set(w, 12);
      // 첫 마디
      const top = best(b), who = top[0], v = top[1], s = who && a.saw.get(who), H = a.habit, first = H ? H.say(a === by ? rr(1.2, 3) : rr(2.5, 13)) : a === by ? rr(1.2, 3) : rr(2.5, 13);
      if (w) { later(b, first * .5, () => say(a, 'accuse', { who: w })); later(b, first * .5 + rr(2, 4), () => say(a, 'saw', { who: w, room })); }
      else if (v > 2.2 && s) { later(b, first, () => say(a, 'saw', { who, room: s.was && s.was.id === room ? room : s.id })); if (v > 3.2) later(b, first + rr(3, 7), () => say(a, 'accuse', { who })); }
      else { const buddy = others(a).find(o => { const q = a.saw.get(o); return q && a.clock - q.since > 9 && a.clock - q.t < 8; }); if (buddy && rand() < .75) later(b, first, () => say(a, 'with', { who: buddy })); else if (rand() < .72) later(b, first, () => say(a, 'me', { room: b.place })); else later(b, first, () => say(a, rand() < .5 ? 'idk' : 'ask', { who: pick(others(a)) })); }
      if (a.spook !== undefined && a.clock - a.spook.t < 70 && rand() < .5) later(b, first + rr(4, 12), () => say(a, 'odd', { room: a.spook.id }));
      later(b, rr(13, 30), () => second(b)); later(b, H ? H.vote(rr(28, 48)) : rr(28, 48), () => cast(b));
    }
    // 이야기가 어느 정도 오간 뒤 한 번 더 말함: 의심이 짙으면 지목, 아니면 본 것을 말하거나 조용한 사람에게 물음
    function second(b) {
      const a = b.a, [w, v] = best(b), spoke = new Set(M.log.map(m => m.from)), quiet = others(a).filter(o => !spoke.has(o)), told = new Set(M.log.filter(m => m.from === a).map(m => m.kind));
      if (w && v > 2.4 && !b.called) { b.called = 1; return say(a, 'accuse', { who: w }); }
      const pal = others(a).find(o => b.sus.get(o) < -1.2 && M.heat.get(o) > .8); if (pal) return say(a, 'clear', { who: pal });
      if (quiet.length && rand() < .6) return say(a, 'ask', { who: pick(quiet) });
      const l = others(a).filter(o => { const s = a.saw.get(o); return s && s.id >= 0 && a.clock - s.t < 45 && !M.log.some(m => m.from === a && m.kind === 'saw' && m.who === o); }); if (l.length && rand() < .7) { const o = pick(l); return say(a, 'saw', { who: o, room: a.saw.get(o).id }); }
      say(a, told.has('me') ? (rand() < .5 ? 'skip' : 'idk') : 'me', { room: b.place });
    }
    function ghostPlan(b) { // 귀신: 사건이 난 방에 있었으면 다른 곳을 대고, 가끔 남을 몰아감
      const a = b.a, tr = a.trail.filter(t => a.clock - t.t1 < 60).map(t => t.id), safe = tr.filter(i => i !== room && !near(i, room)); if (near(b.place, room)) { b.place = safe.length ? safe[safe.length - 1] : pick(W.ROOMS.filter(r => r.f < 3 && !['hall', 'void', 'stairs'].includes(r.kind) && !near(r.id, room))).id; b.lied = true; }
      const H = a.habit, first = H ? H.say(a === by ? rr(1.2, 3) : rr(3, 14)) : a === by ? rr(1.2, 3) : rr(3, 14), seen = others(a).filter(o => { const s = a.saw.get(o); return s && a.clock - s.t < 40; });
      const by2 = seen.filter(o => near(a.saw.get(o).id, room)), fall = by2.length ? by2 : seen; if (rand() < .4 && fall.length) { const o = pick(fall); later(b, first, () => say(a, 'saw', { who: o, room: rand() < (by2.length ? .75 : .3) ? room : a.saw.get(o).id })); } else later(b, first, () => say(a, rand() < .8 ? 'me' : 'idk', { room: b.place }));
      later(b, rr(14, 30), () => { const h = others(a).map(o => [o, M.heat.get(o)]).sort((x, y) => y[1] - x[1])[0]; if (h && h[1] > .8 && rand() < .6) say(a, 'accuse', { who: h[0] }); else say(a, pick(['skip', 'ask', 'idk']), { who: pick(others(a)) }); });
      later(b, H ? H.vote(rr(26, 46)) : rr(26, 46), () => cast(b));
    }
    function cast(b) {
      const a = b.a; if (a.ghost) { const l = others(a).map(o => [o, M.heat.get(o) + rr(0, .7)]).sort((x, y) => y[1] - x[1]); return vote(a, l[0][1] > (people.length <= 4 ? .9 : 1.4) ? l[0][0] : null); }
      const [w, v] = best(b); if (a.mind) for (const [o, s] of b.sus) a.mind.set(o, Math.max(-1, Math.min(4, s * .7))); vote(a, v > (people.length <= 3 ? .7 : people.length === 4 ? 1.6 : 2.1) + rr(-.3, .3) ? w : null);
    }
    // ---- 말을 들었을 때 ----
    function hear(m) {
      const f = m.from; if (m.kind === 'accuse') M.heat.set(m.who, (M.heat.get(m.who) || 0) + 1.3); if (m.kind === 'clear' || m.kind === 'with') M.heat.set(m.who, (M.heat.get(m.who) || 0) - .5); if (m.kind === 'saw' && m.room === room) M.heat.set(m.who, (M.heat.get(m.who) || 0) + .9);
      for (const b of brains.values()) {
        const a = b.a; if (a === f) continue; const reply = (t, k, d) => { if (b.said < 5) { b.said++; later(b, t, () => say(a, k, d)); } };
        if (m.kind === 'ask' && m.who === a) { reply(rr(1.4, 3.6), 'me', { room: b.place }); continue; }
        if (m.who === a && (m.kind === 'accuse' || (m.kind === 'saw' && m.room === room && !a.ghost && b.place !== room))) { if (!b.asked.has(f)) { b.asked.add(f); reply(rr(1.2, 3.4), 'me', { room: b.place }); if (rand() < (a.ghost ? .5 : .3)) reply(rr(4, 7), a.ghost ? 'accuse' : 'clear', { who: a.ghost ? f : a }); } }
        if (a.ghost) { if (m.kind === 'accuse' && m.who !== a && rand() < .3) reply(rr(2, 6), 'accuse', { who: m.who }); continue; }
        // 사람 AI: 자기 기억과 맞춰 봄
        const trust = Math.max(.15, Math.min(1, 1 - (b.sus.get(f) || 0) / 4)), add = (o, v) => o !== a && b.sus.has(o) && b.sus.set(o, b.sus.get(o) + v);
        if (m.kind === 'accuse') { if (m.who === a) add(f, 1); else add(m.who, .9 * trust); }
        else if (m.kind === 'clear') { if (m.who === f) add(f, -.1); else add(m.who, -.6 * trust); }
        else if (m.kind === 'with') { if (m.who === a) { const q = a.saw.get(f); if (q && a.clock - q.t < 15) add(f, -1.5); else { add(f, 2); reply(rr(1.5, 4), 'me', { room: b.place }); } } else { add(m.who, -.9 * trust); add(f, -.5); } }
        else if (m.kind === 'saw') { if (m.room === room && m.who !== a) add(m.who, (M.log.some(q => q.from === f && q.kind === 'accuse' && q.who === m.who) ? 2.3 : 1.5) * trust); if (m.who === a && !a.trail.some(t => t.id === m.room && a.clock - t.t1 < 60)) add(f, 2.2); }
        else if (m.kind === 'me') { // 그 말과 다른 곳에서 봤으면 반박
          const s = a.saw.get(f), ago = s ? a.clock - s.t : 99, ok = s && (near(s.id, m.room) || (s.was && near(s.was.id, m.room))); if (s && ago < 26) { if (ok) add(f, -.8); else { add(f, 2.6); if (!b.told.has(f)) { b.told.set(f, 1); reply(rr(1.6, 4.5), 'saw', { who: f, room: s.id }); } } } else add(f, m.room === room ? 1.1 : -.15); }
        else if (m.kind === 'odd' && a.spook && a.clock - a.spook.t < 70 && a.spook.id === m.room) { add(f, -1.2); reply(rr(1, 3), 'too', {}); }
        const [w, v] = best(b); if (w && v > 4 && !b.called && rand() < .75) { b.called = 1; reply(rr(2.5, 6), 'accuse', { who: w }); }
      }
    }
    function step(dt) {
      if (M.done) return; M.t += dt; M.left -= dt; for (const b of brains.values()) { const due = b.queue.filter(q => q.t <= M.t); if (due.length) { b.queue = b.queue.filter(q => q.t > M.t); for (const q of due) q.fn(); } }
      if (M.left <= 0) finish();
    }
    function finish() { // 가장 많이 뽑힌 사람. 동점이거나 넘기기가 많으면 아무도 나가지 않음
      M.done = true; const c = new Map(); let skip = 0; for (const p of people) { const v = M.votes.get(p); if (v) c.set(v, (c.get(v) || 0) + 1); else skip++; } const l = [...c].sort((a, b) => b[1] - a[1]); const out = l.length && l[0][1] > (l[1] ? l[1][1] : 0) && l[0][1] > skip ? l[0][0] : null; M.result = { out, counts: c, skip, tie: !out && l.length > 0 && l[0][1] >= skip }; on('end', M.result);
    }
    M.step = step; M.say = say; M.vote = vote; return M;
  }
  return { create, KINDS, TIME, place };
})();
if (typeof module !== 'undefined') module.exports = Meet;
