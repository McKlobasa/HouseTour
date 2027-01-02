// The surroundings seen through the windows, cut out of four photos taken from the windows. Run: npm run outside
// Only needed when the cut-outs change. The photos stay outside the repository (they show plates and a house number);
// what is stored has neither, and no camera data: data/new/textures/outside.webp, view.webp (sky) and data/new/outside.json (where each piece stands).
import sharp from 'sharp'; import fs from 'node:fs';
const SRC = process.env.PHOTOS ?? '../outside-photos/', W = 2000, H = 1500, F = 1387, G = -0.75; // pictures at 2000 x 1500, focal length in those pixels, height of the ground
const shots = { kitchen: { file: '1-kitchen.jpg', at: [-0.1, 5.7], to: -1, yaw: 0.6 }, living: { file: '2-living.jpg', at: [-0.1, 1.9], to: -1, yaw: 0 }, dining: { file: '3-dining.jpg', at: [7.7, 1.9], to: 1, yaw: -13 }, hall: { file: '4-hall.jpg', at: [7.35, 8.5], to: 1, yaw: 0, pitch: -4.3 } };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
for (const s of Object.values(shots)) { const { data } = await sharp(SRC + s.file).rotate().resize(W, H).toColorspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true }); s.px = data; }

// ---- small picture tools: a picture is { w, h, d } with d as RGBA floats 0..255
const pic = (w, h) => ({ w, h, d: new Float32Array(w * h * 4) });
const get = (p, x, y) => { x = clamp(x, 0, p.w - 1.001); y = clamp(y, 0, p.h - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = (j * p.w + i) * 4, r = [0, 0, 0, 0]; for (let c = 0; c < 4; c++) r[c] = (p.d[o + c] * (1 - u) + p.d[o + 4 + c] * u) * (1 - v) + (p.d[o + p.w * 4 + c] * (1 - u) + p.d[o + p.w * 4 + 4 + c] * u) * v; return r; };
const draw = (w, h, f) => { const p = pic(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.d.set(f(x, y), (y * w + x) * 4); return p; };
const mask = async (polys, w = W, h = H) => { const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%"/>${polys.map((P) => `<polygon fill="#fff" points="${P.map((q) => q.join()).join(' ')}"/>`).join('')}</svg>`)).greyscale().raw().toBuffer({ resolveWithObject: true }); return (x, y) => data[(clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1)) * info.channels] / 255; };
const svg = async (w, h, body) => { const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { w, h, d: Float32Array.from(data) }; };
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
/** the grey sky becomes clear, also between bare branches. solid: always kept; zone: where branches against the sky are kept */
const key = async (s, solid, zone) => {
  const K = 20, kw = W / K, kh = H / K, top = new Float32Array(kw * kh), S = await mask(solid), Z = await mask(zone);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 3, k = ((y / K) | 0) * kw + ((x / K) | 0); top[k] = Math.max(top[k], lum(s.px[o], s.px[o + 1], s.px[o + 2])); }
  const sky = (x, y) => { let m = 0, n = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = clamp(((x / K) | 0) + i, 0, kw - 1), b = clamp(((y / K) | 0) + j, 0, kh - 1); m += top[b * kw + a]; n++; } return m / n; };
  return draw(W, H, (x, y) => { const o = (y * W + x) * 3, c = [s.px[o], s.px[o + 1], s.px[o + 2]], k = S(x, y), z = Z(x, y); if (k > 0.99) return [...c, 255]; if (k < 0.01 && z < 0.01) return [70, 62, 56, 0]; const m = sky(x, y), a = smooth(0.1, 0.5, (m - lum(...c)) / m) * z, f = Math.max(a, k); return [...c.map((v) => (k > 0.5 ? v : a > 0.3 ? clamp((v - (1 - a) * m) / a, 15, 200) : 62)), f * 255]; });
};
const homography = (pairs) => { const A = Array.from({ length: 8 }, () => new Float64Array(9)); for (const [[x, y], [u, v]] of pairs) for (const r of [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]) for (let i = 0; i < 8; i++) for (let j = 0; j < 9; j++) A[i][j] += r[i] * r[j]; for (let i = 0; i < 8; i++) { let p = i; for (let k = i; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < 8; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 9; j++) A[k][j] -= f * A[i][j]; } } const h = A.map((r, i) => r[8] / r[i]); return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; }; };
const rad = Math.PI / 180;
/** where a point of the plan lands in a photo, and the other way round at a given distance */
const see = (s, [x, y, z]) => { const a = s.yaw * rad, p = (s.pitch ?? 0) * rad, dx = (x - s.at[0]) * s.to, dy = -(y - s.at[1]) * s.to, f = dx * Math.cos(a) + dy * Math.sin(a), r = dy * Math.cos(a) - dx * Math.sin(a), u = z - 1.6, f2 = f * Math.cos(p) + u * Math.sin(p), u2 = u * Math.cos(p) - f * Math.sin(p); return [1000 + (F * r) / f2, 750 - (F * u2) / f2]; };
const place = (s, D, px, py) => { const a = s.yaw * rad, r = ((px - 1000) / F) * D, f = D, dx = f * Math.cos(a) - r * Math.sin(a), dy = r * Math.cos(a) + f * Math.sin(a); return [s.at[0] + dx * s.to, s.at[1] - dy * s.to, 1.6 - ((py - 750) / F) * D]; };

// ---- sunny: the photos were taken on a grey day
const sunny = (p, { light = 1, warm = 1, sat = 1.38 } = {}) => { for (let i = 0; i < p.d.length; i += 4) { const c = [p.d[i], p.d[i + 1], p.d[i + 2]].map((v) => { const t = clamp(v / 255); return 0.82 * t + 0.42 * t * t * (3 - 2 * t); }); const l = lum(...c), k = [1.07 * warm, 1.0, 0.9 / warm]; for (let j = 0; j < 3; j++) p.d[i + j] = clamp((l + (c[j] - l) * sat) * k[j] * light, 0, 1) * 255; } return p; };
const cells = {}, order = [], cell = (name, p) => { cells[name] = p; };
/** quads are listed from far to near: they are drawn in this order. uv: part of the cell, 0..1, v downwards */
const quad = (name, [a, b, c, d], tint = 1, uv = [0, 0, 1, 1]) => order.push({ name, at: [a, b, c, d], tint, uv });
const board = (name, s, D, [x0, y0, x1, y1], tint, uv) => quad(name, [place(s, D, x0, y0), place(s, D, x1, y0), place(s, D, x1, y1), place(s, D, x0, y1)], tint, uv);
const flat = async (name, color) => cell(name, await svg(16, 16, `<rect width="16" height="16" fill="${color}"/>`));
const { kitchen, living, dining, hall } = shots;

// ======== east: yellow house, orchard, garden
const gardenH = [[[1096, 322], [1095, 431]], [[1414, 303], [1432, 397]], [[1840, 300], [1925, 370]], [[1580, 418], [1580, 508]], [[1612, 457], [1615, 550]], [[1660, 418], [1672, 503]], [[1350, 472], [1325, 572]], [[1387, 498], [1365, 598]], [[1370, 530], [1350, 630]], [[1307, 287], [1308, 385]], [[1917, 391], [1987, 465]]];
const toHall = homography(gardenH.map(([a, b]) => [b, a]));
{
  const p4 = await key(hall, [[[1085, 415], [1096, 322], [1308, 318], [1307, 287], [1340, 287], [1338, 318], [1414, 303], [1840, 300], [1995, 388], [1917, 393], [1917, 462], [2000, 462], [2000, 662], [1962, 662], [1962, 880], [1612, 880]]], []);
  const p3 = await key(dining, [[[137, 431], [247, 427], [247, 403], [302, 405], [302, 425], [510, 420], [602, 548], [562, 556], [575, 690], [1130, 692], [790, 860], [600, 860]], [[790, 655], [840, 640], [985, 627], [992, 650], [1068, 660], [1068, 545], [1090, 545], [1095, 431], [1308, 424], [1308, 385], [1340, 385], [1337, 420], [1432, 410], [1432, 397], [1925, 370], [2000, 405], [2000, 466], [1986, 466], [1986, 600], [1400, 640], [1130, 700], [790, 720]]], [[[130, 236], [1080, 236], [1080, 700], [130, 700]]]);
  const canopy = [[2000, 592], [1600, 612], [1400, 632], [1130, 682], [985, 682], [960, 675], [900, 705], [870, 760], [850, 800], [752, 800], [752, 900]], ok3 = await mask([[[130, 236], [2000, 236], ...canopy, [600, 900], [612, 835], [0, 312]]]), ok4 = await mask([[[1100, 300], [2000, 300], [2000, 662], [1960, 662], [1960, 860], [1625, 860], [1080, 400]]]);
  const X0 = 250, X1 = 2070, Y0 = 240, Y1 = 890;
  const p = draw(X1 - X0, Y1 - Y0, (i, j) => {
    const x = i + X0, y = j + Y0, k = x < 1999 && !(x > 818 && x < 862 && y > 758 && y < 812) ? ok3(x, y) : 0; if (k > 0.9) return get(p3, x, y);
    const [u, v] = toHall(x, y); if (x > 1080 && u < 1999 && v < 858 && ok4(u, v) > 0.95 && ok4(u - 6, v + 6) > 0.95) return get(p4, u, v).map((c, i) => (i < 3 ? c * 0.94 : c));
    if (x > 1130 && x < 1480 && y < 760) { const q = get(p3, 1268 + ((x * 5 + y * 3) % 14), 638 + ((y * 7 + x) % 12)), n = 1 - 0.12 * smooth(690, 760, y); return [q[0] * n, q[1] * n, q[2] * n, 255]; } // wall behind the canopy
    const at = (n) => get(p3, 628 + n, y > 795 ? 795 - (y - 795) : y), n = (((x * 1.07 + 40) % 180) + 180) % 180, c = at(n); if (n < 158) return c; const d = at(n - 158 - 2 < 0 ? 0 : n - 160), t = (n - 158) / 22; return c.map((v, i) => v * (1 - t) + d[i] * t); // more of the same bushes
  });
  for (let j = p.h - 14; j < p.h; j++) for (let i = 0; i < p.w; i++) p.d[(j * p.w + i) * 4 + 3] *= (p.h - 1 - j) / 14;
  cell('garden', sunny(p, { light: 1.04 }));
  globalThis.garden = [X0, Y0, X1, Y1];
}
// ======== west: sheds, factory hall, neighbours
{
  const A = [462, 490, 1640, 905], p = await key(kitchen, [[[462, 530], [468, 534], [527, 630], [482, 632], [482, 661], [729, 662], [729, 650], [877, 654], [877, 630], [882, 612], [915, 614], [916, 503], [927, 503], [928, 614], [1003, 617], [1003, 598], [1033, 598], [1033, 613], [1262, 616], [1283, 671], [1640, 672], [1640, 905], [462, 905]]], [[[462, 490], [1345, 490], [1345, 690], [462, 690]]]), L = { w: W, h: H, d: new Float32Array(W * H * 4) };
  for (let i = 0; i < W * H; i++) { L.d[i * 4] = living.px[i * 3]; L.d[i * 4 + 1] = living.px[i * 3 + 1]; L.d[i * 4 + 2] = living.px[i * 3 + 2]; L.d[i * 4 + 3] = 255; }
  const q = draw(A[2] - A[0], A[3] - A[1], (i, j) => { let x = i + A[0], y = j + A[1]; if (x > 1542) x = 3084 - x; if (x > 1060 && x < 1222 && y > 803) { const t = (x - 1060) % 116, m = t < 58 ? t : 116 - t; return get(L, 1328 + m, 792 + ((y - 800) * 110) / 105); } return get(p, x, y); }); // the boards of the shed continue where the swing stood
  for (let j = q.h - 8; j < q.h; j++) for (let i = 0; i < q.w; i++) q.d[(j * q.w + i) * 4 + 3] *= (q.h - 1 - j) / 8;
  cell('sheds', sunny(q, { light: 1.06 })); globalThis.sheds = A;
  const B = [1355, 20, 2150, 990], r = await key(kitchen, [[[1516, 692], [1648, 399], [2000, 401], [2000, 908], [1733, 906], [1736, 990], [1684, 990], [1690, 906], [1557, 900], [1557, 694]]], [[[1355, 20], [2000, 20], [2000, 420], [1650, 420], [1530, 668], [1355, 668]]]);
  const t = draw(B[2] - B[0], B[3] - B[1], (i, j) => { let x = i + B[0], y = j + B[1]; if (x > 1998) { const m = 3996 - x; if (y < 470) x = m; else if (y < 904) { x = 1945 + ((x * 7) % 45); y = 668 + ((y * 5) % 40); } else return [0, 0, 0, 0]; } const c = get(r, x, y); if (j + B[1] < 396) c[3] *= smooth(20, 110, j + B[1]) * smooth(2000, 1860, i + B[0]); return c; });
  cell('house', sunny(t, { light: 1.08 })); globalThis.house = B;
  // grey house: front as seen from the living room (right half, the left half is its mirror image)
  const top = await mask([[[125, 81], [620, 187], [638, 206], [638, 222], [614, 232], [566, 250], [562, 1060], [125, 1060]]]);
  cell('grey-front', sunny(draw(520, 990, (i, j) => { let x = i + 125, y = j + 70; const a = top(x, y) * 255; if (x > 524 && x < 553 && y > 796 && y < 819) x = 505; /* no house number */ if (x < 340 && y > 485 && y < 795) { if (x > 250 && y > 565 && y < 722) x = 680 - x; else { x = 460 + (x % 70); } } if (x < 175 && y > 830 && y < 915) x = 200; if (y > 940) { const n = (Math.sin(i * 12.9 + j * 78.2) * 437.5) % 1; return [...(y < 968 ? get(L, 455 + (x % 30), 930).slice(0, 3) : [140, 148, 168]).map((v) => v + n * 2), a]; } return [...get(L, x, y).slice(0, 3), a]; }), { light: 1.02, sat: 1.15 }));
  // its side, straightened
  cell('grey-side', sunny(draw(680, 560, (i, j) => { const x = -12.4 - (i / 679) * 8.5, z = 6.05 - (j / 559) * 6.85, [u, v] = see(kitchen, [x, -2.03, z]); if (z < 1.02) { const door = (i > 60 && i < 260) || (i > 400 && i < 590); return z > 0.95 ? [90, 94, 104, 255] : door ? [188, 190, 194 - ((j / 9) | 0) % 2 * 8, 255].map((q, k) => (k < 3 ? q * 0.8 : q)) : [150, 154, 166, 255]; } return [...get({ w: W, h: H, d: raw(kitchen) }, u, v).slice(0, 3), 255]; }), { light: 0.86, warm: 0.97, sat: 1.1 }));
  cell('hedge', sunny(draw(180, 180, (i, j) => { const m = (v) => (v < 90 ? v : 179 - v); return [...get(L, 1026 + m(i), 848 + m(j) * 0.94).slice(0, 3), 255]; }), { light: 1.1, sat: 1.05 }));
  const bush = await key(living, [[[1040, 850], [1030, 780], [1045, 740], [1090, 728], [1120, 738], [1160, 715], [1205, 712], [1230, 738], [1255, 770], [1262, 800], [1270, 850], [1262, 880], [1130, 885], [1122, 845], [1060, 815]]], []);
  cell('bush', sunny(draw(250, 180, (i, j) => { let c = get(bush, 1025 + i, 706 + j); if (c[3] < 200 && j > 30) for (const [m, n] of [[250 - i, j], [i, 250 - j], [250 - i, 250 - j], [150 + (i % 60), 100 + (j % 40)]]) { const d = get(bush, 1025 + clamp(m, 0, 249), 706 + clamp(n, 0, 179)); if (d[3] > 250) { c = d; break; } } const a = Math.atan2(j - 95, i - 125), q = Math.hypot((i - 125) / 121, (j - 92) / 88) + 0.05 * Math.sin(a * 9) + 0.03 * Math.sin(a * 23 + 1) + 0.025 * Math.sin(a * 51); c[3] *= smooth(0.98, 0.9, q); return c; }), { light: 1.15, sat: 1.1 }));
}
function raw(s) { return s.rgba ??= (() => { const d = new Float32Array(W * H * 4); for (let i = 0; i < W * H; i++) { d[i * 4] = s.px[i * 3]; d[i * 4 + 1] = s.px[i * 3 + 1]; d[i * 4 + 2] = s.px[i * 3 + 2]; d[i * 4 + 3] = 255; } return d; })(); }
// ======== the outbuilding across from the hall: front and roof tiles
const GX = 11.95;
{
  const C = { w: W, h: H, d: raw(hall) }, keep = await mask([[[300, 0], [655, 0], [922, 232], [903, 266], [1592, 874], [1545, 860], [1540, 1348], [300, 1375]]]);
  const y0 = 10.0, y1 = 6.55, z0 = 3.55, z1 = G;
  cell('barn', sunny(draw(860, 940, (i, j) => { const y = y0 + ((y1 - y0) * i) / 859, z = z0 + ((z1 - z0) * j) / 939; let [u, v] = see(hall, [GX - 0.0, y, z]); const a = v < 1340 ? keep(u, v) : keep(u, 1330); if (u > 805 && u < 850 && v > 285 && v < 352) u += 48; /* camera on the wall left out */ if (v > 1262) v = 1262; return [...get(C, u, v).slice(0, 3), a * 255]; }), { light: 1.12, warm: 1.02, sat: 1.15 }));
  cell('plaster', sunny(draw(240, 240, (i, j) => [...get(C, 420 + i, 620 + j).slice(0, 3).map((v, k) => 0.35 * v + 0.65 * get(C, 540, 740)[k]), 255]), { light: 1.12, warm: 1.02, sat: 1.15 }));
  const R = { w: W, h: H, d: raw(dining) }, t = homography([[[0, 255], [246, 922]], [[255, 255], [585, 826]], [[255, 0], [440, 700]], [[0, 0], [12, 742]]]);
  cell('tiles', sunny(draw(256, 256, (i, j) => get(R, ...t(i, j))), { light: 1.2 }));
}
cell('mesh', await svg(256, 128, `<g stroke="#b9bbb6" stroke-width="1.3" fill="none" stroke-opacity=".75">${Array.from({ length: 50 }, (_, i) => `<path d="M${i * 9 - 130} 128L${i * 9} 0M${i * 9 - 130} 0L${i * 9} 128"/>`).join('')}<path d="M0 1H256" stroke-width="2"/></g>`));
cell('gate', await svg(256, 128, `<g fill="#30363d"><rect y="2" width="256" height="8"/><rect y="106" width="256" height="9"/>${Array.from({ length: 12 }, (_, i) => `<rect x="${i * 21.3 + 7}" y="6" width="4.6" height="102"/>`).join('')}</g>`));
cell('boards', await svg(256, 256, `<rect width="256" height="256" fill="#e9e7dd"/>${Array.from({ length: 22 }, (_, i) => `<rect x="${i * 11.6}" width="1.4" height="256" fill="#c3c2b6"/>`).join('')}<rect y="42" width="256" height="15" fill="#f4f2ea"/><rect y="57" width="256" height="3" fill="#b9b8ac"/><rect width="20" height="256" fill="#f2f0e8"/><rect x="20" width="2" height="256" fill="#b5b4a8"/><rect y="226" width="256" height="30" fill="#8b9a6a" fill-opacity=".25"/>`));
for (const [n, c] of Object.entries({ concrete: '#a9a498', white: '#ecebe4', sheet: '#c9d4dc', gutter: '#6d6a66', verge: '#43342d', soffit: '#8d97a8', roof: '#514640', gatepost: '#30363d' })) await flat(n, c);

const r4 = (v) => Math.round(v * 1e4) / 1e4, lit = [[[1676, 508], [1728, 566]]].map(([a, b]) => { const p = place(dining, 26.9, ...a), q = place(dining, 26.9, ...b); return [(p[0] + q[0]) / 2, p[1], q[1], p[2], q[2]].map(r4); }); // windows that are lit in the evening: x, y from, y to, top, bottom
// ======== where everything stands, far to near
const box = (name, x0, y0, x1, y1, z0, z1, tints = [1, 0.8, 1.05]) => { const e = x0 < 0, f = e ? Math.max(x0, x1) : Math.min(x0, x1), b = e ? Math.min(x0, x1) : Math.max(x0, x1); quad(name, [[f, y0, z1], [b, y0, z1], [b, y0, z0], [f, y0, z0]], tints[1]); quad(name, [[f, y1, z1], [b, y1, z1], [b, y1, z0], [f, y1, z0]], tints[1]); quad(name, [[b, y0, z1], [b, y1, z1], [f, y1, z1], [f, y0, z1]], tints[2]); quad(name, [[f, y0, z1], [f, y1, z1], [f, y1, z0], [f, y0, z0]], tints[0]); };
const far = (x, y0, y1, flip, house) => { const u = house ? [0.455, 0.1, 0.965, 1] : [0.205, 0, 0.44, 1], h = Math.abs(y1 - y0) * (house ? 0.63 : 1.05), q = [[x, y0, G + h], [x, y1, G + h], [x, y1, G - 0.1], [x, y0, G - 0.1]]; quad('garden', q, 0.97, flip ? [u[2], u[1], u[0], 1] : u); };
// more of the village to both sides, out of the same pictures
far(-50, -44, -26, true, true); far(-50, 34, 52, false, true); far(50, 48, 30, true, true); far(50, -14, -33, false, true);
for (let k = 0; k < 7; k++) { far(-44, 30 + k * 9, 39 + k * 9, k % 2); far(-44, -24 - k * 9, -15 - k * 9, k % 2); far(46, 25 + k * 9, 16 + k * 9, k % 2); far(46, -8 - k * 9, -17 - k * 9, k % 2); } // an unbroken row of trees: every second piece is a mirror image
board('garden', dining, 27, garden);
[[30, 12.8, 4.4, 1.9], [29, 9.9, 3.3, 1.6], [27.5, 7.2, 4.4, 2.2], [26.5, 5.0, 4, 2.6], [25.6, 2.6, 4, 2.9], [25, 0.9, 2.6, 1.7], [25.5, -3.4, 3.4, 1.7], [25, -6.2, 4.4, 2.3], [26, -9.5, 3.4, 1.8]].forEach(([x, y, w, h], i) => quad('bush', [[x, y + w / 2, G + h], [x, y - w / 2, G + h], [x, y - w / 2, G - h * 0.35], [x, y + w / 2, G - h * 0.35]], 0.9 + (i % 3) * 0.05, i % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1]));
board('sheds', kitchen, 22, sheds); board('house', kitchen, 18, house);
// grey house
{ const d = 12.3, Y = (px) => 1.9 + ((px - 1000) / F) * d, Z = (py) => 1.6 - ((py - 750) / F) * d, y0 = Y(125), y1 = Y(645), z1 = Z(70), z0 = Z(1060), e = -1.3, X = -12.4, B = -21.4;
  quad('roof', [[X, e, 6.45], [B, e, 6.45], [B, y0, z1 - 0.2], [X, y0, z1 - 0.2]], 1);
  quad('grey-side', [[X, -2.03, 6.05], [-20.9, -2.03, 6.05], [-20.9, -2.03, G - 0.05], [X, -2.03, G - 0.05]]);
  quad('soffit', [[X, -2.03, 6.02], [B, -2.03, 6.02], [B, e, 6.0], [X, e, 6.0]], 0.75); quad('roof', [[X, e, 6.48], [B, e, 6.48], [B, e, 6.0], [X, e, 6.0]], 0.9);
  for (const [a, b, c, e2] of [[272, 292, 418, 394], [-175, 582, -5, 706]]) lit.push([X + 0.03, Y(a), Y(b * 0 + c), Z(b), Z(e2)].map(r4));
  quad('grey-front', [[X, 2 * y0 - y1, z1], [X, y0, z1], [X, y0, z0], [X, 2 * y0 - y1, z0]], 1, [1, 0, 0, 1]); quad('grey-front', [[X, y0, z1], [X, y1, z1], [X, y1, z0], [X, y0, z0]]); }
// hedge and fences towards the street
const post = (x, y, h, n = 'concrete', r = 0.07) => box(n, x + r, y - r, x - r, y + r, G, G + h);
for (let k = 0; k < 5; k++) quad('hedge', [[-10.2 - k * 2.2, 3.0, G + 1.75], [-12.4 - k * 2.2, 3.0, G + 1.75], [-12.4 - k * 2.2, 3.0, G], [-10.2 - k * 2.2, 3.0, G]], 0.72, [0, 0, 1, 0.9]);
for (let k = 4; k >= 0; k--) quad('hedge', [[-10.2 - k * 2.2, 2.0, G + 1.75], [-12.4 - k * 2.2, 2.0, G + 1.75], [-12.4 - k * 2.2, 3.0, G + 1.75], [-10.2 - k * 2.2, 3.0, G + 1.75]], 1.2, [0, 0, 1, 0.5]);
quad('hedge', [[-10.2, 2.0, G + 1.75], [-10.2, 3.0, G + 1.75], [-10.2, 3.0, G], [-10.2, 2.0, G]], 1.05, [0, 0, 0.55, 1]);
for (let y = 3.3; y < 26; y += 2.5) { quad('mesh', [[-9.2, y, G + 1.35], [-9.2, y + 2.5, G + 1.35], [-9.2, y + 2.5, G + 0.25], [-9.2, y, G + 0.25]], 0.9); quad('concrete', [[-9.15, y, G + 0.27], [-9.15, y + 2.5, G + 0.27], [-9.15, y + 2.5, G - 0.05], [-9.15, y, G - 0.05]], 0.72); post(-9.2, y, 1.5); }
for (let y = -3, n = 0; n < 3; n++, y += 2.07) quad('gate', [[-9.1, y, G + 1.25], [-9.1, y + 2.07, G + 1.25], [-9.1, y + 2.07, G + 0.02], [-9.1, y, G + 0.02]]);
for (let y = -18; y < -3.1; y += 2.5) quad('gatepost', [[-9.1, y, G + 1.25], [-9.1, y + 2.46, G + 1.25], [-9.1, y + 2.46, G], [-9.1, y, G]], 1.15);
post(-9.1, -3.05, 1.35, 'gatepost', 0.09); post(-9.1, 3.2, 1.35, 'gatepost', 0.08);
// outbuilding, seen from the hall and the dining room
{ const E = 22, eave = [8.2, 2.85], ridge = [12.6, 6.6];
  for (let k = 3; k >= 0; k--) for (let m = 1; m >= 0; m--) { const a = (t) => [eave[0] + (ridge[0] - eave[0]) * t, eave[1] + (ridge[1] - eave[1]) * t], [p, q] = [a(m / 2), a((m + 1) / 2)], x0 = 11.5 + k * 2.6, x1 = x0 + 2.6; quad('tiles', [[x0, ...q], [x1, ...q], [x1, ...p], [x0, ...p]]); }
  quad('white', [[GX, 9.1, 2.95], [E, 9.1, 2.95], [E, 9.1, G], [GX, 9.1, G]], 0.98); quad('gutter', [[11.5, 8.15, 2.92], [E, 8.15, 2.92], [E, 8.15, 2.78], [11.5, 8.15, 2.78]]); quad('sheet', [[GX, 9.1, 2.6], [14.2, 9.1, 2.6], [14.2, 6.72, 0.55], [GX, 6.72, 0.55]], 1.05); quad('boards', [[GX, 6.72, 0.6], [14.2, 6.72, 0.6], [14.2, 6.72, G], [GX, 6.72, G]], 0.95, [0.1, 0.3, 1, 0.9]);
  quad('plaster', [[GX, 16.5, 3.3], [GX, 9.6, 3.3], [GX, 9.6, G], [GX, 16.5, G]], 1); quad('plaster', [[GX, 16.4, 3.3], [GX, 12.6, 6.5], [GX, 12.6, 6.5], [GX, 9.4, 3.3]], 1);
  quad('verge', [[GX - 0.3, 12.7, 6.75], [GX - 0.3, 8.1, 2.95], [GX - 0.3, 8.1, 2.65], [GX - 0.3, 12.7, 6.4]], 1); quad('verge', [[GX - 0.3, 12.6, 6.75], [GX - 0.3, 17.2, 2.95], [GX - 0.3, 17.2, 2.65], [GX - 0.3, 12.6, 6.4]], 1);
  quad('barn', [[GX - 0.02, 10.0, 3.55], [GX - 0.02, 6.55, 3.55], [GX - 0.02, 6.55, G], [GX - 0.02, 10.0, G]]); }
for (let k = 3; k >= -2; k--) quad('boards', [[12 + k * 2.2, -0.75, G + 2], [14.2 + k * 2.2, -0.75, G + 2], [14.2 + k * 2.2, -0.75, G], [12 + k * 2.2, -0.75, G]], 0.96);

// ---- one sheet with all pieces
const AW = 4096, pad = 6; let x = pad, y = pad, row = 0; const spot = {};
for (const [n, p] of Object.entries(cells).sort((a, b) => b[1].h - a[1].h)) { if (x + p.w + pad > AW) { x = pad; y += row + pad * 2; row = 0; } spot[n] = [x, y]; x += p.w + pad * 2; row = Math.max(row, p.h); }
const AH = Math.ceil((y + row + pad) / 4) * 4, sheet = Buffer.alloc(AW * AH * 4);
for (const [n, p] of Object.entries(cells)) { const [X, Y] = spot[n]; for (let j = -pad; j < p.h + pad; j++) for (let i = -pad; i < p.w + pad; i++) { const o = (clamp(j, 0, p.h - 1) * p.w + clamp(i, 0, p.w - 1)) * 4, t = ((Y + j) * AW + X + i) * 4; if (t < 0 || t + 3 >= sheet.length) continue; for (let c = 0; c < 4; c++) sheet[t + c] = clamp(Math.round(p.d[o + c]), 0, 255); } }
await sharp(sheet, { raw: { width: AW, height: AH, channels: 4 } }).webp({ quality: 80, alphaQuality: 85, exact: true, effort: 6 }).toFile('data/new/textures/outside.webp');
fs.writeFileSync('data/new/outside.json', JSON.stringify({ ground: G, lit, quads: order.map(({ name, at, tint, uv }) => { const [X, Y] = spot[name], { w, h } = cells[name], u = (k) => r4((X + 0.5 + k * (w - 1)) / AW), v = (k) => r4((Y + 0.5 + k * (h - 1)) / AH); return [at.flat().map((n) => Math.round(n * 1000) / 1000), [u(uv[0]), v(uv[1]), u(uv[2]), v(uv[3])], tint]; }) }));

// ---- sky: blue, a few fair-weather clouds, low hills in the haze. The picture goes half way round the house.
const rnd = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, noise = (x, y, px) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), a = ((i % px) + px) % px, b = (a + 1) % px; return (rnd(a, j) * (1 - u) + rnd(b, j) * u) * (1 - v) + (rnd(a, j + 1) * (1 - u) + rnd(b, j + 1) * u) * v; }, fbm = (x, y, px, n = 6) => { let s = 0, a = 0.5, f = 1; for (let k = 0; k < n; k++) { s += a * noise(x * f, y * f + k * 17, px * f); a /= 2; f *= 2; } return s; };
const SW = 2048, SH = 1024, hz = 0.714 * SH, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sky = draw(SW, SH, (i, j) => {
  const u = i / SW, t = clamp((hz - j) / hz), up = (hz - j) / hz; let c = mix([176, 212, 242], [64, 128, 206], Math.pow(t, 0.55));
  if (up > 0) { const s = 1 / (0.25 + up * 1.2), n = fbm(u * 9, (up + 0.15) * 7 * Math.sqrt(s), 9), m = fbm(u * 9 + 0.12, (up + 0.15) * 7 * Math.sqrt(s) + 0.1, 9), k = smooth(0.52, 0.7, n) * smooth(0.02, 0.12, up) * smooth(1, 0.8, up); c = mix(c, mix([255, 254, 250], [205, 214, 228], clamp((m - 0.5) * 3)), k * 0.92); }
  const h1 = hz - 34 - 60 * fbm(u * 5, 3.3, 5, 5), h2 = hz - 8 - 42 * fbm(u * 8, 9.1, 8, 5), h3 = hz - 2 - 16 * fbm(u * 60, 5.2, 60, 4);
  c = mix(c, [150, 178, 204], smooth(-1, 1, j - h1)); c = mix(c, [118, 146, 150], smooth(-1, 1, j - h2)); c = mix(c, mix([86, 104, 70], [98, 134, 58], clamp((j - hz) / 30)), smooth(-1, 1, j - h3)); return [...c, 255]; });
await sharp(Buffer.from(sky.d.map((v) => clamp(Math.round(v), 0, 255))), { raw: { width: SW, height: SH, channels: 4 } }).removeAlpha().webp({ quality: 82 }).toFile('data/new/textures/view.webp');
console.log(`outside.webp ${AW} x ${AH}, ${(fs.statSync('data/new/textures/outside.webp').size / 1e6).toFixed(2)} MB, ${order.length} quads; view.webp ${(fs.statSync('data/new/textures/view.webp').size / 1e3) | 0} kB`);
