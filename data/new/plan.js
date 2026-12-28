// The new layout, written as changes to the current house. Metres; x runs east, y north. Edit here to move walls and openings.
// After a change: npm run new (rebuilds furniture, light and the page).
export const plan = {
  // Walls marked dark red in the drawing, plus the small pieces that hang on them. Their doors go with them.
  removeWalls: ['P9-P7', 'P6-P7', 'P5-P7', 'P5-P6-vrata', 'P5-P8', 'P2-P3', 'P2-P4', 'P3-P4', 'N2-N3', 'N1-N3', 'N1-N2-vrata', 'N4-N5', 'N5-N3'],
  removeOpenings: ['V4', 'V10', 'O4a', 'O4b', 'O10a', 'O10b'],
  // Tall windows go down to the floor.
  changeOpenings: {
    O3: { z0: 0, sillPoly: undefined, floor: 'P7' }, V1: { floor: 'P1' }, V2: { floor: 'P1' }, V3: { floor: 'P3', kind: 'frame' }, V11: { floor: 'N4', leaf: undefined },
    O7: { kind: 'window', sill: 'brick' }, V15: {},
  },
  // Single wall corners: [floor, measured, new]. An empty new corner drops it.
  moveCorners: [
    // the stair walls were measured up to 18 mm apart between the floors, which left a ledge: flush now
    ['N', [7.4167, 5.4456], [7.4005, 5.4418]], ['N', [7.4165, 5.458], [7.4005, 5.458]], ['N', [4.9559, 5.417], [4.9559, 5.4186]], ['N', [7.4107, 5.879], [7.3941, 5.879]],
    ['N', [7.3973, 6.8495], [7.3795, 6.8495]], ['N', [7.3977, 6.8495], []], ['N', [7.3977, 6.849], [7.3795, 6.849]],
    ['N', [7.3899, 7.3891], [7.3716, 7.4022]], ['N', [7.3899, 7.389], [7.3716, 7.4022]], ['N', [4.7587, 7.3881], [4.7587, 7.3917]],
    ['P', [7.3715, 7.38], [7.3712, 7.4021]], ['P', [7.373, 7.38], [7.373, 7.4021]],
    // the wall end that stuck out into the piano is gone
    ['P', [4.955, 5.033], [4.952, 5.2229]], ['P', [5.1259, 5.033], []], ['P', [5.1246, 5.224], []],
  ],
  addOpenings: [
    { id: 'O4', level: 'P', wall: 'Z-vzhod', kind: 'glassdoor', z0: 0, z1: 2.2, floor: 'P7', poly: [[7.805, 0.883], [7.775, 2.863], [7.455, 2.863], [7.485, 0.883]] },
    { id: 'O10', level: 'N', wall: 'Z-vzhod-N', kind: 'glassdoor', z0: 2.645, z1: 4.768, floor: 'N3', poly: [[7.8003, 0.8729], [7.7724, 2.849], [7.4524, 2.849], [7.4803, 0.873]] },
    { id: 'KO', level: 'P', wall: 'Kuhinja', kind: 'rough', z0: 0, z1: 2.2, floor: 'P8', poly: [[3.6427, 5.13], [3.6787, 6.6], [3.4975, 6.6], [3.4669, 5.13]] },
    { id: 'KV', level: 'P', wall: 'Kopalnica', kind: 'rough', z0: 0, z1: 2.07, floor: 'P4', poly: [[6.18, 10.79], [6.18, 10.9363], [5.43, 10.9522], [5.43, 10.79]] },
    { id: 'D-klet', level: 'P', wall: 'Stopnice', kind: 'frame', z0: 0, z1: 2.04, floor: 'P5', poly: [[4.93, 5.49], [4.93, 6.31], [4.83, 6.31], [4.83, 5.49]] },
    { id: 'D-N3', level: 'N', wall: 'Spalnica', kind: 'frame', z0: 2.645, z1: 4.685, floor: 'N3', poly: [[4.25, 2.86], [5.05, 2.86], [5.05, 2.99], [4.25, 2.99]] },
    { id: 'D-N2', level: 'N', wall: 'Spalnica', kind: 'frame', z0: 2.645, z1: 4.685, floor: 'N2', poly: [[5.8, 2.86], [6.5, 2.86], [6.5, 2.99], [5.8, 2.99]] },
    { id: 'D-N5', level: 'N', wall: 'Soba-hodnik', kind: 'frame', z0: 2.645, z1: 4.685, floor: 'N5', poly: [[3.5472, 3.03], [3.5452, 3.75], [3.3548, 3.75], [3.3619, 3.03]] },
  ],
  addWalls: [
    { id: 'P8-P9 polnilo', level: 'P', polys: [[[0.067, 3.835], [0.851, 3.8455], [0.851, 4.0159], [0.067, 4.0018]]] },
    { id: 'TV-konec', level: 'P', polys: [[[3.46, 3.894], [3.78, 3.898], [3.78, 4.0924], [3.46, 4.095]]] },
    { id: 'Kuhinja', level: 'P', polys: [[[3.46, 4.095], [3.6173, 4.0915], [3.6427, 5.13], [3.4669, 5.13], [3.4512, 4.3711], [3.46, 4.38]], [[3.4975, 6.6], [3.6787, 6.6], [3.6981, 7.388], [3.5139, 7.388]]] },
    { id: 'Dimnik-peč', level: 'P', polys: [[[7.0804, 3.942], [7.356, 3.9455], [7.356, 4.15], [7.33, 4.15], [7.33, 4.4685], [7.0804, 4.4685]]] },
    { id: 'Kopalnica', level: 'P', polys: [[[4.7042, 10.79], [5.43, 10.79], [5.43, 10.9522], [4.7295, 10.9671]], [[6.18, 10.79], [6.884, 10.79], [6.884, 10.9215], [6.18, 10.9363]]] },
    // Closed only in front of the basement stairs; the stairs going up are open to the ceiling.
    { id: 'Stopnice', level: 'P', polys: [[[4.83, 5.2222], [4.952, 5.2229], [4.9497, 5.4186], [4.93, 5.4186], [4.93, 5.49], [4.83, 5.49]], [[4.83, 6.31], [4.93, 6.31], [4.93, 6.422], [4.83, 6.422]]] },
    { id: 'Spalnica', level: 'N', polys: [[[3.5493, 2.86], [4.25, 2.86], [4.25, 2.99], [3.549, 2.99]], [[5.05, 2.86], [5.8, 2.86], [5.8, 2.99], [5.05, 2.99]], [[6.5, 2.86], [7.4521, 2.86], [7.4505, 2.99], [6.5, 2.99]]] },
    { id: 'Kopalnica zgoraj', level: 'N', polys: [[[5.6, 2.99], [5.7, 2.99], [5.7, 5.294], [5.6, 5.293]]] },
    { id: 'Soba-hodnik', level: 'N', polys: [[[3.3915, -0.011], [3.5557, -0.0167], [3.5472, 3.03], [3.3619, 3.03]], [[3.3548, 3.75], [3.5452, 3.75], [3.545, 3.8183], [3.3541, 3.8183]]] },
    { id: 'Soba-soba', level: 'N', polys: [[[-0.0297, 4.031], [-0.0433, 3.7901], [1.8575, 3.8478], [1.8575, 4.0825]]] },
  ],
  rooms: [
    { id: 'P1', name: 'Hodnik', level: 'P', spot: [4.4, 8.4], poly: [[4.7198, 9.468], [4.7062, 9.4136], [1.8529, 9.4053], [1.8319, 7.7292], [3.922, 7.73], [3.922, 7.388], [4.839, 7.392], [4.839, 7.731], [6.3274, 7.7319], [6.3274, 7.9499], [6.991, 7.9536], [6.9869, 9.4729], [5.5448, 9.49]] },
    { id: 'P3', name: 'WC', level: 'P', spot: [5.4, 10.1], poly: [[4.7202, 9.67], [5.5448, 9.638], [6.1178, 9.6515], [6.8992, 9.6419], [6.884, 10.79], [4.7042, 10.79]] },
    { id: 'P4', name: 'Kopalnica', level: 'P', spot: [5.75, 11.25] },
    { id: 'P5', name: 'Hodnik s stopniščem', level: 'P', spot: [4.25, 6.2] },
    { id: 'P7', name: 'Dnevna soba in jedilnica', level: 'P', spot: [4.0, 3.1], poly: [[0.0283, -0.0134], [2.1765, -0.0054], [2.3596, -0.0019], [7.4984, 0.0023], [7.438, 3.9466], [7.0804, 3.942], [7.0804, 4.4685], [7.3561, 4.4685], [7.3436, 5.238], [4.952, 5.2229], [4.9677, 4.1178], [3.78, 4.0924], [3.78, 3.898], [3.46, 3.894], [2.2731, 3.8782], [1.786, 3.858], [0.067, 3.835], [-0.0072, 3.834]] },
    { id: 'P8', name: 'Kuhinja', level: 'P', spot: [2.6, 5.9] },
    { id: 'N1', name: 'Zgornji hodnik', level: 'N', spot: [4.3, 5.6] },
    { id: 'N1b', name: 'Hodnik z omarami', level: 'N', spot: [4.4, 3.7], poly: [[3.549, 2.99], [5.6, 2.99], [5.6, 5.293], [5.1053, 5.2877], [5.1036, 5.1272], [4.9527, 5.1272], [4.9418, 4.1284], [3.8225, 4.1436], [3.6425, 4.1433], [3.6425, 3.888], [3.5447, 3.888]] },
    { id: 'N2', name: 'Kopalnica zgoraj', level: 'N', spot: [6.15, 3.9], poly: [[5.7, 2.99], [7.4505, 2.99], [7.4375, 4.143], [7.1052, 4.143], [7.1052, 4.4356], [7.4378, 4.4356], [7.4202, 5.3113], [5.7, 5.294]] },
    { id: 'N3', name: 'Spalnica', level: 'N', spot: [4.75, 2.45], poly: [[3.5557, -0.0172], [7.4933, -0.0057], [7.4521, 2.86], [3.5493, 2.86]] },
    { id: 'N4', name: 'Otroška soba', level: 'N', spot: [2.6, 5.0] },
    { id: 'N5', name: 'Soba', level: 'N', spot: [1.6, 2.4], poly: [[-0.0433, 3.7901], [0.0135, -0.0312], [3.3915, -0.011], [3.3541, 3.8183], [3.3534, 3.8932]] },
    { id: 'K1', name: 'Klet s stopniščem', level: 'K', spot: [4.3, 6.4] }, { id: 'K2', name: 'Kurilnica', level: 'K', spot: [1.8, 6] },
  ],
  floors: { P: 0, N: 2.645 }, ceilings: { P: 2.445, N: 5.066 },
  // Single walls with their own finish (the rest follow `rooms` in materials.js).
  paint: [
    { level: 'P', on: ['P7', 'P5', 'reveal'], box: [7.05, 0.01, 8, 7.41], mat: 'brick' },
    { level: 'N', on: ['N1', 'reveal'], box: [7.35, 5.44, 8, 7.41], mat: 'brick' },
    { level: 'P', on: ['P3'], box: [4.6, 10.7, 7, 10.85], mat: 'greenpaint' },
    { level: 'P', on: ['reveal'], box: [6.8, 11.4, 7.4, 12.6], mat: 'green' },
    { level: 'N', on: ['reveal'], box: [7.3, 4.4, 7.9, 5.3], mat: 'burgundy' },
  ],
};

/** The current house with the plan applied. The original is not touched. */
export function applyPlan(current, p = plan) {
  const H = structuredClone(current), gone = new Set(p.removeWalls);
  H.walls = H.walls.filter((w) => !gone.has(w.id)).concat(p.addWalls);
  H.openings = H.openings.filter((o) => !gone.has(o.wall) && !p.removeOpenings.includes(o.id)).map((o) => ({ ...o, ...p.changeOpenings[o.id] })).concat(p.addOpenings);
  // Corners that the plan straightens out, on walls and openings of one floor.
  const moved = (level, P) => P.map((q) => p.moveCorners.find((m) => m[0] === level && m[1][0] === q[0] && m[1][1] === q[1])?.[2] ?? q);
  H.walls = H.walls.map((w) => ({ ...w, polys: w.polys.map((P) => moved(w.level, P).filter((q) => q.length)) }));
  H.openings = H.openings.map((o) => ({ ...o, poly: moved(o.level, o.poly) }));
  const old = new Map(H.rooms.map((r) => [r.id, r]));
  H.rooms = p.rooms.map((n) => {
    const o = old.get(n.id), r = { ...o, ...n }, own = n.poly && { floorPoly: n.poly, ceilPoly: n.poly };
    return { ...r, ...own, floor: p.floors[n.level] ?? o.floor, ceil: p.ceilings[n.level] ?? o.ceil };
  });
  H.paint = p.paint; H.fixtures = H.fixtures.filter((f) => f.room === 'K2');
  // Closed stairs: cherry treads, a riser in the wall colour under each, and a wall that carries the upper flight.
  const st = H.stairs.filter((s) => s.mat === 'wood').map((s) => ({ ...s, mat: 'cherry' })), extra = [];
  const x = (s) => s.poly.map((q) => q[0]), y = (s) => s.poly.map((q) => q[1]), riser = (id, x0, x1, y0, y1, z0, z1) => extra.push({ id, mat: 'paint', poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1 });
  st.forEach((s, i) => {
    const under = i ? st[i - 1].z1 : 0, up = i < 7, end = /^B[2-9]/.test(s.id) ? Math.min(...x(st[i - 1])) : Math.max(...x(s)) - 0.018, y0 = up ? 6.425 : 5.45, y1 = up ? 7.385 : 6.372;
    if (s.id === 'podest') riser('r-podest', 6.252, 6.28, 6.425, 7.385, under, s.z0);
    else up ? riser('r' + s.id, Math.min(Math.min(...x(s)) + 0.02, i ? Math.max(...x(st[i - 1])) - 0.004 : 9), Math.min(...x(s)) + 0.038, y0, y1, under, s.z0) : riser('r' + s.id, Math.max(...x(s)) - 0.038, Math.max(Math.max(...x(s)) - 0.02, /^B1$/.test(s.id) ? 0 : Math.min(...x(st[i - 1])) + 0.004), y0, y1, under, s.z0);
    // in layers, so the long face beside the lower flight is one piece
    if (!up) extra.push({ id: 'zid ' + s.id, mat: 'paint', poly: [[4.93, 6.372], [end, 6.372], [end, 6.422], [4.93, 6.422]], z0: s.id === 'B1' ? -0.13 : st[i - 1].z1 + 0.03, z1: s.z1 + 0.03 });
  });
  H.stairs = [...st, ...extra, ...H.stairs.filter((s) => s.mat !== 'wood')];
  const rail = (a, b, w = 0.03, h = 0.03) => ({ a, b, w, h, mat: 'black' }), m = 6.397;
  H.beams = [rail([4.96, m, 1.13], [6.46, m, 2.32], 0.03, 0.045), rail([6.46, m, 2.32], [4.9, m, 3.62], 0.03, 0.045), rail([6.46, m, 1.341], [6.46, m, 2.34], 0.04, 0.04), rail([4.9, m, 2.645], [4.9, m, 3.64], 0.04, 0.04), rail([4.9, m, 3.6], [4.9, 7.38, 3.6], 0.03, 0.045), rail([4.9, m, 2.74], [4.9, 7.38, 2.74], 0.03, 0.02)];
  for (let i = 1; i < 9; i++) H.beams.push(rail([4.9, m + i * 0.109, 2.74], [4.9, m + i * 0.109, 3.6], 0.012, 0.012));
  for (let i = 1; i < 14; i++) { const X = 6.46 - i * 0.111, s = st.find((q) => /^B/.test(q.id) && X > Math.min(...x(q)) - 0.001 && X < Math.max(...x(q))); if (s) H.beams.push(rail([X, m, s.z1 + 0.02], [X, m, 2.32 + (6.46 - X) * 0.8333], 0.012, 0.012)); }
  return H;
}
