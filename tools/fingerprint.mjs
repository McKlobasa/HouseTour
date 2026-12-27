import { createHash } from 'node:crypto'; import { buildSolids } from '../src/house.js';
/** One hash over everything that defines how a state looks. */
export const fingerprint = (s) => createHash('sha256').update(JSON.stringify([
  buildSolids(s.house, { removed: s.removed }).map((q) => [q.kind, q.id, q.poly, q.z0, q.z1, q.top, q.bottom, q.poly.map((_, i) => q.side(i))]),
  s.house.beams, s.house.barriers, s.finishes.rooms, s.finishes.materials])).digest('hex');
