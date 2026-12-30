// 지도 시험: 모든 방과 퓨즈 자리에 걸어서 갈 수 있는지, 계단이 부드러운지
const assert = require('node:assert/strict'), W = require('../public/world.js'), AI = require('../public/ai.js');
for (const s of W.SPOTS) assert.ok(AI.path(W.spawn.x, W.spawn.z, s[0], s[2], false), `못 가는 자리 ${s} ${W.roomAt(s[0], s[2])?.name}`);
let x = 21, z = 7, h = 0, big = 0; const go = (tx, tz) => { for (let i = 0; i < 300 && Math.hypot(tx - W.rx(x), tz - z) > .1; i++) { const dx = tx - W.rx(x), dz = tz - z, d = Math.hypot(dx, dz); [x, z] = W.move(x, z, dx / d * .08, dz / d * .08, .27); const n = W.height(x, z); big = Math.max(big, Math.abs(n - h)); h = n; } };
go(21, 1); go(23, 1); go(23, 7); go(22, 9.5); assert.equal(W.roomAt(x, z).name, '2층 북쪽 복도'); assert.ok(big < .05);
x = 23; z = 7; h = 0; go(23, 1); go(21, 1); go(21, 7); go(22, 9.5); assert.equal(W.roomAt(x, z).name, '지하 북쪽 복도'); go(21, 7); go(21, 1); go(23, 1); go(23, 7); go(22, 9.5); assert.equal(W.roomAt(x, z).name, '북쪽 복도'); assert.ok(big < .05);
const shut = W.move(28, 37, 0, 3, .27, false), open = W.move(28, 37, 0, 3, .27, true); assert.ok(shut[1] < 37.8 && open[1] > 39); console.log('퓨즈 자리', W.SPOTS.length, '곳 모두 갈 수 있음, 계단과 정문 정상');
// 퓨즈 자리: 지난 판과 방이 겹치지 않고, 모두 손이 닿고, 두 층에 나뉘어 있음
const from = x => W.fl(x) === 3 ? [332, 9.5] : [W.spawn.x, W.spawn.z]; // 지하 2층은 걸어서 갈 수 없고 뚜껑문으로만 감
assert.equal(AI.path(28, 34, 332, 9.5, false), null); for (const h of W.HATCH) { assert.equal(W.fl(h[0]), 2); assert.ok(AI.path(28, 34, h[0], h[1], false)); assert.ok(AI.path(332, 9.5, h[0] + W.OFF, h[1], false)); }
let last = [], seen = new Set(); for (let i = 0; i < 300; i++) { const f = AI.pickFuses(8, last); assert.equal(f.length, 8); assert.ok(f.every(q => !last.includes(q.room))); assert.equal(new Set(f.map(q => q.room)).size, 8); const n = [0, 1, 2, 3].map(k => f.filter(q => W.fl(q.x) === k).length); assert.ok(n[0] >= 2 && n[1] >= 2 && n[2] >= 2 && n[2] <= 3); assert.equal(n[3], 1); last = f.map(q => q.room);
  for (const q of f) { seen.add(q.x.toFixed(1) + ',' + q.z.toFixed(1)); const p = AI.path(...from(q.x), q.x, q.z, false), e = p && p[p.length - 1]; assert.ok(e && Math.hypot(e[0] - q.x, e[1] - q.z) < 1.3, `손이 안 닿는 퓨즈 ${q.x} ${q.z}`); } } assert.ok(seen.size > 250); for (const b of W.BOXES) { const p = AI.path(...from(b.sx), b.sx, b.sz, false), e = p && p[p.length - 1]; assert.ok(e && Math.hypot(e[0] - b.sx, e[1] - b.sz) < .45, `못 여는 것 ${b.id}`); }
// 숨: 7초쯤 달리면 멈추고, 쉬면 돌아옴
const o = { wind: 1, spent: false, rest: 0 }; let t = 0; while (AI.breathe(o, true, true, .05)) t += .05; assert.ok(t > 6.5 && t < 7.5); let k = 0; while (!AI.breathe(o, true, false, .05)) k += .05; assert.ok(k > 2 && k < 5); console.log('퓨즈 자리 매판 새로', seen.size, '곳, 달리기', t.toFixed(1) + '초, 숨 고르기', k.toFixed(1) + '초');
