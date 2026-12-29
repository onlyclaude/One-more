// 규칙 시험: 사람 수를 바꿔 가며 여러 판을 끝까지 돌린다
const assert = require('node:assert/strict'), Host = require('../public/host.js'), Bot = require('./bot.cjs');
const N = +process.argv[2] || 30, R = {}, By = {}; let tp = 0, meets = 0, t0 = performance.now(), steps = 0, T = 0, worst = 0;
for (let g = 0; g < N; g++) {
  const r = new Host.Room({ code: '1234' }), n = 1 + g % 6, bots = []; for (let i = 0; i < n; i++) { let id; const b = new Bot(s => r.receive(id, s), '사람' + i); b.id = id = r.join(s => b.recv(s), { n: b.name }); bots.push(b); }
  r.receive(bots[0].id, '{"t":"start"}'); assert.ok(bots.every(b => b.on)); const kinds = bots[0].n; assert.equal(kinds, Math.max(n, 5) + 1); let k = 0;
  while (bots.some(b => !b.end) && k++ < 40000) { for (const b of bots) b.step(Host.STEP); const a = performance.now(); r.step(); worst = Math.max(worst, performance.now() - a); } steps += k;
  assert.ok(bots.every(b => b.end), `안 끝난 판: ${r.phase} 배전함 ${r.placed}`); for (const b of bots) { tp += b.tp; assert.equal(b.end.l.filter(q => q[1] === 2).length, 1); assert.equal(new Set(b.cols).size, b.n); assert.ok(!b.cols.includes(b.ac)); } meets += bots[0].got.filter(m => m.t === 'meet').length; const h = bots[0].end.how, key = h === 'last' || h === 'dead' ? '귀신' : h === 'vote' ? '투표' : '탈출'; R[key] = (R[key] || 0) + 1; (By[n] ||= [0, 0, 0])[h === 'last' || h === 'dead' ? 1 : 0]++; By[n][2] += k * Host.STEP; T += k * Host.STEP; assert.equal(r.phase, 'lobby');
}
console.log('사람 수별 [사람 승, 귀신 승, 평균 초]', Object.entries(By).map(([k, v]) => `${k}: ${v[0]}/${v[1]}/${(v[2] / (v[0] + v[1])).toFixed(0)}`).join('  '));
console.log(N, '판', JSON.stringify(R), '평균', (T / N).toFixed(0) + '초', '회의', meets, '되돌림', tp, '한 칸 평균', ((performance.now() - t0) / steps).toFixed(3) + 'ms', '최대', worst.toFixed(1) + 'ms');
// 귀신은 제가 죽인 사람을 신고하지 않음
{ const report = Host.Room.prototype.report; let bad = 0; Host.Room.prototype.report = function (by, b) { if (by.ghost) bad++; return report.call(this, by, b); }; for (let g = 0; g < 12; g++) { const r = new Host.Room({ code: '1' }); let id; const b = new Bot(s => r.receive(id, s), 'x'); b.id = id = r.join(s => b.recv(s), { n: 'x' }); r.receive(id, '{"t":"start"}'); let k = 0; while (!b.end && k++ < 40000) { b.step(Host.STEP); r.step(); } } assert.equal(bad, 0); console.log('AI 귀신은 신고하지 않음'); }
