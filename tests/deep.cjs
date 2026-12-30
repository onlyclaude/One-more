// 지하 2층 시험: 입구가 매판 바뀌고, 퓨즈는 하나뿐이고, 마지막 퓨즈일 때 귀신이 아닌 사람에게만 알림
const assert = require('node:assert/strict'), Host = require('../public/host.js'), W = require('../public/world.js');
const S = 3 * W.OFF, room = mode => { const out = [[], []], r = new Host.Room({ code: '1', mode }), ids = out.map((o, i) => r.join(s => o.push(JSON.parse(s)), { n: '사람' + i })), send = (i, o) => r.receive(ids[i], JSON.stringify(o)); if (mode === 'chase') send(0, { t: 'pick', i: 0 }); send(0, { t: 'start' }); for (const a of r.people) if (!a.human) { a.wait = 1e9; a.state = 'idle'; a.cd = 1e9; a.think = 1e9; } if (r.chase) r.chase.step = () => {}; r.appNext = 1e9; return { r, out, send, go: n => { for (let i = 0; i < n * 20; i++) r.step(); }, put: (a, x, z) => { a.x = x; a.z = z; a.torch = true; }, last: (i, t) => out[i].filter(m => m.t === t).pop() }; };
{ const seen = new Set(); let was = -1; const r = new Host.Room({ code: '1' }), id = r.join(() => {}, { n: '하나' }); for (let i = 0; i < 60; i++) { r.phase = 'lobby'; r.receive(id, '{"t":"start"}'); assert.notEqual(r.hatch.k, was); was = r.hatch.k; seen.add(was); assert.equal(r.fuses.filter(f => W.fl(f.x) === 3).length, 1); assert.equal(r.fuses.length, r.need); } assert.ok(seen.size > 20); }
for (const mode of ['hide', 'chase']) {
  const { r, out, send, go, put, last } = room(mode), g = r.ghost, a = r.list[1].me, h = r.hatch; assert.ok(a !== g); go(.2); assert.ok(!last(1, 'ht')); // 못 본 사람에게는 입구를 알리지 않음
  send(1, { t: 'act', k: 'hop' }); assert.equal(W.fl(a.x), 0); put(a, h.x, h.z); go(.2); assert.equal(last(1, 'ht').k, h.k); assert.equal(last(1, 'ht').o, 0); send(1, { t: 'act', k: 'hop' }); assert.equal(W.fl(a.x), 2); send(1, { t: 'act', k: 'lid' }); assert.ok(h.open && last(1, 'lid')); go(1); send(1, { t: 'act', k: 'hop' }); assert.equal(W.fl(a.x), 3); assert.equal(last(1, 'tp').h, -1); go(1); send(1, { t: 'act', k: 'hop' }); assert.equal(W.fl(a.x), 2);
  // 위층 사람은 아래층 사람을 볼 수 없음
  put(a, S + 28, 28.5); const o = r.people.find(q => q !== a && q !== g); put(o, 2 * W.OFF + 28, 28.5); out[1].length = 0; go(1.2); assert.ok(!last(1, 's').e.some(e => e[0] === r.list[1].idx.get(o)));
  // 하나만 남기면 알림이 가고, 귀신 자리의 사람은 받지 않음
  assert.ok(!last(1, 'last')); const l = r.fuses.filter(f => f !== r.deep), n = r.need - 1; for (let i = 0; i < n; i++) l[i].got = true; r.placed = n - 1; go(.5); assert.ok(!last(1, 'last')); o.carry = 1; go(.5); assert.equal(last(1, 'last').v, 1); assert.ok(r.fuses.every(f => f.got || f === r.deep)); if (mode === 'chase') assert.ok(!last(0, 'last')); else assert.equal(last(0, 'last').v, 1);
  r.deep.got = true; go(.5); assert.equal(last(1, 'last').v, 0); if (mode === 'hide') { const d = r.save(), q = new Host.Room({ code: '1' }); assert.ok(q.load(JSON.parse(JSON.stringify(d)))); assert.equal(q.hatch.k, h.k); assert.equal(q.hatch.open, true); assert.equal(q.last1, true); q.step(); }
}
// 먼저 가져왔으면 알리지 않음
{ const { r, last, go } = room('hide'); r.deep.got = true; r.fuses.filter(f => f !== r.deep).slice(1).forEach(f => f.got = true); r.placed = r.need - 1; go(1); assert.ok(!last(1, 'last')); }
console.log('지하 2층 규칙 정상');
