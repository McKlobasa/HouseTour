// The new layout, written as changes to the current house. Metres; x runs east, y north. Edit here to move walls and openings.
// After a change: npm run new (rebuilds furniture, light and the page).
const street = { ring: 0.048, bar: 0.064, low: 0.062 }; // frame and sash of the four windows to the street
export const plan = {
  // Walls marked dark red in the drawing, plus the small pieces that hang on them. Their doors go with them.
  removeWalls: ['P9-P7', 'P6-P7', 'P5-P7', 'P5-P6-vrata', 'P5-P8', 'P2-P3', 'P2-P4', 'P3-P4', 'N2-N3', 'N1-N2-vrata'],
  removeOpenings: ['V4', 'V10', 'O4a', 'O4b', 'O10a', 'O10b'],
  // Tall windows go down to the floor. Heights and sashes (win) of all windows were measured in the laser scan, good to about 3 mm; see joinery() in src/house.js for win.
  // Windows to the street (O5 kitchen, O6 living room, O8 and O9 upstairs, O12 basement) stay as built: a wide and a narrow sash, the handle on the narrow one.
  changeOpenings: {
    O5: { z0: 1.011, z1: 2.125, board: true, win: { d: 0.067, ...street, seam: [5.83], handle: [5.858, 1.505] } }, O6: { z0: 1.016, z1: 2.132, board: true, win: { d: 0.077, ...street, seam: [2.025], handle: [2.062, 1.515] } },
    O8: { z0: 3.65, z1: 4.773, board: true, win: { d: 0.078, ...street, seam: [5.82], handle: [5.857, 4.145] } }, O9: { z0: 3.657, z1: 4.782, board: true, win: { d: 0.079, ...street, seam: [2.009], handle: [2.046, 4.155] } }, O12: { win: { d: 0.085, ring: 0.012, bar: 0.03 } },
    O11: { z0: 3.605, z1: 4.781, win: { d: 0.1 } }, O7n: { z0: 1.849, z1: 3.768 },
    O3: { z0: 0, z1: 2.16, sillPoly: undefined, floor: 'P7', win: { d: 0.18, low: 0.03 } }, V1: { floor: 'P1' }, V2: { z1: 2.058, floor: 'P1', win: { d: 0.112, ring: 0.04, low: 0.03, bar: 0.065, seam: [8.545] } }, V3: { floor: 'P3', kind: 'frame' }, V11: { floor: 'N4', leaf: undefined }, V13: { floor: 'N3', leaf: undefined }, V14: { floor: 'N5', leaf: undefined },
    O1: { z0: 0.834, z1: 1.942, frosted: true, win: { d: 0.145, ring: 0.03, bar: 0.06 } }, O2: { z0: 0.841, z1: 1.947, frosted: true, win: { d: 0.146, ring: 0.03, bar: 0.06 } }, // privacy glass in the downstairs bathroom and the WC
    O7: { z0: 1.849, z1: 3.768, kind: 'window', sill: 'brick' }, V15: { floor: 'K1' },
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
    { id: 'O4', level: 'P', wall: 'Z-vzhod', kind: 'glassdoor', z0: 0, z1: 2.136, floor: 'P7', win: { d: 0.085, low: 0.03, bar: 0.08, seam: [2.06] }, poly: [[7.805, 0.883], [7.775, 2.863], [7.455, 2.863], [7.485, 0.883]] },
    { id: 'O10', level: 'N', wall: 'Z-vzhod-N', kind: 'glassdoor', z0: 2.645, z1: 4.789, floor: 'N3', win: { d: 0.1, low: 0.03, bar: 0.08, seam: [2.06] }, poly: [[7.8003, 0.8729], [7.7724, 2.849], [7.4524, 2.849], [7.4803, 0.873]] },
    { id: 'KO', level: 'P', wall: 'Kuhinja', kind: 'rough', z0: 0, z1: 2.2, floor: 'P8', poly: [[3.6427, 5.13], [3.6787, 6.6], [3.4975, 6.6], [3.4669, 5.13]] },
    { id: 'KV', level: 'P', wall: 'Kopalnica', kind: 'rough', z0: 0, z1: 2.07, floor: 'P4', poly: [[6.18, 10.79], [6.18, 10.9363], [5.43, 10.9522], [5.43, 10.79]] },
    { id: 'D-klet', level: 'P', wall: 'Stopnice', kind: 'frame', z0: 0, z1: 2.04, floor: 'P5', poly: [[4.93, 5.49], [4.93, 6.31], [4.83, 6.31], [4.83, 5.49]] },
    // the small bathroom upstairs is entered from the bedroom
    { id: 'D-N2', level: 'N', wall: 'Spalnica', kind: 'frame', z0: 2.645, z1: 4.685, floor: 'N2', poly: [[6.2, 3.876], [6.9, 3.8726], [6.9, 4.107], [6.2, 4.1206]] },
  ],
  addWalls: [
    { id: 'P8-P9 polnilo', level: 'P', polys: [[[0.067, 3.835], [0.851, 3.8455], [0.851, 4.0159], [0.067, 4.0018]]] },
    { id: 'TV-konec', level: 'P', polys: [[[3.46, 3.894], [3.78, 3.898], [3.78, 4.0924], [3.46, 4.095]]] },
    { id: 'Kuhinja', level: 'P', polys: [[[3.46, 4.095], [3.6173, 4.0915], [3.6427, 5.13], [3.4669, 5.13], [3.4512, 4.3711], [3.46, 4.38]], [[3.4975, 6.6], [3.6787, 6.6], [3.6981, 7.388], [3.5139, 7.388]]] },
    { id: 'Dimnik-peč', level: 'P', polys: [[[7.0804, 3.942], [7.356, 3.9455], [7.356, 4.15], [7.33, 4.15], [7.33, 4.4685], [7.0804, 4.4685]]] },
    { id: 'Kopalnica', level: 'P', polys: [[[4.7042, 10.79], [5.43, 10.79], [5.43, 10.9522], [4.7295, 10.9671]], [[6.18, 10.79], [6.884, 10.79], [6.884, 10.9215], [6.18, 10.9363]]] },
    // Closed only in front of the basement stairs; the stairs going up are open to the ceiling.
    { id: 'Stopnice', level: 'P', polys: [[[4.83, 5.2222], [4.952, 5.2229], [4.9497, 5.4186], [4.93, 5.4186], [4.93, 5.49], [4.83, 5.49]], [[4.83, 6.31], [4.93, 6.31], [4.93, 6.422], [4.83, 6.422]]] },
    // the measured wall between bedroom and small room, with the new door opening
    { id: 'Spalnica', level: 'N', polys: [[[4.941, 3.882], [6.2, 3.876], [6.2, 4.1206], [5.093, 4.142], [5.093, 4.143], [4.942, 4.143], [4.942, 4.128]], [[6.9, 3.8726], [7.438, 3.87], [7.438, 4.143], [7.105, 4.143], [7.105, 4.103], [6.9, 4.107]]] },
    // the old hallway door of the small room is closed up
    { id: 'Kopalnica zgoraj', level: 'N', polys: [[[4.942, 4.143], [5.093, 4.143], [5.1036, 5.1272], [4.9526, 5.1272]]] },
  ],
  rooms: [
    { id: 'P1', name: 'Hodnik', level: 'P', spot: [4.4, 8.4], poly: [[4.7198, 9.468], [4.7062, 9.4136], [1.8529, 9.4053], [1.8319, 7.7292], [3.922, 7.73], [3.922, 7.388], [4.839, 7.392], [4.839, 7.731], [6.3274, 7.7319], [6.3274, 7.9499], [6.991, 7.9536], [6.9869, 9.4729], [5.5448, 9.49]] },
    { id: 'P3', name: 'WC', level: 'P', spot: [5.4, 10.1], poly: [[4.7202, 9.67], [5.5448, 9.638], [6.1178, 9.6515], [6.8992, 9.6419], [6.884, 10.79], [4.7042, 10.79]] },
    { id: 'P4', name: 'Kopalnica', level: 'P', spot: [5.75, 11.25] },
    { id: 'P5', name: 'Hodnik s stopniščem', level: 'P', spot: [4.25, 6.2] },
    { id: 'P7', name: 'Dnevna soba in jedilnica', level: 'P', spot: [4.0, 3.1], poly: [[0.0283, -0.0134], [2.1765, -0.0054], [2.3596, -0.0019], [7.4984, 0.0023], [7.438, 3.9466], [7.0804, 3.942], [7.0804, 4.4685], [7.3561, 4.4685], [7.3436, 5.238], [4.952, 5.2229], [4.9677, 4.1178], [3.78, 4.0924], [3.78, 3.898], [3.46, 3.894], [2.2731, 3.8782], [1.786, 3.858], [0.067, 3.835], [-0.0072, 3.834]] },
    { id: 'P8', name: 'Kuhinja', level: 'P', spot: [2.6, 5.9] },
    { id: 'N1', name: 'Zgornji hodnik', level: 'N', spot: [4.3, 5.6] },
    { id: 'N2', name: 'Kopalnica zgoraj', level: 'N', spot: [6.4, 4.45] },
    { id: 'N3', name: 'Spalnica', level: 'N', spot: [4.8, 2.9] },
    { id: 'N4', name: 'Otroška soba', level: 'N', spot: [2.6, 5.0] },
    { id: 'N5', name: 'Soba', level: 'N', spot: [1.6, 2.4] },
    { id: 'K1', name: 'Klet s stopniščem', level: 'K', spot: [4.3, 6.4] }, { id: 'K2', name: 'Kurilnica', level: 'K', spot: [1.8, 6] },
  ],
  // Skirting boards in the rooms listed. Tiled bathroom, brick walls and basement have none. skip: [floor, x0, y0, x1, y1], places without one
  skirting: { rooms: ['P1', 'P3', 'P5', 'P7', 'P8', 'N1', 'N2', 'N3', 'N4', 'N5'], height: 0.06, depth: 0.012, mat: 'lacquer', skip: [['P', 4.94, 5.4, 7.5, 7.43], ['N', 4.77, 5.42, 7.5, 7.52], ['N', -0.12, 4.68, 0, 7.45], ['N', -0.12, 7.34, 3.6, 7.45]] },
  floors: { P: 0, N: 2.645 }, ceilings: { P: 2.445, N: 5.066 },
  // Single walls with their own finish (the rest follow `rooms` in materials.js). The inner edges around a window take the finish of the wall around it by themselves.
  paint: [
    { level: 'P', on: ['P7', 'P5'], box: [7.05, 0.01, 8, 7.41], mat: 'brick' },
    { level: 'N', on: ['N1'], box: [7.35, 5.44, 8, 7.41], mat: 'brick' },
    { level: 'P', on: ['P3'], box: [4.6, 10.7, 7, 10.85], mat: 'greenpaint' },
    // Living room: behind the sofa up to the slat divider, and the whole window wall. Pillar, beam and ceiling stay cream. cut: a longer wall is divided at the edge of the box
    { level: 'P', on: ['P7'], box: [0.02, -0.05, 3.26, 0.05], mat: 'olivepaint', cut: true },
    { level: 'P', on: ['P7'], box: [-0.35, 0, 0.03, 3.836], mat: 'olivepaint' },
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
  H.paint = p.paint; H.skirting = p.skirting; H.fixtures = []; // the old tank in the basement goes
  // ledge and the smooth slope above it, as measured in the laser scan
  const cellar = { polica: { z0: -1.30, z1: -1.155 }, C1: { z0: -0.35 }, C2: { z0: -0.53 }, C3: { z0: -0.71 } }; H.stairs = H.stairs.map((s) => ({ ...s, ...cellar[s.id] }));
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
