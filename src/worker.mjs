// 인터넷 서버(Cloudflare Workers). 방 하나마다 Room이 하나씩 생기고, 규칙은 public/host.js를 그대로 쓴다.
import Host from '../public/host.js';
import Habit from '../public/habit.js';

const NEAR = { locationHint: 'apac-ne' };                 // 한국, 일본 쪽에 방을 만들어 달라는 부탁
const CODE = /^\d{4}$/;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const roomOf = (env, code) => env.ROOMS.get(env.ROOMS.idFromName(code), NEAR);
const noteOf = env => env.NOTES.get(env.NOTES.idFromName('all'), NEAR);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/health') return json({ game: 'one-more' });
    // 모인 판 기록(숫자만). 난이도를 맞출 때 본다
    if (url.pathname === '/api/stats') return json(env.NOTES ? await (await noteOf(env).fetch('https://note/stats')).json() : { rounds: 0 });
    // 방 만들기: 비어 있는 번호를 찾아 잠시 맡아 둔다
    if (url.pathname === '/api/new') {
      if (req.method !== 'POST') return json({ error: 'method' }, 405);
      const from = req.headers.get('origin'); if (from && new URL(from).host !== url.host) return json({ error: 'origin' }, 403);
      for (let i = 0; i < 8; i++) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 9000 + 1000);
        if ((await roomOf(env, code).fetch('https://room/claim')).ok) return json({ code });
      }
      return json({ error: 'busy' }, 503);
    }
    const m = url.pathname.match(/^\/ws\/([^/]+)$/);
    if (m) {
      if (!CODE.test(m[1])) return json({ error: 'code' }, 400);
      if (req.headers.get('upgrade') !== 'websocket') return json({ error: 'upgrade' }, 426);
      const from = req.headers.get('origin'); if (from && new URL(from).host !== url.host) return json({ error: 'origin' }, 403);   // 다른 사이트에서 몰래 붙지 못하게
      const h = new Headers(req.headers); h.delete('cookie'); h.set('x-code', m[1]);
      return roomOf(env, m[1]).fetch(new Request(req.url, { headers: h }));
    }
    return json({ error: 'not found' }, 404);
  },
};

// 빈 방 유지, 조용한 연결을 끊긴 것으로 보는 시간, 들어온다는 말이 없을 때 끊는 시간, 1초에 받을 최대 메시지
const HOLD = 90000, SILENT = 9000, GREET = 5000, FLOOD = 60, STEP = Host.STEP * 1000;
export class Room {
  constructor(ctx, env) {
    this.db = ctx?.storage; this.env = env; this.habit = null; this.game = null; this.code = ''; this.keep = 0; this.timer = null; this.socks = new Map(); this.beat = []; this.born = Date.now(); this.savedAt = 0;
    // 서버가 다시 켜졌을 때(새 버전 배포, 장애) 하던 판이 있으면 되살린다
    ctx?.blockConcurrencyWhile?.(async () => { try { const d = await this.db.get('game'); if (d && Date.now() - d.at < HOLD) { this.code = d.code; const g = this.make(); if (g.load(d.game)) { this.game = g; this.keep = Date.now() + HOLD; this.savedAt = d.at; } } } catch { } });
  }
  make() { const g = new Host.Room({ code: this.code, habit: this.habit, onEnd: r => this.note(r) }); g.health = () => this.health(); return g; }
  // 서버가 제때 돌고 있는지: 가장 길게 멈칫한 시간(ms), 제 속도의 몇 %인지, 켜진 지 몇 초인지
  health() { const b = this.beat; if (b.length < 2) return {}; const span = b[b.length - 1][0] - b[0][0]; return { g: Math.max(...b.map(q => q[1])), r: Math.round(b.slice(1).reduce((s, q) => s + q[2], 0) * STEP / (span || 1) * 100), up: Math.round((Date.now() - this.born) / 1000) }; }
  store(now) {
    if (!this.db || !this.game) return; const live = this.game.phase !== 'lobby'; if (!live) { if (this.savedAt) { this.savedAt = 0; this.db.delete('game').catch?.(() => { }); } return; }
    if (now - this.savedAt < 4000) return; this.savedAt = now; try { this.db.put('game', { at: now, code: this.code, game: JSON.parse(JSON.stringify(this.game.save())) }, { allowUnconfirmed: true }).catch?.(() => { }); } catch { }
  }
  open() { this.game = this.make(); this.learn(); }
  // 지금까지 모인 습관을 받아 온다. 못 받아도 원래 습관으로 그냥 진행한다
  async learn() { if (!this.env?.NOTES) return; try { this.habit = (await (await noteOf(this.env).fetch('https://note/habit')).json()).habit; if (this.game && this.game.phase === 'lobby') this.game.habit = this.habit; } catch { } }
  async note(r) { if (!this.env?.NOTES) return; try { await noteOf(this.env).fetch(new Request('https://note/add', { method: 'POST', body: JSON.stringify(r) })); await this.learn(); } catch { } }
  alive() { return this.socks.size > 0 || Date.now() < this.keep; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/claim') { if (this.alive()) return new Response('taken', { status: 409 }); this.game = null; this.keep = Date.now() + HOLD; return new Response('ok'); }
    this.code = req.headers.get('x-code') || this.code;
    const [client, ws] = Object.values(new WebSocketPair()); ws.accept();
    const s = { ws, id: 0, seen: Date.now(), sec: 0, n: 0 }, fresh = url.searchParams.get('new') === '1', late = setTimeout(() => { if (!s.id) this.shut(s, 1000, 'greet'); }, GREET);
    ws.addEventListener('message', e => {
      if (typeof e.data !== 'string') return; const now = Date.now(), sec = now / 1000 | 0; if (sec !== s.sec) { s.sec = sec; s.n = 0; } if (++s.n > FLOOD) return this.drop(s, true); s.seen = now;
      if (s.id) return e.data === '{"t":"bye"}' ? this.drop(s, true) : this.game.receive(s.id, e.data); if (s.over) return;
      let hello; try { hello = JSON.parse(e.data); } catch { } if (hello?.t !== 'join' || e.data.length > 400) return this.shut(s, 1000, 'greet'); clearTimeout(late); this.enter(s, hello, fresh);
    });
    ws.addEventListener('close', () => { clearTimeout(late); this.drop(s); }); ws.addEventListener('error', () => { clearTimeout(late); this.drop(s); }); return new Response(null, { status: 101, webSocket: client });
  }
  enter(s, hello, fresh) {
    if (!this.alive()) { if (!fresh && !hello.key) { s.ws.send('{"t":"none"}'); return this.shut(s, 1000, 'none'); } this.game = null; }
    if (!this.game) this.open(); const id = this.game.join(t => { try { s.ws.send(t); } catch { this.drop(s); } }, hello); if (!id) return this.shut(s, 1000, 'full');
    const old = this.socks.get(id); s.id = id; this.socks.set(id, s); if (old) this.shut(old, 4001, 'moved'); this.run();   // 같은 사람이 다시 들어오면 옛 연결을 닫는다
  }
  shut(s, code, why) { s.over = true; try { s.ws.close(code, why); } catch { } }
  // gone: 스스로 나간 경우. 아니면 자리를 남겨 두고 돌아오기를 기다린다
  drop(s, gone) {
    if (s.over) return; this.shut(s, 1000, 'bye'); if (!s.id || this.socks.get(s.id) !== s) return; this.socks.delete(s.id); if (gone) this.game.leave(s.id); else this.game.lost(s.id);
    if (!this.socks.size) { this.keep = Date.now() + HOLD; if (this.timer) { clearInterval(this.timer); this.timer = null; } if (this.game) this.store(Date.now()); }
  }
  // 사람이 있을 때만 돈다. 아무도 없으면 멈춰서 무료 사용량을 아낀다
  run() {
    if (this.timer) return; let last = Date.now(), acc = 0;
    this.timer = setInterval(() => { const now = Date.now(); const gap = now - last; acc = Math.min(1500, acc + gap); last = now; let n = 0; while (acc >= STEP && n < 6) { acc -= STEP; n++; this.game.step(); } this.beat.push([now, gap, n]); if (this.beat.length > 80) this.beat.shift(); this.store(now); for (const s of [...this.socks.values()]) if (now - s.seen > SILENT) this.drop(s); }, STEP);
  }
}

// 모든 방이 함께 쓰는 공책 하나. 걷고 멈추는 습관과 판 결과를 합친 숫자만 있고, 이름이나 위치는 없다
export class Notes {
  constructor(ctx) { this.db = ctx.storage; }
  async fetch(req) {
    const op = new URL(req.url).pathname;
    if (op === '/habit') return json({ habit: await this.db.get('habit') || null });
    if (op === '/add') { const r = await req.json(); if (r.habit) await this.db.put('habit', Habit.merge(await this.db.get('habit'), r.habit)); const l = await this.db.get('rounds') || []; l.push(r.stat); await this.db.put('rounds', l.slice(-300)); return json({ ok: 1 }); }
    const all = await this.db.get('rounds') || [], l = all.filter(r => r.mode !== 'chase'), run = all.filter(r => r.mode === 'chase'), h = await this.db.get('habit') || Habit.fresh(), n = l.length || 1, avg = f => Math.round(l.reduce((s, r) => s + f(r), 0) / n * 10) / 10, by = {}; for (const r of l) { const k = `${r.h}+${r.a}`, b = by[k] ||= { rounds: 0, ghost: 0, sec: 0 }; b.rounds++; if (r.how === 'ghost') b.ghost++; b.sec += r.t; }
    for (const k in by) by[k].sec = Math.round(by[k].sec / by[k].rounds);
    return json({ chase: { rounds: run.length, escaped: run.reduce((s, r) => s + r.out, 0), of: run.reduce((s, r) => s + r.all, 0), sec: Math.round(run.reduce((s, r) => s + r.t, 0) / (run.length || 1)) }, rounds: l.length, ghostWin: l.filter(r => r.how === 'ghost').length, voteWin: l.filter(r => r.how === 'vote').length, escape: l.filter(r => r.how === 'escape').length, sec: avg(r => r.t), kills: avg(r => r.kill), meets: avg(r => r.meet), rightVotes: l.reduce((s, r) => s + r.hit, 0), wrongVotes: l.reduce((s, r) => s + r.miss, 0), people: by, learnedMinutes: Math.round(h.sec / 60), runShare: Math.round(h.run / (h.move || 1) * 100), darkShare: Math.round(h.off / (h.sec || 1) * 100) });
  }
}
