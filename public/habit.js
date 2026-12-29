// habit.js — 사람의 움직임 습관을 숫자로만 모으고, AI가 그 숫자를 따라 하게 합니다. 이름, 위치, 누구인지는 남기지 않습니다.
const Habit = (() => {
  const KEEP = 160, LIM = { every: [2, 60], len: [.35, 9], say: [1, 45], vote: [4, 58] }, fresh = () => ({ sec: 0, move: 0, run: 0, off: 0, stops: 0, back: 0, every: [], len: [], say: [], vote: [] });
  const ok = (k, v) => typeof v === 'number' && v >= LIM[k][0] && v <= LIM[k][1], r1 = v => Math.round(v * 10) / 10;
  // 한 사람이 한 판 동안 한 일
  class Watch {
    constructor() { this.h = fresh(); this.last = null; this.still = 0; this.since = 0; this.turn = 0; }
    move(dt, d, yaw, run, lit) {
      const h = this.h; if (dt <= 0 || dt > 1) return; h.sec += dt; if (!lit) h.off += dt; const going = d / dt > .4, dy = this.last === null ? 0 : Math.abs(Math.atan2(Math.sin(yaw - this.last), Math.cos(yaw - this.last))); this.last = yaw;
      if (going) { h.move += dt; if (run) h.run += dt; if (this.still > .35) { if (ok('len', this.still)) h.len.push(r1(this.still)); if (ok('every', this.since)) h.every.push(r1(this.since)); h.stops++; if (this.turn > 2.2) h.back++; this.since = 0; } this.still = 0; this.turn = 0; this.since += dt; } else { this.still += dt; this.turn += dy; }
    }
    said(t) { if (!this.spoke && ok('say', t)) { this.spoke = true; this.h.say.push(r1(t)); } }
    voted(t) { if (ok('vote', t)) this.h.vote.push(r1(t)); }
    meeting() { this.spoke = false; this.still = 0; this.since = 0; this.turn = 0; this.last = null; }
  }
  // 여러 판을 합침. 오래된 것은 조금씩 밀려남
  function merge(a, b) { const o = fresh(); for (const k of ['sec', 'move', 'run', 'off', 'stops', 'back']) o[k] = Math.max(0, +a?.[k] || 0) + Math.max(0, +b?.[k] || 0); for (const k in LIM) { const l = [...(Array.isArray(a?.[k]) ? a[k] : []), ...(Array.isArray(b?.[k]) ? b[k] : [])].filter(v => ok(k, v)); while (l.length > KEEP) l.splice(Math.floor(Math.random() * l.length), 1); o[k] = l; } if (o.sec > 36000) for (const k of ['sec', 'move', 'run', 'off', 'stops', 'back']) o[k] *= 36000 / o.sec; return o; }
  // AI가 쓰는 모습. 모인 시간이 적으면 원래 습관을 주로 쓰고, 많아질수록 사람을 더 따라 함
  function model(h) {
    if (!h || !(h.sec > 0)) return null; const w = Math.min(.8, h.sec / 3600), cut = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (k, or) => h[k] && h[k].length >= 6 && Math.random() < w ? h[k][Math.floor(Math.random() * h[k].length)] : or;
    return { w, every: d => cut(pick('every', d), 2.5, 45), len: d => cut(pick('len', d), .35, 6), say: d => pick('say', d), vote: d => pick('vote', d), run: d => d * (1 - w) + w * cut(h.run / (h.move || 1), .03, .5), back: d => d * (1 - w) + w * cut(h.back / (h.stops || 1), .05, .7), dark: w * cut(h.off / h.sec, 0, .35) };
  }
  return { Watch, merge, model, fresh };
})();
if (typeof module !== 'undefined') module.exports = Habit;
