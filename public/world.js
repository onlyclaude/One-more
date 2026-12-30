// world.js — 학교 맵 데이터: 방, 벽, 가구, 충돌체. 화면 코드와 분리되어 있어서 나중에 서버에서도 그대로 씁니다.
// 단위는 m. x는 동쪽, z는 남쪽, y는 위쪽.
// 층은 0(1층), 1(2층), 2(지하 1층), 3(지하 2층). 지하 2층은 계단 없이 매판 자리가 바뀌는 뚜껑문(HATCH)으로만 이어집니다. 계산할 때는 x에 층 * OFF를 더한 자리에 따로 펼쳐 두고, 그릴 때만 제 높이(BY)로 옮깁니다.
const World = (() => {
  const W = 56, H = 38, CEIL = 3, T = 0.16, OFF = 100, H2 = 3.45;
  const BY = [0, H2, -H2, -2 * H2], fl = x => x >= 3 * OFF - 15 ? 3 : x >= 2 * OFF - 15 ? 2 : x >= OFF - 15 ? 1 : 0, rx = x => x - fl(x) * OFF;
  // 텍스처 층 번호 (textures.js와 순서가 같아야 함)
  const L = { HALLWALL: 0, ROOMWALL: 1, TILE: 2, TERRAZZO: 3, WOODFLOOR: 4, CEILING: 5, WOOD: 6, METAL: 7, DIRT: 8, GRIME: 9, BOARD1: 10, SIGN3: 22, NOTE: 23, BOARD2: 11, SIGN: 12, POSTER: 13, DECAL: 14, BRICK: 15, BOOKS: 16, WHITE: 17, BOARD3: 18, BLOOD: 19, SIGN2: 20, BOARD4: 21 };

  const ROOM1 = [
    ['북쪽 복도', 0, 8, 56, 11, 'hall'], ['서쪽 복도', 10, 11, 13, 27, 'hall'], ['가운데 복도', 25, 11, 28, 27, 'hall'],
    ['동쪽 복도', 43, 11, 46, 27, 'hall'], ['남쪽 복도', 0, 27, 56, 30, 'hall'],
    ['1반', 0, 0, 10, 8, 'class'], ['2반', 10, 0, 20, 8, 'class'], ['북쪽 계단', 20, 0, 24, 8, 'stairs'],
    ['과학실', 24, 0, 36, 8, 'lab'], ['미술실', 36, 0, 46, 8, 'art'], ['음악실', 46, 0, 56, 8, 'music'],
    ['3반', 0, 11, 10, 19, 'class'], ['4반', 0, 19, 10, 27, 'class'], ['도서관', 13, 11, 25, 27, 'library'],
    ['중정', 28, 11, 43, 27, 'yard'], ['보건실', 46, 11, 56, 19, 'health'], ['컴퓨터실', 46, 19, 56, 27, 'computer'],
    ['방송실', 0, 30, 10, 38, 'radio'], ['교무실', 10, 30, 22, 38, 'staff'], ['현관', 22, 30, 34, 38, 'lobby'],
    ['화장실', 34, 30, 42, 38, 'toilet'], ['급식실', 46, 30, 56, 38, 'cafe'], ['남쪽 계단', 42, 30, 46, 38, 'stairs'],
  ];
  const ROOM2 = [
    ['2층 북쪽 복도', 0, 8, 56, 11, 'hall'], ['2층 서쪽 복도', 10, 11, 13, 27, 'hall'], ['2층 가운데 복도', 25, 11, 28, 27, 'hall'],
    ['2층 동쪽 복도', 43, 11, 46, 27, 'hall'], ['2층 남쪽 복도', 0, 27, 56, 30, 'hall'],
    ['5반', 0, 0, 10, 8, 'class'], ['6반', 10, 0, 20, 8, 'class'], ['2층 북쪽 계단', 20, 0, 24, 8, 'stairs'],
    ['생물실', 24, 0, 36, 8, 'lab'], ['무용실', 36, 0, 46, 8, 'dance'], ['상담실', 46, 0, 56, 8, 'counsel'],
    ['7반', 0, 11, 10, 19, 'class'], ['8반', 0, 19, 10, 27, 'class'], ['시청각실', 13, 11, 25, 27, 'av'],
    ['중정 위', 28, 11, 43, 27, 'void'], ['교장실', 46, 11, 56, 19, 'principal'], ['창고', 46, 19, 56, 27, 'store'],
    ['동아리실', 0, 30, 10, 38, 'club'], ['학생회실', 10, 30, 22, 38, 'council'], ['휴게실', 22, 30, 34, 38, 'rest'],
    ['2층 화장실', 34, 30, 42, 38, 'toilet'], ['강당', 46, 30, 56, 38, 'stage'], ['2층 남쪽 계단', 42, 30, 46, 38, 'stairs'],
  ];
  const ROOM3 = [
    ['지하 북쪽 복도', 10, 8, 46, 11, 'hall'], ['지하 가운데 복도', 28, 11, 31, 27, 'hall'], ['지하 남쪽 복도', 10, 27, 46, 30, 'hall'],
    ['기계실', 10, 0, 20, 8, 'base'], ['지하 북쪽 계단', 20, 0, 24, 8, 'stairs'], ['전기실', 24, 0, 34, 8, 'base'], ['체육 창고', 34, 0, 46, 8, 'base'],
    ['보일러실', 10, 11, 28, 19, 'base'], ['미술 창고', 10, 19, 28, 27, 'base'], ['대피소', 31, 11, 46, 19, 'base'], ['문서고', 31, 19, 46, 27, 'base'],
    ['샤워실', 10, 30, 20, 38, 'toilet'], ['0반', 20, 30, 30, 38, 'class'], ['급수실', 30, 30, 42, 38, 'base'], ['지하 남쪽 계단', 42, 30, 46, 38, 'stairs'],
  ];
  // 지하 2층: 지하 1층과 크기가 같고 좌우가 뒤집힌 학교. 마지막 값은 [바닥 무늬, 바닥 색, 벽 색]
  const FLESH = [.95, .2, .16], ROT = [.72, .44, .38], ROOM4 = [
    ['끝없는 복도', 10, 8, 46, 11, 'hall', [3, [.7, .38, .34], [.82, .5, .45]]], ['목구멍', 25, 11, 28, 27, 'hall', [8, FLESH, [.95, .3, .25]]], ['되돌아오는 복도', 10, 27, 46, 30, 'hall', [3, [.62, .36, .34], [.78, .5, .46]]],
    ['뒤집힌 교실', 10, 0, 22, 8, 'deep', [5, [.62, .58, .54], [.75, .66, .56]]], ['막힌 계단', 22, 0, 26, 8, 'deep', [3, [.5, .42, .4], [.6, .46, .42]]], ['인형방', 26, 0, 36, 8, 'deep', [4, [.62, .4, .4], [.9, .52, .55]]], ['둘러앉은 방', 36, 0, 46, 8, 'deep', [8, [.5, .2, .18], [.7, .3, .27]]],
    ['마지막 교시', 10, 11, 25, 19, 'deep', [4, [.6, .46, .4], [.7, .62, .5]]], ['교복 숲', 10, 19, 25, 27, 'deep', [8, [.34, .3, .28], [.5, .42, .42]]], ['배 속', 28, 11, 46, 19, 'deep', [8, FLESH, FLESH]], ['만찬실', 28, 19, 46, 27, 'deep', [4, [.5, .26, .22], [.66, .3, .26]]],
    ['손의 방', 10, 30, 20, 38, 'deep', [3, [.5, .4, .36], ROT]], ['책상 무덤', 20, 30, 34, 38, 'deep', [8, [.5, .44, .38], [.6, .5, .42]]], ['졸업 앨범실', 34, 30, 46, 38, 'deep', [4, [.5, .38, .34], [.62, .52, .5]]],
  ];
  const ROOMS = [...ROOM1.map(r => [...r, 0]), ...ROOM2.map(([n, a, b, c, d, k]) => [n, a + OFF, b, c + OFF, d, k, 1]), ...ROOM3.map(([n, a, b, c, d, k]) => [n, a + 2 * OFF, b, c + 2 * OFF, d, k, 2])].concat(ROOM4.map(([n, a, b, c, d, k, s]) => [n, a + 3 * OFF, b, c + 3 * OFF, d, k, 3, s])).map(([name, x0, z0, x1, z1, kind, f, skin], id) => ({ id, name, x0, z0, x1, z1, kind, f, skin }));

  const OLD = ROOMS.filter(r => r.f < 2); // 지하를 만들기 전부터 있던 방들
  const cell = [0, 1, 2, 3].map(() => new Int8Array(W * H).fill(-1));
  for (const r of ROOMS) for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) cell[r.f][z * W + x - r.f * OFF] = r.id;
  const idAt = (x, z) => { const f = fl(x); x -= f * OFF; return (x < 0 || z < 0 || x >= W || z >= H) ? -1 : cell[f][Math.floor(z) * W + Math.floor(x)]; };
  const roomAt = (x, z) => ROOMS[idAt(x, z)] || null;

  // 문: 'h'는 z가 일정한 벽, 'v'는 x가 일정한 벽. 폭은 2칸.
  const DOOR1 = [
    ['h', 8, 1], ['h', 8, 7], ['h', 8, 11], ['h', 8, 17], ['h', 8, 21], ['h', 8, 25], ['h', 8, 33], ['h', 8, 37], ['h', 8, 43], ['h', 8, 47], ['h', 8, 53],
    ['v', 10, 12], ['v', 10, 16], ['v', 10, 20], ['v', 10, 24], ['v', 13, 14], ['v', 25, 22], ['h', 27, 18],
    ['v', 28, 18], ['v', 43, 18], ['v', 46, 14], ['v', 46, 20], ['v', 46, 24],
    ['h', 30, 7], ['h', 30, 12], ['h', 30, 19], ['h', 30, 37], ['h', 30, 43], ['h', 30, 47], ['h', 30, 53],
  ], DOOR2 = DOOR1.filter(d => d[0] !== 'v' || (d[1] !== 28 && d[1] !== 43)).concat([['h', 30, 27]]);
  const DOOR3 = [['h', 8, 14], ['h', 8, 21], ['h', 8, 28], ['h', 8, 40], ['h', 11, 15], ['v', 28, 15], ['v', 28, 22], ['v', 31, 14], ['v', 31, 23], ['h', 27, 14], ['h', 27, 40], ['h', 30, 14], ['h', 30, 21], ['h', 30, 27], ['h', 30, 36], ['h', 30, 43]];
  const DOOR4 = [['h', 8, 15], ['h', 8, 23], ['h', 8, 30], ['h', 8, 40], ['h', 11, 16], ['v', 25, 14], ['v', 25, 22], ['v', 28, 14], ['v', 28, 22], ['h', 27, 16], ['h', 27, 36], ['h', 30, 14], ['h', 30, 26], ['h', 30, 39]];
  const lift = (l, f) => l.map(([a, k, s]) => a === 'v' ? [a, k + f * OFF, s] : [a, k, s + f * OFF]), DOORS = [...DOOR1, ...lift(DOOR2, 1), ...lift(DOOR3, 2), ...lift(DOOR4, 3)];
  const doorSet = new Set();
  for (const [a, line, s] of DOORS) { doorSet.add(a + line + ':' + s); doorSet.add(a + line + ':' + (s + 1)); }

  // 항상 같은 학교가 나오도록 고정된 난수
  let seed = 20261229;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();

  // ---- 도형 만들기 ----
  const FL = 15; // p3 n3 uv2 layer1 color3 gloss emissive alpha
  const makeBuf = () => ({ chunks: new Map() });
  const solid = makeBuf(), clear = makeBuf(), statue = makeBuf(), fuse = makeBuf(), fuseLie = makeBuf(), leaf = makeBuf(), chain = makeBuf(), part = Object.fromEntries(['avBody', 'avHead', 'avLeg', 'avArmL', 'avArmR', 'avLens', 'avEyes', 'torchOnly', 'blob', 'hat', 'cutL', 'cutR', 'cutH', 'jawL', 'jawR', 'limb', 'knob', 'drop', 'splat0', 'splat1', 'splat2', 'splat3', 'wall0', 'wall1', 'man', 'manHead', 'doll', 'dollHead', 'eye', 'chairM', 'ball', 'door', 'dark', 'bx0', 'bx1', 'bx2', 'bx3', 'bx4', 'gap0', 'gap1', 'gap2', 'gap3', 'gap4', 'foot0', 'foot1', 'note0', 'note1', 'note2', 'note3', 'note4', 'note5', 'note6', 'note7', 'note8', 'note9', 'sit', 'cloth', 'sac', 'arm', 'rim', 'rail', 'lid', 'ladder', 'gen', 'genLamp', 'wheel', 'trap', 'trapS'].map(k => [k, makeBuf()]));
  let out = solid;
  const colliders = [], lights = [], footprints = [], tall = [], edges = new Map();
  let M = { x: 0, y: 0, z: 0, c: 1, s: 0 };
  const things = [], mark = (x0, y0, z0, x1, y1, z1, top) => { if (out !== solid || y0 + M.y > 1.4) return; const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => tp([x, 0, z])), X = c.map(p => p[0]), Z = c.map(p => p[2]); things.push({ b: [Math.min(...X), y0 + M.y, Math.min(...Z), Math.max(...X), y1 + M.y, Math.max(...Z)], M, r: top && [x0, z0, x1, z1] }); };
  const at = (x, z, ry, fn, y = 0) => {
    const p = M, c = Math.cos(ry), s = Math.sin(ry);
    M = { x: p.x + x * p.c + z * p.s, y: p.y + y, z: p.z - x * p.s + z * p.c, c: p.c * c - p.s * s, s: p.s * c + p.c * s };
    fn(); M = p;
  };
  const tp = p => [M.x + p[0] * M.c + p[2] * M.s, M.y + p[1], M.z - p[0] * M.s + p[2] * M.c];
  const tn = n => [n[0] * M.c + n[2] * M.s, n[1], -n[0] * M.s + n[2] * M.c];
  const DEF = { l: L.WHITE, c: [1, 1, 1], g: 0.1, e: 0, a: 1 };
  function chunkFor(p) {
    const k = Math.floor(p[0] / 7) + ',' + Math.floor(p[2] / 7) + ',' + (p[1] > 3.42 ? 1 : p[1] < -3.7 ? 3 : p[1] < -.2 ? 2 : 0);
    let c = out.chunks.get(k);
    if (!c) out.chunks.set(k, c = { v: [], i: [], n: 0 });
    return c;
  }
  // pts 4개(반시계), uv 4쌍
  const DRAW = typeof document !== 'undefined'; // 서버에서는 벽과 가구의 자리만 필요하고 모양은 만들지 않음
  function quad(pts, n, uv, o) {
    if (!DRAW) return;
    const P = pts.map(tp); const F = fl(P[0][0]); if (F) for (const p of P) { p[0] -= F * OFF; p[1] += BY[F]; } const N = Array.isArray(n[0]) ? n.map(tn) : null, n1 = N ? null : tn(n);
    const c = chunkFor([(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2, (P[0][2] + P[2][2]) / 2]);
    for (let k = 0; k < 4; k++) {
      const nn = N ? N[k] : n1;
      c.v.push(P[k][0], P[k][1], P[k][2], nn[0], nn[1], nn[2], uv[k][0], uv[k][1], o.l, o.c[0], o.c[1], o.c[2], o.g, o.e, o.a);
    }
    c.i.push(c.n, c.n + 1, c.n + 2, c.n, c.n + 2, c.n + 3); c.n += 4;
  }
  // 상자. s: 텍스처 배율(1/m), ls: 면별 층 [x1,x0,z1,z0,y1,y0], skip: 그리지 않을 면
  function box(x0, y0, z0, x1, y1, z1, opt = {}) {
    const o = { ...DEF, ...opt }, s = o.s || 1, w = x1 - x0, h = y1 - y0, d = z1 - z0, sk = o.skip || '';
    mark(x0, y0, z0, x1, y1, z1, !sk.includes('T')); if (!DRAW) return; const wx = M.x, wz = M.z; // 세계 좌표 기준으로 무늬가 이어지게
    const f = (k, i, pts, n, ua, ub, va, vb) => {
      if (sk.includes(k)) return;
      const oo = o.ls ? { ...o, l: o.ls[i] } : o;
      quad(pts, n, [[ua * s, va * s], [ub * s, va * s], [ub * s, vb * s], [ua * s, vb * s]], oo);
    };
    const V = y => 1 / s - (y + M.y);
    f('E', 0, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], -z1 - wz, -z0 - wz, V(y0), V(y1));
    f('W', 1, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], z0 + wz, z1 + wz, V(y0), V(y1));
    f('S', 2, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], x0 + wx, x1 + wx, V(y0), V(y1));
    f('N', 3, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], -x1 - wx, -x0 - wx, V(y0), V(y1));
    f('T', 4, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], x0 + wx, x1 + wx, z1 + wz, z0 + wz);
    f('B', 5, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], x0 + wx, x1 + wx, z0 + wz, z1 + wz);
  }
  // 벽에 붙는 판. a: 바라보는 각도(0이면 +z), r: 텍스처 영역 [u0,v0,u1,v1]
  function panel(x, y, z, a, w, h, r, opt = {}) {
    const o = { ...DEF, ...opt }, c = Math.cos(a), s = Math.sin(a), hw = w / 2, hh = h / 2;
    quad([[x - c * hw, y - hh, z + s * hw], [x + c * hw, y - hh, z - s * hw], [x + c * hw, y + hh, z - s * hw], [x - c * hw, y + hh, z + s * hw]],
      [s, 0, c], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]], o);
  }
  function flat(x, y, z, a, w, d, r, opt = {}) { // 바닥에 놓인 판
    const o = { ...DEF, ...opt };
    at(x, z, a, () => quad([[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], [0, 1, 0], [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]], o));
  }
  function cyl(a, b, r0, r1, seg, opt = {}) {
    const o = { ...DEF, ...opt }, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d), u = d.map(v => v / len);
    const t = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let e1 = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]; const m = Math.hypot(...e1); e1 = e1.map(v => v / m); { const R = Math.max(r0, r1), lo = i => Math.min(a[i], b[i]) - R, hi = i => Math.max(a[i], b[i]) + R; mark(lo(0), lo(1), lo(2), hi(0), hi(1), hi(2)); } if (!DRAW) return;
    const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    const ring = k => { const q = k / seg * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); return e1.map((v, i) => v * c + e2[i] * s); };
    for (let k = 0; k < seg; k++) {
      const n0 = ring(k), n1 = ring(k + 1), P = (c, n, r) => c.map((v, i) => v + n[i] * r), uu = k / seg, ub = (k + 1) / seg;
      quad([P(a, n0, r0), P(a, n1, r0), P(b, n1, r1), P(b, n0, r1)], [n0, n1, n1, n0], [[uu, len], [ub, len], [ub, 0], [uu, 0]], o);
    }
  }
  function lathe(prof, seg, opt = {}, cx = 0, cz = 0) { // prof: [[반지름, 높이], ...] 아래에서 위로
    const o = { ...DEF, ...opt }, R = Math.max(...prof.map(p => p[0])); mark(cx - R, prof[0][1], cz - R, cx + R, prof[prof.length - 1][1], cz + R); if (!DRAW) return;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], ny = r0 - r1, nr = y1 - y0, m = Math.hypot(ny, nr) || 1;
      for (let k = 0; k < seg; k++) {
        const q0 = k / seg * Math.PI * 2, q1 = (k + 1) / seg * Math.PI * 2;
        const P = (q, r, y) => [cx + Math.sin(q) * r, y, cz + Math.cos(q) * r], N = q => [Math.sin(q) * nr / m, ny / m, Math.cos(q) * nr / m];
        quad([P(q0, r0, y0), P(q1, r0, y0), P(q1, r1, y1), P(q0, r1, y1)], [N(q0), N(q1), N(q1), N(q0)], [[k / seg, y0], [(k + 1) / seg, y0], [(k + 1) / seg, y1], [k / seg, y1]], o);
      }
    }
  }
  const ball = (x, y, z, r, opt, sy = 1) => { const p = []; for (let i = 0; i <= 8; i++) { const q = -Math.PI / 2 + i / 8 * Math.PI; p.push([Math.cos(q) * r + 1e-4, y + Math.sin(q) * r * sy]); } lathe(p, 12, opt, x, z); };
  // 충돌체 (현재 위치 기준 사각형)
  function block(x0, z0, x1, z1, shade = 1) {
    const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => tp([x, 0, z]));
    const b = [Math.min(...c.map(p => p[0])), Math.min(...c.map(p => p[2])), Math.max(...c.map(p => p[0])), Math.max(...c.map(p => p[2]))];
    colliders.push(b); footprints.push([...b, shade]); if (shade === 1) tall.push(b);
  }

  // ---- 색 ----
  const C = { wood: [.78, .6, .42], dark: [.25, .22, .2], steel: [.55, .58, .58], mint: [.55, .72, .64], cream: [.85, .82, .7], black: [.05, .05, .055], white: [.85, .86, .84], red: [.55, .07, .05], rust: [.42, .24, .15], sheet: [.75, .78, .76], navy: [.12, .16, .25] };
  const wood = { l: L.WOOD, c: C.wood, g: .18 }, metal = { l: L.METAL, c: C.steel, g: .45 };

  // ---- 계단 자리와 높이 ----
  const STAIRS = [{ x: 20, door: 8, s: -1 }, { x: 42, door: 30, s: 1 }];
  function stairAt(x, z) { if (fl(x) === 3) return null; x = rx(x); for (const st of STAIRS) { const u = x - st.x, w = (z - st.door) * st.s; if (u >= 0 && u <= 4 && w >= 0 && w <= 8) return { st, u, w }; } return null; }
  // 1층 계단실은 왼쪽(u < 2)이 올라가는 길, 오른쪽이 지하로 내려가는 길
  function height(x, z) { const f = fl(x), s = stairAt(x, z); if (!s) return BY[f]; const k = Math.max(0, Math.min(1, (s.w - 2) / 4.2)) * H2 / 2; return f === 1 ? H2 - k : f === 2 ? k - H2 : s.u > 2 ? -k : k; }

  // ---- 바닥과 천장 ----
  const isHall = r => r && (r.kind === 'hall' || r.kind === 'lobby');
  const open = r => r.kind === 'yard' || r.kind === 'void', WOODEN = ['class', 'art', 'music', 'library', 'computer', 'radio', 'dance', 'av', 'club', 'stage', 'principal', 'counsel'];
  const wallLayer = id => { const r = ROOMS[id]; if (!r || open(r) || r.kind === 'base') return L.BRICK; if (isHall(r)) return L.HALLWALL; return ['toilet', 'cafe', 'health'].includes(r.kind) ? L.TILE : L.ROOMWALL; };
  const paveRoom = r => {
    if (r.kind === 'void') return;
    const fl = r.skin ? r.skin[0] : r.kind === 'yard' ? L.DIRT : (WOODEN.includes(r.kind) ? L.WOODFLOOR : r.kind === 'toilet' || r.kind === 'cafe' ? L.TILE : L.TERRAZZO);
    const deep = r.f > 1 ? .62 : 1, sk = r.skin, tint = v => sk ? sk[1].map(q => q * v) : [v, v, v], g = sk && fl === L.DIRT ? .75 : fl === L.TERRAZZO ? .85 : fl === L.WOODFLOOR ? .4 : fl === L.TILE ? .6 : .05;
    for (let z = r.z0; z < r.z1; z += 2) for (let x = r.x0; x < r.x1; x += 2) {
      const X = Math.min(x + 2, r.x1), Z = Math.min(z + 2, r.z1), s = 1 / 3, v = rr(.9, 1.05) * deep, st = r.kind === 'stairs';
      if (!(st && r.f < 2 && !(z === 6 || z === 30))) quad([[x, 0, Z], [X, 0, Z], [X, 0, z], [x, 0, z]], [0, 1, 0], [[x * s, Z * s], [X * s, Z * s], [X * s, z * s], [x * s, z * s]], { ...DEF, l: fl, c: fl === L.TILE ? [.5 * v, .54 * v, .52 * v] : tint(v), g });
      if (r.kind !== 'yard' && !(st && r.f !== 1)) {
        const hole = rnd() < .035, cc = (hole ? .3 : rr(.75, 1)) * deep;
        quad([[x, CEIL, z], [X, CEIL, z], [X, CEIL, Z], [x, CEIL, Z]], [0, -1, 0], [[x / 2, z / 2], [X / 2, z / 2], [X / 2, Z / 2], [x / 2, Z / 2]], { ...DEF, l: sk && sk[0] === L.DIRT ? L.DIRT : L.CEILING, c: sk ? sk[2].map(q => q * cc) : [cc, cc, cc], g: sk && sk[0] === L.DIRT ? .5 : 0 });
      }
    }
  };
  // 지하는 따로 정한 난수로 만들어서 1층과 2층의 모습이 바뀌지 않게 함
  const deepSeed = (n, fn) => { const keep = seed; seed = n; fn(); seed = keep; };
  OLD.forEach(paveRoom); deepSeed(4001, () => ROOMS.filter(r => r.f === 2).forEach(paveRoom)); deepSeed(5001, () => ROOMS.filter(r => r.f === 3).forEach(paveRoom));
  // 지붕 (달빛이 천장 틈으로 새지 않게 두껍게)
  for (const r of ROOMS) if (r.f < 3 && !open(r) && !(r.kind === 'stairs' && r.f !== 1)) box(r.x0 - .1, CEIL + .02, r.z0 - .1, r.x1 + .1, CEIL + .43, r.z1 + .1, { l: L.DIRT, s: 1 / 3, skip: 'B' });
  // 바깥 땅
  for (let x = -24; x < W + 24; x += 8) for (let z = -24, n; z < H + 24; z += n) { n = z === 32 && x >= 0 && x < W ? 6 : z === 38 ? 2 : 8; if (x >= 0 && x < W && z >= 0 && z < H) continue; quad([[x, -.12, z + n], [x + 8, -.12, z + n], [x + 8, -.12, z], [x, -.12, z]], [0, 1, 0], [[x / 3, (z + n) / 3], [x / 3 + 2.66, (z + n) / 3], [x / 3 + 2.66, z / 3], [x / 3, z / 3]], { ...DEF, l: L.DIRT, c: [.5, .55, .5], g: 0 }); }

  // ---- 벽 ----
  const winRooms = ['class', 'lab', 'art', 'music', 'staff', 'computer', 'cafe', 'club', 'council', 'rest', 'stage', 'counsel', 'dance'];
  function edgeType(a, line, k, A, B) {
    if (doorSet.has(a + line + ':' + k)) return 'door';
    const ra = ROOMS[A], rb = ROOMS[B];
    if (isHall(ra) && isHall(rb)) return 'open';
    const outer = !ra || !rb, r = ra || rb;
    if (outer) {
      if (r.f > 1) return 'solid';
      if (['toilet', 'stairs', 'radio'].includes(r.kind)) return 'solid';
      if (r.kind === 'lobby') return k === 27 || k === 28 ? 'gate' : k >= 25 && k < 31 ? 'solid' : 'win';
      return 'win';
    }
    if (open(ra) || open(rb)) return isHall(ra) || isHall(rb) ? 'win' : 'solid';
    if (isHall(ra) || isHall(rb)) return winRooms.includes((isHall(ra) ? rb : ra).kind) ? 'win' : 'solid';
    return 'solid';
  }
  function buildLine(a, line, k0, n) {
    const get = k => {
      if (k < k0 || k >= n) return null;
      const A = a === 'v' ? idAt(line - 1, k) : idAt(k, line - 1), B = a === 'v' ? idAt(line, k) : idAt(k, line);
      if (A === B) return null;
      return { A, B, t: edgeType(a, line, k, A, B) };
    };
    n += k0; const es = {}; for (let k = k0 - 1; k <= n; k++) es[k] = get(k);
    const same = (p, q) => p && q && p.A === q.A && p.B === q.B;
    const base = {}; for (const k in es) base[k] = es[k] && es[k].t;
    for (let k = k0; k < n; k++) if (es[k] && base[k] === 'win' && !(same(es[k], es[k - 1]) && same(es[k], es[k + 1]))) es[k].t = 'solid';
    for (let k = k0; k < n; k++) if (es[k] && es[k].t !== 'open') edges.set(a + line + ':' + k, es[k].t);
    const isWall = e => e && e.t !== 'open';
    for (let k = k0; k < n;) {
      const e = es[k]; if (!isWall(e)) { k++; continue; }
      let m = k + 1; while (m < n && es[m] && same(e, es[m]) && es[m].t === e.t && m - k < 6) m++;
      const e0 = isWall(es[k - 1]) ? 0 : T / 2, e1 = isWall(es[m]) ? 0 : T / 2;
      wallRun(a, line, k, m, e, e0, e1);
      k = m;
    }
  }
  function wallRun(a, line, s, e, ed, e0, e1) {
    const rA = ROOMS[ed.A], rB = ROOMS[ed.B], skin = ((rA && rA.skin && !isHall(rA) ? rA : rB && rB.skin && !isHall(rB) ? rB : rA || rB) || {}).skin; const la = wallLayer(ed.A), lb = wallLayer(ed.B), top = la === L.BRICK ? lb : la;
    const seg = (p, q, y0, y1, x = {}) => {
      const o = { s: 1 / 3, g: skin && skin[0] === L.DIRT ? .5 : .12, ...(skin ? { c: skin[2] } : {}), ...x }, t = x.t || T / 2;
      if (a === 'v') box(line - t, y0, p, line + t, y1, q, { ls: [lb, la, top, top, L.WHITE, top], ...o, skip: (y0 === 0 ? 'B' : '') + (y1 >= CEIL ? 'T' : '') + (o.skip || '') });
      else box(p, y0, line - t, q, y1, line + t, { ls: [top, top, lb, la, L.WHITE, top], ...o, skip: (y0 === 0 ? 'B' : '') + (y1 >= CEIL ? 'T' : '') + (o.skip || '') });
    };
    const trim = (p, q, y0, y1, t, c = skin ? [.3, .16, .13] : C.cream) => {
      const o = { l: L.WOOD, c, g: .2, s: 1 };
      a === 'v' ? box(line - t, y0, p, line + t, y1, q, o) : box(p, y0, line - t, q, y1, line + t, o);
    };
    const outer = ed.A < 0 || ed.B < 0, yard = !outer && (open(ROOMS[ed.A]) || open(ROOMS[ed.B]));
    if (ed.t === 'solid') seg(s - e0, e + e1, 0, CEIL);
    else if (ed.t === 'win') {
      const y0 = outer || yard ? .85 : 1.1, y1 = outer || yard ? 2.5 : 2.2;
      seg(s - e0, e + e1, 0, y0); seg(s - e0, e + e1, y1, CEIL);
      trim(s, e, y0, y0 + .05, .12); trim(s, e, y1 - .05, y1, .07);
      for (let k = s; k <= e; k++) trim(k - .025, k + .025, y0, y1, .045);
      trim(s, e, (y0 + y1) / 2 + .18, (y0 + y1) / 2 + .22, .035);
      out = clear;
      for (let k = s; k < e; k++) {
        const ang = a === 'v' ? Math.PI / 2 : 0, px = a === 'v' ? line : k + .5, pz = a === 'v' ? k + .5 : line, u = Math.floor(rnd() * 2) / 4, broken = rnd() < .06;
        if (broken) continue;
        for (const dir of [0, Math.PI]) panel(px, (y0 + y1) / 2, pz, ang + dir, .96, y1 - y0, [u, 0, u + .25, .5], { l: L.DECAL, c: [.6, .7, .7], g: 1, a: .9 });
      }
      out = solid;
    } else if (ed.t === 'gate') { seg(s, e, 2.35, CEIL); trim(s - .03, s + .04, 0, 2.35, .1); trim(e - .04, e + .03, 0, 2.35, .1); trim(s, e, 2.31, 2.37, .1); }
    else if (ed.t === 'door') {
      seg(s, e, 2.2, CEIL);
      trim(s - .03, s + .06, 0, 2.2, .11); trim(e - .06, e + .03, 0, 2.2, .11); trim(s, e, 2.14, 2.22, .11);
      if (!yard) { // 옆으로 밀어 둔 미닫이문
        const hallB = isHall(ROOMS[ed.B]), off = hallB ? -(T / 2 + .04) : T / 2 + .04, p = s - .95, q = s + .12;
        const leaf = (p0, p1, y0, y1, c = skin ? [.42, .2, .17] : C.mint) => { const o = { l: L.WOOD, c, g: .25, s: 1 }; a === 'v' ? box(line + off - .02, y0, p0, line + off + .02, y1, p1, o) : box(p0, y0, line + off - .02, p1, y1, line + off + .02, o); };
        leaf(p, q, 0.02, 1.15); leaf(p, q, 1.95, 2.12); leaf(p, p + .12, 1.15, 1.95); leaf(q - .12, q, 1.15, 1.95);
      }
    }
    const b = a === 'v' ? [line - T / 2, s - e0, line + T / 2, e + e1] : [s - e0, line - T / 2, e + e1, line + T / 2];
    if (ed.t !== 'door' && ed.t !== 'gate') { colliders.push(b); footprints.push([...b, 1]); }
    else for (const k of [s, e]) colliders.push(a === 'v' ? [line - .1, k - .06, line + .1, k + .06] : [k - .06, line - .1, k + .06, line + .1]);
  }
  const buildFloor = o => { for (let x = 0; x <= W; x++) buildLine('v', x + o, 0, H); for (let z = 0; z <= H; z++) buildLine('h', z, o, W); }; for (const o of [0, OFF]) buildFloor(o); deepSeed(4002, () => buildFloor(2 * OFF)); deepSeed(5002, () => buildFloor(3 * OFF));

  // ---- 방 이름표 (문 위에 튀어나온 팻말) ----
  const signNames = ['1반', '2반', '3반', '4반', '과학실', '미술실', '음악실', '도서관', '보건실', '컴퓨터실', '방송실', '교무실', '화장실', '급식실', '계단', '비상구', '5반', '6반', '7반', '8반', '생물실', '무용실', '상담실', '시청각실', '교장실', '창고', '동아리실', '학생회실', '휴게실', '강당', '1층', '2층', '0반', '기계실', '전기실', '체육 창고', '보일러실', '미술 창고', '대피소', '문서고', '샤워실', '급수실', '지하 1층', '관계자 외', '출입 금지', '', '', ''], signLayer = i => i > 31 ? L.SIGN3 : i > 15 ? L.SIGN2 : L.SIGN;
  const signRect = (i, _ = i %= 16) => [(i % 2) / 2, Math.floor(i / 2) / 8, (i % 2) / 2 + .5, Math.floor(i / 2) / 8 + .125];
  const seen = new Set();
  for (const [a, line, s] of DOORS) {
    const A = a === 'v' ? roomAt(line - 1, s) : roomAt(s, line - 1), B = a === 'v' ? roomAt(line, s) : roomAt(s, line);
    const hallB = isHall(B), room = hallB ? A : B, label = room.kind === 'stairs' ? '계단' : room.name.replace('2층 ', ''), i = signNames.indexOf(label), key = room.name + a + line;
    if (i < 0 || seen.has(key)) continue; seen.add(key);
    const x = a === 'v' ? line : s + 2.1, z = a === 'v' ? s + 2.1 : line, ry = a === 'h' ? (hallB ? 0 : Math.PI) : (hallB ? Math.PI / 2 : -Math.PI / 2);
    at(x, z, ry, () => {
      box(-.02, 2.3, T / 2, .02, 2.56, .92, { l: L.WHITE, c: C.white, g: .3 });
      const r = signRect(i), o = { l: signLayer(i), g: .3 };
      panel(.022, 2.43, T / 2 + .44, Math.PI / 2, .8, .22, r, o); panel(-.022, 2.43, T / 2 + .44, -Math.PI / 2, .8, .22, r, o);
    });
  }

  // ---- 가구 ----
  const desk = (o = wood) => {
    box(-.33, .7, -.23, .33, .735, .23, o); box(-.3, .56, -.2, .3, .6, .2, { ...metal, c: C.dark });
    for (const x of [-.29, .29]) { box(x - .015, 0, -.2, x + .015, .7, -.17, metal); box(x - .015, 0, .17, x + .015, .7, .2, metal); box(x - .015, .05, -.17, x + .015, .08, .17, metal); }
  };
  const chair = () => {
    box(-.19, .42, -.19, .19, .45, .19, wood); box(-.19, .64, .16, .19, .84, .19, wood);
    for (const x of [-.17, .17]) { box(x - .013, 0, -.18, x + .013, .42, -.155, metal); box(x - .013, 0, .155, x + .013, .82, .18, metal); }
  };
  const paper = (x, z) => flat(x, .012 + rnd() * .006, z, rr(0, 6.3), .21, .3, [.76, .02, .98, .3], { l: L.POSTER, g: .05, c: [.8, .8, .74] });
  const board = (layer, half, w = 4.2) => {
    box(-w / 2 - .06, .92, 0, w / 2 + .06, 2.22, .05, { l: L.WOOD, c: [.55, .4, .28], g: .2 });
    panel(0, 1.57, .055, 0, w, 1.2, [0, half * .5, 1, half * .5 + .5], { l: layer, g: .12 });
    box(-w / 2, .86, .05, w / 2, .9, .15, { l: L.WOOD, c: [.55, .4, .28] });
  };
  const tube = (x, z, along, lit) => at(x, z, along ? Math.PI / 2 : 0, () => {
    box(-.65, 2.93, -.08, .65, CEIL, .08, { l: L.WHITE, c: [.45, .47, .45], g: .3 });
    for (const q of [-.04, .04]) box(-.6, 2.9, q - .015, .6, 2.93, q + .015, { l: L.WHITE, c: [.7, .75, .72], g: .5, e: lit === 3 ? 3 : lit ? 2 : 0 });
  });
  function classroom(bx, bz, ry, layer, half, mode) { // bare: 의자가 따로 움직이는 교실
    at(bx, bz, ry, () => {
      board(layer, half);
      at(0, 1.1, 0, () => { box(-.45, 0, -.25, .45, 1, .25, { ...wood, c: [.6, .42, .28] }); box(-.5, 1, -.3, .5, 1.04, .3, wood); block(-.5, -.3, .5, .3); });
      for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
        const odd = rnd(), x = (c - 1.5) * 1.62, z = 2.7 + r * 1.28;
        if (mode === 'one' && !(r === 2 && c === 1)) continue; if (mode === 'bare') continue;
        at(x + rr(-.08, .08), z, rr(-.09, .09) + (odd < .06 ? rr(-.7, .7) : 0), () => {
          desk(); block(-.33, -.23, .33, .23, .7);
          if (mode === 'up') at(0, .1, Math.PI, () => { box(-.19, .74, -.19, .19, .77, .19, wood); box(-.19, .4, .19, .19, .6, .22, wood); for (const q of [-.17, .17]) { box(q - .013, .77, -.18, q + .013, 1.18, -.155, metal); box(q - .013, .4, .155, q + .013, 1.18, .18, metal); } });
          else at(rr(-.05, .05), odd > .85 ? .75 : .42, odd > .9 ? rr(-1.2, 1.2) : rr(-.12, .12), () => { chair(); block(-.17, -.1, .17, .17, .5); });
          if (rnd() < .3) flat(rr(-.12, .12), .74, 0, rr(-.4, .4), .2, .28, [.76, .02, .98, .3], { l: L.POSTER, c: [.75, .75, .7] });
        });
      }
      if (mode === 'one') for (let k = 0; k < 9; k++) at(-3.3 + k * .82, 9.1 + (k % 2) * .1, rr(-.3, .3), () => { desk(); box(-.33, .74, -.23, .33, .78, .23, wood); at(0, 0, rr(-.4, .4), desk, .78); block(-.33, -.23, .33, .23); });
      else { box(-3.4, 0, 9.42, 3.4, .82, 9.8, { l: L.METAL, c: C.mint, g: .3, s: 1.6 }); for (let k = 0; k <= 12; k++) box(-3.4 + k * .566 - .01, 0, 9.405, -3.4 + k * .566 + .01, .82, 9.42, { c: C.dark }); block(-3.4, 9.42, 3.4, 9.8); }
      for (let k = 0; k < 5; k++) paper(rr(-3.5, 3.5), rr(1.8, 9));
    });
  }
  classroom(10 - T / 2, 4, -Math.PI / 2, L.BOARD1, 0, 'mess');
  classroom(10 + T / 2, 4, Math.PI / 2, L.BOARD1, 1, 'up');
  classroom(5, 19 - T / 2, Math.PI, L.BOARD2, 0, 'mess');
  classroom(5, 19 + T / 2, 0, L.BOARD2, 1, 'one');

  // 사람 모양 모형 (과학실 인체 모형, 미술실 석고상)
  const body = (c, c2 = c) => {
    const o = { c, g: .5 }, p = { c: c2, g: .5 };
    for (const x of [-.09, .09]) cyl([x, 0, 0], [x * .9, .85, 0], .055, .085, 8, o);
    lathe([[.12, .8], [.16, .92], [.135, 1.08], [.18, 1.32], [.15, 1.44], [.05, 1.48], [.05, 1.55]], 12, p);
    for (const x of [-1, 1]) cyl([x * .2, 1.4, 0], [x * .27, .82, .04], .045, .035, 7, o);
    ball(0, 1.66, 0, .105, o, 1.25);
  };
  const shelf = (w, h, d, o) => { box(-w / 2, 0, -d / 2, w / 2, h, d / 2, o); block(-w / 2, -d / 2, w / 2, d / 2); };

  // 과학실과 생물실
  for (const o of [0, OFF]) at(o, 0, 0, () => {
  at(24 + T / 2, 4, Math.PI / 2, () => board(L.BOARD3, 0, 3.6));
  for (const x of [28, 31.2]) for (const z of [2.2, 5.4]) at(x, z, 0, () => {
    box(-1.1, 0, -.5, 1.1, .82, .5, { l: L.WOOD, c: [.5, .42, .34] }); box(-1.2, .82, -.6, 1.2, .87, .6, { c: [.08, .09, .09], g: .9 }); block(-1.2, -.6, 1.2, .6);
    cyl([.8, .87, 0], [.8, 1.15, 0], .015, .015, 6, metal); cyl([.8, 1.15, 0], [.62, 1.1, 0], .015, .015, 6, metal);
    for (let k = 0; k < 4; k++) lathe([[.04, .87], [.05, .9], [.02, .99], [.022, 1.05]], 8, { c: [.35, .5, .42], g: 1 }, rr(-.9, .5), rr(-.4, .4));
    for (const sx of [-.7, .1, .9]) for (const sz of [-1, 1]) if (rnd() < .75) at(sx, sz * .85, 0, () => { cyl([0, 0, 0], [0, .48, 0], .02, .02, 6, metal); lathe([[.16, .48], [.16, .52], [.001, .521]], 10, wood); lathe([[.15, 0], [.14, .02], [.001, .021]], 10, metal); block(-.13, -.13, .13, .13, .5); });
  });
  at(35.55, 4, 0, () => { shelf(.6, 2, 4.4, { l: L.METAL, c: C.cream, g: .3 }); for (let y = 0; y < 3; y++) for (let k = 0; k < 11; k++) if (rnd() < .8) { const g = rnd(); lathe([[.05, .5 + y * .45], [.05, .68 + y * .45], [.03, .7 + y * .45]], 8, { c: g < .4 ? [.4, .3, .08] : g < .7 ? [.12, .3, .16] : [.3, .12, .1], g: 1 }, -.36, -2 + k * .4); } });
  at(34.9, 7.2, -2.3, () => { box(-.25, 0, -.25, .25, .08, .25, { c: C.dark }); if (!o) at(0, 0, 0, () => body([.62, .5, .42], [.45, .13, .1]), .08); block(-.25, -.25, .25, .25); });
  });

  // 미술실
  for (let k = 0; k < 7; k++) at(38 + (k % 4) * 2.1, 2.2 + Math.floor(k / 4) * 2.7, k * .9 + 2.3, () => {
    cyl([-.3, 0, .1], [0, 1.65, 0], .018, .018, 5, wood); cyl([.3, 0, .1], [0, 1.65, 0], .018, .018, 5, wood); cyl([0, 0, -.45], [0, 1.6, 0], .018, .018, 5, wood);
    box(-.3, .78, .06, .3, .81, .14, wood); at(0, .09, 0, () => { box(-.27, .82, -.012, .27, 1.5, .012, { c: [.6, .57, .48] }); panel(0, 1.16, .014, 0, .52, .66, [(k % 3) * .25, 0, (k % 3) * .25 + .25, .33], { l: L.POSTER }); }); block(-.3, -.4, .3, .15, .5);
  });
  for (const [x, z, a] of [[45.3, 1.2, -1.2], [45.3, 2.8, -1.5], [45.3, 4.4, -1.8]]) at(x, z, a, () => { box(-.2, 0, -.2, .2, 1.05, .2, { ...wood, c: [.5, .36, .25] }); lathe([[.17, 1.05], [.15, 1.12], [.2, 1.22], [.06, 1.36], [.055, 1.42]], 12, { c: C.white }); ball(0, 1.54, .01, .1, { c: C.white }, 1.3); block(-.2, -.2, .2, .2); });
  at(41, .4, 0, () => shelf(4, .9, .55, { ...wood, c: [.55, .42, .3] }));

  // 음악실
  at(47.6, 2.6, .5, () => { box(-.75, 0, -.3, .75, 1.2, .3, { c: [.035, .03, .03], g: 1 }); box(-.72, .66, .3, .72, .74, .62, { c: [.035, .03, .03], g: 1 }); box(-.66, .74, .36, .66, .755, .6, { c: [.8, .78, .7], g: .7 }); for (let k = 0; k < 24; k++) if (k % 7 !== 2 && k % 7 !== 6) box(-.64 + k * .054, .755, .36, -.615 + k * .054, .775, .49, { c: C.black }); for (const x of [-.68, .68]) box(x - .04, 0, .5, x + .04, .66, .6, { c: C.black }); at(.1, 1.15, .5, () => { box(-.35, .4, -.17, .35, .48, .17, { c: [.09, .04, .04] }); for (const x of [-.3, .3]) box(x - .02, 0, -.12, x + .02, .4, .12, { c: C.black }); }); block(-.75, -.3, .75, .62); });
  for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) { const a = -.6 + k * .24, R = 4 + r * 1.15; if (rnd() < .85) at(47.2 + Math.cos(a) * R, 4 + Math.sin(a) * R * .75, Math.PI / 2 - a * .8, () => { chair(); block(-.18, -.18, .18, .18, .5); }); }
  for (let k = 0; k < 5; k++) at(46 + T / 2 + .02, 1.1 + k * 1.25, Math.PI / 2, () => { box(-.28, 1.65, 0, .28, 2.35, .03, { ...wood, c: [.3, .2, .12] }); panel(0, 2, .032, 0, .48, .62, [(k % 3) * .25, .34, (k % 3) * .25 + .25, .67], { l: L.POSTER }); });

  // 계단: 왼쪽으로 올라가 계단참에서 돌아 오른쪽으로 올라감. w는 문에서 들어온 깊이, u는 왼쪽 벽에서의 거리
  for (const st of STAIRS) {
    const zz = w => st.door + st.s * w, B = (u0, y0, w0, u1, y1, w1, o) => box(st.x + u0, y0, Math.min(zz(w0), zz(w1)), st.x + u1, y1, Math.max(zz(w0), zz(w1)), o), stone0 = { l: L.TERRAZZO, s: 1 / 3, c: [.85, .85, .85], g: .4 }, stone = stone0, dim = { ...stone0, c: [.55, .55, .55] }, nose = { c: [.5, .42, .12], g: .3 }, rail = { l: L.METAL, c: C.mint, g: .4 };
    for (let k = 0; k < 10; k++) { const w = 2 + k * .42, h = (k + 1) * .1725; B(0, h - .32, w, 2, h, w + .43, stone); B(0, h - .012, w - .012, 2, h + .004, w + .05, nose); const v = 6.2 - k * .42, g = 1.725 + h; B(2, g - .32, v, 4, g, v - .43, stone); B(2, g - .012, v + .012, 4, g + .004, v - .05, nose);
      // 지하로 내려가는 계단
      B(2, -h - .32, w, 4, -h, w + .43, dim); B(2, -h - .012, w - .012, 4, -h + .004, w + .05, nose); const d = -1.725 - h; if (k < 9) { B(0, d - .32, v, 2, d, v - .43, dim); B(0, d - .012, v + .012, 2, d + .004, v - .05, nose); } }
    B(0, 1.42, 6.2, 4, 1.725, 8, stone); B(0, -2.03, 6.2, 4, -1.725, 8, dim);
    B(0, -.45, 0, 4, -.02, 2, { l: L.CEILING, s: .5, c: [.6, .6, .6], g: 0 }); // 1층 바닥 밑
    B(0, 3, 0, 4, 3.43, 2, { l: L.CEILING, s: .5, c: [.9, .9, .9], g: 0 }); // 2층 바닥
    for (const [a, b, c, d] of [[-.08, 0, .08, 8], [3.92, 0, 4.08, 8], [0, 7.92, 4, 8.08]]) { B(a, 2.98, b, c, 3.47, d, { l: L.HALLWALL, s: 1 / 3, c: [.8, .8, .8] }); B(a, -.47, b, c, .01, d, { l: L.HALLWALL, s: 1 / 3, c: [.5, .5, .5] }); }
    // 난간
    for (let k = 0; k <= 8; k++) B(k * .25, 3.45, 2, k * .25 + .025, 4.4, 2.025, rail); B(0, 4.38, 1.98, 2.03, 4.44, 2.05, rail);
    for (let k = 0; k <= 7; k++) { const w = 2.1 + k * .56, y = 3.45 - (w - 2) / 4.2 * 1.725; B(1.98, y, w, 2.01, y + .92, w + .03, rail); } cyl([st.x + 1.99, 4.4, zz(2)], [st.x + 1.99, 2.66, zz(6.2)], .035, .035, 6, rail);
    // 올라가는 길과 내려가는 길 사이의 난간
    for (let k = 0; k <= 7; k++) { const w = 2.1 + k * .56, y = (w - 2) / 4.2 * 1.725; B(1.98, -y - .3, w, 2.01, y + .92, w + .03, rail); B(1.98, -3.45 + y, w, 2.01, -3.45 + y + .92, w + .03, rail); } for (const y of [0, -3.45]) cyl([st.x + 1.99, y + .94, zz(2)], [st.x + 1.99, y + 2.66, zz(6.2)], .035, .035, 6, rail);
    const lo = Math.min(zz(2), zz(6.2)), hi = Math.max(zz(2), zz(6.2)), c0 = [st.x + 1.96, lo, st.x + 2.04, hi], c1 = [st.x + OFF, lo, st.x + 2.03 + OFF, hi], c2 = [st.x + 1.97 + 2 * OFF, lo, st.x + 4 + 2 * OFF, hi]; colliders.push(c0, c1, c2); tall.push(c1, c2);
    // 층수 표시
    for (const [n, y, x, w] of [[31, 5.35, 2.6, 7.9], [31, 2.72, 1, 1.9], [42, 2.72, 3, 1.9], [30, -.73, 1, 1.9], [42, -1, 1.4, 7.9]]) { if (w < 7) B(x - .52, y - .16, w, x + .52, y + .16, w + .03, { c: C.dark }); panel(st.x + x, y, zz(w) - st.s * .012, st.s > 0 ? Math.PI : 0, 1, .28, signRect(n), { l: signLayer(n), g: .2 }); }
  }

  // 도서관
  const books = { l: L.BOOKS, g: .1 };
  for (let r = 0; r < 5; r++) for (const x of [16.7, 21.8]) at(x, 12.5 + r * 1.95, 0, () => {
    const w = 3.6; box(-w / 2, 0, -.26, w / 2, 2.15, .26, { ...wood, c: [.42, .3, .2] });
    for (const a of [0, Math.PI]) panel(0, 1.07, a ? -.262 : .262, a, w - .1, 2.05, [r * .13, 0, r * .13 + 1.7, 1], books);
    for (let k = 0; k < 3; k++) if (rnd() < .5) at(rr(-1.6, 1.6), rr(.45, .7), rr(0, 6), () => box(-.08, 0, -.11, .08, .04, .11, { c: [rr(.1, .4), .12, .1] }));
    block(-w / 2, -.26, w / 2, .26);
  });
  for (const x of [16, 21]) for (const z of [23]) at(x, z, 0, () => { box(-1.2, .7, -.5, 1.2, .75, .5, wood); for (const q of [-1.1, 1.1]) for (const w of [-.42, .42]) box(q - .03, 0, w - .03, q + .03, .7, w + .03, wood); block(-1.2, -.5, 1.2, .5, .7); for (const q of [-.7, .1, .8]) { at(q, .85, rr(-.3, .3), chair); block(q - .18, .7, q + .18, 1.02, .4); at(q, -.85, Math.PI + rr(-.3, .3), chair); block(q - .18, -1.02, q + .18, -.7, .4); } });
  at(23.2, 25.8, 0, () => { box(-1.2, 0, -.3, 1.2, 1.05, .3, { ...wood, c: [.5, .36, .25] }); block(-1.2, -.3, 1.2, .3); });

  // 보건실
  for (const z of [12.4, 15, 17.6]) at(54.6, z, 0, () => {
    box(-1, .45, -.45, 1, .62, .45, { c: C.sheet, g: .05 }); box(-1.02, .3, -.47, 1.02, .45, .47, metal); for (const x of [-.95, .95]) for (const q of [-.42, .42]) box(x - .02, 0, q - .02, x + .02, .5, q + .02, metal);
    box(.98, .3, -.47, 1.03, 1.05, .47, metal); box(.55, .62, -.3, .92, .72, .3, { c: C.white }); block(-1.02, -.47, 1.02, .47);
    if (z === 15) { box(-.9, .62, -.3, .5, .74, .3, { c: C.sheet }); ball(.68, .82, 0, .13, { c: C.sheet }); lathe([[.001, .62], [.001, .62]], 4, {}); box(-.95, .74, -.12, -.75, .86, .12, { c: C.sheet }); }
    cyl([-1.3, 2.3, .72], [1.3, 2.3, .72], .012, .012, 5, metal);
    if (z < 17) for (let k = 0; k < 18; k++) { const x = -1.25 + k * (z === 15 ? .13 : .07), q = k % 2 ? .04 : -.04; quad([[x, .35, .72 + q], [x + .13, .35, .72 - q], [x + .13, 2.28, .72 - q], [x, 2.28, .72 + q]], [0, 0, 1], [[0, 1], [1, 1], [1, 0], [0, 0]], { ...DEF, c: [.5, .62, .58], g: 0 }); quad([[x + .13, .35, .719 - q], [x, .35, .719 + q], [x, 2.28, .719 + q], [x + .13, 2.28, .719 - q]], [0, 0, -1], [[0, 1], [1, 1], [1, 0], [0, 0]], { ...DEF, c: [.5, .62, .58], g: 0 }); }
  });
  at(48.4, 11.5, 0, () => { shelf(1.8, 1.9, .45, { l: L.METAL, c: C.white, g: .4 }); });
  at(48.5, 18.2, Math.PI, () => { at(0, 0, 0, () => { box(-.7, .7, -.35, .7, .74, .35, wood); box(-.7, 0, -.3, -.3, .7, .3, metal); box(.66, 0, -.3, .7, .7, .3, metal); }); block(-.7, -.35, .7, .35); at(.1, .75, .8, chair); });
  panel(50.6, 1.7, 11 + T / 2 + .01, 0, .55, .8, [.5, .68, .75, 1], { l: L.POSTER });

  // 컴퓨터실
  for (const z of [21, 23, 25]) for (let k = 0; k < 4; k++) at(49.2 + k * 1.55, z, 0, () => {
    box(-.65, .7, -.35, .65, .74, .35, { ...wood, c: [.7, .68, .62] }); box(-.62, 0, -.3, -.58, .7, .3, metal); box(.58, 0, -.3, .62, .7, .3, metal);
    const on = z === 25 && k === 3; box(-.26, .86, -.12, .26, 1.2, -.07, { c: C.black, g: .7 }); box(-.04, .74, -.14, .04, .9, -.1, { c: C.black }); box(-.12, .74, -.2, .12, .755, -.02, { c: C.black });
    panel(0, 1.03, -.068, 0, .48, .3, on ? [0, .5, .25, .68] : [.02, .9, .04, .92], { l: on ? L.DECAL : L.WHITE, c: on ? [.55, .8, .9] : [.03, .035, .04], g: 1, e: on ? .9 : 0 });
    box(-.2, .74, .08, .2, .76, .22, { c: C.dark }); block(-.65, -.35, .65, .35, .7); at(rr(-.1, .1), .62, rr(-.4, .4), () => { chair(); block(-.17, -.1, .17, .17, .4); });
  });
  lights.push({ p: [53.85, 1.05, 25.5], c: [.25, .5, .6], r: 4.5, b: [46, 19, 56, 27], f: 1 });

  // 방송실
  at(3.2, 37.2, Math.PI, () => { box(-1.8, 0, -.4, 1.8, .78, .4, { ...wood, c: [.35, .28, .22] }); box(-1.6, .78, -.38, 1.6, 1.0, .1, { c: [.1, .1, .11], g: .5 }); for (let k = 0; k < 26; k++) box(-1.5 + k * .115, .83, .1, -1.46 + k * .115, .87, .125, { c: k % 5 ? [.5, .5, .5] : C.red }); cyl([.2, .78, .25], [.2, 1.1, .32], .01, .01, 5, metal); ball(.2, 1.13, .33, .035, { c: C.black }); block(-1.8, -.4, 1.8, .4); at(.2, 1, .9, chair); });
  at(.6, 32.8, Math.PI / 2, () => { shelf(3, 2, .5, { l: L.METAL, c: [.25, .27, .3], g: .4 }); for (let k = 0; k < 8; k++) box(-1.3 + k * .34, .5 + (k % 4) * .35, .25, -1.05 + k * .34, .7 + (k % 4) * .35, .265, { c: C.black, g: .8 }); });
  at(8.8, 35.4, -Math.PI / 2, () => { box(-1, 0, -.4, 1, .42, .4, { c: [.13, .08, .07] }); box(-1, .42, -.42, 1, .85, -.2, { c: [.13, .08, .07] }); block(-1, -.42, 1, .4); });
  at(5, 30 + T / 2, 0, () => { box(-.35, 2.32, 0, .35, 2.55, .08, { c: C.red, e: .9 }); });
  lights.push({ p: [5, 2.3, 30.5], c: [.7, .05, .03], r: 6, b: [0, 30, 10, 38], f: 1 });

  // 교무실
  for (const x of [12.6, 16, 19.4]) for (let k = 0; k < 2; k++) for (const s of [0, 1]) at(x + (s ? .42 : -.42), 33 + k * 1.5 + .6, s ? Math.PI / 2 : -Math.PI / 2, () => {
    box(-.7, .7, -.38, .7, .74, .38, { l: L.WHITE, c: [.5, .52, .5], g: .3 }); box(-.7, .74, -.42, .7, 1.15, -.38, { c: C.navy }); box(.25, 0, -.35, .65, .7, .35, metal); box(-.68, 0, -.35, -.64, .7, .35, metal);
    for (let q = 0; q < 3; q++) box(-.6 + q * .3, .74, -.3, -.4 + q * .3, .78 + rnd() * .25, -.05, { c: [.6, .58, .5] }); block(-.7, -.42, .7, .38, .8); at(rr(-.2, .2), .7, rr(-.5, .5), chair);
  });
  at(16, 37.6, Math.PI, () => shelf(7, .82, .45, { l: L.METAL, c: C.steel, g: .4 }));

  // 현관: 신발장, 잠긴 정문
  for (const x of [23.6, 32.4]) at(x, 34, 0, () => { box(-.3, 0, -2, .3, 1.75, 2, { ...wood, c: [.62, .5, .36] }); for (const s of [-1, 1]) for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) if (rnd() < .93) panel(s * .302, .2 + r * .34, -1.78 + k * .444, s * Math.PI / 2, .39, .29, [0, 0, .3, .3], { l: L.WOOD, c: rnd() < .06 ? [.02, .02, .02] : [.5, .42, .32] }); block(-.3, -2, .3, 2); });
  at(28, 38 - T / 2, Math.PI, () => {
    for (const x of [-1.72, 1.72]) { box(x - .68, 0, 0, x + .68, 2.35, .05, { l: L.METAL, c: [.32, .36, .34], g: .5 }); panel(x, 1.35, .053, 0, 1.05, 1.6, [0, 0, .25, .5], { l: L.DECAL, c: [.12, .17, .19], g: 1 }); cyl([x + (x < 0 ? .5 : -.5), .8, .1], [x + (x < 0 ? .5 : -.5), 1.3, .1], .018, .018, 6, metal); }
    out = chain; const keep = M; M = { x: 0, y: 0, z: 0, c: 1, s: 0 };
    for (let k = 0; k < 16; k++) { const q = k / 15; cyl([-.5 + k * .062, 1.02 - Math.sin(q * Math.PI) * .12, .12], [-.5 + (k + 1) * .062, 1.02 - Math.sin(Math.min(1, (k + 1) / 15) * Math.PI) * .12, .12], .022, .014, 5, { ...metal, c: C.rust }); }
    box(-.07, .78, .1, .07, .92, .15, { ...metal, c: [.5, .4, .15] }); out = solid; M = keep;
    box(-.35, 2.5, 0, .35, 2.72, .08, { c: [.02, .1, .05] }); panel(0, 2.61, .085, 0, .66, .2, signRect(15), { l: L.SIGN, e: 1 });
  });
  lights.push({ p: [28, 2.45, 37.3], c: [.05, .6, .25], r: 9, b: [22, 27, 34, 38], f: 0 });
  // 정문 한 짝 (경첩이 원점)
  out = leaf;
  box(.03, 0, -.025, .99, 2.3, .025, { l: L.METAL, c: [.32, .36, .34], g: .5 });
  for (const s of [1, -1]) { panel(.51, 1.35, s * .028, s > 0 ? 0 : Math.PI, .72, 1.6, [0, 0, .25, .5], { l: L.DECAL, c: [.12, .17, .19], g: 1 }); cyl([.9, .8, s * .07], [.9, 1.3, s * .07], .018, .018, 6, metal); }
  out = solid;
  const gateIndex = colliders.length; colliders.push([27, 37.86, 29, 38.08]);
  // 배전함
  const PANEL = { x: 34 - T / 2, z: 36.9, slots: [] };
  at(PANEL.x, PANEL.z, -Math.PI / 2, () => {
    box(-.48, .85, 0, .48, 1.85, .05, { l: L.METAL, c: [.42, .46, .42], g: .4 }); for (const x of [-.48, .44]) box(x, .85, .05, x + .04, 1.85, .16, { l: L.METAL, c: [.42, .46, .42] }); for (const y of [.85, 1.81]) box(-.48, y, .05, .48, y + .04, .16, { l: L.METAL, c: [.42, .46, .42] });
    box(.52, .85, .0, 1.02, 1.85, .03, { l: L.METAL, c: [.42, .46, .42], g: .4 });
    panel(0, 1.73, .055, 0, .38, .15, [0, .7, .25, .82], { l: L.DECAL, g: .3 }); box(-.42, .94, .05, .42, 1.64, .07, { c: [.06, .06, .06], g: .3 });
    for (const y of [1.46, 1.12]) for (let k = 0; k < 4; k++) { const x = -.27 + k * .18; for (const q of [-.09, .09]) box(x - .03, y + q - .022, .07, x + .03, y + q + .022, .11, { ...metal, c: [.6, .45, .2] }); PANEL.slots.push(tp([x, y, .115])); }
    for (const y of [1.46, 1.12]) for (let k = 0; k < 3; k++) PANEL.slots.push(tp([-.18 + k * .18, y, .115])); // 추격 모드는 여덟 개가 넘을 수 있어서 사이사이에도 꽂음
    for (let k = 0; k < 4; k++) cyl([-.3 + k * .2, 1.85, .05], [-.3 + k * .2, CEIL, .05], .022, .022, 6, { c: [.2, .2, .2] });
  });
  // 퓨즈: 세운 것(배전함용)과 눕힌 것(줍기용)
  const fz = (a, r) => { const cap = { ...metal, c: [.95, .62, .22], g: 1, e: a ? .05 : .12 }, gl = { c: [1, .55, .16], g: 1, e: a ? .32 : .75 }; const P = (t, q) => a ? [t, r + .002, 0] : [0, t, 0]; cyl(P(-.07), P(.07), r * .8, r * .8, 8, gl); for (const s of [-1, 1]) { cyl(P(s > 0 ? .06 : -.115), P(s > 0 ? .115 : -.06), r, r, 8, cap); if (a) box(s * .115 - .002, .002, -r * .8, s * .115 + .002, r * 1.8, r * .8, cap); } };
  out = fuse; fz(false, .028); out = fuseLie; fz(true, .032); out = solid;
  lights.push({ p: [28, 2.6, 34], c: [.95, 1.0, .85], r: 11, b: [22, 27, 34, 38], f: 3 });

  // 아바타: 모자를 쓰고 명찰을 단 둥근 인형. 흰 부분이 참가자 색으로 칠해짐. 부위마다 관절이 원점
  { const b = { g: .25 }, k = { l: L.DIRT, c: [.035, .035, .04], g: .4 };
    out = part.avBody; lathe([[.001, .26], [.25, .27], [.31, .35], [.3, .55], [.235, .8], [.15, .95], [.001, .97]], 18, b);
    lathe([[.13, .91], [.185, .94], [.17, 1.0], [.12, 1.02]], 16, { l: L.TILE, c: [.7, .7, .62] }); panel(.12, .72, .27, .16, .13, .06, [.02, .02, .06, .04], { l: L.TILE, c: [.9, .9, .8] });
    out = part.avHead; ball(0, .22, 0, .235, b, .92); for (const x of [-1, 1]) ball(x * .085, .22, .205, .036, { l: L.DIRT, c: [.004, .004, .004], g: 1 }, 1.35);
    lathe([[.242, .31], [.25, .35], [.235, .42], [.12, .47], [.001, .475]], 16, k); box(-.15, .31, .2, .15, .33, .36, k);
    out = part.avEyes; for (const x of [-1, 1]) ball(x * .085, .22, .212, .036, { l: L.TILE, c: [1.2, 1.15, 1], e: 1.4 }, 1.35);
    out = part.avLeg; cyl([0, .04, 0], [0, -.27, .01], .085, .075, 10, b); ball(0, -.26, .04, .09, k, .7);
    out = part.avArmL; cyl([0, 0, 0], [-.11, -.3, 0], .062, .055, 9, b); ball(-.115, -.33, 0, .065, b);
    out = part.avArmR; cyl([0, 0, 0], [.05, -.3, 0], .062, .055, 9, b); ball(.05, -.33, 0, .065, b); cyl([.05, -.3, 0], [.05, -.5, 0], .026, .03, 8, k); cyl([.05, -.5, 0], [.05, -.56, 0], .032, .05, 10, k);
    out = part.torchOnly; cyl([.05, -.3, 0], [.05, -.5, 0], .026, .03, 8, k); cyl([.05, -.5, 0], [.05, -.56, 0], .032, .05, 10, k);
    out = part.avLens; cyl([.05, -.561, 0], [.05, -.565, 0], .044, .001, 10, { c: [1, .93, .75], e: 1 });
    out = part.hat; lathe([[.242, 0], [.25, .04], [.235, .11], [.12, .16], [.001, .165]], 16, k); lathe([[.001, .005], [.24, .004]], 16, k); box(-.15, 0, .2, .15, .02, .36, k);
    // ---- 갈라진 몸과 그 안에 든 것 ----
    const inner = { ...DEF, l: L.GRIME, c: [.42, .03, .03], g: .08 }, tooth = { l: L.WHITE, c: [.72, .62, .42], g: .6 };
    for (const s of [1, -1]) { out = s > 0 ? part.cutR : part.cutL; // 단면과 그 앞쪽에 난 이빨
      const strip = (r0, y0, r1, y1) => { const p = [[s * .003, y0, -r0], [s * .003, y0, r0], [s * .003, y1, r1], [s * .003, y1, -r1]]; quad(s > 0 ? p : p.reverse(), [-s, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], inner); };
      const prof = [[.02, .26], [.25, .27], [.31, .35], [.3, .55], [.235, .8], [.15, .95], [.13, .99]]; for (let i = 0; i < prof.length - 1; i++) strip(prof[i][0], prof[i][1], prof[i + 1][0], prof[i + 1][1]);
      for (let i = 0; i < 8; i++) { const q = v => -1.4 + v / 8 * 2.8; strip(Math.cos(q(i)) * .233, 1.2 + Math.sin(q(i)) * .22, Math.cos(q(i + 1)) * .233, 1.2 + Math.sin(q(i + 1)) * .22); }
      for (let i = 0; i < 12; i++) { const y = .36 + i * .083, r = y < .97 ? .31 - Math.max(0, y - .4) * .3 : Math.sqrt(Math.max(.002, .054 - (y - 1.2) ** 2)); for (const z of [r - .025, -(r - .06)]) cyl([s * .003, y, z], [-s * (.07 + (i % 3) * .02), y + .01, z + .01], .018, .001, 5, tooth); } }
    out = part.cutH; lathe([[.275, .59], [.001, .57]], 18, inner); lathe([[.268, .56], [.285, .6], [.27, .615]], 18, { l: L.GRIME, c: [.32, .02, .02], g: .8 });
    // 안에 든 것의 머리: 세로로 열리는 입, 눈은 여섯 개
    const skin = { ...DEF, l: L.DIRT, c: [1.0, .84, .8], g: .5 }, D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const face = (p, n, o) => { const u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], t = [[0, 1], [1, 1], [1, 0], [0, 0]]; D(c, n[0]) < 0 ? quad(p.slice().reverse(), n.slice().reverse(), t, o) : quad(p, n, t, o); };
    for (const s of [1, -1]) { out = s > 0 ? part.jawR : part.jawL;
      const P = (la, ph) => { const b = 1 + .05 * Math.sin(la * 9 + ph * 4) + .04 * Math.sin(ph * 11); return [s * Math.sin(ph) * Math.cos(la) * .33 * b, Math.sin(la) * .56, Math.cos(ph) * Math.cos(la) * .4 * (ph < .1 ? 1 : b)]; }, Nn = q => { const v = [q[0] / .11, q[1] / .31, q[2] / .16], m = Math.hypot(...v) || 1; return v.map(e => e / m); };
      const NA = 12, NB = 9; for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const a0 = -1.5 + i / NA * 3, a1 = -1.5 + (i + 1) / NA * 3, b0 = j / NB * Math.PI, b1 = (j + 1) / NB * Math.PI, p = [P(a0, b0), P(a0, b1), P(a1, b1), P(a1, b0)]; face(p, p.map(Nn), skin); }
      for (let i = 0; i < NA; i++) { const a0 = -1.5 + i / NA * 3, a1 = -1.5 + (i + 1) / NA * 3, z0 = Math.cos(a0) * .4, z1 = Math.cos(a1) * .4, y0 = Math.sin(a0) * .56, y1 = Math.sin(a1) * .56, x = s * .004; face([[x, y0, -z0], [x, y0, z0], [x, y1, z1], [x, y1, -z1]], [0, 1, 2, 3].map(() => [-s, 0, 0]), inner); }
      for (const [k, len, n] of [[.95, .15, 15], [.62, .1, 9]]) for (let i = 0; i < n; i++) { const a = -1.25 + i / (n - 1) * 2.5, z = Math.cos(a) * .4 * k, y = Math.sin(a) * .56 * k; cyl([0, y, z], [-s * len * (.7 + ((i * 7) % 5) * .12), y * .97, z - .02], .026, .001, 6, tooth); }
      for (const [la, ph, r] of [[.72, .75, .062], [.22, .95, .046], [-.2, .8, .034]]) { const p = P(la, ph).map(v => v * .97); ball(p[0], p[1], p[2], r, { l: L.WHITE, c: [.95, .72, .2], e: .8, g: 1 }); const n = Nn(p); ball(p[0] + n[0] * r * .8, p[1] + n[1] * r * .8, p[2] + n[2] * r * .8, r * .42, { l: L.DIRT, c: [.004, .004, .004], g: 1 }); } }
    out = part.limb; cyl([0, 0, 0], [0, 1, 0], 1, .86, 8, skin); out = part.knob; ball(0, 0, 0, 1, skin); out = part.drop; ball(0, 0, 0, 1, { l: L.GRIME, c: [.4, .012, .01], g: 1 });
    for (let q = 0; q < 4; q++) { const r = [(q % 2) * .5, (q >> 1) * .5, (q % 2) * .5 + .5, (q >> 1) * .5 + .5], o = { l: L.BLOOD, c: [.15, .006, .006], g: .8, a: .94 }; out = part['splat' + q]; flat(0, .016 + q * .0012, 0, 0, 1, 1, r, o); if (q < 2) { out = part['wall' + q]; panel(0, 0, 0, 0, 1, 1, r, o); } }
    out = part.blob; flat(0, .014, 0, 0, 1.15, 1.15, [.52, .02, .98, .48], { l: L.DECAL, c: [0, 0, 0], g: 0, a: .95 }); }
  out = solid;
  for (const x of [25.3, 30.7]) { box(x - .2, 0, 29.9, x + .2, CEIL, 30.3, { l: L.HALLWALL, s: 1 / 3 }); block(x - .2, 29.9, x + .2, 30.3); }

  // 화장실 (두 층 모두)
  for (const o of [0, OFF]) at(o, 0, 0, () => {
  for (let k = 0; k < 5; k++) { const z = 31.4 + k * 1.3; box(40.1, .15, z - .02, 42, 2.05, z + .02, { c: [.42, .52, .48], g: .3 }); block(40.1, z - .04, 42, z + .04); if (k < 4) { const op = k === 2; at(40.1, z + .06, op ? .95 : 0, () => { box(-.02, .15, 0, .02, 2, 1.18, { c: [.36, .47, .43], g: .3 }); }); if (!op) block(40.06, z, 40.14, z + 1.3); at(41.5, z + .65, 0, () => { lathe([[.13, 0], [.12, .2], [.2, .38], [.21, .42], [.12, .421]], 12, { c: C.white, g: .9 }); box(.2, .3, -.2, .4, .8, .2, { c: C.white, g: .9 }); block(-.2, -.2, .4, .2); }); } }
  box(34.1, .75, 32, 34.65, .85, 37, { c: C.white, g: .8 }); block(34, 32, 34.65, 37);
  for (let k = 0; k < 4; k++) { at(34.4, 32.7 + k * 1.2, 0, () => { lathe([[.02, .8], [.17, .852], [.2, .858]], 14, { c: C.dark, g: 1 }); cyl([-.18, .85, 0], [-.18, 1.02, 0], .015, .015, 6, metal); cyl([-.18, 1.02, 0], [-.02, .98, 0], .013, .013, 6, metal); }); panel(34 + T / 2 + .01, 1.6, 32.7 + k * 1.2, Math.PI / 2, .9, 1, [.25 * (k % 2), 0, .25 * (k % 2) + .25, .5], { l: L.DECAL, c: [.22, .28, .3], g: 1 }); }
  });

  // 급식실
  for (const z of [32.4, 34.6]) for (const x of [48.4, 52.6]) at(x, z, 0, () => { box(-1.3, .7, -.38, 1.3, .74, .38, { c: [.55, .56, .5], g: .5 }); for (const q of [-1, 1]) box(q - .04, 0, -.3, q + .04, .7, .3, metal); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { cyl([-1 + k * .66, 0, s * .62], [-1 + k * .66, .42, s * .62], .02, .02, 5, metal); lathe([[.14, .42], [.14, .45], [.001, .451]], 9, { c: [.4, .2, .12] }, -1 + k * .66, s * .62); } block(-1.3, -.72, 1.3, .72, .7); });
  at(51.2, 37.1, 0, () => { box(-4, 0, -.35, 4, .95, .35, { l: L.METAL, c: C.steel, g: .8 }); block(-4, -.35, 4, .9); for (let k = 0; k < 5; k++) lathe([[.2, .95], [.22, 1.15], [.2, 1.151], [.18, 1]], 12, { ...metal, g: 1 }, -3.3 + k * 1.5, 0); });

  // 중정: 죽은 나무, 화단
  const bark = { l: L.WOOD, c: [.16, .14, .13], g: 0 };
  const branch = (p, dir, len, r, n) => { const q = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len]; cyl(p, q, r, r * .68, n > 2 ? 9 : 5, bark); if (!n) return; for (let k = 0; k < (n > 3 ? 3 : 2); k++) { const d = [dir[0] + rr(-.85, .85), dir[1] * .8 + rr(-.1, .35), dir[2] + rr(-.85, .85)], m = Math.hypot(...d); branch(q, d.map(v => v / m), len * rr(.6, .84), r * .64, n - 1); } };
  branch([32.6, -.05, 19.6], [.08, 1, -.04], 1.7, .24, 5); block(32.35, 19.35, 32.9, 19.9);
  at(32.6, 19.6, 0, () => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; at(Math.cos(a) * 1.3, Math.sin(a) * 1.3, -a, () => box(-.12, 0, -.3, .12, .22, .3, { l: L.BRICK, c: [.6, .6, .6] })); } });
  for (const [x, z, a] of [[30, 25.4, 0], [40.6, 12.3, Math.PI]]) at(x, z, a, () => { box(-.8, .4, -.2, .8, .45, .2, { ...wood, c: [.35, .28, .22] }); for (const q of [-.65, .65]) box(q - .05, 0, -.18, q + .05, .4, .18, { l: L.DIRT, c: C.steel }); block(-.8, -.2, .8, .2, .6); });
  // 중정을 둘러싼 2층 외벽
  const fac = (x, z, a, w) => at(x, z, a, () => {
    box(-w / 2, CEIL, -.15, w / 2, 6.6, 0, { l: L.BRICK, s: 1 / 3, skip: 'B' });
    for (let k = 0; k < Math.floor(w / 1.9); k++) { const px = -w / 2 + 1.1 + k * 1.9, lit = a === 0 && k === 5; panel(px, 4.9, .01, 0, 1.4, 1.5, lit ? [.5, 0.5, .75, 1] : [0, 0, .25, .5], { l: L.DECAL, c: lit ? [.32, .27, .16] : [.06, .08, .1], g: lit ? 0 : 1, e: lit ? .35 : 0 }); box(px - .02, 4.15, 0, px + .02, 5.65, .03, { c: C.cream }); box(px - .75, 4.08, 0, px + .75, 4.15, .1, { c: [.5, .5, .48] }); }
  });

  // 소화전과 게시판 (두 층에서 같이 씀)
  const hydrant = (x, z, a, b) => { at(x, z, a, () => { box(-.35, .5, 0, .35, 1.5, .14, { l: L.METAL, c: [.6, .08, .06], g: .5 }); ball(0, 1.72, .06, .06, { c: [1, .1, .05], e: 1, g: 1 }); }); lights.push({ p: [x + Math.sin(a) * .35, 1.75, z + Math.cos(a) * .35], c: [.52, .03, .015], r: 5.5, b, f: 0 }); };
  const notice = (x, z, a, k) => at(x, z, a, () => { box(-1.1, 1.05, 0, 1.1, 2.1, .04, { ...wood, c: [.4, .3, .2] }); box(-1.04, 1.11, .04, 1.04, 2.04, .045, { c: [.1, .2, .15] }); for (let q = 0; q < 4; q++) { const w = [.76, .02, .98, .3], n = [.76, .34, .98, .64], s = [.02, .69, .24, .99], t = [.27, .69, .49, .99]; panel(-.75 + q * .5, 1.6 + rr(-.08, .08), .05, 0, .38, .52, [w, n, s, t][(q + k) % 4], { l: L.POSTER, c: [.85, .85, .8] }); } });
  const halls2 = () => ['북쪽', '서쪽', '가운데', '동쪽', '남쪽'].map(n => ROOMS.find(r => r.name === `2층 ${n} 복도`)).map(r => [r.x0, r.z0, r.x1, r.z1]);
  // ---- 2층 ----
  classroom(OFF + 10 - T / 2, 4, -Math.PI / 2, L.BOARD4, 0, 'up'); classroom(OFF + 10 + T / 2, 4, Math.PI / 2, L.BOARD4, 1, 'mess'); classroom(OFF + 5, 19 - T / 2, Math.PI, L.BOARD3, 1, 'mess'); classroom(OFF + 5, 19 + T / 2, 0, L.BOARD2, 0, 'up');
  const sofa = c => { box(-1, 0, -.4, 1, .42, .4, { c }); box(-1, .42, -.42, 1, .88, -.2, { c }); for (const x of [-1, .84]) box(x, .42, -.3, x + .16, .62, .4, { c }); block(-1, -.42, 1, .42); };
  const table = (w, d, h = .74) => { box(-w / 2, h - .04, -d / 2, w / 2, h, d / 2, wood); for (const x of [-1, 1]) for (const z of [-1, 1]) box(x * (w / 2 - .06) - .025, 0, z * (d / 2 - .06) - .025, x * (w / 2 - .06) + .025, h - .04, z * (d / 2 - .06) + .025, metal); block(-w / 2, -d / 2, w / 2, d / 2, .7); };
  const crate = (x, z, a, s = .6, n = 1) => at(x, z, a, () => { for (let k = 0; k < n; k++) at(rr(-.05, .05), rr(-.05, .05), rr(-.2, .2), () => box(-s / 2, 0, -s / 2, s / 2, s * .8, s / 2, { l: L.WOOD, c: [.72, .55, .36], g: .1 }), k * s * .8); block(-s / 2, -s / 2, s / 2, s / 2); });
  at(OFF, 0, 0, () => {
    // 무용실: 거울 앞에 나란히 선 연습용 모형
    for (let k = 0; k < 4; k++) panel(36 + T / 2 + .01, 1.45, 1.1 + k * 1.9, Math.PI / 2, 1.8, 2.3, [.25 * (k % 2), 0, .25 * (k % 2) + .25, .5], { l: L.DECAL, c: [.16, .21, .23], g: 1 });
    cyl([36.4, .95, .3], [36.4, .95, 7.6], .025, .025, 6, wood); for (let k = 0; k < 5; k++) at(38.4, 1.1 + k * 1.35, -Math.PI / 2 + (k === 3 ? Math.PI : 0), () => { box(-.2, 0, -.2, .2, .05, .2, { c: C.dark }); at(0, 0, 0, () => body([.66, .63, .58]), .05); block(-.2, -.2, .2, .2); });
    at(44.9, 1.2, 0, () => shelf(1.1, .8, .5, wood)); at(44.6, 6.6, .4, chair);
    // 상담실: 켜진 스탠드
    at(52, 2, 0, () => sofa([.16, .2, .16])); at(52, 4.6, Math.PI, () => sofa([.16, .2, .16])); at(52.2, 3.25, 0, () => table(1.3, .6, .4)); at(48, 6.6, 0, () => { table(1.5, .7, .76); at(.1, -.75, Math.PI, chair); lathe([[.09, .76], [.08, .78], [.012, .8], [.012, 1.08]], 10, { c: C.dark, g: .5 }, -.5, 0); lathe([[.16, 1.05], [.09, 1.25]], 12, { c: [1, .8, .45], e: .75 }, -.5, 0); });
    at(55.5, 5, 0, () => shelf(.5, 1.9, 2.4, { ...wood, c: [.5, .36, .25] }));
    // 시청각실: 전기가 나갔는데 화면이 켜져 있음
    box(16, .9, 11 + T / 2, 22, 2.75, 11.12, { c: [.04, .04, .04] }); panel(19, 1.82, 11.13, 0, 3, 1.75, [.5, .5, .75, 1], { l: L.DECAL, c: [.5, .56, .6], e: .5 }); at(19, 12.2, 0, () => shelf(1.2, .95, .5, { ...wood, c: [.4, .3, .22] }));
    for (let r = 0; r < 6; r++) for (const s of [-1, 1]) { const z = 14.6 + r * 1.35; for (let k = 0; k < 5; k++) { const x = 19 + s * (1.05 + k * .62); box(x - .26, .15, z - .22, x + .26, .45, z + .2, { c: [.2, .035, .04] }); box(x - .26, .45, z + .14, x + .26, .98, z + .24, { c: [.2, .035, .04] }); } at(19 + s * 2.29, z, 0, () => block(-1.52, -.24, 1.52, .26, .8)); }
    // 교장실
    at(51.6, 16.4, Math.PI, () => { box(-1, 0, -.45, 1, .76, .45, { ...wood, c: [.32, .2, .13] }); box(-1.05, .76, -.5, 1.05, .8, .5, { ...wood, c: [.32, .2, .13], g: .5 }); block(-1.05, -.5, 1.05, .5); }); at(51.6, 17.6, 0, () => { box(-.35, .4, -.3, .35, .5, .3, { c: [.05, .04, .04] }); box(-.35, .5, .2, .35, 1.35, .3, { c: [.05, .04, .04] }); cyl([0, 0, 0], [0, .4, 0], .04, .04, 6, metal); });
    at(48.6, 13.2, Math.PI / 2, () => sofa([.1, .06, .05])); at(55.5, 14, 0, () => shelf(.5, 2, 3.6, { ...wood, c: [.32, .2, .13] })); for (let k = 0; k < 4; k++) at(48.2 + k * 1.7, 11 + T / 2 + .02, 0, () => { box(-.28, 1.65, 0, .28, 2.35, .03, { ...wood, c: [.3, .2, .12] }); panel(0, 2, .032, 0, .48, .62, [(k % 3) * .25, k % 2 * .34, (k % 3) * .25 + .25, k % 2 * .34 + .33], { l: L.POSTER }); });
    // 창고: 상자와 책상이 쌓인 좁은 길
    for (const [x, z, n] of [[48.2, 21.6, 1], [49.6, 20.2, 3], [50.3, 20.3, 2], [51.8, 22.9, 3], [52.5, 22.8, 2], [51.9, 23.6, 2], [49.4, 24.9, 2], [50.1, 25, 3], [54.8, 23, 2], [55.2, 20.4, 3], [53.6, 26.3, 3], [52.9, 26.2, 2], [47, 22.6, 2]]) crate(x, z, rr(-.3, .3), rr(.58, .7), n);
    at(48, 26.5, 0, () => shelf(2, 2, .5, { l: L.METAL, c: [.4, .42, .4], g: .3 })); for (let k = 0; k < 3; k++) at(53.4 + k * .75, 19.6, rr(-.2, .2), () => { desk(); at(0, 0, .1, desk, .78); block(-.33, -.23, .33, .23); });
    // 동아리실: 의자 여섯 개와 촛불
    at(5, 34, 0, () => { lathe([[.78, .7], [.8, .72], [.78, .74], [.001, .741]], 20, { ...wood, c: [.4, .28, .18] }); cyl([0, 0, 0], [0, .7, 0], .07, .06, 8, metal); block(-.62, -.62, .62, .62, .7); flat(.1, .745, 0, .4, .5, .36, [.27, .69, .49, .99], { l: L.POSTER, c: [.8, .8, .7] }); cyl([-.2, .74, -.1], [-.2, .88, -.1], .025, .025, 7, { c: [.8, .75, .6] }); cyl([-.2, .88, -.1], [-.2, .94, -.1], .012, .001, 6, { c: [1, .7, .25], e: 1.4 }); for (let k = 0; k < 6; k++) at(Math.sin(k * 1.047) * 1.3, Math.cos(k * 1.047) * 1.3, k * 1.047, () => { chair(); block(-.17, -.17, .17, .17, .4); }); });
    at(1.1, 37.3, 0, () => shelf(1.6, .8, .5, wood)); at(9.5, 35, 0, () => shelf(.5, 1.9, 3, { l: L.METAL, c: C.mint, g: .3 }));
    // 학생회실
    at(16, 34.2, 0, () => { table(4.6, 1.3, .75); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) if (rnd() < .85) at(-1.8 + k * .9, s * 1.02, s > 0 ? 0 : Math.PI, () => { at(0, 0, rr(-.4, .4), chair); block(-.17, -.17, .17, .17, .4); }); }); at(20.6, 37.4, 0, () => shelf(1.8, .9, .5, { l: L.METAL, c: C.steel, g: .4 })); at(13, 38 - T / 2, Math.PI, () => { box(-1.1, .95, 0, 1.1, 2.3, .04, { c: [.6, .6, .58] }); });
    // 휴게실: 혼자 켜진 자판기
    at(25, 33.2, Math.PI / 2, () => sofa([.1, .13, .2])); at(31.2, 33.4, -Math.PI / 2, () => sofa([.1, .13, .2])); at(28, 34.4, 0, () => table(1.4, .8, .42)); at(28, 36.6, Math.PI, () => sofa([.1, .13, .2]));
    at(23.4, 37.45, Math.PI, () => { box(-.5, 0, -.4, .5, 1.9, .4, { c: [.35, .05, .06], g: .6 }); box(-.42, .75, .4, .42, 1.75, .42, { c: [.5, .7, .75], e: .55 }); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) cyl([-.34 + k * .135, .84 + r * .3, .44], [-.34 + k * .135, 1 + r * .3, .44], .04, .04, 7, { c: [[.5, .08, .06], [.08, .3, .14], [.1, .2, .5]][(r + k) % 3], g: .8 }); block(-.5, -.4, .5, .45); });
    at(32.8, 37.2, 0, () => shelf(1.4, .9, .6, wood));
    // 강당: 무대 위에 의자 하나
    box(53.6, 0, 31, 56, .5, 37, { ...wood, s: .6 }); at(54.8, 34, 0, () => block(-1.2, -3, 1.2, 3)); at(54.9, 34.7, -Math.PI / 2, chair, .5); for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) if (rnd() < .85) at(48.3 + r * 1.15, 32 + k * .95 + (k > 2 ? .5 : 0), Math.PI / 2 + Math.PI + rr(-.15, .15), () => { chair(); block(-.18, -.18, .18, .18, .4); });
    at(47.4, 37.2, 0, () => table(1.2, .6, .75));
  });
  for (const [x, y, z, c, r, k, f] of [[47.5, 1.2, 6.6, [.75, .5, .2], 5.5, '상담실', 0], [19, 1.8, 12.4, [.3, .42, .5], 7.5, '시청각실', 1], [4.8, 1.02, 33.9, [.85, .45, .12], 5, '동아리실', 4], [23.4, 1.3, 36.7, [.35, .55, .6], 6, '휴게실', 1]]) { const q = ROOMS.find(e => e.name === k); lights.push({ p: [x + OFF, y, z], c, r, b: [q.x0, q.z0, q.x1, q.z1], f }); }
  { const [N, W2, C2, E2, S2] = halls2(); hydrant(OFF + 15.5, 11 - T / 2, Math.PI, N); hydrant(OFF + 13 - T / 2, 22, -Math.PI / 2, W2); hydrant(OFF + 25 + T / 2, 14, Math.PI / 2, C2); hydrant(OFF + 46 - T / 2, 12.6, -Math.PI / 2, E2); hydrant(OFF + 22.6, 30 - T / 2, Math.PI, S2); }
  notice(OFF + 20.5, 11 - T / 2, Math.PI, 1); notice(OFF + 13 - T / 2, 18.6, -Math.PI / 2, 2); notice(OFF + 25 + T / 2, 18, Math.PI / 2, 0); notice(OFF + 16, 27 + T / 2, 0, 3); at(OFF + 34, 9.4, .7, () => { chair(); block(-.19, -.19, .19, .19, .6); }); at(OFF + 44.2, 24, 2.6, () => { chair(); block(-.19, -.19, .19, .19, .6); });

  // ---- 지하 1층 ---- 불빛이 하나도 없음
  deepSeed(4003, () => { const iron = { l: L.METAL, c: [.42, .36, .3], g: .35 }, pipe = { l: L.METAL, c: [.5, .42, .34], g: .4 }, conc = { l: L.DIRT, c: [.7, .7, .68], g: .1 };
    classroom(2 * OFF + 30 - T / 2, 34, -Math.PI / 2, L.BOARD2, 1, 'bare');
    at(2 * OFF, 0, 0, () => {
      const run = (a, b, r = .07) => { cyl(a, b, r, r, 8, pipe); const n = Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4); for (let k = 1; k < n; k++) { const q = k / n, p = a.map((v, i) => v + (b[i] - v) * q), h = Math.abs(b[0] - a[0]) > .1; cyl([p[0] - (h ? .03 : 0), p[1], p[2] - (h ? 0 : .03)], [p[0] + (h ? .03 : 0), p[1], p[2] + (h ? 0 : .03)], r * 1.35, r * 1.35, 8, iron); } };
      // 복도 천장을 따라가는 배관
      for (const [y, z, r] of [[2.72, 8.35, .1], [2.5, 8.28, .06], [2.8, 10.7, .07]]) run([10.1, y, z], [45.9, y, z], r); for (const [y, z, r] of [[2.72, 29.6, .1], [2.8, 27.3, .06]]) run([10.1, y, z], [45.9, y, z], r); run([28.35, 2.7, 11], [28.35, 2.7, 27], .08); run([30.7, 2.8, 11], [30.7, 2.8, 27], .05);
      for (const [x, z] of [[17.5, 8.35], [37, 8.35], [18.5, 29.6], [39.4, 29.6]]) cyl([x, 0, z], [x, 2.7, z], .05, .05, 7, pipe);
      // 기계실: 펌프 두 대
      for (const x of [12.6, 17.2]) at(x, 2.6, 0, () => { box(-1, 0, -.7, 1, .25, .7, conc); cyl([-.8, .75, 0], [.35, .75, 0], .42, .42, 14, iron); cyl([.35, .75, 0], [.8, .75, 0], .2, .2, 10, pipe); cyl([.8, .75, 0], [.86, .75, 0], .34, .34, 12, iron); cyl([0, 1.1, 0], [0, 2.9, 0], .09, .09, 8, pipe); block(-1, -.7, 1, .7); });
      at(10.5, 5.5, Math.PI / 2, () => shelf(2, .9, .5, iron)); at(19.4, 6, -Math.PI / 2, () => shelf(1.6, 1.9, .5, iron));
      // 전기실: 꺼진 배전반이 줄지어 있음
      for (let k = 0; k < 6; k++) at(25.2 + k * 1.05, .55, 0, () => { box(-.5, 0, -.35, .5, 2.1, .35, { l: L.METAL, c: C.mint, g: .35 }); box(-.32, 1.4, .35, .32, 1.8, .37, { c: C.black, g: .9 }); box(.34, .9, .35, .38, 1.15, .4, { c: C.black }); block(-.5, -.35, .5, .35); });
      for (let k = 0; k < 3; k++) at(33.4, 2.6 + k * 1.05, -Math.PI / 2, () => { box(-.5, 0, -.35, .5, 2.1, .35, { l: L.METAL, c: C.mint, g: .35 }); block(-.5, -.35, .5, .35); }); at(27, 4.6, .15, () => { desk(); block(-.33, -.23, .33, .23); }); at(27.1, 5.4, 2.8, chair);
      // 체육 창고: 뜀틀, 매트, 허들
      for (const [x, z, n] of [[36, 1.6, 5], [38.2, 1.4, 3]]) at(x, z, 0, () => { for (let k = 0; k < n; k++) box(-.7 + k * .035, k * .2, -.42 + k * .03, .7 - k * .035, k * .2 + .19, .42 - k * .03, { ...wood, c: [.7, .55, .38] }); box(-.52, n * .2, -.28, .52, n * .2 + .09, .28, { c: [.5, .48, .42] }); block(-.7, -.42, .7, .42); });
      at(43.8, 1.8, 0, () => { for (let k = 0; k < 5; k++) box(-1.4 + rr(-.06, .06), k * .13, -.9 + rr(-.05, .05), 1.4, k * .13 + .12, .9, { c: k % 2 ? [.12, .2, .32] : [.14, .24, .38], g: .1 }); block(-1.45, -.95, 1.45, .95); });
      for (let k = 0; k < 4; k++) at(35.2 + k * .5, 6.6, 0, () => { box(-.02, .72, -.5, .02, .8, .5, { c: [.7, .7, .65] }); for (const z of [-.46, .46]) box(-.02, 0, z - .02, .02, .74, z + .02, metal); box(-.02, 0, -.48, .36, .04, -.44, metal); box(-.02, 0, .44, .36, .04, .48, metal); block(-.05, -.5, .05, .5, .5); }); at(45.3, 5.6, -Math.PI / 2, () => shelf(2.2, 1.8, .6, iron));
      // 보일러실: 커다란 보일러와 석탄
      for (const x of [20.6, 24.6]) at(x, 14.6, 0, () => { box(-1.35, 0, -1.35, 1.35, .2, 1.35, conc); lathe([[1.2, .2], [1.2, 2.1], [.9, 2.45], [.3, 2.55], [.3, 3]], 18, iron); for (const y of [.55, 1.2, 1.85]) lathe([[1.22, y], [1.25, y + .04], [1.22, y + .08]], 18, pipe); box(-.34, .5, 1.14, .34, 1.1, 1.26, { c: C.black, g: .3 }); box(-.28, .56, 1.26, .28, 1.04, 1.28, iron); cyl([.5, 1.5, 1.05], [.5, 1.5, 1.24], .09, .09, 10, { c: C.white, g: 1 }); block(-1.3, -1.3, 1.3, 1.3); });
      run([13, 2.7, 12.2], [27.9, 2.7, 12.2], .12); run([20.6, 2.75, 11.2], [20.6, 2.75, 18.8], .1); at(12, 17.4, 0, () => { for (let k = 0; k < 46; k++) { const a = rr(0, 6.28), d = rr(0, 1.1), s = rr(.1, .26); at(Math.cos(a) * d, Math.sin(a) * d * .8, a, () => box(-s, 0, -s, s, s * rr(.8, 1.5) + (1.1 - d) * .55, s, { l: L.DIRT, c: [.1, .1, .11], g: .3 })); } block(-1.1, -.95, 1.1, .95); });
      at(16.4, 18.5, 0, () => shelf(2.4, .85, .55, iron));
      // 미술 창고: 천을 덮은 것들과 석고상
      for (const [x, z, h, w] of [[12, 21, 1.5, .6], [14.3, 20.4, 1.1, .8], [11.6, 25.4, 1.7, .55], [21.4, 20.3, 1.35, .7], [25.6, 25.9, 1.6, .6]]) at(x, z, rr(0, 6), () => { lathe([[w * .95, 0], [w * .82, .25], [w * .72, h * .6], [w * .5, h * .86], [w * .2, h], [.001, h + .02]], 13, { l: L.DIRT, c: [1.25, 1.22, 1.15], g: .02 }); block(-w * .7, -w * .7, w * .7, w * .7); });
      at(17.6, 19.45, 0, () => { shelf(3.6, .9, .55, { ...wood, c: [.4, .3, .22] }); for (let k = 0; k < 4; k++) at(-1.4 + k * .92, 0, rr(-.6, .6), () => { lathe([[.14, .9], [.12, .96], [.17, 1.05], [.05, 1.17], [.05, 1.22]], 10, { c: C.white }); ball(0, 1.33, .01, .09, { c: C.white }, 1.3); }); }); at(27.4, 20.6, -Math.PI / 2, () => shelf(1.8, 1.9, .5, { ...wood, c: [.4, .3, .22] }));
      // 대피소: 이층 침대와 방독면 상자
      for (let k = 0; k < 4; k++) at(34.6 + k * 2.9, 12.3, 0, () => { for (const y of [.35, 1.35]) { box(-.95, y, -.42, .95, y + .06, .42, iron); box(-.92, y + .06, -.4, .92, y + .16, .4, { c: [.3, .33, .28], g: .05 }); } for (const x of [-.95, .95]) for (const z of [-.42, .42]) box(x - .025, 0, z - .025, x + .025, 1.8, z + .025, iron); block(-1, -.46, 1, .46); });
      at(38.4, 16.2, 0, () => table(2.2, .9, .74)); for (const [x, z, a] of [[37.8, 17, 2.9], [39, 15.4, .2]]) at(x, z, a, () => { chair(); block(-.18, -.18, .18, .18, .4); }); at(45.5, 16.6, -Math.PI / 2, () => shelf(2.4, 1.05, .5, { ...wood, c: [.38, .4, .3] })); crate(32, 18.2, .2, .65, 2); crate(32.8, 18.3, -.1, .6, 1); crate(43, 18.3, .1, .62, 1);
      // 문서고: 빽빽한 책장
      for (let r = 0; r < 4; r++) for (const x of [35.2, 40.4]) at(x, 20.4 + r * 1.6, 0, () => { const w = 3.4; box(-w / 2, 0, -.24, w / 2, 2.3, .24, { ...iron, c: [.3, .32, .3] }); for (const a of [0, Math.PI]) panel(0, 1.15, a ? -.242 : .242, a, w - .08, 2.2, [r * .21, 0, r * .21 + 1.6, 1], { l: L.BOOKS, g: .05, c: [.8, .75, .65] }); block(-w / 2, -.24, w / 2, .24); });
      at(44.4, 25.8, 0, () => table(1.5, .7, .76)); at(44.4, 25.1, .3, chair); for (let k = 0; k < 22; k++) paper(rr(32, 45.4), rr(19.6, 26.6));
      // 샤워실: 칸막이와 배수구
      for (let k = 0; k < 5; k++) { const z = 31.6 + k * 1.3; box(10.1, .15, z - .02, 11.8, 2, z + .02, { c: [.42, .5, .5], g: .3 }); block(10.1, z - .04, 11.8, z + .04); if (k < 4) { cyl([10.2, 2.15, z + .65], [10.6, 2.15, z + .65], .02, .02, 6, metal); lathe([[.02, 2.12], [.09, 2.06], [.001, 2.055]], 10, metal, 10.6, z + .65); lathe([[.12, .004], [.001, .006]], 12, { c: C.black, g: .6 }, 11, z + .65); } }
      at(19.5, 34.4, -Math.PI / 2, () => { shelf(3.4, .45, .42, { ...wood, c: [.42, .36, .28] }); }); at(15.6, 37.5, 0, () => shelf(2.6, 1.9, .5, { l: L.METAL, c: C.mint, g: .35 }));
      // 급수실: 물탱크 두 개
      for (const x of [33.2, 38]) at(x, 35.2, 0, () => { box(-1.7, 0, -1.2, 1.7, .22, 1.2, conc); box(-1.6, .22, -1.1, 1.6, 2.15, 1.1, { l: L.METAL, c: [.32, .42, .48], g: .4 }); for (const y of [.86, 1.5]) box(-1.63, y, -1.13, 1.63, y + .06, 1.13, iron); box(.7, .3, 1.1, .74, 2.1, 1.14, metal); box(1.1, .3, 1.1, 1.14, 2.1, 1.14, metal); for (let k = 0; k < 6; k++) box(.74, .45 + k * .3, 1.1, 1.1, .48 + k * .3, 1.14, metal); cyl([-.9, 2.15, 0], [-.9, 3, 0], .08, .08, 8, pipe); block(-1.7, -1.2, 1.7, 1.2); });
      at(41.4, 32, -Math.PI / 2, () => shelf(1.6, .9, .5, iron)); crate(30.8, 37.3, .2, .6, 2);
      // 복도의 물건
      at(22.6, 9.9, 1.1, () => { chair(); block(-.19, -.19, .19, .19, .6); }); crate(45.2, 10.4, .3, .6, 2); crate(10.7, 28.3, -.2, .62, 1); at(34.6, 28.6, 2.4, () => { chair(); block(-.19, -.19, .19, .19, .6); });
      for (let k = 0; k < 26; k++) { const n = k % 2 ? 27 : 8; paper(rr(11, 45), rr(n + .4, n + 2.6)); }
      box(23.92, 1.5, 2.2, 24.0, 1.9, 3.2, { c: C.black }); });
    // 문 옆의 경고 팻말
    for (const [x, z, a, i] of [[2 * OFF + 13.2, 8 + T / 2 + .012, 0, 43], [2 * OFF + 27.2, 8 + T / 2 + .012, 0, 44]]) panel(x, 1.75, z, a, .9, .24, signRect(i), { l: L.SIGN3, g: .2 });
    out = clear; for (let k = 0; k < 34; k++) { const r = ROOMS.filter(e => e.f === 2 && e.kind !== 'stairs')[Math.floor(rnd() * 13)], q = rr(1, 2.8); flat(rr(r.x0 + 1, r.x1 - 1), .006 + k * .0002, rr(r.z0 + 1, r.z1 - 1), rr(0, 6), q, q * rr(.6, 1), [.52, .02, .98, .48], { l: L.DECAL, c: [.03, .035, .035], g: 1, a: .85 }); }
    for (let k = 0; k < 9; k++) { const x = 2 * OFF + 28 + T / 2 + .012; panel(x, 1.1 + Math.sin(k * 1.3) * .35, 13 + k * .5 + (k > 3 ? 4 : 0), Math.PI / 2, .24, .24, [.76 + (k % 2) * .12, .52, .87 + (k % 2) * .12, .74], { l: L.DECAL, c: [.03, .025, .02], a: .75 }); } out = solid;
  });

  // 0반의 의자. 자리는 그대로이고 방향만 바뀜
  const CHAIRS = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = 2 * OFF + 22 + r * 1.9, z = 31.9 + k * 1.5; CHAIRS.push([x, z]); at(x, z, 0, () => block(-.18, -.18, .18, .18, .4)); }
  // ---- 지하 2층 ---- 지하 1층과 크기만 같고 모든 것이 잘못되어 있음. 움직이는 것은 gimmick.js에 있음
  const DEEP = { seats: [], cloths: [], sacs: [], arms: [], ribs: [] }, B2 = 3 * OFF;
  deepSeed(5003, () => { const flesh = { l: L.DIRT, c: [.95, .2, .15], g: .8 }, bone = { l: L.DIRT, c: [1.2, 1.05, .82], g: .4 }, rot = { l: L.WOOD, c: [.42, .28, .2], g: .15 }, iron = { l: L.METAL, c: [.42, .3, .26], g: .35 }, pale = { l: L.DIRT, c: [1.25, 1.12, 1.02], g: .3 }, ink = { c: [.012, .01, .01], g: .6 };
    const stain = (x, y, z, a, w, h, k) => panel(x, y, z, a, w, h, [.76 + (k % 2) * .12, .52, .87 + (k % 2) * .12, .74], { l: L.DECAL, c: [.16, .012, .008], a: .9 });
    const topDesk = (x, z, a) => at(x, z, a, () => { box(-.33, 2.265, -.23, .33, 2.3, .23, rot); box(-.3, 2.4, -.2, .3, 2.44, .2, { ...metal, c: C.dark }); for (const p of [-.29, .29]) { box(p - .015, 2.3, -.2, p + .015, 3, -.17, metal); box(p - .015, 2.3, .17, p + .015, 3, .2, metal); } at(0, .5, 0, () => { box(-.19, 2.55, -.19, .19, 2.58, .19, rot); box(-.19, 2.16, .16, .19, 2.36, .19, rot); for (const p of [-.17, .17]) { box(p - .013, 2.58, -.18, p + .013, 3, -.155, metal); box(p - .013, 2.18, .155, p + .013, 3, .18, metal); } }); });
    at(B2, 0, 0, () => {
      // 뒤집힌 교실: 책상과 칠판은 천장에, 형광등은 바닥에
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) topDesk(13.4 + r * 2 + rr(-.08, .08), 1.6 + k * 1.55 + rr(-.06, .06), Math.PI / 2 + rr(-.1, .1));
      at(10 + T / 2, 4, Math.PI / 2, () => { box(-2.16, .78, 0, 2.16, 2.08, .05, { l: L.WOOD, c: [.4, .22, .16], g: .2 }); quad([[-2.1, .83, .055], [2.1, .83, .055], [2.1, 2.03, .055], [-2.1, 2.03, .055]], [0, 0, 1], [[1, 0], [0, 0], [0, .5], [1, .5]], { ...DEF, l: L.BOARD2, g: .12 }); });
      for (const [x, z] of [[13, 2.4], [16.4, 5.4], [19.6, 2.6]]) at(x, z, rr(-.1, .1), () => { box(-.65, 0, -.08, .65, .07, .08, { c: [.45, .42, .4], g: .3 }); for (const q of [-.04, .04]) box(-.6, .07, q - .015, .6, .1, q + .015, { c: [.7, .66, .62], g: .5 }); });
      // 막힌 계단: 천장까지 올라가서 끝남
      for (let k = 0; k < 15; k++) box(22.08, 0, 5.4 - k * .35, 25.92, (k + 1) * .2, 5.75 - k * .35, { l: L.TERRAZZO, c: [.6, .5, .46], g: .5, s: 1 / 3 }); block(22, 0, 26, 5.75);
      for (let k = 0; k < 4; k++) at(23 + k * .62, 1.4 + (k % 2) * .4, rr(-.3, .3), () => quad([[-.13, 2.985, -.13], [.13, 2.985, -.13], [.13, 2.985, .13], [-.13, 2.985, .13]], [0, -1, 0], [[.76, .52], [.87, .52], [.87, .74], [.76, .74]], { ...DEF, l: L.DECAL, c: [.16, .012, .008], a: .9 }));
      // 인형방
      const skin2 = { c: [.78, .68, .58], g: .35 }; const dolly = s => { lathe([[.13 * s, .02], [.1 * s, .12 * s], [.07 * s, .25 * s], [.03 * s, .3 * s]], 8, { c: [rr(.3, .7), rr(.12, .3), rr(.14, .34)], g: .1 }); ball(0, .39 * s, 0, .095 * s, skin2); for (const q of [-1, 1]) { ball(q * .035 * s, .4 * s, .08 * s, .022 * s, ink); cyl([q * .06 * s, .26 * s, 0], [q * .13 * s, .1 * s, .05 * s], .02 * s, .015 * s, 5, skin2); } };
      for (const [x, z, a, w] of [[26.4, 3.4, Math.PI / 2, 4.4], [35.6, 3.4, -Math.PI / 2, 4.4], [31, .4, 0, 6.6]]) at(x, z, a, () => { for (const y of [0, .62, 1.24, 1.86]) box(-w / 2, y, -.2, w / 2, y + .04, .2, rot); for (const q of [-w / 2, w / 2]) box(q - .03, 0, -.2, q + .03, 2.3, .2, rot); for (const y of [.04, .66, 1.28, 1.9]) for (let q = -w / 2 + .3; q < w / 2 - .2; q += .46) if (rnd() < .82) at(q, 0, rr(-.35, .35), () => at(0, 0, 0, () => dolly(rr(.8, 1.15)), y)); block(-w / 2, -.2, w / 2, .2); });
      for (let k = 0; k < 7; k++) at(27.8 + k * 1.05, 5.2 + (k % 3) * .7, rr(0, 6), () => { const y = rr(1.55, 2.1); cyl([0, y + .48, 0], [0, 3, 0], .006, .006, 4, ink); at(0, 0, 0, () => dolly(1.1), y); });
      at(31, 3.4, 0, () => { box(-.42, 0, -.42, .42, .12, .42, rot); block(-.4, -.4, .4, .4); });
      // 둘러앉은 방: 의자들이 가운데 의자 하나를 둘러싸고 있음
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + .35; at(41 + Math.sin(a) * 2.3, 3.7 + Math.cos(a) * 2.1, a + rr(-.12, .12), () => { chair(); block(-.17, -.17, .17, .17, .5); }); } at(41, 3.7, .4, () => { chair(); block(-.17, -.17, .17, .17, .5); }); cyl([41, 1.5, 3.7], [41, 3, 3.7], .012, .012, 5, ink); lathe([[.001, 1.28], [.1, 1.3], [.12, 1.4], [.03, 1.5]], 10, iron, 41, 3.7);
      for (let k = 0; k < 16; k++) stain(rr(36.6, 45.4), rr(.6, 2.4), T / 2 + .012, 0, .24, .24, k);
      // 마지막 교시: 모두 칠판을 보고 앉아 있음
      at(10 + T / 2, 15, Math.PI / 2, () => { board(L.BOARD4, 1); at(0, 1.1, 0, () => { box(-.45, 0, -.25, .45, 1, .25, rot); box(-.5, 1, -.3, .5, 1.04, .3, rot); block(-.5, -.3, .5, .3); }); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 1.7, z = 3.4 + r * 2.1; at(x, z, 0, () => { desk(rot); block(-.33, -.23, .33, .23, .7); }); at(x, z + .56, 0, () => { chair(); block(-.17, -.17, .17, .17, .5); }); const p = tp([x, 0, z + .54]); DEEP.seats.push([p[0], p[2]]); } });
      // 교복 숲: 천장에 빈 교복이 줄줄이 매달려 있음
      for (const z of [20.4, 22.2, 24, 25.8]) { box(10.1, 2.9, z - .02, 24.9, 2.94, z + .02, iron); for (let x = 11.2; x < 24.4; x += 1.75) DEEP.cloths.push([x + rr(-.3, .3) + B2, z, rr(0, 6.28)]); } for (let k = 0; k < 9; k++) at(rr(11, 24), rr(19.8, 26.4), rr(0, 6), () => { for (const q of [-.07, .07]) box(q - .045, 0, -.13, q + .045, .08, .13, ink); });
      // 배 속: 갈비뼈가 늘어선 방
      for (let k = 0; k < 7; k++) { const x = 30.2 + k * 2.35; DEEP.ribs.push([x + B2, 15]); for (const s of [-1, 1]) { const P = [[11.15, 0], [11.3, 1.1], [11.95, 2.1], [13.2, 2.75], [14.7, 2.95]].map(([z, y]) => [x + rr(-.05, .05), y, s < 0 ? z : 30 - z]); for (let i = 0; i < 4; i++) { cyl(P[i], P[i + 1], .13 - i * .02, .11 - i * .02, 8, bone); ball(P[i + 1][0], P[i + 1][1], P[i + 1][2], .115 - i * .02, bone); } at(x, s < 0 ? 11.2 : 18.8, 0, () => block(-.12, -.12, .12, .12, .6)); } } for (let k = 0; k < 9; k++) ball(29.8 + k * 1.9, 2.93, 15, .16, bone, .6);
      for (const [x, y, z, r] of [[33.6, .35, 12.3, .5], [38.4, .4, 17.6, .62], [43.2, .3, 12.4, .46], [31.4, .3, 17.4, .42], [45.4, 1.5, 15, .7], [36, 2.8, 12.6, .45], [41, 2.85, 17, .5]]) { DEEP.sacs.push([x + B2, y, z, r]); if (y < 1) at(x, z, 0, () => block(-r * .75, -r * .75, r * .75, r * .75, .6)); }
      // 만찬실: 긴 식탁과 빈 의자들, 접시마다 하나씩
      at(37, 23, 0, () => { box(-6, .7, -.65, 6, .76, .65, { ...rot, c: [.5, .24, .18] }); box(-6.1, .5, -.72, 6.1, .765, -.65, { c: [.75, .68, .6], g: .05 }); box(-6.1, .5, .65, 6.1, .765, .72, { c: [.75, .68, .6], g: .05 }); for (const x of [-5.6, -1.9, 1.9, 5.6]) for (const z of [-.5, .5]) box(x - .05, 0, z - .05, x + .05, .7, z + .05, rot); block(-6, -.65, 6, .65, .8); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) { const x = -5.1 + k * 1.7; lathe([[.05, .765], [.15, .775], [.17, .79], [.001, .78]], 12, { c: [.8, .76, .7], g: .8 }, x, s * .38); at(x, s * 1.02, s < 0 ? Math.PI : 0, () => { chair(); block(-.17, -.17, .17, .17, .5); }); cyl([x + .22, .77, s * .3], [x + .22, .93, s * .3], .012, .012, 5, { c: [.7, .62, .4], g: .8 }); } lathe([[.3, .765], [.42, .8], [.44, .83], [.001, .8]], 16, { c: [.6, .55, .48], g: .9 }); ball(0, .93, 0, .17, flesh, .8); for (const q of [-.55, .55]) lathe([[.09, .765], [.03, .8], [.025, 1.1], [.06, 1.13], [.001, 1.14]], 8, { c: [.6, .5, .3], g: .9 }, q); });
      // 손의 방: 벽과 바닥에서 팔이 나와 있음
      for (let k = 0; k < 6; k++) DEEP.arms.push([10 + T / 2 + B2, rr(.6, 2), 31 + k * 1.15, Math.PI / 2, 0], [20 - T / 2 + B2, rr(.6, 2), 31 + k * 1.15, -Math.PI / 2, 0]); for (let k = 0; k < 7; k++) DEEP.arms.push([11.2 + k * 1.3 + B2, rr(.6, 2.1), 38 - T / 2, Math.PI, 0]); for (let k = 0; k < 9; k++) DEEP.arms.push([12.2 + (k % 3) * 2.8 + rr(-.5, .5) + B2, 0, 32 + Math.floor(k / 3) * 2 + rr(-.3, .3), rr(0, 6.28), 1]);
      for (let k = 0; k < 30; k++) { const w = k % 3; stain(...(w === 0 ? [10 + T / 2 + .012, rr(.4, 2.5), rr(30.6, 37.6), Math.PI / 2] : w === 1 ? [20 - T / 2 - .012, rr(.4, 2.5), rr(30.6, 37.6), -Math.PI / 2] : [rr(10.6, 19.5), rr(.4, 2.5), 38 - T / 2 - .012, Math.PI]), .24, .24, k); }
      // 책상 무덤
      for (let y = 0; y < 4; y++) for (let k = 0; k < [11, 8, 5, 2][y]; k++) { const n = [11, 8, 5, 2][y], q = k / n * 6.283 + y, R = [1.75, 1.2, .7, .25][y]; at(27 + Math.cos(q) * R, 34.4 + Math.sin(q) * R * .8, rr(0, 6), () => at(0, 0, 0, () => (k % 3 === 1 ? chair : () => desk(rot))(), y * .73)); } at(27, 34.4, 0, () => block(-1.9, -1.55, 1.9, 1.55)); at(21.6, 36.9, .3, () => { desk(rot); block(-.4, -.35, .4, .35, .7); }); at(32.6, 31.2, 1.2, () => { chair(); block(-.2, -.2, .2, .2, .5); });
      // 졸업 앨범실: 눈을 긁어낸 사진들
      const photo = (x, y, z, a, s = 1) => at(x, z, a, () => { box(-.24 * s, y - .32 * s, 0, .24 * s, y + .32 * s, .03, { ...rot, c: [.24, .15, .1] }); panel(0, y, .033, 0, .4 * s, .56 * s, [0, 0, .1, .1], { c: [.5, .46, .38], g: .2 }); box(-.15 * s, y - .27 * s, .034, .15 * s, y - .1 * s, .05, { c: [.08, .09, .14] }); at(0, .034, 0, () => ball(0, y + .03 * s, 0, .085 * s, pale, 1.25)); for (let k = 0; k < 3; k++) box(-.085 * s, y + (.035 + k * .016) * s, .118 * s, .085 * s, y + (.043 + k * .016) * s, .126 * s, ink); });
      for (let k = 0; k < 13; k++) for (const y of [.95, 1.7, 2.42]) if (rnd() < .92) photo(34.75 + k * .87, y, 38 - T / 2, Math.PI, rr(.95, 1.1)); for (let k = 0; k < 7; k++) for (const y of [.95, 1.7, 2.42]) { photo(34 + T / 2, y, 31 + k * .95, Math.PI / 2); photo(46 - T / 2, y, 31 + k * .95, -Math.PI / 2); }
      for (const x of [37.5, 42.3]) at(x, 34.3, 0, () => { box(-1.3, .3, -.04, 1.3, 2.4, .04, rot); box(-1.3, 0, -.25, -1.2, .3, .25, rot); box(1.2, 0, -.25, 1.3, .3, .25, rot); block(-1.3, -.12, 1.3, .12); }); for (const x of [37.5, 42.3]) for (const s of [0, Math.PI]) for (let k = 0; k < 4; k++) photo(x - .9 + k * .6, 1.55, 34.3 + (s ? -.04 : .04), s, .95);
      // 복도: 핏줄 같은 관, 천장에 붙은 문, 목구멍의 고리
      const vein = (a, b, r) => { let p = a; const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4); for (let k = 1; k <= n; k++) { const q = k / n, e = [a[0] + (b[0] - a[0]) * q + rr(-.07, .07), a[1] + rr(-.16, .16), a[2] + (b[2] - a[2]) * q + rr(-.07, .07)]; cyl(p, e, r * rr(.8, 1.2), r * rr(.8, 1.2), 7, flesh); p = e; } }; for (const [z, y, r] of [[8.22, 2.4, .08], [8.2, 1.95, .05], [10.8, 2.6, .07], [27.2, 2.5, .07], [29.8, 2.2, .06], [29.78, 2.7, .09]]) vein([10.2, y, z], [45.8, y, z], r);
      for (let k = 0; k < 6; k++) { const z = 12.4 + k * 2.6; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI, P = q => [26.5 + Math.cos(q) * 1.36, Math.sin(q) * 2.9, z]; cyl(P(a), P(b), .1, .1, 7, flesh); } }
      for (const [x, z] of [[13, 9.5], [21, 9.5], [35.5, 9.5], [43, 9.5], [12.5, 28.5], [31, 28.5], [42, 28.5]]) { box(x - .5, 2.93, z - .95, x + .5, 2.985, z + .95, { l: L.WOOD, c: [.4, .2, .16], g: .2 }); box(x - .3, 2.92, z + .2, x + .3, 2.932, z + .7, { l: L.WHITE, c: [.05, .05, .06], g: .9 }); box(x + .36, 2.86, z - .1, x + .42, 2.93, z + .06, iron); }
      for (let k = 0; k < 24; k++) at(rr(11, 45), k % 2 ? rr(27.6, 29.4) : rr(8.6, 10.4), rr(0, 6.28), () => quad([[-.13, 2.985, -.13], [.13, 2.985, -.13], [.13, 2.985, .13], [-.13, 2.985, .13]], [0, -1, 0], [[.76, .52], [.87, .52], [.87, .74], [.76, .74]], { ...DEF, l: L.DECAL, c: [.16, .012, .008], a: .9 }));
      for (let k = 0; k < 6; k++) DEEP.arms.push([17.5 + k * 4.4 + B2, rr(.7, 1.9), 30 - T / 2, Math.PI, 0]);
      for (let k = 0; k < 18; k++) paper(rr(11, 45), k % 2 ? rr(27.5, 29.6) : rr(8.5, 10.6)); });
    out = clear; for (let k = 0; k < 40; k++) { const r = ROOMS.filter(e => e.f === 3)[Math.floor(rnd() * 14)], q = rr(1, 2.6); flat(rr(r.x0 + 1, r.x1 - 1), .006 + k * .0002, rr(r.z0 + 1, r.z1 - 1), rr(0, 6), q, q * rr(.6, 1), [.52, .02, .98, .48], { l: L.DECAL, c: k % 3 ? [.09, .008, .006] : [.03, .03, .03], g: 1, a: .9 }); } out = solid;
    // 움직이는 부품들
    out = part.sit; { const o = pale; lathe([[.13, .46], [.16, .56], [.135, .72], [.18, .96], [.15, 1.08], [.05, 1.12], [.05, 1.19]], 12, o); for (const x of [-.09, .09]) { cyl([x, .52, 0], [x, .5, -.36], .075, .06, 8, o); cyl([x, .5, -.36], [x, .04, -.38], .055, .045, 8, o); } for (const x of [-1, 1]) { cyl([x * .2, 1.04, 0], [x * .24, .8, -.2], .043, .036, 7, o); cyl([x * .24, .8, -.2], [x * .12, .78, -.46], .036, .03, 7, o); ball(x * .12, .78, -.49, .038, o); } }
    out = part.cloth; { const o = { c: [.07, .09, .17], g: .04 }, s = { c: [.72, .7, .64], g: .05 }; cyl([0, 0, 0], [0, -.46, 0], .008, .008, 4, ink); lathe([[.24, -1.22], [.22, -.95], [.2, -.72], [.16, -.58], [.06, -.5], [.05, -.46]], 12, o); lathe([[.31, -1.72], [.27, -1.5], [.22, -1.2], [.2, -1.18]], 12, { ...o, c: [.05, .055, .09] }); lathe([[.21, -1.7], [.18, -1.4], [.001, -1.39]], 10, ink); for (const x of [-1, 1]) { cyl([x * .16, -.6, 0], [x * .27, -1.14, .05], .065, .055, 7, o); cyl([x * .27, -1.14, .05], [x * .272, -1.17, .053], .05, .05, 7, s); } box(-.045, -.72, .17, .045, -.56, .2, s); box(-.03, -.95, .19, .03, -.66, .22, { c: [.5, .04, .04] }); }
    out = part.sac; ball(0, 0, 0, 1, flesh); for (let k = 0; k < 9; k++) { const a = k * 2.4, y = -.7 + k * .17, r = Math.sqrt(1 - y * y), b = a + .5, y2 = Math.min(.95, y + .3), r2 = Math.sqrt(1 - y2 * y2); cyl([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r2, y2, Math.sin(b) * r2], .05, .03, 5, { l: L.DIRT, c: [.4, .05, .09], g: .8 }); }
    out = part.arm; { cyl([0, 0, -.1], [.03, .03, .42], .062, .05, 8, pale); ball(.03, .03, .42, .052, pale); cyl([.03, .03, .42], [0, -.02, .84], .046, .034, 8, pale); lathe([[.001, -.05], [.05, -.02], [.05, .03], [.001, .05]], 8, pale, 0, .88); for (let k = 0; k < 4; k++) { const x = -.048 + k * .032; cyl([x, .01, .9], [x * 1.5, .055, 1.02], .012, .011, 5, pale); cyl([x * 1.5, .055, 1.02], [x * 1.7, .01, 1.12], .011, .006, 5, pale); } cyl([.05, 0, .86], [.1, .03, .97], .013, .008, 5, pale); }
    // 발전기(벽을 등지고 +z가 앞), 켜졌을 때의 전구, 도는 바퀴, 덫(벌린 것과 다문 것)
    { const body2 = { l: L.METAL, c: [.62, .4, .12], g: .35 }, dk = { l: L.METAL, c: [.2, .2, .2], g: .4 }; out = part.gen; for (const z of [-.24, .24]) { cyl([-.46, .06, z], [.46, .06, z], .03, .03, 7, dk); for (const x of [-.46, .46]) cyl([x, .06, z], [x, .74, z], .026, .026, 7, dk); cyl([-.46, .74, z], [.46, .74, z], .026, .026, 7, dk); } for (const x of [-.46, .46]) cyl([x, .74, -.24], [x, .74, .24], .026, .026, 7, dk); box(-.4, .1, -.2, .08, .46, .2, body2); box(-.4, .5, -.2, .4, .72, .2, { ...body2, c: [.5, .09, .06] }); cyl([.1, .3, 0], [.4, .3, 0], .17, .17, 14, dk); for (let k = 0; k < 5; k++) box(-.36 + k * .08, .14, .2, -.32 + k * .08, .42, .215, { c: C.black }); box(.12, .54, .2, .36, .68, .23, { l: L.WHITE, c: [.5, .5, .46], g: .4 }); cyl([-.3, .72, 0], [-.3, .76, 0], .05, .05, 9, dk); cyl([.4, .74, -.2], [.4, 1.12, -.2], .014, .014, 6, dk);
      out = part.genLamp; ball(.4, 1.17, -.2, .055, { c: [1, .82, .45], e: 1.3 }); box(.2, .59, .231, .28, .63, .235, { c: [.2, 1, .35], e: 1 }); out = part.wheel; lathe([[.14, -.015], [.15, 0], [.14, .015]], 16, dk); for (let k = 0; k < 3; k++) at(0, 0, k * Math.PI / 3, () => box(-.14, -.01, -.012, .14, .01, .012, metal));
      const iron2 = { l: L.METAL, c: [.62, .5, .44], g: .7 }, jaw = (o, w) => { for (const s of [-1, 1]) for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8, b = Math.PI * (k + 1) / 8, P = q => { const r = .27, x = Math.cos(q) * r, d = Math.sin(q) * r * s; return o ? [x, .035, d] : [x, .035 + Math.abs(d) * .97, d * .2]; }; if (k < 8) cyl(P(a), P(b), .013, .013, 5, iron2); if (k > 0 && k < 8) { const p = P(a); o ? cyl(p, [p[0] * .96, .1, p[2] * .9], .013, .002, 4, iron2) : cyl(p, [p[0], p[1] + .02, -p[2] * .6], .013, .002, 4, iron2); } } lathe([[.09, .012], [.085, .03], [.001, .034]], 12, iron2); box(-.38, .005, -.02, .38, .025, .02, iron2); }; out = part.trap; jaw(true); out = part.trapS; jaw(false); out = solid; }
    // 뚜껑문: 지하 1층 바닥의 틀, 뚜껑(경첩이 원점), 지하 2층의 사다리
    out = part.rim; for (const [a, b, c, d] of [[-.46, -.46, .46, -.4], [-.46, .4, .46, .46], [-.46, -.4, -.4, .4], [.4, -.4, .46, .4]]) box(a, 0, b, c, .07, d, iron); box(-.4, 0, -.4, .4, .006, .4, { c: [.003, .003, .003] });
    out = part.rail; for (const x of [-.2, .2]) { cyl([x, 0, -.3], [x, .72, -.3], .022, .022, 7, metal); cyl([x, .72, -.3], [x, .8, -.42], .022, .022, 7, metal); } cyl([-.2, .34, -.3], [.2, .34, -.3], .016, .016, 6, metal);
    out = part.lid; box(-.41, 0, 0, .41, .035, .82, { l: L.METAL, c: [.5, .4, .34], g: .4 }); for (const x of [-.3, 0, .3]) box(x - .02, .035, .05, x + .02, .05, .77, iron); box(-.1, .035, .66, .1, .07, .69, metal); for (const x of [-.28, .28]) box(x - .05, -.01, -.04, x + .05, .045, .03, iron);
    out = part.ladder; for (const x of [-.2, .2]) cyl([x, 0, 0], [x, 3, 0], .024, .024, 7, metal); for (let k = 0; k < 10; k++) cyl([-.2, .25 + k * .29, 0], [.2, .25 + k * .29, 0], .017, .017, 6, metal); for (const [a, b, c, d] of [[-.46, -.16, .46, -.1], [-.46, .7, .46, .76], [-.46, -.1, -.4, .7], [.4, -.1, .46, .7]]) box(a, 2.93, b, c, 3, d, iron); box(-.4, 2.985, -.1, .4, 2.99, .7, { c: [.004, .005, .006] }); out = solid; });
  lights.push({ p: [B2 + 37, 1.4, 15], c: [.42, .03, .02], r: 9, b: [B2 + 28, 11, B2 + 46, 19], f: 0 }, { p: [B2 + 26.5, 1.6, 19], c: [.3, .025, .018], r: 6, b: [B2 + 25, 8, B2 + 28, 30], f: 0 });
  // ---- 여닫는 것들 ---- 0 사물함, 1 미닫이장, 2 서랍장, 3 나무 상자, 4 휴지통. 자리는 tests/place.cjs로 찾아서 적어 둔 것 [종류, x, z, 방향]
  const BOXDATA = [[0,10.03,8.08,0],[0,53.04,10.92,2],[4,30.46,10.92,2],[2,42.23,10.92,2],[0,12.92,17.12,3],[0,12.92,12.52,3],[0,25.08,15.28,1],[0,25.08,25.4,1],[0,45.92,11.83,3],[0,43.08,26.32,1],[0,55.92,27.6,3],[0,46.6,27.08,0],[4,41.27,27.08,0],[2,50.05,29.92,2],[0,9.34,0.08,0],[1,9.92,4.99,3],[0,10.08,0.6,1],[1,10.08,7.06,1],[1,35.92,1.08,3],[2,24.08,4.97,1],[4,32.38,0.08,0],[1,36.08,7.06,1],[2,45.92,5.89,3],[1,50.53,0.08,0],[0,55.92,0.6,3],[0,0.08,11.37,1],[1,6.37,18.92,2],[0,0.37,26.92,2],[1,8.9,26.92,2],[1,13.08,18.75,1],[2,13.08,25.63,1],[4,13.08,21.91,1],[1,24.92,19.21,3],[3,31.67,26.92,2],[4,29.71,11.08,0],[3,40.41,26.92,2],[4,42.92,11.33,3],[2,50.05,18.92,2],[1,52.83,11.08,0],[2,54.42,19.08,0],[1,47.31,26.92,2],[0,9.92,31.52,3],[3,2.98,30.08,0],[2,10.08,37.04,1],[0,21.41,37.92,2],[1,21.92,33.38,3],[4,22.56,37.92,2],[0,34.08,30.83,1],[4,36.63,37.92,2],[1,55.92,34.76,3],[4,55.92,31.02,3],[0,155.92,10.44,3],[0,152.81,10.92,2],[4,108.84,10.92,2],[2,147.52,10.92,2],[0,112.92,20.34,3],[0,110.08,18.96,1],[0,125.08,24.94,1],[0,125.08,12.06,1],[0,145.92,11.6,3],[0,145.92,18.27,3],[0,135.1,29.92,2],[0,113.48,27.08,0],[4,117.81,29.92,2],[2,124.06,27.08,0],[0,109.92,1.52,3],[1,109.92,6.14,3],[0,110.6,0.08,0],[1,110.08,6.83,1],[1,133.82,0.08,0],[2,124.08,4.28,1],[4,130.08,7.92,2],[0,145.92,6.35,3],[0,145.92,3.13,3],[2,155.92,0.37,3],[1,150.99,7.92,2],[0,100.6,11.08,0],[1,107.29,18.92,2],[0,109.57,26.92,2],[1,103.38,19.08,0],[1,124.92,25.65,3],[3,113.08,19.96,1],[1,115.46,11.08,0],[3,120.12,11.08,0],[2,155.92,17.58,3],[1,146.08,17.14,1],[3,152.66,19.08,0],[0,155.92,26.5,3],[0,109.92,31.29,3],[3,100.08,35.51,1],[2,115.66,30.08,0],[1,110.08,35.91,1],[2,116.81,37.92,2],[1,133.92,33.61,3],[4,129.69,37.92,2],[1,122.08,31.31,1],[0,141.92,31.06,3],[4,134.56,30.08,0],[3,146.08,35.74,1],[0,146.08,32.9,1],[0,225.78,8.08,0],[0,210.08,8.83,1],[4,236.09,8.08,0],[2,223.94,10.92,2],[0,228.08,11.6,1],[0,228.08,18.73,1],[0,219.11,29.92,2],[0,221.64,27.08,0],[4,212.63,29.92,2],[2,237.05,27.08,0],[0,210.08,1.29,1],[3,219.92,4.13,3],[0,232.19,0.08,0],[3,224.08,2.98,1],[0,234.08,4.74,1],[3,234.45,7.92,2],[2,239.43,0.08,0],[0,226.7,11.08,0],[3,221.49,11.08,0],[2,217.96,18.92,2],[0,213.36,11.08,0],[0,213.13,19.08,0],[3,223.56,26.92,2],[2,220.95,26.92,2],[0,225.55,19.08,0],[0,245.92,13.21,3],[3,237.66,18.92,2],[2,233.9,18.92,2],[0,231.08,12.06,1],[0,243.79,19.08,0],[3,236.74,26.92,2],[2,245.92,20.52,3],[0,233.67,26.92,2],[0,212.44,30.08,0],[4,219.07,30.08,0],[0,224.74,37.92,2],[1,224.99,30.08,0],[0,230.08,32.44,1],[3,241.92,34.13,3],[2,241.92,36.81,3],[0,312.67,10.92,2],[0,345.1,8.08,0],[4,324.59,10.92,2],[2,339.58,10.92,2],[0,327.92,26.55,3],[0,327.92,11.83,3],[0,310.6,29.92,2],[0,323.02,27.08,0],[4,345.92,28.71,3],[2,341.19,27.08,0],[0,312.67,0.08,0],[3,318.27,7.92,2],[0,313.36,7.92,2],[0,325.92,6.35,3],[3,322.08,6.89,1],[0,328.67,7.92,2],[3,335.92,7.35,3],[0,345.92,5.89,3],[3,336.08,5.28,1],[0,316.58,18.92,2],[3,323.33,18.92,2],[0,314.51,11.08,0],[2,310.08,12.29,1],[0,320.95,26.92,2],[3,312.75,26.92,2],[0,319.8,19.08,0],[2,313.36,19.08,0],[0,345.92,15.05,3],[3,338.11,11.08,0],[0,329.29,11.08,0],[2,340.56,11.08,0],[0,345.92,19.83,3],[3,332.82,26.92,2],[0,339.87,26.92,2],[2,343.32,26.92,2],[0,310.08,31.52,1],[3,319.92,32.75,3],[0,333.92,34.28,3],[3,330.57,37.92,2],[0,320.83,30.08,0],[0,336.9,30.08,0],[3,345.49,37.92,2],[0,344.49,30.08,0]];
  const BOXKIND = [{ w: .5, d: .46, h: 1.8, name: '사물함' }, { w: 1, d: .42, h: .78, name: '장' }, { w: .5, d: .5, h: .74, name: '서랍' }, { w: .66, d: .46, h: .42, name: '상자' }, { w: .42, d: .42, h: .52, name: '휴지통' }], FUSEIN = [[.02, .935, .24], [-.25, .1, .26], [0, .55, .62], [.02, .235, .23], [0, .4, .21]];
  const BOXES = []; { const cab = { l: L.METAL, c: [.5, .64, .58], g: .35 }, oak = { ...wood, c: [.52, .4, .29] }, gray = { l: L.METAL, c: [.5, .52, .52], g: .35 }, pine = { l: L.WOOD, c: [.7, .54, .36], g: .1 }, dark = { l: L.WHITE, c: [.03, .03, .032] };
    // 벽이 z = 0, 앞이 +z
    const shell = (w, h, d, o, t = .022) => { box(-w / 2, 0, 0, w / 2, h, t, { ...o, c: o.c.map(v => v * .3) }); box(-w / 2, 0, 0, -w / 2 + t, h, d, o); box(w / 2 - t, 0, 0, w / 2, h, d, o); box(-w / 2, h - t, 0, w / 2, h, d, o); box(-w / 2, .0, 0, w / 2, .05, d, o); };
    const BODY = [
      () => { shell(.5, 1.8, .45, cab); box(-.48 / 2, .9, .02, .24, .92, .42, cab); box(-.2, 1.45, .2, .2, 1.465, .215, metal); },
      () => { shell(1, .78, .42, oak); box(-.01, .05, .02, .01, .76, .38, oak); box(.0, .05, .37, .49, .755, .385, oak); box(.06, .36, .385, .09, .46, .395, { c: C.black }); },
      () => { shell(.5, .74, .48, gray); for (const y of [.06, .29]) { box(-.235, y, .465, .235, y + .215, .49, gray); box(-.07, y + .12, .49, .07, y + .14, .505, metal); } box(-.24, .5, .02, .24, .515, .47, gray); },
      () => { const t = .025; box(-.33, 0, 0, .33, .42, t, pine); box(-.33, 0, .44, .33, .42, .44 + t, pine); box(-.33, 0, 0, -.33 + t, .42, .46, pine); box(.33 - t, 0, 0, .33, .42, .46, pine); box(-.31, 0, .02, .31, .23, .44, { l: L.DIRT, c: [.62, .54, .36], g: .02 }); for (const x of [-.28, .24]) box(x, 0, .465, x + .04, .42, .475, { ...pine, c: [.5, .38, .25] }); },
      () => { lathe([[.15, 0], [.2, .5], [.205, .52], [.19, .52], [.185, .5], [.178, .38]], 16, gray, 0, .21); at(0, .21, 0, () => lathe([[.18, .385], [.001, .392]], 14, { l: L.DIRT, c: [.35, .33, .3] })); },
    ];
    BOXDATA.forEach(([k, x, z, dir], id) => { const K = BOXKIND[k], a = dir * Math.PI / 2; at(x, z, a, () => { BODY[k](); block(-K.w / 2, 0, K.w / 2, K.d, K.h > 1 ? 1 : .6); const f = tp(FUSEIN[k]), c = tp([0, 0, K.d / 2]), s = tp([0, 0, K.d + .45]); BOXES.push({ id, k, x, z, a, cx: c[0], cz: c[2], sx: s[0], sz: s[2], f, room: idAt(s[0], s[2]) }); }); });
    // 움직이는 쪽. 경첩이나 닫힌 자리가 원점
    out = part.bx0; box(0, .055, -.012, .468, 1.775, .012, cab); for (let q = 0; q < 5; q++) box(.12, 1.42 + q * .05, .012, .35, 1.44 + q * .05, .016, { c: C.black }); box(.41, .86, .012, .43, 1.0, .035, metal); box(.12, 1.22, .012, .3, 1.29, .015, { l: L.WHITE, c: [.6, .58, .5] });
    out = part.bx1; box(-.245, .05, -.008, .245, .755, .008, oak); box(-.2, .36, .008, -.17, .46, .014, { c: C.black });
    out = part.bx2; box(-.235, .52, .445, .235, .715, .47, gray); box(-.07, .62, .47, .07, .64, .487, metal); box(-.22, .525, .02, .22, .535, .445, gray); for (const x of [-.225, .213]) box(x, .525, .02, x + .012, .64, .445, gray); box(-.22, .525, .02, .22, .64, .032, gray);
    out = part.bx3; box(-.34, 0, -.005, .34, .028, .475, pine); for (const x of [-.24, .2]) box(x, .028, 0, x + .04, .042, .47, { ...pine, c: [.5, .38, .25] });
    out = part.bx4; lathe([[.215, 0], [.215, .03], [.16, .07], [.001, .085]], 16, gray); lathe([[.001, -.001], [.21, 0]], 16, dark); cyl([-.05, .09, 0], [.05, .09, 0], .012, .012, 6, metal);
    // 틈으로 새어 나오는 빛
    const glow = { l: L.WHITE, c: [1, .5, .14], e: 1.1 }; out = part.gap0; box(.236, .07, .43, .242, 1.76, .455, glow); box(-.236, .05, .43, .236, .056, .455, glow);
    out = part.gap1; box(-.012, .06, .36, -.006, .75, .392, glow); box(-.49, .752, .39, 0, .757, .422, glow); out = part.gap2; box(-.235, .507, .47, .235, .515, .488, glow); box(-.235, .717, .47, .235, .722, .488, glow); out = part.gap3; box(-.325, .418, .455, .325, .425, .468, glow); for (const x of [-.334, .33]) box(x, .418, .02, x + .004, .425, .46, glow); out = part.gap4; at(0, .21, 0, () => lathe([[.208, .515], [.212, .526]], 18, glow)); out = solid; }

  // ---- 기믹에 쓰는 것들 ---- 움직임은 gimmick.js에 있음
  { const plain = { l: L.DIRT, c: [1.25, 1.18, 1.08], g: .35 }, figure = (o, p, face) => { for (const x of [-.09, .09]) cyl([x, 0, 0], [x * .9, .85, 0], .055, .085, 8, o); lathe([[.12, .8], [.16, .92], [.135, 1.08], [.18, 1.32], [.15, 1.44], [.05, 1.48], [.05, 1.55]], 12, p); for (const x of [-1, 1]) { cyl([x * .2, 1.4, 0], [x * .25, 1.1, .03], .045, .038, 7, o); cyl([x * .25, 1.1, .03], [x * .24, .8, .12], .038, .03, 7, o); ball(x * .24, .77, .13, .04, o); } };
    out = part.man; figure(plain, plain); out = part.manHead; ball(0, .11, 0, .108, plain, 1.28); lathe([[.045, -.06], [.045, .02]], 8, plain); // 얼굴이 없음
    const s1 = { c: [.62, .5, .42], g: .5 }, s2 = { c: [.45, .13, .1], g: .5 }; out = part.doll; figure(s1, s2); out = part.dollHead; ball(0, .11, 0, .105, s1, 1.25); for (const x of [-.038, .038]) { ball(x, .13, .088, .02, { c: C.white, g: 1 }); ball(x, .13, .105, .009, { c: C.black, g: 1 }); } for (let k = 0; k < 7; k++) box(-.036 + k * .0105, .035, .09, -.028 + k * .0105, .055, .1, { c: [.85, .82, .7] });
    out = part.eye; ball(0, 0, 0, 1, { l: L.WHITE, c: [.95, .92, .84], g: 1, e: .12 }); ball(0, 0, .62, .52, { l: L.DIRT, c: [.004, .004, .004], g: 1 });
    out = part.chairM; chair(); out = part.ball; ball(0, .12, 0, .12, { l: L.DIRT, c: [1.1, .42, .16], g: .3 }); for (const a of [0, Math.PI / 2]) at(0, 0, a, () => lathe([[.1215, .117], [.1215, .123]], 16, { c: C.black }));
    out = part.dark; panel(0, .9, 0, 0, .74, 1.68, [0, 0, .1, .1], { l: L.WHITE, c: [.006, .006, .007] });
    out = part.door; box(0, .06, -.012, .74, 1.74, .012, { l: L.METAL, c: C.mint, g: .4 }); for (let k = 0; k < 4; k++) box(.2, 1.45 + k * .05, .012, .54, 1.47 + k * .05, .016, { c: C.black }); box(.64, .85, .012, .68, 1, .03, metal);
    const cellOf = i => [(i % 2) * .5, Math.floor(i / 2) / 8, (i % 2) * .5 + .5, Math.floor(i / 2) / 8 + .125]; for (let k = 0; k < 2; k++) { out = part['foot' + k]; const q = [k * .125, .75, k * .125 + .125, 1]; flat(0, .013, 0, 0, .19, .38, q, { l: L.NOTE, c: [.012, .016, .018], g: 1, a: .9 }); }
    for (let k = 0; k < 10; k++) { out = part['note' + k]; panel(0, 0, 0, 0, 1.9, .475, cellOf(k), { l: L.NOTE, c: [.05, .06, .1], g: .1, a: .95 }); } out = solid; }

  // 책 읽는 소녀상: 받침은 고정, 몸은 따로 움직임
  const STATUE = { x: 38.2, z: 19.8 };
  at(STATUE.x, STATUE.z, 0, () => { box(-.5, 0, -.5, .5, .25, .5, { l: L.BRICK, c: [.7, .7, .7] }); box(-.38, .25, -.38, .38, .95, .38, { l: L.DIRT, c: [1.1, 1.1, 1.1] }); block(-.5, -.5, .5, .5); });
  out = statue;
  at(0, 0, 0, () => {
    const o = { l: L.DIRT, c: [.95, 1.1, 1.02], g: .25 };
    lathe([[.27, 0], [.25, .25], [.17, .5], [.13, .62], [.15, .8], [.16, .9], [.06, .98], [.05, 1.04]], 14, o);
    for (const x of [-1, 1]) { cyl([x * .16, .9, 0], [x * .2, .66, .1], .045, .04, 7, o); cyl([x * .2, .66, .1], [x * .07, .72, .27], .038, .03, 7, o); }
    at(0, .28, 0, () => { box(-.14, .72, -.02, 0, .74, .16, o); box(0, .72, -.02, .14, .74, .16, o); });
    ball(0, 1.15, .02, .11, o, 1.2); lathe([[.09, .98], [.15, 1.06], [.142, 1.2], [.08, 1.29], [.001, 1.31]], 12, o, 0, -.035);
    for (const x of [-.04, .04]) box(x - .015, 1.155, .118, x + .015, 1.172, .135, { c: [.01, .01, .01] });
  });
  out = solid;

  // ---- 복도 ----
  for (const r of OLD) if (r.kind === 'hall') {
    const horiz = r.x1 - r.x0 > 5, n = horiz ? (r.x1 - r.x0) / 4 : (r.z1 - r.z0) / 4;
    for (let k = 0; k < n; k++) horiz ? tube(r.x0 + 2 + k * 4, r.z0 + 1.5, false, r.name === '남쪽 복도' && k === 11) : tube(r.x0 + 1.5, r.z0 + 2 + k * 4, true, false);
  } else if (!['yard', 'stairs', 'void'].includes(r.kind)) for (let z = r.z0 + 2; z < r.z1; z += 4) for (let x = r.x0 + 2.5; x < r.x1 - 1; x += 3.5) tube(x, z, false, r.kind === 'lobby' ? 3 : false);
  lights.push({ p: [46, 2.8, 28.5], c: [.55, .75, .7], r: 8, b: [38, 27, 54, 30], f: 2 });

  // 소화전과 빨간 표시등
  hydrant(15.5, 11 - T / 2, Math.PI, [0, 8, 30, 11]); hydrant(13 - T / 2, 22, -Math.PI / 2, [10, 11, 13, 30]); hydrant(25 + T / 2, 13, Math.PI / 2, [25, 11, 28, 27]); hydrant(46 - T / 2, 12.6, -Math.PI / 2, [43, 8, 46, 27]); hydrant(15.6, 27 + T / 2, 0, [10, 27, 22, 30]);
  // 게시판과 포스터
  notice(19, 11 - T / 2, Math.PI, 0); notice(23, 11 - T / 2, Math.PI, 2); notice(13 - T / 2, 18.6, -Math.PI / 2, 1); notice(25 + T / 2, 17, Math.PI / 2, 3); notice(22.6, 27 + T / 2, 0, 1); notice(46 - T / 2, 17.4, -Math.PI / 2, 2);
  // 복도 한가운데 놓인 의자, 흩어진 종이, 사물함
  at(34.5, 9.6, -Math.PI / 2 + .12, () => { chair(); block(-.19, -.19, .19, .19, .6); });
  at(26.4, 24.6, .3, () => { chair(); block(-.19, -.19, .19, .19, .6); });
  const halls = OLD.filter(r => r.kind === 'hall');
  for (let k = 0; k < 130; k++) { const r = halls[Math.floor(rnd() * halls.length)]; paper(rr(r.x0 + .4, r.x1 - .4), rr(r.z0 + .3, r.z1 - .3)); }
  at(13.4, 27.35, 0, () => shelf(1.6, 1.8, .4, { l: L.METAL, c: C.mint, g: .4, s: 1.2 })); at(55.6, 9.5, 0, () => shelf(.45, 1.1, 1.4, { l: L.METAL, c: C.mint, g: .4 }));
  // 손자국과 얼룩
  out = clear;
  const hand = (x, y, z, a, k = 0, s = .24) => panel(x, y, z, a, s, s, [.76 + (k % 2) * .12, .52, .87 + (k % 2) * .12, .74], { l: L.DECAL, c: [.03, .025, .02], a: .75 });
  for (let k = 0; k < 7; k++) hand(30.4 + k * .62 + rr(-.1, .1), 1.5 + Math.sin(k) * .3, 11 - .03, Math.PI, k);
  for (let k = 0; k < 5; k++) hand(25 + T / 2 + .012, 1.2 + k * .22, 20 + k * .16, Math.PI / 2, k);
  hand(10 - T / 2 - .06, 1.9, 5.7, -Math.PI / 2, 0); hand(43 - .03, 1.45, 14.6, -Math.PI / 2, 1); hand(43 - .03, 1.5, 14.95, -Math.PI / 2, 0);
  for (let k = 0; k < 52; k++) { const r = OLD[Math.floor(rnd() * OLD.length)]; if (open(r) || r.kind === 'stairs') continue; const q = rr(.8, 2.4); flat(rr(r.x0 + 1, r.x1 - 1), .006 + k * .0002, rr(r.z0 + 1, r.z1 - 1), rr(0, 6), q, q * rr(.6, 1), [.52, .02, .98, .48], { l: L.DECAL, c: [.03, .035, .03], g: 1, a: .8 }); }
  out = solid;
  // 바깥의 나무와 담
  for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283, x = 28 + Math.cos(a) * 42 + rr(-3, 3), z = 19 + Math.sin(a) * 32 + rr(-2, 2); branch([x, -.1, z], [0, 1, 0], rr(1.6, 2.6), .2, 3); }

  // ---- 충돌 ----
  const HASH = 2, hash = new Map();
  colliders.forEach((b, i) => { for (let x = Math.floor((b[0] - .5) / HASH); x <= Math.floor((b[2] + .5) / HASH); x++) for (let z = Math.floor((b[1] - .5) / HASH); z <= Math.floor((b[3] + .5) / HASH); z++) { const k = x * 1000 + z; hash.has(k) ? hash.get(k).push(i) : hash.set(k, [i]); } });
  function collide(x, z, r, gate = api.gateOpen) { // 원을 사각형 밖으로 밀어내기
    for (let it = 0; it < 3; it++) {
      const list = hash.get(Math.floor(x / HASH) * 1000 + Math.floor(z / HASH)); if (!list) break;
      let hit = false;
      for (const i of list) {
        if (i === gateIndex && gate) continue;
        const b = colliders[i], cx = Math.max(b[0], Math.min(x, b[2])), cz = Math.max(b[1], Math.min(z, b[3])), dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue; hit = true;
        if (d2 > 1e-9) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; }
        else { const o = [x - b[0], b[2] - x, z - b[1], b[3] - z], m = Math.min(...o); if (m === o[0]) x = b[0] - r; else if (m === o[1]) x = b[2] + r; else if (m === o[2]) z = b[1] - r; else z = b[3] + r; }
      }
      if (!hit) break;
    }
    return [x, z];
  }
  // 계단참 가운데를 넘으면 다른 층으로 넘어감
  const cross = (px, x, z) => { const s = stairAt(x, z); if (!s || s.w < 6 || Math.abs(x - px) > 2) return x; const was = rx(px) - s.st.x > 2, is = s.u > 2; if (was === is) return x; const f = fl(x); return f === 0 ? x + (is ? 1 : 2) * OFF : x - f * OFF; };
  function move(x, z, dx, dz, r, gate) { const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (r * .5))); for (let k = 0; k < n; k++) { const px = x; [x, z] = collide(x + dx / n, z + dz / n, r, gate); x = cross(px, x, z); } return [x, z]; }
  // 층이 다르면 계단까지 돌아가는 만큼 멀다고 봄
  const dist = (x0, z0, x1, z1) => { const a = fl(x0), b = fl(x1); return Math.hypot(rx(x0) - rx(x1), z0 - z1) + (a === b ? 0 : a === 3 || b === 3 ? (a === 2 || b === 2 ? 22 : a && b ? 52 : 37) : a && b ? 30 : 15); };

  // 두 지점 사이에 벽이 몇 개 있는지: solid는 안 보이는 벽, win은 창문
  const CODE = { solid: 1, win: 2, door: 3, gate: 4 }, VE = [0, 1, 2, 3].map(() => new Uint8Array((W + 1) * H)), HE = [0, 1, 2, 3].map(() => new Uint8Array((H + 1) * W));
  for (const [k, t] of edges) { const [l, c] = k.slice(1).split(':').map(Number); if (k[0] === 'v') VE[fl(l)][rx(l) * H + c] = CODE[t]; else HE[fl(c)][l * W + rx(c)] = CODE[t]; }
  function sight(x0, z0, x1, z1) {
    const r = { solid: 0, win: 0 }, f = fl(x0); if (f !== fl(x1)) { r.solid = 2; return r; } x0 = rx(x0); x1 = rx(x1); const dx = x1 - x0, dz = z1 - z0, V = VE[f], Q = HE[f];
    if (dx) for (let x = Math.max(0, Math.ceil(Math.min(x0, x1))), e = Math.min(W, Math.max(x0, x1)); x <= e; x++) { const k = Math.floor(z0 + (x - x0) / dx * dz); if (k < 0 || k >= H) continue; const c = V[x * H + k]; if (c === 1 || c === 4) r.solid++; else if (c === 2) r.win++; }
    if (dz) for (let z = Math.max(0, Math.ceil(Math.min(z0, z1))), e = Math.min(H, Math.max(z0, z1)); z <= e; z++) { const k = Math.floor(x0 + (z - z0) / dz * dx); if (k < 0 || k >= W) continue; const c = Q[z * W + k]; if (c === 1 || c === 4) r.solid++; else if (c === 2) r.win++; }
    return r;
  }
  const edge = (a, line, k) => edges.get(a + line + ':' + k), tallAt = new Map(); for (const b of tall) for (let x = Math.floor(b[0]); x <= Math.floor(b[2]); x++) for (let z = Math.floor(b[1]); z <= Math.floor(b[3]); z++) { const k = x * 1000 + z; tallAt.has(k) ? tallAt.get(k).push(b) : tallAt.set(k, [b]); }
  const hidden = (x0, z0, x1, z1) => { if (sight(x0, z0, x1, z1).solid) return true; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .3); for (let k = 1; k < n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n, l = tallAt.get(Math.floor(x) * 1000 + Math.floor(z)); if (l) for (const b of l) if (x > b[0] && x < b[2] && z > b[1] && z < b[3]) return true; } return false; };
  const surface = (x, z) => { const r = roomAt(x, z), k = r ? r.kind : 'yard'; return k === 'yard' ? 'dirt' : WOODEN.includes(k) ? 'wood' : k === 'toilet' || k === 'cafe' ? 'tile' : 'stone'; };
  // 퓨즈가 놓일 수 있는 자리 [x, 높이, z]
  const SPOTS = [[8.82, 1.04, 4], [11.18, 1.04, 4], [5, 1.04, 17.82], [5, 1.04, 20.18], [28.95, .87, 2.55], [32.15, .87, 5.75], [41, .9, .4], [47.6, 1.2, 2.6], [23.2, 1.05, 25.8], [16, .75, 23], [21, .75, 23], [48.5, .74, 18.2], [54.4, .62, 17.6], [49.65, .74, 21.1], [52.75, .74, 23.1], [4.2, .78, 36.9], [8.7, .42, 35.4], [16.52, .74, 33.15], [16, .82, 37.55], [34.4, .85, 33.3], [48.4, .74, 34.6], [52.3, .95, 37.1], [30, .45, 25.4], [40.6, .45, 12.3], [21.4, .01, 6.7],
    ...[[8.82, 1.04, 4], [11.18, 1.04, 4], [5, 1.04, 17.82], [5, 1.04, 20.18], [28.95, .87, 2.55], [32.15, .87, 5.75], [44.9, .8, 1.2], [52.2, .4, 3.2], [48, .76, 6.6], [19, .95, 12.2], [51.6, .8, 16.4], [54.8, .9, 23], [48.2, .8, 21.6], [5, .74, 34], [1.1, .8, 37.3], [17.9, .75, 34.6], [20.6, .9, 37.4], [28, .42, 34.4], [32.8, .9, 37.2], [34.4, .85, 33.3], [53.9, .5, 34], [47.4, .75, 37.2]].map(([x, y, z]) => [x + OFF, y, z]),
    ...[[10.5, .9, 5.5], [15, .01, 5.6], [27, .74, 4.6], [31.5, .01, 5.5], [40.6, .01, 4], [36, 1.09, 1.6], [16.4, .85, 18.5], [22.6, .01, 17.4], [17.6, .01, 23], [24, .01, 23.4], [38.4, .74, 16.2], [45.5, 1.05, 16.6], [44.4, .76, 25.8], [32.4, .01, 25], [14.6, .01, 33], [19.5, .45, 34.4], [28.82, 1.04, 34], [22.4, .01, 36], [41.4, .9, 32], [35.6, .01, 32]].map(([x, y, z]) => [x + 2 * OFF, y, z])];
  // 빈 책상, 탁자, 선반의 윗면에서 퓨즈를 올려 둘 수 있는 자리를 모두 찾음
  const near = new Map(); for (const t of things) for (let x = Math.floor(t.b[0]); x <= Math.floor(t.b[3]); x++) for (let z = Math.floor(t.b[2]); z <= Math.floor(t.b[5]); z++) { const k = x * 1000 + z; near.has(k) ? near.get(k).push(t) : near.set(k, [t]); }
  const clearAt = (x, y, z, r = .13) => { for (const X of [Math.floor(x - r), Math.floor(x + r)]) for (const Z of [Math.floor(z - r), Math.floor(z + r)]) for (const { b } of near.get(X * 1000 + Z) || []) if (b[4] > y + .012 && b[1] < y + .3 && b[0] < x + r && b[3] > x - r && b[2] < z + r && b[5] > z - r) return false; return true; };
  const tops = SPOTS.map(p => [...p]); for (const t of things) { const r = t.r, y = t.b[4]; if (!r || y < .38 || y > 1.12) continue; const w = r[2] - r[0], d = r[3] - r[1]; if (w < .4 || d < .4) continue; const nx = Math.min(6, Math.ceil(w / .5)), nz = Math.min(6, Math.ceil(d / .5)); M = t.M; for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) { const p = tp([r[0] + w * (a + .5) / nx, 0, r[1] + d * (c + .5) / nz]), q = roomAt(p[0], p[2]); if (q && !['hall', 'void', 'stairs'].includes(q.kind) && clearAt(p[0], y, p[2])) tops.push([p[0], y, p[2]]); } } M = { x: 0, y: 0, z: 0, c: 1, s: 0 };

  function pack(buf) {
    const cs = [...buf.chunks.values()]; let nv = 0, ni = 0; for (const c of cs) { nv += c.n; ni += c.i.length; }
    const v = new Float32Array(nv * FL), idx = new Uint32Array(ni), parts = []; let a = 0, b = 0;
    for (const c of cs) {
      v.set(c.v, a * FL); for (let k = 0; k < c.i.length; k++) idx[b + k] = c.i[k] + a;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < c.v.length; k += FL) for (let q = 0; q < 3; q++) { lo[q] = Math.min(lo[q], c.v[k + q]); hi[q] = Math.max(hi[q], c.v[k + q]); }
      parts.push({ start: b, count: c.i.length, lo, hi }); a += c.n; b += c.i.length;
    }
    return { v, idx, parts };
  }
  // 뚜껑문이 놓일 수 있는 구석. tests/place.cjs로 찾아서 적어 둔 것 [x, z, 경첩 쪽 방향]
  // 발전기가 놓일 수 있는 구석 [x, z, 등진 벽 쪽 방향, 서서 돌리는 자리 x, z]
  const GENS = [[0.6,10.58,2,0.6,9.58],[55.4,10.58,2,54.3,10.58],[10.75,11.42,0,10.75,12.42],[12.4,11.42,0,11.3,11.42],[10.75,26.58,2,10.75,25.58],[12.4,26.58,2,12.4,25.58],[25.6,11.42,0,25.6,12.42],[27.4,11.42,0,27.4,12.42],[25.6,26.58,2,26.7,26.58],[27.4,26.58,2,27.4,25.58],[43.6,11.42,0,43.6,12.42],[45.25,26.58,2,45.25,25.58],[0.6,27.42,0,0.6,28.42],[0.6,29.58,2,0.6,28.58],[24.6,0.42,0,24.6,1.42],[36.6,0.42,0,36.6,1.42],[45.4,0.42,0,44.3,0.42],[46.6,0.42,0,46.6,1.42],[9.25,11.42,0,9.25,12.42],[0.6,18.58,2,0.6,17.58],[9.25,18.58,2,9.25,17.58],[0.6,19.42,0,0.6,20.42],[9.25,19.42,0,9.25,20.42],[13.6,11.42,0,13.6,12.42],[24.4,11.42,0,24.4,12.42],[13.6,26.58,2,14.7,26.58],[24.4,26.58,2,23.3,26.58],[46.6,11.42,0,46.6,12.42],[46.6,18.58,2,46.6,17.58],[55.4,18.58,2,54.3,18.58],[46.75,19.42,0,46.75,20.42],[55.4,19.42,0,55.4,20.42],[55.4,26.58,2,55.4,25.58],[0.6,30.42,0,1.7,30.42],[0.6,37.58,2,0.6,36.58],[9.4,37.58,2,9.4,36.58],[10.6,30.42,0,10.6,31.42],[41.4,30.42,0,40.3,30.42],[34.6,37.58,2,35.7,37.58],[41.4,37.58,2,40.3,37.58],[46.6,37.58,2,46.6,36.58],[100.6,10.58,2,100.6,9.58],[110.75,11.42,0,110.75,12.42],[112.4,11.42,0,112.4,12.42],[110.75,26.58,2,110.75,25.58],[112.4,26.58,2,112.4,25.58],[127.4,11.42,0,127.4,12.42],[125.6,26.58,2,125.6,25.58],[127.4,26.58,2,127.4,25.58],[143.6,11.42,0,143.6,12.42],[143.6,26.58,2,143.6,25.58],[145.25,26.58,2,145.25,25.58],[100.6,27.42,0,100.6,28.42],[155.4,27.42,0,155.4,28.42],[100.6,29.58,2,100.6,28.58],[109.4,0.42,0,108.3,0.42],[124.6,0.42,0,124.6,1.42],[135.4,0.42,0,135.4,1.42],[136.6,0.42,0,136.6,1.42],[145.4,0.42,0,144.3,0.42],[146.6,0.42,0,146.6,1.42],[109.25,11.42,0,109.25,12.42],[100.6,18.58,2,100.6,17.58],[109.25,18.58,2,109.25,17.58],[100.6,19.42,0,100.6,20.42],[109.25,19.42,0,109.25,20.42],[100.6,26.58,2,100.6,25.58],[113.6,11.42,0,113.6,12.42],[124.4,11.42,0,124.4,12.42],[113.6,26.58,2,113.6,25.58],[124.4,26.58,2,123.3,26.58],[146.6,11.42,0,146.6,12.42],[155.4,11.42,0,154.3,11.42],[146.6,18.58,2,147.7,18.58],[155.4,18.58,2,154.3,18.58],[146.75,19.42,0,146.75,20.42],[100.6,30.42,0,100.6,31.42],[109.4,37.58,2,108.3,37.58],[110.6,30.42,0,110.6,31.42],[110.6,37.58,2,111.7,37.58],[122.6,30.42,0,123.7,30.42],[133.4,30.42,0,133.4,31.42],[134.6,37.58,2,135.7,37.58],[141.4,37.58,2,140.3,37.58],[155.4,37.58,2,154.3,37.58],[245.4,8.42,0,245.4,9.42],[210.6,10.58,2,210.6,9.58],[230.4,11.42,0,230.4,12.42],[228.6,26.58,2,228.6,25.58],[230.4,26.58,2,230.4,25.58],[210.6,27.42,0,211.7,27.42],[245.4,27.42,0,245.4,28.42],[210.6,29.58,2,211.7,29.58],[210.6,0.42,0,211.7,0.42],[219.4,0.42,0,219.4,1.42],[210.6,7.58,2,211.7,7.58],[219.4,7.58,2,218.3,7.58],[233.4,0.42,0,233.4,1.42],[224.6,7.58,2,224.6,6.58],[233.4,7.58,2,233.4,6.58],[234.6,0.42,0,234.6,1.42],[245.4,0.42,0,244.3,0.42],[245.4,7.58,2,244.3,7.58],[210.6,11.42,0,210.6,12.42],[227.4,18.58,2,227.4,17.58],[210.6,19.42,0,210.6,20.42],[210.6,26.58,2,210.6,25.58],[227.4,26.58,2,227.4,25.58],[245.4,11.42,0,245.4,12.42],[245.4,18.58,2,244.3,18.58],[231.6,19.42,0,231.6,20.42],[245.4,19.42,0,244.65,20.17],[231.6,26.58,2,231.6,25.58],[245.4,26.58,2,245.4,25.58],[210.6,30.42,0,211.7,30.42],[210.6,37.58,2,211.7,37.58],[219.4,37.58,2,219.4,36.58],[229.4,37.58,2,229.4,36.58],[230.6,30.42,0,230.6,31.42],[241.4,30.42,0,240.3,30.42],[241.4,37.58,2,240.3,37.58],[310.6,8.42,0,310.6,9.42],[310.6,10.58,2,310.6,9.58],[345.4,10.58,2,345.4,9.58],[325.6,11.42,0,325.6,12.42],[325.6,26.58,2,325.6,25.58],[310.6,27.42,0,310.6,28.42],[345.4,27.42,0,344.3,27.42],[345.4,29.58,2,344.3,29.58],[310.6,0.42,0,310.6,1.42],[321.4,0.42,0,321.4,1.42],[310.6,7.58,2,310.6,6.58],[321.4,7.58,2,321.4,6.58],[326.6,0.42,0,327.35,1.17],[335.4,0.42,0,334.65,1.17],[326.6,7.58,2,326.6,6.58],[336.6,0.42,0,336.6,1.42],[345.4,0.42,0,345.4,1.42],[336.6,7.58,2,336.6,6.58],[345.4,7.58,2,345.4,6.58],[310.6,11.42,0,311.7,11.42],[324.4,11.42,0,324.4,12.42],[310.6,18.58,2,310.6,17.58],[324.4,18.58,2,324.4,17.58],[310.6,19.42,0,310.6,20.42],[324.4,19.42,0,324.4,20.42],[310.6,26.58,2,310.6,25.58],[324.4,26.58,2,324.4,25.58],[345.4,11.42,0,345.4,12.42],[328.6,18.58,2,328.6,17.58],[345.4,18.58,2,345.4,17.58],[328.6,19.42,0,328.6,20.42],[328.6,26.58,2,328.6,25.58],[345.4,26.58,2,345.4,25.58],[310.6,30.42,0,311.7,30.42],[319.4,30.42,0,319.4,31.42],[310.6,37.58,2,310.6,36.58],[319.4,37.58,2,319.4,36.58],[333.4,30.42,0,333.4,31.42],[320.6,37.58,2,320.6,36.58],[333.4,37.58,2,333.4,36.58],[334.6,30.42,0,334.6,31.42],[345.4,30.42,0,345.4,31.42],[334.6,37.58,2,334.6,36.58]];
  const HATCH = [[245.38,9,0],[210.62,10.38,2],[229.25,12.25,0],[230.38,12,0],[228.62,26.38,2],[230.38,26.38,2],[245.38,27.62,0],[211.25,29.38,2],[245.38,29.38,2],[211.25,0.62,0],[219.38,0.62,0],[210.62,7.38,2],[219.38,7.38,2],[233.38,1.25,0],[224.62,7.38,2],[233.38,7.38,2],[234.62,1.25,0],[245.38,7.38,2],[210.62,11.62,0],[227.38,18.38,2],[210.62,19.62,0],[227.2,25.75,2],[245.38,11.62,0],[245.38,18.38,2],[231.62,19.62,0],[245,19.62,0],[231.62,26.38,2],[210.62,30.62,0],[210.62,37.38,2],[219.38,37.38,2],[221,31.25,0],[229.38,30.62,0],[229.38,37.38,2],[230.62,30.62,0],[241.38,30.62,0],[240.75,37.38,2]];
  const api = { gateOpen: false, edge, OFF, H2, BY, fl, rx, dist, height, stairAt, STAIRS, PANEL, SPOTS, tops, clearAt, sight, hidden, surface, W, H, CEIL, ROOMS, DOORS, L, signNames, lights, footprints, colliders, STATUE, CHAIRS, DEEP, HATCH, GENS, BOXES, BOXKIND, things, idAt, roomAt, move, collide, mesh: () => ({ solid: pack(solid), clear: pack(clear), statue: pack(statue), fuse: pack(fuse), fuseLie: pack(fuseLie), leaf: pack(leaf), chain: pack(chain), ...Object.fromEntries(Object.entries(part).map(([k, v]) => [k, pack(v)])) }), spawn: { x: 28, z: 35.2, yaw: 0 }, FL };
  return api;
})();
if (typeof module !== 'undefined') module.exports = World;
