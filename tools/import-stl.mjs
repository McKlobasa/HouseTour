// Cuts single pieces of furniture out of the SketchUp STL and stores them, simplified, in data/new/models.json.
// Usage: node tools/import-stl.mjs design.stl      Boxes below are in house metres; A and B are the two copies inside the file.
import fs from 'node:fs'; import { MeshoptSimplifier as MS } from 'meshoptimizer';
await MS.ready;
const buf = fs.readFileSync(process.argv[2]), n = buf.readUInt32LE(80), origin = { A: [4777, 2620], B: [4669.2, 1026.7] };
const P = new Float64Array(n * 9); for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) P[i * 9 + k] = buf.readFloatLE(84 + i * 50 + 12 + k * 4);
// connected parts
const id = new Map(), V = new Int32Array(n * 3); for (let i = 0; i < n * 3; i++) { const k = `${Math.round(P[i * 3] * 200)},${Math.round(P[i * 3 + 1] * 200)},${Math.round(P[i * 3 + 2] * 200)}`; let v = id.get(k); if (v === undefined) id.set(k, (v = id.size)); V[i] = v; }
const up = Int32Array.from({ length: id.size }, (_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
for (let i = 0; i < n; i++) { up[find(V[i * 3 + 1])] = find(V[i * 3]); up[find(V[i * 3 + 2])] = find(V[i * 3]); }
const comp = new Map(); for (let i = 0; i < n; i++) { const r = find(V[i * 3]); (comp.get(r) ?? comp.set(r, []).get(r)).push(i); }
const parts = [...comp.values()].filter((t) => t.length > 1).map((t) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of t) for (let k = 0; k < 9; k++) { const v = P[i * 9 + k]; if (v < lo[k % 3]) lo[k % 3] = v; if (v > hi[k % 3]) hi[k % 3] = v; } return { t, lo, hi }; });

const legs = (s, h = 0.3) => s[0] < 0.1 && s[1] < 0.1 && s[2] < h;
// name: [copy, box, target triangles, (size, low corner, triangles) => material or null to leave out]
const spec = {
  chair: ['A', [4.4, 1.5, 0, 5.12, 2.14, 0.9], 3600, (s, l, t) => (t > 3000 ? 'rust' : s[2] > 0.3 ? 'walnut' : 'black')],
  vase: ['A', [5.2, 1, 0.7, 5.9, 1.7, 1.5], 7000, (s, l, t) => (l[2] < 0.87 && s[2] > 0.15 && s[2] < 0.3 && s[0] > 0.07 && t < 400 ? 'vase' : 'dried')],
  floorlamp: ['A', [6.95, 0.07, 0, 7.27, 0.4, 1.4], 1200, (s, l, t) => (t > 1000 ? 'globe' : 'black')],
  sofa: ['A', [0.38, 0.33, 0, 3.2, 1.88, 0.86], 9000, (s) => (legs(s) ? 'walnut' : s[1] < 0.3 && s[1] > 0.1 ? null : 'olive')],
  curtains: ['A', [0, 0.5, 0, 0.3, 3.52, 2.45], 3500, (s) => (s[1] > 2 ? 'black' : 'curtain')],
  pendant: ['A', [5, 1.2, 1.5, 5.22, 1.41, 2.3], 4200, () => 'black'],
  stove: ['A', [6.94, 2.85, 0.4, 7.37, 3.46, 2.41], 2000, (s, l) => (s[2] > 1 ? 'iron' : s[2] > 0.5 ? 'fireglass' : s[1] > 0.3 ? 'iron' : 'log')],
  tv: ['A', [0.6, 3.4, 0.5, 2.6, 3.55, 1.7], 60, (s) => (s[2] > 0.5 ? 'screen' : null)],
  plant: ['A', [6.8, 3.7, 0, 7.7, 4.85, 1.4], 6500, (s, l, t) => (l[1] > 4.5 ? null : t > 2500 ? 'pot' : l[2] < 0.06 && t > 2000 ? 'soil' : 'leaf')],
  piano: ['A', [4.86, 4.45, 0, 6.37, 5.1, 1.1], 3300, (s) => (s[2] > 0.5 ? 'piano' : s[2] > 0.1 ? 'sheet' : null), (m, v) => { // white and black keys are one part with the case, so tell them apart by position
    const y = (v[0][1] + v[1][1] + v[2][1]) / 3, z = (v[0][2] + v[1][2] + v[2][2]) / 3, x = (v[0][0] + v[1][0] + v[2][0]) / 3;
    return m === 'piano' && y < -0.115 && y > -0.2775 && Math.abs(x) < 0.69 && z > 0.665 && z < 0.708 ? (z < 0.6925 ? 'keys' : 'ebony') : m;
  }],
  sinktap: ['B', [-0.02, 5.45, 0.8, 0.2, 5.63, 1.1], 1500, () => 'black'],
  toilet: ['B', [6.28, 9.9, 0, 6.86, 10.3, 0.6], 2000, () => 'ceramic'],
  flush: ['B', [6.8, 9.95, 0.8, 6.86, 10.22, 1], 200, () => 'black'],
  basin: ['B', [4.7, 10.15, 0.4, 5.42, 10.66, 1.12], 3500, (s) => (s[0] > 0.4 ? 'ceramic' : 'black')],
  mirror: ['B', [4.7, 10.5, 1.1, 5.42, 10.66, 2], 700, () => 'black'],
  paper: ['B', [6.68, 10.4, 0.7, 6.85, 10.6, 1], 700, (s) => (s[2] < 0.05 ? 'black' : 'linenwhite')],
  tub: ['B', [4.6, 10.8, 0, 5.4, 12.6, 0.6], 2600, (s) => (s[0] > 0.4 ? 'ceramic' : 'black')],
  shower: ['B', [6.28, 12, 0.3, 6.6, 12.67, 2.05], 6000, () => 'black'],
  radiator: ['B', [6.8, 10.8, 1.2, 6.96, 11.35, 1.9], 800, () => 'black'],
  showerset: ['A', [7.35, 3.05, 2.8, 7.7, 3.6, 4.2], 3000, () => 'black'],
  showertray: ['A', [6.6, 2.9, 2.4, 7.7, 3.95, 2.64], 900, (s) => (s[0] > 0.4 ? 'ceramic' : 'black')],
  bed: ['A', [5.2, -0.02, 2.4, 7.16, 2.2, 3.3], 9000, (s, l, t) => (t > 8000 ? 'linenwhite' : t > 2000 ? 'olivebed' : t > 100 ? 'walnut' : null)],
  nightstand: ['A', [4.77, 0, 2.4, 5.27, 0.46, 3.3], 700, (s) => (legs(s) ? 'black' : 'walnut')],
  kidbed: ['A', [1.6, 6.1, 2.4, 3.9, 7.2, 3.4], 400, (s) => (s[0] > 1 && s[1] > 0.5 ? 'linenwhite' : 'walnut')],
  kidchair: ['A', [0.5, 6, 2.5, 1.05, 6.5, 3.3], 1800, (s, l, t) => (t > 1500 ? 'coral' : 'black')],
};
/** SketchUp faces often look the wrong way. Join faces into patches that agree with each other, then turn every patch to the side that sees more open space. */
function outward(idx, pos) {
  const n = idx.length / 3, edge = new Map(), I = Array.from(idx), at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], seen = new Int32Array(n).fill(-1), flip = new Uint8Array(n);
  const same = new Map(), W = I.map((i) => { const k = at(i).map((v) => Math.round(v * 5000)).join(); return same.get(k) ?? (same.set(k, i), i); });
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = W[t * 3 + k], b = W[t * 3 + (k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; (edge.get(key) ?? edge.set(key, []).get(key)).push([t, a < b]); }
  const nb = Array.from({ length: n }, () => []); for (const e of edge.values()) if (e.length === 2) { const [[s, d], [t, f]] = e; nb[s].push([t, d === f]); nb[t].push([s, d === f]); }
  const S = [], N = []; for (let t = 0; t < n; t++) { const [a, b, c] = [0, 1, 2].map((k) => at(I[t * 3 + k])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; S.push([a, u, w]); N.push(m); }
  const open = (o, d) => { for (const [a, u, w] of S) { const p0 = d[1] * w[2] - d[2] * w[1], p1 = d[2] * w[0] - d[0] * w[2], p2 = d[0] * w[1] - d[1] * w[0], det = u[0] * p0 + u[1] * p1 + u[2] * p2; if (Math.abs(det) < 1e-14) continue; const t0 = o[0] - a[0], t1 = o[1] - a[1], t2 = o[2] - a[2], x = (t0 * p0 + t1 * p1 + t2 * p2) / det; if (x < 0 || x > 1) continue; const q0 = t1 * u[2] - t2 * u[1], q1 = t2 * u[0] - t0 * u[2], q2 = t0 * u[1] - t1 * u[0], y = (d[0] * q0 + d[1] * q1 + d[2] * q2) / det; if (y < 0 || x + y > 1) continue; if ((w[0] * q0 + w[1] * q1 + w[2] * q2) / det > 1e-6) return 0; } return 1; };
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let t = 0; t < n; t++) {
    if (seen[t] >= 0) continue; const patch = [t]; seen[t] = t; for (let i = 0; i < patch.length; i++) for (const [j, f] of nb[patch[i]]) if (seen[j] < 0) { seen[j] = t; flip[j] = flip[patch[i]] ^ (f ? 1 : 0); patch.push(j); }
    const big = patch.map((i) => [i, Math.hypot(...N[i])]).sort((a, b) => b[1] - a[1]).slice(0, Math.max(6, Math.min(40, patch.length >> 3))); let vote = 0;
    for (const [i, L] of big) { if (L < 1e-12) continue; const m = N[i].map((v) => (v / L) * (flip[i] ? -1 : 1)), c = at(I[i * 3]).map((v, k) => (v + at(I[i * 3 + 1])[k] + at(I[i * 3 + 2])[k]) / 3); for (let r = 0; r < 6; r++) { let d = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]; const l = Math.hypot(...d) || 1; d = m.map((v, k) => v * 0.8 + d[k] / l); vote += L * (open(c.map((v, k) => v + m[k] * 1e-4), d) - open(c.map((v, k) => v - m[k] * 1e-4), d.map((v) => -v))); } }
    if (vote < 0) for (const i of patch) flip[i] ^= 1;
  }
  for (let t = 0; t < n; t++) if (flip[t]) [I[t * 3 + 1], I[t * 3 + 2]] = [I[t * 3 + 2], I[t * 3 + 1]];
  turned += flip.reduce((a, b) => a + b, 0); return I;
}
let turned = 0;
const out = {};
for (const [name, [copy, b, target, mat, split]] of Object.entries(spec)) {
  const o = origin[copy], pick = new Map(); let total = 0;
  for (const p of parts) {
    const l = [(o[0] - p.hi[0]) / 100, (o[1] - p.hi[1]) / 100, p.lo[2] / 100], h = [(o[0] - p.lo[0]) / 100, (o[1] - p.lo[1]) / 100, p.hi[2] / 100];
    if (l.some((v, k) => v < b[k]) || h.some((v, k) => v > b[k + 3])) continue;
    const m = mat(h.map((v, k) => v - l[k]), l, p.t.length); if (m) { (pick.get(m) ?? pick.set(m, []).get(m)).push(...p.t); total += p.t.length; }
  }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], raw = [];
  for (const [m, tris] of pick) { const q = []; for (const i of tris) for (const c of [0, 1, 2]) { const v = [(o[0] - P[i * 9 + c * 3]) / 100, (o[1] - P[i * 9 + c * 3 + 1]) / 100, P[i * 9 + c * 3 + 2] / 100]; v.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }); q.push(v); } raw.push([m, q]); }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]; let done = 0; turned = 0;
  if (split) for (const [m, q] of raw.splice(0)) for (let i = 0; i < q.length; i += 3) { const t = q.slice(i, i + 3), k = split(m, t.map((v) => v.map((x, j) => x - c[j]))); let e = raw.find((r) => r[0] === k); if (!e) raw.push((e = [k, []])); e[1].push(...t); }
  out[name] = { size: hi.map((v, k) => +(v - lo[k]).toFixed(3)), from: c.map((v) => +v.toFixed(3)), parts: raw.map(([m, q]) => {
    const w = new Map(), pos = [], ix = []; // weld
    for (const v of q) { const k = v.map((x) => Math.round(x * 5000)).join(); let j = w.get(k); if (j === undefined) { w.set(k, (j = pos.length / 3)); pos.push(v[0] - c[0], v[1] - c[1], v[2] - c[2]); } ix.push(j); }
    let idx = []; for (let i = 0; i < ix.length; i += 3) if (ix[i] !== ix[i + 1] && ix[i + 1] !== ix[i + 2] && ix[i] !== ix[i + 2]) idx.push(ix[i], ix[i + 1], ix[i + 2]);
    if (total > target) [idx] = MS.simplify(Uint32Array.from(idx), Float32Array.from(pos), 3, Math.floor((idx.length / 3) * (target / total)) * 3, 0.02, ['Prune']);
    if (name !== 'tub') idx = outward(idx, pos); if (m === 'keys' || m === 'ebony') for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => idx[i + k] * 3), z = (pos[b] - pos[a]) * (pos[c + 1] - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (pos[c] - pos[a]); if (z < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; } // tops of piano keys look up
    const used = new Map(), p2 = [], i2 = []; for (const i of idx) { let j = used.get(i); if (j === undefined) { used.set(i, (j = p2.length / 3)); p2.push(...pos.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 10000))); } i2.push(j); }
    done += i2.length / 3; return { mat: m, pos: Buffer.from(Int16Array.from(p2).buffer).toString('base64'), idx: Buffer.from(Uint16Array.from(i2).buffer).toString('base64') };
  }) };
  console.log(String(turned).padStart(5), 'turned', name.padEnd(12), String(total).padStart(6), '->', String(done).padStart(5), JSON.stringify(out[name].size), 'at', JSON.stringify(out[name].from), [...pick].map(([m, t]) => m + ':' + t.length).join(' '));
}
fs.writeFileSync('data/new/models.json', JSON.stringify(out)); console.log((fs.statSync('data/new/models.json').size / 1024).toFixed(0), 'KB');
