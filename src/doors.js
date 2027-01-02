// Doors move only when someone taps them. Each one opens one way only, waits for a person in its way (who then steps back, see `makeRoom`), and blocks the way while closed.
const REACH = 3.5, KEEP = 0.32;
const tip = (d, turn) => [d.hinge[0] + Math.cos(d.angle + turn) * d.L, d.hinge[1] + Math.sin(d.angle + turn) * d.L];
const gap = (d, turn, me) => { const [hx, hy] = d.hinge, [tx, ty] = tip(d, turn), dx = tx - hx, dy = ty - hy, t = Math.max(0, Math.min(1, ((me.x - hx) * dx + (me.y - hy) * dy) / (dx * dx + dy * dy))); return Math.hypot(me.x - hx - dx * t, me.y - hy - dy * t); };
const level = (d, me) => me.z < d.z + 1.9 && me.z + 1.7 > d.z;
const ease = (k) => k * k * (3 - 2 * k);

export const makeDoors = (list) => list.map((d) => ({ ...d, open: 0, want: 0, turn: 0, way: (d.swing * Math.PI) / 180 }));

/** opens or closes; false when it is out of reach */
export function toggle(d, me) {
  if (!level(d, me) || gap(d, d.turn, me) > REACH) return false;
  d.want = d.want ? 0 : 1; d.blocked = false;
  return true;
}
/** turns the leaf a little further; true while it moved */
export function swing(d, dt, me) {
  if (d.open === d.want) return false;
  const next = d.open + Math.sign(d.want - d.open) * Math.min(Math.abs(d.want - d.open), dt * 1.7), turn = ease(next) * d.way;
  if (me && level(d, me)) { const g = gap(d, turn, me); if (g < KEEP && g < gap(d, d.turn, me)) { d.blocked = true; return false; } }
  d.blocked = false; d.open = next; d.turn = turn; return true;
}
/** the small step back that a person takes from a door opening towards them: where they stand next, or null. move: walks them, stopping at walls and furniture */
export function makeRoom(doors, me, dt, move) {
  const d = doors.find((q) => q.blocked && q.want > q.open && level(q, me)); if (!d) return null;
  const a = d.angle + d.turn, s = Math.sign(d.way), out = [-Math.sin(a) * s, Math.cos(a) * s], x = me.x - d.hinge[0], y = me.y - d.hinge[1], r = Math.hypot(x, y) || 1, far = [x / r, y / r], k = 1.3 * dt;
  // out of the swing first, otherwise ahead of the leaf; whichever is not blocked by furniture
  for (const v of [[far[0] + out[0] * 0.5, far[1] + out[1] * 0.5], far, out]) { const l = Math.hypot(...v) || 1, e = move(me, (v[0] / l) * k, (v[1] / l) * k); if (Math.hypot(e.x - me.x, e.y - me.y) > k * 0.6) return e; }
  return null;
}
/** closed leaves as obstacles; one that somebody already stands in lets them out */
export const closed = (doors, me) => doors.filter((d) => d.open < 0.4 && level(d, me) && gap(d, 0, me) > 0.12).map((d) => { const [hx, hy] = d.hinge, [tx, ty] = tip(d, 0), nx = -Math.sin(d.angle) * 0.02, ny = Math.cos(d.angle) * 0.02; return { kind: 'fixture', id: d.id, poly: [[hx - nx, hy - ny], [tx - nx, ty - ny], [tx + nx, ty + ny], [hx + nx, hy + ny]], z0: d.z, z1: d.z + d.h }; });
