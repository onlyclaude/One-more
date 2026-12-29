// 여닫는 것들을 놓을 자리 찾기. 벽에 붙고, 문과 물건을 피하고, 길을 막지 않는 자리만 고른다
// node tests/place.cjs > 결과를 world.js의 BOXDATA에 적어 둠
const fs = require('node:fs'), path = require('node:path'), src = fs.readFileSync(path.join(__dirname, '../public/world.js'), 'utf8').replace(/const BOXDATA = \[[^;]*\];/, 'const BOXDATA = [];');
const load = data => { const m = { exports: {} }; new Function('module', src.replace('const BOXDATA = [];', `const BOXDATA = ${JSON.stringify(data)};`))(m); return m.exports; };
const W = load([]), K = W.BOXKIND, T = .08; let sd = 11; const R = () => { sd = (sd * 48271) % 2147483647; return sd / 2147483647; };
// 방 종류마다 어울리는 것
const LIKE = { class: [0, 1, 4, 0], lab: [1, 2, 4], art: [1, 2, 3], music: [1, 0, 2], library: [1, 2, 4], health: [2, 1, 4], computer: [2, 1, 4], radio: [0, 3, 2], staff: [2, 0, 1], toilet: [0, 4, 0], cafe: [1, 4, 3], yard: [3, 4], hall: [0, 0, 4, 2], lobby: [4, 3], dance: [0, 0, 3], counsel: [2, 1], av: [1, 3], principal: [2, 1], store: [3, 0, 3, 2], club: [0, 3], council: [2, 1], rest: [1, 4], stage: [3, 0, 3], base: [0, 3, 2, 0, 3] };
const near = (x0, z0, x1, z1, y1) => W.things.some(({ b }) => b[0] < x1 && b[3] > x0 && b[2] < z1 && b[5] > z0 && b[1] < y1 && b[4] > .03), hit = (x0, z0, x1, z1) => W.colliders.some(b => b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0);
const out = [], used = []; const wallAt = (dir, x, z, w) => { const l = []; for (let q = -w / 2 + .02; q <= w / 2 - .02 + 1e-9; q += (w - .04) / 4) { const e = dir % 2 ? W.edge('v', Math.round(x + (dir === 1 ? -T : T)), Math.floor(z + q)) : W.edge('h', Math.round(z + (dir === 0 ? -T : T)), Math.floor(x + q)); l.push(e); } return l; };
for (const r of W.ROOMS) {
  if (r.kind === 'stairs' || r.kind === 'void') continue; const like = LIKE[r.kind] || [0, 3], area = (r.x1 - r.x0) * (r.z1 - r.z0), want = r.kind === 'hall' ? (area > 100 ? 4 : 2) : r.kind === 'lobby' ? 1 : Math.max(2, Math.min(4, Math.round(area / 34))), cand = [];
  like.forEach((k, n) => { const q = K[k]; for (const dir of [0, 1, 2, 3]) { const horiz = dir % 2 === 0, a0 = horiz ? r.x0 : r.z0, a1 = horiz ? r.x1 : r.z1; for (let u = a0 + q.w / 2 + .12; u < a1 - q.w / 2 - .12; u += .23) {
    const x = horiz ? u : dir === 1 ? r.x0 + T : r.x1 - T, z = horiz ? (dir === 0 ? r.z0 + T : r.z1 - T) : u, s = dir === 0 || dir === 1 ? 1 : -1, wall = wallAt(dir, x, z, q.w); if (wall.some(e => !e || e === 'door' || e === 'gate')) continue; if (q.h > .8 && wall.some(e => e !== 'solid')) continue;
    // 문 옆은 비워 둠
    const side = wallAt(dir, horiz ? x : x, horiz ? z : z, q.w + 1.3); if (side.some(e => e === 'door' || e === 'gate')) continue;
    const box = (d0, d1, e) => horiz ? [x - q.w / 2 - e, Math.min(z + s * d0, z + s * d1), x + q.w / 2 + e, Math.max(z + s * d0, z + s * d1)] : [Math.min(x + s * d0, x + s * d1), z - q.w / 2 - e, Math.max(x + s * d0, x + s * d1), z + q.w / 2 + e];
    const body = box(.012, q.d, .02), front = box(q.d, q.d + .95, -.02); if (near(...body, q.h + .04) || hit(...front) || W.idAt((front[0] + front[2]) / 2, (front[1] + front[3]) / 2) !== r.id) continue; if (used.some(b => b[0] < body[2] && b[2] > body[0] && b[1] < body[3] && b[3] > body[1]) || used.some(b => b[0] < front[2] && b[2] > front[0] && b[1] < front[3] && b[3] > front[1])) continue;
    if (Math.hypot(W.rx(x) - W.PANEL.x, z - W.PANEL.z) < 2.2 && W.fl(x) === 0) continue; cand.push({ k, n, x, z, dir, body, front }); } } });
  const got = []; for (let t = 0; t < 400 && got.length < want && cand.length; t++) { const k = like[got.length % like.length], l = cand.filter(c => c.k === k), c = (l.length ? l : cand)[Math.floor(R() * (l.length || cand.length))]; const far = got.length ? Math.min(...got.map(g => Math.hypot(g.x - c.x, g.z - c.z))) : 9; if (far < (t < 200 ? 2.4 : 1.1)) continue; const clash = got.some(g => g.body[0] < c.front[2] && g.body[2] > c.front[0] && g.body[1] < c.front[3] && g.body[3] > c.front[1]); if (clash) continue; got.push(c); used.push(c.body); }
  if (got.length < want) console.error(r.name, got.length, '/', want, 'cand', cand.length); for (const c of got) out.push([c.k, +c.x.toFixed(2), +c.z.toFixed(2), c.dir]);
}
if (process.argv[2] === 'write') { const f = path.join(__dirname, '../public/world.js'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/const BOXDATA = \[[^;]*\];/, () => `const BOXDATA = ${JSON.stringify(out)};`)); }
console.log(out.length, '개', K.map((q, i) => q.name + ' ' + out.filter(o => o[0] === i).length).join(', '));
