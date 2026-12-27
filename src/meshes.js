import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
let FIN;

export const colorOf = (key) => {
  const [a, r] = key.split(':');
  return r ? FIN.rooms[r][a] : FIN.materials[a];
};
const cache = new Map();
/** Pick the colours for the next build. */
export function useFinishes(f) { if (f === FIN) return; FIN = f; cache.forEach((m) => m.dispose()); cache.clear(); }
export function material(key) {
  if (!cache.has(key)) {
    const glass = key === 'glass' || key === 'glassblock';
    const m = new THREE.MeshStandardMaterial({ color: colorOf(key), roughness: key === 'stove' || key === 'tub' ? 0.35 : 0.9, metalness: 0 });
    if (glass) Object.assign(m, { transparent: true, opacity: key === 'glass' ? 0.28 : 0.8, roughness: 0.1, depthWrite: false });
    m.name = key;
    cache.set(key, m);
  }
  return cache.get(key);
}

/** One mesh per solid group and material; plan (x, y, z-up) becomes three.js (x, z, -y). */
export function solidGeometry(s) {
  const by = new Map(), get = (k) => by.get(k) ?? by.set(k, { p: [], n: [] }).get(k);
  const tri = (k, n, ...v) => { const g = get(k); for (const [x, y, z] of v) { g.p.push(x, z, -y); g.n.push(n[0], n[2], -n[1]); } };
  s.poly.forEach((a, i) => {
    const b = s.poly[(i + 1) % s.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, (a[0] - b[0]) / L, 0], k = s.side(i);
    tri(k, n, [...a, s.z0], [...b, s.z0], [...b, s.z1]); tri(k, n, [...a, s.z0], [...b, s.z1], [...a, s.z1]);
  });
  const c = s.poly.map(([x, y]) => new THREE.Vector2(x, y));
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, [])) {
    const P = (q, z) => [...s.poly[q], z];
    tri(s.top, [0, 0, 1], P(i, s.z1), P(j, s.z1), P(k, s.z1)); tri(s.bottom, [0, 0, -1], P(i, s.z0), P(k, s.z0), P(j, s.z0));
  }
  return by;
}
const levelOf = (H, s) => (s.kind === 'stair' ? 'stairs' : H.walls.find((w) => w.id === s.id)?.level ?? H.openings.find((o) => o.id === s.id)?.level ?? H.rooms.find((r) => r.id === s.id)?.level ?? H.rooms.find((r) => r.id === H.fixtures.find((f) => f.id === s.id)?.room)?.level);

export function buildScene(H, solids) {
  const root = new THREE.Group(); root.name = 'house';
  const groups = new Map();
  for (const s of solids) {
    const key = `${levelOf(H, s)}|${s.kind}|${s.id}`;
    if (!groups.has(key)) groups.set(key, new Map());
    for (const [m, g] of solidGeometry(s)) {
      const t = groups.get(key), e = t.get(m) ?? t.set(m, { p: [], n: [] }).get(m);
      for (const v of g.p) e.p.push(v); for (const v of g.n) e.n.push(v);
    }
  }
  for (const [key, mats] of groups) {
    const [level, kind, id] = key.split('|'), G = new THREE.Group();
    G.name = `${kind} ${id}`; G.userData = { level, kind, id };
    for (const [m, g] of mats) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
      const mesh = new THREE.Mesh(geo, material(m)); mesh.name = `${G.name} ${m}`; mesh.castShadow = !m.startsWith('glass'); mesh.receiveShadow = true;
      G.add(mesh);
    }
    root.add(G);
  }
  const B = new THREE.Group(); B.name = 'railings and stringers'; B.userData = { level: 'stairs', kind: 'beam', id: 'rail' };
  for (const b of H.beams) {
    const a = new THREE.Vector3(b.a[0], b.a[2], -b.a[1]), c = new THREE.Vector3(b.b[0], b.b[2], -b.b[1]), d = c.clone().sub(a), vertical = Math.hypot(d.x, d.z) < 1e-6;
    const m = new THREE.Mesh(new THREE.BoxGeometry(d.length(), b.h, b.w), material(b.mat));
    const x = d.clone().normalize(), z = vertical ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3().crossVectors(x, new THREE.Vector3(0, 1, 0)).normalize();
    m.setRotationFromMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
    m.position.copy(a).add(c).multiplyScalar(0.5); m.castShadow = m.receiveShadow = true; B.add(m);
  }
  root.add(B);
  return root;
}

/** Same picture as buildScene in far fewer draw calls: one mesh per storey, layer and material. */
export function mergeForRender(house) {
  house.updateMatrixWorld(true);
  const by = new Map(), out = new THREE.Group();
  for (const g of house.children) {
    const { level, kind } = g.userData;
    g.traverse((m) => {
      if (!m.isMesh) return;
      const key = `${level}|${kind === 'ceiling' ? kind : ''}|${m.material.name}`, geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geo.deleteAttribute('uv'); geo.applyMatrix4(m.matrixWorld);
      (by.get(key) ?? by.set(key, []).get(key)).push(geo);
    });
  }
  for (const [key, list] of by) {
    const [level, kind, mat] = key.split('|'), m = new THREE.Mesh(mergeGeometries(list), material(mat));
    m.userData = { level, kind }; m.castShadow = !mat.startsWith('glass'); m.receiveShadow = true; out.add(m); list.forEach((g) => g.dispose());
  }
  return out;
}
