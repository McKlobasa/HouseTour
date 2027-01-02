// Everything that stands, hangs or is built into the new house. One entry per piece, so each can be moved, swapped, recoloured or removed.
//   floor: 'P' ground, 'N' upper or 'K' basement (heights are measured from that floor)   move: [dx, dy, dz] shifts a piece   hidden: true takes it out
//   model: a piece from models.json, at [x, y, height], turn in degrees     swap: { olive: 'rust' } changes a finish of one piece
//   build: boxes and simple shapes in house metres     solid: false lets you walk through it
// After a change: npm run new
const box = (mat, x0, y0, z0, x1, y1, z1, o = {}) => ({ t: 'box', mat, a: [x0, y0, z0], b: [x1, y1, z1], ...o });
const slab = (mat, poly, z0, z1, o = {}) => ({ t: 'prism', mat, poly, z0, z1, ...o });
const bar = (mat, a, b, w = 0.03, h = w) => ({ t: 'bar', mat, a, b, w, h });
const cyl = (mat, x, y, z0, z1, r, r1 = r) => ({ t: 'cyl', mat, at: [x, y], z0, z1, r, r1 });
const ball = (mat, x, y, z, r) => ({ t: 'ball', mat, at: [x, y, z], r });
const pillow = (mat, x, y, z, w, h, d, lean = 0, turn = 0) => ({ t: 'pillow', mat, at: [x, y, z], size: [w, h, d], lean, turn });
/** flat shape standing against a wall: outline [x, height] around the middle, layers [distance from the wall, scale] towards the room (-y) */
const plate = (mat, x, y, z, outline, layers, o = {}) => ({ t: 'plate', mat, at: [x, y, z], outline, layers, ...o });
/** A cupboard with n doors (rows high) on its front side: 'x+', 'x-', 'y+' or 'y-'. open: height where the inside stops, to leave room for a sink. */
const cupboard = (mat, [x0, y0, z0, x1, y1, z1], front, n = 1, rows = 1, o = {}) => {
  const ax = front[0] === 'x' ? 0 : 1, s = front[1] === '+' ? 1 : -1, t = 0.02, g = 0.0018, a = [x0, y0], b = [x1, y1], out = [], c0 = [...a], c1 = [...b];
  if (s > 0) c1[ax] -= t; else c0[ax] += t;
  out.push(box('gap', c0[0] + 0.004, c0[1] + 0.004, z0 + 0.004, c1[0] - 0.004, c1[1] - 0.004, (o.open ?? z1) - 0.004, { bevel: 0 }));
  const k = 1 - ax, L = b[k] - a[k], side = 0.018, put = (p, q, zz0, zz1, d0, d1, opt) => { const A = [0, 0], B = [0, 0]; A[k] = p; B[k] = q; A[ax] = d0; B[ax] = d1; out.push(box(mat, A[0], A[1], zz0, B[0], B[1], zz1, opt)); };
  const fr = s > 0 ? [b[ax] - t + 0.001, b[ax]] : [a[ax], a[ax] + t - 0.001];
  put(a[k], a[k] + side, z0, z1, c0[ax], c1[ax]); put(b[k] - side, b[k], z0, z1, c0[ax], c1[ax]); if (!o.open) put(a[k], b[k], z1 - side, z1, c0[ax], c1[ax]); if (z0 > 0.2) put(a[k], b[k], z0, z0 + side, c0[ax], c1[ax]);
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) put(a[k] + (L * i) / n + g, a[k] + (L * (i + 1)) / n - g, z0 + ((z1 - z0) * j) / rows + g, z0 + ((z1 - z0) * (j + 1)) / rows - g, fr[0], fr[1], { grain: o.grain ?? 'z', bevel: 0.0025 });
  return out;
};
const arc = (cx, cy, r, a0, a1, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
// Height of the kitchen worktop. Units, oven, sink and everything standing on it follow.
const TOP = 0.9, LIFT = TOP - 0.812, lift = (parts) => parts.map((p) => ({ ...p, ...(p.a && { a: [p.a[0], p.a[1], p.a[2] + LIFT], b: [p.b[0], p.b[1], p.b[2] + LIFT] }), ...(p.z0 !== undefined && { z0: p.z0 + LIFT, z1: p.z1 + LIFT }) }));
const disc = (r, n = 48) => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI)]);
/** rectangle with round corners, seen from above */
const rounded = (x0, y0, x1, y1, r) => [...arc(x1 - r, y0 + r, r, -90, 0, 6), ...arc(x1 - r, y1 - r, r, 0, 90, 6), ...arc(x0 + r, y1 - r, r, 90, 180, 6), ...arc(x0 + r, y0 + r, r, 180, 270, 6)];
const chair = (n, x, y, turn) => ({ id: `chair-${n}`, name: 'Dining chair', floor: 'P', model: 'chair', at: [x, y, 0], turn });
const lamp = (n, x) => ({ id: `pendant-${n}`, name: 'Pendant lamp', floor: 'P', solid: false, model: 'pendant', at: [x, 1.305, 1.602], build: [cyl('black', x, 1.305, 2.25, 2.43, 0.003), cyl('black', x, 1.305, 2.425, 2.445, 0.05), { ...cyl('bulb', x, 1.305, 1.597, 1.601, 0.036), light: 'pendant' }] });
/** Resonator parlor guitar with a full metal body, hanging on the wall; proportions from the user's picture. x: middle, y: wall, z: lower end. */
const resonator = (x, y, z) => {
  const K = [[0, 0], [0.05, 0.002], [0.103, 0.021], [0.139, 0.066], [0.1525, 0.121], [0.143, 0.18], [0.114, 0.238], [0.0985, 0.285], [0.102, 0.331], [0.112, 0.379], [0.105, 0.42], [0.079, 0.45], [0.04, 0.465], [0, 0.468]], half = [];
  for (let i = 0; i + 1 < K.length; i++) { const P = [K[i - 1] ?? [-K[1][0], K[1][1]], K[i], K[i + 1], K[i + 2] ?? [-K[i][0], K[i][1]]]; for (let k = 0; k < 4; k++) { const t = k / 4; half.push([0, 1].map((c) => 0.5 * (2 * P[1][c] + (P[2][c] - P[0][c]) * t + (2 * P[0][c] - 5 * P[1][c] + 4 * P[2][c] - P[3][c]) * t * t + (3 * P[1][c] - P[0][c] - 3 * P[2][c] + P[3][c]) * t ** 3))); } }
  const body = [...half, [0, 0.468], ...half.slice(1).reverse().map(([a, b]) => [-a, b])].map(([a, b]) => [a, b - 0.2]), round = (r, n = 40) => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * 6.28318), r * Math.sin((i / n) * 6.28318)]);
  const quad = (w0, w1, h) => [[-w0, 0], [w0, 0], [w1, h], [-w1, h]], F = 0.1, at = (u, w) => [x + u, y, z + w], P = (mat, u, w, o, l, opt) => plate(mat, ...at(u, w), o, l, opt), line = (mat, u0, w0, u1, w1, d, t, h = t) => bar(mat, [x + u0, y - d, z + w0], [x + u1, y - d, z + w1], t, h), cone = 0.142, nut = 0.785;
  const hole = (u, w, r, n = 8) => P('gap', u, w, round(r, n), [[F + 0.0055, 1], [F + 0.0064, 1]]), holes = [];
  // cover plate: seven groups of small holes in a fan and a wide one at the bottom
  for (let g = -3; g <= 3; g++) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.abs(i) + Math.max(0, -j) < 3) { const a = 1.5708 - g * 0.7 + (i * 0.0088 * (1 + j * 0.12)) / 0.09, r = 0.09 + j * 0.0086; holes.push(hole(r * Math.cos(a), cone + r * Math.sin(a), 0.003)); }
  for (let j = 0; j < 3; j++) for (let i = -5 + j; i <= 5 - j; i++) { const r = 0.098 - j * 0.0088, a = -1.5708 + (i * 0.0092) / r; holes.push(hole(r * Math.cos(a), cone + r * Math.sin(a), 0.003)); }
  // f-shaped sound hole: middle line with half widths, and a round end on both sides
  const f = [[0.046, 0.417, 0.001], [0.0545, 0.4215, 0.002], [0.062, 0.415, 0.0036], [0.0635, 0.399, 0.0045], [0.0605, 0.38, 0.005], [0.0575, 0.361, 0.0048], [0.0585, 0.344, 0.0042], [0.0655, 0.332, 0.0028], [0.0735, 0.333, 0.001]];
  const side = (s) => f.map(([u, w, t], i) => { const a = f[Math.max(0, i - 1)], b = f[Math.min(f.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [u - (s * t * (b[1] - a[1])) / l, w + (s * t * (b[0] - a[0])) / l]; }), fHole = [...side(1), ...side(-1).reverse()];
  const ccw = (q) => (q.reduce((m, p, i) => { const n = q[(i + 1) % q.length]; return m + p[0] * n[1] - n[0] * p[1]; }, 0) > 0 ? q : [...q].reverse()), frets = Array.from({ length: 18 }, (_, i) => nut - 0.63 * (1 - 2 ** (-(i + 1) / 12)));
  return [
    P('nickel', 0, 0.2, body, [[0.024, 0.975], [0.028, 1], [F - 0.004, 1], [F, 0.975]], { fine: 0.045 }), P('nickel', 0, 0.2, body, [[0.03, 1.012], [0.034, 1.012]]), P('nickel', 0, 0.2, body, [[F - 0.01, 1.012], [F - 0.006, 1.012]]),
    P('nickel', 0, cone, round(0.128, 56), [[F - 0.001, 1], [F + 0.003, 0.99], [F + 0.0045, 0.95], [F + 0.005, 0.4]], { fine: 0.05 }), ...holes,
    // raised ribs, bridge cover with its dark opening, tailpiece
    ...[[1, 0.45], [-1, 0.45], [1, -0.75], [-1, -0.75]].map(([s, a]) => line('nickel', s * 0.036 * Math.cos(a), cone + 0.036 * Math.sin(a), s * 0.118 * Math.cos(a), cone + 0.118 * Math.sin(a), F + 0.0055, 0.006, 0.004)),
    P('gap', 0, cone + 0.012, round(0.034), [[F + 0.004, 1], [F + 0.0072, 1]]), P('nickel', 0, cone - 0.022, rounded(-0.042, 0, 0.042, 0.036, 0.008), [[F + 0.004, 1], [F + 0.016, 0.97], [F + 0.019, 0.9]]), P('nickel', 0, 0.002, ccw([[0.008, 0], [0.011, 0.03], [0.034, 0.048], [0.034, 0.056], [-0.034, 0.056], [-0.034, 0.048], [-0.011, 0.03], [-0.008, 0]]), [[F, 1], [F + 0.009, 0.97]]),
    ...[-1, 1].flatMap((s) => [P('gap', 0, 0, ccw(fHole.map(([u, w]) => [s * u, w])), [[F - 0.002, 1], [F + 0.0012, 1]]), ...[[0.046, 0.4145, 0.0062], [0.0745, 0.3345, 0.0062], [0.05, 0.38, 0.0024], [0.07, 0.38, 0.0024]].map(([u, w, r]) => P('gap', s * u, w, round(r, 16), [[F - 0.002, 1], [F + 0.0012, 1]]))]),
    // neck, frets, strings
    P('piano', 0, 0.46, quad(0.026, 0.0225, nut - 0.46), [[F - 0.026, 0.45], [F - 0.018, 0.85], [F - 0.002, 1], [F + 0.004, 1]]), P('ebony', 0, 0.342, quad(0.028, 0.0225, nut - 0.342), [[F + 0.002, 1], [F + 0.009, 1]]),
    ...frets.map((w) => { const h = 0.028 - (0.0055 * (w - 0.342)) / (nut - 0.342); return line('nickel', -h, w, h, w, F + 0.0095, 0.002, 0.002); }), ...[[5, 0], [7, 0], [9, 0], [12, 0], [15, -0.008], [15, 0.008]].map(([n, u]) => P('keys', u, (frets[n - 1] + frets[n - 2]) / 2, round(0.0032, 10), [[F + 0.008, 1], [F + 0.0096, 1]])), line('keys', -0.0225, nut, 0.0225, nut, F + 0.009, 0.005, 0.008),
    ...[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].flatMap((i) => [line('nickel', i * 0.0098, cone + 0.012, i * 0.0072, nut, F + 0.017, 0.0013), line('nickel', i * 0.0085, 0.05, i * 0.0098, cone - 0.02, F + 0.012, 0.0013), line('nickel', i * 0.0072, nut, Math.sign(i) * 0.016, nut + [0.112, 0.084, 0.05][Math.floor(Math.abs(i))], F + 0.006, 0.0011)]),
    // black head with a pointed top and three tuners on each side, and the hook it hangs on
    P('ebony', 0, nut, ccw([[-0.024, 0], [0.024, 0], [0.029, 0.03], [0.037, 0.105], [0.046, 0.138], [0.043, 0.147], [0.027, 0.15], [0.013, 0.16], [0, 0.168], [-0.013, 0.16], [-0.027, 0.15], [-0.043, 0.147], [-0.046, 0.138], [-0.037, 0.105], [-0.029, 0.03]]), [[F - 0.016, 0.97], [F - 0.013, 1], [F + 0.002, 1]]),
    ...[-1, 1].flatMap((s) => [0.05, 0.084, 0.112].flatMap((w) => [P('nickel', s * 0.016, nut + w, round(0.0048, 12), [[F, 1], [F + 0.009, 0.8]]), line('nickel', s * 0.028, nut + w, s * 0.043, nut + w, F - 0.007, 0.005), P('black', s * 0.049, nut + w, round(0.0085, 14), [[F - 0.011, 0.8], [F - 0.009, 1], [F - 0.005, 1], [F - 0.003, 0.8]])])),
    P('walnut', 0, nut + 0.015, round(0.03, 24), [[0, 1], [0.014, 1], [0.018, 0.9]]), ...[-1, 1].map((s) => bar('black', [x + s * 0.027, y - 0.01, z + nut - 0.008], [x + s * 0.027, y - F - 0.012, z + nut - 0.004], 0.008)),
  ];
};
/** The old kitchen stove as it stands, measured in the laser scan: fire tower to the east, warm bench to the west, front towards +y. */
const tiledStove = () => {
  const back = 4.34, out = []; let n = 0; const cell = () => (n++ * 7 + Math.floor(n / 16) * 3) % 16;
  // outline from the wall around the front and back to the wall, seen from above against the clock
  const around = (w, e, y, R) => [[e, back], ...arc(e - R, y - R, R, 0, 90, 10), ...arc(w + R, y - R, R, 90, 180, 10), [w, back]];
  const long = (L) => L.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0), 0);
  const soft = (z0, z1) => [[-0.005, z0], [-0.0022, z0 + 0.0012], [-0.0006, z0 + 0.004], [0, z0 + 0.009], [0, z1 - 0.009], [-0.0006, z1 - 0.004], [-0.0022, z1 - 0.0012], [-0.005, z1]];
  const nose = (z0, z1, inn) => [[-0.05, z0], [-0.011, z0], [-0.003, z0 + 0.003], [0, z0 + 0.011], [0, z1 - 0.018], [-0.002, z1 - 0.01], [-0.007, z1 - 0.004], [-0.016, z1], [-inn, z1]], J = 0.0013;
  const tile = (line, from, to, profile, o) => out.push({ t: 'glaze', mat: 'glaze', line, from: from + J, to: to - J, profile, cell: cell(), ...o });
  const ledge = (L, cuts, z0, z1, inn) => { const all = [0, ...cuts, long(L)]; for (let i = 0; i + 1 < all.length; i++) tile(L, all[i], all[i + 1], nose(z0, z1, inn), { lid: true }); };
  /** a row of tiles along a straight line; cuts in metres from its start */
  const row = (line, cuts, z0, z1) => { for (let i = 0; i + 1 < cuts.length; i++) tile(line, cuts[i], cuts[i + 1], soft(z0 + J, z1 - J)); };
  const corner = (cx, cy, R, a, z0, z1) => { const L = arc(cx, cy, R, a, a + 90, 10); tile(L, 0, long(L), soft(z0 + J, z1 - J), { lip: 0.024 }); };
  const core = (w, e, y, z0, z1) => out.push(slab('grout', around(w + 0.002, e - 0.002, y - 0.002, 0.1), z0, z1, { lift: 0.006 }));
  const tops = (x0, x1, y0, y1, nx, ny, z) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push(box('glaze', x0 + ((x1 - x0) * i) / nx + J, y0 + ((y1 - y0) * j) / ny + J, z - 0.02, x0 + ((x1 - x0) * (i + 1)) / nx - J, y0 + ((y1 - y0) * (j + 1)) / ny - J, z, { cell: cell(), bevel: 0.003 })); };
  const W = 1.7425, E = 3.115, F = 5.0475;
  // foot, lower ledge, ash band, bench ledge
  for (const [z0, z1, ash] of [[0, 0.155], [0.2225, 0.3825, true]]) {
    core(W + 0.045, E - 0.045, 5.005, z0, z1); corner(E - 0.13, 4.92, 0.1, 0, z0, z1); corner(W + 0.13, 4.92, 0.1, 90, z0, z1);
    const f = E - 0.13 - (W + 0.13); row([[E - 0.13, 5.005], [W + 0.13, 5.005]], ash ? [0, 0.02, 0.36, 0.445, 0.76, f] : [0, 0.14, 0.44, 0.76, f], z0, z1);
    row([[E - 0.045, back], [E - 0.045, 4.92]], ash ? [0, 0.27, 0.58] : [0, 0.12, 0.43, 0.58], z0, z1); row([[W + 0.045, 4.92], [W + 0.045, back]], ash ? [0, 0.31, 0.58] : [0, 0.15, 0.46, 0.58], z0, z1);
  }
  const low = around(W, E, F, 0.125), side = F - 0.125 - back, bend = 0.1963, front = E - W - 0.25;
  ledge(low, [0.33, side + bend + 0.06, side + bend + 0.4, side + bend + 0.73, side + bend + front - 0.04, side + bend * 2 + front + 0.24], 0.155, 0.2225, 0.06);
  ledge(low, [0.24, side + bend + 0.03, side + bend + 0.37, side + bend + 0.7, side + bend + front - 0.09, side + bend * 2 + front + 0.2], 0.3825, 0.445, 0.125);
  tops(W + 0.125, 2.285, back, F - 0.125, 2, 2, 0.4445); out.push(slab('grout', [[W + 0.06, back], [2.3, back], [2.3, F - 0.07], [W + 0.06, F - 0.07]], 0.39, 0.4425, { lift: 0.008 }));
  // tower: six rows between tall rounded corners that stand a little proud
  const w = 2.2775, e = 3.07, y = 5.0125, z = (k) => 0.445 + k * 0.1571, H = 1.3875;
  core(w, e, y, 0.43, H); for (const k of [0, 2, 4]) { corner(2.99, 4.93, 0.1, 0, z(k), z(k + 2)); corner(2.36, 4.93, 0.1, 90, z(k), z(k + 2)); }
  const face = [[2.99, y], [2.36, y]], west = [[w, 4.93], [w, back]], east = [[e, back], [e, 4.93]];
  for (let k = 0; k < 6; k++) {
    if (k > 1) row(face, k % 2 ? [0, 0.315, 0.63] : [0, 0.1575, 0.4725, 0.63], z(k), z(k + 1));
    row(west, k % 2 ? [0, 0.16, 0.475, 0.59] : [0, 0.315, 0.59], z(k), z(k + 1)); row(east, k % 2 ? [0, 0.115, 0.43, 0.59] : [0, 0.275, 0.59], z(k), z(k + 1));
  }
  row(face, [0, 0.03], z(0), z(1)); row(face, [0, 0.03], z(1), z(2)); row(face, [0.03, 0.17, 0.27, 0.38], 0.722, z(2)); row(face, [0.38, 0.63], z(0), z(1)); row(face, [0.38, 0.63], z(1), z(2));
  // cornice
  const top = around(2.2375, 3.1125, 5.043, 0.115), s = 5.043 - 0.115 - back, b = 0.1806, f = 0.645;
  ledge(top, [0.27, s + b + 0.1, s + b + 0.42, s + b * 2 + f + 0.05, s + b * 2 + f + 0.33], H, 1.462, 0.115); tops(2.3525, 2.9975, back, 4.928, 3, 2, 1.4615); out.push(slab('grout', [[2.29, back], [3.06, back], [3.06, 4.98], [2.29, 4.98]], 1.38, 1.4595, { lift: 0.008 }));
  // steel doors for fire and ash: frame, leaf, strap with a star knob, catch and hinges
  const door = (x0, x1, z0, z1, y, m) => {
    const lx0 = x0 + 0.032, lx1 = x1 - 0.026, lz0 = z0 + m, lz1 = z1 - m, zs = lz0 + (lz1 - lz0) * 0.42, xk = (lx0 + lx1) / 2 + 0.005, st = (...a) => box('steel', ...a);
    out.push(st(x0, y - 0.01, z0, x1, y + 0.012, z1, { bevel: 0.002 }), box('gap', lx0 - 0.003, y + 0.01, lz0 - 0.003, lx1 + 0.003, y + 0.0128, lz1 + 0.003, { bevel: 0 }), st(lx0, y + 0.012, lz0, lx1, y + 0.024, lz1, { bevel: 0.005 }));
    out.push(st(x0 + 0.004, y + 0.034, zs - 0.009, x1 - 0.012, y + 0.04, zs + 0.009, { bevel: 0.002 }), st(x0 + 0.03, y + 0.01, zs - 0.012, x0 + 0.046, y + 0.052, zs + 0.028, { bevel: 0.003 }), st(x1 - 0.024, y + 0.01, zs - 0.012, x1 - 0.012, y + 0.04, zs + 0.012, { bevel: 0.002 }));
    out.push(cyl('steel', x0 + 0.006, y + 0.045, zs - 0.026, zs + 0.012, 0.0085), cyl('steel', x1 - 0.018, y + 0.032, zs - 0.018, zs + 0.018, 0.006)); for (const h of [lz0 + 0.008, lz1 - 0.022]) out.push(cyl('steel', x1 - 0.016, y + 0.02, h, h + 0.016, 0.006));
    const star = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 6.28318, q = 0.0195 + 0.0035 * Math.cos(a * 5); return [q * Math.cos(a), q * Math.sin(a)]; }), dot = Array.from({ length: 16 }, (_, i) => [0.008 * Math.cos((i / 16) * 6.28318), 0.008 * Math.sin((i / 16) * 6.28318)]);
    // plates look towards -y, so the knob is laid out from its front face backwards
    out.push(plate('steel', xk, y + 0.075, zs - 0.012, dot, [[0.0, 0.7], [0.002, 1], [0.036, 1]]), plate('steel', xk, y + 0.071, zs - 0.012, star, [[0, 0.8], [0.004, 0.98], [0.013, 1], [0.018, 0.8]]));
  };
  door(2.6125, 2.9575, 0.449, 0.72, y, 0.024); door(2.63, 2.96, 0.231, 0.376, 5.005, 0.02);
  return out;
};
/** LED strip in a slim holder on a wall, from a to b. face: 1 when the room lies towards +y, -1 towards -y. */
const ledStrip = (a, b, face) => { const at = (p, d, up = 0) => [p[0], p[1] + face * d, p[2] + up]; return [bar('white', at(a, 0.005), at(b, 0.005), 0.012, 0.022), { ...bar('strip', at(a, 0.012), at(b, 0.012), 0.004, 0.014), light: 'wallstrip', face }]; };
// ---- layered light. `to` is where a strip shines: 'up', 'down', or away from its wall and a little down: 'x+', 'x-', 'y+', 'y-'
const shine = { up: 3, down: -3, 'y+': 1, 'y-': -1, 'x+': 2, 'x-': -2 };
/** Hidden LED strip from a to b in a slim black profile. strength: 1 is normal. */
const wash = (a, b, to, strength = 1) => { const k = to === 'up' ? -1 : 1, up = (p, d) => [p[0], p[1], p[2] + d * k]; return { build: [bar('black', up(a, 0.008), up(b, 0.008), 0.02, 0.012), bar('strip', a, b, 0.012, 0.005)], lights: [{ a: up(a, -0.006), b: up(b, -0.006), to: shine[to], strength }] }; };
const washes = (id, name, floor, list, o = {}) => { const w = list.map((q) => wash(...q)); return { id, name, floor, solid: false, ceiling: true, build: w.flatMap((q) => q.build), lights: w.flatMap((q) => q.lights), ...o }; };
/** Wall lamp that shines up and down. x, y: point on the wall, to: side of the room */
const sconce = (id, floor, x, y, to, z = 1.72) => { const s = to[1] === '+' ? 1 : -1, X = to[0] === 'x', at = (d, h) => [x + (X ? s * d : 0), y + (X ? 0 : s * d), h], [cx, cy] = at(0.06, 0), tip = (h, d) => ({ a: [cx - (X ? 0 : 0.02), cy - (X ? 0.02 : 0), h], b: [cx + (X ? 0 : 0.02), cy + (X ? 0.02 : 0), h], to: shine[d], power: 1.5 });
  return { id, name: 'Wall lamp, up and down', floor, solid: false, build: [cyl('brass', cx, cy, z - 0.09, z + 0.09, 0.036), bar('brass', at(-0.002, z), at(0.05, z), 0.03, 0.05), { ...cyl('bulb', cx, cy, z + 0.0905, z + 0.0925, 0.03), light: 'none' }, { ...cyl('bulb', cx, cy, z - 0.0925, z - 0.0905, 0.03), light: 'none' }], lights: [tip(z + 0.098, 'up'), tip(z - 0.098, 'down')] }; };
/** Brass picture light along a wall in x; y: wall, side: where the room is */
const pictureLight = (id, x0, x1, y, z, side) => { const Y = y + side * 0.13, m = (x0 + x1) / 2; return { id, name: 'Picture light', floor: 'P', solid: false, build: [bar('brass', [x0, Y, z], [x1, Y, z], 0.022, 0.022), bar('strip', [x0 + 0.01, Y - side * 0.004, z - 0.0125], [x1 - 0.01, Y - side * 0.004, z - 0.0125], 0.012, 0.003), ...[-0.12, 0.12].map((d) => bar('brass', [m + d, y, z + 0.03], [m + d, Y, z + 0.005], 0.009))], lights: [{ a: [x0, Y, z - 0.016], b: [x1, Y, z - 0.016], to: side > 0 ? -1 : 1, power: 2.2 }] }; };
const nightstand = (n, x) => ({ id: `nightstand-${n}`, name: 'Nightstand', floor: 'N', model: 'nightstand', at: [x, 0.262, 0], build: [cyl('black', x, 0.2, 0.655, 0.67, 0.055), cyl('black', x, 0.2, 0.67, 0.74, 0.008), ball('globe', x, 0.2, 0.80, 0.075)] });
/** Washing machine or dryer, front towards y+. x, y: back left corner, z: what it stands on. */
const laundryMachine = (x, y, z, dryer) => { const f = y + 0.6, c = x + 0.299, h = z + 0.43; return [
  box('white', x, y, z + 0.012, x + 0.598, f, z + 0.848, { bevel: 0.008 }), ...[[0.06, 0.06], [0.54, 0.06], [0.06, 0.54], [0.54, 0.54]].map(([a, b]) => cyl('black', x + a, y + b, z, z + 0.014, 0.02)),
  box('gap', x + 0.012, f - 0.001, z + 0.718, x + 0.586, f + 0.0006, z + 0.7205, { bevel: 0 }), box('screen', x + 0.36, f - 0.001, z + 0.755, x + 0.56, f + 0.002, z + 0.81, { bevel: 0 }),
  plate('steel', x + 0.29, f, z + 0.782, disc(0.027, 28), [[-0.02, 0.94], [-0.018, 1], [0, 1]]), ...(dryer ? [] : [box('gap', x + 0.02, f - 0.001, z + 0.745, x + 0.2, f + 0.0006, z + 0.747, { bevel: 0 })]),
  plate(dryer ? 'white' : 'nickel', c, f, h, disc(0.2), [[-0.026, 0.97], [-0.02, 1], [0, 1]]), plate('fireglass', c, f + 0.02, h, disc(0.15), [[-0.012, 0.96], [-0.006, 1], [0, 1]]), bar('steel', [c + 0.172, f + 0.03, h - 0.05], [c + 0.172, f + 0.03, h + 0.05], 0.014),
  ...(dryer ? [0, 1, 2, 3].map((i) => box('gap', x + 0.05, f - 0.001, z + 0.06 + i * 0.016, x + 0.3, f + 0.0006, z + 0.067 + i * 0.016, { bevel: 0 })) : [box('gap', x + 0.44, f - 0.001, z + 0.05, x + 0.56, f + 0.0006, z + 0.052, { bevel: 0 })]),
]; };
/** Drying rack, 1.45 m long. x, y: middle. hang: [place along it, width, length, finish] of what hangs on it. */
const dryingRack = (x, y, hang) => { const L = 0.725, W = 0.28, z = 0.96; return [
  ...[-1, 1].flatMap((s) => [bar('white', [x - L, y + s * W, z], [x + L, y + s * W, z], 0.018), bar('white', [x + s * L, y - W, z], [x + s * L, y + W, z], 0.018), bar('white', [x + s * 0.6, y - 0.26, 0.01], [x + s * 0.6, y + 0.26, z - 0.01], 0.018), bar('white', [x + s * 0.57, y + 0.26, 0.01], [x + s * 0.57, y - 0.26, z - 0.01], 0.018), bar('white', [x - 0.6, y + s * 0.26, 0.012], [x + 0.6, y + s * 0.26, 0.012], 0.016)]),
  ...Array.from({ length: 9 }, (_, i) => bar('white', [x - L, y - 0.224 + i * 0.056, z], [x + L, y - 0.224 + i * 0.056, z], 0.006)),
  ...hang.flatMap(([p, w, l, m, row]) => { const Y = y - 0.224 + row * 0.056, a = x - L + p; return [box(m, a, Y - 0.011, z - l, a + w, Y - 0.005, z + 0.005, { grain: 'z', bevel: 0.002 }), box(m, a, Y + 0.005, z - l * 0.9, a + w, Y + 0.011, z + 0.005, { grain: 'z', bevel: 0.002 }), box(m, a, Y - 0.011, z + 0.003, a + w, Y + 0.011, z + 0.009, { bevel: 0.002 })]; }),
]; };
/** LED batten under the basement ceiling, along x */
const batten = (x0, x1, y) => [box('white', x0, y - 0.03, 1.985, x1, y + 0.03, 2.018, { bevel: 0.003 }), box('strip', x0 + 0.02, y - 0.018, 1.979, x1 - 0.02, y + 0.018, 1.986, { bevel: 0 })];
const spots = (id, floor, z, list) => ({ id, name: 'Ceiling spots', floor, solid: false, build: list.flatMap(([x, y]) => [cyl('black', x, y, z - 0.012, z, 0.05), cyl('bulb', x, y, z - 0.0145, z - 0.0125, 0.035)]) });
const tvShape = [[0.0, 3.86], [0.0, 3.43], [3.38, 3.43], ...arc(3.38, 3.83, 0.4, -90, 0), [3.78, 3.9], [3.46, 3.894], [2.2731, 3.8782], [1.786, 3.858]];

// ---- oven at counter height: two places besides the one under the hob
const OVEN = [box('black', 1.053, 6.79, 0.157, 1.647, 7.35, 0.775, { bevel: 0 }), box('fireglass', 1.054, 6.772, 0.16, 1.646, 6.792, 0.655, { bevel: 0.003 }), box('fireglass', 1.054, 6.772, 0.66, 1.646, 6.792, 0.772, { bevel: 0.003 }), bar('steel', [1.1, 6.735, 0.615], [1.6, 6.735, 0.615], 0.016), bar('steel', [1.13, 6.735, 0.615], [1.13, 6.775, 0.615], 0.012), bar('steel', [1.57, 6.735, 0.615], [1.57, 6.775, 0.615], 0.012)];
const HOB = [box('screen', 1.055, 6.83, 0.812, 1.645, 7.34, 0.818, { bevel: 0.002 }), ...[[1.2, 6.97, 0.085], [1.2, 7.2, 0.075], [1.49, 6.97, 0.075], [1.49, 7.2, 0.095]].flatMap(([x, y, q]) => disc(q, 28).map(([a, b], i, P) => { const [c, d] = P[(i + 1) % 28]; return bar('steel', [x + a, y + b, 0.8181], [x + c, y + d, 0.8181], 0.0022, 0.0012); }))];
/** moves parts along x and z; turn: y of the front when the unit faces the other way */
const shift = (parts, dx, dz = 0, turn) => parts.map((p) => { const Y = (y) => (turn === undefined ? y : turn + 6.78 - y), a = [p.a[0] + dx, Y(p.a[1]), p.a[2] + dz], b = [p.b[0] + dx, Y(p.b[1]), p.b[2] + dz]; if (p.t === 'box' && a[1] > b[1]) [a[1], b[1]] = [b[1], a[1]]; return { ...p, a, b }; });
/** tall unit, 60 cm wide: two drawers, oven from 80 cm up, two cupboards above */
const ovenTower = (x, y0, y1, front) => [...cupboard('walnut', [x, y0, 0, x + 0.6, y1, 0.795], front, 1, 2), ...shift(OVEN, x - 1.05, 0.643, front === 'y+' ? y1 : undefined), ...[x, x + 0.582].map((u) => box('walnut', u, y0 + (front === 'y+' ? 0 : 0.02), 0.795, u + 0.018, y1 - (front === 'y+' ? 0.02 : 0), 1.425, { grain: 'z', bevel: 0 })), ...cupboard('walnut', [x, y0, 1.425, x + 0.6, y1, 1.84], front, 1), ...cupboard('walnut', [x, y0, 1.84, x + 0.6, y1, 2.445], front, 1)];
const byFridge = (id, name, build, o) => ({ id: `ovenfridge-${id}`, option: 'ovenfridge', name, floor: 'P', build, ...o }), byStove = (id, name, build, o) => ({ id: `ovenstove-${id}`, option: 'ovenstove', name, floor: 'P', build, ...o });
// beside the fridge; the hob moves 30 cm to the left, which leaves 51 cm of worktop between hob and oven
const ovenByFridge = [
  byFridge('tower', 'Tall unit with the oven', ovenTower(1.86, 6.78, 7.395, 'y-')),
  byFridge('units', 'Kitchen units', [...cupboard('walnut', [-0.04, 6.78, 0, 0.72, 7.395, TOP - 0.037], 'y-', 1), ...cupboard('walnut', [0.72, 6.78, 0, 1.38, 7.395, TOP - 0.037], 'y-', 1, 2), ...cupboard('walnut', [1.38, 6.78, 0, 1.86, 7.395, TOP - 0.037], 'y-', 1, 3)]),
  byFridge('worktop', 'White quartz worktop', [box('quartz', -0.04, 6.76, TOP - 0.037, 1.86, 7.395, TOP, { bevel: 0.002 })]),
  byFridge('hob', 'Induction hob', lift(shift(HOB, -0.3))),
  byFridge('upper', 'Kitchen wall units with LED strip and extractor', [...cupboard('walnut', [-0.04, 6.95, 1.59, 1.86, 7.395, 2.445], 'y-', 3), box('strip', 0.05, 7.3, 1.584, 1.83, 7.315, 1.591, { bevel: 0 }), box('black', 0.76, 6.99, 1.58, 1.34, 7.26, 1.591, { bevel: 0.002 })]),
  byFridge('jars', 'Jars', lift([cyl('pot', 1.55, 7.25, 0.812, 0.98, 0.06), cyl('vase', 1.7, 7.26, 0.812, 0.95, 0.05)]), { solid: false }),
];
// at the end of the shallow worktop, next to the bench of the tiled stove
const ovenByStove = [
  byStove('tower', 'Tall unit with the oven', [...ovenTower(1.135, 4.03, 4.63, 'y+'), box('walnut', 1.735, 4.3, 0, 1.786, 4.338, 2.445, { grain: 'z' })]),
  byStove('drawers', 'Drawers under the hob', cupboard('walnut', [1.05, 6.78, 0, 1.65, 7.395, TOP - 0.037], 'y-', 1, 2)),
  byStove('units', 'Shallow units by the stove', cupboard('walnut', [-0.02, 4.03, 0, 1.135, 4.415, TOP - 0.037], 'y+', 2)),
  byStove('worktop', 'White quartz worktop', [box('quartz', -0.03, 4.03, TOP - 0.037, 1.135, 4.43, TOP, { bevel: 0.002 })]),
  byStove('shelf', 'Walnut shelf', [box('walnut', -0.02, 4.03, 1.52, 1.135, 4.28, 1.59, { grain: 'x' }), box('strip', 0.05, 4.05, 1.514, 1.11, 4.065, 1.521, { bevel: 0 })]),
];

// ---- entrance hall. The wall runs from x 1.85 (front door) to 4.71 (WC door) at y 9.405. Next to the front door only 49 cm are free, further on a cabinet can be 60 cm deep.
const SHOES = 0.22, HB = 9.405, HT = 2.43, hall = (id, option, name, build, o = {}) => ({ id: `hall-${id}`, option, name, floor: 'P', build, ...o });
/** hanging cabinet with doors; stop: how deep shoes can slide under it */
const hung = (mat, x0, x1, depth, n, z0 = SHOES, z1 = HT) => [...cupboard(mat, [x0, HB - depth, z0, x1, HB, z1], 'y-', n), ...(z0 === SHOES ? [box('black', x0, HB - depth + 0.33, 0, x1, HB, SHOES, { bevel: 0 })] : [])];
const hook = (x, z) => [cyl('brass', x, HB - 0.022, z - 0.018, z + 0.018, 0.018), bar('brass', [x, HB - 0.022, z], [x, HB - 0.065, z + 0.006], 0.011), ball('brass', x, HB - 0.07, z + 0.008, 0.014)];
/** hook on any wall. side: 'y+' or 'y-', where the room is. towel: finish of a towel hanging on it */
const wallHook = (x, y, z, side, towel, w = 0.16, l = 0.6) => { const k = side === 'y+' ? 1 : -1, Y = (d) => y + k * d, slabOf = (m, x0, d0, z0, x1, d1, z1) => box(m, x0, Math.min(Y(d0), Y(d1)), z0, x1, Math.max(Y(d0), Y(d1)), z1, { bevel: 0.004, grain: 'z' }); return [
  slabOf('black', x - 0.018, -0.015, z - 0.018, x + 0.018, 0.008, z + 0.018), bar('black', [x, Y(0.004), z], [x, Y(0.05), z + 0.004], 0.011), ball('black', x, Y(0.052), z + 0.006, 0.012),
  ...(towel ? [slabOf(towel, x - w / 2, 0.018, z - l, x + w / 2, 0.032, z + 0.004), slabOf(towel, x - w * 0.42, 0.032, z - l * 0.8, x + w * 0.42, 0.043, z + 0.01)] : [])]; };
/** double wall socket. side: 'y+' or 'y-', where the room is */
const socket = (x, y, z, side) => { const k = side === 'y+' ? 1 : -1, dots = (m, u, h, r, d, n = 20) => plate(m, x + u, y, z + h, disc(r, n), k > 0 ? [[-d, 0.97], [-d + 0.001, 1], [0.004, 1]] : [[-0.004, 1], [d - 0.001, 1], [d, 0.97]]);
  return [box('white', x - 0.076, Math.min(y - k * 0.012, y + k * 0.009), z - 0.04, x + 0.076, Math.max(y - k * 0.012, y + k * 0.009), z + 0.04, { bevel: 0.002 }), ...[-0.036, 0.036].flatMap((u) => [dots('gap', u, 0, 0.0215, 0.0095), dots('white', u, 0, 0.0195, 0.0102), ...[-0.0095, 0.0095].map((q) => dots('gap', u + q, 0, 0.003, 0.0108, 8))])]; };
/** bench with drawers and a cushion between side panels, hooks for grown-ups at 1.75 m and for a child at 1.0 m, cupboard above */
const niche = (x0, x1, depth, front, guests, kids) => [
  ...hung(front, x0, x1, depth, 2, SHOES, 0.39), box('walnut', x0, HB - depth, 0.39, x1, HB, 0.415, { grain: 'x', bevel: 0.003 }), slab('olive', rounded(x0 + 0.03, HB - depth + 0.015, x1 - 0.03, HB - 0.03, 0.03), 0.415, 0.46),
  box('walnut', x0, HB - 0.018, 0.415, x1, HB, 1.97, { grain: 'z', bevel: 0 }), box('walnut', x0, HB - depth, 0.415, x0 + 0.02, HB, 1.97, { grain: 'z' }), box('walnut', x1 - 0.02, HB - depth, 0.415, x1, HB, 1.97, { grain: 'z' }), ...hung(front, x0, x1, depth, 2, 1.97),
  ...guests.flatMap((x) => hook(x, 1.75)), ...kids.flatMap((x) => hook(x, 1.0))];
/** a pair of shoes with the toes to the wall. s: size, 1 is a grown-up's */
const shoes = (mat, x, y, s = 1) => [-0.055, 0.055].flatMap((d) => [slab('linenwhite', rounded(x + (d - 0.045) * s, y, x + (d + 0.045) * s, y + 0.29 * s, 0.035 * s), 0.002, 0.024), slab(mat, rounded(x + (d - 0.041) * s, y + 0.006, x + (d + 0.041) * s, y + 0.284 * s, 0.034 * s), 0.024, 0.06 * s + 0.01), slab(mat, rounded(x + (d - 0.038) * s, y + 0.01, x + (d + 0.038) * s, y + 0.15 * s, 0.03 * s), 0.06 * s, 0.11 * s)]);
const scarf = (mat, x, z, w, l) => [[-0.27, 1, 0], [0.24, 0.74, 0.012]].map(([d, k, f]) => box(mat, x + (d - 0.27) * w, HB - 0.085 - f, z - l * k, x + (d + 0.27) * w, HB - 0.072 - f, z + 0.012, { grain: 'z', bevel: 0.005 }));
const mirrorOn = (x, y, w, z = 1.25, h = 1.7) => ({ mirror: { at: [x, y - 0.0015, z], face: 'y-', w, h } });
const doorMirror = (id, option, x, y, w) => hall(id, option, 'Full-length mirror', [], { solid: false, ...mirrorOn(x, y, w) });
const corner = (mat, x, depth, r = 0.1) => [box('black', x, HB - depth + 0.33, 0, x + r - 0.02, HB, SHOES, { bevel: 0 }), slab(mat, [[x, HB], [x, HB - depth], ...arc(x, HB - depth + r, r, -90, 0, 8), [x + r, HB]], SHOES, HT, { grain: 'z' })];
const hallCalm = [
  hall('calm-niche', 'hallcalm', 'Bench with guest hooks', niche(1.87, 2.92, 0.44, 'lacquer', [2.1, 2.3, 2.5, 2.7], [2.0, 2.2])),
  hall('calm-wardrobe', 'hallcalm', 'Closed wardrobe, 60 cm deep', [...hung('lacquer', 2.92, 4.56, 0.6, 3), ...corner('lacquer', 4.56, 0.6)]),
  doorMirror('calm-mirror', 'hallcalm', 4.285, HB - 0.6, 0.42),
  hall('calm-things', 'hallcalm', 'Shoes and scarf', [...shoes('black', 2.2, 8.99), ...shoes('rust', 2.5, 9.0), ...shoes('olive', 2.76, 8.99, 0.55), ...shoes('black', 3.3, 8.83), ...shoes('walnut', 3.62, 8.84), ...scarf('linenwhite', 2.7, 1.75, 0.16, 0.8)], { solid: false }),
];
const hallSlim = [
  hall('slim-left', 'hallslim', 'Closed cabinet, 38 cm deep', hung('walnut', 1.87, 2.79, 0.38, 2)),
  hall('slim-niche', 'hallslim', 'Bench with guest hooks', niche(2.79, 3.69, 0.38, 'walnut', [3.0, 3.17, 3.34, 3.51], [2.9, 3.08])),
  hall('slim-right', 'hallslim', 'Closed cabinet, 38 cm deep', [...hung('walnut', 3.69, 4.56, 0.38, 2), ...corner('walnut', 4.56, 0.38)]),
  doorMirror('slim-mirror', 'hallslim', 4.342, HB - 0.38, 0.34),
  hall('slim-things', 'hallslim', 'Shoes and scarf', [...shoes('black', 2.15, 9.04), ...shoes('rust', 2.5, 9.05), ...shoes('black', 3.05, 9.04), ...shoes('olive', 3.35, 9.04, 0.55), ...shoes('walnut', 4.0, 9.05), ...scarf('rust', 3.51, 1.75, 0.16, 0.8)], { solid: false }),
];
const hallOpen = [
  hall('open-wall', 'hallopen', 'Slatted wall with hooks', [box('black', 1.87, HB - 0.006, 0.45, 3.62, HB, 2.0, { bevel: 0 }), ...Array.from({ length: 35 }, (_, i) => box('walnut', 1.875 + i * 0.05, HB - 0.022, 0.45, 1.91 + i * 0.05, HB - 0.004, 2.0, { grain: 'z', bevel: 0.002 })), ...[2.1, 2.3, 2.5, 2.7, 2.9, 3.1, 3.3].flatMap((x) => hook(x, 1.75)), ...[2.0, 2.2, 2.4].flatMap((x) => hook(x, 1.0))], { solid: false }),
  hall('open-bench', 'hallopen', 'Long bench with drawers', [...hung('walnut', 1.87, 3.62, 0.42, 3, SHOES, 0.42), box('walnut', 1.87, HB - 0.42, 0.42, 3.62, HB, 0.45, { grain: 'x', bevel: 0.003 })]),
  hall('open-top', 'hallopen', 'Closed cupboards above', hung('walnut', 1.87, 3.62, 0.36, 3, 2.0)),
  hall('open-wardrobe', 'hallopen', 'Closed wardrobe, 60 cm deep', [...hung('walnut', 3.62, 4.56, 0.6, 2), ...corner('walnut', 4.56, 0.6)]),
  doorMirror('open-mirror', 'hallopen', 4.325, HB - 0.6, 0.36),
  hall('open-things', 'hallopen', 'Shoes, scarf and cushion', [...shoes('black', 2.15, 9.01), ...shoes('rust', 2.5, 9.02), ...shoes('olive', 2.8, 9.01, 0.55), ...shoes('walnut', 3.2, 9.01), ...scarf('linenwhite', 2.9, 1.75, 0.16, 0.8), ...scarf('olive', 2.3, 1.75, 0.2, 0.7), pillow('rust', 3.35, 9.28, 0.45, 0.42, 0.4, 0.14, 14, 0)], { solid: false }),
];


// ---- paintings. hang: middle x, height of the upper edge, width and height of the picture; side: where the room is (+1 north, -1 south)
const hang = (art, x, top, w, h, y, side, frame = 'walnut') => { const rim = art === 'tealpeak' ? 0.001 : 0.018 /* its own frame is in the picture */, at = (d0, d1) => (side > 0 ? [y + d0, y + d1] : [y - d1, y - d0]), part = (mat, e, d0, d1, o) => { const [p, q] = at(d0, d1); return box(mat, x - w / 2 - e, p, top - h - e, x + w / 2 + e, q, top + e, o); }; return [part(frame, rim, -0.008, 0.036, { bevel: 0.002 }), part(art, 0, 0.03, 0.04, { bevel: 0 })]; };
/** framed print with a white mount: 30 x 40 cm, picture 19 x 25 cm */
const print = (art, x, z, y) => [box('walnut', x - 0.15, y - 0.026, z - 0.2, x + 0.15, y + 0.008, z + 0.2, { bevel: 0.002 }), box('linenwhite', x - 0.136, y - 0.028, z - 0.186, x + 0.136, y - 0.02, z + 0.186, { bevel: 0 }), box(art, x - 0.095, y - 0.0295, z - 0.127, x + 0.095, y - 0.024, z + 0.127, { bevel: 0 })];
// The paintings: [finish, name, width and height at the entrance, behind the sofa]. Each can hang in both places, see options.
const art = [['cliffs', 'White cliffs', 0.85, 1.4, 0.79, 1.3], ['rustsea', 'Rust and navy sea', 1.05, 1.4, 0.975, 1.3], ['mountains', 'Blue mountains', 1.05, 1.4, 0.975, 1.3], ['redpeak', 'Red peak', 1.15, 1.15, 1.1, 1.1],
  ['tealpeak', 'Teal mountain', 1.2, 1.076, 1.15, 1.031], ['campfire', 'Campfire by the lake', 1.15, 1.15, 1.1, 1.1], ['sunnypath', 'Sunny path', 1.15, 1.15, 1.1, 1.1]];
const places = { entrance: { group: 'Painting at the entrance', part: 'Entrance hall', label: 'Painting', first: 'cliffs' }, sofa: { group: 'Painting behind the sofa', part: 'Living room', label: 'Painting behind the sofa', first: 'rustsea' } };
const paintings = art.flatMap(([m, name, w, h, w2, h2]) => [['entrance', 2.88, 2.15, w, h, 7.7305], ['sofa', 1.2, 2.28, w2, h2, -0.0095]].map(([place, x, top, pw, ph, y]) => ({ id: `painting-${place}-${m}`, option: place + m, name: `Painting: ${name.toLowerCase()}`, floor: 'P', solid: false, build: hang(m, x, top, pw, ph, y, 1) })));
// Prints along the stairs, rising with the steps. Swap print1 to print3 in materials.js for photos.
const stairPrints = { id: 'stair-prints', name: 'Framed prints', floor: 'P', solid: false, build: [5.1, 5.52, 5.94, 6.36, 5.31, 5.73, 6.15].flatMap((x, i) => print(`print${(i % 3) + 1}`, x, 1.68 + 0.84 * (x - 4.93) + (i > 3 ? 0.6 : 0), 7.3925 + (x - 4.9) * 0.0038)) };

// shelves behind the sofa: heights of their upper faces. bookRow: books standing side by side from x0 to x1, backs to the room (+y)
const SHELVES = [1.22, 1.62, 2.02], bookRow = (x0, x1, z, h) => { const out = [], mats = ['walnut', 'linenwhite', 'teal', 'burgundy', 'pot', 'rugblue', 'coral']; let x = x0, i = 0; while (x < x1 - 0.05) { const w = 0.022 + ((i * 7) % 5) * 0.006, t = h - ((i * 5) % 4) * 0.022; out.push(box(mats[(i * 3) % 7], x, 0.03, z, x + w - 0.0015, 0.19 - ((i * 3) % 4) * 0.006, z + t, { bevel: 0.002 })); x += w; i++; } return out; };

// ---- ideas, each with its own switch
const idea = (option, id, floor, name, build, o = {}) => ({ id: `${option}-${id}`, option, name, floor, build, ...o });
const loose = { solid: false };
/** fence of thin upright bars along a line, z0 to z1 */
const fence = (mat, [x0, y0], [x1, y1], z0, z1, gap = 0.085) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / gap)), at = (i, z) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z]; return [bar(mat, at(0, z1), at(n, z1), 0.022), bar(mat, at(0, z0), at(n, z0), 0.022), ...Array.from({ length: n + 1 }, (_, i) => bar(mat, at(i, i % n ? z0 : 0), at(i, z1), i % n ? 0.01 : 0.024))]; };
/** books standing side by side along y, backs towards +x */
const books = (x, y0, y1, z, h) => { const out = [], mats = ['burgundy', 'linenwhite', 'olivebed', 'rugblue', 'pot', 'coral', 'walnut']; let y = y0, i = 0; while (y < y1 - 0.05) { const w = 0.022 + ((i * 7) % 5) * 0.006, t = h - ((i * 5) % 4) * 0.022; out.push(box(mats[(i * 3) % 7], x, y, z, x + 0.17 - ((i * 3) % 3) * 0.01, y + w - 0.001, z + t, { bevel: 0.002 })); y += w; i++; } return out; };
/** the same blind on a wall that faces -x */
const shiftBlind = (x, ...q) => blind(0, ...q).map((p) => ({ ...p, a: [x - p.b[0], p.a[1], p.a[2]], b: [x - p.a[0], p.b[1], p.b[2]] }));
/** roman blind hanging in folds on a wall that faces +x */
const blind = (x, y0, y1, z0, z1, mat = 'olivebed') => [box(mat, x, y0, z1 - 0.06, x + 0.055, y1, z1, { bevel: 0.004 }), box(mat, x, y0 + 0.01, z0 + 0.12, x + 0.022, y1 - 0.01, z1 - 0.06, { bevel: 0 }), box(mat, x, y0 + 0.01, z0 + 0.06, x + 0.034, y1 - 0.01, z0 + 0.12, { bevel: 0.004 }), box(mat, x, y0 + 0.01, z0, x + 0.046, y1 - 0.01, z0 + 0.06, { bevel: 0.004 })];
const ideas = [
  // child's room: open shelf with toys at her height, low wardrobe, big rug, guard on the bed. Desk and chair wait until school.
  idea('kidlow', 'rug', 'N', 'Soft rug, 220 x 160', [box('rugsand', 0.55, 4.95, 0, 2.75, 6.3, 0.02, { bevel: 0.006 })], loose),
  idea('kidlow', 'shelf', 'N', 'Low open toy shelf', [...[-0.03, 0.4, 0.83, 1.24].map((x) => box('white', x, 7.06, 0, x + 0.02, 7.37, 0.62)), ...[0.04, 0.31, 0.62].map((z) => box('white', -0.03, 7.06, z - 0.02, 1.26, 7.37, z)), box('walnut', -0.035, 7.05, 0.62, 1.265, 7.37, 0.642, { grain: 'x' })]),
  idea('kidlow', 'toys', 'N', 'Toys and boxes', [...[[0.03, 'pot'], [0.46, 'rust'], [0.89, 'olivebed']].map(([x, m]) => box(m, x, 7.09, 0.041, x + 0.32, 7.34, 0.23, { bevel: 0.012 })), box('coral', 0.06, 7.14, 0.311, 0.18, 7.26, 0.43), box('rugblue', 0.2, 7.16, 0.311, 0.3, 7.26, 0.41), ball('linenwhite', 0.58, 7.2, 0.39, 0.08), ...[0, 1, 2].map((i) => cyl(['coral', 'olivebed', 'rugblue'][i], 1.02, 7.2, 0.311 + i * 0.05, 0.36 + i * 0.05, 0.075 - i * 0.018)), ball('coral', 0.2, 7.2, 0.712, 0.07), cyl('vase', 1.02, 7.22, 0.642, 0.78, 0.05)], loose),
  idea('kidlow', 'wardrobe', 'N', 'Low wardrobe', [...cupboard('white', [1.88, 4.35, 0.06, 2.78, 4.85, 1.3], 'y+', 2), box('black', 1.9, 4.36, 0, 2.76, 4.8, 0.06, { bevel: 0 }), box('walnut', 1.87, 4.345, 1.3, 2.79, 4.86, 1.322, { grain: 'x' })]),
  idea('kidlow', 'guard', 'N', 'Guard on the bed', [bar('walnut', [2.3, 6.375, 0.78], [3.35, 6.375, 0.78], 0.025, 0.04), bar('walnut', [2.3, 6.375, 0.62], [3.35, 6.375, 0.62], 0.02, 0.03), ...[2.32, 2.825, 3.33].map((x) => bar('walnut', [x, 6.375, 0.25], [x, 6.375, 0.79], 0.03, 0.025))], loose),
  // the empty room
  { id: 'roomuse-bed', option: 'roomuse', name: 'Guest bed and daybed', floor: 'N', model: 'kidbed', at: [2.24, 0.52, 0], turn: 180, grain: 'x' },
  idea('roomuse', 'cushions', 'N', 'Cushions', [pillow('olive', 1.75, 0.2, 0.55, 0.5, 0.45, 0.15, 14, 180), pillow('rust', 2.4, 0.2, 0.55, 0.45, 0.42, 0.15, 14, 176), pillow('olive', 2.95, 0.2, 0.55, 0.5, 0.45, 0.15, 14, 184)], loose),
  idea('roomuse', 'desk', 'N', 'Desk by the window', [box('walnut', 0.02, 1.25, 0.72, 0.67, 2.65, 0.75, { grain: 'y' }), ...[1.29, 2.61].flatMap((y) => [bar('black', [0.08, y, 0], [0.08, y, 0.72], 0.03), bar('black', [0.61, y, 0], [0.61, y, 0.72], 0.03), bar('black', [0.08, y, 0.705], [0.61, y, 0.705], 0.03)])]),
  { id: 'roomuse-chair', option: 'roomuse', name: 'Chair', floor: 'N', model: 'kidchair', at: [0.93, 1.9, 0], turn: 95 },
  idea('roomuse', 'wardrobe', 'N', 'Wardrobe', cupboard('walnut', [2.77, 1.55, 0, 3.35, 3.2, 2.25], 'x-', 3)),
  idea('roomuse', 'rug', 'N', 'Rug', [box('rugsand', 1.0, 1.25, 0, 2.5, 3.0, 0.02, { bevel: 0.006 })], loose),
  // privacy and darkness for sleeping
  { id: 'upcurtains-bedroom', option: 'upcurtains', name: 'Bedroom curtains', floor: 'N', solid: false, model: 'curtains', at: [7.325, 1.93, 0.004], turn: 180 },
  idea('upcurtains', 'kid', 'N', "Blackout blind in the child's room", blind(-0.05, 4.78, 6.64, 1.74, 2.22), loose),
  idea('upcurtains', 'room', 'N', 'Blackout blind', blind(0.0, 0.97, 2.82, 1.75, 2.23), loose),
  idea('upcurtains', 'bath', 'N', 'Roman blind in the bathroom', shiftBlind(7.42, 4.42, 5.28, 1.72, 2.2, 'linenwhite'), loose),
  // upper hall
  idea('books', 'shelf', 'N', 'Low bookshelf, 28 cm deep', [...[5.6, 6.1, 6.6, 7.13].map((y) => box('walnut', 3.79, y, 0, 4.06, y + 0.02, 0.9, { grain: 'z' })), ...[0.06, 0.48].map((z) => box('walnut', 3.79, 5.6, z - 0.02, 4.06, 7.15, z, { grain: 'y' })), box('walnut', 3.78, 5.59, 0.9, 4.07, 7.16, 0.922, { grain: 'y' }), box('walnut', 3.78, 5.6, 0, 3.79, 7.15, 0.9, { grain: 'z', bevel: 0 })]),
  idea('books', 'things', 'N', 'Books and baskets', [...books(3.83, 5.64, 6.02, 0.481, 0.27), ...books(3.83, 6.63, 7.05, 0.481, 0.28), ...books(3.83, 6.13, 6.5, 0.061, 0.3), ...[5.65, 6.66].map((y) => box('pot', 3.82, y, 0.061, 4.04, y + 0.4, 0.3, { bevel: 0.015 })), cyl('ceramic', 3.93, 6.35, 0.481, 0.66, 0.07, 0.05), cyl('vase', 3.92, 5.8, 0.922, 1.13, 0.055, 0.035)], loose),
  // stairs
  idea('gates', 'top', 'N', 'Child gate at the top of the stairs', fence('black', [4.915, 5.45], [4.915, 6.35], 0.06, 0.8), loose),
  idea('gates', 'bottom', 'P', 'Child gate at the foot of the stairs', fence('black', [4.89, 6.45], [4.89, 7.36], 0.06, 0.8), loose),
  idea('gates', 'rail', 'K', 'Handrail on the basement stairs', [bar('walnut', [4.75, 7.3, 0.97], [6.3, 7.3, 2.25], 0.04, 0.045), ...[0.1, 0.5, 0.9].map((t) => bar('black', [4.75 + 1.55 * t, 7.37, 0.93 + 1.28 * t], [4.75 + 1.55 * t, 7.3, 0.95 + 1.28 * t], 0.014))], loose),
  // wood stove
  idea('stoveguard', 'fence', 'P', 'Child guard', [...fence('black', [7.43, 2.93], [6.6, 2.93], 0.06, 0.75), ...fence('black', [6.6, 2.93], [6.6, 4.16], 0.06, 0.75), ...fence('black', [6.6, 4.16], [7.07, 4.16], 0.06, 0.75)]),
  // living room
  idea('sideboard', 'unit', 'P', 'Sideboard, 95 cm wide', [...cupboard('walnut', [3.37, 0.01, 0.16, 4.32, 0.4, 0.72], 'y+', 2), box('black', 3.42, 0.04, 0, 4.27, 0.34, 0.16, { bevel: 0 })]),
  idea('sideboard', 'things', 'P', 'Bowl and vase', [cyl('ceramic', 3.68, 0.2, 0.72, 0.79, 0.07, 0.13), cyl('vase', 4.06, 0.19, 0.72, 0.98, 0.06, 0.04)], loose),
  // hall and basement
  idea('mat', 'mat', 'P', 'Doormat, 90 x 85', [box('matdark', 1.95, 7.87, 0, 2.85, 8.72, 0.012, { bevel: 0.003 })], loose),
  idea('laundryshelf', 'shelf', 'K', 'Shelf with a hanging rail', [box('walnut', 3.68, 5.4, 1.5, 4.96, 5.7, 1.525, { grain: 'x' }), ...[3.85, 4.79].map((x) => box('black', x, 5.4, 1.46, x + 0.02, 5.66, 1.5)), bar('black', [3.72, 5.64, 1.44], [4.92, 5.64, 1.44], 0.018)], loose),
  idea('laundryshelf', 'things', 'K', 'Baskets and detergent', [box('pot', 3.78, 5.43, 1.525, 4.1, 5.67, 1.7, { bevel: 0.015 }), box('linenwhite', 4.16, 5.43, 1.525, 4.48, 5.67, 1.7, { bevel: 0.015 }), cyl('white', 4.62, 5.54, 1.525, 1.73, 0.05), cyl('vase', 4.76, 5.54, 1.525, 1.7, 0.045)], loose),
];

// Ideas that can be switched on and off in the tour (the settings button, top right). Give every piece of an idea `option: '<id>'`.
//   on: whether it shows at first   place: the part of the house it is listed under   group: of the ideas in one group exactly one shows, in a pull-down list named by label
//   On a piece, unless: 'id' hides it while that idea is on.   shadow: [x0, y0, x1, y1, height], the surface it stands on, for its shadow
// Good for furniture, units and decor. Walls, doors and lamps change the light of the whole room and cannot be an option.
export const options = [
  { id: 'nook', place: 'Kitchen', name: 'Breakfast nook', on: true, shadow: [1.1, 5.06, 2.6, 6.1, 0] },
  { id: 'cosy', place: 'Kitchen', name: 'Cushions and sheepskin', on: true },
  { id: 'racks', place: 'Stairs and basement', name: 'Drying racks in the basement', on: true, floor: 'K', shadow: [0.1, 6.45, 3.4, 7.25, 0.006] },
  { id: 'appliances', place: 'Kitchen', name: 'Small kitchen appliances', on: true, shadow: [0, 4.04, 1.735, 4.425, TOP] },
  { id: 'ovenlow', place: 'Kitchen', group: 'Oven', label: 'Oven', name: 'Under the hob, as now', on: true },
  { id: 'ovenfridge', place: 'Kitchen', group: 'Oven', label: 'Oven', name: 'Raised, beside the fridge', on: false },
  { id: 'ovenstove', place: 'Kitchen', group: 'Oven', label: 'Oven', name: 'Raised, beside the tiled stove', on: false, shadow: [1.135, 4.43, 1.735, 4.63, 0] },
  { id: 'hallcalm', place: 'Entrance hall', group: 'Entrance hall', label: 'Furniture', name: 'A: closed wardrobe, bench for guests', on: true, shadow: [1.87, 8.805, 4.66, 9.405, 0] },
  { id: 'hallslim', place: 'Entrance hall', group: 'Entrance hall', label: 'Furniture', name: 'B: shallow cabinets, widest passage', on: false, shadow: [1.87, 9.025, 4.66, 9.405, 0] },
  { id: 'hallopen', place: 'Entrance hall', group: 'Entrance hall', label: 'Furniture', name: 'C: long open bench with hooks', on: false, shadow: [1.87, 8.805, 4.66, 9.405, 0] },
  { id: 'kidlow', place: 'Upper floor', idea: true, name: 'Child\'s room for a toddler', on: true, floor: 'N', shadow: [-0.05, 4.4, 3.5, 7.37, 0.001] },
  { id: 'roomuse', place: 'Upper floor', idea: true, name: 'Empty room as guest room and office', on: true, floor: 'N', shadow: [0.02, 0.01, 3.36, 3.7, 0.001] },
  { id: 'upcurtains', place: 'Upper floor', idea: true, name: 'Curtains and blinds upstairs', on: true },
  { id: 'books', place: 'Upper floor', idea: true, name: 'Low bookshelf in the upper hall', on: true, floor: 'N', shadow: [3.78, 5.55, 4.3, 7.25, 0.001] },
  { id: 'gates', place: 'Stairs and basement', idea: true, name: 'Child gates, basement handrail', on: true },
  { id: 'stoveguard', place: 'Living room', idea: true, name: 'Child guard around the wood stove', on: true },
  { id: 'sideboard', place: 'Living room', idea: true, name: 'Sideboard by the dining table', on: true, shadow: [3.33, 0.01, 4.4, 0.55, 0.001] },
  { id: 'mat', place: 'Entrance hall', idea: true, name: 'Doormat inside the front door', on: true },
  { id: 'laundryshelf', place: 'Stairs and basement', idea: true, name: 'Shelf above the washing machine', on: true },
  ...Object.entries(places).flatMap(([place, { group, part, label, first }]) => art.map(([m, name]) => ({ id: place + m, place: part, group, label, name, on: m === first }))),
];
export const items = [
  // ---- living and dining room
  { id: 'sofa', name: 'Modular sofa, blue-green', floor: 'P', model: 'sofa', at: [1.79, 1.402, 0], grain: 'y', swap: { olive: 'teal' } },
  { id: 'cushions', name: 'Sofa cushions', floor: 'P', solid: false, build: [0.86, 1.79, 2.72].flatMap((x, i) => [pillow('teal', x, 0.83, 0.415, 0.84, 0.48, 0.20, 16, [-2, 1, 3][i]), pillow('teal', x + [0.02, -0.06, 0.04][i], 1.055, 0.412, 0.50, 0.30, 0.15, 24, [5, -7, 4][i])]) },
  // storage behind the sofa, 64 cm deep and 88 cm high: fixed shelf for drinks along the sofa, three lids behind it. The corner by the window is shallower, the curtain hangs there.
  { id: 'sofa-ledge', name: 'Storage behind the sofa, opens from above', floor: 'P', build: [
    box('gap', 0.305, 0.004, 0, 3.23, 0.64, 0.855, { bevel: 0 }), box('gap', 0.034, 0.004, 0, 0.305, 0.34, 0.855, { bevel: 0 }),
    box('walnut', 0.03, 0.327, 0, 0.3, 0.345, 0.86, { grain: 'z' }), box('walnut', 0.3, 0.327, 0, 0.318, 0.645, 0.86, { grain: 'z' }), box('walnut', 3.217, 0, 0, 3.235, 0.645, 0.86, { grain: 'z' }), ...[0, 1, 2].map((i) => box('walnut', 0.318 + i * 0.9663 + 0.001, 0.627, 0, 0.318 + (i + 1) * 0.9663 - 0.001, 0.645, 0.86, { grain: 'z' })),
    box('walnut', 0.03, 0, 0.86, 0.3, 0.345, 0.88, { grain: 'x' }), box('walnut', 0.3, 0.465, 0.86, 3.235, 0.645, 0.88, { grain: 'x' }), box('walnut', 0.302, 0, 0.86, 2.12, 0.058, 0.88, { grain: 'x' }), box('walnut', 2.29, 0, 0.86, 3.235, 0.058, 0.88, { grain: 'x' }), box('walnut', 2.102, 0.3, 0.86, 2.308, 0.463, 0.88, { grain: 'x' }),
    ...[[0.302, 1.2], [1.203, 2.1], [2.31, 3.235]].flatMap(([a, b]) => [box('walnut', a, 0.061, 0.86, b, 0.462, 0.88, { grain: 'x' }), box('gap', (a + b) / 2 - 0.05, 0.437, 0.8795, (a + b) / 2 + 0.05, 0.455, 0.8805, { bevel: 0 })])] },
  // shelves between the pillar and the slats, with a light strip under each
  { id: 'sofa-shelves', name: 'Display shelves', floor: 'P', build: [box('walnut', 3.215, 0, 0.88, 3.235, 0.24, 2.05, { grain: 'z' }), ...SHELVES.map((z) => box('walnut', 2.29, 0, z - 0.03, 3.215, 0.24, z, { grain: 'x' }))] },
  { id: 'sofa-shelf-things', name: 'Books and decor', floor: 'P', solid: false, build: [
    ...bookRow(2.32, 2.74, SHELVES[0], 0.27), cyl('ceramic', 2.9, 0.12, SHELVES[0], SHELVES[0] + 0.07, 0.05, 0.1), cyl('brass', 3.1, 0.12, SHELVES[0], SHELVES[0] + 0.012, 0.045), cyl('brass', 3.1, 0.12, SHELVES[0] + 0.012, SHELVES[0] + 0.15, 0.009), cyl('linenwhite', 3.1, 0.12, SHELVES[0] + 0.15, SHELVES[0] + 0.27, 0.011),
    box('walnut', 2.35, 0.03, SHELVES[1], 2.67, 0.05, SHELVES[1] + 0.32, { bevel: 0.002 }), box('campfire', 2.364, 0.048, SHELVES[1] + 0.014, 2.656, 0.053, SHELVES[1] + 0.306, { bevel: 0 }), cyl('pot', 2.74, 0.15, SHELVES[1], SHELVES[1] + 0.11, 0.045, 0.055), ...bookRow(2.86, 3.2, SHELVES[1], 0.25),
    cyl('vase', 2.44, 0.12, SHELVES[2], SHELVES[2] + 0.14, 0.06, 0.075), cyl('vase', 2.44, 0.12, SHELVES[2] + 0.14, SHELVES[2] + 0.27, 0.075, 0.028), ...[['burgundy', 0.26], ['linenwhite', 0.24], ['rugblue', 0.2]].map(([m, w], i) => box(m, 2.72, 0.04, SHELVES[2] + i * 0.033, 2.72 + w, 0.21, SHELVES[2] + 0.031 + i * 0.033, { bevel: 0.002 })), ball('brassmatt', 2.83, 0.12, SHELVES[2] + 0.143, 0.044), cyl('ceramic', 3.1, 0.12, SHELVES[2], SHELVES[2] + 0.19, 0.05, 0.035)] },
  washes('light-shelves', 'LED strips under the display shelves', 'P', SHELVES.map((z) => [[2.31, 0.215, z - 0.04], [3.2, 0.215, z - 0.04], 'y-', 0.4]), { ceiling: false }),
  { id: 'slat-divider', name: 'Slat divider', floor: 'P', build: Array.from({ length: 8 }, (_, i) => box('walnut', 3.24, 0.09 + i * 0.1, 0, 3.29, 0.14 + i * 0.1, 2.445, { grain: 'z' })) },
  { id: 'beam', name: 'Ceiling beam', floor: 'P', build: [box('paint', 2.12, 0, 2.23, 2.29, 3.88, 2.46, { bevel: 0 }), box('paint', 2.12, 0, 0, 2.29, 0.31, 2.24, { bevel: 0 })] },
  { id: 'tv-cabinet', name: 'TV wall cabinet', floor: 'P', build: [slab('walnut', tvShape, 0.0, 0.41, { grain: 'h' }), slab('walnut', tvShape, 1.66, 2.446, { grain: 'z' }), box('walnut', 0.0, 3.82, 0.41, 3.78, 3.9, 1.66, { bevel: 0, grain: 'x' }), box('strip', 0.1, 3.795, 1.652, 3.7, 3.81, 1.66, { bevel: 0 })] },
  { id: 'tv', name: 'TV', floor: 'P', model: 'tv', at: [1.62, 3.68, 0.529] },
  { id: 'curtains', name: 'Curtains', floor: 'P', solid: false, model: 'curtains', at: [0.16, 1.92, 0.012] },
  { id: 'table', name: 'Dining table 200 × 100', floor: 'P', build: [box('walnut', 4.42, 0.81, 0.81, 6.42, 1.81, 0.852, { grain: 'x', bevel: 0.006 }), ...[4.66, 6.18].flatMap((x) => [bar('black', [x, 0.98, 0], [x, 1.1, 0.81], 0.045), bar('black', [x, 1.64, 0], [x, 1.52, 0.81], 0.045), bar('black', [x, 1.09, 0.78], [x, 1.53, 0.78], 0.045)]), bar('black', [4.66, 1.31, 0.78], [6.18, 1.31, 0.78], 0.04)] },
  chair(1, 4.8, 1.88, 3), chair(2, 5.45, 1.86, -4), chair(3, 6.08, 1.89, 2), chair(4, 4.79, 0.76, 178), chair(5, 5.41, 0.78, 185), chair(6, 6.07, 0.75, 177),
  { id: 'vase', name: 'Vase with dried flowers', floor: 'P', solid: false, model: 'vase', at: [5.4, 1.33, 0.852] },
  lamp(1, 4.92), lamp(2, 5.42), lamp(3, 5.92),
  { id: 'floorlamp-1', name: 'Globe floor lamp', floor: 'P', model: 'floorlamp', at: [7.2, 0.26, 0] },
  { id: 'floorlamp-2', name: 'Globe floor lamp', floor: 'P', model: 'floorlamp', at: [6.56, 5.02, 0] },
  // wood stove on a brick base that is open at the front and holds the firewood. cutAbove leaves out the flue pipe of the model, a new one stands in its place.
  { id: 'stove', name: 'Wood stove', floor: 'P', model: 'stove', cutAbove: 0.78, drop: ['fireglass', 'log'], at: [7.225, 3.52, 0.456], build: [box('iron', 6.94, 3.15, 0.42, 7.45, 3.935, 0.456, { grain: 'y' })] },
  // the fire: lined firebox, ash bed, logs, clear glass. `fire` places the moving flames (src/fire.js), `lights` is its steady glow on the room
  { id: 'fire', name: 'Fire in the wood stove', floor: 'P', solid: false, glass: [[7.043, 3.28, 0.583, 7.048, 3.76, 1.116]],
    build: [slab('firebrick', [[7.07, 3.275], [7.32, 3.275], [7.4, 3.365], [7.4, 3.675], [7.32, 3.765], [7.07, 3.765], [7.07, 3.75], [7.313, 3.75], [7.387, 3.667], [7.387, 3.373], [7.313, 3.29], [7.07, 3.29]], 0.5, 1.125), box('charred', 7.07, 3.29, 0.52, 7.385, 3.75, 0.6, { bevel: 0 }),
      bar('charred', [7.13, 3.33, 0.628], [7.17, 3.7, 0.636], 0.06), bar('charred', [7.28, 3.35, 0.63], [7.24, 3.72, 0.63], 0.066), bar('charred', [7.1, 3.41, 0.682], [7.33, 3.6, 0.69], 0.055), bar('charred', [7.31, 3.45, 0.69], [7.12, 3.64, 0.735], 0.05)],
    lights: [{ type: 'fire', at: [7.14, 3.43, 0.82], r: 0.05, power: 1.5 }, { type: 'fire', at: [7.14, 3.61, 0.8], r: 0.05, power: 1.5 }],
    fire: { glass: [7.048, 3.28, 3.76, 0.583, 1.116], depth: 0.27, bed: [7.07, 3.29, 7.385, 3.75, 0.604], floor: [5.35, 2.62, 6.955, 4.42, 0.006] } },
  { id: 'stove-pipe', name: 'Flue pipe', floor: 'P', solid: false, build: [cyl('flue', 7.262, 3.518, 1.225, 2.436, 0.075), cyl('flue', 7.262, 3.518, 1.232, 1.262, 0.084), cyl('flue', 7.262, 3.518, 1.84, 1.866, 0.0785), cyl('flue', 7.262, 3.518, 2.434, 2.4455, 0.15), cyl('flue', 7.262, 3.518, 2.414, 2.434, 0.09)] },
  { id: 'stove-base', name: 'Brick base with room for firewood', floor: 'P', build: [box('brick', 6.96, 3.17, 0, 7.45, 3.27, 0.42, { bevel: 0 }), box('brick', 6.96, 3.835, 0, 7.45, 3.935, 0.42, { bevel: 0 }), box('brick', 7.37, 3.27, 0, 7.45, 3.835, 0.42, { bevel: 0 }), box('brick', 6.96, 3.27, 0, 7.37, 3.835, 0.045, { bevel: 0 }), box('brick', 6.96, 3.27, 0.37, 7.37, 3.835, 0.42, { bevel: 0 })] },
  { id: 'firewood', name: 'Firewood', floor: 'P', solid: false, build: [[3.325, 3.43, 3.54, 3.65, 3.765], [3.378, 3.485, 3.595, 3.71], [3.33, 3.432, 3.54]].flatMap((row, j) => row.flatMap((y, i) => { const r = 0.047 + ((i * 3 + j * 2) % 4) * 0.0018, x = 6.985 + ((i * 5 + j * 3) % 4) * 0.007, z = 0.096 + j * 0.091; return [{ t: 'log', mat: 'log', at: [x, y, z], len: 0.34, r }, { t: 'log', mat: 'logend', at: [x - 0.002, y, z], len: 0.01, r: r * 0.87 }]; })) },
  { id: 'plant', name: 'Monstera', floor: 'P', model: 'plant', at: [6.98, 4.86, 0] },
  { id: 'piano', name: 'Upright piano', floor: 'P', model: 'piano', at: [5.62, 4.905, 0], grain: 'x' },
  { id: 'pictures', name: 'Paintings by the table', floor: 'P', solid: false, build: [...hang('tealpeak', 6.38, 1.96, 0.8, 0.717, 0, 1), ...hang('mountains', 5.49, 2.1, 0.75, 1.0, 0, 1), ...hang('redpeak', 4.63, 1.96, 0.72, 0.72, 0, 1)] },
  // bench with a corduroy seat, pushed a little under the keys
  { id: 'piano-bench', name: 'Piano bench', floor: 'P', build: [...[5.25, 5.95].flatMap((x) => [4.25, 4.53].map((y) => bar('piano', [x + (x < 5.6 ? -0.018 : 0.018), y + (y < 4.4 ? -0.012 : 0.012), 0], [x, y, 0.4], 0.034))), box('piano', 5.215, 4.215, 0.385, 5.985, 4.565, 0.435, { grain: 'x' }), slab('olive', rounded(5.222, 4.222, 5.978, 4.558, 0.03), 0.435, 0.476), slab('olive', rounded(5.23, 4.23, 5.97, 4.55, 0.03), 0.476, 0.486)] },
  { id: 'picture-piano', name: 'Painting above the piano', floor: 'P', solid: false, build: hang('sunnypath', 5.42, 2.12, 0.88, 0.88, 5.228, -1) },
  { id: 'guitar', name: 'Resonator parlor guitar', floor: 'P', solid: false, build: resonator(6.18, 5.231, 1.2) },
  washes('light-brick', 'LED strip above the brick wall', 'P', [[[7.428, 0.03, 2.43], [7.379, 3.37, 2.43], 'down', 1.5], [[7.374, 3.66, 2.43], [7.37, 3.92, 2.43], 'down', 1.5], [[7.01, 3.97, 2.43], [7.01, 4.45, 2.43], 'down', 1.2], [[7.28, 4.5, 2.43], [7.27, 5.2, 2.43], 'down', 1.2]]),
  washes('light-curtain', 'LED strip above the curtains', 'P', [[[0.28, 0.38, 2.43], [0.28, 3.4, 2.43], 'down', 0.8]]),
  washes('light-sofa', 'LED strip behind the sofa', 'P', [[[0.06, 0.035, 0.89], [2.1, 0.035, 0.89], 'up', 0.8], [[2.31, 0.035, 0.89], [3.2, 0.035, 0.89], 'up', 0.5]], { ceiling: false }),
  pictureLight('light-pictures', 4.69, 6.29, 0, 2.27, 1), pictureLight('light-piano', 5.17, 5.67, 5.228, 2.23, -1),
  sconce('lamp-tv-wall', 'P', 3.78, 4.0, 'x+'),
  // ---- kitchen
  // pendant above the sink: brass shade, lower edge 81 cm above the worktop
  { id: 'pendant-sink', name: 'Pendant lamp above the sink', floor: 'P', solid: false, build: [cyl('black', 0.34, 5.59, 1.88, 2.43, 0.003), cyl('brass', 0.34, 5.59, 2.42, 2.445, 0.045), cyl('brass', 0.34, 5.59, 1.712, 1.87, 0.135, 0.04), cyl('brass', 0.34, 5.59, 1.87, 1.895, 0.018), { ...cyl('bulb', 0.34, 5.59, 1.706, 1.71, 0.1), light: 'pendant' }] },
  // wall lamp by the tiled stove: opal globe in front of a large brass disc
  { id: 'lamp-stove', name: 'Brass disc wall lamp', floor: 'P', solid: false, build: [plate('brassmatt', 2.03, 4.385, 1.76, disc(0.21), [[0, 0.975], [0.003, 1], [0.014, 1]]), bar('brass', [2.03, 4.34, 1.76], [2.03, 4.42, 1.76], 0.03), { ...ball('globe', 2.03, 4.485, 1.76, 0.08), power: 1.7 }] },
// from left to right: end panel, dishwasher, sink, waste bins, bottles. Water and drain of the dishwasher share the connection of the sink.
  { id: 'kitchen-west', name: 'Kitchen units by the window', floor: 'P', build: [box('walnut', -0.03, 4.43, 0, 0.62, 4.548, TOP - 0.037, { grain: 'z' }), ...cupboard('walnut', [-0.03, 5.15, 0, 0.62, 6.03, TOP - 0.037], 'x+', 2, 1, { open: 0.6 + LIFT }), ...cupboard('walnut', [-0.03, 6.48, 0, 0.62, 6.76, TOP - 0.037], 'x+', 1)] },
  { id: 'dishwasher', name: 'Dishwasher, 60 cm, built in', floor: 'P', build: [...cupboard('walnut', [-0.03, 4.55, 0, 0.62, 5.15, 0.79], 'x+', 1), box('fireglass', 0.5, 4.552, 0.794, 0.619, 5.148, TOP - 0.039, { bevel: 0.002 }), box('black', -0.03, 4.552, 0.79, 0.5, 5.148, TOP - 0.037, { bevel: 0 }), box('nickel', 0.618, 5.06, 0.82, 0.6205, 5.085, 0.835, { bevel: 0 })] },
  { id: 'waste-bins', name: 'Pull-out waste bins, 45 cm, beside the sink', floor: 'P', build: [...cupboard('walnut', [-0.03, 6.03, 0, 0.62, 6.48, TOP - 0.037], 'x+', 1)] },
  // two double sockets for the small appliances, one beside the hob. Centre 23 cm above the worktop
  { id: 'kitchen-sockets', name: 'Double sockets', floor: 'P', solid: false, build: [...socket(0.58, 4.007, TOP + 0.23, 'y+'), ...socket(1.03, 4.014, TOP + 0.23, 'y+'), ...socket(0.5, 7.397, TOP + 0.23, 'y-')] },
  // right of the sink: units, induction hob with the oven below, drawers, then the two-door fridge
  { id: 'kitchen-north', unless: 'ovenfridge', name: 'Kitchen units', floor: 'P', build: [...cupboard('walnut', [-0.04, 6.78, 0, 1.05, 7.395, TOP - 0.037], 'y-', 2), ...cupboard('walnut', [1.65, 6.78, 0, 2.46, 7.395, TOP - 0.037], 'y-', 1, 3)] },
  // three places for the oven, one at a time. Raised, its lower edge is at 80 cm, so a tray slides out at the height of the worktop.
  { id: 'oven', option: 'ovenlow', name: 'Built-in oven', floor: 'P', build: [...cupboard('walnut', [1.05, 6.78, 0, 1.65, 7.395, 0.155 + LIFT], 'y-', 1), ...lift(OVEN)] },
  ...ovenByFridge, ...ovenByStove,
  { id: 'hob', unless: 'ovenfridge', name: 'Induction hob', floor: 'P', build: lift(HOB) },
  { id: 'fridge', name: 'Two-door fridge', floor: 'P', build: [box('black', 2.512, 6.73, 0.02, 3.42, 7.38, 1.78, { bevel: 0.003 }), box('steel', 2.512, 6.67, 0.045, 2.9635, 6.728, 1.79, { bevel: 0.006, grain: 'z' }), box('steel', 2.9685, 6.67, 0.045, 3.42, 6.728, 1.79, { bevel: 0.006, grain: 'z' }), ...[2.925, 3.007].flatMap((x) => [bar('steel', [x, 6.625, 0.75], [x, 6.625, 1.5], 0.016), bar('steel', [x, 6.625, 0.8], [x, 6.672, 0.8], 0.012), bar('steel', [x, 6.625, 1.45], [x, 6.672, 1.45], 0.012)])] },
  // 40 cm deep worktop for the small appliances, along the wall of the tiled stove
  { id: 'kitchen-south', unless: 'ovenstove', name: 'Shallow units by the stove', floor: 'P', build: cupboard('walnut', [-0.02, 4.03, 0.0, 1.735, 4.415, TOP - 0.037], 'y+', 3) },
  { id: 'worktop', name: 'White quartz worktop', floor: 'P', build: [box('quartz', -0.03, 4.43, TOP - 0.037, 0.64, 5.36, TOP, { bevel: 0 }), box('quartz', -0.03, 5.82, TOP - 0.037, 0.64, 6.76, TOP, { bevel: 0 }), box('quartz', -0.03, 5.36, TOP - 0.037, 0.12, 5.82, TOP, { bevel: 0 }), box('quartz', 0.52, 5.36, TOP - 0.037, 0.64, 5.82, TOP, { bevel: 0 }), box('quartz', -0.03, 4.86, TOP, -0.012, 6.57, 0.985, { bevel: 0 })] },
  { id: 'worktop-south', unless: 'ovenstove', name: 'White quartz worktop', floor: 'P', build: [box('quartz', -0.03, 4.03, TOP - 0.037, 1.738, 4.43, TOP, { bevel: 0.002 }), box('quartz', 1.7, 4.0301, TOP - 0.036, 1.786, 4.338, TOP - 0.0002, { bevel: 0 }), box('walnut', 1.735, 4.3, 0, 1.786, 4.338, TOP - 0.037, { grain: 'z' })] },
  { id: 'worktop-north', unless: 'ovenfridge', name: 'White quartz worktop', floor: 'P', build: [box('quartz', -0.04, 6.76, TOP - 0.037, 2.46, 7.395, TOP, { bevel: 0.002 })] },
  { id: 'sink', name: 'Black sink and tap', floor: 'P', model: 'sinktap', at: [0.092, 5.59, TOP], solid: false, build: lift([box('black', 0.12, 5.36, 0.62, 0.52, 5.82, 0.63, { bevel: 0 }), box('black', 0.11, 5.35, 0.62, 0.125, 5.83, 0.813, { bevel: 0 }), box('black', 0.515, 5.35, 0.62, 0.53, 5.83, 0.813, { bevel: 0 }), box('black', 0.12, 5.35, 0.62, 0.52, 5.365, 0.813, { bevel: 0 }), box('black', 0.12, 5.815, 0.62, 0.52, 5.83, 0.813, { bevel: 0 })]) },
  { id: 'kitchen-tall', name: 'Fridge housing', floor: 'P', build: [box('walnut', 2.462, 6.76, 0, 2.48, 7.395, 2.445, { grain: 'z' }), box('walnut', 3.452, 6.76, 0, 3.497, 7.395, 2.445, { grain: 'z' }), ...cupboard('walnut', [2.48, 6.78, 1.84, 3.452, 7.395, 2.445], 'y-', 2)] },
  { id: 'kitchen-upper', unless: 'ovenfridge', name: 'Kitchen wall units with LED strip and extractor', floor: 'P', build: [...cupboard('walnut', [-0.04, 6.95, 1.59, 2.46, 7.395, 2.445], 'y-', 4), box('strip', 0.05, 7.3, 1.584, 2.42, 7.315, 1.591, { bevel: 0 }), box('black', 1.06, 6.99, 1.58, 1.64, 7.26, 1.591, { bevel: 0.002 })] },
  { id: 'kitchen-shelf', unless: 'ovenstove', name: 'Walnut shelf', floor: 'P', build: [box('walnut', -0.02, 4.03, 1.52, 1.76, 4.28, 1.59, { grain: 'x' }), box('strip', 0.05, 4.05, 1.514, 1.7, 4.065, 1.521, { bevel: 0 })] },
  { id: 'crockery', name: 'Bowls and jars', floor: 'P', solid: false, build: [cyl('ceramic', 0.32, 4.15, 1.59, 1.65, 0.045, 0.08), cyl('ceramic', 0.55, 4.15, 1.59, 1.72, 0.05), cyl('vase', 0.7, 4.16, 1.59, 1.81, 0.045, 0.03), cyl('pot', 1.02, 4.15, 1.59, 1.70, 0.06)] },
  { id: 'plates', unless: 'ovenstove', name: 'Plates', floor: 'P', solid: false, build: [cyl('ceramic', 1.35, 4.15, 1.59, 1.61, 0.1), cyl('ceramic', 1.35, 4.15, 1.61, 1.63, 0.1)] },
  { id: 'hob-jars', unless: 'ovenfridge', name: 'Jars and cutting board', floor: 'P', solid: false, build: lift([box('walnut', 1.9, 7.335, 0.812, 2.26, 7.365, 1.06, { grain: 'z' }), cyl('pot', 1.79, 7.25, 0.812, 0.98, 0.06), cyl('vase', 0.78, 7.24, 0.812, 0.95, 0.05)]) },
  { id: 'tiled-stove', name: 'Tiled stove', floor: 'P', build: tiledStove() },
  { id: 'stove-fleece', option: 'cosy', name: 'Sheepskin on the stove bench', floor: 'P', solid: false, build: [{ t: 'fleece', mat: 'fleece', at: [2.0, 4.8, 0.446], size: [0.5, 0.86], edge: 5.052 }] },
  { id: 'stove-cushions', option: 'cosy', name: 'Cushions on the stove bench', floor: 'P', solid: false, build: [pillow('rust', 1.97, 4.52, 0.462, 0.44, 0.42, 0.15, 13, 3), pillow('olive', 2.125, 4.78, 0.47, 0.35, 0.33, 0.13, 14, 76)] },
  // breakfast nook: small round table in front of the stove bench, with one stool. Take it out with hidden: true
  { id: 'nook-table', option: 'nook', name: 'Round table, 60 cm', floor: 'P', build: [slab('walnut', disc(0.3).map(([x, y]) => [1.99 + x, 5.43 + y]), 0.718, 0.742, { grain: 'x' }), cyl('black', 1.99, 5.43, 0.012, 0.718, 0.022), cyl('black', 1.99, 5.43, 0, 0.012, 0.2), cyl('black', 1.99, 5.43, 0.706, 0.718, 0.09)] },
  { id: 'nook-stool', option: 'nook', name: 'Stool', floor: 'P', build: [slab('walnut', disc(0.165).map(([x, y]) => [1.57 + x, 5.47 + y]), 0.43, 0.458, { grain: 'x' }), ...[45, 135, 225, 315].map((a) => { const c = Math.cos((a * Math.PI) / 180), q = Math.sin((a * Math.PI) / 180); return bar('black', [1.57 + 0.165 * c, 5.47 + 0.165 * q, 0.001], [1.57 + 0.115 * c, 5.47 + 0.115 * q, 0.43], 0.016); })] },
  // small appliances on the shallow worktop
  { id: 'mixer', option: 'appliances', name: 'Stand mixer', floor: 'P', solid: false, build: lift([slab('white', rounded(0.72, 4.115, 1.05, 4.305, 0.06), 0.812, 0.845), slab('white', rounded(0.72, 4.15, 0.83, 4.27, 0.045), 0.84, 1.07), slab('white', rounded(0.71, 4.145, 1.06, 4.275, 0.06), 1.06, 1.165), cyl('steel', 0.97, 4.21, 0.846, 0.99, 0.062, 0.1), cyl('steel', 0.97, 4.21, 0.985, 1.062, 0.02), cyl('steel', 0.78, 4.277, 1.1, 1.13, 0.012)]) },
  { id: 'airfryer', option: 'appliances', name: 'Air fryer', floor: 'P', solid: false, build: lift([slab('black', rounded(0.2, 4.07, 0.47, 4.35, 0.07), 0.818, 1.1), slab('black', rounded(0.215, 4.085, 0.455, 4.335, 0.06), 1.1, 1.125), box('fireglass', 0.27, 4.345, 1.02, 0.4, 4.353, 1.085), box('steel', 0.235, 4.349, 0.995, 0.435, 4.352, 0.999, { bevel: 0 }), bar('black', [0.335, 4.35, 0.94], [0.335, 4.42, 0.94], 0.045, 0.032)]) },
  { id: 'toaster', option: 'appliances', unless: 'ovenstove', name: 'Toaster', floor: 'P', solid: false, build: lift([slab('steel', rounded(1.14, 4.13, 1.41, 4.29, 0.04), 0.822, 0.995), box('black', 1.15, 4.14, 0.812, 1.4, 4.28, 0.824), ...[4.18, 4.235].map((y) => box('gap', 1.175, y - 0.011, 0.994, 1.375, y + 0.011, 0.9965, { bevel: 0 })), box('black', 1.408, 4.195, 0.93, 1.43, 4.225, 0.948)]) },
  { id: 'grill', option: 'appliances', unless: 'ovenstove', name: 'Electric contact grill', floor: 'P', solid: false, build: lift([box('black', 1.47, 4.1, 0.82, 1.71, 4.37, 0.875, { bevel: 0.004 }), box('steel', 1.47, 4.1, 0.885, 1.71, 4.37, 0.94, { bevel: 0.005 }), bar('black', [1.5, 4.37, 0.915], [1.5, 4.415, 0.93], 0.02), bar('black', [1.68, 4.37, 0.915], [1.68, 4.415, 0.93], 0.02), bar('black', [1.49, 4.415, 0.93], [1.69, 4.415, 0.93], 0.024)]) },
  // ---- hall
  { id: 'cellar-wall', name: 'Plastered wall of the basement stairs', floor: 'P', solid: false, build: [slab('paint', [[7.385, 5.44], [7.42, 5.44], [7.4, 7.4], [7.357, 7.4]], -0.128, 1.305)] },
  { id: 'upbath-threshold', name: 'Walnut threshold', floor: 'N', solid: false, build: [box('walnut', 6.2, 3.862, 0, 6.9, 4.122, 0.008, { grain: 'x', bevel: 0.002 })] },
  // three designs for the wall of the entrance, one at a time. Cabinets hang SHOES above the floor, so shoes slide under them.
  ...hallCalm, ...hallSlim, ...hallOpen,
  // warm LED strip on the wall, following the stairs 10 cm above the front edges of the steps: lower flight, then upper flight
  { id: 'stair-light', name: 'Warm white LED strip', floor: 'P', solid: false, build: [ledStrip([4.97, 6.422, 0.373], [6.235, 6.422, 1.436], 1), ledStrip([6.49, 5.4332, 1.629], [5.2, 5.4209, 2.749], 1)].flat() },
  washes('light-stairs', 'LED strip above the tall brick wall', 'N', [[[7.33, 5.48, 2.405], [7.303, 7.36, 2.405], 'down', 2.4]]),
  washes('light-cabinet', 'LED strip under the hall cabinets', 'P', [[[1.95, 9.09, 0.214], [4.5, 9.09, 0.214], 'down', 0.55]], { ceiling: false }),
  pictureLight('light-entrance', 2.5, 3.26, 7.7305, 2.29, 1), sconce('lamp-hall-2', 'P', 5.6, 7.7315, 'y+'), sconce('lamp-hall-3', 'P', 6.25, 9.482, 'y-'), sconce('lamp-hall-4', 'P', 3.688, 6.98, 'x+'),
  // ---- separate WC
  washes('light-wc', 'LED strips in the WC', 'P', [[[6.738, 9.68, 0.786], [6.738, 10.76, 0.786], 'down', 0.9], [[4.85, 10.73, 2.06], [5.35, 10.73, 2.06], 'y-', 1.3]], { ceiling: false }),
  { id: 'wc-box', name: 'Cistern box', floor: 'P', build: [box('cement', 6.755, 9.65, 0, 6.9, 10.785, 0.8, { bevel: 0 }), box('walnut', 6.71, 9.65, 0.8, 6.9, 10.785, 0.825, { grain: 'y' }), box('walnut', 6.71, 9.65, 0.772, 6.722, 10.785, 0.8, { grain: 'y' }) /* lip in front of the LED strip */] },
  { id: 'wc', name: 'Wall-hung toilet', floor: 'P', model: 'toilet', at: [6.487, 10.196, 0.072] },
  { id: 'wc-flush', name: 'Flush plate', floor: 'P', solid: false, model: 'flush', at: [6.753, 10.196, 0.6] },
  { id: 'wc-paper', name: 'Paper holder', floor: 'P', solid: false, model: 'paper', at: [6.42, 10.712, 0.72] },
  { id: 'wc-cabinet', name: 'Washbasin cabinet', floor: 'P', build: cupboard('walnut', [4.715, 10.34, 0.44, 5.5, 10.785, 0.742], 'y-', 1) },
  { id: 'wc-basin', name: 'Washbasin and tap', floor: 'P', model: 'basin', at: [5.1, 10.555, 0.484], solid: false },
  { id: 'wc-mirror', name: 'Oval mirror', floor: 'P', solid: false, model: 'mirror', at: [5.1, 10.768, 1.13], mirror: { at: [5.1, 10.758, 1.5565], face: 'y-', w: 0.485, h: 0.815, round: 0.22 } },
  { id: 'wc-store', name: 'Shallow cabinet, 15 cm deep', floor: 'P', build: cupboard('walnut', [5.9, 9.635, 1.25, 6.6, 9.79, 2.1], 'y+', 2) },
  { id: 'wc-hooks', name: 'Towel hooks', floor: 'P', solid: false, build: [...wallHook(5.7, 9.643, 1.35, 'y+', 'linenwhite', 0.14, 0.42), ...wallHook(5.82, 9.645, 1.35, 'y+')] },
  // ---- bathroom
  { id: 'bath-hooks', name: 'Towel hooks', floor: 'P', solid: false, build: [[6.28, 'linenwhite'], [6.44], [6.6, 'olivebed'], [6.76]].flatMap(([x, m]) => wallHook(x, 10.935 - (x - 6.18) * 0.021, 1.75, 'y+', m, 0.17, 0.85)) },
  // at the dry end of the bathtub, away from the shower
  { id: 'bath-store', name: 'Bathroom cabinet with a towel shelf, 18 cm deep', floor: 'P', build: [...cupboard('walnut', [4.8, 10.95, 1.35, 5.37, 11.14, 2.1], 'y+', 2), box('walnut', 4.8, 10.95, 1.02, 5.37, 11.14, 1.04, { grain: 'x' }), ...[4.8, 5.352].map((x) => box('walnut', x, 10.95, 1.04, x + 0.018, 11.14, 1.35, { grain: 'z' })), ...[[4.84, 'linenwhite'], [5.1, 'olivebed']].flatMap(([x, m]) => [0, 1, 2].map((i) => box(m, x, 10.97, 1.041 + i * 0.062, x + 0.22, 11.12, 1.1 + i * 0.062, { bevel: 0.012 })))] },
  { id: 'tub', name: 'Bathtub', floor: 'P', model: 'tub', at: [5.09, 11.95, 0.119], build: [box('cement', 5.44, 10.96, 0, 5.49, 12.8, 0.505, { bevel: 0.002 }), box('cement', 4.725, 10.955, 0, 5.44, 11.1, 0.505, { bevel: 0.002 })] },
  { id: 'shower', name: 'Shower', floor: 'P', solid: false, model: 'shower', at: [6.3, 12.494, 0.368] },
  { id: 'shower-wall', name: 'Shower wall', floor: 'P', build: [box('cement', 6.17, 11.38, 0, 6.885, 11.44, 2.446, { bevel: 0.002 })] },
  { id: 'radiator', name: 'Towel radiator', floor: 'P', solid: false, model: 'radiator', at: [6.845, 11.165, 1.271] },
  { id: 'bath-door', name: 'Sliding glass door', floor: 'P', solid: false, build: [bar('black', [5.2, 10.755, 2.12], [6.9, 10.755, 2.12], 0.025, 0.035), bar('black', [6.06, 10.752, 0.85], [6.06, 10.752, 1.15], 0.014)], glass: [[6.0, 10.768, 0.02, 6.74, 10.776, 2.1]] },
  washes('light-bath', 'LED strips above the bathroom tiles', 'P', [[[4.79, 12.735, 2.43], [6.8, 12.735, 2.43], 'down', 1.2], [[4.795, 11.02, 2.43], [4.785, 12.68, 2.43], 'down', 1]]),
  // ---- upstairs hall
  sconce('lamp-up-1', 'N', 3.76, 6.4, 'x+'), sconce('lamp-up-2', 'N', 3.813, 4.38, 'x+'), sconce('lamp-up-3', 'N', 4.9465, 4.72, 'x-'),
  // ---- bedroom
  { id: 'bed', name: 'Double bed', floor: 'N', model: 'bed', at: [6.08, 1.115, 0], grain: 'y' },
  nightstand(1, 4.86), nightstand(2, 7.235),
  { id: 'headboard', name: 'Walnut headboard', floor: 'N', build: [box('walnut', 4.18, -0.01, 0, 7.485, 0.045, 1.1, { grain: 'x' }), box('walnut', 4.18, -0.01, 1.1, 7.485, 0.085, 1.13, { grain: 'x' })] },
  { id: 'bedroom-slats', name: 'Slatted wall', floor: 'N', solid: false, build: Array.from({ length: 40 }, (_, i) => 4.185 + i * 0.0825).flatMap((x) => [box('slats', x, -0.012, 1.13, x + 0.055, 0.018, 2.421, { bevel: 0 }), box('paint', x + 0.055, -0.012, 1.13, x + 0.0825, -0.004, 2.421, { bevel: 0 })]) },
  { id: 'bedroom-wardrobe', name: 'Bedroom wardrobes', floor: 'N', build: cupboard('walnut', [3.552, 0, 0, 4.17, 2.84, 2.421], 'x+', 5) },
  washes('light-headboard', 'LED strip on the headboard', 'N', [[[4.22, 0.062, 1.137], [7.45, 0.062, 1.137], 'up', 0.8]], { ceiling: false }),
  // ---- upstairs bathroom
  washes('light-upbath', 'LED strips in the bathroom', 'N', [[[7.233, 4.47, 0.858], [7.233, 5.28, 0.858], 'down', 1], [[5.125, 4.18, 2.405], [5.135, 5.25, 2.405], 'down', 2], [[6.15, 5.272, 2.405], [7.2, 5.283, 2.405], 'down', 0.9]], { ceiling: false }),
  // shower over the full width of the room, 1.0 m long, behind a glass screen with a door
  { id: 'up-shower', name: 'Shower, 100 x 115 cm', floor: 'N', build: [box('ceramic', 5.1, 4.145, 0, 6.09, 5.292, 0.025, { bevel: 0.003 }), box('ceramic', 5.1, 4.145, 0.025, 5.15, 5.292, 0.05), box('ceramic', 6.05, 4.13, 0.025, 6.1, 5.296, 0.05), box('ceramic', 5.15, 4.13, 0.025, 6.05, 4.18, 0.05), box('ceramic', 5.15, 5.245, 0.025, 6.05, 5.296, 0.05), cyl('steel', 5.36, 4.72, 0.0245, 0.029, 0.055),
    bar('black', [6.075, 4.13, 2.0], [6.075, 5.294, 2.0], 0.025), bar('black', [6.075, 4.136, 0.05], [6.075, 4.136, 2.0], 0.02), bar('black', [6.075, 5.29, 0.05], [6.075, 5.29, 2.0], 0.02), bar('black', [6.075, 4.72, 0.05], [6.075, 4.72, 2.0], 0.02), bar('black', [6.1, 4.64, 0.95], [6.1, 4.64, 1.25], 0.014)], glass: [[6.072, 4.146, 0.06, 6.078, 4.71, 1.99], [6.072, 4.73, 0.06, 6.078, 5.28, 1.99]] },
  { id: 'up-showerset', name: 'Shower fittings', floor: 'N', solid: false, model: 'showerset', at: [5.172, 4.72, 0.95], turn: 180 },
  // boxed-in frame for the wall-hung toilet: 18 cm deep, and low enough (89 cm) to stay under the window
  { id: 'up-wc-box', name: 'Boxed-in toilet frame', floor: 'N', build: [box('burgundy', 7.25, 4.436, 0, 7.44, 5.308, 0.872, { bevel: 0 }), box('walnut', 7.205, 4.436, 0.872, 7.44, 5.308, 0.896, { grain: 'y' }), box('walnut', 7.205, 4.436, 0.844, 7.217, 5.308, 0.872, { grain: 'y' }) /* lip in front of the LED strip */] },
  { id: 'up-wc', name: 'Wall-hung toilet', floor: 'N', model: 'toilet', at: [6.979, 4.87, 0.072] },
  { id: 'up-flush', name: 'Flush plate', floor: 'N', solid: false, model: 'flush', at: [7.247, 4.87, 0.62] },
  // the vanity stands in the bedroom, between the two doors
  { id: 'up-basin', name: 'Washbasin and tap', floor: 'N', model: 'basin', at: [5.49, 3.649, 0.484], build: cupboard('walnut', [4.92, 3.434, 0.44, 6.06, 3.877, 0.742], 'y-', 2) },
  { id: 'up-mirror', name: 'Oval mirror', floor: 'N', solid: false, model: 'mirror', at: [5.49, 3.862, 1.13], mirror: { at: [5.49, 3.852, 1.5565], face: 'y-', w: 0.485, h: 0.815, round: 0.22 } },
  washes('light-vanity', 'LED strip above the vanity mirror', 'N', [[[5.24, 3.82, 2.06], [5.74, 3.82, 2.06], 'y-', 1.3]], { ceiling: false }),
  // ---- children's room and the room next to it
  sconce('lamp-kid-3', 'N', 2.7, 4.342, 'y+', 1.72),
  sconce('lamp-kid-1', 'N', 2.6, 7.394, 'y-', 1.55), sconce('lamp-kid-2', 'N', 0.6, 7.403, 'y-', 1.55),
  sconce('lamp-room-1', 'N', 3.382, 1.0, 'x-'), sconce('lamp-room-2', 'N', 3.37, 2.3, 'x-'), sconce('lamp-room-3', 'N', 1.7, -0.022, 'y+'),
  { id: 'kid-bed', name: "Child's bed", floor: 'N', model: 'kidbed', at: [2.47, 6.885, 0], grain: 'x' },
  { id: 'kid-pillow', name: 'Pillow', floor: 'N', solid: false, build: [pillow('linenwhite', 3.2, 7.2, 0.545, 0.42, 0.6, 0.14, 86, 0)] },
  { id: 'kid-rug', unless: 'kidlow', name: 'Blue rug', floor: 'N', solid: false, build: [box('rugblue', 1.45, 5.35, 0, 3.45, 6.3, 0.016, { bevel: 0.004 })] },
  { id: 'kid-desk', unless: 'kidlow', name: 'White desk', floor: 'N', build: [box('white', -0.05, 6.78, 0.72, 1.24, 7.385, 0.75), box('white', 1.21, 6.8, 0, 1.24, 7.385, 0.72), box('white', -0.05, 6.8, 0, -0.02, 7.385, 0.72)] },
  { id: 'kid-chair', unless: 'kidlow', name: 'Coral chair', floor: 'N', model: 'kidchair', at: [0.62, 6.62, 0], turn: 12 },
  { id: 'kid-wall', name: 'Burgundy wall panels', floor: 'N', solid: false, build: [box('burgundy', -0.08, 7.375, 0, 3.57, 7.41, 0.97, { bevel: 0 }), box('burgundy', -0.08, 4.7, 0, -0.04, 7.38, 0.97, { bevel: 0 })] },
  // ---- basement: laundry by the stairs, heating and drying behind the small door. Heights are measured from the basement floor
  { id: 'cellar-light-1', name: 'LED batten', floor: 'K', solid: false, build: batten(3.8, 4.8, 6.25) },
  { id: 'cellar-light-2', name: 'LED batten', floor: 'K', solid: false, build: batten(0.9, 2.6, 5.7) },
  // on the basement stairs: a wall lamp on the landing and a strip under the handrail, both switched by motion sensors at the top and the bottom
  sconce('lamp-cellar-stairs', 'P', 7.371, 6.4, 'x-', 0.95),
  { id: 'cellar-stair-light', name: 'LED strip with motion sensor', floor: 'K', solid: false, build: ledStrip([4.8, 7.37, 0.88], [6.1, 7.37, 1.955], -1) },
  { id: 'cellar-sensors', name: 'Motion sensor', floor: 'K', solid: false, build: [box('white', 7.33, 5.72, 3.05, 7.385, 5.79, 3.12, { bevel: 0.01 }), box('screen', 7.328, 5.737, 3.067, 7.331, 5.773, 3.103, { bevel: 0 }), box('white', 4.45, 7.315, 1.72, 4.52, 7.375, 1.79, { bevel: 0.01 }), box('screen', 4.467, 7.313, 1.737, 4.503, 7.316, 1.773, { bevel: 0 })] },
  { id: 'cellar-slope', name: 'Sloping ceiling under the stairs', floor: 'K', solid: false, build: [bar('paint', [4.9, 5.916, 1.99], [6.32, 5.916, 1.255], 0.98, 0.016)] },
  { id: 'laundry-plinth', name: 'Solid base for the machines, 30 cm', floor: 'K', build: [box('cement', 3.66, 5.395, 0, 4.98, 6.01, 0.3, { bevel: 0.004 })] },
  { id: 'washer', name: 'Washing machine', floor: 'K', build: laundryMachine(3.7, 5.415, 0.3) },
  { id: 'dryer', name: 'Heat pump dryer', floor: 'K', build: laundryMachine(4.335, 5.415, 0.3, true) },
  { id: 'laundry-things', name: 'Laundry basket and detergent', floor: 'K', solid: false, build: [cyl('linenwhite', 5.86, 6.12, 0.997, 1.2, 0.15, 0.18), cyl('white', 5.7, 5.55, 0.997, 1.2, 0.05), cyl('vase', 5.72, 5.69, 0.997, 1.17, 0.045), cyl('ceramic', 5.7, 5.83, 0.997, 1.13, 0.06)] },
  // small lifting pump for the washer, dryer and dehumidifier drains, size of a Grundfos Sololift2 C-3
  { id: 'lifting-pump', name: 'Lifting pump for waste water', floor: 'K', build: [box('white', 5.72, 5.58, 0, 5.88, 6.02, 0.34, { bevel: 0.012 }), bar('white', [5.8, 5.72, 0.33], [5.8, 5.72, 0.6], 0.032), bar('white', [5.8, 5.72, 0.585], [5.8, 5.4, 0.585], 0.032), bar('black', [5.8, 5.9, 0.33], [5.8, 5.9, 0.36], 0.05)] },
  // Weishaupt Aeroblock WAB 14 (about 11 kW): the heat pump itself stands outside. Inside: 280 l hot water tank (648 x 1754 mm), 100 l buffer, controller
  { id: 'heating-base', name: 'Level base for the tanks', floor: 'K', build: [box('cement', 0.05, 4.09, 0, 1.99, 4.85, 0.1, { bevel: 0.004 })] },
  { id: 'water-tank', name: 'Hot water tank, 280 l', floor: 'K', build: [cyl('white', 0.45, 4.48, 0.115, 1.854, 0.324), cyl('black', 0.45, 4.48, 0.1, 0.116, 0.29), cyl('steel', 0.45, 4.48, 1.853, 1.862, 0.09), ...[0.3, 0.6].map((x) => bar('brass', [x, 4.25, 1.85], [x, 4.25, 2.015], 0.028)), box('screen', 0.41, 4.8, 1.3, 0.49, 4.806, 1.38, { bevel: 0 })] },
  { id: 'buffer-tank', name: 'Heating buffer tank, 100 l', floor: 'K', build: [cyl('white', 1.13, 4.42, 0.115, 1.05, 0.255), cyl('black', 1.13, 4.42, 0.1, 0.116, 0.22), ...[1.03, 1.23].map((x) => bar('brass', [x, 4.26, 1.045], [x, 4.26, 1.25], 0.028))] },
  { id: 'heat-controller', name: 'Weishaupt heat pump controller', floor: 'K', solid: false, build: [box('white', 0.9, 4.09, 1.25, 1.35, 4.251, 1.8, { bevel: 0.008 }), box('screen', 1.03, 4.25, 1.55, 1.22, 4.253, 1.68, { bevel: 0 }), ...[0.98, 1.27].map((x) => bar('brass', [x, 4.16, 1.79], [x, 4.16, 2.015], 0.028))] },
  { id: 'heat-pumps', name: 'Heating pump group', floor: 'K', solid: false, build: [box('black', 1.55, 4.1, 1.15, 1.8, 4.3, 1.55, { bevel: 0.012 }), ...[1.61, 1.74].map((x) => bar('brass', [x, 4.19, 1.54], [x, 4.19, 2.015], 0.028)), cyl('burgundy', 1.68, 4.35, 0.14, 0.62, 0.19), cyl('black', 1.68, 4.35, 0.1, 0.145, 0.13)] },
  { id: 'dehumidifier', name: 'Dehumidifier', floor: 'K', build: [slab('white', rounded(0.1, 5.3, 0.35, 5.66, 0.04), 0.02, 0.6), ...[0, 1, 2, 3, 4, 5, 6].map((i) => box('gap', 0.349, 5.36, 0.16 + i * 0.03, 0.3512, 5.6, 0.172 + i * 0.03, { bevel: 0 })), box('screen', 0.16, 5.38, 0.599, 0.28, 5.58, 0.602, { bevel: 0 }), ...[5.36, 5.6].map((y) => bar('black', [0.13, y, 0.012], [0.32, y, 0.012], 0.024))] },
  { id: 'rack-1', option: 'racks', name: 'Drying rack', floor: 'K', build: dryingRack(0.95, 6.9, [[0.1, 0.45, 0.62, 'linenwhite', 0], [0.7, 0.5, 0.7, 'olive', 0], [0.2, 0.4, 0.5, 'rugblue', 4], [0.75, 0.45, 0.66, 'linenwhite', 6]]) },
  { id: 'rack-2', option: 'racks', name: 'Drying rack', floor: 'K', build: dryingRack(2.55, 6.9, [[0.12, 0.5, 0.68, 'rust', 1], [0.8, 0.35, 0.45, 'linenwhite', 1], [0.3, 0.5, 0.6, 'linenwhite', 5]]) },
  // ---- outside
  { id: 'terrace', name: 'Wooden terrace', floor: 'P', build: [box('deck', 7.79, -0.32, -0.22, 11.8, 3.9, -0.03, { bevel: 0, grain: 'y' })] },
  { id: 'front-frame', name: 'Frame of the front door, white PVC', floor: 'P', solid: false, build: [box('pvc', 1.68, 7.872, 0, 1.765, 7.94, 2.079), box('pvc', 1.698, 8.851, 0, 1.783, 8.918, 2.079), box('pvc', 1.69, 7.94, 2.008, 1.775, 8.851, 2.079), box('steel', 1.69, 7.94, 0, 1.775, 8.851, 0.008, { bevel: 0.002 })] },
  { id: 'paving', name: 'Grey paving', floor: 'P', build: [box('pavers', 7.3, 3.9, -0.23, 11.8, 9.6, -0.06, { bevel: 0 }), box('pavers', -0.36, 7.72, -0.23, 1.52, 9.72, -0.06, { bevel: 0 })] },
  { id: 'garage', name: 'Neighbouring garage', floor: 'P', build: [box('exterior', -0.36, 9.75, -0.23, 4.38, 13.1, 2.5, { bevel: 0 })] },
  { id: 'balcony', name: 'Balcony', floor: 'N', build: [box('exterior', 7.7, -0.33, -0.25, 8.85, 3.86, -0.08, { bevel: 0 }), box('tile', 7.7, -0.33, -0.08, 8.85, 3.86, -0.06, { bevel: 0 }), ...[[[7.75, -0.3], [8.82, -0.3]], [[8.82, -0.3], [8.82, 3.83]], [[8.82, 3.83], [7.75, 3.83]]].flatMap(([a, b]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.11); return [bar('black', [...a, 0.95], [...b, 0.95], 0.035), bar('black', [...a, 0.02], [...b, 0.02], 0.025), ...Array.from({ length: n + 1 }, (_, i) => { const x = a[0] + ((b[0] - a[0]) * i) / n, y = a[1] + ((b[1] - a[1]) * i) / n; return bar('black', [x, y, i % n ? 0.02 : -0.06], [x, y, 0.95], i % n ? 0.012 : 0.035); })]; })] },
  ...paintings, stairPrints,
  ...ideas,
];
// Doors that open and close when tapped: hinge, other edge, height, and which way they turn (degrees). They turn the other way if you stand there.
// Every door opens one way only. hinge: the turning side; edge: the free side; swing: degrees, + turns left and - turns right as seen from the hinge towards the edge.
//   litOpen: its back is lit as it stands open, not as it is shut (the stairs behind it are dark); outside: leads out of the house; cutout: glass pane [along the door from the hinge, height] x 4, as seen from indoors
export const doors = [
  { id: 'front-door', name: 'Front door, white PVC', floor: 'P', hinge: [1.752, 7.945], edge: [1.769, 8.845], h: 1.985, swing: -90, mat: 'pvc', handle: 'nickel', outside: true, cutout: [[0.2, 0.3], [0.395, 0.365], [0.755, 1.8], [0.125, 1.615]] },
  { id: 'wc-door', name: 'WC door', floor: 'P', hinge: [4.74, 9.52], edge: [5.53, 9.51], h: 2.0, swing: -90 },
  { id: 'cellar-door', name: 'Door to the basement stairs', floor: 'P', hinge: [4.88, 5.505], edge: [4.88, 6.295], h: 2.02, swing: 105, litOpen: true },
  { id: 'kid-door', name: "Door to the child's room", floor: 'N', hinge: [3.735, 4.695], edge: [3.712, 5.47], h: 1.955, swing: 100 },
  { id: 'room-door', name: 'Door to the room', floor: 'N', hinge: [1.665, 3.96], edge: [0.9, 3.938], h: 1.96, swing: 95 },
  { id: 'bedroom-door', name: 'Bedroom door', floor: 'N', hinge: [3.99, 4.013], edge: [4.77, 4.006], h: 1.955, swing: -95 },
  { id: 'upbath-door', name: 'Upstairs bathroom door', floor: 'N', hinge: [6.885, 3.99], edge: [6.215, 3.998], h: 2.02, swing: 92 },
];
