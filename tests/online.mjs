// 서버 시험: Cloudflare의 부품을 흉내 내어 worker.mjs를 그대로 돌리고 진짜 시간으로 접속해 본다
import assert from 'node:assert/strict';
import Bot from './bot.cjs';
class Sock { constructor() { this.L = {}; this.dead = false; this.q = []; this.on = false; } accept() { this.on = true; this.q.splice(0).forEach(([t, e]) => this.fire(t, e)); } addEventListener(t, f) { (this.L[t] ||= []).push(f); } fire(t, e) { if (!this.on) return this.q.push([t, e]); for (const f of this.L[t] || []) f(e); }
  send(d) { if (this.dead) throw new Error('closed'); if (!this.mute) setTimeout(() => this.peer.fire('message', { data: d }), 15 + Math.random() * 25); } close(code = 1000, reason = '') { if (this.dead) return; this.dead = this.peer.dead = true; setTimeout(() => { this.peer.fire('close', { code, reason }); this.fire('close', { code, reason }); }, 5); } }
globalThis.WebSocketPair = class { constructor() { this[0] = new Sock(); this[1] = new Sock(); this[0].peer = this[1]; this[1].peer = this[0]; } };
const Real = Response; globalThis.Response = class extends Real { constructor(b, i = {}) { super(b, i.status === 101 ? { ...i, status: 200 } : i); if (i.webSocket) this.webSocket = i.webSocket; } };
const { default: worker, Room, Notes } = await import('../src/worker.mjs');
const box = new Map(), note = new Notes({ storage: { get: async k => structuredClone(box.get(k)), put: async (k, v) => void box.set(k, structuredClone(v)) } });
const rooms = new Map(), env = { ROOMS: { idFromName: n => n, get(n, o) { assert.equal(o.locationHint, 'apac-ne'); if (!rooms.has(n)) rooms.set(n, new Room(null, env)); const r = rooms.get(n); return { fetch: q => r.fetch(typeof q === 'string' ? new Request(q) : q) }; } }, NOTES: { idFromName: n => n, get: () => ({ fetch: q => note.fetch(typeof q === 'string' ? new Request(q) : q) }) } };
const call = (p, h = {}, method = 'GET') => worker.fetch({ url: 'https://game.test' + p, method, headers: new Headers(h) }, env), wait = ms => new Promise(r => setTimeout(r, ms));
const plug = async (b, code, q = '') => { const s = (await call('/ws/' + code + q, { upgrade: 'websocket', origin: 'https://game.test' })).webSocket; b.s = s; b.closed = null; s.accept(); s.addEventListener('message', e => { if (b.s === s) b.recv(e.data); }); s.addEventListener('close', e => { if (b.s === s) b.closed = e; }); s.send(JSON.stringify({ t: 'join', n: b.name, key: b.key })); return b; };
const make = n => { const b = new Bot(d => { try { b.s.send(d); } catch { } }, n); return b; }, play = async (l, ms) => { const t0 = performance.now(); let t = t0; while (performance.now() - t0 < ms) { await wait(16); const n = performance.now(); for (const b of l) b.step((n - t) / 1000); t = n; } };

assert.equal((await (await call('/api/health')).json()).game, 'one-more'); const { code } = await (await call('/api/new', {}, 'POST')).json(); assert.match(code, /^\d{4}$/);
assert.equal((await call('/ws/' + code)).status, 426); assert.equal((await call('/ws/12', { upgrade: 'websocket' })).status, 400); assert.equal((await call('/ws/' + code, { upgrade: 'websocket', origin: 'https://bad.test' })).status, 403); assert.equal((await call('/api/new')).status, 405); assert.equal((await call('/api/new', { origin: 'https://bad.test' }, 'POST')).status, 403);
const none = await plug(make('길 잃음'), code === '9999' ? '9998' : '9999'); await wait(120); assert.equal(none.no, 'none'); console.log('방 만들기', code, '/ 없는 방 거절');
const P = []; for (let i = 0; i < 6; i++) { P.push(await plug(make('사람' + i), code)); await wait(60); } const seven = await plug(make('일곱'), code); await wait(150); assert.equal(seven.no, 'full'); assert.equal(P[3].lobby.l.length, 6); assert.equal(P[3].lobby.l.filter(p => p[3]).length, 1); console.log('여섯 명까지, 일곱 번째 거절');
P[1].send({ t: 'start' }); await wait(120); assert.ok(!P[0].on); P[0].send({ t: 'ai', n: 1 }); await wait(120); assert.equal(P[2].lobby.ai, 1); P[0].send({ t: 'start' }); await wait(200); assert.ok(P.every(b => b.on && b.n === 8)); const room = rooms.get(code), late = await plug(make('지각'), code); await wait(150); assert.equal(late.no, 'busy'); console.log('방장만 시작할 수 있음, 시작한 방은 못 들어감');
await play(P, 6000); assert.ok(P.every(b => b.tp === 0 || b.dead)); for (const b of P) { const p = room.game.list.find(q => q.name === b.name); if (!b.dead && !b.meet) assert.ok(Math.hypot(p.me.x - b.me.x, p.me.z - b.me.z) < 1.2, '서버와 위치가 어긋남'); } console.log('여섯 명이 움직이고 서버와 위치가 같음');
// 갑자기 끊겼다가 같은 자리로
const me = P[2], key = me.key, who = room.game.list.find(q => q.name === me.name).me, n0 = me.got.length; me.s.close(1006, ''); await wait(400); assert.equal(room.game.players.size, 6); await plug(me, code); await wait(200); assert.equal(me.key, key); assert.equal(room.game.list.find(q => q.name === me.name).me, who); assert.ok(me.got.some((m, i) => i >= n0 && m.t === 'begin' && m.re)); console.log('끊겨도 같은 사람으로 돌아옴');
// 벽을 뚫거나 순간 이동하려는 사람은 되돌려짐
const cheat = P.find(b => !b.dead && !b.meet); if (cheat) { const p = room.game.list.find(q => q.name === cheat.name), x = p.me.x, k = cheat.tp; cheat.send({ t: 'p', x: x > 28 ? 5 : 50, z: 9.5, y: 0, r: 0, l: 1, q: cheat.q }); await wait(200); if (!p.me.gone && room.game.phase === 'play') { assert.ok(cheat.tp > k); assert.ok(Math.abs(p.me.x - x) < 3); console.log('순간 이동 막음'); } }
// 다른 창에서 같은 자리로 들어오면 옛 창은 닫힘
const old = P[4].s; let end; old.addEventListener('close', e => end = e); await plug(P[4], code); await wait(250); assert.equal(end.code, 4001); console.log('옛 연결만 닫음');
// 이상한 말은 무시
for (const bad of ['{', '[]', 'null', '{"t":"p","x":"a"}', '{"t":"act","k":"pick","i":"__proto__"}', '{"t":"say","k":"constructor"}', '{"t":"vote","w":99}', '{"t":"p","x":1e999}']) P[5].s.send(bad); await wait(200); assert.ok(room.timer); console.log('이상한 말 무시');
for (let i = 0; i < 120; i++) P[5].s.send('{"t":"ping","a":1}'); await wait(250); assert.equal(room.game.players.size, 5); console.log('메시지 폭탄 차단');
// 판이 끝나면 습관과 결과가 숫자로만 공책에 남음
const g = room.game; if (g.phase !== 'lobby') { for (const p of g.list) if (p.watch) p.watch.h.sec += 60; if (g.phase === 'meet') { g.M.left = 0; await wait(200); g.after = 0; await wait(200); } if (g.phase === 'play') { g.scenes = []; g.end('escape'); } } await wait(200);
const st = await (await call('/api/stats')).json(); assert.equal(st.rounds, 1); assert.ok(st.learnedMinutes >= 1); assert.ok(!/사람\d|key|"x"/.test(JSON.stringify([...box]))); console.log('판 기록과 습관 저장, 이름 없음', JSON.stringify(st).slice(0, 120));
for (const b of P) b.s.close(1006, ''); await wait(200); assert.equal(room.timer, null); console.log('아무도 없으면 서버가 쉼'); process.exit(0);
