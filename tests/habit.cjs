// 습관 시험: 이상한 숫자는 걸러지고, 기록이 적을 때는 원래 습관을 주로 쓴다
const assert = require('node:assert/strict'), Habit = require('../public/habit.js');
const w = new Habit.Watch(); let y = 0; for (let k = 0; k < 40; k++) { for (let i = 0; i < 90; i++) w.move(.066, .15, y, false, true); for (let i = 0; i < 20; i++) w.move(.066, 0, y += k % 2 ? .2 : 0, false, true); } w.said(12); w.voted(33); w.voted(999);
assert.ok(w.h.stops >= 38 && w.h.back >= 15 && w.h.back <= 25); assert.deepEqual(w.h.vote, [33]); assert.ok(w.h.len.every(v => v > 1 && v < 1.6));
let h = null; for (let i = 0; i < 30; i++) h = Habit.merge(h, w.h); assert.ok(h.len.length <= 160 && h.sec > 6000); const bad = Habit.merge(h, { sec: -5, len: [1e9, 'x', null, -1], every: 'no', vote: [NaN] }); assert.equal(bad.sec, h.sec); assert.ok(bad.len.every(v => v <= 9));
assert.equal(Habit.model(null), null); assert.ok(Habit.model({ ...Habit.fresh(), sec: 60 }).w < .05); const m = Habit.model(h); assert.equal(m.w, .8); let near = 0; for (let i = 0; i < 1000; i++) if (Math.abs(m.len(5) - 1.3) < .2) near++; assert.ok(near > 700); console.log('습관 기록과 따라 하기 정상');
