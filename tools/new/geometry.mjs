// Turns the plan and the item list into triangles, picture coordinates and light-map places.
import fs from 'node:fs'; import { ShapeUtils, Vector2 } from 'three';
import { buildSolids, pointInPoly } from '../../src/house.js'; import { applyPlan } from '../../data/new/plan.js';
import { materials, finish } from '../../data/new/materials.js'; import { items, options, doors } from '../../data/new/items.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 9973) / 9973; };

export function buildGeometry({ density = 36 } = {}) {
  const H = applyPlan(JSON.parse(fs.readFileSync('data/current/house.json'))), models = JSON.parse(fs.readFileSync('data/new/models.json'));
  const chunks = new Map(), charts = [], names = ['']; let doorOf = -1, optOf = 0, notOf = 0; // notOf: one bit for every option that hides the piece. optOf 0: always there, otherwise the number of its option
  const chunk = (level, layer, mat, mode) => { const k = [level, layer, mat, mode, doorOf, optOf, notOf].join('|'); return chunks.get(k) ?? chunks.set(k, { level, layer, mat, mode, door: doorOf, opt: optOf, not: notOf, pos: [], nrm: [], uv: [], lm: [], item: [] }).get(k); };
  // picture coordinates: seen along the main direction of the surface, wood grain along `grain`
  const uvOf = (mat, p, n, grain, off = 0) => {
    const m = materials[mat], s = m.size ?? [1, 1], a = n.map(Math.abs), ax = a[2] >= a[0] && a[2] >= a[1] ? 2 : a[0] > a[1] ? 0 : 1; let u = ax === 0 ? 1 : 0, v = ax === 2 ? 1 : 2;
    if (grain !== undefined && grain !== ax && v !== grain) [u, v] = [v, u];
    return [p[u] / s[0] + off, p[v] / s[1] + off * 0.7];
  };
  const chart = (w, h, dens, place, poly, thin = false) => { const c = { w: Math.max(2, Math.ceil(w * dens) + 1), h: Math.max(2, Math.ceil(h * dens) + 1), place, poly, door: doorOf, opt: optOf, thin }; charts.push(c); return c; };
  /** flat piece with its own spot in the light map: p[] corners, s,t in 0..1 inside the chart */
  const push = (c, p, n, uv, ch, st, item) => { for (let i = 0; i < 3; i++) { c.pos.push(...p[i]); c.nrm.push(...(Array.isArray(n[0]) ? n[i] : n)); c.uv.push(...uv[i]); c.lm.push(ch, st[i][0], st[i][1]); c.item.push(item); } };
  const axisOf = (g, d) => (g === 'x' ? 0 : g === 'y' ? 1 : g === 'z' ? 2 : g === 'h' ? (d[0] > d[1] ? 0 : 1) : d.indexOf(Math.max(...d)));

  function prism(level, layer, s, dens, item, o = {}) {
    const P = s.poly, xs = P.map((q) => q[0]), ys = P.map((q) => q[1]), lo = [Math.min(...xs), Math.min(...ys), s.z0], hi = [Math.max(...xs), Math.max(...ys), s.z1], d = sub(hi, lo);
    const off = o.off ?? 0, g = (mat) => (materials[mat]?.wood ? axisOf(o.grain, d) : undefined), H0 = s.z1 - s.z0; let run = 0;
    const N = P.map((a, i) => { const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { n: [(b[1] - a[1]) / L, (a[0] - b[0]) / L, 0], L }; });
    // rounded fronts share one strip in the light map
    const smooth = (i, j) => o.round && N[i].n[0] * N[j].n[0] + N[i].n[1] * N[j].n[1] > 0.8 && N[i].n[0] * N[j].n[0] + N[i].n[1] * N[j].n[1] < 0.9999;
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length], { n, L } = N[i], mat = s.side(i); run += L; if (mat === null || L < 1e-4) return;
      // parts of an end that lean against a neighbouring wall are left out, they would shine through as a thin line
      let open = [[s.z0, s.z1]]; for (const [u, v] of s.cover?.(i) ?? []) open = open.flatMap(([p, q]) => [[p, Math.min(q, u)], [Math.max(p, v), q]].filter(([c, d]) => d - c > 1e-4));
      for (const [za, zb] of open) {
      const pr = (i - 1 + P.length) % P.length, nx = (i + 1) % P.length, na = smooth(pr, i) ? unit(n.map((v, k) => v + N[pr].n[k])) : n, nb = smooth(i, nx) ? unit(n.map((v, k) => v + N[nx].n[k])) : n;
      const q = [[...a, za], [...b, za], [...b, zb], [...a, zb]], st = [[0, 0], [1, 0], [1, 1], [0, 1]], nn = [na, nb, nb, na];
      const uv = q.map((p, k) => { if (!o.round) return uvOf(mat, p, n, g(mat), off); const z = materials[mat].size ?? [1, 1], al = (k === 0 || k === 3 ? run - L : run), hz = g(mat) !== 2; return hz ? [p[2] / z[0] + off, al / z[1]] : [al / z[0] + off, p[2] / z[1]]; });
      const ch = mat === 'slab' ? -1 : charts.length; if (ch >= 0) chart(L, zb - za, dens, (x, y) => [[a[0] + (b[0] - a[0]) * x + n[0] * (o.lift ?? 0), a[1] + (b[1] - a[1]) * x + n[1] * (o.lift ?? 0), za + (zb - za) * y], unit(mix(na, nb, x))], undefined, s.thin?.(i, L)).house = item === 0;
      const c = chunk(level, layer, mat, ch < 0 ? 'flat' : 'map'); for (const t of [[0, 1, 2], [0, 2, 3]]) push(c, t.map((k) => q[k]), t.map((k) => nn[k]), t.map((k) => uv[k]), ch, t.map((k) => st[k]), item);
      }
    });
    const tri = ShapeUtils.triangulateShape(P.map((q) => new Vector2(...q)), []);
    for (const [mat, z, n] of [[s.top, s.z1, 1], [s.bottom, s.z0, -1]]) {
      if (mat === null) continue; const ch = mat === 'slab' ? -1 : charts.length, nn = [0, 0, n]; if (ch >= 0) chart(d[0], d[1], dens, (x, y) => [[lo[0] + d[0] * x, lo[1] + d[1] * y, z + n * (o.lift ?? 0)], nn], P).house = item === 0;
      const c = chunk(level, layer, mat, ch < 0 ? 'flat' : 'map');
      for (const f of tri) { const t = n > 0 ? f : [f[0], f[2], f[1]]; push(c, t.map((k) => [...P[k], z]), nn, t.map((k) => uvOf(mat, [...P[k], z], nn, g(mat), off)), ch, t.map((k) => [(P[k][0] - lo[0]) / d[0], (P[k][1] - lo[1]) / d[1]]), item); }
    }
  }
  // box with softened edges
  function box(level, layer, b, z, dens, item) {
    const lo = [b.a[0], b.a[1], b.a[2] + z], hi = [b.b[0], b.b[1], b.b[2] + z], d = sub(hi, lo), m = materials[b.mat], r = Math.min(b.bevel ?? 0.0035, ...d.map((v) => v * 0.3)), g = m.wood ? axisOf(b.grain, d) : b.grain ? axisOf(b.grain, d) : undefined, off = m.wood ? hash([...lo, b.mat]) : 0;
    const one = b.cell === undefined ? null : (p) => [0, 1].map((k) => ((k ? Math.floor(b.cell / 4) : b.cell % 4) + 0.012 + (0.976 * (p[k] - lo[k])) / d[k]) / 4);
    const c = chunk(level, layer, b.mat, 'map'), F = {};
    for (const ax of [0, 1, 2]) for (const s of [0, 1]) {
      if (ax === 2 && !s && Math.abs(b.a[2]) <= 0.001 && lo[2] > -0.01) continue; // underside standing on the floor
      const u = (ax + 1) % 3, v = (ax + 2) % 3, n = [0, 0, 0]; n[ax] = s ? 1 : -1;
      const at = (x, y) => { const p = [0, 0, 0]; p[ax] = s ? hi[ax] : lo[ax]; p[u] = lo[u] + r + (d[u] - 2 * r) * x; p[v] = lo[v] + r + (d[v] - 2 * r) * y; return p; };
      const id = charts.length; chart(d[u], d[v], dens, (x, y) => [at(x, y), n]); F[ax + '' + s] = { id, u, v, n, at };
      const st = [[0, 0], [1, 0], [1, 1], [0, 1]], uv = (p) => (one ? one(p) : m.fit ? [ax === 1 && s ? (hi[0] - p[0]) / d[0] : (p[0] - lo[0]) / d[0], (p[2] - lo[2]) / d[2]] : uvOf(b.mat, p, n, g, off));
      for (const t of s ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) push(c, t.map((k) => at(...st[k])), n, t.map((k) => uv(at(...st[k]))), id, t.map((k) => st[k]), item);
    }
    if (r > 0) for (const [a0, a1] of [[0, 1], [0, 2], [1, 2]]) for (const s0 of [0, 1]) for (const s1 of [0, 1]) {
      const A = F[a0 + '' + s0], B = F[a1 + '' + s1]; if (!A || !B) continue; const e = 3 - a0 - a1, ends = [lo[e] + r, hi[e] - r], P = [];
      for (const w of ends) { const p = [0, 0, 0], q = [0, 0, 0]; p[e] = q[e] = w; p[a0] = s0 ? hi[a0] : lo[a0]; p[a1] = s1 ? hi[a1] - r : lo[a1] + r; q[a0] = s0 ? hi[a0] - r : lo[a0] + r; q[a1] = s1 ? hi[a1] : lo[a1]; P.push([p, q]); }
      const V = [[P[0][0], A.n], [P[1][0], A.n], [P[1][1], B.n], [P[0][1], B.n]], edge = (w) => { const x = [0, 0]; x[A.u === e ? 0 : 1] = w; x[A.u === e ? 1 : 0] = s1; return x; }, st = [edge(0), edge(1), edge(1), edge(0)];
      const mid = A.n.map((v, i) => v + B.n[i]); let f = [[0, 1, 2], [0, 2, 3]]; const nn = cross(sub(V[1][0], V[0][0]), sub(V[2][0], V[0][0])); if (nn[0] * mid[0] + nn[1] * mid[1] + nn[2] * mid[2] < 0) f = f.map((t) => [t[0], t[2], t[1]]);
      for (const t of f) push(c, t.map((k) => V[k][0]), t.map((k) => V[k][1]), t.map((k) => (one ? one(V[k][0]) : uvOf(b.mat, V[k][0], A.n, g, off))), A.id, t.map((k) => st[k]), item);
    }
  }
  // round and bent things: light is stored in their corners instead of the light map
  const crease = Math.cos((42 * Math.PI) / 180);
  function soup(level, layer, mat, tris, item, { grain, fine = 0.1, smooth = crease } = {}) {
    const m = materials[mat], own = tris[0]?.[0].length > 3; let T = tris; if (!m) throw new Error('no finish called ' + mat);
    const done = [], todo = T.slice(); // halve long triangles until light can change along them
    while (todo.length) { const t = todo.pop(), L = [0, 1, 2].map((i) => len(sub(t[i], t[(i + 1) % 3]))), i = L.indexOf(Math.max(...L)); if (L[i] <= fine) { done.push(t); continue; } const a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], m = mix(a, b, 0.5); todo.push([a, m, c], [m, b, c]); }
    T = done;
    const at = new Map(), key = (p) => p.slice(0, 3).map((v) => Math.round(v * 5000)).join(), FN = T.map((t) => cross(sub(t[1], t[0]), sub(t[2], t[0])));
    T.forEach((t, i) => t.forEach((p) => { const k = key(p); (at.get(k) ?? at.set(k, []).get(k)).push(i); }));
    const c = chunk(level, layer, mat, 'corner'), g = m.wood || grain ? axisOf(grain, [0, 1, 2].map((k) => { let a = 1e9, b = -1e9; for (const t of T) for (const p of t) { a = Math.min(a, p[k]); b = Math.max(b, p[k]); } return b - a; })) : undefined;
    T.forEach((t, i) => { const f = unit(FN[i]); if (len(FN[i]) < 1e-10) return; const nn = t.map((p) => { const s = [0, 0, 0]; for (const j of at.get(key(p))) { const u = unit(FN[j]); if (u[0] * f[0] + u[1] * f[1] + u[2] * f[2] > smooth) for (const k of [0, 1, 2]) s[k] += FN[j][k]; } return unit(s); }); push(c, own ? t.map((p) => p.slice(0, 3)) : t, nn, t.map((p) => (own ? p.slice(3) : uvOf(mat, p, f, g))), -2, [[0, 0], [0, 0], [0, 0]], item); });
  }
  const rings = (R, close = [true, true]) => { const T = []; for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < R[j].length; i++) { const k = (i + 1) % R[j].length, [a, b, c, d] = [R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]]; if (len(sub(a, b)) > 1e-6) T.push([a, b, c]); if (len(sub(c, d)) > 1e-6) T.push([a, c, d]); } const cap = (r, f) => { const m = r.reduce((s, p) => s.map((v, i) => v + p[i] / r.length), [0, 0, 0]); r.forEach((p, i) => { const q = r[(i + 1) % r.length]; T.push(f ? [m, p, q] : [m, q, p]); }); }; if (close[0]) cap(R[0], false); if (close[1]) cap(R[R.length - 1], true); return T; };
  const circle = (x, y, z, r, n) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 6.28318), y + r * Math.sin((i / n) * 6.28318), z]);
  const shape = {
    // one glazed tile bent along a stretch [from, to] of a line; profile: [out, height] from bottom to top, edges softly rounded
    glaze: (s) => {
      const at = (d) => { let k = 0, L = 0; for (; k + 2 < s.line.length; k++) { L = Math.hypot(s.line[k + 1][0] - s.line[k][0], s.line[k + 1][1] - s.line[k][1]); if (d <= L) break; d -= L; } const [a, b] = [s.line[k], s.line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { p: mix(a, b, d / l), k }; };
      const W = s.to - s.from, e = [0, 0.0012, 0.004, 0.009].map((v) => Math.min(v, W * 0.2)), dip = [0.005, 0.0022, 0.0006, 0], cuts = new Map(); let run = 0;
      for (const [i, v] of e.entries()) { cuts.set(+(s.from + v).toFixed(5), dip[i]); cuts.set(+(s.to - v).toFixed(5), dip[i]); }
      s.line.forEach((q, i) => { if (i) run += Math.hypot(q[0] - s.line[i - 1][0], q[1] - s.line[i - 1][1]); if (run > s.from + e[3] && run < s.to - e[3]) cuts.set(+run.toFixed(5), 0); });
      const D = [...cuts].sort((a, b) => a[0] - b[0]); if (s.lip) { D.unshift([s.from, s.lip]); D.push([s.to, s.lip]); } const n = s.line.length, nrm = (k) => { const [a, b] = [s.line[k], s.line[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
      const out = (d) => { const { p, k } = at(d); let N = nrm(k); for (const j of [k - 1, k + 1]) if (j >= 0 && j < n - 1 && Math.hypot(...sub([...p, 0], [...s.line[Math.max(j, k)], 0])) < 2e-4) { const M = nrm(j), q = 1 + N[0] * M[0] + N[1] * M[1]; N = [(N[0] + M[0]) / q, (N[1] + M[1]) / q]; } return { p, N }; };
      let h = 0; const H = s.profile.map((q, i) => (h += i ? Math.hypot(q[0] - s.profile[i - 1][0], q[1] - s.profile[i - 1][1]) : 0)), c = [s.cell % 4, Math.floor(s.cell / 4)], u = (t) => 0.012 + 0.976 * t;
      const G = D.map(([d, dp]) => { const { p, N } = out(d), t = (d - s.from) / W; return s.profile.map(([o, z], i) => [p[0] + N[0] * (o - dp), p[1] + N[1] * (o - dp), z - (s.lid && i === s.profile.length - 1 ? dp * 0.6 : 0), (c[0] + u(t)) / 4, (c[1] + u(H[i] / h)) / 4]); }), T = [];
      for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < s.profile.length; j++) { const q = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]]; if (len(sub(q[0], q[1])) > 1e-6) T.push([q[0], q[1], q[2]]); if (len(sub(q[2], q[3])) > 1e-6) T.push([q[0], q[2], q[3]]); }
      return T;
    },
    // round log lying along x
    log: (s) => rings([s.at[0], s.at[0] + s.len].map((X) => circle(0, 0, 0, s.r, 11).map(([p, q]) => [X, s.at[1] + p, s.at[2] + q]))),
    cyl: (s) => { const n = s.r > 0.03 ? 28 : 8; return rings([circle(...s.at, s.z0, s.r, n), circle(...s.at, s.z1, s.r1, n)]); },
    ball: (s) => rings(Array.from({ length: 13 }, (_, j) => { const a = -Math.PI / 2 + (Math.PI * j) / 12; return circle(s.at[0], s.at[1], s.at[2] + s.r * Math.sin(a), Math.max(1e-7, s.r * Math.cos(a)), 20); }), [false, false]),
    plate: (s) => { const m = s.outline.reduce((a, p) => [a[0] + p[0] / s.outline.length, a[1] + p[1] / s.outline.length], [0, 0]); return rings(s.layers.map(([d, k]) => s.outline.map((p) => [s.at[0] + m[0] + (p[0] - m[0]) * k, s.at[1] - d, s.at[2] + m[1] + (p[1] - m[1]) * k]))); },
    bar: (s) => { const x = unit(sub(s.b, s.a)), y = Math.abs(x[2]) > 0.95 ? [0, 1, 0] : unit(cross([0, 0, 1], x)), z = cross(x, y), R = [s.a, s.b].map((p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p.map((v, k) => v + (y[k] * i * s.w + z[k] * j * s.h) / 2))); return rings(R); },
    // sheepskin lying on a bench and hanging over its front edge (towards +y); size: [width, length]
    fleece: (s) => {
      const [w, l] = s.size, n = 36, m = 110, R = 0.03, [cx, cy, top] = s.at, G = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m }, (_, j) => {
        const u = i / n, a = (j / m) * 6.28318, c = Math.cos(a), q = Math.sin(a), legs = 1 + 0.07 * Math.cos(4 * a) * -1 + 0.025 * Math.sin(3 * a + 1) + 0.012 * Math.sin(11 * a), k = (legs * u) / Math.pow(c ** 4 + q ** 4, 0.2), x = (c * k * w) / 2, y = (q * k * l) / 2;
        const tuft = 0.007 * Math.sin(x * 190 + 2 * Math.sin(y * 130)) * Math.sin(y * 170 + 2 * Math.sin(x * 110)) + 0.004 * Math.sin(x * 71 + y * 53), h = 0.002 + (0.03 + tuft) * Math.sqrt(1 - u ** 5);
        const d = cy + y - s.edge, t = Math.max(0, Math.min(1.5708, d / R)), far = Math.max(0, d - R * 1.5708); // around the edge, then straight down
        return d <= 0 ? [cx + x, cy + y, top + h] : [cx + x, s.edge + (R + h) * Math.sin(t) - R * 0.2 * (t / 1.5708), top - R + (R + h) * Math.cos(t) - far];
      })), T = [];
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, p = [G[i][j], G[i][k], G[i + 1][k], G[i + 1][j]]; if (i) T.push([p[0], p[2], p[1]]); T.push([p[0], p[3], p[2]]); }
      return T;
    },
    pillow: (s) => { // plump in the middle, pinched at the seam
      const [w, h, d] = s.size, n = 14, G = [1, -1].map((f) => Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, e = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.42), pin = 1 - 0.07 * (u * u * (1 - v * v) + v * v * (1 - u * u)) * 1.2; const wr = 1 + 0.05 * Math.sin(u * 7 + v * 3 + s.at[0] * 9) * e; return [(u * w * pin) / 2, (f * e * d * wr) / 2, ((v * pin + 1) * h) / 2 - 0.04 * h * (1 - u * u) * (v > 0 ? v : 0)]; })));
      const L = (s.lean * Math.PI) / 180, t = (s.turn * Math.PI) / 180, R = ([x, y, z]) => { const y1 = y * Math.cos(L) - z * Math.sin(L), z1 = y * Math.sin(L) + z * Math.cos(L); return [s.at[0] + x * Math.cos(t) - y1 * Math.sin(t), s.at[1] + x * Math.sin(t) + y1 * Math.cos(t), s.at[2] + z1 + Math.abs(Math.sin(L)) * d * 0.4]; }, T = [];
      G.forEach((g, f) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]].map(R); T.push(...(f ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[2], q[1]], [q[0], q[3], q[2]]])); } }); return T; },
  };
  const wool = (n) => new Int16Array(new Uint8Array(Buffer.from(n, 'base64')).buffer), idx = (n) => new Uint16Array(new Uint8Array(Buffer.from(n, 'base64')).buffer);

  // ---- the building
  const lvl = (s) => (s.kind === 'stair' ? 'stairs' : H.walls.find((w) => w.id === s.id)?.level ?? H.openings.find((o) => o.id === s.id)?.level ?? H.rooms.find((r) => r.id === s.id)?.level ?? 'K');
  // measured walls, floors and ceilings do not always meet: push the hidden ends a little into their neighbours, so no gaps show
  const reach = (P, on) => { const n = P.length, E = P.map((a, i) => { const b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], k = on(i) && L > 1e-4 ? 0.022 : 0; return { p: [a[0] + u[1] * k, a[1] - u[0] * k], u, k }; });
    return P.map((q, i) => { const a = E[(i - 1 + n) % n], b = E[i], c = a.u[0] * b.u[1] - a.u[1] * b.u[0]; if (!a.k && !b.k) return q; if (Math.abs(c) < 0.25) return a.k && b.k ? b.p : q; const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / c; return [a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t]; }); };
  const area = (P) => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - a[1] * b[0]; }, 0);
  // thin bands between the floors join the wall they belong to, so tall walls stay in one piece
  const merged = buildSolids(H);
  // measured corners that miss each other by a few millimetres would show as thin bright lines on the wall: join them
  { const spots = [], band = (w) => ['strip', 'ceiling'].includes(w.kind) && w.z1 - w.z0 <= 0.06; for (const w of [...merged.filter((q) => q.kind === 'wall'), ...merged.filter(band)]) { const to = w.poly.map((q) => { const near = spots.find((k) => Math.hypot(k[0] - q[0], k[1] - q[1]) < 0.0036); if (near) return near; spots.push(q); return q; }), keep = to.map((_, i) => i).filter((i) => to[i] !== to[(i + 1) % to.length]), side = w.side; if (keep.length > 2) { w.poly = keep.map((i) => to[i]); w.side = (i) => side(keep[i]); } } }
  for (const w of merged) if (w.kind === 'wall') { const k = JSON.stringify(w.poly); for (let i = merged.length - 1; i >= 0; i--) { const b = merged[i]; if (b === w || !['strip', 'ceiling'].includes(b.kind) || b.z1 - b.z0 > 0.06 || JSON.stringify(b.poly) !== k) continue; if (Math.abs(b.z0 - w.z1) < 1e-6) { w.z1 = b.z1; b.gone = true; } else if (Math.abs(b.z1 - w.z0) < 1e-6) { w.z0 = b.z0; b.gone = true; } } }
  const solids = merged.filter((s) => !s.gone).map((s) => (['wall', 'ceiling', 'floor'].includes(s.kind) && area(s.poly) > 0 ? { ...s, poly: reach(s.poly, (i) => s.side(i) === 'slab') } : s)), glass = [];
  // doors stand in a walnut lining
  const lined = doors.map((d) => { const m = [(d.hinge[0] + d.edge[0]) / 2, (d.hinge[1] + d.edge[1]) / 2]; return H.openings.filter((o) => o.level === d.floor).map((o) => ({ o, q: Math.hypot(o.poly.reduce((s, p) => s + p[0] / o.poly.length, 0) - m[0], o.poly.reduce((s, p) => s + p[1] / o.poly.length, 0) - m[1]) })).sort((a, b) => a.q - b.q)[0].o; });
  const lining = (s, i) => { const a = s.poly[i], b = s.poly[(i + 1) % s.poly.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return lined.some((o) => s.z0 < o.z1 && s.z1 > o.z0 && o.poly.some((p, k) => { const q = o.poly[(k + 1) % o.poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = ((m[0] - p[0]) * (q[0] - p[0]) + (m[1] - p[1]) * (q[1] - p[1])) / L / L; return t > 0 && t < 1 && Math.abs((m[0] - p[0]) * (q[1] - p[1]) - (m[1] - p[1]) * (q[0] - p[0])) / L < 0.03; })); };
  // bits of outer wall that peek into a room by a few millimetres get the wall paint
  const indoors = (s, i) => { const a = s.poly[i], b = s.poly[(i + 1) % s.poly.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return H.rooms.some((r) => r.floor < s.z1 && r.ceil > s.z0 && Array.from({ length: 8 }, (_, k) => [m[0] + 0.05 * Math.cos(k * 0.785), m[1] + 0.05 * Math.sin(k * 0.785)]).some((q) => pointInPoly(r.poly, ...q))); };
  // a door frame sits flat on its wall on both sides, also where the two sides of the wall are not parallel
  for (const o of lined) { const own = solids.filter((s) => s.id === o.id && s.kind === 'joinery'), one = own[0]; if (!one) continue; for (const s of own) solids.splice(solids.indexOf(s), 1);
    const ccw = area(one.poly) > 0, out = area(o.poly) > 0 ? 1 : -1, W = o.poly.map((a, i) => [a, o.poly[(i + 1) % o.poly.length]]).sort((p, q) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) - Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])).slice(0, 2), top = Math.max(...own.map((s) => s.z1)), low = Math.min(...own.map((s) => s.z0));
    for (const [a, b] of W) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1] * out, -t[0] * out], at = (u, d) => [a[0] + t[0] * u + n[0] * d, a[1] + t[1] * u + n[1] * d];
      for (const [u, v, z] of [[-0.07, 0, low], [L, L + 0.07, low], [0, L, top - 0.07]]) { const poly = [at(u, 0), at(v, 0), at(v, 0.016), at(u, 0.016)]; solids.push({ ...one, poly: area(poly) > 0 === ccw ? poly : poly.reverse(), z0: z, z1: top }); } } }
  const walls = solids.filter((s) => s.kind === 'wall'), covers = (s, i) => { const a = s.poly[i], b = s.poly[(i + 1) % s.poly.length]; return walls.filter((w) => w !== s && lvl(w) === lvl(s)).flatMap((w) => (w.poly.some((p, k) => { const q = w.poly[(k + 1) % w.poly.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-4) return false; const t = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], on = (v) => { const u = (v[0] - p[0]) * t[0] + (v[1] - p[1]) * t[1]; return u > -0.002 && u < L + 0.002 && Math.abs((v[0] - p[0]) * t[1] - (v[1] - p[1]) * t[0]) < 0.001; }; return on(a) && on(b) && (b[0] - a[0]) * t[0] + (b[1] - a[1]) * t[1] < 0; }) ? [[w.z0, w.z1]] : [])); };
  // around every window the edges inside, from the wall to the frame, have the finish of the wall they sit in
  for (const o of H.openings) { if (!/window|glassdoor|entrance/.test(o.kind)) continue;
    const ccw = area(o.poly) > 0 ? 1 : -1; let e = null;
    o.poly.forEach((a, i) => { const b = o.poly[(i + 1) % o.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1] * ccw, -t[0] * ccw], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], r = H.rooms.find((q) => q.level === o.level && pointInPoly(q.poly, m[0] + n[0] * 0.06, m[1] + n[1] * 0.06)); if (r && (!e || L > e.L)) e = { a, L, t, n, m, r }; });
    const { a, L, t, n, m, r } = e, mat = H.paint.find((p) => p.level === o.level && p.on.includes(r.id) && m[0] > p.box[0] && m[1] > p.box[1] && m[0] < p.box[2] && m[1] < p.box[3])?.mat ?? finish(`wall:${r.id}`), D = o.win ? o.win.d + 0.0185 : o.kind === 'entrance' ? 0.066 : 0.0845, T = 0.004, at = (u, d) => [a[0] + t[0] * u - n[0] * d, a[1] + t[1] * u - n[1] * d];
    const line = (u0, u1, z0, z1) => { let poly = [at(u0, 0), at(u1, 0), at(u1, D), at(u0, D)]; if (area(poly) < 0) poly = poly.reverse(); prism(o.level, '', { poly, z0, z1, side: () => mat, top: mat, bottom: mat, thin: (_, l) => l < 0.035 }, density, 0, {}); };
    line(0, T, o.z0, o.z1); line(L - T, L, o.z0, o.z1); line(T, L - T, o.z1 - T, o.z1); if (!o.floor && !o.board) line(T, L - T, o.z0, o.z0 + T); }
  for (const s of solids) {
    if (s.kind === 'leaf' && doors.some((d) => d.outside)) continue; // the front door moves, see `doors`
    const room = s.kind === 'floor' || (s.kind === 'ceiling' && H.rooms.some((r) => r.id === s.id)), f = (k) => { const m = finish(k); return m === 'slab' && room ? 'stringer' : m; };
    if (s.kind === 'glass') { glass.push({ level: lvl(s), poly: s.poly, z0: s.z0, z1: s.z1, frost: H.openings.find((o) => o.id === s.id)?.frosted }); continue; }
    const level = lvl(s), out = s.kind !== 'floor' && s.kind !== 'ceiling' && s.poly.every((_, i) => ['exterior', 'slab', 'reveal'].includes(s.side(i))), small = s.kind === 'joinery' || s.kind === 'leaf';
    // parts of the floor build-up that nobody sees
    const doorTop = s.opening && lined.some((o) => o.id === s.opening), t = { ...s, cover: s.kind === 'wall' ? (i) => covers(s, i) : undefined, thin: (i, L) => s.kind === 'wall' && (L < 0.035 || (s.side(i) === 'exterior' && indoors(s, i))), side: (i) => (s.kind === 'wall' && (s.side(i) === 'reveal' || !s.opening) && lining(s, i) ? 'walnut' : s.side(i) === 'exterior' && indoors(s, i) ? 'paint' : f(s.side(i))), top: s.kind === 'floor' || s.kind === 'stair' || small || s.kind === 'fixture' || f(s.top) !== 'stringer' ? f(s.top) : null, bottom: room && s.kind === 'floor' ? (level === 'P' && s.id === 'P5' ? 'stringer' : null) : doorTop && s.bottom === 'reveal' ? 'walnut' : f(s.bottom) };
    const wood = small && !/frame/.test(s.side(0)) || s.kind === 'stair';
    const perSide = (i) => (s.side(i) === 'exterior' && !indoors(s, i) ? 8 : 0), d = level === 'K' ? 14 : out ? 8 : s.kind === 'ceiling' ? Math.min(20, density) : density;
    if (!out && s.poly.some((_, i) => perSide(i))) { // outer walls: coarse outside, fine inside
      prism(level, s.kind === 'ceiling' ? 'c' : '', { ...t, side: (i) => (perSide(i) ? null : t.side(i)) }, d, 0, { off: 0 }); prism(level, s.kind === 'ceiling' ? 'c' : '', { ...t, side: (i) => (perSide(i) ? t.side(i) : null), top: null, bottom: null }, 8, 0, {});
    } else prism(level, s.kind === 'ceiling' ? 'c' : '', t, d, 0, { off: wood ? hash(s.id + s.z0 + s.poly[0][0]) : 0 });
  }
  // skirting boards along the foot of the walls
  if (H.skirting) { const { rooms: R, height, depth: t, mat, skip } = H.skirting, id = names.push('Skirting board') - 1, foot = (s, i) => { const k = s.side(i).split(':'); return k[0] === 'wall' ? R.includes(k[1]) : R.includes({ greenpaint: 'P3', olivepaint: 'P7' }[k[0]]); };
    for (const s of walls) { const level = lvl(s), z = { P: 0, N: 2.645 }[level]; if (z === undefined || s.z0 > z + 0.01 || s.z1 < z + 0.1) continue;
      s.poly.forEach((a, i) => { const m = s.poly.length, b = s.poly[(i + 1) % m], c = s.poly[(i + 2) % m], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01 || !foot(s, i)) return;
        const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]], turn = u[0] * (c[1] - b[1]) - u[1] * (c[0] - b[0]), far = L + (turn > 0.01 && foot(s, (i + 1) % m) ? t : 0), at = (d, o) => [a[0] + u[0] * d + n[0] * o, a[1] + u[1] * d + n[1] * o], N = Math.ceil(far / 0.02), runs = [];
        for (let k = 0; k < N; k++) { const q = at(((k + 0.5) / N) * far, 0), no = skip.some(([l, x0, y0, x1, y1]) => l === level && q[0] > x0 && q[1] > y0 && q[0] < x1 && q[1] < y1), d0 = (k / N) * far, d1 = ((k + 1) / N) * far; if (no) continue; const r = runs.at(-1); if (r && Math.abs(r[1] - d0) < 1e-9) r[1] = d1; else runs.push([d0, d1]); }
        for (const [d0, d1] of runs) { const P = (d, o, up) => [...at(d, o), z + up * height], four = (a, b, c, d) => [[a, b, c], [a, c, d]]; // front, top and both ends; light is kept in the corners, the strip is too thin for the light map
          soup(level, '', mat, [...four(P(d0, t, 0), P(d1, t, 0), P(d1, t, 1), P(d0, t, 1)), ...four(P(d0, t, 1), P(d1, t, 1), P(d1, 0, 1), P(d0, 0, 1)), ...four(P(d1, t, 0), P(d1, 0, 0), P(d1, 0, 1), P(d1, t, 1)), ...four(P(d0, 0, 0), P(d0, t, 0), P(d0, t, 1), P(d0, 0, 1))], id, { fine: 0.12 }); } }); } }
  for (const b of H.beams) soup('stairs', '', b.mat, shape.bar(b), 0, { fine: 0.25 });

  // ---- the pieces
  const fires = [], lights = [], mirrors = [], solidItems = [], F = { P: 0, N: 2.645, K: -2.151 };
  for (const it of items) {
    if (it.hidden) continue;
    optOf = it.option ? options.findIndex((o) => o.id === it.option) + 1 : 0; if (it.option && !optOf) throw new Error(`no option called ${it.option}`); notOf = [it.unless ?? []].flat().reduce((m, k) => { const i = options.findIndex((o) => o.id === k); if (i < 0) throw new Error(`no option called ${k}`); return m | (1 << (i + 1)); }, 0); const s0n = solidItems.length;
    const id = names.push(it.name) - 1, z = F[it.floor] + (it.move?.[2] ?? 0), mv = [it.move?.[0] ?? 0, it.move?.[1] ?? 0], sw = (m) => it.swap?.[m] ?? m, layer = it.ceiling || it.id.startsWith('spots') ? 'c' : ['terrace', 'paving', 'garage', 'balcony'].includes(it.id) ? 'o' : '', lev = it.id === 'spots-basement' ? 'K' : it.floor, outside = ['terrace', 'paving', 'garage', 'balcony'].includes(it.id), parts = []; let B;
    // every part of a piece is an obstacle of its own, so you can walk under beams and between units
    const fresh = () => { B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; parts.push(B); }; fresh();
    const grow = (p) => { for (const k of [0, 1, 2]) { B[k] = Math.min(B[k], p[k]); B[k + 3] = Math.max(B[k + 3], p[k]); } };
    for (const s0 of it.build ?? []) {
      fresh();
      const s = { ...s0, mat: sw(s0.mat) }, sh = (p) => [p[0] + mv[0], p[1] + mv[1], ...p.slice(2)];
      if (s.t === 'box') { s.a = sh(s.a); s.b = sh(s.b); box(lev, layer, s, z, outside ? 8 : density, id); grow([s.a[0], s.a[1], s.a[2] + z]); grow([s.b[0], s.b[1], s.b[2] + z]); if (s.mat === 'strip' && !optOf) lights.push({ type: 'strip', a: [s.a[0], (s.a[1] + s.b[1]) / 2, s.a[2] + z - 0.004], b: [s.b[0], (s.a[1] + s.b[1]) / 2, s.a[2] + z - 0.004] }); }
      else if (s.t === 'prism') { const poly = s.poly.map(sh); prism(lev, layer, { poly, z0: s.z0 + z, z1: s.z1 + z, side: () => s.mat, top: s.mat, bottom: s.mat }, density, id, { round: true, lift: s.lift, grain: s.grain, off: hash(s.z0 + it.id) }); poly.forEach((p) => { grow([...p, s.z0 + z]); grow([...p, s.z1 + z]); }); }
      else {
        const up = (p) => [p[0], p[1], p[2] + z], q = { ...s }; if (s.t === 'bar') { q.a = up(sh(s.a)); q.b = up(sh(s.b)); } else if (s.t === 'glaze') { q.line = s.line.map(sh); q.profile = s.profile.map(([o, h]) => [o, h + z]); } else if (s.t === 'cyl') { q.at = sh(s.at); q.z0 += z; q.z1 += z; } else q.at = up(sh(s.at));
        const T = shape[s.t](q); soup(lev, layer, s.mat, T, id, { grain: it.grain, fine: s.fine ?? (s.t === 'pillow' ? 0.2 : s.t === 'glaze' ? 0.08 : outside ? 1 : 0.16), smooth: s.t === 'pillow' || s.t === 'fleece' ? 0.2 : s.t === 'glaze' ? 0.5 : crease }); T.flat().forEach(grow);
        if (s.light === 'wallstrip') lights.push({ type: 'wallstrip', a: q.a.map((v, k) => (k === 1 ? v + s.face * 0.004 : v)), b: q.b.map((v, k) => (k === 1 ? v + s.face * 0.004 : v)), r: s.face, m: len(sub(q.b, q.a)) });
        if (s.mat === 'bulb' && s.light !== 'none') lights.push(s.t === 'cyl' ? { type: s.light ?? 'spot', at: [...q.at, q.z0 - 0.004], r: s.r } : { type: 'pendant', at: q.at, r: s.r }); if (s.mat === 'globe') lights.push({ type: 'nightglobe', at: q.at, r: s.r, power: s.power });
      }
    }
    if (it.model) {
      fresh();
      const M = models[it.model], a = ((it.turn ?? 0) * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), o = [it.at[0] + mv[0], it.at[1] + mv[1], it.at[2] + z];
      for (const part of M.parts) {
        if (it.drop?.includes(part.mat)) continue;
        const p = wool(part.pos), x = idx(part.idx), v = (i) => { const X = p[i * 3] / 1e4, Y = p[i * 3 + 1] / 1e4; return [o[0] + X * C - Y * S, o[1] + X * S + Y * C, o[2] + p[i * 3 + 2] / 1e4]; }, T = []; for (let i = 0; i < x.length; i += 3) if (!it.cutAbove || [0, 1, 2].every((j) => p[x[i + j] * 3 + 2] / 1e4 < it.cutAbove)) T.push([v(x[i]), v(x[i + 1]), v(x[i + 2])]); if (!T.length) continue;
        // copies made in SketchUp are mirrored inside out now and then: keep faces pointing outwards where that is clear
        soup(lev, layer, sw(part.mat), T, id, { grain: it.grain ?? (part.mat === 'curtain' ? 'z' : undefined), fine: { tv: 0.3, curtains: 0.3, kidbed: 0.25, tub: 0.25, stove: 0.2, piano: 0.16, sofa: 0.17, bed: 0.2, showertray: 0.3, radiator: 0.3 }[it.model] ?? 0.2 }); T.flat().forEach(grow);
        if (part.mat === 'globe') { let l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9]; T.flat().forEach((q) => { l = l.map((w, k) => Math.min(w, q[k])); h = h.map((w, k) => Math.max(w, q[k])); }); lights.push({ type: 'globe', at: l.map((w, k) => (w + h[k]) / 2), r: (h[0] - l[0]) / 2 }); }
      }
    }
    for (const g of it.glass ?? []) glass.push({ level: lev, poly: [[g[0], g[1]], [g[3], g[1]], [g[3], g[4]], [g[0], g[4]]], z0: g[2] + z, z1: g[5] + z });
    if (it.fire) fires.push(it.fire);
    for (const l of it.lights ?? []) { const p = (v) => [v[0] + mv[0], v[1] + mv[1], v[2] + z]; if (l.at) { lights.push({ ...l, at: p(l.at) }); continue; } lights.push({ type: 'wallstrip', a: p(l.a), b: p(l.b), r: l.to, m: len(sub(l.b, l.a)) * (l.strength ?? 1), power: l.power }); }
    if (it.mirror) mirrors.push({ ...it.mirror, at: [it.mirror.at[0] + mv[0], it.mirror.at[1] + mv[1], it.mirror.at[2] + z], level: lev, opt: optOf || undefined });
    if (outside && it.solid !== false) for (const s of it.build.filter((q) => q.t === 'box')) solidItems.push({ id: it.id, box: [...s.a, ...s.b].map((v, k) => (k % 3 === 2 ? v + z : v)) });
    else if (it.solid !== false) { for (const g of it.glass ?? []) parts.push([g[0], g[1], g[2] + z, g[3], g[4], g[5] + z]); for (const b of parts) if (b[3] > b[0] && b[2] < z + 1.6) solidItems.push({ id: it.id, box: b.map((v) => +v.toFixed(3)) }); }
    for (const s of solidItems.slice(s0n)) { if (optOf) s.opt = optOf; if (notOf) s.not = notOf; }
  }
  optOf = notOf = 0;
  // the surface under an option is measured with and without it, which gives its shadow
  const shades = options.flatMap((o, i) => { if (!o.shadow) return []; const [x0, y0, x1, y1, z] = o.shadow, id = charts.length; for (const q of [0, i + 1]) { optOf = q; chart(x1 - x0, y1 - y0, density, (x, y) => [[x0 + (x1 - x0) * x, y0 + (y1 - y0) * y, z + F[o.floor ?? 'P']], [0, 0, 1]]); } optOf = 0; return [{ opt: i + 1, a: id, b: id + 1, box: [x0, y0, x1, y1, z + F[o.floor ?? 'P']], level: o.floor ?? 'P' }]; });
  // ---- doors, drawn closed around their hinge at 0,0,0
  const leaves = doors.map((d, i) => {
    const id = names.push(d.name) - 1, L = Math.hypot(d.edge[0] - d.hinge[0], d.edge[1] - d.hinge[1]); doorOf = i;
    const mat = d.mat ?? 'walnut', grip = d.handle ?? 'black', A = [-0.012, 0.003], B = [L + 0.012, d.h + 0.017];
    if (!d.cutout) box(d.floor, '', { t: 'box', mat, a: [A[0], -0.02, A[1]], b: [B[0], 0.02, B[1]], grain: 'z' }, 0, 6, id);
    else { // a leaf with a glass pane: four fields around the cutout on both faces, its edges, and a narrow bead around the glass
      const O = [[A[0], A[1]], [B[0], A[1]], [B[0], B[1]], [A[0], B[1]]], C = d.cutout, T = 0.025, mc = C.reduce((q, c) => [q[0] + c[0] / 4, q[1] + c[1] / 4], [0, 0]), W = C.map((c) => { const l = Math.hypot(c[0] - mc[0], c[1] - mc[1]); return [c[0] + ((c[0] - mc[0]) / l) * 0.03, c[1] + ((c[1] - mc[1]) / l) * 0.03]; }), V = ([x, z], y) => [x, y, z], q4 = (a, b, c, e) => [[a, b, c], [a, c, e]], F = [], bead = [];
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; F.push(...q4(V(O[k], -T), V(O[j], -T), V(C[j], -T), V(C[k], -T)), ...q4(V(O[j], T), V(O[k], T), V(C[k], T), V(C[j], T)), ...q4(V(C[k], -T), V(C[j], -T), V(C[j], T), V(C[k], T)), ...q4(V(O[k], T), V(O[j], T), V(O[j], -T), V(O[k], -T)));
        const R = T + 0.006; bead.push(...q4(V(W[k], -R), V(W[j], -R), V(C[j], -R), V(C[k], -R)), ...q4(V(W[j], R), V(W[k], R), V(C[k], R), V(C[j], R)), ...q4(V(W[k], -T), V(W[j], -T), V(W[j], -R), V(W[k], -R)), ...q4(V(W[k], R), V(W[j], R), V(W[j], T), V(W[k], T)), ...q4(V(C[k], -R), V(C[j], -R), V(C[j], -T), V(C[k], -T)), ...q4(V(C[k], T), V(C[j], T), V(C[j], R), V(C[k], R))); }
      soup(d.floor, '', mat, F, id, { fine: 0.12 }); soup(d.floor, '', mat, bead, id, { fine: 0.12 }); glass.push({ level: d.floor, door: i, shape: C }); }
    for (const s of [-1, 1]) { soup(d.floor, '', grip, shape.bar({ a: [L - 0.06, s * 0.02, 1.02], b: [L - 0.06, s * 0.06, 1.02], w: 0.016, h: 0.016 }), id); soup(d.floor, '', grip, shape.bar({ a: [L - 0.05, s * 0.06, 1.02], b: [L - 0.18, s * 0.06, 1.02], w: 0.014, h: 0.018 }), id); }
    doorOf = -1; return { ...d, z: F[d.floor], angle: Math.atan2(d.edge[1] - d.hinge[1], d.edge[0] - d.hinge[0]), L };
  });
  // window openings let the sky in
  const portals = H.openings.filter((o) => /window|glassdoor/.test(o.kind)).map((o) => {
    const R = H.rooms.filter((r) => r.level === o.level), inn = (p) => R.some((r) => pointInPoly(r.poly, p[0], p[1])), P = o.poly; let e = null;
    P.forEach((a, i) => { const b = P[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (inn([m[0] + n[0] * 0.06, m[1] + n[1] * 0.06]) && (!e || L > e.L)) e = { L, a, b, n }; });
    const s = -0.31; return { p: [e.a[0] + e.n[0] * s, e.a[1] + e.n[1] * s, o.z0], u: [e.b[0] - e.a[0], e.b[1] - e.a[1], 0], v: [0, 0, o.z1 - o.z0], n: [-e.n[0], -e.n[1], 0], id: o.id };
  });
  for (const d of leaves) if (d.cutout) { const X = d.cutout.map((c) => c[0]), Z = d.cutout.map((c) => c[1]), x0 = Math.min(...X), z0 = Math.min(...Z), c = Math.cos(d.angle), s = Math.sin(d.angle); portals.push({ p: [d.hinge[0] + c * x0 - s * 0.05, d.hinge[1] + s * x0 + c * 0.05, d.z + z0], u: [c * (Math.max(...X) - x0), s * (Math.max(...X) - x0), 0], v: [0, 0, Math.max(...Z) - z0], n: [s, -c, 0], id: d.id }); }
  return { H, chunks: [...chunks.values()], charts, names, lights, fires, mirrors, glass, solidItems, doors: leaves, portals, shades, options };
}
