// sound.js — 이 게임의 유일한 소리인 발소리. 녹음 파일 없이 만들고, 방향·거리·벽에 따라 다르게 들립니다.
const Sound = (() => {
  let ctx, ear = { x: 0, z: 0, yaw: 0 }, master, dry, wet, bufs = {}, vol = 1, live = 0;
  // 바닥별 소리: 쿵(주파수, 감쇠, 크기) / 딱(필터, 감쇠, 크기) / 스침(필터, 감쇠, 크기)
  const KIND = { stone: [82, 34, .75, .42, 70, .5, .16, 26, .1], wood: [118, 24, .95, .2, 60, .38, .1, 24, .1], tile: [95, 42, .55, .62, 95, .6, .22, 34, .08], dirt: [60, 40, .4, .12, 30, .35, .3, 17, .4] };
  function make(k) {
    const [f, d, a, cf, cd, ca, sf, sd, sa] = k, sr = ctx.sampleRate, n = Math.floor(sr * .34), b = ctx.createBuffer(1, n, sr), o = b.getChannelData(0), v = .9 + Math.random() * .2, toe = .055 + Math.random() * .02; let l1 = 0, l2 = 0, l3 = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, r = Math.random() * 2 - 1, t2 = t - toe; l1 += (r - l1) * cf; l2 += (r - l2) * sf; l3 += (l2 - l3) * .5;
      let s = Math.sin(6.283 * f * v * t * (1 - t * .8)) * Math.exp(-t * d) * a + Math.sin(6.283 * f * 1.83 * v * t) * Math.exp(-t * d * 1.4) * a * .35 + l1 * Math.exp(-t * cd) * ca;
      if (t2 > 0) s += l1 * Math.exp(-t2 * cd * 1.2) * ca * .5 + l3 * Math.exp(-t2 * sd) * sa * 2;
      o[i] = s * Math.min(1, t * 900) * Math.min(1, (n - i) / (sr * .03)) * .6; }
    return b;
  }
  function init() {
    if (ctx) { ctx.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); master = ctx.createGain(); master.gain.value = vol; master.connect(ctx.destination); dry = ctx.createGain(); dry.connect(master);
    // 빈 복도의 울림
    const n = Math.floor(ctx.sampleRate * 1.3), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const o = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; l += ((Math.random() * 2 - 1) - l) * (.45 * Math.exp(-t * 2) + .05); o[i] = l * Math.exp(-t * 4.6) * Math.min(1, t * 90); } }
    wet = ctx.createConvolver(); wet.buffer = ir; const g = ctx.createGain(); g.gain.value = 1.1; wet.connect(g); g.connect(master);
    for (const k in KIND) bufs[k] = [0, 1, 2, 3, 4].map(() => make(KIND[k])); ctx.resume?.();
  }
  const setPos = (p, x, y, z) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); };
  function listener(x, y, z, yaw) { ear = { x, z, yaw }; if (!ctx) return; const l = ctx.listener, fx = Math.sin(yaw), fz = -Math.cos(yaw); if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); } }
  // 거리와 벽 수로 크기를 정함. 걷는 소리는 16m, 뛰는 소리는 28m까지.
  function loudness(d, walls, run) { const R = run ? 28 : 16; if (d >= R) return 0; const f = 1 - d / R; return Math.pow(f, 1.5) * (run ? 1.9 : 1.35) / (1 + d * .06) * Math.pow(.5, walls); }
  function play(kind, gain, run, room, o) { // o: {x,z,cut} 다른 사람의 위치. 없으면 내 발소리
    if (!ctx || ctx.state !== 'running' || !(gain >= .004) || (o && live > 14)) return; const s = ctx.createBufferSource(), g = ctx.createGain(), all = [s, g]; live++; s.buffer = bufs[kind][Math.floor(Math.random() * 5)]; s.playbackRate.value = (run ? 1.08 : .96) + Math.random() * .1; g.gain.value = gain; let node = s;
    if (o) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; all.push(f); s.connect(f); node = f; }
    node.connect(g); const send = ctx.createGain(); all.push(send); send.gain.value = room * (o ? .55 : .3);
    if (o) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; all.push(p); setPos(p, o.x, (o.y || 0) + .1, o.z); let end = p; g.connect(p);
      // 좌우가 더 또렷하게 들리도록 한 번 더 벌림
      if (ctx.createStereoPanner) { const q = ctx.createStereoPanner(), dx = o.x - ear.x, dz = o.z - ear.z, d = Math.hypot(dx, dz) || 1; q.pan.value = .6 * (dx * Math.cos(ear.yaw) + dz * Math.sin(ear.yaw)) / d; p.connect(q); end = q; all.push(q); }
      end.connect(dry); end.connect(send); } else { g.connect(dry); g.connect(send); }
    send.connect(wet); s.start(); // 다 울린 소리는 연결을 모두 끊어야 브라우저가 치움. 안 그러면 발소리가 날 때마다 쌓여 점점 느려짐
    s.onended = () => { live--; s.onended = null; setTimeout(() => all.forEach(n => n.disconnect()), 60); };
  }
  return {
    init, listener, loudness, volume(v) { vol = v; if (master) master.gain.value = v; },
    mine(kind, run, outdoor) { play(kind, run ? .7 : .4, run, outdoor ? .08 : 1); },
    // 다른 사람의 발소리: 위치를 넘기면 방향, 거리, 벽을 계산해서 들려줌
    at(world, me, x, z, run) { const X = world.rx(x), up = world.height(x, z) - world.height(me.x, me.z), d = Math.hypot(X - world.rx(me.x), z - me.z, up), stair = Math.abs(up) > .4 && world.stairAt(x, z) && world.stairAt(me.x, me.z), w = stair ? { solid: 0, win: .4 } : world.sight(me.x, me.z, x, z), walls = Math.min(4, w.solid + w.win * .7), r = world.roomAt(x, z); const g = loudness(d, walls, run); play(world.surface(x, z), g, run, r && r.kind === 'yard' ? .1 : 1, { x: X, y: world.height(x, z), z, cut: Math.max(350, 9000 / (1 + walls * 3 + d * .12)) }); return g; },
    ring(kind, x, z, y = 0) { play(kind, .7, false, .5, { x, y, z, cut: 9000 }); },
    get state() { return ctx ? ctx.state : 'none'; }
  };
})();
if (typeof module !== 'undefined') module.exports = Sound;
