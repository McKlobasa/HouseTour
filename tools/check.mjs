// Walks a person through every door and stair, using the same physics as the viewer.
import fs from 'node:fs'; import { buildSolids, roomAt, pointInPoly } from '../src/house.js'; import { ShapeUtils, Vector2 } from 'three'; import { makeNav } from '../src/nav.js';
import { states } from '../src/states.js'; import { fingerprint } from './fingerprint.mjs'; import { spawn } from 'node:child_process';
// The parts do not depend on each other, so each runs in a process of its own, all at the same time. One alone: node tools/check.mjs doors
const PARTS = ['rooms', 'walls', 'reach', 'doors'], part = process.argv[2];
if (part && !PARTS.includes(part)) { console.log('FAIL no such part, choose from', PARTS.join(', ')); process.exit(1); }
if (!part) {
  const codes = await Promise.all(PARTS.map((p) => new Promise((done) => { const c = spawn(process.execPath, ['--no-warnings', process.argv[1], p]); let t = ''; c.stdout.on('data', (d) => { t += d; }); c.stderr.on('data', (d) => { t += d; }); c.on('close', (code) => { process.stdout.write(t); if (code) console.log('FAIL', `part ${p} ended with ${code}`); done(code); }); })));
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
}
const H = states.current.house, solids = buildSolids(H), nav = makeNav(solids, H.barriers);
let bad = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) bad++; };
const walk = (st, pts) => { for (const [x, y] of pts) for (let i = 0; i < 600; i++) { const d = Math.hypot(x - st.x, y - st.y); if (d < 0.06) break; const k = Math.min(0.03, d) / d; st = nav.move(st, (x - st.x) * k, (y - st.y) * k); } return st; };
const floor = (id) => H.rooms.find((r) => r.id === id).floor;
const trip = (from, a, to, pts) => { const e = walk({ x: a[0], y: a[1], z: floor(from) }, pts), r = roomAt(H, e.x, e.y, e.z + 0.3); ok(r?.id === to && Math.abs(e.z - floor(to)) < 0.03, `${from} -> ${to}  (ended ${r?.id} ${e.x.toFixed(2)}, ${e.y.toFixed(2)}, ${e.z.toFixed(2)})`); };
if (part === 'rooms') {
trip('P1', [2.6, 8.4], 'P5', [[4.38, 8.2], [4.35, 6.6], [4.3, 5.4]]);
trip('P1', [2.6, 8.4], 'P2', [[5.13, 9], [5.4, 10.1]]); trip('P2', [5.4, 10.1], 'P3', [[6.5, 10.1]]); trip('P2', [5.4, 10.2], 'P4', [[5.45, 11.3]]);
trip('P5', [4.3, 5.5], 'P8', [[3, 5.5]]); trip('P5', [4.3, 4.65], 'P6', [[5.9, 4.63]]); trip('P5', [4.35, 5], 'P7', [[4.35, 3]]); trip('P8', [0.5, 4.8], 'P9', [[0.45, 3]]);
const up = [[4.6, 6.9], [6.9, 6.9], [6.9, 5.9], [4.4, 5.9]];
trip('P5', [4.3, 6.3], 'N1', up); trip('N1', [4.4, 5.9], 'P5', [...up].reverse().concat([[4.3, 6.3]]));
const dn = [[4.4, 5.9], [6.8, 5.9], [6.8, 6.95], [4.3, 6.95]];
trip('P5', [4.3, 6.3], 'K1', dn); trip('K1', [4.3, 6.9], 'P5', [...dn].reverse()); trip('K1', [4.3, 6.35], 'K2', [[3, 6.35]]);
trip('N1', [4.3, 5.08], 'N4', [[2.6, 5.08]]); trip('N1', [4.35, 4.7], 'N2', [[5.9, 4.7]]); trip('N1', [4.38, 4.6], 'N3', [[4.4, 3.2], [5.5, 2]]); trip('N4', [1.25, 4.9], 'N5', [[1.25, 3]]);
}
if (part === 'walls') {
const s0 = { x: 4.4, y: 1.5, z: floor('P7') }; let leak = 0;
for (let r = 0; r < 72; r++) { let s = { ...s0 }; const a = (r / 72) * 6.283; for (let i = 0; i < 700; i++) s = nav.move(s, Math.cos(a) * 0.03, Math.sin(a) * 0.03); if (!H.rooms.some((q) => pointInPoly(q.poly, s.x, s.y)) && !H.openings.some((q) => pointInPoly(q.poly, s.x, s.y))) leak++; }
ok(leak === 0, 'cannot walk out through walls');
for (const w of H.walls.filter((q) => !q.exterior)) { const n = buildSolids(H, { removed: [w.id] }); if (n.some((s) => s.id === w.id && s.kind === 'wall') || n.length >= solids.length) ok(false, `remove ${w.id}`); }
ok(true, `each of ${H.walls.filter((q) => !q.exterior).length} inner walls can be removed on its own`);
// What gets drawn must equal the outline: a sliver in an outline can make triangulation cover a hole.
const area = (p) => Math.abs(p.reduce((a, q, i) => { const n = p[(i + 1) % p.length]; return a + q[0] * n[1] - n[0] * q[1]; }, 0)) / 2;
const off = solids.filter((s) => {
  const t = ShapeUtils.triangulateShape(s.poly.map((q) => new Vector2(...q)), []).map((f) => f.map((i) => s.poly[i]));
  return Math.abs(t.reduce((a, f) => a + area(f), 0) - area(s.poly)) > 0.002 || t.some((f) => area(f) > 0.002 && !pointInPoly(s.poly, (f[0][0] + f[1][0] + f[2][0]) / 3, (f[0][1] + f[1][1] + f[2][1]) / 3));
});
ok(!off.length, `every surface is drawn exactly as outlined ${off.map((s) => s.kind + ' ' + s.id)}`);
ok(fingerprint(states.current) === fs.readFileSync('data/current/LOCK', 'utf8').trim(), 'current state is unchanged');
}
// ---- new state: spread out from the front hall and see which rooms a person can reach between the furniture
if (part === 'reach' || part === 'doors') {
  const { buildGeometry } = await import('./new/geometry.mjs'), { furnished } = await import('../src/nav.js');
  const N = states.next.house, G = buildGeometry(), n = makeNav(furnished(buildSolids(N), G.solidItems), N.barriers), key = (s) => [s.x, s.y].map((v) => Math.round(v / 0.12)).join() + ',' + Math.round(s.z / 0.4);
  if (part === 'reach') {
  const P1 = N.rooms.find((r) => r.id === 'P1'), q = [{ x: P1.spot?.[0] ?? 2.6, y: P1.spot?.[1] ?? 8.4, z: P1.floor }], seen = new Map([[key(q[0]), q[0]]]), got = new Map(); let out = 0;
  for (let i = 0; i < q.length && i < 60000; i++) { const s = q[i], r = roomAt(N, s.x, s.y, s.z + 0.3); if (r) got.set(r.id, (got.get(r.id) ?? 0) + 1); else if (!N.openings.some((o) => pointInPoly(o.poly, s.x, s.y))) out++;
    for (let a = 0; a < 8; a++) { let e = s; for (let k = 0; k < 5; k++) e = n.move(e, Math.cos(a * 0.7854) * 0.03, Math.sin(a * 0.7854) * 0.03); const k = key(e); if (!seen.has(k)) { seen.set(k, e); q.push(e); } } }
  for (const r of N.rooms) ok(got.has(r.id), `new state: ${r.id} ${r.name} can be reached (${got.get(r.id) ?? 0} spots)`);
  for (const [what, x, y] of [['living room, by the window', 0.6, 2.7], ['kitchen, by the sink', 1.0, 5.8], ['kitchen, by the cooker', 1.6, 6.4]]) ok([...seen.values()].some((s) => Math.abs(s.z) < 0.1 && Math.hypot(s.x - x, s.y - y) < 0.15), `new state: you can walk to the ${what}`);
  ok(out < 40, `new state: cannot walk out through walls (${out} spots on thresholds)`);
  for (const r of N.rooms) if (r.spot) { const [x, y] = n.push(r.spot[0], r.spot[1], r.floor); ok(Math.hypot(x - r.spot[0], y - r.spot[1]) < 0.25 && Math.abs(n.ground(x, y, r.floor + 0.1).z - r.floor) < 0.05, `new state: the jump to ${r.id} lands on free floor`); }
  }
  if (part === 'doors') {
  // doors stay shut until tapped, let you through once open, always open the planned way, and never hit you
  const D = await import('../src/doors.js'), all = D.makeDoors(G.doors), dn = makeNav(furnished(buildSolids(N), G.solidItems), N.barriers, (me) => D.closed(all, me));
  for (const d of all) for (const side of d.outside ? [Math.sign(d.swing)] : [1, -1]) {
    const dir = [Math.cos(d.angle), Math.sin(d.angle)], nrm = [-dir[1] * side, dir[0] * side], mid = [d.hinge[0] + dir[0] * d.L / 2, d.hinge[1] + dir[1] * d.L / 2], start = { x: mid[0] + nrm[0] * 0.42, y: mid[1] + nrm[1] * 0.42 }, z = dn.ground(start.x, start.y, d.z).z;
    const cross = () => { let s = { ...start, z }; for (let i = 0; i < 30; i++) s = dn.move(s, -nrm[0] * 0.05, -nrm[1] * 0.05); return (s.x - mid[0]) * nrm[0] + (s.y - mid[1]) * nrm[1]; }, me = { ...start, z }, run = () => { let near = 9; for (let i = 0; i < 150; i++) { D.swing(d, 1 / 60, me); const b = D.makeRoom([d], me, 1 / 60, dn.move); if (b) Object.assign(me, b); const t = [d.hinge[0] + Math.cos(d.angle + d.turn) * d.L, d.hinge[1] + Math.sin(d.angle + d.turn) * d.L]; for (let k = 0; k <= 10; k++) near = Math.min(near, Math.hypot(d.hinge[0] + (t[0] - d.hinge[0]) * k / 10 - me.x, d.hinge[1] + (t[1] - d.hinge[1]) * k / 10 - me.y)); } return near; };
    run(); const shut = d.open === 0 && cross() > 0.15; D.toggle(d, me); const near = run(), opened = d.open === 1 && Math.sign(d.turn) === Math.sign(d.swing) && (d.outside || cross() < -0.15); D.toggle(d, me); run();
    ok(shut && opened && near > 0.3 && d.open === 0, `new state: ${d.id} from side ${side} is shut until tapped, opens its one way without hitting you and closes (${shut} ${opened} ${near.toFixed(2)} ${d.open})`);
  }
  const { materials } = await import('../data/new/materials.js'); ok(G.chunks.every((c) => materials[c.mat]), 'new state: every surface has a finish');
  G.options.forEach((o, i) => ok(G.chunks.some((c) => c.opt === i + 1), `new state: option "${o.name}" has something to switch on and off`));
  }
}
process.exit(bad ? 1 : 0);
