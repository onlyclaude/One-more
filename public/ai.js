// ai.js — AI 학생의 머리. 화면과 상관없는 계산만 하므로 나중에 서버에서도 그대로 돌릴 수 있습니다.
const AI = (() => {
  const W = typeof World !== 'undefined' ? World : require('./world.js');
  const S = .25, GW = Math.round((3 * W.OFF + W.W) / S) + 1, UP = Math.round(W.OFF / S), GH = Math.round((W.H + 2) / S), R = .27, rand = Math.random, rr = (a, b) => a + (b - a) * rand(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  // ---- 길찾기 지도: 걸을 수 있는 칸과, 벽에서 가까운 정도 ----
  const free = new Uint8Array(GW * GH), near = new Uint8Array(GW * GH);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * S, z = j * S; const q = W.roomAt(x, z); if (!q || q.kind === 'void') continue; const c = W.collide(x, z, R + .02); if (Math.hypot(c[0] - x, c[1] - z) < .012) free[j * GW + i] = 1; }
  for (let j = Math.round(37.4 / S); j < GH; j++) for (let i = Math.round(27.5 / S); i <= Math.round(28.5 / S); i++) free[j * GW + i] = 2; // 정문. 열렸을 때만 지나감
  for (let j = 1; j < GH - 1; j++) for (let i = 1; i < GW - 1; i++) { const k = j * GW + i; if (free[k]) for (const d of [1, -1, GW, -GW]) if (!free[k + d]) near[k] = 1; }
  // 계단참에서 층을 잇는 칸. 가운데 줄(u = 2)은 막아 두고, 양옆 칸끼리만 짝지음: 1층 왼쪽과 2층 오른쪽, 1층 오른쪽과 지하 왼쪽
  const link = new Map(), pairs = W.STAIRS.map(() => [[], []]); W.STAIRS.forEach((st, n) => { for (let w = 6; w <= 8; w += S) { const j = Math.round((st.door + st.s * w) / S), i = Math.round((st.x + 2) / S); for (const f of [0, 1, 2]) free[j * GW + i + f * UP] = 0; if (w < 6.5 || w > 7.6) continue; const l = j * GW + i - 1, r = j * GW + i + 1; for (const [a, b, q] of [[l, r + UP, 0], [r, l + 2 * UP, 1]]) if (free[a] && free[b]) { link.set(a, b); link.set(b, a); pairs[n][q].push([a, b]); } } });
  // 가구 틈처럼 갈 수 없는 외딴 칸은 지움
  { const seen = new Uint8Array(free.length), q = [[W.spawn.x, W.spawn.z], [3 * W.OFF + 32, 9.5]].map(([x, z]) => Math.round(z / S) * GW + Math.round(x / S)); for (const k of q) seen[k] = 1; while (q.length) { const k = q.pop(), l = link.get(k); for (const n of [k + 1, k - 1, k + GW, k - GW, l]) if (n >= 0 && free[n] === 1 && !seen[n]) { seen[n] = 1; q.push(n); } } for (let k = 0; k < free.length; k++) if (free[k] === 1 && !seen[k]) free[k] = 0; }
  const ok = (k, gate) => free[k] === 1 || (free[k] === 2 && gate);
  function nearest(x, z, gate) { const i0 = Math.round(x / S), j0 = Math.round(z / S); for (let r = 0; r < 14; r++) { let b = -1, bd = 1e9; for (let j = Math.max(0, j0 - r); j <= Math.min(GH - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(GW - 1, i0 + r); i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue; const k = j * GW + i; if (!ok(k, gate)) continue; const d = Math.hypot(i * S - x, j * S - z) + (W.roomAt(x, z) && W.sight(x, z, i * S, j * S).solid ? 5 : 0); if (d < bd) { bd = d; b = k; } } if (b >= 0 && bd < 4) return b; } return -1; }
  const lv = k => { const i = k % GW; return i >= 3 * UP - 60 ? 3 : i >= 2 * UP - 60 ? 2 : i >= UP - 60 ? 1 : 0; }, ri = i => i >= 3 * UP - 60 ? i - 3 * UP : i >= 2 * UP - 60 ? i - 2 * UP : i >= UP - 60 ? i - UP : i, DIR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  // 계단까지 가는 길은 늘 같으므로 미리 한 번만 계산해 둠. 층을 옮길 때는 찾지 않고 이 표를 따라가기만 함
  const heap = () => { const hp = [], hk = []; return { get n() { return hp.length; }, clear() { hp.length = hk.length = 0; },
    push(f, k) { let i = hp.length; hp.push(f); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hp[p] <= f) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; } hp[i] = f; hk[i] = k; },
    pop() { const r = hk[0], f = hp.pop(), k = hk.pop(), n = hp.length; if (n) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hp[c + 1] < hp[c]) c++; if (hp[c] >= f) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = f; hk[i] = k; } return r; } }; };
  const ST = Int32Array.from(DIR, d => d[0] + d[1] * GW), SX = Int32Array.from(DIR, d => d[0]);
  // 계단마다 위로 가는 길(0층과 1층 사이)과 아래로 가는 길(0층과 지하 사이)의 표가 하나씩 있음
  const FAR = 1e8, fields = W.STAIRS.flatMap((st, n) => [0, 1].map(down => {
    const D = new Float32Array(GW * GH).fill(FAR), to = new Int32Array(GW * GH).fill(-1), done = new Uint8Array(GW * GH), q = heap();
    for (const p of pairs[n][down]) for (const k of p) { D[k] = 0; q.push(0, k); }
    while (q.n) { const k = q.pop(); if (done[k]) continue; done[k] = 1; const e = D[k]; for (let i = 0; i < 8; i++) { const m = k + ST[i]; if (free[m] !== 1 || done[m] || (i > 3 && (free[k + SX[i]] !== 1 || free[k + ST[i] - SX[i]] !== 1))) continue; const g = Math.fround(e + (i > 3 ? 1.41 : 1) * (near[m] ? 1.7 : 1)); if (g < D[m]) { D[m] = g; to[m] = k; q.push(g, m); } } }
    return { down: !!down, D, to };
  }));
  const slide = (f, k) => { const o = []; for (; k >= 0; k = f.to[k]) o.push(k); return o; }; // 표를 따라 계단까지
  function ride(a, b) {
    const A = lv(a), B = lv(b); if (A === 3 || B === 3) return null; if (A && B) { let best = FAR, r = null; for (const f of fields) if (f.down === (A === 2) && f.D[a] < FAR) { const o = slide(f, a), c = link.get(o[o.length - 1]), t = ride(c, b); if (!t) continue; const n = f.D[a] + t.cost; if (n < best) { best = n; r = o.concat(t); r.cost = n; } } return r; }
    const down = A === 2 || B === 2; let f = null, best = FAR; for (const q of fields) if (q.down === down && q.D[a] + q.D[b] < best) { best = q.D[a] + q.D[b]; f = q; } if (!f) return null; const o = slide(f, a); o.push(link.get(o[o.length - 1])); const r = o.concat(slide(f, b).reverse()); r.cost = best; return r;
  }
  const spread = l => l.map(c => [c % GW * S, ((c / GW) | 0) * S]);
  // 길찾기 담당. 부탁을 줄 세워 두고 한 번에 정해진 만큼만 계산해서, 서버가 멈칫하지 않게 함
  class Planner {
    constructor() { const n = GW * GH; this.gs = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.shut = new Int32Array(n); this.stamp = 0; this.jobs = []; this.job = null; this.q = heap(); }
    begin(j) { j.a = nearest(j.x0, j.z0, j.gate); j.b = nearest(j.x1, j.z1, j.gate); this.q.clear(); if (j.a < 0 || j.b < 0) return false; if (lv(j.a) !== lv(j.b)) { let e = j.b; const tail = []; while (free[e] === 2) { tail.unshift(e); e -= GW; } const l = free[j.a] === 1 && free[e] === 1 && ride(j.a, e); if (l) { j.o = l.concat(tail); return true; } } this.stamp++; j.bi = ri(j.b % GW); j.bj = (j.b / GW) | 0; this.mark[j.a] = this.stamp; this.gs[j.a] = 0; this.from[j.a] = -1; this.q.push(0, j.a); return true; }
    // n칸까지만 살펴봄. 다 못 찾았으면 undefined, 길이 없으면 null
    run(j, n) {
      if (j.o) return smooth(spread(j.o), j.gate);
      const { gs, from, mark, shut, stamp, q } = this, G = lv(j.a) === lv(j.b) ? fields.map(f => [f.D, f.D[j.b]]).filter(f => f[1] < FAR) : [], bi = j.bi, bj = j.bj, h = k => { const dx = Math.abs(ri(k % GW) - bi), dz = Math.abs(((k / GW) | 0) - bj); let r = Math.max(dx, dz) + .41 * Math.min(dx, dz); for (const [D, e] of G) { const v = Math.abs(D[k] - e); if (v > r && D[k] < FAR) r = v; } return r * 1.25; };
      while (q.n) { if (n-- <= 0) return undefined; const k = q.pop(); if (k === j.b) { const o = []; for (let c = k; c >= 0; c = from[c]) o.push(c); return smooth(spread(o.reverse()), j.gate); } if (shut[k] === stamp) continue; shut[k] = stamp;
        const lk = link.get(k); if (lk !== undefined && (mark[lk] !== stamp || gs[k] < gs[lk])) { mark[lk] = stamp; gs[lk] = gs[k]; from[lk] = k; q.push(gs[k] + h(lk), lk); }
        for (const [dx, dz, c] of DIR) { const m = k + dx + dz * GW; if (m < 0 || m >= free.length || !ok(m, j.gate) || (dx && dz && (!ok(k + dx, j.gate) || !ok(k + dz * GW, j.gate)))) continue; const g = gs[k] + c * (near[m] ? 1.7 : 1); if (mark[m] !== stamp || g < gs[m]) { mark[m] = stamp; gs[m] = g; from[m] = k; q.push(g + h(m), m); } } }
      return null;
    }
    ask(j) { this.jobs = this.jobs.filter(q => q.who !== j.who); if (this.job && this.job.who === j.who) this.job = null; this.jobs.push(j); }
    tick(n = 300) { if (!this.job) { this.job = this.jobs.shift() || null; if (!this.job) return; if (!this.begin(this.job)) { const j = this.job; this.job = null; j.done(null); return; } } const p = this.run(this.job, n); if (p !== undefined) { const j = this.job; this.job = null; j.done(p); } }
  }
  const quick = new Planner(); function path(x0, z0, x1, z1, gate) { const j = { x0, z0, x1, z1, gate }; return quick.begin(j) ? quick.run(j, 1e9) : null; }
  const clearLine = (a, b, gate) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .12); for (let i = 1; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (!ok(Math.round(z / S) * GW + Math.round(x / S), gate)) return false; } return true; };
  function smooth(p, gate) { const o = [p[0]], n = p.length - 1; let i = 0; while (i < n) { let j = i + 1, s = 8; while (s >= 1) { const t = Math.min(n, j + s); if (t > j && t - i <= 48 && clearLine(p[i], p[t], gate)) j = t; else s >>= 1; if (j === n) break; } o.push(p[j]); i = j; } return o; }

  // ---- 방마다 살펴볼 자리 ----
  const BOXAT = new Map(); for (const b of W.BOXES) BOXAT.has(b.room) ? BOXAT.get(b.room).push(b) : BOXAT.set(b.room, [b]); // 방마다 여닫는 것들
  const POINTS = new Map(W.ROOMS.filter(r => (r.kind !== 'hall' || BOXAT.has(r.id)) && r.kind !== 'void').map(r => { const p = W.SPOTS.filter(s => W.roomAt(s[0], s[2]) === r).map(s => [s[0], s[2]]); if (r.kind === 'lobby') p.push([24.6, 33], [31, 32]); return [r.id, p]; }));

  function create(id, color, x, z, habit = null) {
    return { id, color, x, z, yaw: rr(-.5, .5), head: 0, vx: 0, vz: 0, path: null, rush: false, wind: 1, spent: false, rest: 0, pi: 0, state: 'idle', wait: rr(.6, 3.5), lookT: 0, lookAt: 0, carry: 0, torch: true, stride: 0, foot: 0, amp: 0, run: false, seen: new Map(), greet: new Map(), next: null, stuck: 0, think: 0, pause: rr(5, 14), scared: 0, gone: false,
      // 성격: 걸음 속도, 꼼꼼함, 겁, 사람을 따라다니는 정도
      habit, pace: rand() < .75 ? 2.3 : rr(1.9, 2.3), care: rr(.45, .95), fear: rand(), social: rand(), busy: false, clock: 0,
      // 귀신일 때만 씀. fake: 들고 있는 척하는 퓨즈 수
      ghost: false, dead: false, cd: 0, prey: null, hunt: 0, fake: 0, skip: new Set(), witness: null, shock: null, recall: null, scene: null, via: null, hat: false, dive: false, combed: new Set(), mind: new Map(),
      // 회의에서 말할 기억: 누구를 어디서 봤는지, 내가 어디를 지나왔는지
      saw: new Map(), trail: [], odd: null };
  }
  // 길을 부탁하고 기다림. 쫓는 중이면 새 길이 나올 때까지 가던 길로 계속 감
  const deepOf = x => W.fl(x) === 3;
  const go = (a, G, x, z, run, next) => {
    if (a.state === 'climb') return; if (next !== 'hatch') { a.via = null; if (deepOf(a.x) !== deepOf(x)) { const h = G.hatch; if (!h) return took(a, null); a.via = [x, z, run, next]; x = h.x + (deepOf(a.x) ? W.OFF : 0); z = h.z; next = 'hatch'; } }
    if (!G.plan) return took(a, path(a.x, a.z, x, z, G.gateOpen), run, next); const r = a.req = {}; if (!(a.state === 'walk' && a.path && (next === 'flee' || (next === 'stalk' && a.next === 'stalk')))) { a.path = null; a.state = 'plan'; a.wait = 20; } a.next = next;
    G.plan.ask({ who: a, x0: a.x, z0: a.z, x1: x, z1: z, gate: G.gateOpen, done: p => { if (a.req !== r || a.gone) return; a.req = null; took(a, p, run, next); } });
  };
  const took = (a, p, run, next) => { if (!p || p.length < 2) { a.state = 'idle'; a.wait = rr(.3, .8); if (p && next) { a.path = null; a.state = 'arrive'; a.next = next; } else a.next = null; return; } a.path = p; a.pi = 1; a.state = 'walk'; a.rush = !!run; a.next = next; a.stuck = 0; a.best = 1e9; };
  const look = (a, x, z, t) => { a.lookT = t; a.lookAt = [x, z]; };

  function chooseRoom(a, G) {
    let best = null, bs = -1e9; for (const [id, pts] of POINTS) { const shut = (BOXAT.get(id) || []).filter(b => !G.opened.has(b.id)).length; const r = W.ROOMS[id], low = r.f === 3; if (!pts.length && !shut && !low) continue; if (deepOf(a.x) ? !low : low && !(a.hat && (G.last || a.dive))) continue; const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, last = a.seen.get(id); let s = (low && !deepOf(a.x) ? 60 : 0) + rr(0, 9) - W.dist(cx, cz, a.x, a.z) * .42 + Math.min(3, shut) * 2.6 - (pts.length || shut ? 0 : 6); if (a.ghost && a.scene && a.clock - a.scene.t < 90 && W.dist(cx, cz, a.scene.x, a.scene.z) < 15) s -= 45; if (!a.ghost && a.odd && !a.odd.gone && W.dist(cx, cz, a.odd.x, a.odd.z) < 9) s -= 12; if (last !== undefined) s -= 40 * Math.max(.15, 1 - (a.clock - last) / 220); for (const o of G.people) if (o !== a && !o.gone && W.idAt(o.x, o.z) === id) s -= 5 - a.social * 6 - (G.fallen && !a.ghost && o !== a.odd ? 4 * a.fear : 0); if (s > bs) { bs = s; best = id; } } return best;
  }
  // ---- 귀신 ----
  // 귀신이 아는 범위에서 상대가 혼자인지: 근처에서 볼 수 있는 다른 사람이 없어야 함
  const alone = (a, o, G) => !W.stairAt(o.x, o.z) && !W.stairAt(a.x, a.z) && !G.people.some(c => c !== a && c !== o && !c.gone && ((Math.hypot(c.x - o.x, c.z - o.z) < 13 && !W.sight(c.x, c.z, o.x, o.z).solid) || (Math.hypot(c.x - a.x, c.z - a.z) < 13 && !W.sight(c.x, c.z, a.x, a.z).solid)));
  function drop(a, cd) { a.prey = null; a.req = null; a.torch = true; a.cd = cd; if (a.state !== 'strike') { a.path = null; a.state = 'idle'; a.wait = rr(.1, .8); } }
  function stalk(a, G) { // 먹잇감을 고르고 따라감
    const p = a.prey;
    if (p) {
      const d = Math.hypot(p.x - a.x, p.z - a.z), solo = alone(a, p, G); if (p.gone || a.hunt > 14 || (!solo && rand() < .22)) return drop(a, rr(6, 15));
      a.torch = !(d < 4.5 && solo); // 덮치기 직전에는 손전등을 끔
      if (d < 1.3 && solo && !W.sight(a.x, a.z, p.x, p.z).solid) { a.path = null; a.req = null; a.state = 'strike'; a.wait = .5; a.next = null; return; }
      if (a.clock - (a.chase || 0) > .7 && !a.req) { a.chase = a.clock; go(a, G, p.x, p.z, d > 7 || (d < 3.5 && solo), 'stalk'); }
    } else if (rand() < .07) {
      const c = G.people.filter(o => o !== a && !o.gone && Math.hypot(o.x - a.x, o.z - a.z) < 24 && alone(a, o, G)).sort((x, y) => Math.hypot(x.x - a.x, x.z - a.z) - x.carry * 5 - Math.hypot(y.x - a.x, y.z - a.z) + y.carry * 5)[0];
      if (c) { a.prey = c; a.hunt = 0; a.chase = -9; } else a.cd = rr(2, 6);
    }
  }
  function strike(a, dt, G) {
    const p = a.prey; if (!p) { a.state = 'idle'; return; } look(a, p.x, p.z, .4); if (a.wait > 0) return;
    const hit = !p.gone && Math.hypot(p.x - a.x, p.z - a.z) < 1.8 && !W.sight(a.x, a.z, p.x, p.z).solid; a.state = 'idle'; drop(a, hit ? G.cooldown : 11);
    if (!hit) { a.wait = rr(.3, .9); return; }
    G.on('kill', a, p); a.wait = rr(.4, 1); a.scene = { x: p.x, z: p.z, t: a.clock }; { const far = [...POINTS.keys()].map(k => W.ROOMS[k]).filter(r => { const d = W.dist((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, a.x, a.z); return d > 12 && d < 36 && POINTS.get(r.id).length; }), r = far[Math.floor(rand() * far.length)], q = r && POINTS.get(r.id)[0]; if (q) { a.room = r.id; a.todo = []; a.box = null; go(a, G, q[0], q[1], rand() < .5, 'search'); } }
  }
  // 신고한 뒤 모두 현관에 다시 모였을 때
  function regroup(a, x, z, cx, cz, cd) { Object.assign(a, { x, z, yaw: Math.atan2(cx - x, -(cz - z)), head: 0, vx: 0, vz: 0, path: null, req: null, via: null, rush: false, wind: 1, spent: false, rest: 0, next: null, state: 'idle', wait: rr(.3, 3.2), hold: 0, scared: 0, follow: null, goal: null, prey: null, torch: true, shock: null, recall: null, scene: null, lookT: 0, sweep: 0 }); if (a.ghost) a.cd = cd; }

  function decide(a, G) {
    if (G.gateOpen && a.ghost) { if (Math.hypot(a.x - 28, a.z - 33) < 2.5) { look(a, 28, 38, 3); a.wait = 3; return; } return go(a, G, 28 + rr(-1.5, 1.5), 32.6, false, 'rest'); }
    if (G.gateOpen) return go(a, G, 28, 39.4, rand() < .75, 'exit');
    if (a.recall && !a.ghost) { const q = a.recall; a.recall = null; if (W.dist(q.x, q.z, a.x, a.z) < 60) return go(a, G, q.x + rr(-1, 1), q.z + rr(-1, 1), true, 'rest'); }
    const left = G.need - G.placed, held = G.people.reduce((n, p) => n + (p.gone ? 0 : p.carry), 0);
    const have = a.ghost ? a.fake : a.carry; if (have && (have >= G.maxCarry || held >= left || G.last || rand() < .4)) return go(a, G, W.PANEL.x - rr(.5, 1.1), W.PANEL.z + rr(-.45, .3), rand() < .3, 'panel');
    // 지하 2층: 볼일이 끝났으면 올라오고, 마지막 퓨즈가 거기 있으면 입구를 찾아 지하 1층 구석을 살핌
    const h = G.hatch; if (h && deepOf(a.x) && !G.deepLeft) { a.dive = false; return go(a, G, h.x, h.z, rand() < .4, 'rest'); }
    if (h && G.last && !a.hat) { const l = W.HATCH.filter((q, i) => !a.combed.has(i)); if (!l.length) { a.combed.clear(); a.wait = .2; return; } const q = l.map(q => [W.dist(a.x, a.z, q[0], q[1]) + rr(0, 7), q]).sort((x, y) => x[0] - y[0])[0][1]; return go(a, G, q[0], q[1], rand() < .3, 'comb'); }
    if (rand() < .05 + a.social * .1) { const o = G.people.filter(p => p !== a && !p.gone && Math.hypot(p.x - a.x, p.z - a.z) < 14).sort(() => rand() - .5)[0]; if (o) { a.follow = { who: o, t: rr(4, 10) }; return go(a, G, o.x, o.z, false, 'follow'); } }
    const id = chooseRoom(a, G), pts = POINTS.get(id).slice().sort(() => rand() - .5), n = 1 + (rand() < a.care ? 1 : 0), r = W.ROOMS[id]; a.room = id; const shut = (BOXAT.get(id) || []).filter(b => !G.opened.has(b.id)).map(b => [Math.hypot(b.sx - a.x, b.sz - a.z) + rr(0, 3), b]).sort((p, q) => p[0] - q[0]).map(p => p[1]).slice(0, 1 + (rand() < .85 ? 1 : 0) + (rand() < a.care ? 1 : 0) + (rand() < a.care * .6 ? 1 : 0)); a.todo = shut.length ? shut.map(b => [b.sx, b.sz, b]) : pts.slice(0, n); const fl = STAND.get(id); if (fl && rand() < (shut.length ? .3 : .55 + a.care * .4)) a.todo.push(fl[Math.floor(rand() * fl.length)]); // 퓨즈가 아무 데나 있을 수 있으니 방 안을 더 둘러봄
    if (!a.todo.length) a.todo.push([(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]);
    const p = a.todo.shift(); a.box = p[2] || null; go(a, G, p[0], p[1], rand() < (a.habit ? a.habit.run(.16) : .16), 'search');
  }
  function arrive(a, G) {
    const n = a.next; a.next = null; a.state = 'idle'; a.rush = false;
    if (n === 'exit') { a.gone = true; return; }
    if (n === 'hatch') { const h = G.hatch; if (!h) return; a.state = 'climb'; a.wait = h.open ? .5 : 1.5; G.on('lid', a); return; }
    if (n === 'comb') { a.wait = rr(.3, .8); a.sweep = a.wait; W.HATCH.forEach((q, i) => { if (Math.hypot(q[0] - a.x, q[1] - a.z) < 1.5) a.combed.add(i); }); return; }
    if (n === 'panel') { if (a.carry || a.fake) { a.state = 'put'; a.wait = .7; look(a, W.PANEL.x, W.PANEL.z, 3); } else a.wait = rr(.4, 1.2); return; }
    if (n === 'fuse') { const f = a.goal; if (f && !f.got && Math.hypot(f.x - a.x, f.z - a.z) < 1.9) { a.state = 'pick'; a.wait = rr(.35, .8); look(a, f.x, f.z, 1.5); } else { a.wait = rr(.6, 1.6); a.sweep = rr(.8, 1.6); } return; }
    if (n === 'follow') { const f = a.follow; if (f && f.t > 0 && !f.who.gone) { look(a, f.who.x, f.who.z, 1); a.wait = rr(.3, .8); a.state = 'tail'; } else a.wait = rr(.5, 1.5); return; }
    if (n === 'search' && a.box && !G.opened.has(a.box.id) && Math.hypot(a.box.cx - a.x, a.box.cz - a.z) < 1.5) { a.state = 'open'; a.wait = rr(.35, .85); look(a, a.box.cx, a.box.cz, 1.8); return; }
    if (n === 'search') { if (!a.ghost && !a.dim && a.carry < G.maxCarry && rand() < (deepOf(a.x) ? .55 : .1) + a.care * .35) a.dim = rr(1, 1.6); a.wait = rr(.7, 1.6) + a.care * .7; a.sweep = a.wait; a.state = 'search'; return; }
    a.wait = rr(.4, 1.4);
  }
  // ---- 퓨즈 자리 ---- 판마다 새로 고름. 손이 닿는 책상 위나 바닥 아무 데나, 지난 판에 나온 방은 빼고
  const STAND = new Map(), TOPS = new Map(); { const put = (m, r, v) => m.has(r) ? m.get(r).push(v) : m.set(r, [v]);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i, x = i * S, z = j * S; if (free[k] !== 1 || near[k]) continue; const r = W.roomAt(x, z); if (r && !['hall', 'void', 'stairs', 'lobby', 'yard'].includes(r.kind) && W.clearAt(x, .02, z)) put(STAND, r.id, [x, z]); }
    for (const p of W.tops) { const k = nearest(p[0], p[2], false); if (k < 0) continue; const x = k % GW * S, z = ((k / GW) | 0) * S; if (Math.hypot(x - p[0], z - p[2]) < 1.15 && !W.sight(x, z, p[0], p[2]).solid) put(TOPS, W.roomAt(p[0], p[2]).id, p); } }
  function pickFuses(n, last = [], random = Math.random) { n--; // 하나는 언제나 지하 2층. 대부분은 사물함이나 서랍 속에, 한두 개만 밖에
    const mix = l => l.map(v => [random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]), any = l => l[Math.floor(random() * l.length)], ids = mix([...BOXAT.keys()].filter(id => W.ROOMS[id].kind !== 'lobby')), want = [0, 0, random() < .3 ? 3 : 2, 1], o = []; want[0] = Math.floor((n - want[2]) / 2 + random()); want[1] = n - want[2] - want[0]; let bare = random() < .5 ? 1 : 2;
    for (const skip of [last, []]) for (const id of ids) { const f = W.ROOMS[id].f; if (!want[f] || skip.includes(id) || o.some(q => q.room === id)) continue; want[f]--; const g = STAND.get(id), t = TOPS.get(id);
      if (bare && t && f < 3) { bare--; const low = g && random() < .3, p = low ? any(g) : any(t); o.push({ x: p[0], y: low ? .01 : p[1], z: low ? p[1] : p[2], a: random() * 6.28, room: id }); }
      else { const b = any(BOXAT.get(id)); o.push({ x: b.f[0], y: b.f[1], z: b.f[2], a: b.a + (random() - .5) * .5, room: id, box: b.id }); } }
    return o;
  }
  // ---- 숨 ---- 7초쯤 달리면 숨이 차고, 다 쓰면 어느 정도 돌아올 때까지 걷기만 함. 사람, AI, 귀신이 모두 같음
  function breathe(o, want, moving, dt) {
    const run = !!(want && !o.spent); if (run) { o.wind -= dt / (o.lung || 7); o.rest = .8; if (o.wind <= 0) { o.wind = 0; o.spent = true; } } else if ((o.rest -= dt) <= 0) { o.wind = Math.min(1, o.wind + dt / (moving ? 12 : 8)); if (o.wind > .35) o.spent = false; } return run;
  }
  const inView = (a, x, z, dist, cos) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d > dist) return false; const h = a.yaw + a.head; return d < 1 || (dx * Math.sin(h) - dz * Math.cos(h)) / d > cos; };

  // G: {fuses, people, need, placed, maxCarry, gateOpen, app, on(event, agent, data)}
  function step(a, dt, G) {
    if (a.gone) return; a.clock += dt; a.wait -= dt; if (a.ghost) { a.cd -= dt; if (a.prey) a.hunt += dt; }
    if (a.shock && (a.shock.t -= dt) <= 0) { const b = a.shock.b; a.shock = null; if (!G.gateOpen && G.bodies.includes(b)) return G.on('report', a, b); } if (a.follow) a.follow.t -= dt;
    // 몇 분의 1초마다 주위를 살핌
    if ((a.think -= dt) <= 0) {
      a.think = rr(.18, .4);
      if (!a.ghost && !a.shock && !G.gateOpen) for (const b of G.bodies) if (inView(a, b.x, b.z, 8, .1) && !W.hidden(a.x, a.z, b.x, b.z)) { a.shock = { b, t: rr(.7, 1.5) }; a.hold = 2; look(a, b.x, b.z, 2); break; }
      if (a.ghost && !G.gateOpen && a.cd <= 0 && a.state !== 'strike') stalk(a, G);
      const h = G.hatch, lowF = W.fl(a.x); if (h && !a.hat && (lowF === 3 || (lowF === 2 && inView(a, h.x, h.z, h.open ? 14 : 6.5, .1) && !W.sight(a.x, a.z, h.x, h.z).solid))) { a.hat = true; a.dive = rand() < .65; } if (h && G.last && lowF === 2 && !a.hat) W.HATCH.forEach((q, i) => { if (!a.combed.has(i) && inView(a, q[0], q[1], 5, .2) && !W.sight(a.x, a.z, q[0], q[1]).solid) a.combed.add(i); });
      if (lowF === 3 && !a.ghost && W.idAt(a.x, a.z) !== a.den) { a.den = W.idAt(a.x, a.z); if (G.deepLeft && !a.dim && a.carry < G.maxCarry && !a.prey && rand() < .5 + a.care * .4) a.dim = rr(.8, 1.4); }
      if (G.last && !a.heard) { a.heard = true; if (a.next === 'search' || a.next === 'follow' || a.state === 'search' || a.state === 'tail') { a.path = null; a.next = null; a.todo = null; a.box = null; a.follow = null; a.state = 'idle'; a.wait = rr(.3, 1.4); } }
      const id = W.idAt(a.x, a.z), tr = a.trail[a.trail.length - 1]; if (!tr || tr.id !== id) { a.trail.push({ id, t0: a.clock, t1: a.clock }); if (a.trail.length > 14) a.trail.shift(); } else tr.t1 = a.clock;
      for (const o of G.people) if (o !== a && !o.gone && inView(a, o.x, o.z, 15, .15) && !W.hidden(a.x, a.z, o.x, o.z)) { const q = a.saw.get(o), oid = W.idAt(o.x, o.z); a.saw.set(o, { id: oid, t: a.clock, since: q && a.clock - q.t < 4 ? q.since : a.clock, was: q && q.id !== oid ? { id: q.id, t: q.t } : q && q.was }); if (o.ghost && !a.ghost && !a.odd && Math.hypot(o.x - a.x, o.z - a.z) < 8 && rand() < .006 + a.care * .008) a.odd = o; }
      const hunting = a.prey ||  a.next === 'fuse' || a.state === 'pick' || a.state === 'put';
      if (!hunting && (a.ghost ? a.fake : a.carry) < G.maxCarry && !G.gateOpen && !a.scared) for (const f of G.fuses) if (!f.got && !f.hid && !a.skip.has(f) && inView(a, f.x, f.z, 6.5, .25) && !W.sight(a.x, a.z, f.x, f.z).solid && W.idAt(f.x, f.z) === id && rand() < (.35 + a.care * .45) * (a.ghost ? .5 : 1)) { a.goal = f; go(a, G, f.x, f.z, false, 'fuse'); break; }
      // 사람을 만나면 쳐다봄
      for (const o of G.people) { if (o === a || o.gone) continue; const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < 4.2 && a.clock - (a.greet.get(o) ?? -99) > 16 && inView(a, o.x, o.z, 4.2, .2) && !W.sight(a.x, a.z, o.x, o.z).solid) { a.greet.set(o, a.clock); look(a, o.x, o.z, rr(.6, 1.8)); if (a.state === 'walk' && !a.run && rand() < .28) a.hold = rr(.4, 1.3); break; } }
      // 없는 색을 보면 굳었다가 달아남
      if (G.app && !a.scared && !a.prey && inView(a, G.app.x, G.app.z, 13, .5) && !W.hidden(a.x, a.z, G.app.x, G.app.z)) { a.scared = 1; a.spook = { id: W.idAt(G.app.x, G.app.z), t: a.clock }; a.hold = rr(.5, 1.3); look(a, G.app.x, G.app.z, a.hold + .4); }
      if (G.gateOpen && a.next !== 'exit' && a.next !== 'hatch' && a.state !== 'arrive' && a.state !== 'climb' && !a.ghost) { a.state = 'idle'; if (a.wait > 1.5) a.wait = rr(.2, 1.5); if (a.path) { a.path = null; a.wait = rr(.1, 1.2); } }
    }
    if (a.dim > 0) { a.torch = false; if ((a.dim -= dt) <= 0) { a.dim = 0; a.torch = true; const f = !G.gateOpen && G.fuses.find(f => f.hid && !f.got && f.box !== undefined && !G.opened.has(f.box) && Math.hypot(W.BOXES[f.box].cx - a.x, W.BOXES[f.box].cz - a.z) < (deepOf(a.x) ? 14 : 6) && W.fl(f.x) === W.fl(a.x) && (s => !s.solid && !s.win)(W.sight(a.x, a.z, W.BOXES[f.box].sx, W.BOXES[f.box].sz))); if (f && a.state !== 'pick' && a.state !== 'put') { const b = W.BOXES[f.box]; a.box = b; a.todo = a.todo || []; go(a, G, b.sx, b.sz, false, 'search'); } } }
    // 의심하는 사람과 단둘이 되면 자리를 피함
    if (a.odd && !a.ghost && !a.scared && !G.gateOpen && a.clock - (a.shy || -99) > 12 && a.state !== 'put' && a.state !== 'pick') { const o = a.odd, d = Math.hypot(o.x - a.x, o.z - a.z); if (!o.gone && d < 5.5 && a.saw.get(o) && a.clock - a.saw.get(o).t < 1.5 && !G.people.some(c => c !== a && c !== o && !c.gone && Math.hypot(c.x - a.x, c.z - a.z) < 9)) { a.shy = a.clock; const pal = G.people.filter(c => c !== a && c !== o && !c.gone && W.fl(c.x) === W.fl(a.x)).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (pal) go(a, G, pal.x, pal.z, true, 'rest'); } }
    if (a.scared === 1 && !(a.hold > 0)) { a.scared = 2; a.calm = rr(5, 9); if (a.fear > .35 && !G.gateOpen && a.state !== 'put') { a.next = null; const far = [...POINTS.keys()].map(k => W.ROOMS[k]).map(r => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]).filter(p => { const d = W.dist(p[0], p[1], a.x, a.z); return d > 9 && d < 28; }), g = a.recall, away = g ? far.filter(p => W.dist(p[0], p[1], g.x, g.z) > 11) : far, l = away.length ? away : far, p = l[Math.floor(rand() * l.length)]; if (p) go(a, G, p[0], p[1], true, 'rest'); } }
    if (a.scared === 2 && (a.calm -= dt) < 0) a.scared = 0;
    let mvx = 0, mvz = 0, face = null; a.run = breathe(a, a.rush && a.state === 'walk' && !!a.path && !(a.hold > 0), a.amp > .3, dt);
    if (a.hold > 0) a.hold -= dt;
    else if (a.state === 'walk' && a.path) {
      while (a.pi < a.path.length - 1 && W.fl(a.path[a.pi][0]) !== W.fl(a.x) && W.fl(a.path[a.pi - 1][0]) !== W.fl(a.x)) { a.pi++; a.best = 1e9; a.stuck = 0; }
      const p = a.path[a.pi], dx = W.rx(p[0]) - W.rx(a.x), dz = p[1] - a.z, d = Math.hypot(dx, dz), last = a.pi === a.path.length - 1, reach = last ? (a.next === 'fuse' ? 1.2 : a.next === 'search' || a.next === 'hatch' ? .5 : .22) : .3;
      if ((d < reach && W.fl(p[0]) === W.fl(a.x)) || (last && a.next === 'fuse' && a.goal && Math.hypot(a.goal.x - a.x, a.goal.z - a.z) < 1.3)) { if (last) { a.path = null; arrive(a, G); } else { a.pi++; a.best = 1e9; a.stuck = 0; } }
      else {
        const sway = Math.sin(a.clock * 1.1 + a.id * 2) * .09, want = Math.atan2(dx, -dz) + (d > 1.5 ? sway : 0); face = want; const off = Math.abs(wrap(want - a.yaw)), sp = (a.run ? 4.3 : a.pace) * (off > 1 ? .25 : off > .5 ? .65 : 1) * (last && d < .8 ? .6 : 1);
        mvx = Math.sin(want) * sp; mvz = -Math.cos(want) * sp;
        if (d < a.best - .05) { a.best = d; a.stuck = 0; } else if ((a.stuck += dt) > 1.1) { const n = a.next, e = a.path[a.path.length - 1]; a.stuck = 0; if (rand() < .3) { a.path = null; a.state = 'idle'; a.wait = rr(.3, 1); } else go(a, G, e[0], e[1], a.rush, n); }
        // 걷다가 문득 멈추거나 뒤를 돌아봄
        if ((a.pause -= dt) < 0) { const H = a.habit; a.pause = H ? H.every(rr(6, 20)) : rr(6, 20); if (!a.run && a.next !== 'fuse') { a.hold = H ? H.len(rr(.35, 1.5)) : rr(.35, 1.5); if (H && !a.prey && rand() < .25) a.torch = !(rand() < H.dark); if (rand() < (H ? H.back(.3 + a.fear * .3) : .3 + a.fear * .3)) look(a, a.x - Math.sin(a.yaw) * 5, a.z + Math.cos(a.yaw) * 5, a.hold + .2); else if (rand() < .4) a.sweep = a.hold; } }
      }
    } else if (a.state === 'plan') { if (a.wait < 0) { a.req = null; a.state = 'idle'; a.wait = .2; } }
    else if (a.state === 'arrive') arrive(a, G);
    else if (a.state === 'climb') { if (a.wait < 0) { a.state = 'idle'; a.wait = .2; const v = a.via; a.via = null; G.on('hop', a); if (v) go(a, G, ...v); } }
    else if (a.state === 'strike') strike(a, dt, G);
    else if (a.state === 'pick') { if (a.wait < 0) { if (a.ghost) { if (a.goal) a.skip.add(a.goal); a.fake++; } /* 줍는 척만 함 */ else if (a.goal && !a.goal.got && a.carry < G.maxCarry) { a.goal.got = true; a.carry++; G.on('pick', a); } a.goal = null; a.state = 'idle'; a.wait = rr(.2, .9); } }
    else if (a.state === 'put') { if (a.wait < 0) { if (a.fake) { a.fake--; a.wait = .7; } else if (a.carry && G.placed < G.need) { a.carry--; G.on('put', a); a.wait = .7; } if (!a.carry && !a.fake) { a.state = 'idle'; a.wait = rr(.3, 1.4); } } }
    else if (a.state === 'open') { if (a.wait < 0) { if (a.box) G.on('open', a, a.box); a.box = null; a.state = 'search'; a.wait = rr(.6, 1.2); } }
    else if (a.state === 'search') { if (a.wait < 0) { a.seen.set(a.room, a.clock); if (a.todo && a.todo.length) { const p = a.todo.shift(); a.box = p[2] || null; go(a, G, p[0], p[1], false, 'search'); } else { a.state = 'idle'; a.wait = rand() < .2 ? rr(.6, 2.2) : rr(0, .4); } } }
    else if (a.state === 'tail') { const f = a.follow; if (!f || f.t < 0 || f.who.gone) { a.follow = null; a.state = 'idle'; a.wait = 0; } else if (a.wait < 0) { const d = Math.hypot(f.who.x - a.x, f.who.z - a.z); if (d > 2.4) { const k = 1.5 / d; go(a, G, f.who.x + (a.x - f.who.x) * k, f.who.z + (a.z - f.who.z) * k, d > 7, 'follow'); } else { look(a, f.who.x, f.who.z, 1); a.wait = .4; } } }
    else if (a.wait < 0) decide(a, G);

    // 몸과 고개 돌리기
    let headWant = 0; if (a.lookT > 0) { a.lookT -= dt; const w = wrap(Math.atan2(a.lookAt[0] - a.x, -(a.lookAt[1] - a.z)) - a.yaw); headWant = Math.max(-1.25, Math.min(1.25, w)); if (Math.abs(w) > 1 && !face) face = a.yaw + w; } else if (a.sweep > 0) { a.sweep -= dt; headWant = Math.sin(a.clock * 2.3 + a.id) * 1.05; }
    a.head += (headWant - a.head) * (1 - Math.exp(-dt * 7));
    if (face !== null) { const w = wrap(face - a.yaw), m = (a.run ? 7 : 4.6) * dt; a.yaw += Math.max(-m, Math.min(m, w * Math.min(1, dt * 9))); }
    const q = 1 - Math.exp(-dt * 8); a.vx += (mvx - a.vx) * q; a.vz += (mvz - a.vz) * q;
    // 서로 겹치지 않게 비켜 줌
    let px = 0, pz = 0; for (const o of G.people) { if (o === a || o.gone) continue; const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < .75 && d > .001) { const f = (.75 - d) * 3.2; px += dx / d * f - dz / d * f * .5; pz += dz / d * f + dx / d * f * .5; } }
    for (const o of G.solids || []) { if (W.fl(o.x) !== W.fl(a.x)) continue; const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < .72 && d > .001) { px += dx / d * (.72 - d) * 6; pz += dz / d * (.72 - d) * 6; } }
    if (a.wary && !a.ghost) for (const o of a.wary) { const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz); if (d < 1 && d > .001) { const f = (1 - d) * 4.5; px += dx / d * f - dz / d * f * .7; pz += dz / d * f + dx / d * f * .7; } } // 눈에 띈 덫은 비켜 감
    const [x, z] = W.move(a.x, a.z, (a.vx + px) * dt, (a.vz + pz) * dt, R, G.gateOpen), mv = Math.hypot(W.rx(x) - W.rx(a.x), z - a.z); a.x = x; a.z = z;
    a.stride += mv * (a.run ? .775 : .975); a.amp += (Math.min(1, mv / dt / 2) - a.amp) * (1 - Math.exp(-dt * 9)); const ft = Math.floor(a.stride + .25); if (ft !== a.foot) { a.foot = ft; if (a.amp > .25) G.on('step', a); }
  }
  return { go, deepOf, Planner, pickFuses, breathe, create, step, regroup, inView, path, clearLine, free, S, GW, GH };
})();
if (typeof module !== 'undefined') module.exports = AI;
