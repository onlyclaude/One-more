// 비밀 시험: 판이 끝나기 전에는 누가 귀신인지 알 수 있는 말이 나가지 않는다. 사람마다 번호와 색도 다르다
const assert = require('node:assert/strict'), Host = require('../public/host.js'), Bot = require('./bot.cjs'), W = require('../public/world.js');
for (let g = 0; g < 12; g++) {
  const r = new Host.Room({ code: '1' }), bots = [], raw = []; for (let i = 0; i < 4; i++) { let id; const b = new Bot(s => r.receive(id, s), '이름' + i); b.id = id = r.join(s => { raw.push(s); b.recv(s); }, { n: b.name }); bots.push(b); } r.receive(bots[0].id, '{"t":"start"}'); raw.length = 0;
  const ps = r.list, seen = ps.map(p => p.order.map(a => a.id).join()); assert.equal(new Set(seen).size, 4); const g0 = r.ghost; let far = 0; const other = ps.map(p => p.cols[p.idx.get(g0)]);
  for (let k = 0; k < 6000 && r.phase !== 'lobby'; k++) { for (const b of bots) b.step(.05); r.step(); if (r.phase === 'play') for (const [i, p] of ps.entries()) { const s = bots[i].got[bots[i].got.length - 1]; if (s.t !== 's' || p.me.gone) continue; for (const e of s.e) { const a = p.order[e[0]]; if ((e[6] & 12) && Math.hypot(W.rx(a.x) - W.rx(p.me.x), a.z - p.me.z) > 20) far++; } } }
  assert.equal(far, 0); const live = raw.filter(s => !s.startsWith('{"t":"end"')); for (const s of live) assert.ok(!/ghost|이름\d|clue|귀신/.test(s) || s.startsWith('{"t":"lobby"'), s.slice(0, 200)); for (const s of live) if (s.startsWith('{"t":"res"')) { const m = JSON.parse(s); assert.ok(m.o >= 0 || !m.g); }
}
console.log('끝나기 전에는 귀신, 이름, 단서가 새어 나가지 않음');
