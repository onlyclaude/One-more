// 지도 시험: 모든 방과 퓨즈 자리에 걸어서 갈 수 있는지, 계단이 부드러운지
const assert = require('node:assert/strict'), W = require('../public/world.js'), AI = require('../public/ai.js');
for (const s of W.SPOTS) assert.ok(AI.path(W.spawn.x, W.spawn.z, s[0], s[2], false), `못 가는 자리 ${s} ${W.roomAt(s[0], s[2])?.name}`);
let x = 21, z = 7, h = 0, big = 0; const go = (tx, tz) => { for (let i = 0; i < 300 && Math.hypot(tx - W.rx(x), tz - z) > .1; i++) { const dx = tx - W.rx(x), dz = tz - z, d = Math.hypot(dx, dz); [x, z] = W.move(x, z, dx / d * .08, dz / d * .08, .27); const n = W.height(x, z); big = Math.max(big, Math.abs(n - h)); h = n; } };
go(21, 1); go(23, 1); go(23, 7); go(22, 9.5); assert.equal(W.roomAt(x, z).name, '2층 북쪽 복도'); assert.ok(big < .05);
const shut = W.move(28, 37, 0, 3, .27, false), open = W.move(28, 37, 0, 3, .27, true); assert.ok(shut[1] < 37.8 && open[1] > 39); console.log('퓨즈 자리', W.SPOTS.length, '곳 모두 갈 수 있음, 계단과 정문 정상');
