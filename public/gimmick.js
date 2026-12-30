// gimmick.js — 학교 곳곳의 이상한 것들. 소녀상처럼 대부분 보고 있지 않을 때만 움직입니다.
// 소리도 없고 게임 규칙에도 영향이 없습니다. 이 화면에서만 계산하므로 사람마다 다르게 보입니다.
const Gimmick = (() => {
  const W = World, F1 = W.OFF, B1 = 2 * W.OFF, B2 = 3 * W.OFF, D = W.DEEP, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + (b - a) * Math.random();
  let v = null, S = null, people = 6;
  // 지금 눈에 들어오는지: 시야 안에 있고, 벽에 가리지 않고, 너무 멀지 않음
  const facing = (x, z) => { const dx = W.rx(x) - W.rx(v.x), dz = z - v.z, d = Math.hypot(dx, dz) || .01; return { d, c: (dx * Math.sin(v.yaw) - dz * Math.cos(v.yaw)) / d }; };
  const seen = (x, z, far = 24) => { if (W.fl(x) !== W.fl(v.x)) return false; const q = facing(x, z); if (q.d >= far || (q.d > .9 && q.c <= v.cos)) return false; const k = Math.max(0, q.d - .45) / q.d; return !W.hidden(v.x, v.z, v.x + (x - v.x) * k, v.z + (z - v.z) * k); };
  const toMe = (x, z) => Math.atan2(W.rx(v.x) - W.rx(x), v.z - z), inside = r => v.x >= r.x0 && v.x < r.x1 && v.z >= r.z0 && v.z < r.z1, room = n => W.ROOMS.find(r => r.name === n);
  const R = { lab: room('생물실'), dance: room('무용실'), gym: room('강당'), council: room('학생회실'), zero: room('0반') };
  // 인체 모형이 서는 자리. 보지 않을 때마다 다음 자리로 옮김
  const DOLL = [[34.9, 7.2], [33, 6.9], [29.6, 3.8], [27.3, 6.8], [26, 7.35], [26.8, 9.6], [30.4, 10.4], [22.2, 9.2]].map(([x, z]) => [x + F1, z]);
  const MEN = [[23.4, 22.6], [24.6, 24.8], [19.4, 25.2], [16.4, 22.8], [13.6, 23.2]].map(([x, z]) => [x + B1, z]);

  function reset(n = 6) {
    people = n; S = {
      deep: null, doll: { i: 0, a: -2.3 + Math.PI, head: 0, unseen: 0, was: false },
      men: MEN.map(([x, z], i) => ({ x, z, a: rnd(0, 6.28), head: 0, home: [x, z], path: null, pi: 0, ask: rnd(0, 1), gap: 1.7 + i * .55, still: 0 })),
      chairs: W.CHAIRS.map(([x, z]) => ({ x, z, a: Math.PI / 2 })), chairSeen: false,
      ball: { x: F1 + 48, z: 32, home: [F1 + 48, 32], roll: 0, dir: 0, go: null, unseen: 0, done: false },
      board: { i: 0, was: false, unseen: 0 }, locker: { o: 0, want: 0, hold: 0 },
      out: { x: 57.3, z: 15, side: 1, on: false, unseen: 0 }, mirror: { t: 0, away: 0, k: 0, lag: [], turned: false }, feet: { l: [], x: 0, z: 0, n: 0, d: 0 }, blink: 0 };
  }

  // 지하 마네킹: 불을 비추며 보고 있으면 멈추고, 아니면 다가옴
  function men(dt) {
    const down = W.fl(v.x) === 2; for (const m of S.men) {
      const vis = seen(m.x, m.z, 22), q = facing(m.x, m.z);
      if (vis && v.torch) { m.still = .5; continue; } if ((m.still -= dt) > 0) continue;
      if (!down) { if (m.x !== m.home[0]) { [m.x, m.z] = m.home; m.path = null; } continue; }
      const w = toMe(m.x, m.z); if (q.d < 14) m.head += (Math.max(-1.1, Math.min(1.1, wrap(w - m.a))) - m.head) * Math.min(1, dt * 5);
      if (q.d < .7) { const a = w + Math.PI, c = W.move(m.x, m.z, Math.sin(a) * dt * 2, Math.cos(a) * dt * 2, .25); [m.x, m.z] = c; continue; }
      if (q.d < m.gap && !W.sight(m.x, m.z, v.x, v.z).solid) { m.a += wrap(w - m.a) * Math.min(1, dt * 6); m.path = null; continue; }
      if ((m.ask -= dt) < 0) { m.ask = rnd(1.4, 2.4); m.path = q.d < 34 ? AI.path(m.x, m.z, v.x, v.z, false) : null; m.pi = 1; }
      if (!m.path || m.pi >= m.path.length) continue; const p = m.path[m.pi]; if (W.fl(p[0]) !== 2) { m.path = null; continue; }
      const dx = p[0] - m.x, dz = p[1] - m.z, d = Math.hypot(dx, dz); if (d < .25) { m.pi++; continue; } const s = Math.min(d, 1.15 * dt); m.a += wrap(Math.atan2(dx, dz) - m.a) * Math.min(1, dt * 7);
      const x = m.x + dx / d * s, z = m.z + dz / d * s; if (S.men.some(o => o !== m && Math.hypot(o.x - x, o.z - z) < .55 && Math.hypot(o.x - v.x, o.z - v.z) < q.d)) continue; m.x = x; m.z = z;
    }
  }
  function doll(dt) { const D = S.doll, [x, z] = DOLL[D.i], vis = seen(x, z); if (vis) { D.was = true; D.unseen = 0; return; } D.unseen += dt; if (!D.was || D.unseen < 1.6) return; if (W.fl(v.x) !== 1 && D.unseen < 12) return;
    let n = (D.i + 1) % DOLL.length; const [X, Z] = DOLL[n]; if (seen(X, Z) || (W.fl(v.x) === 1 && Math.hypot(X - v.x, Z - v.z) < 1.4)) return; D.i = n; D.a = n ? toMe(X, Z) : -2.3 + Math.PI; D.was = false; D.unseen = 0; }
  function chairs() { if (Math.hypot(W.rx(v.x) - 25, v.z - 34) > 16 || W.fl(v.x) !== 2) return; for (const c of S.chairs) if (!seen(c.x, c.z)) c.a = toMe(c.x, c.z); }
  function ball(dt) { const b = S.ball, vis = seen(b.x, b.z);
    if (b.go) { const d = b.go - (b.leg ? b.x : b.z), s = Math.sign(d) * Math.min(Math.abs(d), Math.max(.35, Math.min(2.2, Math.abs(d) * .9)) * dt); if (b.leg) b.x += s; else b.z += s; b.roll += s / .12; b.dir = b.leg ? 1 : 0; if (Math.abs(d) < .02) { if (b.leg) { b.go = null; b.done = true; } else { b.leg = true; const t = v.x + Math.sign(b.x - v.x) * 1.5; b.go = Math.max(F1 + 40, Math.min(F1 + 54, t)); } } return; }
    if (b.done) { b.unseen = vis ? 0 : b.unseen + dt; if (b.unseen > 9) Object.assign(b, { x: b.home[0], z: b.home[1], done: false, unseen: -25, leg: false }); return; }
    if ((b.unseen = Math.min(0, b.unseen + dt)) < 0) return; if (W.fl(v.x) === 1 && v.z > 27 && v.z < 30 && Math.abs(v.x - b.x) < 8 && Math.abs(v.x - b.x) > 2.6) { b.go = 28.7; b.leg = false; } }
  // 학생회실 화이트보드: 볼 때마다 글이 바뀜
  function board(dt) { const b = S.board, vis = seen(F1 + 13, 37.6, 9); if (vis) { b.was = true; b.unseen = 0; } else if (b.was && (b.unseen += dt) > .8) { b.i++; b.was = false; } }
  const note = () => { const n = Math.max(0, Math.min(5, people - 4)), l = [n, Math.min(5, n + 1), 6, 7, 8, 9]; return l[Math.min(S.board.i, 1) + (S.board.i > 1 ? 1 + (S.board.i - 2) % 4 : 0)]; };
  // 남쪽 복도의 사물함: 보지 않을 때 조금씩 열리고, 불을 비추면 천천히 닫힘
  function locker(dt) { const l = S.locker, x = 13.4, z = 27.8, vis = seen(x, z, 16), q = facing(x, z); if (!vis) l.want = Math.min(1, l.want + dt * .12); else if (v.torch && q.c > .95 && q.d < 7) { if ((l.hold += dt) > .5) l.want = Math.max(0, l.want - dt * .55); } else l.hold = 0; l.o += (l.want - l.o) * Math.min(1, dt * 4); }
  // 창밖에 서 있는 사람: 1층 바깥쪽 교실에 있으면, 보지 않는 사이에 가까운 창문 앞으로 옴
  function outside(dt) { const o = S.out, f = W.fl(v.x), edge = f === 0 && (v.x > 46.3 ? 1 : v.x < 9.7 ? -1 : 0); if (o.on && seen(o.x < 0 ? .4 : 55.6, o.z)) { o.unseen = 0; return; } o.unseen += dt; if (!edge) { if (o.unseen > 3) o.on = false; return; } if (o.unseen < 2.2 || v.z > 29.4 && edge < 0) return; o.on = true; o.side = edge; o.x = edge > 0 ? 57.0 : -1.0; o.z = Math.max(1.6, Math.min(36.2, v.z + (Math.random() < .5 ? -1 : 1) * rnd(.6, 2.4))); o.unseen = 0; }
  // 무용실 거울: 비친 내가 조금 늦게 따라 하고, 오래 보면 이쪽을 향해 손을 뻗음
  function mirror(dt) { const m = S.mirror; if (!inside(R.dance)) { m.t = 0; m.lag.length = 0; return; } m.lag.push([v.time, v.x, v.z, v.yaw]); while (m.lag.length > 2 && v.time - m.lag[1][0] > .55) m.lag.shift(); const look = Math.sin(v.yaw) < -.35; if (look) { m.t += dt; if (m.away > 1) { m.turned = Math.random() < .55; m.t = 0; } m.away = 0; } else m.away += dt; m.k += ((m.t > 3.2 ? 1 : 0) - m.k) * Math.min(1, dt * (m.t > 3.2 ? 1.4 : 9)); }
  // 지하에서는 내 뒤로 다른 사람의 젖은 발자국이 따라옴
  function feet() { const f = S.feet; if (W.fl(v.x) !== 2 || W.stairAt(v.x, v.z)) { f.l.length = 0; f.d = 0; f.x = v.x; f.z = v.z; return; } const dx = v.x - f.x, dz = v.z - f.z, d = Math.hypot(dx, dz); if (d < .62) return; if (d > 3) { f.x = v.x; f.z = v.z; return; } const a = Math.atan2(dx, dz); f.n++; f.x = v.x; f.z = v.z; f.l.push({ x: v.x - Math.sin(a) * .2 + Math.cos(a) * (.42 + (f.n % 2 ? .1 : -.1)), z: v.z - Math.cos(a) * .2 - Math.sin(a) * (.42 + (f.n % 2 ? .1 : -.1)), a, k: f.n % 2 }); if (f.l.length > 26) f.l.shift(); }

  // ---- 지하 2층 ---- 거의 모든 것이 이쪽을 보고 있음
  const lit = (x, z, far, cos) => v.torch && (q => q.d < far && q.c > cos)(facing(x, z)), den = n => W.ROOMS.find(r => r.f === 3 && r.name === n);
  const DR = { flip: den('뒤집힌 교실'), dolls: den('인형방'), last: den('마지막 교시'), wood: den('교복 숲'), belly: den('배 속'), hands: den('손의 방'), heap: den('책상 무덤') };
  function deep(dt) {
    if (W.fl(v.x) !== 3) { S.deep = null; return; } const E = S.deep ||= { t: 0, up: { a: rnd(0, 6), head: 0 }, big: { s: .7, was: false, a: 0 }, sit: D.seats.map(([x, z]) => ({ x, z, head: 0, up: false })), stare: 0, in: false, visits: 0, cloth: D.cloths.map(([x, z, a]) => ({ x, z, a, k: 0, kx: 0, kz: 0 })), man: Math.floor(rnd(0, D.cloths.length)), arms: D.arms.map(() => 0), eye: D.eyes.map(() => 1), twin: null, twinAt: rnd(6, 14), peek: 0 }; E.t += dt; const wrapTo = (a, w, m) => Math.max(-m, Math.min(m, wrap(w - a)));
    // 천장에 거꾸로 선 사람: 언제나 나를 향해 돌아섬
    if (inside(DR.flip) || Math.hypot(v.x - B2 - 16, v.z - 9) < 12) { const x = B2 + 20.6, z = 6.2; if (!seen(x, z, 20)) E.up.a = toMe(x, z); }
    // 볼 때마다 커지는 인형
    { const b = E.big, vis = seen(B2 + 31, 3.4, 14); if (vis) { b.was = true; b.a = toMe(B2 + 31, 3.4); } else if (b.was) { b.was = false; b.s = Math.min(1.5, b.s + .16); } }
    // 앉아 있는 학생들: 안 보는 사이에 고개를 돌리고, 다시 들어오면 몇 명은 일어나 있음
    { const here = inside(DR.last); if (here && !E.in) { E.visits++; if (E.visits > 1) for (const s of E.sit) if (Math.random() < .3) s.up = true; } E.in = here; for (const s of E.sit) if (!seen(s.x, s.z, 16)) s.head = Math.hypot(s.x - v.x, s.z - v.z) < 17 ? toMe(s.x, s.z) + Math.PI / 2 : 0; }
    // 교복: 지나가면 밀려나고, 그중 하나에는 사람이 들어 있음
    for (const c of E.cloth) { const dx = c.x - v.x, dz = c.z - v.z, d = Math.hypot(dx, dz) || .01, p = d < .75 ? (.75 - d) * 1.5 : 0; c.kx += (dx / d * p - c.kx) * Math.min(1, dt * (p ? 9 : 2.2)); c.kz += (dz / d * p - c.kz) * Math.min(1, dt * (p ? 9 : 2.2)); }
    { const c = E.cloth[E.man]; if (c && !seen(c.x, c.z, 13) && inside(DR.wood) && Math.random() < dt * .35) { const near = E.cloth.map((q, i) => [Math.hypot(q.x - v.x, q.z - v.z), i]).filter(q => q[0] > 1.6 && q[0] < 5 && !seen(E.cloth[q[1]].x, E.cloth[q[1]].z, 13)); if (near.length) E.man = near[Math.floor(Math.random() * near.length)][1]; } }
    // 팔: 가까이 가면 뻗고, 불을 비추면 움츠러듦
    D.arms.forEach(([x, y, z, a, fl], i) => { const q = facing(x, z), t = q.d > 3.4 ? .42 : lit(x, z, 5, .94) ? .1 : q.d < 2.2 ? 1 : .55; E.arms[i] += (t - E.arms[i]) * Math.min(1, dt * (t > E.arms[i] ? 2.6 : 7)); });
    // 눈: 똑바로 비추면 감음
    D.eyes.forEach(([x, y, z], i) => { const w = lit(x, z, 7, .975) || (E.t * 1.3 + i * 1.7) % 9 < .16 ? 0 : 1; E.eye[i] += (w - E.eye[i]) * Math.min(1, dt * (w ? 3 : 14)); });
    // 복도 끝에 서 있는 나
    const T = E.twin; if (!T) { if ((E.twinAt -= dt) < 0) { const r = W.roomAt(v.x, v.z); E.twinAt = 1.5; if (r && r.kind === 'hall' && r.x1 - r.x0 > 9) { const dir = Math.sin(v.yaw) > .75 ? 1 : Math.sin(v.yaw) < -.75 ? -1 : 0, x = dir > 0 ? r.x1 - 1.1 : r.x0 + 1.1; if (dir && Math.abs(x - v.x) > 11) E.twin = { x, z: (r.z0 + r.z1) / 2, t: 0, out: 0 }; } } }
    else { T.t += dt; const d = Math.hypot(T.x - v.x, T.z - v.z); if (!T.out && (d < 8 || lit(T.x, T.z, 13, .99) && T.t > 1.2 || T.t > 9 || W.sight(v.x, v.z, T.x, T.z).solid)) T.out = .001; if (T.out && (T.out += dt) > .3) { E.twin = null; E.twinAt = rnd(22, 45); } }
    E.peek += ((lit(B2 + 27, 34.4, 6, .9) ? 0 : 1) - E.peek) * Math.min(1, dt * 2);
  }
  function drawDeep(items, blobs, T, add, near) {
    const { put3, joint: J } = T, E = S.deep; if (!E) return; const t = v.time;
    if (near(B2 + 20.6, 6.2, 18)) { const m = J(put3(B2 + 20.6, 2.98, 6.2, E.up.a), 0, 0, 0, Math.PI, 0, 0), k = J(m, 0, 0, 0, 0, Math.PI); add('man', k); add('manHead', J(k, 0, 1.55, 0, -.35, 0)); }
    if (near(B2 + 31, 3.4, 14)) { const s = E.big.s, m = T.scaled(B2 + 31, .12, 3.4, E.big.a, s); add('doll', m); add('dollHead', J(m, 0, 1.55, 0, .12, 0, Math.sin(t * .7) * .12)); }
    for (const s of E.sit) if (near(s.x, s.z, 15)) { const m = put3(s.x, 0, s.z, Math.PI / 2 ); if (s.up) { const a = toMe(s.x, s.z), b = put3(s.x + .42, 0, s.z + .1, a); add('man', b); add('manHead', J(b, 0, 1.55, 0, .16, 0)); } else { add('sit', m); add('manHead', J(m, 0, 1.19, 0, s.head ? .1 : -.12, s.head ? wrap(s.head - Math.PI / 2 - Math.PI / 2) : Math.PI)); } }
    E.cloth.forEach((c, i) => { if (!near(c.x, c.z, 13)) return; const sw = Math.sin(t * .8 + i * 1.9) * .03, m = J(put3(c.x, 2.9, c.z, c.a), 0, 0, 0, 0, 0, 0), ca = Math.cos(c.a), sa = Math.sin(c.a), lx = c.kx * ca - c.kz * sa, lz = c.kx * sa + c.kz * ca; { const q = J(m, 0, 0, 0, -lz * .8 + sw, 0, lx * .8 + sw); for (let n = 8; n < 11; n++) q[n] *= .5; add('cloth', q); } if (i === E.man) { const b = put3(c.x, 0, c.z, toMe(c.x, c.z)); add('man', b); } });
    D.sacs.forEach(([x, y, z, r], i) => { if (!near(x, z, 16)) return; const k = 1 + .09 * Math.pow(Math.max(0, Math.sin(t * 1.9 + i)), 3) + .03 * Math.sin(t * .7 + i * 2); add('sac', T.scaled(x, y, z, i, r * k)); });
    D.arms.forEach(([x, y, z, a, fl], i) => { const k = E.arms[i]; if (!near(x, z, 12)) return; const w = wrap(toMe(x, z) - a), yaw = fl ? toMe(x, z) : a + Math.max(-.8, Math.min(.8, w)) * k, m = fl ? J(put3(x, -.35, z, yaw), 0, 0, 0, -Math.PI / 2 + .25 + .2 * Math.sin(t * 1.1 + i), 0) : J(put3(x, y, z, yaw), 0, 0, 0, Math.sin(t * 1.3 + i * 2) * .14 * k, 0); add('arm', J(m, 0, 0, (k - 1) * .85, 0, 0, Math.sin(t * .9 + i) * .4)); });
    D.eyes.forEach(([x, y, z, a, s], i) => { const o = E.eye[i]; if (o < .12 || !near(x, z, 13)) return; if (a !== null) { const nx = Math.sin(a), nz = Math.cos(a); if ((v.x - x) * nx + (v.z - z) * nz < .1) return; } const w = toMe(x, z), dy = Math.atan2(1.55 - y, Math.hypot(v.x - x, v.z - z)), j = Math.sin(Math.floor(t * 2.3 + i * 3.7) * 12.9) * .05, m = T.scaled(x, y, z, w + j, s), q = J(m, 0, 0, 0, -dy, 0); for (let c = 4; c < 8; c++) q[c] *= o; add('eyeB', q); });
    D.plates.forEach(([x, y, z], i) => { if (near(x, z, 9)) add('eyeB', J(T.scaled(x, y, z, toMe(x, z), .05), 0, 0, 0, -.5, 0)); });
    if (near(B2 + 27, 34.4, 9) && E.peek > .05) { const w = toMe(B2 + 27, 34.4), m = put3(B2 + 27 + Math.sin(w) * (1.2 + E.peek * .55), .95, 34.4 + Math.cos(w) * (1 + E.peek * .45), w); add('manHead', J(m, 0, 0, 0, .1, 0, .5)); }
    if (E.twin) { const w = E.twin, o = w.out ? 1 - w.out / .3 : Math.min(1, w.t * 3), l = []; T.body(l, w.x, w.z, toMe(w.x, w.z), T.color, { stride: 0, amp: 0, head: 0, torch: null, breath: t, glow: .25 }); for (const i of l) items.push({ ...i, fade: o, noShadow: true }); }
  }

  function update(dt, view) { v = view; if (!S) reset(); if (dt <= 0) return; men(dt); doll(dt); chairs(); ball(dt); board(dt); locker(dt); outside(dt); mirror(dt); feet(); deep(dt); }

  // 그릴 것들. tools: { put3, body, joint, color }
  function draw(items, blobs, T) {
    if (!v || !S) return; const { put3, joint: J } = T, f = W.fl(v.x), near = (x, z, d) => W.fl(x) === f && Math.hypot(W.rx(x) - W.rx(v.x), z - v.z) < d, add = (mesh, m, o = {}) => items.push({ mesh, m, ...o });
    if (f === 3) return drawDeep(items, blobs, T, add, near);
    if (f === 2) { for (const m of S.men) if (near(m.x, m.z, 24)) { const b = put3(m.x, 0, m.z, m.a); add('man', b); add('manHead', J(b, 0, 1.55, 0, .06, m.head)); } if (Math.hypot(W.rx(v.x) - 25, v.z - 34) < 15) for (const c of S.chairs) add('chairM', put3(c.x, 0, c.z, c.a + Math.PI)); for (const q of S.feet.l.slice(0, -2)) if (!W.sight(v.x, v.z, q.x, q.z).solid) blobs.push({ mesh: 'foot' + q.k, m: put3(q.x, 0, q.z, q.a + Math.PI) }); return; }
    if (f === 1) {
      const [x, z] = DOLL[S.doll.i]; if (near(x, z, 26)) { const b = put3(x, S.doll.i ? 0 : .08, z, S.doll.a); add('doll', b); add('dollHead', J(b, 0, 1.55, 0, 0, S.doll.i ? Math.max(-1.3, Math.min(1.3, wrap(toMe(x, z) - S.doll.a))) * .0 : 0)); }
      const b = S.ball; if (near(b.x, b.z, 24)) add('ball', J(put3(b.x, .12, b.z, b.dir ? Math.PI / 2 : 0), 0, 0, 0, b.roll, 0, 0).map((q, i) => q)); if (near(F1 + 13, 37, 14)) blobs.push({ mesh: 'note' + note(), m: put3(F1 + 13, 1.72, 37.865, Math.PI) });
      // 교장실 초상화의 눈
      for (let k = 0; k < 4; k++) eyes(add, put3, F1 + 48.2 + k * 1.7, 2.056, 11.135, 0, near);
      if (inside(R.dance)) reflect(items, T);
    }
    if (f === 0) {
      for (let k = 0; k < 5; k++) eyes(add, put3, 46.135, 2.056, 1.1 + k * 1.25, Math.PI / 2, near);
      const l = S.locker; if (near(13.4, 27.6, 20)) { const m = put3(12.62, 0, 27.562, -l.o * 1.25); add('door', m); add('dark', put3(12.99, 0, 27.552, 0)); if (l.o > .12) for (const s of [-1, 1]) add('eye', T.scaled(13.02 + s * .05, 1.36, 27.553, 0, .018)); }
      const o = S.out; if (o.on && Math.abs(W.rx(v.x) - o.x) < 13) { const a = toMe(o.x, o.z), b = put3(o.x, .02, o.z, a); add('man', b); add('manHead', J(b, 0, 1.55, 0, .1, 0)); }
    }
  }
  // 초상화의 눈: 늘 이쪽을 보고 있고, 가까이서 똑바로 비추면 감음
  function eyes(add, put3, x, y, z, a, near) { if (!near(x, z, 11)) return; const nx = Math.sin(a), nz = Math.cos(a), dx = W.rx(v.x) - W.rx(x), dz = v.z - z, d = Math.hypot(dx, dz), q = facing(x, z); if (dx * nx + dz * nz < .2 || (v.torch && q.c > .985 && d < 4.2)) return; const w = Math.atan2(dx, dz), c = Math.cos(a), s = -Math.sin(a); for (const e of [-1, 1]) add('eye', eyeAt(x + c * e * .036 + nx * .004, y, z + s * e * .036 + nz * .004, w, .0125)); }
  const eyeAt = (x, y, z, a, s) => Engine.model(W.rx(x), y + W.height(x, z), z, a, s);
  // 거울 면에 납작하게 눌러 그려서 비친 것처럼 보이게 함
  function reflect(items, T) { const m = S.mirror, l = m.lag[0]; if (!l) return; const px = 36.1, X = W.rx(l[1]), D = X - px, eye = v.eye, tmp = []; if (D < .3) return; const face = m.turned ? l[3] : m.k > .3 ? -Math.PI / 2 : -l[3], fx = px - D + F1; T.body(tmp, fx, l[2], m.k > .3 ? Math.PI / 2 : Math.PI - face, T.color, { stride: 0, amp: 0, head: 0, torch: m.k > .3 ? undefined : null, breath: v.time * 1.6, glow: .3, grab: m.k > .3 });
    const k = (eye[0] - px) / (eye[0] - (px - D)), y0 = eye[1], z0 = eye[2], cx = px - D; for (const i of tmp) { const q = i.m, o = new Float32Array(16); for (let c = 0; c < 4; c++) { const h = c === 3 ? 1 : 0; o[c * 4] = (q[c * 4] - h * cx) * .012 + h * (px + .012); o[c * 4 + 1] = (q[c * 4 + 1] - h * y0) * k + h * y0; o[c * 4 + 2] = (q[c * 4 + 2] - h * z0) * k + h * z0; o[c * 4 + 3] = h; } items.push({ ...i, m: o, noShadow: true }); } }
  return { reset, update, draw, get state() { return S; }, note, DOLL, MEN };
})();
