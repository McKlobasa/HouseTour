// The fire in the wood stove: flames behind the glass, glowing embers under the logs and a warm flicker on the floor in front.
// Places come from `fire` of the piece in items.js. It is drawn only while you can see it, a few times a second, to spare the battery.
import * as THREE from 'three';
const noise = `uniform float uTime, uEve; varying vec2 vUv;
  float h(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return .55 * n(p) + .29 * n(p * 2.1 + 3.7) + .16 * n(p * 4.3 + 9.1); }
  float flicker() { return .82 + .18 * n(vec2(uTime * 2.3, 4.)) + .1 * (n(vec2(uTime * 7., 8.)) - .5); }`;
const flame = `uniform float uSeed, uHigh;
  void main() {
    float t = uTime, y = vUv.y, x = vUv.x + (fbm(vec2(vUv.x * 2. + uSeed, y * 1.6 - t * .9)) - .5) * .42 * y;
    float tongues = .42 + .75 * n(vec2(x * 5. + uSeed * 7., t * .55)) * (1. - 1.3 * pow(abs(x - .5) * 2., 2.5)), top = uHigh * max(.05, tongues);
    float body = fbm(vec2(x * 6. + uSeed, y * 2.6 - t * 1.7)), k = clamp((1. - y / top) * 1.25 + (body - .5) * 1.5, 0., 1.) * smoothstep(0., .07, vUv.x) * smoothstep(1., .93, vUv.x) * smoothstep(0., .05, y);
    vec3 c = mix(vec3(.62, .09, .01), vec3(1., .42, .05), smoothstep(.1, .5, k)); c = mix(c, vec3(1., .8, .36), smoothstep(.45, .95, k));
    float a = smoothstep(.04, .5, k); gl_FragColor = vec4(c * a * flicker(), a * .5);
  }`;
const ember = `void main() { float g = fbm(vUv * vec2(9., 16.)), b = .6 + .4 * n(vUv * 5. + uTime * .35), e = smoothstep(.34, .72, g) * b; gl_FragColor = vec4(mix(vec3(.10, .02, .01), vec3(1., .36, .06), e) * flicker(), 1.); }`;
const glow = `void main() { vec2 p = vec2((1. - vUv.x) * 1.15, (vUv.y - .5) * 2.1); float a = exp(-dot(p, p) * 3.4) * smoothstep(1., .9, abs(vUv.y - .5) * 2.) * smoothstep(0., .1, vUv.x); gl_FragColor = vec4(vec3(1., .40, .10) * a * mix(.05, .2, uEve) * flicker(), 0.); }`;

/** spec: { glass: [x, y0, y1, z0, z1], depth, bed: [x0, y0, x1, y1, z], floor: [x0, y0, x1, y1, z] }; the fire looks towards -x */
export function makeFire(spec, world, touch) {
  const time = { value: 3 }, eve = { value: 0 }, still = matchMedia('(prefers-reduced-motion: reduce)'), all = [];
  const add = (w, h, frag, order, extra = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { uTime: time, uEve: eve, ...extra }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: noise + frag, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.renderOrder = order; m.raycast = () => {}; m.userData = { level: 'P', kind: '' }; world.add(m); all.push(m); return m;
  };
  const [gx, y0, y1, z0, z1] = spec.glass, mid = (y0 + y1) / 2, flat = ([a, b, c, d, z], frag, order) => { const m = add(c - a, d - b, frag, order); m.rotation.x = -Math.PI / 2; m.position.set((a + c) / 2, z, -(b + d) / 2); };
  flat(spec.bed, ember, 1); flat(spec.floor, glow, 1);
  [[0.9, 0.95, 1.7], [0.6, 1.0, 5.3], [0.32, 0.72, 8.9]].forEach(([d, high, seed], i) => { const m = add(y1 - y0 - 0.02, z1 - spec.bed[4], flame, 2 + i, { uSeed: { value: seed }, uHigh: { value: high } }); m.rotation.y = -Math.PI / 2; m.position.set(gx + d * spec.depth, (spec.bed[4] + z1) / 2, -mid); });
  let wait = 0; const box = new THREE.Box3(new THREE.Vector3(spec.floor[0], 0, -spec.floor[3]), new THREE.Vector3(gx + spec.depth, z1, -spec.floor[1])), view = new THREE.Frustum(), M = new THREE.Matrix4();
  return {
    spot: { at: [gx - 0.03, mid, (z0 + z1) / 2], face: 'x-', w: y1 - y0 },
    evening(v) { eve.value = v; },
    /** true when the next picture of the fire is due. inSight: asks whether a wall is in the way */
    step(dt, camera, me, inSight) {
      wait += dt; if (still.matches || wait < (touch ? 1 / 16 : 1 / 25)) return false;
      const p = wait; wait = 0; if (Math.hypot(me.x - gx, me.y - mid) > 9) return false;
      view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); if (!view.intersectsBox(box) || !inSight()) return false;
      time.value = (time.value + p) % 600; return true;
    },
  };
}
