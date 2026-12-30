// game.js — 조작, 화면 표시, 게임 진행
{
  const $ = id => document.getElementById(id), W = World, put3 = (x, y, z, a, s) => Engine.model(W.rx(x), y + W.height(x, z), z, a, s), canvas = $('view');
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('onemore.' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('onemore.' + k, JSON.stringify(v)); } catch { } } };
  const opt = Object.assign({ bright: 100, look: 100, vol: 100, quality: 'auto', gore: true, fps: false, teach: true }, store.get('opt', {}));
  const me = { ...W.spawn, pitch: 0, vx: 0, vz: 0, bob: 0, stride: 0, lean: 0, torch: 1, torchOn: true, tyaw: 0, tpitch: 0, wind: 1, spent: false, rest: 0 };
  const visited = new Set(); let mode = 'title', room = null, statueA = Math.PI, statueSeen = false, beams = 4, scale = 1, shadow = true, last = 0, time = 0, hintT = 0;
  const HALLS = new Set(['hall']), listed = W.ROOMS.filter(r => r.f < 3 && !HALLS.has(r.kind) && r.kind !== 'void' && !(r.kind === 'stairs' && r.f)), LV = [[1, 1, 4], [.86, 1, 3], [.75, 1, 2], [.65, 1, 2], [.65, 0, 2], [.56, 0, 1], [.48, 0, 1]]; let lv = 1, top = 0, good = 0, bad = 0; // 화질 단계: [해상도, 그림자, 남의 손전등 수]

  // ---- 키보드 ----
  const NAME = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', KeyM: 'm', KeyE: 'e', KeyQ: 'q', Space: 'hit', ShiftLeft: 'run', ShiftRight: 'run', Escape: 'esc', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const BYKEY = { w: 'w', a: 'a', s: 's', d: 'd', f: 'f', m: 'm', e: 'e', q: 'q', 'ㅂ': 'q', 'ㅃ': 'q', 'ㄷ': 'e', 'ㄸ': 'e', 'ㅉ': 'w', 'ㅈ': 'w', 'ㅁ': 'a', 'ㄴ': 's', 'ㅇ': 'd', 'ㄹ': 'f', 'ㅡ': 'm', ' ': 'hit', shift: 'run', escape: 'esc', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' };
  const nameOf = e => NAME[e.code] || BYKEY[(e.key || '').toLowerCase()], held = new Set();
  addEventListener('keydown', e => {
    const k = nameOf(e); if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    if (mode === 'play') { e.preventDefault(); if (!e.repeat) { if (k === 'f' && !G.dead) toggleTorch(); if (k === 'e') act(); if (k === 'hit') hit(); if (k === 'q') extra(); if (k === 'm') openMap(); if (k === 'esc') openSet(); } if (mode === 'play') held.add(k); }
    else if (mode === 'map' && (k === 'm' || k === 'esc') && !e.repeat) { e.preventDefault(); resume(); }
    else if (mode === 'set' && k === 'esc' && !e.repeat) resume();
  });
  addEventListener('keyup', e => { const k = nameOf(e); if (k) held.delete(k); });
  addEventListener('blur', () => held.clear());

  // ---- 마우스와 터치 ----
  const ptr = new Map(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; let runLock = false;
  const look = (dx, dy, k) => { const s = k * opt.look / 100; me.yaw += dx * s; me.pitch = Math.max(-1.25, Math.min(1.25, me.pitch - dy * s)); };
  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'play') return; window.focus();
    if (e.pointerType === 'mouse') { if (document.pointerLockElement === canvas) hit(); else { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => { }); } catch { } } }
    else { document.body.classList.add('touch'); if (stick.id === null && e.clientX < innerWidth * .45) { Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); $('stick').style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; $('stick').classList.add('on'); $('knob').style.transform = ''; } }
    ptr.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { }
  });
  canvas.addEventListener('pointermove', e => {
    if (mode !== 'play') return;
    if (document.pointerLockElement === canvas) return look(e.movementX, e.movementY, .0022);
    const p = ptr.get(e.pointerId); if (!p) return;
    if (e.pointerId === stick.id) { let dx = (e.clientX - stick.ox) / 56, dy = (e.clientY - stick.oy) / 56; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } stick.x = dx; stick.y = dy; $('knob').style.transform = `translate(${dx * 42}px,${dy * 42}px)`; }
    else look(e.clientX - p[0], e.clientY - p[1], e.pointerType === 'mouse' ? .0035 : .0052);
    p[0] = e.clientX; p[1] = e.clientY;
  });
  const up = e => { ptr.delete(e.pointerId); if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('stick').classList.remove('on'); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---- 화면 전환 ----
  const release = () => { held.clear(); ptr.clear(); stick.id = null; stick.x = stick.y = 0; $('stick').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock(); };
  const show = m => { mode = m; document.body.dataset.mode = m; };
  function start() { show('play'); me.pitch = 0; hintT = 12; $('hint').classList.add('on'); room = null; canvas.focus(); window.focus(); }
  function resume() { Sound.init(); show('play'); canvas.focus(); }
  function openMap() { release(); show('map'); drawMap(); $('closeMap').focus(); }
  function openSet() { release(); show('set'); $('closeSet').focus(); }
  function toggleTorch() { if (boss()) return; me.torchOn = !me.torchOn; $('bTorch').setAttribute('aria-pressed', me.torchOn); }
  const setRun = v => { runLock = v; $('bRun').setAttribute('aria-pressed', v); };
  $('mGo').onclick = () => { send({ t: 'go' }); $('mGo').disabled = true; $('mGo').textContent = '기다리는 중'; }; $('mSkip').onclick = () => ballot(null); for (const b of document.querySelectorAll('[data-f]')) b.onclick = () => drawMap(+b.dataset.f); $('go').onclick = () => { Sound.init(); show('pick'); $('pHide').focus(); }; for (const [id, k] of [['pHide', 'hide'], ['pGhost', 'ghost'], ['pCrew', 'crew']]) $(id).onclick = () => { Sound.init(); const f = () => solo(k); store.get(k === 'hide' ? 'read' : 'read2', 0) ? f() : help(f, k !== 'hide'); }; $('pBack').onclick = () => show('title'); $('bHit').onclick = () => hit(); $('bMore').onclick = () => extra(); $('mdHide').onclick = () => send({ t: 'mode', m: 'hide' }); $('mdChase').onclick = () => send({ t: 'mode', m: 'chase' }); $('again').onclick = () => { if (!link || link.solo) solo(lastKind); else { show('lobby'); drawInn(); } }; const home = () => { quit(); newGame(); release(); show('title'); }; $('home').onclick = $('lBack').onclick = $('lOut').onclick = home;
  $('friends').onclick = () => { Sound.init(); if (!store.get('read', 0)) return help(() => $('friends').click()); show('lobby'); entry(); if (/^#\d{4}$/.test(location.hash)) $('code').value = location.hash.slice(1); $($('nick').value ? 'mk' : 'nick').focus(); }; $('mk').onclick = () => room4(true); $('jn').onclick = () => room4(false); $('code').onkeydown = e => { if (e.key === 'Enter') room4(false); }; $('lGo').onclick = () => send({ t: 'start' }); $('aiDown').onclick = () => send({ t: 'ai', n: inn.ai - 1 }); $('aiUp').onclick = () => send({ t: 'ai', n: inn.ai + 1 });
  $('lCopy').onclick = async () => { try { await navigator.clipboard.writeText(`${location.origin}/#${inn.code}`); $('lCopy').textContent = '복사했어요'; } catch { $('lCopy').textContent = `방 번호 ${inn.code}`; } setTimeout(() => { $('lCopy').textContent = '초대 주소 복사'; }, 2200); }; $('act').onclick = e => { act(); e.currentTarget.blur(); canvas.focus(); }; $('bMap').onclick = openMap; $('bSet').onclick = openSet; $('closeMap').onclick = $('closeSet').onclick = resume; $('bTorch').onclick = toggleTorch; $('bRun').onclick = () => setRun(!runLock);
  $('log').onclick = reportCopy;
  // 처음 하는 사람에게는 시작하기 전에 규칙을 먼저 보여 줌
  let after = null, lastKind = 'hide'; const help = (then, chase = false) => { after = then || null; show('help'); helpTab(chase); $('hTabs').hidden = !!then; $('helpGo').textContent = then ? '알겠어요, 시작' : '닫기'; $('helpGo').focus(); }; const helpTab = c => { $('hHide').hidden = c; $('hChase').hidden = !c; $('htHide').setAttribute('aria-pressed', !c); $('htChase').setAttribute('aria-pressed', c); }; $('htHide').onclick = () => helpTab(false); $('htChase').onclick = () => helpTab(true); $('how').onclick = () => help(); $('helpGo').onclick = () => { store.set($('hChase').hidden ? 'read' : 'read2', 1); const f = after; after = null; show('title'); if (f) f(); };
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
  const applyOpt = () => { $('bright').value = opt.bright; $('look').value = opt.look; $('vol').value = opt.vol;  for (const k of ['gore', 'fps', 'teach']) { $(k).setAttribute('aria-pressed', opt[k]); $(k).textContent = opt[k] ? '켜짐' : '꺼짐'; } $('meter').hidden = !opt.fps; Sound.volume(opt.vol / 100); for (const b of document.querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', b.dataset.q === opt.quality); setLevel(opt.quality === 'auto' ? lv : { high: 0, mid: 2, low: 5 }[opt.quality]); store.set('opt', opt); };
  function setLevel(n) { [scale, shadow, beams] = LV[n]; shadow = !!shadow; if (opt.quality === 'auto') lv = n; }
  $('bright').oninput = e => { opt.bright = +e.target.value; applyOpt(); }; $('look').oninput = e => { opt.look = +e.target.value; applyOpt(); };
  for (const k of ['gore', 'fps', 'teach']) $(k).onclick = () => { opt[k] = !opt[k]; applyOpt(); };
  $('vol').oninput = e => { opt.vol = +e.target.value; applyOpt(); };
  // 이어폰 시험: 보이지 않는 사람이 내 둘레를 한 바퀴 걷는다
  let testing = 0; $('test').onclick = () => { Sound.init(); clearInterval(testing); let k = 0; testing = setInterval(() => { if (k >= 14) return clearInterval(testing); const a = me.yaw - Math.PI / 2 + k++ / 14 * Math.PI * 2; Sound.listener(me.x, 1.56, me.z, me.yaw); Sound.ring(World.surface(me.x, me.z), me.x + Math.sin(a) * 2.5, me.z - Math.cos(a) * 2.5); }, 420); };
  for (const b of document.querySelectorAll('[data-q]')) b.onclick = () => { opt.quality = b.dataset.q; if (opt.quality === 'auto') { lv = 1; top = 0; good = bad = 0; } applyOpt(); };

  // ---- 학교 안내도 ----
  function drawMap(f = W.fl(G.dead && G.watching ? G.watching.x : me.x)) {
    if (f === 3) { const c = $('map'), w = c.clientWidth, d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = w * W.H / W.W * d; const g = c.getContext('2d'); g.fillStyle = '#d9d4bd'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1f2a25'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${18 * d}px "Gothic A1",sans-serif`; g.fillText('여기는 안내도에 없는 곳이다', c.width / 2, c.height / 2); for (const b of document.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', false); return; }
    const O = f * W.OFF, tidy = n => n.replace(/^(2층|지하) /, ''), at = G.dead && G.watching ? G.watching : me; for (const b of document.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', +b.dataset.f === f);
    const c = $('map'), w = c.clientWidth, h = w * W.H / W.W, d = Math.min(2, devicePixelRatio || 1); c.width = w * d; c.height = h * d; const g = c.getContext('2d'), k = c.width / W.W;
    g.fillStyle = '#d9d4bd'; g.fillRect(0, 0, c.width, c.height);
    for (const r of W.ROOMS) { if (r.f !== f) continue; const v = visited.has(r.id); g.fillStyle = r.kind === 'void' ? '#b9b69f' : r.kind === 'hall' ? '#e6e2cf' : r.kind === 'yard' ? (v ? '#a9b795' : '#c5c9ae') : v ? '#9fc0ab' : '#d2ccb2'; g.fillRect((r.x0 - O) * k, r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); }
    g.strokeStyle = '#2b3a33'; g.lineWidth = .28 * k; g.lineCap = 'square';
    const seg = (x0, z0, x1, z1) => { g.beginPath(); g.moveTo(x0 * k, z0 * k); g.lineTo(x1 * k, z1 * k); g.stroke(); }, open = r => r && (r.kind === 'hall' || r.kind === 'lobby');
    const door = new Set(W.DOORS.flatMap(([a, l, s]) => [a + l + ':' + s, a + l + ':' + (s + 1)]));
    for (let x = 0; x <= W.W; x++) for (let z = 0; z < W.H; z++) { const a = W.roomAt(x + O - 1, z), b = W.roomAt(x + O, z); if (a !== b && !(open(a) && open(b)) && !door.has('v' + (x + O) + ':' + z)) seg(x, z, x, z + 1); }
    for (let z = 0; z <= W.H; z++) for (let x = 0; x < W.W; x++) { const a = W.roomAt(x + O, z - 1), b = W.roomAt(x + O, z); if (a !== b && !(open(a) && open(b)) && !door.has('h' + z + ':' + (x + O))) seg(x, z, x + 1, z); }
    g.fillStyle = '#1f2a25'; g.textAlign = 'center'; g.textBaseline = 'middle'; const px = Math.max(10.5 * d, 1.35 * k);
    for (const r of W.ROOMS) { if (r.f !== f || r.kind === 'hall' || r.kind === 'void') continue; const rw = (r.x1 - r.x0) * k; g.font = `700 ${px}px "Gothic A1",sans-serif`; g.fillText(r.kind === 'stairs' ? '계단' : tidy(r.name), ((r.x0 + r.x1) / 2 - O) * k, (r.z0 + r.z1) / 2 * k, rw * .94); }
    if (!f) { g.fillStyle = '#b07a12'; g.fillRect(33 * k, 36.2 * k, 1 * k, 1.4 * k); g.fillStyle = '#6b4705'; g.font = `800 ${px * .92}px "Gothic A1",sans-serif`; g.textAlign = 'right'; g.fillText('배전함', 32.6 * k, 36.9 * k, 7 * k); }
    if (G.chase && !boss()) for (const q of G.st.values()) if (q.code === 4 && q.box >= 0) { const b = W.BOXES[q.box]; if (W.fl(b.cx) !== f) continue; g.fillStyle = css(colorOf(person(q.i))[1]); g.strokeStyle = '#b3241a'; g.lineWidth = .4 * k; g.beginPath(); g.arc((b.cx - O) * k, b.cz * k, .8 * k, 0, 7); g.fill(); g.stroke(); }
    if (G.chase) { for (const q of G.gens.values()) if (W.fl(q.x) === f) { const x = (q.x - O) * k, z = q.z * k, s = 1.3 * k; g.fillStyle = q.on ? '#e0a21a' : '#5c6660'; g.fillRect(x - s, z - s * .7, s * 2, s * 1.4); g.fillStyle = '#fff'; g.font = `800 ${1.2 * k}px "Gothic A1",sans-serif`; g.textAlign = 'center'; g.fillText(q.on ? '켜짐' : '발전', x, z + .05 * k, s * 1.9); } if (boss()) { g.fillStyle = '#b3241a'; for (const t of G.traps) if (!t.shut && W.fl(t.x) === f) { g.beginPath(); g.arc((t.x - O) * k, t.z * k, .4 * k, 0, 7); g.fill(); } for (const p of G.pings) if (W.fl(p.x) === f) { g.strokeStyle = '#b3241a'; g.lineWidth = .3 * k; g.beginPath(); g.arc((p.x - O) * k, p.z * k, 1.4 * k, 0, 7); g.stroke(); } } }
    if (W.fl(at.x) === f) { g.save(); g.translate((at.x - O) * k, at.z * k); g.rotate(at.yaw); g.fillStyle = '#b3241a'; g.strokeStyle = '#fff'; g.lineWidth = .18 * k; const s = Math.max(.95 * k, 7 * d); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .7, s * .75); g.lineTo(0, s * .4); g.lineTo(-s * .7, s * .75); g.closePath(); g.stroke(); g.fill(); g.restore(); }
    $('count').textContent = `둘러본 곳 ${listed.filter(r => visited.has(r.id)).length} / ${listed.length}`;
  }

  // ---- 판 하나 ---- 규칙은 host.js(서버 또는 이 기기 안)에 있고, 여기서는 받은 것을 보여 주기만 함
  const P = W.PANEL, BITE = Host.BITE, SCENE = Host.SCENE; let NEED = Host.NEED, HOLD = Host.HOLD, G, steps = 0, target = null, M = null, draft = null, sure = undefined, meetT = 0;
  const COLORS = [['빨강', [.62, .05, .04]], ['파랑', [.05, .14, .6]], ['노랑', [.75, .52, .04]], ['초록', [.04, .34, .1]], ['주황', [.8, .22, .02]], ['하늘', [.12, .5, .66]], ['분홍', [.78, .22, .4]], ['보라', [.25, .06, .48]], ['하양', [.72, .74, .72]]];
  const CLUES = { shadow: '그림자가 없었다', step: '발소리가 한 박자 늦었다', flicker: '손전등이 가끔 깜빡였다' }, NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  const self = { i: 0, get x() { return me.x; }, get z() { return me.z; }, get gone() { return G.dead || G.dying > 0; }, get color() { return G.mine; }, get yaw() { return me.yaw; } }, person = i => i === 0 ? self : G.agents[i - 1];
  function newGame(m) { // m: 서버가 보낸 시작 소식. 없으면 제목 화면용 빈 판
    M = null; draft = null; meetT = 0; sure = undefined; target = null; const cols = m ? m.cols.map(c => COLORS[c]) : [COLORS[0]]; if (m) { NEED = m.need; HOLD = m.hold; }
    G = { mine: cols[0], agents: cols.slice(1).map((color, i) => ({ i: i + 1, id: i, color, x: 28, z: 34, yaw: 0, head: 0, stride: 0, amp: 0, torch: true, run: false, bare: false, grab: false, hid: true, gone: false })), bodies: [], scenes: [], stains: [], known: m ? m.known.map(i => cols[i][0]) : [], fresh: [], odd: COLORS[m ? m.ac : 1], dead: false, out: false, dying: 0, killer: null, watch: 0, fuses: m ? m.f.map(fuse) : [], opened: new Map(m ? m.o.map(i => [i, -9]) : []), lit: new Map(), hint: [], peek: null, carry: 0, placed: m ? m.placed : 0, put: 0, power: 0, gate: 0, t: m ? m.tm : 0, seen: 0, app: null, trail: [], snaps: [], late: [], lag: 0, sounds: [], off: null, clock: null, jit: 0, q: m ? m.q : 0, live: !!m, sent: 0, busy: 0, chase: !!m && m.c !== undefined, gi: m && m.c !== undefined ? m.c : -1, gw: m && m.w || 3.5, st: new Map(), x: [0, 0, 0], marks: [], dread: 0, act: null, hat: null, last: false, dip: 0, traps: [], gens: new Map(), genN: 0, floors: null, phone: -1, cop: 0, raid: null, pings: [], beam: null }; document.body.classList.toggle('chase', G.chase); document.body.classList.toggle('boss', boss()); $('team').replaceChildren(); hintFor();
    document.body.classList.remove('ghosted'); $('veil').classList.remove('on'); $('act').classList.remove('on'); $('act').dataset.t = '';
    W.gateOpen = false; room = null; for (const i of ['fear', 'flash']) $(i).style.opacity = 0; document.body.classList.remove('slit'); $('work').classList.remove('on'); $('toast').classList.remove('on'); $('call').classList.remove('on'); $('siren').style.opacity = 0; $('cop').textContent = ''; $('cop').classList.remove('on'); $('bMore').classList.remove('on'); $('dip').style.opacity = 0; callT = 0; statueA = Math.PI; statueSeen = false; Gimmick.reset(m ? m.cols.length : 6); if (!m || !m.re) { visited.clear(); steps = 0; } const at = m ? { x: m.x, z: m.z, yaw: m.y } : W.spawn; Object.assign(me, at, { pitch: 0, vx: 0, vz: 0, torchOn: true, torch: 1, tyaw: at.yaw, tpitch: 0, wind: 1, spent: false, rest: 0 }); roster(); setRun(false); if (boss()) me.torchOn = false; $('bTorch').setAttribute('aria-pressed', true); goal(); if (baked) bake();
  }
  const fuse = f => ({ id: f[0], x: f[1], y: f[2], z: f[3], a: f[4], got: false, box: f[5] });
  let baked = false; const gateItems = () => { const o = G.gate * G.gate * (3 - 2 * G.gate) * 1.35, r = [{ mesh: 'leaf', m: put3(27, 0, 37.92, -o) }, { mesh: 'leaf', m: put3(29, 0, 37.92, Math.PI + o) }]; if (!W.gateOpen) r.push({ mesh: 'chain', m: put3(28, 0, 37.92, Math.PI) }); return r; };
  const bake = () => { baked = true; Engine.bakeMoon([{ mesh: 'statue', m: put3(W.STATUE.x, .95, W.STATUE.z, 0) }, ...gateItems()]); };
  function goal() { const gen = G.chase && !G.cop && !G.raid ? `, 발전기 ${G.genN} / ${Chase.R.gens}` : ''; $('goal').textContent = boss() ? (W.gateOpen ? '정문이 열렸다. 달아나는 사람을 막기' : `학생들의 배전함 ${G.placed} / ${NEED}${gen}`) : G.dead ? `${G.out ? '먼저 빠져나왔다' : `배전함 ${G.placed} / ${NEED}`}, 구경하는 사람: ${G.watching ? G.watching.color[0] : ''}` : W.gateOpen ? '정문이 열렸다. 밖으로 나가기' : `배전함 ${G.placed} / ${NEED}` + (G.carry ? `, 가진 퓨즈 ${G.carry}개` : '') + gen + (G.last ? ', 마지막 퓨즈는 지하 2층' : ''); }
  const css = c => `rgb(${c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join(',')})`;
  function roster() { for (const id of ['dots', 'names']) $(id).replaceChildren(...[G.mine, ...G.agents.map(a => a.color)].map((c, i) => { const s = document.createElement('span'), d = document.createElement('i'); d.style.background = css(c[1]); if (G.known.includes(c[0]) || (!i && G.dead && !G.out)) s.className = 'out'; s.append(d); if (id === 'names') s.append(i ? c[0] : `나 (${c[0]})`); return s; })); }

  // ---- 연결 ---- 혼자 하기는 이 기기 안의 규칙과, 친구와 하기는 인터넷 서버와 주고받음
  let link = null, inn = { l: [], ai: 0, code: '' }, simT = 0; const net = { ws: null, code: '', key: null, name: '', tries: 0, heard: 0, on: false, lastPing: 0, ms: 0, drops: 0, srv: {}, back: false, wiped: false };
  const now = () => link && link.solo ? simT : performance.now(), send = o => { if (link) link.send(o); };
  function solo(kind = 'hide') { lastKind = kind; quit(); const h = new Host.Room({ solo: true, mode: kind === 'hide' ? 'hide' : 'chase', pick: kind === 'crew' ? 'a' : 'r', habit: store.get('habit', null), last: store.get('rooms', []), onEnd: r => { if (r.habit) store.set('habit', Habit.merge(store.get('habit', null), r.habit)); } }), id = h.join(s => handle(JSON.parse(s)), { n: '나', teach: opt.teach ? 1 : 0 }); link = { solo: true, h, acc: 0, send: o => h.receive(id, JSON.stringify(o)) }; Sound.init(); send({ t: 'start' }); store.set('rooms', h.last); }
  function quit() { net.on = false; if (net.ws) { const w = net.ws; net.ws = null; try { w.send('{"t":"bye"}'); w.close(); } catch { } } link = null; net.key = null; net.code = ''; $('lost').hidden = true; }
  const wsBase = () => location.origin.replace(/^http/, 'ws');
  function dial(fresh) {
    const w = new WebSocket(`${wsBase()}/ws/${net.code}${fresh ? '?new=1' : ''}`); net.ws = w; net.on = true;
    w.onopen = () => { net.heard = performance.now(); w.send(JSON.stringify({ t: 'join', n: net.name, key: net.key, teach: opt.teach ? 1 : 0 })); link = { solo: false, send: o => { if (w.readyState === 1) w.send(JSON.stringify(o)); } }; };
    w.onmessage = e => { if (net.ws !== w) return; net.heard = performance.now(); net.tries = 0; $('lost').hidden = true; handle(JSON.parse(e.data)); };
    w.onclose = e => { if (net.ws !== w || !net.on) return; if (e.code === 4001) { net.on = false; return kicked('다른 창에서 같은 자리로 들어와서 연결을 끊었어요'); } if (!net.key || net.tries > 25) { net.on = false; return kicked(net.key ? '연결이 끊겼어요. 방 번호로 다시 들어가 보세요' : '서버에 연결하지 못했어요'); } net.tries++; net.drops++; $('lost').hidden = false; setTimeout(() => { if (net.on && net.ws === w) dial(false); }, Math.min(3000, 400 + net.tries * 250)); };
  }
  function kicked(t) { quit(); G.live = false; release(); show('lobby'); entry(t); }
  function handle(m) {
    switch (m.t) {
      case 'hi': net.back = net.tries > 0 || G.live; net.key = m.key; if (m.code) net.code = m.code; break;
      case 'full': net.on = false; kicked('방이 꽉 찼어요. 여섯 명까지 들어갈 수 있어요'); break; case 'busy': net.on = false; kicked('이미 시작한 방이에요. 판이 끝나면 들어갈 수 있어요'); break; case 'none': net.on = false; kicked('그런 번호의 방이 없어요'); break;
      case 'lobby': inn = m; if (G.live && !m.live && net.back) { net.back = false; G.live = false; release(); net.wiped = true; show('lobby'); drawInn(); break; } if (mode === 'lobby' || (mode !== 'end' && !m.live && !G.live)) { show('lobby'); drawInn(); } break;
      case 'pong': net.ms = Math.round(performance.now() - m.a); net.srv = m; break;
      case 'begin': net.back = net.wiped = false; release(); newGame(m); start(); break;
      case 's': snap(m); break;
      case 'fu': { const f = G.fuses.find(f => f.id === m.i); if (f) f.got = true; break; } case 'fa': G.fuses.push(...m.f.map(fuse)); break;
      case 'op': if (!G.opened.has(m.i)) G.opened.set(m.i, G.t); if (m.f) G.fuses.push(fuse(m.f)); else if (G.mineOpen === m.i && W.BOXES[m.i].k < 2 && Math.random() < .08) G.peek = { b: W.BOXES[m.i], t: 0 }; break;
      case 'tn': if (!G.traps.some(t => t.i === m.i)) G.traps.push({ i: m.i, x: m.x, z: m.z, a: m.a, t: G.t }); break;
      case 'tx': { const t = G.traps.find(t => t.i === m.i); G.traps = G.traps.filter(q => q !== t); if (m.h) { G.traps.push({ i: -1, x: m.x, z: m.z, a: t ? t.a : 0, shut: G.t }); if (boss()) { G.pings.push({ x: m.x, z: m.z, t: G.t }); toast(`덫에 걸렸다. ${(W.roomAt(m.x, m.z) || { name: '' }).name}`); } else if (m.me) toast('덫을 밟았다'); } else if (boss()) toast('덫 하나가 풀렸다'); break; }
      case 'gn': for (const [i, on, x, z, d] of m.l) { const g = G.gens.get(i); if (g) { if (on && !g.on) g.t = G.t; g.on = on; } else if (x !== undefined) G.gens.set(i, { i, x, z, d, on, t: -9 }); } break;
      case 'gc': if (m.n !== G.genN) toast(`발전기가 ${m.n > G.genN ? '켜졌다' : '꺼졌다'}. ${Math.min(m.n, 7)} / ${Chase.R.gens}`); G.genN = m.n; G.floors = m.l || null; team(); goal(); break;
      case 'fl': G.beam = { x: m.x, z: m.z, t: G.t, d: 1.1, who: 1 }; break; case 'gf': { const g = G.gens.get(m.i); if (g) { G.beam = { x: g.x, z: g.z, t: G.t, d: 4 }; G.pings.push({ x: g.x, z: g.z, t: G.t }); toast(`발전기가 켜졌다. ${(W.roomAt(g.x, g.z) || { name: '' }).name} (${G.genN} / ${Chase.R.gens})`); } break; }
      case 'ph': if (m.i < 0) { if (G.phone >= 0) toast('발전기가 꺼져서 전화가 끊겼다'); G.phone = -1; break; } G.phone = m.i; if (m.i === 0) call('전화가 연결된다. 경찰에 전화할 수 있다!'); else toast(`${jo(colorOf(person(m.i))[0], '이', '가')} 경찰에 전화할 수 있다`); break;
      case 'cop': G.cop = m.s; G.phone = -1; goal(); call(boss() ? '누군가 경찰에 전화했다!\n경찰이 오기 전에 모두 잡으세요' : '경찰이 오고 있다!\n쓰러지거나 갇힌 친구를 구하고 버티세요'); break;
      case 'cops': G.cop = 0; G.raid = { t: 0, s: m.s }; release(); call('경찰이 학교에 들어왔다'); break;
      case 'cl': G.opened.delete(m.i); if (m.in) toast('안에 누가 숨어 있다'); break; case 'st': status(m.l); break; case 'nd': NEED = m.n; goal(); toast(`한 명이 사라져서 이제 퓨즈 ${m.n}개면 된다`); break; case 'cd': { const c = colorOf(person(m.v)); if (!G.known.includes(c[0])) G.known.push(c[0]); roster(); break; }
      case 'pl': G.placed = m.n; goal(); break; case 'gate': W.gateOpen = true; G.placed = NEED; goal(); break;
      case 'kl': seize(m); break; case 'tp': Object.assign(me, { x: m.x, z: m.z, vx: 0, vz: 0 }); G.q = m.q; if (m.h) { G.dip = 1; me.pitch = me.tpitch = 0; me.yaw = me.tyaw = m.y; if (G.hat) G.hat.o ||= G.t - 9; } break; case 'ht': G.hat = { x: W.HATCH[m.k][0], z: W.HATCH[m.k][1], d: W.HATCH[m.k][2], o: m.o ? G.t - 9 : 0 }; break; case 'lid': if (G.hat) G.hat.o ||= G.t; break; case 'last': G.last = !!m.v; if (m.v) call('마지막 퓨즈는 지하 2층에 있습니다!\n지하 2층의 입구를 찾으세요!'); goal(); break;
      case 'dead': enterShade(); goal(); break; case 'esc': G.out = true; enterShade(); goal(); break;
      case 'meet': openMeet(m); break; case 'say': addLog(m); break; case 'voted': if (M) { const p = person(m.i); if (!M.votes.has(p)) M.votes.set(p, null); drawPeople(); } break; case 'res': verdict(m); break;
      case 'back': back(m); break; case 'end': finish(m); break;
    }
  }
  // 0.1초마다 오는 소식을 모아 두고, 아주 조금 늦게 재생해서 부드럽게 이어 그림
  function snap(m) {
    if (!G.live) return; const t = now(), D = G.late; D.push([t, t - m.k]); while (D.length > 2 && t - D[0][0] > 4000) D.shift(); G.off = Math.min(...D.map(q => q[1])); const l = D.map(q => q[1] - G.off).sort((a, b) => a - b); G.jit = l[Math.floor((l.length - 1) * .92)]; G.snaps.push({ T: m.k, e: new Map(m.e.map(e => [e[0], e])), a: m.a }); while (G.snaps.length > 14) G.snaps.shift();
    if (performance.now() > G.busy) { G.carry !== m.c && ((G.carry = m.c), goal()); G.put = m.u; } G.hint = m.h || []; if (m.x) G.x = m.x; if (m.v) G.sounds.push(...m.v); if (m.b) for (const b of m.b) if (!G.bodies.some(q => q.id === b[0])) G.bodies.push(corpseOf(b));
  }
  const corpseOf = b => ({ id: b[0], who: b[1], x: b[2], z: b[3], fx: b[4], fz: b[5], yaw: b[6], torch: !!b[7], color: b[1] ? G.agents[b[1] - 1].color : G.mine }), turnTo = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  function motion(dt) {
    const L = G.snaps; if (!L.length || G.off === null) return; const need = link && link.solo ? 115 : Math.min(480, 115 + G.jit); if (!G.lag) G.lag = need; G.lag += (need - G.lag) * Math.min(1, dt * (need > G.lag ? 4 : .5)); const want = now() - G.off - G.lag; if (G.clock === null || Math.abs(want - G.clock) > 1200) G.clock = want; G.clock += dt * 1000 * (1 + Math.max(-.25, Math.min(.35, (want - G.clock) / 400))); G.clock = Math.min(G.clock, L[L.length - 1].T + 180);
    let i = L.length - 1; while (i > 0 && L[i].T > G.clock) i--; let A = L[i], B = L[i + 1], t; if (B) t = Math.max(0, Math.min(1, (G.clock - A.T) / (B.T - A.T))); else if (i > 0 && L[i].T - L[i - 1].T < 350) { A = L[i - 1]; B = L[i]; t = Math.min(2.2, (G.clock - A.T) / (B.T - A.T)); } else t = 0; // 소식이 늦으면 가던 방향으로 조금 더 보냄
    for (const a of G.agents) { const p = A.e.get(a.i), q = B && B.e.get(a.i), u = p || q; if (!u) { a.hid = true; a.gone = true; continue; } const v = q || p, w = p || q, far = W.fl(w[1]) !== W.fl(v[1]) ? 0 : Math.hypot(w[1] - v[1], w[2] - v[2]), k = far > 3 ? Math.min(1, Math.round(t)) : t, X = W.rx(w[1]) + (W.rx(v[1]) - W.rx(w[1])) * k, z = w[2] + (v[2] - w[2]) * k, F = (t < .5 ? w : v)[1];
      const x = X + W.fl(F) * W.OFF, mv = a.hid ? 0 : Math.hypot(W.rx(x) - W.rx(a.x), z - a.z); a.x = x; a.z = z; a.yaw = turnTo(w[3], v[3], Math.min(1, t)); a.head = w[4] + (v[4] - w[4]) * Math.min(1, t); let s = v[5] - w[5]; if (s < -100) s += 200; a.stride = w[5] + s * t; a.amp += (Math.min(1, mv / dt / 2) - a.amp) * (1 - Math.exp(-dt * 9)); const f = (t < .5 ? w : v)[6]; a.torch = !!(f & 1); a.run = !!(f & 2); a.bare = !!(f & 4); a.grab = !!(f & 8); a.dazed = !!(f & 16); a.hid = a.gone = false; }
    const ghost = (B || A).a; if (ghost) { if (!G.app || G.app.out) G.app = { x: ghost[0], z: ghost[1], c: G.odd, a: ghost[2], t: 0, out: 0, noted: false }; else { G.app.x += (ghost[0] - G.app.x) * Math.min(1, dt * 10); G.app.z += (ghost[1] - G.app.z) * Math.min(1, dt * 10); } } else if (G.app && !G.app.out) G.app.out = .001;
    if (G.app) { const g = G.app; g.t += dt; if (g.out && (g.out += dt) > .22) G.app = null; else if (!g.noted && g.t > .5 && !G.dead) { const dx = g.x - me.x, dz = g.z - me.z; if ((dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / Math.hypot(dx, dz) > .75) { g.noted = true; G.seen++; } } }
    if (G.sounds.length) { const ear = G.dead ? { x: cam.lx, z: cam.lz } : me; G.sounds = G.sounds.filter(s => { if (s[0] > G.clock) return true; if (G.clock - s[0] < 400 && boss() && s[3]) { G.marks.push({ x: s[1], z: s[2], t: G.t }); if (G.marks.length > 60) G.marks.shift(); } if (G.clock - s[0] < 400) Sound.at(W, ear, s[1], s[2], !!s[3]); return false; }); }
  }

  // ---- 추격 모드 ---- 한 사람이 귀신이 되어 쫓음. 규칙은 chase.js, 여기서는 상태와 화면만
  const boss = () => !!G && G.chase && G.gi === 0, NONE = { code: 0, locks: 0, left: 0, box: -1 }, mine = () => G.st.get(0) || NONE, STATE = ['', '다침', '쓰러짐', '끌려가는 중', '갇힘', '숨는 중', '사라짐', '빠져나감'], where = b => (W.roomAt(b.sx, b.sz) || { name: '' }).name;
  let callT = 0; const call = t => { $('call').textContent = t; $('call').classList.add('on'); callT = 8; };
  let toastT = 0; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); toastT = 3.4; };
  function status(l) {
    const was = G.st; G.st = new Map(l.map(([i, code, locks, left, box, f]) => [i, { code, locks, left, box, i, safe: !!(f & 1), still: !!(f & 2) }]));
    for (const [i, s] of G.st) { const o = was.get(i) || NONE; if (i === 0 && s.safe && !o.safe && o.code < 2) toast(`친구를 구했다. ${Chase.R.guard[0]}초 동안 맞지 않는다`); if (o.code === s.code) continue; const c = colorOf(person(i))[0], me0 = i === 0;
      if (s.code === 4) toast(me0 ? s.locks === 1 ? `사물함에 갇혔다. ${Chase.R.self}초 뒤에 스스로 나갈 수 있다` : '사물함에 갇혔다. 친구가 꺼내 주기를 기다리기' : `${jo(c, '이', '가')} 갇혔다. ${where(W.BOXES[s.box])}`); else if (s.code === 2 && !boss()) toast(me0 ? '쓰러졌다' : `${jo(c, '이', '가')} 쓰러졌다`); else if (s.code === 7 && !me0) toast(`${jo(c, '이', '가')} 빠져나갔다`); else if (o.code === 4 && s.code < 2) toast(me0 ? `풀려났다. ${Chase.R.guard[1]}초 동안 맞지 않고 숨도 차지 않는다` : `${jo(c, '이', '가')} 풀려났다`); else if (me0 && s.code === 1 && o.code === 0) toast('다쳤다. 한 번 더 맞으면 쓰러진다');
      if (me0 && s.code >= 2 && s.code <= 5) { G.put = 0; me.vx = me.vz = 0; if (s.code !== 5) setRun(false); if (s.box >= 0) { const b = W.BOXES[s.box]; me.yaw = me.tyaw = Math.atan2(b.sx - b.cx, -(b.sz - b.cz)); me.pitch = 0; } } }
    document.body.classList.toggle('slit', !G.dead && (mine().code === 4 || mine().code === 5) && !boss()); team(); teamT = .25; goal();
  }
  let teamT = 0; function team() { $('team').replaceChildren(...[...G.st.values()].sort((a, b) => a.i - b.i).map(s => { const p = el('p', 'c' + s.code), c = colorOf(person(s.i)); p.append(dot(c), el('b', '', s.i ? c[0] : '나')); const more = s.code === 4 && s.box >= 0 ? ' ' + where(W.BOXES[s.box]) : ''; if (s.code) p.append(el('span', '', STATE[s.code] + (s.left > 0 ? ` ${Math.ceil(s.left)}초` : '') + (s.still ? ' 멈춤' : '') + more)); if (s.safe && s.code < 2) p.append(el('span', 'ok', '보호')); if (!s.i && s.code === 4 && G.x[3] >= 0) p.append(el('span', 'ok', G.x[3] ? `${G.x[3]}초 뒤 나갈 수 있음` : '나갈 수 있음')); const n = el('em', '', '●'.repeat(Math.min(2, s.locks))); if (s.locks && s.code < 6) p.append(n); return p; })); if (G.floors && !G.raid) $('team').append(powerList()); }
  // 층마다 발전기가 몇 개 있고 몇 개 켜져 있는지
  function powerList() { const d = el('div', 'pw'); d.append(el('b', '', '발전기')); for (const [f, name] of [[1, '2층'], [0, '1층'], [2, '지하 1층'], [3, '지하 2층']]) { const [on, all] = G.floors[f], p = el('p'), s = el('span'); for (let i = 0; i < all; i++) s.append(el('u', i < on ? 'on' : '')); p.append(el('b', '', name), s, el('em', '', `${on} / ${all}`)); d.append(p); } return d; }
  // 가까운 것 고르기. undefined면 원래 하던 대로(퓨즈, 문 열기, 배전함)
  function chaseTarget() {
    const near = (x, z, R) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); return W.fl(x) === W.fl(me.x) && d < R && (d < .7 || (dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d > .4) ? d : 0; }, shut = [...G.st.values()].filter(s => s.code === 4).map(s => s.box);
    const pickBox = f => { let r = null, k = 9; for (const b of Chase.LOCKERS) if (W.fl(b.cx) === W.fl(me.x) && f(b)) { const d = near(b.cx, b.cz, 1.75); if (d && d < k && real2(b) < 1.8 && !W.sight(me.x, me.z, b.sx, b.sz).solid) { k = d; r = b; } } return r; }, real2 = b => Math.hypot(b.sx - me.x, b.sz - me.z);
    if (boss()) {
      if (G.x[0] > 0) return null; if (G.x[2]) { const b = pickBox(b => !shut.includes(b.id)); return b ? { go: { k: 'lock', i: b.id }, say: '사물함에 가두기', hot: true } : null; }
      if (G.x[1] <= 1.6) for (const s of G.st.values()) if (s.code === 2) { const p = person(s.i); if (!p.hid && near(p.x, p.z, 2.1)) return { go: { k: 'lift' }, say: s.locks >= 2 ? '처형하기' : '들어 올리기', hot: s.locks >= 2 }; }
      const b = pickBox(b => !G.opened.has(b.id) && !shut.includes(b.id)); return b ? { go: { k: 'seek', i: b.id }, say: '사물함 뒤지기' } : null;
    }
    const my = mine().code; if (my === 5) return { go: { k: 'out' }, say: '나가기' }; if (my === 4 && G.x[3] === 0) return { go: { k: 'out' }, say: '스스로 나가기' }; if (my >= 2) return null; if (G.x[1]) return null;
    for (const s of G.st.values()) if (s.code === 4) { const b = W.BOXES[s.box]; if (near(b.cx, b.cz, 2) && real2(b) < 1.9) return { go: { k: 'aid', w: s.i }, say: '꺼내 주기' }; }
    for (const code of [2, 1]) for (const s of G.st.values()) if (s.code === code && s.i) { const p = person(s.i); if (!p.hid && near(p.x, p.z, code === 2 ? 1.9 : 1.5) && (code === 2 || p.amp < .3)) return { go: { k: 'aid', w: s.i }, say: code === 2 ? '일으키기' : '치료하기' }; }
    if (G.carry && !W.gateOpen && near(P.x - .1, P.z, 2)) return undefined;
    const b = pickBox(b => G.opened.has(b.id) && G.t - G.opened.get(b.id) > .5 && !G.fuses.some(f => f.box === b.id && !f.got)); if (b) { const alt = !W.gateOpen && G.fuses.some(f => !f.got && near(f.x, f.z, 1.75)); if (!alt && !Chase.LOCKERS.some(q => q !== b && !G.opened.has(q.id) && !shut.includes(q.id) && near(q.cx, q.cz, 1.7) && near(q.cx, q.cz, 1.7) < near(b.cx, b.cz, 1.75))) return { go: { k: 'hide', i: b.id }, say: '사물함에 숨기' }; } return undefined;
  }
  function hit() { if (!boss() || mode !== 'play' || G.act) return; G.swing = G.x[1] > 0 || G.x[0] > 0 || G.x[2] ? G.swing || 0 : .45; send({ t: 'act', k: 'hit' }); }
  function chaseHud(dt) {
    if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on'); G.swing = Math.max(0, (G.swing || 0) - dt); for (const s of G.st.values()) if (s.left > 0 && !s.still) s.left = Math.max(.1, s.left - dt); if ((teamT -= dt) < 0) { teamT = 1; team(); }
    const my = mine(), lvl = boss() || G.dead ? 0 : G.x[0]; G.dread += ((lvl ? .14 + lvl * .16 : 0) - G.dread) * Math.min(1, dt * 3); $('fear').style.opacity = G.dread < .01 ? 0 : G.dread * (.78 + .22 * Math.sin(time * (2 + lvl * 2.2))); $('flash').style.opacity = boss() ? Math.min(.96, Math.max(0, G.x[0] / 1.6)) : 0;
    { const b = boss(), n = b ? G.x[3] || 0 : 0, on = !G.raid && (b || (G.phone === 0 && [0, 1, 5].includes(mine().code))), s = b ? `덫 깔기 ${n}개` : '전화하기'; $('bMore').classList.toggle('on', on); $('bMore').classList.toggle('call', !b); $('bMore').disabled = b && !n; if ($('bMoreT').textContent !== s) $('bMoreT').textContent = s; const sub = b && !n && G.x[4] ? `${G.x[4]}초 뒤 하나` : ''; if ($('bMoreS').textContent !== sub) $('bMoreS').textContent = sub; }
    const w = boss() ? G.x[5] : G.x[1], n = boss() && G.x[1] > 0 ? 1 - Math.min(1, G.x[1] / Chase.R.coolHit) : 0, on = !G.raid && (!!w || n > 0); $('work').classList.toggle('on', on); if (on) $('work').firstElementChild.style.transform = `scaleX(${w ? w / 100 : n})`;
    if ((my.code === 4 || my.code === 5) && !boss()) { const b = W.BOXES[my.box]; if (b) { const out = Math.atan2(b.sx - b.cx, -(b.sz - b.cz)), d = Math.atan2(Math.sin(me.yaw - out), Math.cos(me.yaw - out)); me.yaw = out + Math.max(-.6, Math.min(.6, d)); me.pitch = Math.max(-.35, Math.min(.35, me.pitch)); } }
  }
  // 경찰이 올 때까지 남은 시간과, 경찰이 들어온 장면
  function raid(dt) {
    if (G.cop > 0) G.cop = Math.max(0, G.cop - dt); const s = G.cop > 0 ? `경찰 도착까지 ${Math.floor(Math.ceil(G.cop) / 60)}:${String(Math.ceil(G.cop) % 60).padStart(2, '0')}` : ''; if ($('cop').textContent !== s) { $('cop').textContent = s; $('cop').classList.toggle('on', !!s); $('cop').classList.toggle('soon', G.cop > 0 && G.cop < 20); }
    G.traps = G.traps.filter(t => !t.shut || G.t - t.shut < 2.5); G.pings = G.pings.filter(p => G.t - p.t < 10); if (!G.raid) return; const r = G.raid; r.t += dt; const k = Math.min(1, r.t * 2) * (r.t > 4 ? Math.max(0, 5 - r.t) : 1); $('siren').style.opacity = .5 * k; $('siren').style.background = `linear-gradient(90deg,rgba(214,32,28,${(.5 + .5 * Math.sin(r.t * 6)).toFixed(2)}),transparent 45%,transparent 55%,rgba(38,84,230,${(.5 - .5 * Math.sin(r.t * 6)).toFixed(2)}))`;
  }
  // 벽 너머로도 보이는 빛: 학생에게는 귀신의 자리, 귀신에게는 방금 켜진 발전기
  function beacon(yaw) {
    const b = G.beam, el = $('beam'), age = b ? G.t - b.t : 9; if (!b || age > b.d || mode !== 'play') { if (el.className) el.className = ''; return; } const at = G.dead ? { x: cam.lx, z: cam.lz } : me, dx = W.rx(b.x) - W.rx(at.x), dz = b.z - at.z, p = Engine.project(W.rx(b.x), W.height(b.x, b.z) + 1.3, b.z), off = Math.atan2(Math.sin(Math.atan2(dx, -dz) - yaw), Math.cos(Math.atan2(dx, -dz) - yaw)), out = !p || p[0] < .05 || p[0] > .95, x = out ? (off > 0 ? .94 : .06) : p[0], y = p && !out ? Math.max(.1, Math.min(.88, p[1])) : .5, k = b.who ? Math.min(1, age * 9) * Math.min(1, (b.d - age) * 3) : Math.min(1, age * 6) * Math.min(1, b.d - age) * (.75 + .25 * Math.sin(age * 5));
    el.className = b.who ? 'on who' : 'on'; el.style.left = x * 100 + '%'; el.style.top = y * 100 + '%'; el.style.opacity = k; el.firstElementChild.textContent = `${b.who ? '귀신' : '발전기'}, ${['1층', '2층', '지하 1층', '지하 2층'][W.fl(b.x)]}`;
  }
  const slump = () => G.raid ? Math.min(1, Math.max(0, G.raid.t - 1.1) / .8) : 0;
  // 서 있지 않을 때의 눈 위치
  function chaseEye() {
    if (G.act) { // 처형: 옆에서 둘을 바라봄
      const A = G.act, mx = (A.x + A.kx) / 2, mz = (A.z + A.kz) / 2; if (A.cx === undefined) { let best = -1; const a0 = Math.atan2(A.x - A.kx, A.z - A.kz); for (const o of [1.35, -1.35, 1, -1, 1.8, -1.8, 2.4, -2.4, .6, -.6]) { let d = .6; for (; d < 3; d += .2) { const x = mx + Math.sin(a0 + o) * (d + .3), z = mz + Math.cos(a0 + o) * (d + .3); if (W.sight(mx, mz, x, z).solid || W.fl(x) !== W.fl(mx)) break; } if (d > best + .3) { best = d; A.cx = mx + Math.sin(a0 + o) * d; A.cz = mz + Math.cos(a0 + o) * d; } } }
      return { eye: [W.rx(A.cx), 1.5 + W.height(A.cx, A.cz), A.cz], yaw: Math.atan2(mx - A.cx, -(mz - A.cz)), pitch: -.1 }; }
    if (boss()) { const k = slump(); return k ? { eye: [W.rx(me.x), 1.6 - 1.32 * k * k + W.height(me.x, me.z), me.z], roll: 1.1 * k * k } : null; } const s = mine();
    if (s.code === 2) return { eye: [W.rx(me.x), .5 + W.height(me.x, me.z) + Math.sin(time * 1.6) * .015, me.z], roll: .16 };
    if (s.code === 3) { const g = person(G.gi), h = g.yaw, sw = Math.sin(g.stride * Math.PI); return { eye: [W.rx(g.x) - Math.sin(h) * .42 + Math.cos(h) * .25, 1.5 + W.height(g.x, g.z) + Math.abs(sw) * .05, g.z + Math.cos(h) * .42 + Math.sin(h) * .25], yaw: h + Math.PI + Math.max(-.7, Math.min(.7, Math.atan2(Math.sin(me.yaw - h - Math.PI), Math.cos(me.yaw - h - Math.PI)))), pitch: -.38 + Math.max(-.3, Math.min(.4, me.pitch)), roll: .3 + sw * .05 }; }
    if (s.code === 4 || s.code === 5) { const b = W.BOXES[s.box]; if (b) { const x = b.cx + (b.sx - b.cx) * .5, z = b.cz + (b.sz - b.cz) * .5, sh = s.code === 4 ? Math.sin(time * 31) * .006 * (Math.sin(time * 1.3) > .4 ? 1 : 0) : 0; return { eye: [W.rx(x) + sh, 1.42 + W.height(b.sx, b.sz), z + sh] }; } }
    return null;
  }
  // 발전기와 덫
  function drawGear(items, lights) {
    const J = Engine.joint, f = W.fl(me.x), at = G.dead ? { x: cam.lx, z: cam.lz } : me, near = (x, z, d) => W.fl(x) === W.fl(at.x) && Math.hypot(x - at.x, z - at.z) < d;
    for (const g of G.gens.values()) { if (!near(g.x, g.z, 24)) continue; const A = g.d * Math.PI / 2, jit = g.on ? Math.sin(time * 47) * .004 : 0, m = put3(g.x + jit, 0, g.z, A); items.push({ mesh: 'gen', m }); const q = !g.on && G.x[1] && !boss() && target === null && Math.hypot(g.x - me.x, g.z - me.z) < 2 ? time * 9 : 0; items.push({ mesh: 'wheel', m: J(m, .44, .3, .0, g.on ? time * 21 : q, 0, Math.PI / 2) }); if (g.on) { items.push({ mesh: 'genLamp', m }); const k = Math.min(1, Math.max(0, (G.t - g.t) * 2)) * (.93 + .07 * Math.sin(time * 19)); lights.push({ p: [g.x, 1.5, g.z], c: [.85 * k, .58 * k, .26 * k], r: 6, b: [g.x - 6, g.z - 6, g.x + 6, g.z + 6], f: 0 }); } }
    if (G.beam && G.beam.who && G.t - G.beam.t < G.beam.d) { const k = Math.sin(Math.min(1, (G.t - G.beam.t) / G.beam.d) * Math.PI); lights.push({ p: [G.beam.x, 1.5, G.beam.z], c: [2.2 * k, 2 * k, 1.7 * k], r: 8, b: [G.beam.x - 8, G.beam.z - 8, G.beam.x + 8, G.beam.z + 8], f: 0 }); }
    for (const t of G.traps) { if (!near(t.x, t.z, 16)) continue; const age = t.shut ? G.t - t.shut : 0; items.push({ mesh: t.shut ? 'trapS' : 'trap', m: put3(t.x, .004, t.z, t.a), fade: t.shut ? Math.min(1, (2.5 - age) * 1.5) : 1, glow: boss() ? .9 : .5, tint: [1, 1, 1] }); if (boss() && !t.shut) lights.push({ p: [t.x, .3, t.z], c: [.3, .04, .02], r: 1.2, b: [t.x - 1.2, t.z - 1.2, t.x + 1.2, t.z + 1.2], f: 0 }); }
  }
  // 귀신, 쓰러진 사람, 들려 가는 사람, 갇힌 사물함, 귀신에게만 보이는 발자국
  function chaseDraw(items, blobs, lights, eye, yaw) {
    drawGear(items, lights); const g = person(G.gi), J = Engine.joint, heldS = [...G.st.values()].find(s => s.code === 3), acting = G.scenes.some(s => s.by === g);
    for (const s of G.st.values()) { const p = person(s.i); if (s.safe && s.i && s.code < 2 && !p.hid) { const k = .8 + .2 * Math.sin(time * 8); lights.push({ p: [p.x, 1.2, p.z], c: [.3 * k, .62 * k, .95 * k], r: 2.4, b: [p.x - 2.4, p.z - 2.4, p.x + 2.4, p.z + 2.4], f: 0 }); }
      if (s.code === 2 && s.i && !p.hid) { body(items, p.x, p.z, Math.PI - p.yaw, p.color[1], { stride: time * .5, amp: .25, head: 0, torch: null, breath: time * 2, glow: .16, lie: true }); blobs.push({ mesh: 'blob', m: put3(p.x, 0, p.z, 0, 1.3) }); }
      if (s.code === 4 && s.i && s.box >= 0) { const b = W.BOXES[s.box], k = .75 + .25 * Math.sin(time * 5 + s.i); if (W.fl(b.cx) !== W.fl(me.x)) continue; items.push({ mesh: 'gap0', m: put3(b.x, 0, b.z, b.a), fade: k, noShadow: true }); lights.push({ p: [b.sx, 1.1, b.sz], c: [.55 * k, .05 * k, .03 * k], r: 2.2, b: [b.cx - 2.2, b.cz - 2.2, b.cx + 2.2, b.cz + 2.2], f: 0 }); } }
    if (boss()) {
      if (G.dead || G.act) return; const h = yaw, fx = Math.sin(h), fz = -Math.cos(h), pt = (f, r, y) => [me.x + fx * f - fz * r, y, me.z + fz * f + fx * r], M = monster(items, blobs, G.mine[1], Math.PI - h, time), q = (G.swing || 0) / .45, sw = q > 0 ? Math.sin(Math.min(1, (1 - q) * 1.6) * Math.PI) : 0, b = Math.sin(me.stride * Math.PI) * .03 * me.bob, low = G.x[1] > 1.2 && !sw ? -.12 : 0, P0 = me.pitch * .5;
      for (const o of [1, -1]) M.arm(pt(.12, o * .34, 1.2), pt(.4 + sw * .1, o * (.46 - sw * .1), 1.13 + b * o + low + sw * .28 + P0 * .3), pt(.66 + sw * .32, o * (.36 - sw * .27), 1.2 + b * o + low + sw * (.32 - q * .3) + P0 * .5));
      if (heldS) { const p = person(heldS.i), at = pt(.62, .66, 0); body(items, at[0], at[2], 0, p.color[1], { stride: time * 1.4, amp: .5, head: 0, torch: null, breath: time, glow: .16, base: J(put3(at[0], .92, at[2], Math.PI - h, 1), .1, 0, .5, -1.5, 0, .2) }); }
      for (const m of G.marks) { const k = 1 - (G.t - m.t) / 7; if (k <= 0 || W.fl(m.x) !== W.fl(me.x)) continue; items.push({ mesh: 'splat1', m: put3(m.x, .02, m.z, m.t * 9, .3), fade: k, glow: 3, tint: [1, .1, .06], noShadow: true }); } G.marks = G.marks.filter(m => G.t - m.t < 7);
      if (heldS) for (const b of Chase.LOCKERS) if (W.fl(b.cx) === W.fl(me.x) && Math.hypot(b.cx - me.x, b.cz - me.z) < 16 && ![...G.st.values()].some(s => s.code === 4 && s.box === b.id) && !W.sight(me.x, me.z, b.sx, b.sz).solid) items.push({ mesh: 'gap0', m: put3(b.x, 0, b.z, b.a), fade: .55 + .3 * Math.sin(time * 4), noShadow: true });
      return;
    }
    if (g.hid || acting) return; if (mine().code === 3) return; const ang = Math.PI - g.yaw, fx = Math.sin(ang), fz = Math.cos(ang), pt = (f, r, y) => [g.x + fx * f + fz * r, y, g.z + fz * f - fx * r], M = monster(items, blobs, g.color[1], ang, time), sw = Math.sin(g.stride * Math.PI) * g.amp, y = 1.95 + Math.sin(time * 1.7) * .03 + Math.abs(sw) * .05; G.lunge = (G.lunge || 0) + ((g.grab ? 1 : 0) - (G.lunge || 0)) * .3; const k = G.lunge, z = g.dazed ? 1 : 0;
    if (slump() > .02) { const c = slump(); body(items, g.x, g.z, ang, g.color[1], { stride: 0, amp: 0, head: 0, torch: null, breath: 0, glow: .1, base: J(put3(g.x, 0, g.z, ang), 0, .2 * c, -.3 * c, 1.45 * c * c) }); return; }
    M.husk([g.x, g.z], .8, sw * .55); M.neck(pt(0, 0, .6), pt(.28 + k * .45, sw * .1, y - .12 - k * .4 - z * .3), pt(-.12, 0, 2.05 - z * .3), .1); M.head(pt(.5 + k * .55, sw * .1, y - k * .45 - z * .35), z * .5, .06 + sw * .06, .72 + k * .15, .22 + k * 1 + .06 * Math.sin(time * 9), k);
    for (const o of [1, -1]) M.arm(pt(0, o * .12, 1.05), pt(.12 + k * .2, o * (.62 - z * .2), 1.5 - k * .1 + z * .1), pt(.5 + k * .55 + o * sw * .16 - z * .15, o * (.5 - k * .25 - z * .35), .95 + k * .5 + z * .85));
    if (heldS && heldS.i) { const p = person(heldS.i); body(items, g.x, g.z, 0, p.color[1], { stride: time * 1.4, amp: .5, head: 0, torch: null, breath: time, glow: .16, base: J(put3(g.x, 1.32, g.z, ang, 1), .32, 0, .45, -1.45, 0, 0) }); }
    lights.push({ p: [g.x, 1.6, g.z], c: [.16, .012, .008], r: 2.4, b: [g.x - 2.4, g.z - 2.4, g.x + 2.4, g.z + 2.4], f: 0 });
  }
  const HINT = [...document.querySelectorAll('#hint span')].map(s => s.textContent);
  function hintFor() { const l = !G.chase ? HINT : boss() ? ['WASD 걷기, 스페이스나 클릭으로 공격, E 들어 올리기와 가두기, Q 덫 깔기', '왼쪽을 밀면 걷고 오른쪽을 밀면 둘러봐요. 덫은 1분마다 하나씩 늘어나요'] : ['Shift 달리기, E 열기, 줍기, 숨기, 구하기. 구석의 발전기 다섯 개를 켜면 경찰에 전화할 수 있어요', '구석의 발전기 다섯 개를 켜면 경찰에 전화할 수 있어요. 바닥의 덫을 조심해요']; document.querySelectorAll('#hint span').forEach((s, i) => { s.textContent = l[i]; }); }
  function chaseEnd(m, g) {
    const n = m.n, c = m.c || G.st.size, me0 = m.l[0], out = me0[3] === 2; $('red').style.opacity = $('fear').style.opacity = $('flash').style.opacity = 0; document.body.classList.remove('slit'); $('siren').style.opacity = 0; $('cop').textContent = ''; $('cop').classList.remove('on'); $('eTitle').textContent = m.po ? (boss() ? '경찰에게 쓰러졌다' : out ? '경찰이 구하러 왔다' : m.how === 'caught' ? '잡아먹혔다' : '경찰이 찾지 못했다') : boss() ? (!n ? '아무도 나가지 못했다' : n * 2 < c ? '사냥에 성공했다' : '너무 많이 놓쳤다') : out ? '학교를 빠져나왔다' : m.how === 'caught' ? '잡아먹혔다' : '학교에 남겨졌다';
    $('eGhost').textContent = boss() ? `나 (${g})` : g; $('eOut').textContent = `${c}명 중 ${n}명`; $('eLine').textContent = boss() ? (n * 2 < c ? '복도에는 다시 한 사람의 발소리만 남았다.' : '정문 밖에서 웃음소리가 멀어졌다.') : n ? `나온 사람은 ${NUM[n]} 명. 사물함 하나가 아직 닫혀 있다.` : '아침에 사물함을 모두 열어 보았지만 아무도 없었다.';
    if (m.po) $('eLine').textContent = n ? '경찰차 불빛 사이로 이름이 하나씩 불렸다.' : '경찰이 왔을 때 복도에는 아무도 서 있지 않았다.';
    $('eList').replaceChildren(...m.l.map(([i, kind, name, fate]) => { const li = el('li'); li.append(dot(colorOf(person(i))), el('b', '', i ? name || (kind === 2 ? '귀신' : 'AI 학생') : '나'), el('span', '', kind === 2 ? '귀신' : FATE[fate])); return li; })); $('eList').hidden = false; $('again').textContent = link && link.solo ? '다시 하기' : '대기실로'; $('home').hidden = false; $('again').focus();
  }
  // 대기실: 모드와 귀신 고르기
  function drawModes(host) {
    const c = inn.m === 'chase', name = k => k === 'r' ? '무작위' : k === 'a' ? 'AI' : (inn.l[k] || ['무작위'])[0]; for (const [id, v] of [['mdHide', !c], ['mdChase', c]]) { $(id).setAttribute('aria-pressed', v); $(id).disabled = !host; } $('mdNote').textContent = c ? '한 사람이 귀신이 되어 쫓아가요. 잡힌 친구는 사물함에서 꺼내 줄 수 있어요.' : '귀신은 AI가 맡아서 사람들 사이에 섞여 있어요. 신고하고 투표로 찾아내요.';
    $('gRow').hidden = !c; if (c) { $('gPick').replaceChildren(...['r', ...inn.l.map((_, i) => i), 'a'].map(k => { const b = el('button', '', name(k)); b.setAttribute('aria-pressed', inn.k === k || (k === 'r' && inn.k === -1)); b.disabled = !host; b.onclick = () => send({ t: 'pick', i: k }); return b; })); $('lSum').textContent = inn.k === 'a' ? `학생 ${inn.l.length + inn.ai}명, 귀신은 AI` : `귀신 한 명, 학생 ${inn.l.length + inn.ai - 1}명${inn.ai ? ` (AI ${inn.ai}명)` : ''}`; }
  }
  // ---- 잡아먹히는 장면 ----
  function seize(m) {
    const by = person(m.k), mine = m.v === 0, body = corpseOf(m.b); if (by === self) { G.act = { x: m.x, z: m.z, kx: m.kx, kz: m.kz }; release(); if (mode !== 'play') show('play'); } else Object.assign(by, { x: m.kx, z: m.kz }); G.scenes.push({ by, x: m.x, z: m.z, t: 0, mine, color: body.color, bit: false, ang: Math.atan2(m.x - m.kx, m.z - m.kz), body });
    if (mine) { G.carry = 0; G.put = 0; G.dying = BITE + .8; G.killer = by; release(); setRun(false); if (mode !== 'play') show('play'); goal(); }
  }
  function bite(s) {
    s.bit = true; if (!G.bodies.some(q => q.id === s.body.id)) G.bodies.push(s.body); const { x, z } = s, put = (mesh, m) => { G.stains.push({ mesh, m }); if (G.stains.length > 90) G.stains.shift(); };
    put('splat0', put3(x, 0, z, Math.random() * 6, 2.3)); for (let k = 0; k < 9; k++) { const a = Math.random() * 6.283, d = .5 + Math.random() * 1.6, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (!W.sight(x, z, px + Math.sin(a) * .35, pz + Math.cos(a) * .35).solid) put('splat' + (1 + k % 3), put3(px, 0, pz, a, .55 + Math.random() * .8)); }
    // 가까운 벽에도 튐
    for (const [dx, dz, a] of [[1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [0, -1, 0]]) for (let k = 0; k < 2; k++) { const line = dx ? (dx > 0 ? Math.ceil(x) : Math.floor(x)) + dx * k : (dz > 0 ? Math.ceil(z) : Math.floor(z)) + dz * k, dist = Math.abs(line - (dx ? x : z)); if (dist > 1.7) break; const off = (Math.random() - .5) * .5, wx = dx ? line : x + off, wz = dz ? line : z + off; if (!W.sight(x, z, wx + dx * .05, wz + dz * .05).solid) continue; for (let q = 0; q < 3; q++) { const o = (Math.random() - .5) * .9, px = dx ? line - dx * .092 : wx + o, pz = dz ? line - dz * .092 : wz + o, e = dx ? pz : px, r = .3; if (Math.floor(e - r) !== Math.floor(e + r) && (!W.sight(x, z, dx ? wx + dx * .05 : e - r, dz ? wz + dz * .05 : e - r).solid || !W.sight(x, z, dx ? wx + dx * .05 : e + r, dz ? wz + dz * .05 : e + r).solid)) continue; const m = put3(px, .55 + Math.random() * .75, pz, a, .5 + Math.random() * .6); put('wall' + q % 2, m); } break; }
  }
  // 불이 꺼진 사이에 둘레를 도는 발소리 [시각, 옆, 앞]
  const PACE = [[1.0, 2.2, 1.6], [1.12, -1.7, 1.2], [1.24, 1.2, -1.8], [1.36, -1, -2.1], [1.5, -.6, -1.3], [1.6, .4, -1.1], [1.72, .5, .9], [1.84, -.6, .8], [1.95, 0, .7]];
  function scenes(dt) { for (const s of G.scenes) { s.t += dt; s.n ||= 0; while (opt.gore && s.n < PACE.length && s.t >= PACE[s.n][0]) { const q = PACE[s.n++]; if (s.mine || (!G.dead && watching(s))) Sound.ring(W.surface(s.x, s.z), W.rx(s.x) + q[1], s.z + q[2], W.height(s.x, s.z)); } if (!s.bit && s.t >= BITE) bite(s); } if (G.act && !G.scenes.some(s => s.by === self && s.t < SCENE)) G.act = null; if (G.scenes.some(s => s.t >= SCENE)) G.scenes = G.scenes.filter(s => s.t < SCENE); }

  // ---- 신고, 회의, 투표 ----
  const jo = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 44032) % 28 ? a : b), colorOf = p => p === self ? G.mine : p.color, nameOf2 = p => colorOf(p)[0], roomName = i => W.ROOMS[i] ? W.ROOMS[i].name : '바깥';
  const SAY = { accuse: m => `${jo(nameOf2(m.who), '이', '가')} 범인이야`, clear: m => m.who === m.from ? '나는 아니야' : `${jo(nameOf2(m.who), '은', '는')} 아니야`, me: m => `나는 ${roomName(m.room)}에 있었어`, with: m => `${jo(nameOf2(m.who), '이랑', '랑')} 같이 있었어`, saw: m => `${jo(nameOf2(m.who), '을', '를')} ${roomName(m.room)}에서 봤어`, ask: m => `${jo(nameOf2(m.who), '은', '는')} 어디 있었어?`, odd: m => `${roomName(m.room)}에서 이상한 걸 봤어`, too: () => '나도 봤어', idk: () => '잘 모르겠어', skip: () => '이번엔 넘기자' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, dot = c => { const i = el('i'); i.style.background = css(c[1]); return i; };
  function openMeet(m) {
    for (const s of G.scenes) if (!s.bit) bite(s); G.scenes = []; if (G.dying) enterShade(); const cols = [G.mine, ...G.agents.map(a => a.color)], who = m.by ? jo(cols[m.by][0], '이', '가') : '내가';
    $('mText').textContent = `${who} ${roomName(m.r)}에서 쓰러진 ${m.v ? jo(cols[m.v][0], '을', '를') : '나를'} 발견했다`; G.fresh = m.fresh.map(i => cols[i][0]); G.known.push(...G.fresh); G.bodies = []; G.app = null; G.sounds = []; release(); target = null;
    M = { t: 0, room: m.r, left: m.left, people: m.a.map(person), votes: new Map(), done: false, result: null, agreed: 0 }; draft = null; sure = undefined; $('mSkip').textContent = '투표 넘기기'; $('mLog').replaceChildren(); $('mGo').hidden = true; $('meet').classList.remove('over'); $('meet').classList.toggle('mute', G.dead); drawPeople(); drawPick(); roster(); show('meet'); clock();
  }
  const clock = () => { $('mTime').textContent = M.done ? '' : `${Math.max(0, Math.ceil(M.left))}초`; };
  function addLog(m) { if (!M) return; m = { from: person(m.f), kind: m.k, who: m.w === undefined ? undefined : person(m.w), room: m.r }; const p = el('p', m.from === self ? 'mine' : ''), b = el('b', '', m.from === self ? '나' : nameOf2(m.from)); p.append(dot(colorOf(m.from)), b, el('span', '', SAY[m.kind](m))); const L = $('mLog'); L.append(p); L.scrollTop = L.scrollHeight; }
  // 사람 목록과 투표 단추
  function drawPeople() {
    const done = M.done, res = M.result, my = M.votes.has(self), rows = [self, ...G.agents].map(p => { const c = colorOf(p), li = el('li'), inn = M.people.includes(p); li.append(dot(c), el('b', '', p === self ? `나 (${c[0]})` : c[0]));
      if (!inn) { li.className = 'out'; li.append(el('span', '', G.fresh.includes(c[0]) ? '방금 발견됨' : '없음')); return li; }
      if (done) { const n = res.counts.get(p) || 0; li.append(el('span', n ? 'hot' : '', n ? `${n}표` : '')); if (res.out === p) li.classList.add('gone'); return li; }
      if (M.votes.has(p)) li.append(el('em', '', '투표함')); if (!my && !G.dead && p !== self) { const v = el('button', 'v', '투표'); v.onclick = () => ballot(p); li.append(v); } else if (my && M.votes.get(self) === p) li.append(el('span', 'hot', '내 표')); return li; });
    $('mList').replaceChildren(...rows); $('mSkip').hidden = done || my || G.dead;
  }
  const ballot = p => { if (sure === p) { sure = undefined; if (!M.votes.has(self)) { M.votes.set(self, p); send({ t: 'vote', w: p ? p.i : -1 }); drawPeople(); } return; } sure = p; for (const [i, li] of [...$('mList').children].entries()) { const b = li.querySelector('.v'); if (b) { const on = [self, ...G.agents][i] === p; b.textContent = on ? '확인' : '투표'; b.classList.toggle('on', on); } } $('mSkip').textContent = p === null ? '넘기기 확인' : '투표 넘기기'; };
  // 메시지 고르기: 문장을 누르고, 빈칸을 고르면 바로 보내짐
  function drawPick() {
    const box = $('mPick'); if (G.dead || M.done) { box.replaceChildren(); return; } const chip = (t, fn, c, cls = '') => { const b = el('button', cls); if (c) b.append(dot(c)); b.append(t); b.onclick = fn; return b; };
    if (!draft) { box.replaceChildren(...Object.entries(Meet.KINDS).map(([k, v]) => chip(v.text, () => { draft = { kind: k }; next(); }))); return; }
    const need = Meet.KINDS[draft.kind].need.find(n => draft[n] === undefined), head = el('p', 'q', need === 'who' ? '누구?' : '어디?'), back = chip('취소', () => { draft = null; drawPick(); }, null, 'back');
    if (need === 'who') box.replaceChildren(head, ...M.people.filter(p => p !== self).map(p => chip(colorOf(p)[0], () => { draft.who = p; next(); }, colorOf(p))), back);
    else { const rooms = f => W.ROOMS.filter(r => r.f === f && r.kind !== 'void').map(r => chip(r.name.replace(/^(2층|지하) /, ''), () => { draft.room = r.id; next(); })), recent = [...new Set((G.trail || []).slice().reverse())].slice(0, 4).map(i => chip(roomName(i), () => { draft.room = i; next(); }, null, 'near')); box.replaceChildren(head, ...recent, back, el('p', 'q', '1층'), ...rooms(0), el('p', 'q', '2층'), ...rooms(1), el('p', 'q', '지하 1층'), ...rooms(2), ...([...visited].some(i => W.ROOMS[i].f === 3) || (M && W.ROOMS[M.room] && W.ROOMS[M.room].f === 3) ? [el('p', 'q', '지하 2층'), ...rooms(3)] : [])); box.scrollTop = 0; }
  }
  function next() { if (Meet.KINDS[draft.kind].need.some(n => draft[n] === undefined)) return drawPick(); const { kind, ...d } = draft; draft = null; const wait = Math.max(0, M.agreed - M.t), here = M; M.agreed = M.t + wait + 1; setTimeout(() => { if (M === here && !M.done) send({ t: 'say', k: kind, ...(d.who ? { w: d.who.i } : {}), ...(d.room !== undefined ? { r: d.room } : {}) }); }, wait * 1000); drawPick(); }
  // 결과: 가장 많이 뽑힌 사람은 학교 밖으로 쫓겨남
  function verdict(m) {
    if (!M) return; const o = m.o >= 0 ? person(m.o) : null; M.done = true; M.result = { out: o, counts: new Map(m.c.map(([i, n]) => [person(i), n])) }; $('meet').classList.add('over'); clock(); drawPeople(); drawPick();
    $('mText').textContent = o ? (m.g ? `${jo(nameOf2(o), '은', '는')} 사람이 아니었다` : `${o === self ? '나는' : jo(nameOf2(o), '은', '는')} 사람이었다`) : m.tie ? '표가 갈렸다. 아무도 나가지 않았다' : '아무도 뽑히지 않았다'; if (o) { G.known.push(nameOf2(o)); roster(); } $('mGo').hidden = G.dead; $('mGo').disabled = false; $('mGo').textContent = '다시 흩어지기'; if (!G.dead) $('mGo').focus();
  }
  function back(m) { // 회의가 끝나고 현관에 다시 모임
    M = null; G.snaps = []; G.late = []; G.off = null; G.clock = null; G.app = null; G.q = m.q; G.known = m.known.map(i => i ? G.agents[i - 1].color[0] : G.mine[0]); if (m.dead) { if (!G.dead) enterShade(); } else Object.assign(me, { x: m.x, z: m.z, yaw: m.y, tyaw: m.y, pitch: 0, tpitch: 0, wind: 1, spent: false, vx: 0, vz: 0 }); roster(); goal(); resume();
  }
  // 죽은 뒤에는 남은 사람을 뒤에서 구경
  const cam = { x: 0, z: 0, y: 1.7, yaw: 0, lx: 28, lz: 34 }, alive = () => G.agents.filter(a => !a.hid && !G.known.includes(a.color[0]));
  function follow(dt) {
    const l = alive(); if (!l.length) return; const a = l[((G.watch % l.length) + l.length) % l.length], k = 1 - Math.exp(-dt * 5); let d = 2.3; while (d > .5 && W.hidden(a.x, a.z, a.x - Math.sin(a.yaw) * d, a.z + Math.cos(a.yaw) * d)) d -= .2; d -= .15;
    const X = W.rx(a.x), Y = 1.7 + W.height(a.x, a.z); cam.lx = a.x; cam.lz = a.z; if (Math.hypot(cam.x - X, cam.z - a.z) > 6) { cam.x = X; cam.z = a.z; cam.y = Y; cam.yaw = a.yaw; } cam.y += (Y - cam.y) * k; cam.x += (X - Math.sin(a.yaw) * d - cam.x) * k; cam.z += (a.z + Math.cos(a.yaw) * d - cam.z) * k; cam.yaw += Math.atan2(Math.sin(a.yaw - cam.yaw), Math.cos(a.yaw - cam.yaw)) * k; if (G.watching !== a) { G.watching = a; goal(); }
  }
  const enterShade = () => { $('red').style.opacity = 0; G.dying = 0; G.dead = true; me.torch = 0; G.watch = 0; Object.assign(cam, { x: -99, z: -99, lx: me.x, lz: me.z }); $('actText').textContent = '다음 사람 보기'; $('act').dataset.t = 'watch'; $('act').classList.remove('info', 'alarm'); $('act').classList.add('on'); document.body.classList.add('ghosted'); roster(); };
  // ---- 줍기, 끼우기, 신고하기 ----
  function findTarget() {
    if (G.chase) { const q = chaseTarget(); if (q !== undefined) return q || (boss() && !G.x[2] && !G.x[5] && G.x[0] <= 0 && workTarget()) || (boss() || mine().code < 2 && !G.x[1] ? hatchTarget() : null); const w = workTarget(); if (w) return w; }
    if (!G.chase) for (const b of G.bodies) if (!W.gateOpen && Math.min(Math.hypot(b.x - me.x, b.z - me.z), Math.hypot(b.fx - me.x, b.fz - me.z)) < 2.1 && !W.sight(me.x, me.z, b.fx, b.fz).solid) return b;
    const near = (x, z, R) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); return d < R && (d < .7 || (dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d > .55) && !W.sight(me.x, me.z, x, z).solid ? d : 0; };
    const hatch = hatchTarget(); let best = null, bd = 9; for (const f of G.fuses) if (!f.got && !W.gateOpen) { const d = near(f.x, f.z, 1.75); if (d && d < bd) { bd = d; best = f; } }
    if (best && G.carry >= HOLD) best = 'full'; if (!best && !W.gateOpen) { let k = 9; for (const b of W.BOXES) if (!G.opened.has(b.id) && W.fl(b.cx) === W.fl(me.x)) { const d = near(b.cx, b.cz, 1.7); if (d && d < k && !W.sight(me.x, me.z, b.sx, b.sz).win) { k = d; best = b; } } } if ((!best || best.sx !== undefined) && G.carry && !G.put && !W.gateOpen && near(P.x - .1, P.z, 2)) best = 'panel'; return hatch && (!best || best.sx !== undefined || best === 'full') ? hatch : best;
  }
  function hatchDraw(items, lights, f) {
    const h = G.hat, J = Engine.joint, A = h.d * Math.PI / 2, lamp = (x, y, c, r) => lights.push({ p: [x, y, h.z], c, r, b: [x - r, h.z - r, x + r, h.z + r], f: 0 }); if (f === 3) { items.push({ mesh: 'ladder', m: put3(h.x + W.OFF, 0, h.z, A) }); return lamp(h.x + W.OFF, 1.9, [.2, .3, .36], 3.4); }
    const m = put3(h.x, 0, h.z, A), k = h.o ? Math.min(1, (G.t - h.o) / .7) : 0, o = k * k * (3 - 2 * k); items.push({ mesh: 'rim', m }, { mesh: 'lid', m: J(m, 0, .07, -.41, -o * 1.84) }); if (h.o) { if (k > .6) items.push({ mesh: 'rail', m }); lamp(h.x, .3, [.34 * o, .035 * o, .022 * o], 3); }
  }
  // 발전기 돌리기, 덫 풀기. 바로 앞의 퓨즈가 먼저
  function workTarget() {
    const near = (x, z, R) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); return W.fl(x) === W.fl(me.x) && d < R && (d < .7 || (dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d > .45) ? d : 0; };
    if (boss()) { for (const g of G.gens.values()) if (g.on && near(g.x, g.z, 1.8)) return { go: { k: 'gen', i: g.i }, say: '발전기 끄기', hot: true }; return null; }
    if (!W.gateOpen && G.fuses.some(f => !f.got && near(f.x, f.z, 1.6))) return null; for (const g of G.gens.values()) if (!g.on && near(g.x, g.z, 1.8)) return { go: { k: 'gen', i: g.i }, say: '발전기 돌리기' };
    if (!W.BOXES.some(b => !G.opened.has(b.id) && near(b.cx, b.cz, 1.2))) for (const t of G.traps) if (!t.shut && near(t.x, t.z, 1.7)) return { go: { k: 'untrap', i: t.i }, say: '덫 풀기' }; return null;
  }
  // 덫 깔기(술래), 전화하기(학생)
  function extra() { if (mode !== 'play' || !G.live || !G.chase || G.dead || G.dying || G.act || G.raid) return; if (boss()) { if (G.x[3] > 0 && !G.x[2] && G.x[0] <= 0 && G.x[1] <= 1.2) send({ t: 'act', k: 'trap' }); } else if (G.phone === 0 && [0, 1, 5].includes(mine().code)) send({ t: 'act', k: 'call' }); }
  // 뚜껑문과 사다리
  function hatchTarget() { const h = G.hat; if (!h) return null; const f = W.fl(me.x); if (f < 2 || Math.hypot(W.rx(me.x) - W.rx(h.x), me.z - h.z) > 1.75) return null; const dx = W.rx(h.x) - W.rx(me.x), dz = h.z - me.z, d = Math.hypot(dx, dz); if (d > .75 && (dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d < .4) return null; return f === 3 ? { go: { k: 'hop' }, say: '사다리 올라가기' } : !h.o ? { go: { k: 'lid' }, say: '바닥의 뚜껑문 열기' } : G.t - h.o > .7 ? { go: { k: 'hop' }, say: '사다리 내려가기' } : null; }
  function act() {
    if (mode !== 'play' || !G.live) return; if (G.dead) { G.watch++; return; } if (!target || target === 'full') return; if (target.go) { send({ t: 'act', ...target.go }); if (target.go.k === 'open') return; target = null; return; }
    if (target.fx !== undefined) send({ t: 'act', k: 'rep', i: target.id }); else if (target.sx !== undefined) { G.opened.set(target.id, G.t); G.mineOpen = target.id; send({ t: 'act', k: 'open', i: target.id }); } else if (target === 'panel') { G.put = 1; G.busy = performance.now() + 400; send({ t: 'act', k: 'put' }); } else { target.got = true; G.carry++; G.busy = performance.now() + 500; send({ t: 'act', k: 'pick', i: target.id }); } target = null; goal();
  }
  // 매 화면마다: 사람들 움직임, 장면, 단추
  function play(dt) {
    G.t += dt; motion(dt); scenes(dt); if (G.chase) raid(dt); if (callT > 0 && (callT -= dt) <= 0) $('call').classList.remove('on'); if (G.dip > 0) { G.dip = Math.max(0, G.dip - dt * 1.6); $('dip').style.opacity = Math.min(1, G.dip * 1.5); } if (W.gateOpen && G.gate < 1) { G.power = Math.min(1, G.power + dt * .5); G.gate = Math.min(1, G.gate + dt * .55); if (G.gate === 1) bake(); }
    if (G.dead || G.dying) return shade(dt); if (mode !== 'play') return; if (G.chase) chaseHud(dt); target = G.act || G.raid ? null : findTarget(); const label = target && target.go ? target.say : target && target.fx !== undefined ? '신고하기' : G.put ? '끼우는 중' : target === 'panel' ? '퓨즈 끼우기' : target === 'full' ? '두 개까지만 들 수 있어요' : target && target.sx !== undefined ? `${W.BOXKIND[target.k].name} 열기` : target ? '퓨즈 줍기' : '';
    if ($('act').dataset.t !== label) { $('act').dataset.t = label; $('actText').textContent = label; $('act').classList.toggle('on', !!label); $('act').classList.toggle('info', target === 'full' || label === '끼우는 중'); $('act').classList.toggle('alarm', label === '신고하기' || !!(target && target.hot)); }
  }
  // 죽는 순간과 그 뒤
  function shade(dt) {
    if (G.dying > 0) { const k = G.killer, w = Math.atan2(k.x - me.x, -(k.z - me.z)) - me.yaw, sc = G.scenes.find(s => s.mine); me.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 9); me.pitch += ((sc && !opt.gore ? -.2 : 0) - me.pitch) * Math.min(1, dt * 9); me.vx = me.vz = 0; me.bob *= .9; $('act').classList.remove('on'); $('act').dataset.t = ''; if ((G.dying -= dt) < (opt.gore ? .8 : BITE)) $('veil').classList.add('on'); const red = sc && opt.gore ? sc.t - BITE : -1; $('red').style.opacity = red > -.02 ? Math.max(0, .85 * (1 - Math.max(0, red - .13) / .5)) : 0;
      if (G.dying <= 0) { enterShade(); goal(); setTimeout(() => $('veil').classList.remove('on'), 500); } return; }
    follow(dt);
  }
  const FATE = ['학교에 남음', '사라짐', '빠져나감'];
  function finish(m) {
    release(); G.live = false; M = null; $('veil').classList.remove('on'); show('end'); const g = person(m.g).color[0], who = jo(g, '이', '가'), n = m.n; $('eTitle').textContent = { out: '학교를 빠져나왔다', others: '남은 사람들이 빠져나갔다', last: '둘만 남았다', dead: '아무도 나가지 못했다', vote: '귀신을 쫓아냈다' }[m.how]; if (m.how === 'others' && !n) $('eTitle').textContent = '아무도 나가지 못했다';
    $('eGhost').textContent = CLUES[m.clue] ? `${g}, ${CLUES[m.clue]}` : g; $('eOut').textContent = `${n}명`; $('eTime').textContent = `${Math.floor(m.tm / 60)}분 ${m.tm % 60}초`; $('eSteps').textContent = `${steps}걸음`; $('eSeen').textContent = G.seen ? `${G.odd[0]}, ${G.seen}번` : '마주치지 못함';
    if (m.how === 'hunt' || m.how === 'caught' || m.how === 'left' || G.chase) return chaseEnd(m, g);
    $('red').style.opacity = 0; $('eLine').textContent = m.how === 'vote' ? `출석부에서 ${g}의 이름이 지워졌다. 처음부터 없던 이름이었다.` : m.how === 'last' ? `남은 불빛은 두 개. ${who} 손전등을 껐다.` : n ? `나온 사람은 ${NUM[n]} 명. 정문이 닫히는 소리는 ${NUM[n + 1]} 번 들렸다.` : `빈 교실에서 출석을 부르자 ${who} ${NUM[m.l.length]} 번 대답했다.`;
    $('eList').replaceChildren(...m.l.map(([i, kind, name, fate]) => { const li = el('li'); li.append(dot(colorOf(person(i))), el('b', '', i ? kind === 2 ? '귀신' : kind === 1 ? 'AI 학생' : name : '나'), el('span', '', kind === 2 ? (fate === 1 ? '쫓겨남' : '') : FATE[m.how === 'vote' && !fate ? 0 : fate])); return li; })); $('eList').hidden = !!(link && link.solo);
    $('again').textContent = link && link.solo ? '다시 들어가기' : '대기실로'; $('home').hidden = false; $('again').focus();
  }

  // ---- 대기실 ----
  function entry(note = '') { $('lErr').textContent = note; $('lIn').hidden = false; $('lRoom').hidden = true; $('nick').value = store.get('nick', ''); }
  function drawInn() {
    $('lIn').hidden = true; $('lRoom').hidden = false; $('lCode').textContent = inn.code; const mine = inn.l.find(p => p[3]), host = mine && mine[1];
    $('lList').replaceChildren(...inn.l.map(([n, h, away, my]) => { const li = el('li'); li.append(el('b', '', n), el('span', '', [my ? '나' : '', h ? '방장' : '', away ? '연결 끊김' : ''].filter(Boolean).join(', '))); return li; }));
    const total = inn.l.length + inn.ai; $('lAi').textContent = `${inn.ai}명`; for (const [id, d] of [['aiDown', -1], ['aiUp', 1]]) { $(id).hidden = !host; $(id).disabled = d < 0 ? inn.ai <= 0 : inn.ai >= Math.min(5, inn.max); } $('lSum').textContent = `사람 ${inn.l.length}명, AI 학생 ${inn.ai}명, 그리고 귀신 하나`; drawModes(host, mine);
    $('lGo').hidden = !host; $('lGo').disabled = total < 2; $('lWait').textContent = inn.live ? '지금 판이 진행 중이에요' : net.wiped ? '서버가 다시 켜지면서 하던 판이 사라졌어요. ' + (host ? '다시 시작해 주세요' : '방장이 다시 시작하면 이어져요') : !host ? '방장이 시작하기를 기다리는 중' : total < 2 ? '친구나 AI 학생이 한 명은 더 있어야 해요' : total < 4 ? '네 명은 되어야 재미있어요. AI 학생을 늘려도 좋아요' : '';
  }
  async function room4(make) {
    const n = Host.clean($('nick').value), code = $('code').value.trim(); if (!n) { $('nick').focus(); return entryNote('별명을 적어 주세요'); } store.set('nick', n); net.name = n; Sound.init(); if (!make && !/^\d{4}$/.test(code)) { $('code').focus(); return entryNote('방 번호 네 자리를 적어 주세요'); }
    entryNote(''); for (const id of ['mk', 'jn']) $(id).disabled = true; try { let c = code; if (make) { const r = await fetch('/api/new', { method: 'POST' }); if (!r.ok) throw 0; c = (await r.json()).code; } net.code = c; net.key = null; net.tries = 0; dial(make); } catch { entryNote('서버에 연결하지 못했어요. 잠시 뒤에 다시 해 보세요'); } for (const id of ['mk', 'jn']) $(id).disabled = false;
  }
  const entryNote = t => { $('lErr').textContent = t; };

  // ---- 움직임 ----
  let turn = 0, tilt = 0, windW = -1, gimT = 0;
  // 숨 막대: 가득 차 있으면 숨김
  function wind() { const w = Math.round(me.wind * 100); if (w === windW) return; windW = w; const el = $('wind'); el.classList.toggle('on', w < 100); el.classList.toggle('out', me.spent); el.firstElementChild.style.transform = `scaleX(${w / 100})`; $('bRun').classList.toggle('out', me.spent); }
  function step(dt) {
    if (G.dead || G.dying || G.act || G.raid) { me.wind = 1; me.spent = false; me.vx = me.vz = 0; wind(); return play(dt); }
    const bound = G.chase && !boss() ? mine().code : 0, stuck = bound >= 2 && bound <= 5;
    const tx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), ty = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0), q = 1 - Math.exp(-dt * 13);
    turn += (tx * 3.6 - turn) * q; tilt += (ty * 2 - tilt) * q; me.yaw += turn * dt * opt.look / 100; me.pitch = Math.max(-1.25, Math.min(1.25, me.pitch + tilt * dt * opt.look / 100));
    let mx = (held.has('d') ? 1 : 0) - (held.has('a') ? 1 : 0) + stick.x, mz = (held.has('w') ? 1 : 0) - (held.has('s') ? 1 : 0) - stick.y; if (stuck) mx = mz = 0; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    const burst = G.chase && !boss() && G.x[2], run = boss() ? false : burst && m > .1 ? ((me.wind = 1), (me.spent = false), true) : AI.breathe(me, (held.has('run') || runLock) && mz > .3, m > .1, dt); wind(); const sp = boss() ? (G.x[0] > 0 || G.x[1] > 1.2 ? Chase.R.dazed : G.x[2] ? Math.min(Chase.R.carry, G.gw) : G.gw) : burst ? Chase.R.burst : run ? 4.3 : 2.3, c = Math.cos(me.yaw), s = Math.sin(me.yaw), gx = (c * mx + s * mz) * sp, gz = (s * mx - c * mz) * sp, a = 1 - Math.exp(-dt * 9);
    me.vx += (gx - me.vx) * a; me.vz += (gz - me.vz) * a;
    let ax = 0, az = 0; for (const o of G.agents) if (!o.gone) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz); if (d < .62 && d > .001) { ax += dx / d * (.62 - d) * 6; az += dz / d * (.62 - d) * 6; } }
    if (G.chase) for (const o of G.gens.values()) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz); if (W.fl(o.x) === W.fl(me.x) && d < .68 && d > .001) { ax += dx / d * (.68 - d) * 14; az += dz / d * (.68 - d) * 14; } }
    const [x, z] = W.move(me.x, me.z, (me.vx + ax) * dt, (me.vz + az) * dt, .27); if (boss() && z > 37.2) { me.vz = 0; return play(dt); } if (stuck) { me.vx = me.vz = 0; return play(dt); } const d = Math.hypot(W.rx(x) - W.rx(me.x), z - me.z); me.x = x; me.z = z;
    me.stride += d * (run ? 1.55 : 1.95); me.bob += (Math.min(1, d / dt / 2.3) - me.bob) * (1 - Math.exp(-dt * 8)); me.lean += (mx * .012 - me.lean) * a;
    const foot = Math.floor((me.stride + .5) / 2); if (foot !== me.foot) { me.foot = foot; if (me.bob > .25) { Sound.mine(W.surface(me.x, me.z), run, room && room.kind === 'yard'); steps++; } }
    const r = W.roomAt(me.x, me.z); if (r !== room && r) { room = r; (G.trail = G.trail || []).push(r.id); if (G.trail.length > 12) G.trail.shift(); $('where').textContent = r.name; const el = $('where'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); visited.add(r.id); }
    if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
    play(dt);
    // 소녀상: 보고 있지 않을 때만 고개를 돌린다
    const dx = me.x - W.STATUE.x, dz = me.z - W.STATUE.z, dist = Math.hypot(dx, dz), facing = (-dx * Math.sin(me.yaw) + dz * Math.cos(me.yaw)) / dist;
    if (dist < 22) { if (facing > .55 && dist < 14) statueSeen = true; else if (statueSeen && facing < .2) statueA = Math.atan2(dx, dz); }
  }
  const flick = t => { const k = Math.floor(t * 14), h = Math.abs(Math.sin(k * 127.1) * 43758.5) % 1, g = Math.sin(t * .7) + Math.sin(t * 1.9); return g > 1.1 ? .02 : h > .86 ? .1 : .75 + h * .25; };

  let sendT = 0;
  function frame(tick) {
    requestAnimationFrame(frame); const raw = (tick - last) / 1000; last = tick; if (!document.hidden) meter(raw); const dt = Math.min(.05, Math.max(.001, raw)); if (document.hidden && !(link && !link.solo)) return; time += dt; run(dt, Math.min(.25, raw));
    // 느리면 한 단계 낮추고, 한동안 여유가 있으면 다시 올림. 올렸다가 다시 느려진 단계로는 돌아가지 않음
    if (opt.quality === 'auto' && raw < .5 && !document.hidden) { if (raw > 1 / 40) { bad++; good = 0; } else { bad = Math.max(0, bad - .6); if (raw < 1 / 52) good++; } if (bad > 40 && lv < LV.length - 1) { if (lv <= top + 1 && tried) top = lv + 1; bad = good = 0; tried = false; setLevel(lv + 1); } else if (good > 420 && lv > top) { good = bad = 0; tried = true; setLevel(lv - 1); } }
    draw();
  }
  let tried = false;
  // ---- 화면 수 재기 ---- 방마다 평균을 내서 어디가 느린지 찾음
  const perf = { n: 0, t: 0, worst: 0, rooms: new Map(), err: 0 }; addEventListener('error', () => { perf.err++; });
  function meter(raw) {
    if (raw > .5 || raw <= 0) return; perf.n++; perf.t += raw; perf.worst = Math.max(perf.worst, raw); if (mode === 'play' && room && !G.dead) { const r = perf.rooms.get(room.name) || [0, 0]; r[0]++; r[1] += raw; perf.rooms.set(room.name, r); }
    if (perf.t > .5) { perf.fps = Math.round(perf.n / perf.t); perf.low = Math.round(1 / perf.worst); perf.n = perf.t = perf.worst = 0; if (opt.fps) $('meter').textContent = `초당 ${perf.fps}장, 최저 ${perf.low}, 화질 ${Math.round(Math.min(1, scale) * 100)}%${shadow ? '' : ', 그림자 없음'}${link && !link.solo ? `, 지연 ${net.ms}, 서버 ${net.srv.r ?? '-'}%, 멈칫 ${net.srv.g ?? '-'}, 끊김 ${net.drops}` : ''}`; }
  }
  const slowest = () => [...perf.rooms].filter(([, r]) => r[1] > 2).map(([n, r]) => [n, Math.round(r[0] / r[1])]).sort((a, b) => a[1] - b[1]);
  async function reportCopy() {
    const l = slowest(), gpu = (() => { try { const g = canvas.getContext('webgl2'), x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch { return ''; } })(), h = store.get('habit', null); let s = null; try { const r = await fetch('/api/stats'); if (r.ok) s = await r.json(); } catch { }
    const t = [`화면 ${innerWidth}x${innerHeight}, 배율 ${devicePixelRatio}, 화질 ${opt.quality} ${Math.round(scale * 100)}%, 그림자 ${shadow ? '있음' : '없음'}, 밝기 ${opt.bright}`, `그래픽 ${gpu}`, `브라우저 ${navigator.userAgent}`, `오류 ${perf.err}번, 지연 ${net.ms}, 흔들림 ${Math.round(G.jit)}, 여유 ${Math.round(G.lag)}, 서버 ${JSON.stringify(net.srv)}, 끊김 ${net.drops}번`, `느린 곳: ${l.slice(0, 8).map(([n, f]) => `${n} ${f}`).join(', ') || '아직 없음'}`, `빠른 곳: ${l.slice(-3).map(([n, f]) => `${n} ${f}`).join(', ')}`, `배운 시간 ${h ? Math.round(h.sec / 60) : 0}분`, s ? `판 기록 ${JSON.stringify(s)}` : ''].filter(Boolean).join('\n');
    $('logText').value = t; $('logText').hidden = false; try { await navigator.clipboard.writeText(t); $('log').textContent = '복사했어요. 채팅에 붙여 넣어 주세요'; } catch { $('logText').select(); $('log').textContent = '아래 글을 복사해 주세요'; }
  }
  function run(dt, raw = dt) {
    if (!link) return; const alone = link.solo;
    if (alone && (mode === 'play' || mode === 'meet')) { link.acc += dt; while (link && link.solo && link.acc >= Host.STEP) { link.acc -= Host.STEP; simT += Host.STEP * 1000; link.h.step(); } if (!link) return; }
    if (!G.live) { ping(); return; }
    if (mode === 'play') step(dt); else if (!alone && (mode === 'map' || mode === 'set')) { me.vx = me.vz = 0; AI.breathe(me, false, false, dt); wind(); play(dt); }
    if (mode === 'meet' && M && !M.done) { M.t += raw; M.left -= raw; clock(); }
    if (!G.dead && !G.dying && mode !== 'meet' && (sendT += raw) > .066) { sendT = 0; const run = !boss() && Math.hypot(me.vx, me.vz) > 3 ? 1 : 0; send({ t: 'p', x: Math.round(me.x * 100) / 100, z: Math.round(me.z * 100) / 100, y: Math.round(me.yaw * 100) / 100, r: run, l: me.torchOn && !(G.chase && mine().code > 1 && mine().code < 6) ? 1 : 0, q: G.q }); } ping();
  }
  const ping = () => { if (link && !link.solo && performance.now() - net.lastPing > 2000) { net.lastPing = performance.now(); send({ t: 'ping', a: net.lastPing }); if (performance.now() - net.heard > 7000 && net.ws) { try { net.ws.close(); } catch { } } } };
  function draw() {
    let eye, yaw, pitch, on = me.torchOn && !boss() && !(G.chase && mine().code > 1 && mine().code < 6) ? 1 : 0, roll = 0, shake = null; const narrow = innerWidth < innerHeight;
    if (mode === 'title' || (mode === 'help' || mode === 'pick')) { eye = [42.4, 1.28, 10.1]; yaw = -Math.PI / 2 + .02 + Math.sin(time * .13) * .025; pitch = .03 + Math.sin(time * .19) * .01; me.torch = 0; }
    else {
      const b = me.bob; eye = [W.rx(me.x), 1.56 + W.height(me.x, me.z) + Math.sin(me.stride * Math.PI) * .032 * b + Math.sin(time * 1.3) * .006, me.z]; yaw = me.yaw + Math.cos(me.stride * Math.PI / 2) * .004 * b; pitch = me.pitch; roll = -me.lean + Math.cos(me.stride * Math.PI / 2) * .004 * b;
      if (G.dead) { eye = [cam.x, cam.y, cam.z]; yaw = cam.yaw; pitch = -.13; roll = 0; } { const sc = opt.gore && !G.dead && !boss() && G.scenes.find(s => s.mine || (s.t < BITE && watching(s))); if (sc) { const f = blackout(sc.t); me.torch = sc.mine ? f : on * Math.min(1, f); if (sc.mine && sc.t > 2.38) { const k = .05 * (1 - Math.min(1, Math.max(0, sc.t - 2.62) / .4)), n = Math.floor(time * 55); shake = [Math.sin(n * 12.9) * k * .5, Math.sin(n * 7.7 + 2) * k * .5]; } } else me.torch += ((G.dead ? 0 : G.dying ? .8 : on) - me.torch) * .35; } if (me.torch < .01) me.torch = 0; if (G.chase && !G.dead && !G.dying) { const v = chaseEye(); if (v) { if (v.eye) eye = v.eye; if (v.yaw !== undefined) yaw = v.yaw; if (v.pitch !== undefined) pitch = v.pitch; roll += v.roll || 0; } }
    }
    if (shake) { eye[0] += shake[0]; eye[1] += shake[1]; yaw += shake[0]; pitch += shake[1]; roll += shake[0] * .8; }
    const cp = Math.cos(pitch), dir = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
    me.tyaw += (yaw - me.tyaw) * .22; me.tpitch += (pitch - me.tpitch) * .22; const wob = .008 + me.bob * .014, ty = me.tyaw + Math.sin(me.stride * Math.PI / 2) * wob + Math.sin(time * .9) * .006, tp = me.tpitch - .035 + Math.sin(me.stride * Math.PI) * wob * .7 + Math.sin(time * 1.3) * .005, tc = Math.cos(tp);
    const td = [Math.sin(ty) * tc, Math.sin(tp), -Math.cos(ty) * tc], off = G.dying ? [.07, .06] : [.14, .2], tpos = [eye[0] + Math.cos(yaw) * off[0], eye[1] - off[1], eye[2] + Math.sin(yaw) * off[0]];
    const at = mode === 'title' || (mode === 'help' || mode === 'pick') || (mode === 'lobby' && !G.live) ? { x: 43, z: 10 } : G.dead ? { x: cam.lx, z: cam.lz } : G.act ? { x: G.act.cx ?? me.x, z: G.act.cz ?? me.z } : me, here = W.fl(at.x), from = window.__nocull ? null : at;
    const f = flick(time), pw = G.power >= 1 ? 1 : G.power > 0 ? (Math.sin(time * 47) > .2 - G.power ? G.power : .03) : 0;
    const items = [{ mesh: 'statue', m: put3(W.STATUE.x, .95, W.STATUE.z, statueA) }, ...gateItems()]; const boxLights = boxes(items, at, yaw); for (const q of G.fuses) if (!q.got) { let sx = 0, sz = 0; if (q.box !== undefined) { const b = W.BOXES[q.box], p = openness(b.id); if (p < .12) continue; if (b.k === 2) { sx = -Math.sin(b.a) * .32 * (1 - p); sz = -Math.cos(b.a) * .32 * (1 - p); } } items.push({ mesh: 'fuseLie', m: put3(q.x + sx, q.y, q.z + sz, q.a) }); } for (let k = 0; k < Math.min(NEED, G.placed, P.slots.length); k++) items.push({ mesh: 'fuse', m: put3(...P.slots[k], 0) });
    const lights0 = [], blobs = opt.gore ? G.stains.slice() : [], flares = [], spots = [];
    if (mode !== 'title') for (const s of G.scenes) devour(items, blobs, s);
    if (mode !== 'title') for (const b of G.bodies) corpse(items, spots, flares, b, eye);
    if (G.hat && mode !== 'title' && here > 1) hatchDraw(items, lights0, here);
    if (G.chase && mode !== 'title') chaseDraw(items, blobs, lights0, eye, yaw);
    if (!boss() && (mode === 'play' || mode === 'map' || mode === 'set')) { const V = G.dead ? { x: cam.lx, z: cam.lz } : me, hf = Math.atan(Math.tan((narrow ? 1.35 : 1.13) / 2) * Math.hypot(1, innerWidth / innerHeight)); Gimmick.update(mode === 'play' ? Math.min(.1, Math.max(0, time - gimT)) : 0, { x: V.x, z: V.z, yaw, cos: Math.cos(Math.min(1.5, hf + .06)), torch: me.torch > .4, time, eye }); Gimmick.draw(items, blobs, { put3, body, joint: Engine.joint, color: G.mine[1], scaled: put3 }); } gimT = time;
    const acting = new Set(G.scenes.map(s => s.by));
    if (mode !== 'title') for (const a of G.agents) if (!a.gone && !acting.has(a)) {
      if (G.chase && (a.i === G.gi || (G.st.get(a.i) || 0).code === 2)) continue;
      const lit = a.torch, bare = a.bare, grab = a.grab || (G.dying && a === G.killer);
      const dx = W.rx(a.x) - eye[0], dz = a.z - eye[2], d = Math.hypot(dx, dz), lens = body(items, a.x, a.z, Math.PI - a.yaw, a.color[1], { stride: a.stride, amp: a.amp, run: a.run, head: -a.head, torch: lit, breath: time * 1.6 + a.id * 2, glow: .14, bare, grab }); if (d < 30 && !bare) blobs.push({ mesh: 'blob', m: put3(a.x, 0, a.z, 0) });
      if (lit) { const h = a.yaw + a.head * .8 + Math.sin(a.stride * Math.PI) * .03 * a.amp, tp = -.05 + Math.sin(time * 1.7 + a.id) * .02, sx = Math.sin(h), sz = -Math.cos(h), [hx, hy, hz] = lens, r = W.roomAt(a.x, a.z), q = W.roomAt(a.x + sx * 5, a.z + sz * 5), T = .1;
        const to = -(dx * sx + dz * sz) / (d || 1); if (d < 45) flares.push([hx, hy, hz, .05 + .95 * Math.pow(Math.max(0, to), 9)]);
        if (r && d < 32) { const s = q && q !== r && !W.sight(a.x, a.z, a.x + sx * 5, a.z + sz * 5).solid ? q : r, bx = k => [k.x0 - T, k.z0 - T, k.x1 + T, k.z1 + T], up = r.kind === 'stairs' && W.ROOMS.find(e => e.kind === 'stairs' && e.f === (r.f ? 0 : a.x - r.x0 > 2 ? 2 : 1) && W.rx(e.x0) === W.rx(r.x0)); spots.push({ d2: d + (W.fl(a.x) === here ? 0 : 9), p: [hx - sx * .1, hy, hz - sz * .1], d: [sx * Math.cos(tp), Math.sin(tp), sz * Math.cos(tp)], b: bx(r), e: bx(up || s) }); } }
    }
    spots.sort((a, b) => a.d2 - b.d2); spots.length = Math.min(spots.length, beams);
    if (G.app && mode !== 'title') { const A = G.app; body(items, A.x, A.z, A.a, A.c[1], { stride: 0, amp: 0, head: 0, torch: null, breath: 0, glow: 1, fade: A.out ? Math.max(0, 1 - A.out / .2) : Math.min(1, A.t / .3) }); if (A.out) me.torch = Math.min(me.torch, .25 + Math.abs(Math.sin(time * 60)) * .6); }
    if (G.dead && mode === 'play') Sound.listener(cam.x, cam.y, cam.z, cam.yaw); else if (mode === 'play') Sound.listener(eye[0], eye[1], eye[2], me.yaw);
    const lights = [...lights0, ...W.lights, ...boxLights, ...G.fuses.filter(q => !q.got).map(q => ({ p: [q.x, q.y + .14, q.z], c: [.3, .14, .03], r: 1.1, b: [q.x - 2, q.z - 2, q.x + 2, q.z + 2], f: 1 })), { p: [P.x - .5, 1.5, P.z], c: W.gateOpen ? [.1, .5, .16] : [.5, .27, .05], r: 2.6, b: [31, 34, 34, 38], f: 0 }].filter(l => l.f !== 3 || G.power > 0).map(l => { const u = W.fl(l.p[0]), p = [W.rx(l.p[0]), l.p[1] + W.BY[u], l.p[2]]; return { ...l, p, d: Math.hypot(p[0] - eye[0], p[2] - eye[2]) - l.r + (u === here ? 0 : 14) }; }).sort((a, b) => a.d - b.d).slice(0, 4).map(l => { const m = l.f === 4 ? .72 + .2 * Math.sin(time * 11 + Math.sin(time * 7) * 2) + .08 * Math.sin(time * 29) : l.f === 3 ? pw : l.f === 2 ? f : l.f === 1 ? .85 + .15 * Math.sin(time * 3) : .8 + .2 * Math.sin(time * 2.1 + l.p[0]); return { ...l, k: l.c.map(v => v * m) }; });
    const dpr = Math.min(2, devicePixelRatio || 1);
    Engine.render({ eye, dir, roll, fov: narrow ? 1.35 : 1.13, torchP: tpos, torchD: td, torch: me.torch, time, bright: opt.bright / 100 * (G.dead ? 2.9 : 1.95), red: boss() && mode !== 'title' ? 1 : 0, shadow, lights, from, flick: f, power: pw, items, spots, flares, blobs }, W, Math.max(Math.min(dpr, opt.quality === 'low' ? .6 : .9), scale * dpr));
    tag(eye); if (G.chase || $('beam').className) beacon(yaw);
  }

  // 아바타 하나를 부위별로 세움. a는 +z가 앞인 각도
  function body(items, x, z, a, tint, o) {
    const ph = o.stride * Math.PI, sw = Math.sin(ph) * o.amp * (o.run ? .95 : .62), up = Math.abs(Math.cos(ph)) * .035 * o.amp + Math.sin(o.breath) * .006, s = 1.08, J = Engine.joint, base = o.base || (o.lie ? J(put3(x, 0, z, a, s), 0, .2, -.5, 1.42) : put3(x, up, z, a, s)), b = J(base, 0, 0, 0, (o.run ? .13 : .04) * o.amp, 0, Math.sin(ph) * .035 * o.amp), add = (mesh, m) => items.push({ mesh, m, tint, glow: o.glow, fade: o.fade, noShadow: o.bare || o.glow >= 1 });
    const hd = J(b, 0, .98, 0, .03 + Math.sin(o.breath * .5) * .02, o.head, o.tilt || 0); add('avBody', b); add('avHead', hd); if (o.eyes) add('avEyes', hd); if (o.grab) { add('avEyes', hd); add('avLeg', J(base, -.13, .32, 0, sw)); add('avLeg', J(base, .13, .32, 0, -sw)); add('avArmL', J(b, -.2, .86, 0, -1.75, .25)); add('avArmL', J(b, .2, .86, 0, -1.75, -.1)); return [W.rx(x), .9 + W.height(x, z), z]; } add('avLeg', J(base, -.13, .32, 0, sw)); add('avLeg', J(base, .13, .32, 0, -sw));
    if (o.torch === null) { add('avArmL', J(b, -.2, .84, 0, 0)); add('avArmL', J(b, .2, .84, 0, 0, Math.PI)); return; }
    // 이 모델은 앞에서 보면 좌우가 바뀌므로 손전등 팔은 -x 쪽
    add('avArmL', J(b, .2, .84, 0, -sw * .8, Math.PI)); const r = J(b, -.2, .84, .02, o.torch ? -1.42 + Math.sin(ph) * .06 * o.amp : -.15 + sw * .5, o.head * .5); add('avArmR', r); if (o.torch) add('avLens', r); const t = (x, y, z) => [r[0] * x + r[4] * y + r[8] * z + r[12], r[1] * x + r[5] * y + r[9] * z + r[13], r[2] * x + r[6] * y + r[10] * z + r[14]]; return t(.05, -.58, 0); // 손전등 끝의 위치
  }
  // 두 점을 잇는 팔다리
  const limb = (items, p, q, r) => { [p, q] = [p, q].map(v => [W.rx(v[0]), v[1] + W.height(v[0], v[2]), v[2]]); const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || .01, y = d.map(v => v / l), a = Engine.norm(Engine.cross(Math.abs(y[1]) > .95 ? [1, 0, 0] : [0, 1, 0], y)), b = Engine.cross(a, y); items.push({ mesh: 'limb', m: new Float32Array([a[0] * r, a[1] * r, a[2] * r, 0, y[0] * l, y[1] * l, y[2] * l, 0, b[0] * r, b[1] * r, b[2] * r, 0, p[0], p[1], p[2], 1]) }); };
  // ---- 여닫는 것들 ----
  const openness = id => { const t = G.opened.get(id); if (t === undefined) return 0; const k = Math.max(0, Math.min(1, (G.t - t) / .42)); return 1 - (1 - k) ** 3; };
  function boxes(items, at, yaw) {
    const J = Engine.joint, f = W.fl(at.x), lights = []; if (mode === 'title' || (mode === 'help' || mode === 'pick') || mode === 'lobby') return boxesFar(items, at);
    for (const b of W.BOXES) { if (W.fl(b.cx) !== f) continue; const dx = b.cx - at.x, dz = b.cz - at.z, d = Math.hypot(dx, dz); if (d > 26 || (d > 2 && (dx * Math.sin(yaw) - dz * Math.cos(yaw)) / d < .12) || (d > 1.2 && W.sight(at.x, at.z, b.sx, b.sz).solid)) continue; door(items, b, openness(b.id));
      let g = G.lit.get(b.id) || 0; const want = G.hint.includes(b.id) && !G.opened.has(b.id) && me.torch < .1 ? 1 : 0; g += (want - g) * .06; if (g > .02) { G.lit.set(b.id, g); const k = g * (.8 + .2 * Math.sin(time * 2.3 + b.id)); items.push({ mesh: 'gap' + b.k, m: put3(b.x, 0, b.z, b.a), fade: k, noShadow: true }); lights.push({ p: [b.sx * .55 + b.cx * .45, b.k ? .55 : 1, b.sz * .55 + b.cz * .45], c: [.34 * k, .15 * k, .03 * k], r: 1.7, b: [b.cx - 2, b.cz - 2, b.cx + 2, b.cz + 2], f: 0 }); } else G.lit.delete(b.id); }
    // 가끔 빈 사물함 안에서 눈이 마주침
    if (G.peek) { const q = G.peek, b = q.b, y = b.k ? .45 : 1.5; q.t = G.t - (G.opened.get(b.id) || 0); if (q.t > 1.15) G.peek = null; else if (q.t > .2) for (const e of [-1, 1]) items.push({ mesh: 'eye', m: put3(b.x + Math.sin(b.a) * .1 + Math.cos(b.a) * (e * .05 - (b.k ? .25 : 0)), y, b.z + Math.cos(b.a) * .1 - Math.sin(b.a) * (e * .05 - (b.k ? .25 : 0)), Math.atan2(me.x - b.x, me.z - b.z), .024) }); }
    return lights;
  }
  const boxesFar = (items, at) => { for (const b of W.BOXES) if (W.fl(b.cx) === W.fl(at.x) && Math.hypot(b.cx - at.x, b.cz - at.z) < 26) door(items, b, 0); return []; };
  function door(items, b, p) { const J = Engine.joint, m = put3(b.x, 0, b.z, b.a), k = b.k; items.push({ mesh: 'bx' + k, m: k === 0 ? J(m, -.235, 0, .452, 0, -1.95 * p) : k === 1 ? J(m, -.25 + .47 * p, 0, .4, 0) : k === 2 ? J(m, 0, 0, .32 * p, 0) : k === 3 ? J(m, 0, .42, .03, -1.42 * p) : J(m, .33 * p, .52 - .3 * p, .21 + .05 * p, 0, 0, -1.25 * p) }); }

  // 갈라진 몸에서 나온 것의 부위. 처형 장면과 추격 모드의 귀신이 같이 씀
  const hash = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  function monster(items, blobs, c, ang, t) {
    const sx = Math.sin(ang), sz = Math.cos(ang), J = Engine.joint;
    const husk = ([x, z], open, sw = 0) => { const base = put3(x, 0, z, ang, 1.08); blobs.push({ mesh: 'blob', m: put3(x, 0, z, 0) }); for (const q of [1, -1]) { const h = J(J(base, q * open * .05, .3, 0, 0, 0, -q * open * .62), 0, -.3, 0, 0), cut = q > 0 ? 1 : 2, add = (mesh, m, cu) => items.push({ mesh, m, tint: c, glow: .1, cut: cu, noShadow: !!cu }); add('avBody', h, cut); add('avHead', J(h, 0, .98, 0, 0), cut); if (open > .01) items.push({ mesh: q > 0 ? 'cutR' : 'cutL', m: h }); add('avArmL', J(h, q * .2, .84, 0, -.25 - open * .5, q > 0 ? Math.PI : 0)); add('avLeg', J(base, q * .13, .32, 0, q * sw)); } };
    // 입 안에 작은 입이 하나 더 있는 머리. 고개가 뚝뚝 끊기듯 떨림
    const head = (p, pitch, roll, size, jaw, inner) => { const m = J(put3(p[0], p[1], p[2], ang, size), 0, 0, 0, pitch + (hash(Math.floor(t * 17)) - .5) * .06, (hash(Math.floor(t * 17)) - .5) * .08, roll + (hash(Math.floor(t * 13) + 5) - .5) * .12), pair = (b, j, f) => { for (const q of [1, -1]) { const w = J(J(b, 0, 0, f ? 0 : -.34, 0, q * j), 0, 0, f ? 0 : .34, 0); if (f) for (let i = 0; i < 12; i++) w[i] *= f; items.push({ mesh: q > 0 ? 'jawR' : 'jawL', m: w }); } }; pair(m, jaw); if (jaw > .25) pair(J(m, 0, 0, -.2 + inner * .5, 0, 0, Math.PI / 2), jaw * .8, .5); };
    const knob = (p, r) => items.push({ mesh: 'knob', m: put3(p[0], p[1], p[2], 0, r) }), neck = (A, B, M, r = .1) => { let last = A; for (let i = 1; i <= 8; i++) { const u = i / 8, p = [0, 1, 2].map(j => A[j] * (1 - u) * (1 - u) + 2 * M[j] * u * (1 - u) + B[j] * u * u); limb(items, last, p, r * (1 - .25 * u)); knob(p, r * (1.15 - .25 * u)); last = p; } };
    const arm = (a, e, h) => { limb(items, a, e, .042); limb(items, e, h, .034); knob(e, .052); knob(h, .05); for (let f = 0; f < 5; f++) { const g = (f - 2) * .085, q = [h[0] + sx * .13 + sz * g, h[1] + .04 - Math.abs(f - 2) * .02, h[2] + sz * .13 - sx * g]; limb(items, h, q, .015); limb(items, q, [q[0] + sx * .12 + sz * g * .3, q[1] - .05, q[2] + sz * .12 - sx * g * .3], .012); } };
    return { husk, head, neck, arm };
  }
  // ---- 처형 장면 ---- 손전등이 죽고, 깜빡일 때마다 자리를 바꾸며 다가오다가, 불이 돌아오면 코앞에 있음
  const watching = s => W.fl(s.x) === W.fl(me.x) && Math.hypot(s.x - me.x, s.z - me.z) < 15 && !W.hidden(me.x, me.z, s.x, s.z), within = (t, a, b) => t >= a && t < b;
  const blackout = t => t >= 2.14 ? (t < 2.2 ? .5 + hash(Math.floor(t * 60)) * .6 : 1.1) : within(t, 1.29, 1.38) || within(t, 1.42, 1.46) ? 1 : within(t, 1.71, 1.81) ? 1.1 : t <= .5 ? 1 : within(t, .5, .56) || within(t, .62, .68) ? .25 : t < .74 ? .9 : 0;
  function devour(items, blobs, s) {
    const t = s.t, k = s.by, c = k.color[1], ang = s.ang, sx = Math.sin(ang), sz = Math.cos(ang), J = Engine.joint, cl = v => Math.max(0, Math.min(1, v)), L = (a, b) => cl((t - a) / (b - a)), E = (a, b) => { const q = L(a, b); return q * q * (3 - 2 * q); }, out3 = q => 1 - (1 - q) ** 3, mix = (a, b, q) => a + (b - a) * q;
    const still = (x, z, o) => { body(items, x, z, ang, c, { stride: 0, amp: 0, head: 0, breath: 0, glow: .14, torch: null, ...o }); blobs.push({ mesh: 'blob', m: put3(x, 0, z, 0) }); };
    if (!s.mine && !s.bit) { body(items, s.x + (t > .5 ? Math.sin(t * 60) * .006 : 0), s.z, ang + Math.PI, s.color[1], { stride: 0, amp: 0, head: 0, torch: null, breath: 0, glow: .1 }); blobs.push({ mesh: 'blob', m: put3(s.x, 0, s.z, 0) }); }
    if (!opt.gore) return still(k.x, k.z, { grab: t < BITE + .3 });
    // 먹히는 사람에게서 귀신 쪽으로 벽까지 남은 거리. 좁은 곳에서는 그 안에서만 움직임
    if (s.free === undefined) { let d = .9; for (; d < 3.5; d += .1) { const x = s.x - sx * d, z = s.z - sz * d, q = W.collide(x, z, .24); if (W.sight(s.x, s.z, x, z).solid || W.fl(x) !== W.fl(s.x) || Math.hypot(q[0] - x, q[1] - z) > .06) break; } s.free = d - .1; }
    const at = (d, o = 0) => { d = Math.min(d, s.free); if (s.free < 1.6) o *= .3; return [s.x - sx * d + sz * o, s.z - sz * d - sx * o]; }, pt = (d, o, y) => { const p = at(d, o); return [p[0], y, p[1]]; };
    const { husk, head, neck, arm } = monster(items, blobs, c, ang, t);
    if (t < .74) still(k.x, k.z, { tilt: E(.15, .6) * .75 });
    else if (within(t, .9, 1.16)) { const p = at(1.7); still(p[0], p[1], { tilt: .75, eyes: true, glow: 0 }); }
    else if (within(t, 1.25, 1.5)) { husk(at(3.4, -.5), .55); neck(pt(3.4, -.5, .6), pt(3.42, -.5, 1.65), pt(3.6, -.5, 1.2)); head(pt(3.2, -.5, 1.75), 0, .1, .5, .8, .1); }
    else if (within(t, 1.66, 1.85)) { husk(at(1.75, .4), 1); neck(pt(1.75, .4, .6), pt(1.75, .3, 1.88), pt(2.2, .5, 1.6)); head(pt(1.45, .3, 2), -.15, .25, .95, 1.1, .5); for (const q of [1, -1]) for (const y of [0, 1]) arm(pt(1.75, .4 + q * .1, .95 + y * .2), pt(1.65, .4 + q * (.8 + y * .2), 1.5 + y * .5), pt(.9, .4 + q * (.62 + y * .2), 1.1 + y * .9)); }
    else if (t >= 2.1) {
      // 끝나면 다시 접혀서 원래 자리의 아바타로 돌아감
      const r = E(2.95, 3.5), stare = E(2.1, 2.44), lunge = E(2.44, 2.6), jaw = .03 + 1.25 * out3(L(2.4, 2.5)) * (1 - E(2.57, 2.63)) + (t > 2.7 ? .1 * Math.abs(Math.sin(t * 15)) * (1 - r) : 0), far = Math.min(2.1, s.free), home = Math.hypot(k.x - s.x, k.z - s.z), bd = mix(far, home, r), d = mix(mix(.98, .56, lunge) - .04 * stare, bd, r), back = [s.x - sx * bd, s.z - sz * bd], up = (D, o, y) => [s.x - sx * D + sz * o, y, s.z - sz * D - sx * o];
      if (r > .97) return still(k.x, k.z, {}); husk(back, 1 - r);
      if (s.mine && t > 2.74) return; const y = mix(1.56 + Math.sin(t * 50) * .006, .75, r); if (r < .9) { neck(up(bd, 0, .6), up(d + .34, 0, y - .1), up(bd + .1, 0, mix(2.1, .8, r)), .12 * (1 - r * .5)); head(up(d, 0, y), 0, .02, (s.mine ? .92 : 1.05) * (1 - r * .55), jaw, lunge * (1 - r)); }
      if (r < .5) for (const q of [1, -1]) arm(up(bd, q * .12, .95), up(mix(1.2, bd, r), q * .95 * (1 - r), 1.75 - r), up(mix(.42, bd, r * 1.4), q * .44, mix(1.5, .9, r)));
      const b = t - BITE; if (b > 0 && b < 1) for (let i = 0; i < 30; i++) { const a = i * 2.4, v = (.7 + (i * 37 % 11) * .16) * 1.2, Y = 1 + (1.1 + (i * 53 % 7) * .3) * 1.2 * b - 4.9 * b * b; if (Y > .02) items.push({ mesh: 'drop', m: put3(s.x + Math.sin(a) * v * b, Y, s.z + Math.cos(a) * v * b, 0, .016 + (i % 4) * .009), noShadow: true }); }
    }
  }
  // 쓰러진 사람: 아래쪽 절반만 바닥에 누워 있고, 떨어뜨린 손전등은 켜진 채로 굴러 있음
  function corpse(items, spots, flares, b, eye) {
    const s = 1.08, J = Engine.joint, base = J(put3(b.fx, 0, b.fz, b.yaw, s), 0, .29, .1, -Math.PI / 2), add = (mesh, m, cut) => items.push({ mesh, m, tint: b.color[1], glow: .1, cut, noShadow: !!cut }); add('avBody', base, 3); items.push({ mesh: 'cutH', m: base }); add('avLeg', J(base, -.13, .32, 0, .12, .3)); add('avLeg', J(base, .13, .32, 0, -.08, -.3));
    // 모자만 옆에 떨어져 있음
    items.push({ mesh: 'hat', m: J(put3(b.fx - Math.sin(b.yaw - .5) * 1.05, .02, b.fz - Math.cos(b.yaw - .5) * 1.05, b.yaw + 2.2, s), 0, .02, 0, .16) });
    if (!b.torch) return; const a = b.yaw + 1.9, tx = b.fx + Math.sin(b.yaw + 1.4) * .55, tz = b.fz + Math.cos(b.yaw + 1.4) * .55, sx = Math.sin(a), sz = Math.cos(a), d = Math.hypot(W.rx(tx) - eye[0], tz - eye[2]), r = W.roomAt(b.fx, b.fz), m = J(put3(tx, .06, tz, a), 0, 0, 0, -Math.PI / 2); items.push({ mesh: 'torchOnly', m }, { mesh: 'avLens', m }); const lx = W.rx(tx) + sx * .57, lz = tz + sz * .57, by = W.BY[W.fl(tx)]; if (d < 40) flares.push([lx, by + .07, lz, .05 + .7 * Math.pow(Math.max(0, -((W.rx(tx) - eye[0]) * sx + (tz - eye[2]) * sz) / (d || 1)), 5)]);
    if (r && d < 30) { const B = [r.x0 - .1, r.z0 - .1, r.x1 + .1, r.z1 + .1]; spots.push({ d2: d, p: [lx - sx * .1, by + .1, lz - sz * .1], d: [sx * .995, .09, sz * .995], b: B, e: B }); }
  }
  // 가까이서 비추면 색 이름이 보임
  function tag(eye) {
    let best = null, bd = 9; if (mode === 'play' && !G.dead && !G.dying) for (const a of G.agents) { if (a.gone || G.scenes.some(s => s.by === a)) continue; const dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz), c = (dx * Math.sin(me.yaw) - dz * Math.cos(me.yaw)) / d; if (d < bd && c > .93 && (d < 3 || me.torch > .5) && !W.hidden(me.x, me.z, a.x, a.z)) { bd = d; best = a; } }
    const el = $('tag'), p = best && Engine.project(W.rx(best.x), (G.chase && best.i === G.gi ? 2.4 : (G.st.get(best.i) || NONE).code === 2 ? .7 : 1.82) + W.height(best.x, best.z), best.z); if (!p) { el.classList.remove('on'); return; } if (el.textContent !== best.color[0]) { el.textContent = best.color[0]; } el.style.transform = `translate(-50%,-100%) translate(${p[0] * innerWidth}px,${p[1] * innerHeight}px)`; el.classList.add('on');
  }

  // ---- 시작 ----
  function boot() {
    newGame(); applyOpt(); let ok = false; try { ok = Engine.init(canvas, W); } catch (e) { console.error(e); }
    if (!ok) { $('go').hidden = true; $('fail').hidden = false; return; }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 600); });
    bake(); document.body.classList.add('ready'); $('go').disabled = false; $('go').textContent = '혼자 하기'; last = performance.now(); requestAnimationFrame(frame);
    // 게임 서버에서 열었을 때만 친구와 하기가 보임
    fetch('/api/health').then(r => r.ok ? r.json() : null).then(j => { if (j && j.game === 'one-more') { $('friends').hidden = false; $('only').hidden = true; if (/^#\d{4}$/.test(location.hash)) $('friends').click(); } }).catch(() => { });
  }
  window.__game = { get G() { return G; }, get M() { return M; }, get link() { return link; }, get target() { return target; }, get net() { return net; }, get inn() { return inn; }, act, send, solo, me, show, draw, run, held, drawMap, tick(n = 1, dt = .033) { for (let i = 0; i < n; i++) { time += dt; run(dt); } }, perf, slowest, get info() { return { parts: Engine.stat.parts, scale, shadow, mode, statueA, room: room?.name, steps }; } };
  // 글씨체가 온 다음 칠판과 팻말을 그림 (오래 걸리면 기다리지 않음)
  const fonts = Promise.all(['40px "Nanum Pen Script"', '800 40px "Gothic A1"'].map(f => document.fonts.load(f, '한명이더있다야간자율학습비상구'))).catch(() => { });
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(boot, 30));
}
