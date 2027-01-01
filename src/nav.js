// Walking physics on the same solids: a vertical cylinder that climbs steps and slides along walls.
import { pointInPoly } from './house.js';
export const BODY = { r: 0.2, step: 0.3, height: 1.5, eye: 1.62 };

/** `moving`: optional function giving obstacles that change, such as closed doors, for a person at a spot. */
export function makeNav(solids, barriers = [], moving) {
  const boxed = (list) => list.map((s) => {
    const xs = s.poly.map((p) => p[0]), ys = s.poly.map((p) => p[1]);
    return { ...s, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  let now = [];
  const S = boxed([...solids.filter((s) => s.kind !== 'joinery' || s.z1 - s.z0 > 0.4), ...barriers.map((b) => ({ ...b, kind: 'barrier' }))]);
  const at = (list, x, y, r) => list.filter((s) => x > s.x0 - r && x < s.x1 + r && y > s.y0 - r && y < s.y1 + r), cells = new Map(), CELL = 0.25;
  // only the solids around a spot are looked at: each 25 cm square keeps its own list, filled when somebody first gets there
  const near = (x, y, r) => {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = `${i},${j}`; let c = cells.get(k);
    if (!c) { const m = BODY.r + 0.001; cells.set(k, c = S.filter((s) => (i + 1) * CELL > s.x0 - m && i * CELL < s.x1 + m && (j + 1) * CELL > s.y0 - m && j * CELL < s.y1 + m)); }
    return at(c, x, y, r);
  };
  const ground = (x, y, feet) => {
    let g = -Infinity, id = null;
    for (const s of near(x, y, 0)) if (s.kind !== 'barrier' && s.z1 <= feet + BODY.step && s.z1 > g && pointInPoly(s.poly, x, y)) { g = s.z1; id = s; }
    return { z: g, solid: id };
  };
  const headroom = (x, y, feet) => {
    let c = Infinity;
    for (const s of near(x, y, 0)) if (s.kind !== 'barrier' && s.z0 > feet + 0.9 && s.z0 < c && pointInPoly(s.poly, x, y)) c = s.z0;
    return c - feet;
  };
  const push = (x, y, feet) => {
    for (let it = 0; it < 4; it++) {
      let moved = false;
      for (const s of [...near(x, y, BODY.r), ...at(now, x, y, BODY.r)]) {
        if (s.z1 <= feet + (s.kind === 'stair' ? 0.5 : BODY.step) || s.z0 >= feet + BODY.height) continue;
        let bd = Infinity, bx = 0, by = 0;
        const P = s.poly;
        for (let i = 0; i < P.length; i++) {
          const [ax, ay] = P[i], [cx, cy] = P[(i + 1) % P.length], dx = cx - ax, dy = cy - ay;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(x - px, y - py);
          if (d < bd) { bd = d; bx = px; by = py; }
        }
        const inn = pointInPoly(P, x, y);
        if (!inn && bd >= BODY.r) continue;
        const k = (inn ? -(bd + BODY.r) : BODY.r - bd + 1e-5) / (bd || 1e-6);
        x += (x - bx) * k; y += (y - by) * k; moved = true;
      }
      if (!moved) break;
    }
    return [x, y];
  };
  /** state {x,y,z}; returns the new state after trying to move by (dx,dy). */
  const move = (st, dx, dy) => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.05));
    let { x, y, z } = st; now = moving ? boxed(moving(st)) : [];
    for (let i = 0; i < n; i++) {
      const [nx, ny] = push(x + dx / n, y + dy / n, z), g = ground(nx, ny, z);
      if (g.z === -Infinity || g.z < z - 0.75 || Math.hypot(nx - x, ny - y) > 0.3) break; // never step into a void
      x = nx; y = ny; z = g.z;
    }
    return { x, y, z };
  };
  return { move, ground, headroom, push };
}

/** What you bump into in the new state: walls, stairs and furniture. Closed inner doors come in through `moving`. */
export const furnished = (solids, items) => [...solids.filter((s) => s.kind !== 'leaf' || s.id === 'V1'), ...items.map(({ id, box: b }) => ({ kind: 'fixture', id, poly: [[b[0], b[1]], [b[3], b[1]], [b[3], b[4]], [b[0], b[4]]], z0: b[2], z1: b[5] }))];
