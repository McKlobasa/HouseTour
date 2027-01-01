// What shiny things mirror, and which rooms you are in or near. Both change gradually with every step, so nothing jumps in a doorway.
import * as THREE from 'three';
import { pointInPoly, roomAt } from './house.js';

const REACH = 1.5, RAYS = 20, STEP = 0.15;

export function makeSurroundings({ renderer, scene, world, H, U, blocks, mirrors, doorsShut }) {
  const share = new Map(); let goal = new Map(), probes = new Map(), turn = 0, drawn = '';
  const inside = (q, x, y) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && pointInPoly(q.poly, x, y);
  /** how much each room counts at a spot: what you can reach within a few steps, near counts more */
  const look = (me) => {
    const z = me.z + 1.2, W = blocks.filter((q) => q.z0 < z && q.z1 > z && q.x1 > me.x - REACH && q.x0 < me.x + REACH && q.y1 > me.y - REACH && q.y0 < me.y + REACH), D = doorsShut(me).filter((d) => d.z0 < z && d.z1 > z), sum = new Map(), at = (x, y) => roomAt(H, x, y, me.z + 0.3)?.id;
    const here = at(me.x, me.y); let all = 0; if (here) { sum.set(here, 1); all = 1; }
    for (let a = 0; a < RAYS; a++) { const c = Math.cos((a * 2 * Math.PI) / RAYS), s = Math.sin((a * 2 * Math.PI) / RAYS); for (let r = STEP; r < REACH; r += STEP) { const x = me.x + c * r, y = me.y + s * r; if (W.some((q) => inside(q, x, y)) || D.some((q) => pointInPoly(q.poly, x, y))) break; const id = at(x, y); if (!id) continue; const w = (1 - (r / REACH) ** 2) ** 2 * r; sum.set(id, (sum.get(id) ?? 0) + w); all += w; } }
    if (!all) return goal; for (const [k, v] of sum) sum.set(k, v / all); return sum;
  };

  // ---- the view around the middle of each room, taken once with plain surfaces
  const SIZE = 128, rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: false }), eye = new THREE.CubeCamera(0.05, 200, rt), pmrem = new THREE.PMREMGenerator(renderer), plain = new Map();
  const simple = (m) => { // the same colours, stored light and sun, without gloss and relief
    if (!m.isMeshStandardMaterial || m.transparent) return m; if (plain.has(m)) return plain.get(m);
    const p = new THREE.MeshLambertMaterial({ color: m.color.clone().multiplyScalar(1 - m.metalness), map: m.map, side: m.side, emissive: m.emissive }), mode = m.customProgramCacheKey().split('|'); p.userData.of = m;
    p.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); const map = mode[0] === 'map', corner = mode[0] === 'corner';
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${map ? 'attribute vec2 lm; varying vec2 vLm;' : corner ? 'attribute vec3 day; attribute vec3 eve; varying vec3 vDay; varying vec3 vEve;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\n${map ? 'vLm = vec2(lm.x, 1. - lm.y);' : corner ? 'vDay = day * day; vEve = eve * eve;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uEve, uOut; uniform vec2 uRange;\n${map ? 'uniform sampler2D uDayMap, uEveMap; varying vec2 vLm;' : corner ? 'varying vec3 vDay; varying vec3 vEve;' : ''}
        vec3 storedLight() { ${map ? 'vec3 a = texture2D(uDayMap, vLm).rgb, b = texture2D(uEveMap, vLm).rgb; a *= a; b *= b; return mix(a * a * uRange.x, b * b * uRange.y, uEve);' : corner ? 'return mix(vDay * uRange.x, vEve * uRange.y, uEve);' : 'return mix(vec3(5.4), vec3(.12), uEve);'} }`)
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += storedLight();').replace('#include <opaque_fragment>', `${mode[1] === 'true' ? 'outgoingLight *= uOut;' : ''}\n#include <opaque_fragment>`);
    };
    p.customProgramCacheKey = () => `plain|${mode[0]}|${mode[1]}`; plain.set(m, p); return p;
  };
  /** the house in plain surfaces and without mirrors, for as long as `f` runs */
  const plainly = (f) => {
    const swapped = [], hidden = []; for (const o of [...mirrors(), ...world.children.filter((c) => c.userData.kind === 'halo')]) { hidden.push([o, o.visible]); o.visible = false; }
    world.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { const p = simple(o.material); if (p !== o.material) { p.emissiveIntensity = o.material.emissiveIntensity; swapped.push([o, o.material]); o.material = p; } } });
    const env = scene.environment, tone = renderer.toneMapping, was = renderer.getRenderTarget(); scene.environment = null; renderer.toneMapping = THREE.NoToneMapping;
    try { return f(); } finally { renderer.setRenderTarget(was); renderer.toneMapping = tone; scene.environment = env; for (const [o, m] of swapped) o.material = m; for (const [o, v] of hidden) o.visible = v; }
  };
  eye.coordinateSystem = renderer.coordinateSystem; eye.updateCoordinateSystem(); scene.add(eye);
  const faces = (id, from, to) => { const r = H.rooms.find((q) => q.id === id); eye.position.set(r.spot[0], r.floor + 1.35, -r.spot[1]); eye.updateMatrixWorld(true); plainly(() => { for (let i = from; i < to; i++) { renderer.setRenderTarget(rt, i); renderer.render(scene, eye.children[i]); } }); };
  const take = (id, evening) => { job = null; faces(id, 0, 6); probes.set(id + evening, pmrem.fromCubemap(rt.texture)); };
  // while you walk, one of the six directions is drawn per picture, so nobody notices
  let job = null; const advance = (next, evening) => {
    if (!job || job.evening !== evening) { if (!next) return; job = { id: next, evening, face: 0 }; }
    if (job.face < 6) return faces(job.id, job.face, ++job.face);
    probes.set(job.id + evening, pmrem.fromCubemap(rt.texture)); job = null;
  };

  // ---- the mix that is used right now
  const N = 4; let mix = null; const probeIn = (i) => ({ [`m${i}`]: { value: null } }), ball = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({ uniforms: Object.assign({ w: { value: [1, 0, 0, 0] }, lod: { value: 0 } }, ...[0, 1, 2, 3].map(probeIn)), vertexShader: THREE.ShaderChunk.cube_vert, side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec3 vWorldDirection; uniform samplerCube m0, m1, m2, m3; uniform float w[4], lod; void main() { vec3 d = normalize(vWorldDirection), c = textureLod(m0, d, lod).rgb * w[0]; ${[1, 2, 3].map((i) => `if (w[${i}] > 0.) c += textureLod(m${i}, d, lod).rgb * w[${i}];`).join(' ')} gl_FragColor = vec4(c, 1.); }` })), lens = new THREE.CubeCamera(1, 10, null);
  const blend = (evening) => {
    const list = [...share].map(([id, w]) => [probes.get(id + evening), w]).filter(([p, w]) => p && w > 0.002).sort((a, b) => b[1] - a[1]).slice(0, N), all = list.reduce((s, [, w]) => s + w, 0); if (!all) return false;
    const key = evening + [...share].map(([id, w]) => id + (probes.has(id + evening) ? Math.round(w * 250) : '-')).join(); if (key === drawn) return false; drawn = key;
    const u = ball.material.uniforms; for (let i = 0; i < N; i++) { u[`m${i}`].value = (list[i] ?? list[0])[0].texture; u.w.value[i] = list[i] ? list[i][1] / all : 0; }
    lens.renderTarget = mix; mix.texture.mipmaps.forEach((_, lod) => { const size = mix.width >> lod; u.lod.value = lod; mix.viewport.set(0, 0, size, size); lens.activeMipmapLevel = lod; lens.update(renderer, ball); }); mix.viewport.set(0, 0, mix.width, mix.height); return true;
  };
  return {
    share,
    /** starts translating the plain surfaces for the graphics card */
    prepare(camera) { renderer.initRenderTarget(rt); mix = pmrem.fromCubemap(rt.texture); scene.environment = mix.texture; plainly(() => { renderer.setRenderTarget(rt, 0); renderer.compile(scene, camera); }); },
    /** the state of a spot at once, after a jump */
    settle(me, evening) { for (const [k, p] of probes) if (!k.endsWith(evening)) { p.dispose(); probes.delete(k); } goal = look(me); share.clear(); for (const [k, v] of goal) share.set(k, v); const main = [...share].sort((a, b) => b[1] - a[1])[0]?.[0]; if (main && !probes.has(main + evening)) take(main, evening); blend(evening); },
    /** a little closer to what belongs to this spot; true when the picture changes */
    step(dt, me, evening, free) {
      if (me && turn % 3 === 0) goal = look(me); turn++;
      const k = 1 - Math.exp(-dt * 7); for (const id of new Set([...share.keys(), ...goal.keys()])) { const g = goal.get(id) ?? 0, v = share.get(id) ?? 0, n = v + (g - v) * k; if (Math.abs(g - n) < 0.001) { if (g) share.set(id, g); else share.delete(id); } else share.set(id, n); }
      // rooms not seen yet are prepared one by one: first those close by, the others while you walk
      if (free && turn % 2 === 0) { const next = [...goal.keys(), ...H.rooms.filter((r) => r.spot).map((r) => r.id)].find((id) => !probes.has(id + evening)); advance(next, evening); }
      return blend(evening);
    },
    forget() { job = null; for (const p of probes.values()) p.dispose(); probes = new Map(); drawn = ''; },
  };
}
