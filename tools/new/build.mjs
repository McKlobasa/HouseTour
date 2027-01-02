// npm run new: rebuilds everything the "New state" tab shows. Add --draft for a quick, grainier light.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import sharp from 'sharp';
import { buildGeometry } from './geometry.mjs'; import { materials } from '../../data/new/materials.js'; import { lights, lampPower, lampColor } from '../../data/new/lights.js';
const draft = process.argv.includes('--draft'), tmp = path.join(os.tmpdir(), 'house-tour-light'); fs.mkdirSync(tmp, { recursive: true });
const G = buildGeometry({ density: draft ? 22 : 38 }), lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const tick = process.argv.includes('--time') ? (m) => console.log('  ', performance.now() / 1000 | 0, 's', m) : () => {};
console.log('geometry ready'); tick('geometry ready');
// average colour of every finish, which is what the light picks up when it bounces
const avg = {};
for (const [k, m] of Object.entries(materials)) {
  const c = m.color ? [1, 3, 5].map((i) => lin(parseInt(m.color.slice(i, i + 2), 16) / 255)) : [1, 1, 1];
  if (m.map) { const { data } = await sharp(`data/new/textures/${m.map}.webp`).resize(64, 64, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); for (const j of [0, 1, 2]) { let s = 0; for (let i = j; i < data.length; i += 3) s += lin(data[i] / 255); c[j] *= s / (data.length / 3); } }
  avg[k] = c;
}
// place all charts on one sheet
const W = draft ? 1536 : 2048, order = G.charts.map((_, i) => i).sort((a, b) => G.charts[b].h - G.charts[a].h || G.charts[b].w - G.charts[a].w); let x = 0, y = 0, row = 0;
for (const i of order) { const c = G.charts[i]; if (c.w > W - 2) c.w = W - 2; if (x + c.w + 2 > W) { x = 0; y += row; row = 0; } c.x = x + 1; c.y = y + 1; x += c.w + 2; row = Math.max(row, c.h + 2); }
const Hh = Math.ceil((y + row) / 4) * 4; console.log('light sheet', W, 'x', Hh);
const inside = (p, X, Y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > Y !== p[j][1] > Y && X < ((p[j][0] - p[i][0]) * (Y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// corners: join equal ones
for (const c of G.chunks) {
  const n = c.item.length, map = new Map(), idx = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { const k = [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]].map((v) => Math.round(v * 4000)).join() + '|' + [c.nrm[i * 3], c.nrm[i * 3 + 1], c.nrm[i * 3 + 2]].map((v) => Math.round(v * 60)).join() + '|' + Math.round(c.uv[i * 2] * 2000) + ',' + Math.round(c.uv[i * 2 + 1] * 2000) + '|' + (c.lm[i * 3] >= 0 ? c.lm.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 4000)).join() : '') + c.item[i]; let j = map.get(k); if (j === undefined) { map.set(k, (j = keep.length)); keep.push(i); } idx[i] = j; }
  c.idx = idx; c.keep = keep;
}
let nV = 0; for (const c of G.chunks) if (c.mode === 'corner') { c.first = nV; nV += c.keep.length; }
const place = (c, i) => { // light-map position of a corner, in pixels
  const h = G.charts[c.lm[i * 3]]; return [h.x + 0.5 + c.lm[i * 3 + 1] * (h.w - 1), h.y + 0.5 + c.lm[i * 3 + 2] * (h.h - 1)];
};
const turn = (d, n) => { const a = G.doors[d].angle; return [n[0] * Math.cos(a) - n[1] * Math.sin(a), n[0] * Math.sin(a) + n[1] * Math.cos(a), n[2]]; };
const doorAt = (c, p) => { if (c.door < 0) return p; const d = G.doors[c.door], a = d.angle; return [d.hinge[0] + p[0] * Math.cos(a) - p[1] * Math.sin(a), d.hinge[1] + p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2] + d.z]; };
// the narrow edges of a door are hidden in its frame while it is shut and would stay black: they take the light in front of the door, on the side it opens to
const doorSpot = (c, p, n) => { if (c.door < 0) return [p, n]; const d = G.doors[c.door], s = Math.sign(d.swing); if (Math.abs(n[1]) < 0.5 && (p[0] < 0.02 || p[0] > d.L - 0.02 || p[2] > d.h - 0.02 || p[2] < 0.02)) { p = [Math.min(d.L - 0.08, Math.max(0.08, p[0])), s * 0.04, Math.min(d.h - 0.08, Math.max(0.08, p[2]))]; n = [0, s, 0]; }
  if (d.litOpen && n[1] * s < -0.3) { const a = (d.swing * Math.PI) / 180, r = ([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]; p = r(p); n = r(n); } // the back of this door is mostly seen while it stands open
  return [doorAt(c, p), turn(c.door, n)]; };
// ---- input for the light calculation
const P = [], UV = [], VI = [], MD = [], AL = [], FL = [], tri = (p, uv, vi, md, al, fl) => { P.push(...p); UV.push(...uv); VI.push(...vi); MD.push(md); AL.push(...al); FL.push(fl); };
const lampLike = new Set(['globe', 'bulb', 'strip']);
for (const c of G.chunks) {
  if (c.door >= 0 && !G.doors[c.door].outside) continue; // inner doors stand open for the light, the front door is shut
  const md = { map: 0, corner: 1, flat: 2 }[c.mode], fl = (lampLike.has(c.mat) ? 1 : 0) | (c.opt << 8) | (c.not << 15);
  for (let i = 0; i < c.item.length; i += 3) tri(c.door < 0 ? c.pos.slice(i * 3, i * 3 + 9) : [0, 1, 2].flatMap((k) => doorAt(c, c.pos.slice((i + k) * 3, (i + k) * 3 + 3))), md === 0 ? [0, 1, 2].flatMap((k) => place(c, i + k)) : [0, 0, 0, 0, 0, 0], md === 1 ? [0, 1, 2].map((k) => c.first + c.idx[i + k]) : [0, 0, 0], md, avg[c.mat], fl);
}
const gr = [0.12, 0.14, 0.085]; for (const [a, b, c2, d] of [[-60, -60, 70, -0.33], [-60, 13.1, 70, 70], [-60, -0.33, -0.36, 13.1], [7.8, -0.33, 70, 13.1]]) { const z = JSON.parse(fs.readFileSync('data/new/outside.json')).ground, q = [[a, b, z], [c2, b, z], [c2, d, z], [a, d, z]]; for (const t of [[0, 1, 2], [0, 2, 3]]) tri(t.flatMap((k) => q[k]), [0, 0, 0, 0, 0, 0], [0, 0, 0], 2, gr, 4); }
const smp = []; // position, normal, slot, chart, x, y, option, 1: a spot in between, filled in from its neighbours (narrow pieces have none)
G.charts.forEach((h, i) => { let lo; if (h.poly) { const xs = h.poly.map((q) => q[0]), ys = h.poly.map((q) => q[1]); lo = [Math.min(...xs), Math.min(...ys)]; }
  for (let b = 0; b < h.h; b++) for (let a = 0; a < h.w; a++) { const [p, n] = h.place(Math.min(0.998, Math.max(0.002, a / (h.w - 1))), Math.min(0.998, Math.max(0.002, b / (h.h - 1)))); if (h.poly && !inside(h.poly, p[0], p[1])) continue; smp.push([...doorSpot(h, p, n), (h.y + b) * W + h.x + a, i, a, b, h.opt, (h.w > 9 && a % 2 === 0) || (h.h > 9 && b % 2 === 0) ? 1 : 0]); } });
for (const c of G.chunks) if (c.mode === 'corner') c.keep.forEach((i, j) => { smp.push([...doorSpot(c, c.pos.slice(i * 3, i * 3 + 3), c.nrm.slice(i * 3, i * 3 + 3)), W * Hh + c.first + j, -1, 0, 0, c.opt, 0]); });
const nT = MD.length, nS = smp.length, L = G.lights, sets = ['day', 'evening'];
const count = { pendant: 0, spot: 0 }; const head = Int32Array.from([nT, W, Hh, nV, nS, G.portals.length, L.length, sets.length]);
const S = Buffer.alloc(nS * 44); smp.forEach(([p, n, slot, chart, x, y, g, part], i) => { const r = [slot, chart, x, y, g | (part << 16)]; [...p, ...n].forEach((v, k) => S.writeFloatLE(v, i * 44 + k * 4)); r.forEach((v, k) => S.writeInt32LE(v, i * 44 + 24 + k * 4)); });
const LB = Buffer.alloc(L.length * 36); L.forEach((l, i) => { LB.writeInt32LE(l.type === 'spot' || l.type === 'pendant' ? 1 : l.type === 'strip' ? 2 : l.type === 'wallstrip' ? 3 : 0, i * 36); [...(l.at ?? l.a), ...(l.b ?? [0, 0, 0]), l.r ?? 0, l.power ?? lampPower[l.type] * (l.m ?? 1)].forEach((v, k) => LB.writeFloatLE(v, i * 36 + 4 + k * 4)); });
// options and the pieces they hide, by name: their numbers move when the list changes
const sign = (t) => createHash('md5').update(t).digest().readInt32LE(0) | 1, optSig = [0, ...G.options.map((o) => sign(o.id))], TS = [], TN = [];
for (const c of G.chunks) if (c.door < 0 || G.doors[c.door].outside) { const a = optSig[c.opt], b = c.not ? sign(G.options.filter((_, i) => (c.not >> (i + 1)) & 1).map((o) => o.id).join()) : 0; for (let i = 0; i < c.item.length; i += 3) { TS.push(a); TN.push(b); } } while (TS.length < nT) { TS.push(0); TN.push(0); }
const f32 = (a) => Buffer.from(Float32Array.from(a).buffer), i32 = (a) => Buffer.from(Int32Array.from(a).buffer);
const sb = sets.map((s) => { const d = lights[s], q = d.sky.power; return Buffer.concat([i32([d.sun ? 1 : 0]), f32([...(d.sun?.from ?? [0, 0, 1]), ...(d.sun ? d.sun.color.map((v) => v * d.sun.power) : [0, 0, 0]), ...d.sky.top.map((v) => v * q), ...d.sky.horizon.map((v) => v * q), d.lamps, ...lampColor])]); });
fs.writeFileSync(`${tmp}/in.bin`, Buffer.concat([i32(head), f32(P), f32(UV), i32(VI), i32(MD), f32(AL), i32(FL), S, f32(G.portals.flatMap((p) => [...p.p, ...p.u, ...p.v, ...p.n])), LB, ...sb, i32(TS), i32(TN), i32(smp.map((s) => optSig[s[6]]))]));
console.log(`${nT} triangles, ${nS} light spots, ${L.length} lamps`);
tick('input written');
// the calculation takes minutes, so it is skipped when nothing that matters for the light has changed
const code = Buffer.concat(['bake.cpp', 'bvh.h'].map((f) => fs.readFileSync(`tools/new/${f}`))), codeStamp = createHash('sha256').update(code).digest('hex').slice(0, 12), rays = draft ? '128' : '320', memory = `${tmp}/memory-${draft ? 'draft' : 'full'}-${codeStamp}.bin`, stamp = createHash('sha256').update(fs.readFileSync(`${tmp}/in.bin`)).update(code).update(rays).digest('hex');
if (!fs.existsSync(`${tmp}/out.bin`) || !fs.existsSync(`${tmp}/stamp`) || fs.readFileSync(`${tmp}/stamp`, 'utf8') !== stamp) {
  fs.rmSync(`${tmp}/stamp`, { force: true });
  const bake = `${tmp}/bake-${codeStamp}`;
  for (const f of fs.readdirSync(tmp)) if (/^(bake|memory)/.test(f) && !f.includes(codeStamp)) fs.rmSync(`${tmp}/${f}`); // made by an older version of the calculation
  if (process.argv.includes('--all')) fs.rmSync(memory, { force: true });
  if (!fs.existsSync(bake)) execFileSync('clang++', ['-O3', '-march=native', '-ffast-math', '-fno-finite-math-only', '-std=c++17', 'tools/new/bake.cpp', '-o', bake]);
  execFileSync(bake, [`${tmp}/in.bin`, `${tmp}/out.bin`, rays, memory], { stdio: 'inherit' }); fs.writeFileSync(`${tmp}/stamp`, stamp);
} else console.log('light unchanged, using the last calculation');
tick('light ready');
// ---- store the light: fourth-root steps keep dark corners smooth (src/newstate.js turns them back)
const O = fs.readFileSync(`${tmp}/out.bin`), nE = W * Hh + nV, E = sets.map((_, s) => new Float32Array(O.buffer, O.byteOffset + s * nE * 12, nE * 3)), ok = new Uint8Array(O.buffer, O.byteOffset + sets.length * nE * 12, nE);
const range = []; const rnd = (() => { let s = 1; return () => ((s = Math.imul(s, 48271) % 2147483647) & 0xffffff) / 0xffffff; })();
fs.mkdirSync('data/new/built', { recursive: true });
const owner = new Int32Array(W * Hh).fill(-1); G.charts.forEach((h, i) => { for (let b = -1; b <= h.h; b++) for (let a = -1; a <= h.w; a++) owner[(h.y + b) * W + h.x + a] = i; });
const has = new Uint8Array(W * Hh); for (const s of smp) if (s[2] < W * Hh && ok[s[2]]) has[s[2]] = 1;
const order2 = []; { let front = []; for (let i = 0; i < W * Hh; i++) if (has[i]) front.push(i); // spread light into covered spots, so no dark lines show along furniture
  while (front.length) { const next = new Map(); for (const i of front) for (const d of [-1, 1, -W, W]) { const j = i + d; if (j < 0 || j >= W * Hh || has[j] || owner[j] < 0 || owner[j] !== owner[i]) continue; (next.get(j) ?? next.set(j, []).get(j)).push(i); } for (const [j, from] of next) { has[j] = 1; order2.push([j, from]); } front = [...next.keys()]; } }
// covered corners of round things take the light of their neighbours
const nb = Array.from({ length: nV }, () => []); for (const c of G.chunks) if (c.mode === 'corner') for (let i = 0; i < c.idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nb[c.first + c.idx[i + a]].push(c.first + c.idx[i + b]); nb[c.first + c.idx[i + b]].push(c.first + c.idx[i + a]); }
const VC = [];
// round things: even out grain between neighbouring corners that face the same way
{ const N3 = new Float32Array(nV * 3); for (const c of G.chunks) if (c.mode === 'corner') c.keep.forEach((i, j) => { for (const k of [0, 1, 2]) N3[(c.first + j) * 3 + k] = c.nrm[i * 3 + k]; });
  for (const e of E) for (let it = 0; it < 2; it++) { const old = e.slice(W * Hh * 3); for (let i = 0; i < nV; i++) { if (!ok[W * Hh + i]) continue; const a = [0, 0, 0]; let w = 2; for (const k of [0, 1, 2]) a[k] = old[i * 3 + k] * 2; for (const j of nb[i]) { if (!ok[W * Hh + j]) continue; const d = N3[i * 3] * N3[j * 3] + N3[i * 3 + 1] * N3[j * 3 + 1] + N3[i * 3 + 2] * N3[j * 3 + 2]; if (d < 0.8) continue; const g = d * d; w += g; for (const k of [0, 1, 2]) a[k] += old[j * 3 + k] * g; } for (const k of [0, 1, 2]) e[(W * Hh + i) * 3 + k] = a[k] / w; } } }
tick('slivers');
// slivers without a single lit spot borrow the light of the nearest spot around them
{ const lit = new Uint8Array(G.charts.length); for (const [, , k, c] of smp) if (c >= 0 && has[k] && !G.charts[c].thin) lit[c] = 1; const cell = 0.12, grid = new Map(), key = (p, x = 0, y = 0, z = 0) => ((Math.floor(p[0] / cell) + x + 1024) * 4096 + Math.floor(p[1] / cell) + y + 1024) * 4096 + Math.floor(p[2] / cell) + z + 1024; smp.forEach((s, i) => { if (s[3] >= 0 && ok[s[2]] && lit[s[3]] && i % 3 === 0) { const k = key(s[0]); (grid.get(k) ?? grid.set(k, []).get(k)).push(i); } }); let helped = 0; const F6 = new Float64Array(smp.length * 6); smp.forEach(([p, n], i) => { F6.set(p, i * 6); F6.set(n, i * 6 + 3); });
  for (const [p, n, k, c] of smp) { if (c < 0 || lit[c]) continue; let b = -1, bd = 0.12; const kx = Math.floor(p[0] / cell), ky = Math.floor(p[1] / cell), kz = Math.floor(p[2] / cell); for (let a = 0; a < 27; a++) { const l = grid.get((((kx + (a % 3) + 1023) * 4096) + ky + (((a / 3) | 0) % 3) + 1023) * 4096 + kz + ((a / 9) | 0) + 1023); if (!l) continue; for (let z = 0; z < l.length; z++) { const i = l[z], o = i * 6, x = F6[o] - p[0], y = F6[o + 1] - p[1], w = F6[o + 2] - p[2], d2 = x * x + y * y + w * w; if (d2 * 0.35 > bd * bd) continue; const d = Math.sqrt(d2) * (1.6 - 0.6 * (F6[o + 3] * n[0] + F6[o + 4] * n[1] + F6[o + 5] * n[2])); if (d < bd) { bd = d; b = i; } } } if (b < 0) continue; has[k] = 1; helped++; for (const e of E) for (const j of [0, 1, 2]) e[k * 3 + j] = e[smp[b][2] * 3 + j] * 0.92; } console.log('sliver spots', helped); }
tick('slivers done');
// how bright each room is on average, for the viewer's exposure
const rooms = {}; for (const r of G.H.rooms) { const q = [[], []]; for (let i = 0; i < smp.length; i += 5) { const [p, n, k] = smp[i]; if (k >= W * Hh || !ok[k] || p[2] < r.floor + 0.02 || p[2] > r.ceil - 0.02) continue; const X = p[0] + n[0] * 0.03, Y = p[1] + n[1] * 0.03; if (inside(r.poly, X, Y)) for (const s of [0, 1]) q[s].push((E[s][k * 3] + E[s][k * 3 + 1] + E[s][k * 3 + 2]) / 3); } rooms[r.id] = q.map((a) => { a.sort((x, y) => x - y); return +(a.slice(a.length * 0.1 | 0, a.length * 0.95 | 0).reduce((x, y) => x + y, 0) / Math.max(1, a.length * 0.85)).toFixed(4); }); }
console.log(rooms);
const mineAt = new Set(smp.map((s) => s[2])), JOIN = 0.45, joints = new Map(), joined = []; { const cell = 0.05, grid = new Map(), rim = [], all = new Map(), key = (p, x = 0, y = 0, z = 0) => ((Math.floor(p[0] / cell) + x + 1024) * 4096 + Math.floor(p[1] / cell) + y + 1024) * 4096 + Math.floor(p[2] / cell) + z + 1024;
  const mine = new Set(smp.filter((s) => s[3] >= 0 && G.charts[s[3]].house).map((s) => s[2]));
  for (const s of smp) { const [p, n, k, c] = s; if (c < 0 || !G.charts[c].house || G.charts[c].thin) continue; (all.get(c) ?? all.set(c, []).get(c)).push([k, p]); if ([1, -1, W, -W].every((d) => mine.has(k + d) && owner[k + d] === c) || !ok[k]) continue; rim.push(s); (grid.get(key(p)) ?? grid.set(key(p), []).get(key(p))).push(s); }
  for (const [p, n, k, c] of rim) { let best = [], bd = 0.045; for (let a = 0; a < 27; a++) for (const [q, m, j, h] of grid.get(key(p, (a % 3) - 1, (((a / 3) | 0) % 3) - 1, ((a / 9) | 0) - 1)) ?? []) { if (h === c || n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.998) continue; const v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], d = Math.hypot(...v); if (Math.abs(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) > 0.004 || d > bd + 0.002) continue; if (d < bd - 0.002) { bd = d; best = []; } best.push(j); } if (best.length) joints.set(k, best); }
  for (const list of all.values()) { const edge = list.filter(([k]) => joints.has(k)); if (edge.length) joined.push([list, edge]); } console.log('joints', joints.size); }
// how much of every joint reaches every spot of its wall: worked out once, used for day and evening
const jointAt = [...joints], jointNo = new Map(jointAt.map(([k], i) => [k, i])), shift = new Float64Array(jointAt.length * 3), blend = joined.map(([list, edge]) => {
  const E3 = new Float64Array(edge.length * 3), no = edge.map(([k]) => jointNo.get(k)), spot = [], from = [0], at = [], part = []; edge.forEach(([, q], i) => E3.set(q, i * 3));
  for (const [k, p] of list) { const first = at.length; let w = 0, far = 1e9; for (let i = 0; i < no.length; i++) { const x = p[0] - E3[i * 3], y = p[1] - E3[i * 3 + 1], z = p[2] - E3[i * 3 + 2], d2 = x * x + y * y + z * z; if (d2 > JOIN * JOIN) continue; if (d2 < far) far = d2; const g = 1 / (d2 + 2e-4); w += g; at.push(no[i]); part.push(g); } if (!w) continue; const f = (1 - Math.sqrt(far) / JOIN) ** 2 / w; for (let i = first; i < part.length; i++) part[i] *= f; spot.push(k); from.push(at.length); }
  return { spot: Int32Array.from(spot), from: Int32Array.from(from), edge: Int32Array.from(at), part: Float32Array.from(part) };
});
tick('joints ready');
const saving = [];
for (let s = 0; s < sets.length; s++) {
  const e = E[s]; for (const [j, from] of order2) for (const k of [0, 1, 2]) { let v = 0; for (const i of from) v += e[i * 3 + k]; e[j * 3 + k] = v / from.length; }
  // one wall is made of several pieces: carry the light evenly across their joints, so no steps show beside doors and windows
  for (let round = 0; round < 2; round++) {
    jointAt.forEach(([i, near], m) => { for (const k of [0, 1, 2]) { let v = 0; for (const j of near) v += e[j * 3 + k] / near.length; const own = e[i * 3 + k] + 1e-5; shift[m * 3 + k] = Math.log(Math.min(1.6, Math.max(0.6, (own + v + 1e-5) / 2 / own))); } });
    for (const { spot, from, edge, part } of blend) for (let i = 0; i < spot.length; i++) { let a = 0, b = 0, c = 0; for (let q = from[i]; q < from[i + 1]; q++) { const g = part[q], m = edge[q] * 3; a += shift[m] * g; b += shift[m + 1] * g; c += shift[m + 2] * g; } const k = spot[i] * 3; e[k] *= Math.exp(a); e[k + 1] *= Math.exp(b); e[k + 2] *= Math.exp(c); }
  }
  for (const [j, from] of order2) if (!mineAt.has(j)) for (const k of [0, 1, 2]) { let v = 0; for (const i of from) v += e[i * 3 + k]; e[j * 3 + k] = v / from.length; }
  // a soft 3 x 3 pass takes out the dotted pattern along shadow edges
  { const old = e.slice(0, W * Hh * 3), D = [0, -1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1], F = [4, 2, 2, 2, 2, 1, 1, 1, 1]; for (let i = W + 1; i < W * Hh - W - 1; i++) { if (!has[i] || owner[i] < 0) continue; let a = 0, b = 0, c = 0, w = 0; for (let q = 0; q < 9; q++) { const j = i + D[q], g = F[q]; if (!has[j] || owner[j] !== owner[i]) continue; w += g; a += old[j * 3] * g; b += old[j * 3 + 1] * g; c += old[j * 3 + 2] * g; } e[i * 3] = a / w; e[i * 3 + 1] = b / w; e[i * 3 + 2] = c / w; } }
  for (const q of G.shades) {
    const A = G.charts[q.a], C = G.charts[q.b], w = A.w, h = A.h; let v = new Float32Array(w * h).fill(-1); // -1: covered by a piece of the option
    for (let i = 0; i < w * h; i++) { const x = i % w, y = (i - x) / w, a = (A.y + y) * W + A.x + x, b = (C.y + y) * W + C.x + x, sum = (k) => e[k * 3] + e[k * 3 + 1] + e[k * 3 + 2]; v[i] = !ok[a] ? 1 : ok[b] ? Math.min(1, sum(b) / Math.max(1e-5, sum(a))) : -1; }
    for (let turn = 0; turn < 40 && v.includes(-1); turn++) v = v.map((c, i) => { if (c >= 0) return c; const x = i % w, near = [x > 0 ? v[i - 1] : -1, x < w - 1 ? v[i + 1] : -1, v[i - w] ?? -1, v[i + w] ?? -1].filter((k) => k >= 0); return near.length ? Math.min(...near) : -1; }); // covered spots take the darkest neighbour, so no light peeks out around the piece
    q[sets[s]] = Buffer.from(v.map((c, i) => { const x = i % w, y = (i - x) / w, edge = Math.min(1, Math.min(x, y, w - 1 - x, h - 1 - y) / 4); return 255 * (1 - (1 - Math.max(0, c)) * edge); })).toString('base64'); q.w = w; q.h = h;
  }
  const vals = []; for (let i = 0; i < W * Hh; i += 7) if (has[i]) vals.push(Math.max(e[i * 3], e[i * 3 + 1], e[i * 3 + 2])); vals.sort((a, b) => a - b);
  const R = Math.max(1, vals[Math.floor(vals.length * 0.9985)]); range.push(R); console.log(sets[s], 'middle', vals[vals.length >> 1].toFixed(3), 'brightest', R.toFixed(2));
  const px = Buffer.alloc(W * Hh * 3); for (let i = 0; i < W * Hh; i++) { const d = rnd() - 0.5; for (const k of [0, 1, 2]) px[((Hh - 1 - Math.floor(i / W)) * W + (i % W)) * 3 + k] = Math.min(255, Math.max(0, Math.round((Math.max(0, e[i * 3 + k]) / R) ** 0.25 * 255 + d))); }
  saving.push(sharp(px, { raw: { width: W, height: Hh, channels: 3 } }).webp({ nearLossless: true, quality: 80, effort: 4 }).toFile(`data/new/built/light-${sets[s]}.webp`));
  const vc = new Uint8Array(nV * 4), o0 = W * Hh; for (let i = 0; i < nV; i++) { let src = [i]; if (!ok[o0 + i]) { const g = nb[i].filter((j) => ok[o0 + j]); if (g.length) src = g; } for (const k of [0, 1, 2]) { let v = 0; for (const j of src) v += e[(o0 + j) * 3 + k]; vc[i * 4 + k] = Math.min(255, Math.round(Math.sqrt(Math.max(0, v / src.length) / R) * 255)); } } VC.push(vc);
}
tick('light prepared');
// ---- geometry file: a JSON head, then packed numbers
const bins = []; let at = 0; const add = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (b.length % 4)) % 4, o = at; bins.push(b, Buffer.alloc(pad)); at += b.length + pad; return o; };
// differences between neighbours, with low and high bytes kept apart: the same numbers in a file a third smaller
const steps = (a, st) => { const n = a.length, size = a.BYTES_PER_ELEMENT, d = a.slice(), out = new Uint8Array(n * size); for (let i = st; i < n; i++) d[i] = a[i] - a[i - st]; const b = new Uint8Array(d.buffer); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[k * n + i] = b[i * size + k]; return out; };
const meta = G.chunks.filter((c) => c.item.length).map((c) => {
  const n = c.keep.length, pos = new Int16Array(n * 3), nrm = new Int8Array(n * 4), uv = new Float32Array(n * 2), name = new Uint8Array(n);
  c.keep.forEach((i, j) => { for (const k of [0, 1, 2]) { pos[j * 3 + k] = Math.round(c.pos[i * 3 + k] * 2000); nrm[j * 4 + k] = Math.round(c.nrm[i * 3 + k] * 127); } uv[j * 2] = c.uv[i * 2]; uv[j * 2 + 1] = c.uv[i * 2 + 1]; name[j] = c.item[i]; });
  const m = { level: c.level, layer: c.layer, mat: c.mat, mode: c.mode, door: c.door, opt: c.opt || undefined, not: c.not || undefined, n, i: c.idx.length, pos: add(steps(pos, 3)), nrm: add(nrm), uv: add(uv), name: add(name), idx: 0, big: n > 65535 }; m.idx = add(steps(m.big ? c.idx : Uint16Array.from(c.idx), 1));
  if (c.mode === 'map') { const lm = new Uint16Array(n * 2); c.keep.forEach((i, j) => { const [X, Y] = place(c, i); lm[j * 2] = Math.round((X / W) * 65535); lm[j * 2 + 1] = Math.round((Y / Hh) * 65535); }); m.lm = add(steps(lm, 2)); }
  if (c.mode === 'corner') { m.day = add(steps(VC[0].slice(c.first * 4, (c.first + n) * 4), 4)); m.eve = add(steps(VC[1].slice(c.first * 4, (c.first + n) * 4), 4)); }
  return m;
});
const info = Buffer.from(JSON.stringify({ chunks: meta, names: G.names, range, rooms, doors: G.doors, mirrors: G.mirrors, glass: G.glass, fires: G.fires, solids: G.solidItems, options: G.options.map(({ id, name, on, place, group, label, idea }) => ({ id, name, on, place, group, label, idea })), shades: G.shades, lights: L.map((l) => ({ ...l })) }));
const padded = Buffer.concat([info, Buffer.alloc((4 - (info.length % 4)) % 4, 32)]);
fs.writeFileSync('data/new/built/geometry.bin.gz', zlib.gzipSync(Buffer.concat([i32([padded.length]), padded, ...bins]), { level: 9 }));
await Promise.all(saving); tick('pictures saved');
for (const f of fs.readdirSync('data/new/built')) console.log(f, (fs.statSync('data/new/built/' + f).size / 1024).toFixed(0), 'KB');
console.log('corners', nV);
