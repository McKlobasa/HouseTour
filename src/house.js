// Turns data/house.json into plain solids: { poly, z0, z1, side(i)->material, top, bottom, id, kind }.
// No three.js here, so the viewer, the GLB export and the checks all share the same geometry.
const inside = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const pointInPoly = inside;

export const roomAt = (H, x, y, z) =>
  H.rooms.find((r) => z >= r.floor - 0.4 && z < r.ceil && inside(r.poly, x, y));

const box = (cx, cy, ux, uy, l, w) => {
  const nx = -uy, ny = ux, a = l / 2, b = w / 2;
  return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [cx + ux * s + nx * t, cy + uy * s + ny * t]);
};

/** options.removed: ids of walls to leave out. Their floor and ceiling strips stay, so nothing gapes. */
export function buildSolids(H, { removed = [], fixtures = true } = {}) {
  const out = [], gone = new Set(removed);
  const add = (s) => { if (s.z1 - s.z0 > 1e-4) out.push(s); };
  const roomsOf = (l) => H.rooms.filter((r) => r.level === l);
  // Split wall faces wherever the room behind them changes, and tag each face with that room.
  const faces = (poly, level) => {
    const R = roomsOf(level), P = [], tag = [];
    const at = (x, y) => R.find((r) => inside(r.poly, x, y))?.id;
    const ops = H.openings.filter((o) => o.level === level);
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-5) return;
      const nx = (b[1] - a[1]) / L, ny = (a[0] - b[0]) / L, n = Math.max(1, Math.round(L / 0.05));
      let prev = null, was = -1;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * t + nx * 0.02, y = a[1] + (b[1] - a[1]) * t + ny * 0.02;
        const id = at(x, y) ?? (ops.some((o) => inside(o.poly, x, y)) ? 'reveal' : 'exterior');
        const cut = H.paint?.findIndex((p) => p.cut && p.level === level && p.on.includes(id) && x > p.box[0] && y > p.box[1] && x < p.box[2] && y < p.box[3]) ?? -1;
        if (id !== prev || (cut !== was && k)) { P.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); tag.push(id); prev = id; } was = cut;
      }
    });
    return { poly: P, tag };
  };
  const wallMat = (t) => (t === 'reveal' || t === 'exterior' ? t : `wall:${t}`);
  // `paint` in a plan gives single faces their own finish: every face of that room whose middle lies in the box.
  const sided = (f, level) => {
    const m = f.poly.map((a, i) => {
      const b = f.poly[(i + 1) % f.poly.length], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      return H.paint?.find((p) => p.level === level && p.on.includes(f.tag[i]) && x > p.box[0] && y > p.box[1] && x < p.box[2] && y < p.box[3])?.mat ?? wallMat(f.tag[i]);
    });
    return (i) => m[i];
  };
  const mid = 2.55; // split between ground-floor ceiling build-up and first-floor floor build-up
  const zone = { P: [-0.12, mid], N: [mid, H.levels.N.top], K: [H.levels.K.base, -0.12] };

  for (const r of H.rooms) {
    const [b, t] = zone[r.level];
    add({ kind: 'floor', id: r.id, poly: r.floorPoly, z0: b, z1: r.floor, side: () => 'slab', top: `floor:${r.id}`, bottom: 'slab' });
    add({ kind: 'ceiling', id: r.id, poly: r.ceilPoly, z0: r.ceil, z1: Math.max(t, r.ceil + 0.002), side: () => 'slab', top: 'slab', bottom: 'ceiling' });
  }
  const strip = (poly, l, id, lo = true, hi = true) => {
    const [b, t] = zone[l], L = H.levels[l], f = faces(poly, l), side = sided(f, l);
    if (lo) add({ kind: 'strip', id, poly: f.poly, z0: b, z1: L.z0, side, top: 'slab', bottom: 'slab' });
    if (hi) add({ kind: 'ceiling', id, poly: f.poly, z0: L.z1, z1: t, side, top: 'slab', bottom: 'ceiling' });
  };
  for (const w of H.walls) {
    const L = H.levels[w.level];
    for (const p of w.polys) {
      strip(p, w.level, w.id);
      if (gone.has(w.id)) continue;
      const f = faces(p, w.level);
      add({ kind: 'wall', id: w.id, poly: f.poly, z0: L.z0, z1: L.z1, side: sided(f, w.level), top: 'slab', bottom: 'slab' });
    }
  }
  for (const o of H.openings) {
    const L = H.levels[o.level], through = o.z1 > L.z1, below = o.z0 < L.z0 - 0.1;
    strip(o.poly, o.level, o.wall, !below, !through);
    if (gone.has(o.wall)) continue;
    const f = faces(o.poly, o.level), side = sided(f, o.level);
    if (o.floor) add({ kind: 'floor', id: o.floor, poly: o.poly, z0: H.levels[o.level].base, z1: H.rooms.find((r) => r.id === o.floor).floor, side: () => 'slab', top: `floor:${o.floor}`, bottom: 'slab' });
    if (!through) add({ kind: 'wall', id: o.wall, opening: o.id, poly: f.poly, z0: o.z1, z1: L.z1, side, top: 'slab', bottom: 'reveal' });
    if (o.z0 > L.z0 + 0.1) {
      const s = o.sillPoly ? faces(o.sillPoly, o.level) : f;
      // a recessed parapet faces the niche, not the room polygon, so give those faces the room colour
      const room = o.sillPoly && f.tag.find((t) => t !== 'reveal' && t !== 'exterior');
      add({ kind: 'wall', id: o.wall, opening: o.id, poly: s.poly, z0: L.z0, z1: Math.min(o.z0, L.z1), top: o.sill ?? 'reveal', bottom: 'slab',
        side: (i) => (room && s.tag[i] === 'reveal' ? `wall:${room}` : sided(s, o.level)(i)) });
    }
    if (o.id !== 'O7n') joinery(o);
  }

  function joinery(o) {
    // u runs along the wall, n points out of the room (or along the wall's thickness for inner doors)
    const p = o.poly, R = roomsOf(o.level), k = o.kind;
    let best = null;
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L];
      if (R.some((r) => inside(r.poly, m[0] + n[0] * 0.05, m[1] + n[1] * 0.05)) && (!best || L > best.L + 0.3)) best = { L, m, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n: [-n[0], -n[1]] };
    });
    const { L, m, u, n } = best, z0 = o.z0, h = o.z1 - o.z0;
    const put = (s, d, l, w, a, b, mat, kind = 'joinery') => {
      const side = () => mat;
      add({ kind, id: o.id, opening: o.id, poly: box(m[0] + u[0] * s + n[0] * d, m[1] + u[1] * s + n[1] * d, u[0], u[1], l, w), z0: a, z1: b, side, top: mat, bottom: mat });
    };
    const sash = (s, w, d, mat, border, solidLow = 0) => {
      put(s - w / 2 + border / 2, d, border, 0.07, z0, z0 + h, mat); put(s + w / 2 - border / 2, d, border, 0.07, z0, z0 + h, mat);
      put(s, d, w - 2 * border, 0.07, z0, z0 + border + solidLow, mat); put(s, d, w - 2 * border, 0.07, z0 + h - border, z0 + h, mat);
      put(s, d, w - 2 * border, 0.02, z0 + border + solidLow, z0 + h - border, 'glass', 'glass');
    };
    const W = L - 0.004, dark = ['O1', 'O2', 'O12'].includes(o.id) ? 'darkframe' : 'frame';
    if (o.win) { // drawn after the scan. d: wall to sash, ring: fixed frame, sash: width of its bars, seam: where two sashes meet (north coordinate), handle: [north, height of its turning point]
      const { d, ring = 0.05, bar = 0.07, low = ring, seam = [], handle } = o.win, zt = z0 + h, along = (y) => (y - m[1]) / u[1], rc = d + 0.019 + 0.035, sc = d + 0.035;
      put(-W / 2 + ring / 2, rc, ring, 0.07, z0, zt, 'frame'); put(W / 2 - ring / 2, rc, ring, 0.07, z0, zt, 'frame'); put(0, rc, W - 2 * ring, 0.07, z0, z0 + low, 'frame'); put(0, rc, W - 2 * ring, 0.07, zt - ring, zt, 'frame');
      const at = [-W / 2 + ring, ...seam.map(along).sort((a, b) => a - b), W / 2 - ring];
      for (let i = 1; i < at.length; i++) { const a = at[i - 1] + 0.0015, b = at[i] - 0.0015, c = (a + b) / 2, l = b - a - 2 * bar, lo = z0 + low + 0.002, hi = zt - ring - 0.002;
        put(a + bar / 2, sc, bar, 0.07, lo, hi, 'frame'); put(b - bar / 2, sc, bar, 0.07, lo, hi, 'frame'); put(c, sc, l, 0.07, lo, lo + bar, 'frame'); put(c, sc, l, 0.07, hi - bar, hi, 'frame'); put(c, sc, l, 0.02, lo + bar, hi - bar, 'glass', 'glass'); }
      for (const y of seam) put(along(y), d + 0.05, 0.004, 0.02, z0 + low, zt - ring, 'frame');
      if (handle) { const s = along(handle[0]), t = handle[1]; put(s, d - 0.005, 0.028, 0.01, t - 0.035, t + 0.035, 'frame'); put(s, d - 0.025, 0.018, 0.03, t - 0.009, t + 0.009, 'frame'); put(s, d - 0.045, 0.02, 0.012, t - 0.12, t + 0.01, 'frame'); }
    } else if (k === 'window') sash(0, W, 0.12, dark, 0.075);
    else if (k === 'balcony') sash(0, W, 0.12, 'frame', 0.1, 0.12);
    else if (k === 'window2' || k === 'glassdoor') { const b = k === 'glassdoor' ? 0.1 : 0.075; sash(-W / 4, W / 2, 0.12, 'frame', b); sash(W / 4, W / 2, 0.12, 'frame', b); }
    else if (k === 'glassblock') {
      put(0, 0.17, W, 0.08, z0, z0 + h, 'glassblock', 'glass');
      for (let i = 1; i < 6; i++) put(-W / 2 + (W * i) / 6, 0.17, 0.012, 0.086, z0, z0 + h, 'frame');
      for (let i = 1; i < 12; i++) put(0, 0.17, W, 0.086, z0 + (h * i) / 12 - 0.006, z0 + (h * i) / 12 + 0.006, 'frame');
    } else if (k === 'entrance') {
      put(0, 0.12, W, 0.06, z0, z0 + h, 'door', 'leaf');
    } else if (k !== 'rough') {
      const th = Math.abs((p.reduce((a, q) => Math.max(a, (q[0] - m[0]) * n[0] + (q[1] - m[1]) * n[1]), 0)));
      for (const d of [-0.008, th + 0.008]) { // casing on both faces of the wall
        put(-L / 2 - 0.035, d, 0.07, 0.016, H.levels[o.level].z0 + 0.03, z0 + h + 0.07, 'casing'); put(L / 2 + 0.035, d, 0.07, 0.016, H.levels[o.level].z0 + 0.03, z0 + h + 0.07, 'casing');
        put(0, d, L, 0.016, z0 + h, z0 + h + 0.07, 'casing');
      }
    }
    if (o.leaf) {
      const [a, b] = o.leaf, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const poly = box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, l, 0.04);
      add({ kind: 'leaf', id: o.id, opening: o.id, poly, z0: z0 + 0.012, z1: z0 + h - 0.01, side: () => 'door', top: 'door', bottom: 'door' });
    }
  }

  for (const s of H.stairs) add({ kind: 'stair', id: s.id, poly: s.poly, z0: s.z0, z1: s.z1, side: () => s.mat, top: s.mat, bottom: s.mat });
  if (fixtures) for (const s of H.fixtures) add({ kind: 'fixture', id: s.id, poly: s.poly, z0: s.z0, z1: s.z1, side: () => s.mat, top: s.mat, bottom: s.mat });
  return out;
}
