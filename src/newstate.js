// Draws the new state: stored light, real materials, mirrors, doors that open, day and evening.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { materials } from '../data/new/materials.js';
import { lights } from '../data/new/lights.js';
import { buildSolids, pointInPoly } from './house.js'; import { makeDoors, toggle, swing, closed } from './doors.js';

// Film-like picture: soft highlights as in AgX, with the colour and contrast an eye would see in the room.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
  vec3 CustomToneMapping( vec3 color ) {
    vec3 c = pow( saturate( AgXToneMapping( color ) ), vec3( 1.14 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) );
    return saturate( mix( vec3( l ), c, 1.22 ) );
  }`);
const bytes = (id) => { const s = atob(document.getElementById(id).textContent.trim()), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const gunzip = async (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const OUTSIDE = new Set(['deck', 'pavers', 'exterior']);

export async function loadNew(renderer, H, touch, progress = () => {}) {
  const scene = new THREE.Scene(), world = new THREE.Group(), doors = [], U = { uEve: { value: 0 }, uRange: { value: new THREE.Vector2() }, uOut: { value: 1 }, uMid: { value: 0.3 }, uDayMap: { value: null }, uEveMap: { value: null } };
  scene.add(world);
  const buf = await gunzip(bytes('d-geometry')), n0 = new DataView(buf).getInt32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), base = 4 + n0;
  U.uRange.value.fromArray(info.range); progress(0.2);

  // ---- pictures, uploaded as they arrive
  const max = renderer.capabilities.getMaxAnisotropy(), small = touch && Math.min(screen.width, screen.height) < 700;
  const picture = async (id, srgb, repeat = true) => {
    const bmp = await createImageBitmap(new Blob([bytes(id)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.y = -1; t.anisotropy = Math.min(max, small ? 4 : 8); } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    t.needsUpdate = true; return t;
  };
  const wanted = new Map(); for (const m of Object.values(materials)) { if (m.map) wanted.set(m.map, true); const r = m.relief ?? (m.bump && m.map ? m.map + '_n' : null); if (r) wanted.set(r, false); }
  const tex = new Map(); let k = 0; const total = wanted.size + 3;
  await Promise.all([...wanted].map(async ([id, srgb]) => { if (document.getElementById('t-' + id)) tex.set(id, await picture('t-' + id, srgb)); progress(0.2 + (0.7 * ++k) / total); }));
  [U.uDayMap.value, U.uEveMap.value] = await Promise.all([picture('d-day', false, false), picture('d-evening', false, false)]);
  const view = await picture('t-view', true); view.repeat.y = 1; view.wrapT = THREE.ClampToEdgeWrapping; view.anisotropy = 1;

  // ---- materials
  const cache = new Map();
  const make = (key, mode, out) => {
    const id = `${key}|${mode}|${out}`; if (cache.has(id)) return cache.get(id);
    const d = materials[key], m = new THREE.MeshStandardMaterial({ color: d.color ?? '#ffffff', roughness: d.rough ?? 0.8, metalness: d.metal ?? 0, side: d.double ? THREE.DoubleSide : THREE.FrontSide, dithering: true, envMapIntensity: 1 }), shine = (d.shine ?? 1).toFixed(2);
    if (d.map) m.map = tex.get(d.map); const relief = d.relief ?? (d.bump && d.map ? d.map + '_n' : null); if (relief && d.bump) { m.normalMap = tex.get(relief); m.normalScale.set(d.bump, -d.bump); }
    if (d.fit) { m.map = m.map.clone(); m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; m.map.offset.y = 1; m.map.needsUpdate = true; }
    if (d.glow) { m.emissive = new THREE.Color(d.color); m.userData.glow = d.glow; }
    const far = out || OUTSIDE.has(key), sheen = d.sheen ? new THREE.Color(d.sheen) : null;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); if (sheen) s.uniforms.uSheen = { value: sheen };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${mode === 'map' ? 'attribute vec2 lm; varying vec2 vLm;' : mode === 'corner' ? 'attribute vec3 day; attribute vec3 eve; varying vec3 vDay; varying vec3 vEve;' : ''}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n${mode === 'map' ? 'vLm = vec2(lm.x, 1. - lm.y);' : mode === 'corner' ? 'vDay = day * day; vEve = eve * eve;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uEve, uOut, uMid; uniform vec2 uRange;${sheen ? 'uniform vec3 uSheen;' : ''}\n${mode === 'map' ? 'uniform sampler2D uDayMap, uEveMap; varying vec2 vLm;' : mode === 'corner' ? 'varying vec3 vDay; varying vec3 vEve;' : ''}
        vec3 storedLight() { ${mode === 'map' ? 'vec3 a = texture2D(uDayMap, vLm).rgb, b = texture2D(uEveMap, vLm).rgb; return mix(a * a * uRange.x, b * b * uRange.y, uEve);' : mode === 'corner' ? 'return mix(vDay * uRange.x, vEve * uRange.y, uEve);' : `return mix(vec3(${key === 'slab' ? '.25' : '5.4'}), vec3(${key === 'slab' ? '.2' : '.12'}), uEve);`} }`)
        .replace('#include <lights_fragment_maps>', `
          vec3 stored = storedLight();
          #if defined(USE_NORMALMAP_TANGENTSPACE)
            // light comes mostly from above and from the windows, which is enough to bring out joints and ribs
            vec3 keyDir = normalize((viewMatrix * vec4(.45, .8, .4, 0.)).xyz); float relief = .9 * (dot(geometryNormal, keyDir) - dot(nonPerturbedNormal, keyDir));
            ${d.graze ? `vec3 fromAbove = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); relief = mix(relief, ${d.graze.toFixed(2)} * (dot(geometryNormal, fromAbove) - dot(nonPerturbedNormal, fromAbove)), uEve);` : ''}
            stored *= clamp(1. + relief, .25, 2.2);
          #endif
          irradiance += stored;
          #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
            radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(dot(stored, vec3(.333)) / uMid, .12, 1.15) * ${shine};
          #endif`)
        .replace('#include <dithering_fragment>', '#ifdef TONE_MAPPING\n#include <dithering_fragment>\n#endif')
        .replace('#include <opaque_fragment>', `${sheen ? 'outgoingLight += uSheen * pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 3.) * stored * .16;' : ''}${far ? 'outgoingLight *= uOut;' : ''}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `${mode}|${far}|${!!sheen}|${key === 'slab'}|${shine}|${d.graze ?? 0}`; m.name = key; cache.set(id, m); return m;
  };

  // ---- shapes
  const doorGroups = info.doors.map((d) => { const g = new THREE.Group(); g.position.set(d.hinge[0], d.z, -d.hinge[1]); g.rotation.y = d.angle; g.userData = { level: d.floor, kind: 'door' }; world.add(g); doors.push(Object.assign(makeDoors([d])[0], { g })); return g; });
  for (const c of info.chunks) {
    const g = new THREE.BufferGeometry(), at = (T, o, n) => new T(buf, base + o, n);
    // the file is z-up in half millimetres, the picture is y-up
    const p = at(Int16Array, c.pos, c.n * 3), q = new Int16Array(c.n * 4), a = at(Int8Array, c.nrm, c.n * 4), b = new Int8Array(c.n * 4);
    for (let i = 0; i < c.n; i++) { q[i * 4] = p[i * 3]; q[i * 4 + 1] = p[i * 3 + 2]; q[i * 4 + 2] = -p[i * 3 + 1]; b[i * 4] = a[i * 4]; b[i * 4 + 1] = a[i * 4 + 2]; b[i * 4 + 2] = -a[i * 4 + 1]; }
    g.setAttribute('position', new THREE.BufferAttribute(q, 4)); g.setAttribute('normal', new THREE.BufferAttribute(b, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(at(Float32Array, c.uv, c.n * 2), 2));
    if (c.lm !== undefined) g.setAttribute('lm', new THREE.BufferAttribute(at(Uint16Array, c.lm, c.n * 2), 2, true));
    if (c.day !== undefined) { g.setAttribute('day', new THREE.BufferAttribute(at(Uint8Array, c.day, c.n * 4), 4, true)); g.setAttribute('eve', new THREE.BufferAttribute(at(Uint8Array, c.eve, c.n * 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(at(c.big ? Uint32Array : Uint16Array, c.idx, c.i), 1));
    const m = new THREE.Mesh(g, make(c.mat, c.mode, c.layer === 'o')); m.scale.setScalar(1 / 2000); m.userData = { level: c.level, kind: c.layer === 'c' ? 'ceiling' : '', opt: c.opt, names: at(Uint8Array, c.name, c.n), mat: c.mat };
    m.castShadow = !['globe', 'bulb', 'strip'].includes(c.mat); m.receiveShadow = c.mode !== 'flat'; m.matrixAutoUpdate = false; m.updateMatrix(); (c.door >= 0 ? doorGroups[c.door] : world).add(m);
  }
  let filler; // sunlight must not creep in where walls and ceilings meet, so shadows come from copies that overlap a little
  {
    const grow = (P, r) => P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], l = Math.hypot(...u) || 1, m = Math.hypot(...v) || 1, n = [u[1] / l, -u[0] / l], q = [v[1] / m, -v[0] / m], k = r / Math.max(0.35, 1 + n[0] * q[0] + n[1] * q[1]); return [p[0] + (n[0] + q[0]) * k, p[1] + (n[1] + q[1]) * k]; });
    const shell = (pos, wall, slab, rise, dz) => { for (const s of buildSolids(H)) { if (!['wall', 'ceiling', 'floor'].includes(s.kind)) continue; const P = grow(s.poly, s.kind === 'wall' ? wall : slab), top = s.z1 + (s.kind === 'ceiling' ? rise : 0) - dz, low = s.z0 + dz, V = (p, z) => pos.push(p[0], z, -p[1]); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; V(a, low); V(b, low); V(b, top); V(a, low); V(b, top); V(a, top); }); for (const t of THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(...q)), [])) { for (const k of t) V(P[k], top); for (const k of [t[0], t[2], t[1]]) V(P[k], low); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
    const g = shell([], 0.014, 0.05, 0.02, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.castShadow = true; m.renderOrder = -9; m.userData = { level: 'sun', kind: 'sun' }; scene.add(m);
    // hair-thin cracks between wall pieces show this instead of the sky
    filler = new THREE.Mesh(shell([], -0.006, -0.006, 0, 0.006), new THREE.MeshBasicMaterial({ color: '#fff', shadowSide: THREE.DoubleSide })); filler.castShadow = true; filler.userData = { level: 'sun', kind: 'sun' }; scene.add(filler);
  }
  // window glass
  const gm = new THREE.MeshStandardMaterial({ color: '#dfe9ea', roughness: 0.02, transparent: true, opacity: 0.07, depthWrite: false, envMapIntensity: 1.2 });
  for (const g of info.glass) { const xs = g.poly.map((p) => p[0]), ys = g.poly.map((p) => p[1]), a = g.poly[0], b = g.poly[1], c = g.poly[2], L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), L2 = Math.hypot(c[0] - b[0], c[1] - b[1]), [u, L] = L1 > L2 ? [[b[0] - a[0], b[1] - a[1]], L1] : [[c[0] - b[0], c[1] - b[1]], L2];
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, g.z1 - g.z0, Math.min(L1, L2)), gm); m.position.set(xs.reduce((s, v) => s + v / 4, 0), (g.z0 + g.z1) / 2, -ys.reduce((s, v) => s + v / 4, 0)); m.rotation.y = Math.atan2(u[1], u[0]); m.userData = { level: g.level, kind: '' }; world.add(m); }
  // mirrors
  const mirrors = info.mirrors.map((m) => {
    const w = m.w / 2, h = m.h / 2, r = Math.min(m.round ?? 0, w * 0.98), s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); if (r) s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); if (r) s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); if (r) s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); if (r) s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5);
    const px = small ? 512 : 1024, R = new Reflector(new THREE.ShapeGeometry(s, 10), { textureWidth: px, textureHeight: px, clipBias: 0.002, color: '#c9cdcb', multisample: small ? 0 : 4 });
    R.position.set(m.at[0], m.at[2], -m.at[1]); R.rotation.y = { 'y-': 0, 'y+': Math.PI, 'x+': Math.PI / 2, 'x-': -Math.PI / 2 }[m.face]; R.userData = { level: m.level, kind: 'mirror' }; world.add(R); return R;
  });
  // soft halo around lamps
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 16; i++) { const v = Math.round(255 * (1 - i / 16) ** 3.2); gr.addColorStop(i / 16, `rgb(${v},${v},${v})`); } g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: '#ffb35e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  for (const l of info.lights) if (/globe|pendant/.test(l.type)) { const s = new THREE.Sprite(halo); s.position.set(l.at[0], l.at[2], -l.at[1]); s.scale.setScalar(l.type === 'pendant' ? 0.55 : l.r * 6); s.userData = { level: l.at[2] > 2.6 ? 'N' : 'P', kind: 'halo' }; world.add(s); }

  // ideas that can be switched on and off, each with the shadow it throws on the surface below
  const options = (info.options ?? []).map((o) => ({ ...o })); try { const kept = JSON.parse(localStorage.getItem('house-options') ?? '{}'); for (const o of options) if (o.id in kept) o.on = !!kept[o.id]; } catch { /* no storage: start with the planned choice */ }
  const shades = (info.shades ?? []).map((q) => {
    const maps = ['day', 'evening'].map((k) => { const s = atob(q[k]), d = new Uint8Array(q.w * q.h * 4); for (let i = 0; i < s.length; i++) { const v = s.charCodeAt(i) / 255; (k === 'day' ? [1, 1, 1] : [0.8, 1, 1.3]).forEach((p, j) => { d[i * 4 + j] = 255 * v ** p; }); /* lamp light turns warmer where it gets darker */ d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, q.w, q.h); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }), [x0, y0, x1, y1, z] = q.box;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: maps[0], toneMapped: false, fog: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, z + 0.0015, -(y0 + y1) / 2); m.renderOrder = -1; m.userData = { level: q.level, kind: 'shade', opt: q.opt, maps }; world.add(m); return m;
  });

  // ---- outside
  const sky = new THREE.MeshBasicMaterial({ map: view, side: THREE.BackSide, depthWrite: false, fog: false }), dome = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 100, 48, 1, true), sky); dome.position.set(4, 23, -5); dome.frustumCulled = false; dome.userData = { level: 'sky' }; view.repeat.set(2, -1); view.offset.y = 1; scene.add(dome);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: '#5e94cf', side: THREE.DoubleSide })); cap.rotation.x = Math.PI / 2; cap.position.set(4, 72.9, -5); scene.add(cap);
  const gs = new THREE.Shape([[-60, -60], [70, -60], [70, 70], [-60, 70]].map((p) => new THREE.Vector2(...p))); gs.holes.push(new THREE.Path([[-0.15, -0.15], [7.65, -0.15], [7.55, 7.55], [7.15, 7.55], [7.02, 12.95], [4.55, 12.95], [4.55, 9.55], [1.68, 9.55], [1.68, 7.55], [-0.2, 7.55]].map((p) => new THREE.Vector2(...p))));
  const lawnMat = new THREE.MeshLambertMaterial({ map: await picture('t-grass', true) }); lawnMat.map.repeat.set(0.42, -0.42); const lawn = new THREE.Mesh(new THREE.ShapeGeometry(gs), lawnMat); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.24; lawn.receiveShadow = true; lawn.userData = { level: 'lawn' }; scene.add(lawn);
  const sun = new THREE.DirectionalLight('#fff', 0), D = lights.day.sun, dir = new THREE.Vector3(D.from[0], D.from[2], -D.from[1]).normalize();
  sun.target.position.set(4, 1.5, -5); sun.position.copy(sun.target.position).addScaledVector(dir, 24); sun.color.setRGB(...D.color); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -9.5, right: 9.5, top: 8.5, bottom: -8.5, near: 4, far: 48 }); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  lawnMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOut, uEve;').replace('#include <map_fragment>', 'vec4 g1 = texture2D(map, vMapUv), g2 = texture2D(map, vMapUv.yx * .37 + .3), g3 = texture2D(map, vMapUv * .061); diffuseColor.rgb *= mix(g1.rgb, g2.rgb, .5) * (.55 + 5. * g3.g) * .78;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance = mix(vec3(4.6, 5., 5.4), vec3(.08, .1, .16), uEve);').replace('#include <opaque_fragment>', 'outgoingLight *= uOut;\n#include <opaque_fragment>'); };

  // ---- exposure follows the room, like an eye getting used to the light
  let evening = 0, exposure = 0, room = null, probes = new Map(); const pmrem = new THREE.PMREMGenerator(renderer);
  const target = (r) => { const E = info.rooms[r?.id ?? 'P7'] ?? info.rooms.P7, e = evening ? E[1] : E[0], ref = evening ? info.rooms.P7[1] : info.rooms.P7[0]; return (evening ? 1.02 : 1.28) * Math.PI / (Math.pow(e, 0.72) * Math.pow(ref, 0.28)); };
  const tune = () => {
    renderer.toneMappingExposure = exposure; U.uEve.value = evening; U.uOut.value = (evening ? 1.1 : 1.15) / exposure * (evening ? 1.6 : 1); const e = evening ? 1 : 0;
    U.uMid.value = (info.rooms[room?.id] ?? info.rooms.P7)[e] * 0.9; filler.material.color.set('#d1cdc5').multiplyScalar(U.uMid.value / Math.PI); for (const m of cache.values()) if (m.userData.glow) m.emissiveIntensity = m.userData.glow[e] / exposure;
    sky.color.setRGB(...(evening ? [0.10, 0.12, 0.2] : [1.25, 1.25, 1.22])).multiplyScalar(1 / exposure); cap.material.color.set('#5e94cf').multiplyScalar((evening ? 0.12 : 1.2) / exposure);
    sun.intensity = evening ? 0 : D.power * 0.42; /* a camera would burn out at full sun; the stored light keeps the full amount */ for (const m of shades) m.material.map = m.userData.maps[e]; halo.opacity = evening ? 0.34 : 0; gm.opacity = evening ? 0.12 : 0.07;
  };
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }), cube = new THREE.CubeCamera(0.05, 200, cubeRT);
  function probe(r) { // what shiny things in this room reflect
    const key = r.id + evening; if (!probes.has(key)) {
      const z = r.floor + 1.35, hide = [...mirrors, ...world.children.filter((o) => o.userData.kind === 'halo')], was = hide.map((o) => o.visible), old = scene.environment, tone = renderer.toneMapping; hide.forEach((o) => { o.visible = false; }); scene.environment = null; renderer.toneMapping = THREE.NoToneMapping; cube.position.set(r.spot[0], z, -r.spot[1]); cube.update(renderer, scene); hide.forEach((o, i) => { o.visible = was[i]; }); renderer.toneMapping = tone; scene.environment = old; probes.set(key, pmrem.fromCubemap(cubeRT.texture).texture);
    } return probes.get(key);
  }
  // a mirror draws the whole house once more, so only those in plain sight are switched on
  const blocks = buildSolids(H).filter((q) => q.kind === 'wall' && !(q.opening && q.z1 - q.z0 < 1.2)).map((q) => ({ ...q, x0: Math.min(...q.poly.map((p) => p[0])), x1: Math.max(...q.poly.map((p) => p[0])), y0: Math.min(...q.poly.map((p) => p[1])), y1: Math.max(...q.poly.map((p) => p[1])) })); let looks = 0;
  const sees = (me, m) => { const z = me.z + 1.6, n = { 'y-': [0, -1], 'y+': [0, 1], 'x+': [1, 0], 'x-': [-1, 0] }[m.face]; if (Math.abs(m.at[2] - z) > 1.2 || (me.x - m.at[0]) * n[0] + (me.y - m.at[1]) * n[1] < 0) return false; const W = blocks.filter((q) => q.z0 < z && q.z1 > z);
    return [-0.45, 0, 0.45].some((k) => { const tx = m.at[0] + n[0] * 0.06 + Math.abs(n[1]) * k * m.w, ty = m.at[1] + n[1] * 0.06 + Math.abs(n[0]) * k * m.w, L = Math.hypot(tx - me.x, ty - me.y), c = Math.ceil(L / 0.06); for (let i = 1; i < c; i++) { const x = me.x + ((tx - me.x) * i) / c, y = me.y + ((ty - me.y) * i) / c; if (W.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && pointInPoly(q.poly, x, y))) return false; } return true; }); };
  const api = {
    /** seen from above, the cracks need no filling */
    fromAbove(v) { filler.visible = !v; },
    scene, world, info, mirrors, doors, get evening() { return evening; }, sun,
    options,
    /** is this piece switched off? */
    off(o) { const n = o.opt ?? o.userData?.opt; return !!n && !options[n - 1].on; },
    setOption(id, on) { options.find((o) => o.id === id).on = on; try { localStorage.setItem('house-options', JSON.stringify(Object.fromEntries(options.map((o) => [o.id, o.on])))); } catch { /* not kept */ } },
    /** reflections are taken again after an idea came or went */
    refresh() { const old = [...probes.values()]; probes.clear(); if (room) scene.environment = probe(room); old.forEach((t) => t.dispose()); },
    enter(r) { if (!r || r === room) return false; room = r; scene.environment = probe(r); return true; },
    setEvening(v) { evening = v ? 1 : 0; exposure = target(room); tune(); if (room) scene.environment = probe(room); },
    /** moves doors and the eye; returns true while something is still changing */
    step(dt, me, walking) {
      let busy = false; if (walking && looks++ % 6 === 0) info.mirrors.forEach((m, i) => { const v = sees(me, m); if (v !== mirrors[i].visible) { mirrors[i].visible = v; busy = true; } }); const t = walking ? target(room) : target(null); if (Math.abs(t / (exposure || t * 9) - 1) > 0.004) { exposure = exposure ? exposure + (t - exposure) * Math.min(1, dt * 3) : t; tune(); busy = true; }
      for (const d of doors) if (swing(d, dt, walking && me)) { d.g.rotation.y = d.angle + d.turn; busy = true; }
      return busy;
    },
    /** the door that was tapped, if any */
    doorOf(hit) { return doors.find((d) => d.g === hit?.object.parent); }, toggle, closed: (me) => closed(doors, me),
    nameOf(hit) { const u = hit.object.userData; if (!u.names) return ''; const n = info.names[u.names[hit.face.a]], m = materials[u.mat]?.name; return n && m ? `${n} · ${m}` : n || m || ''; },
  };
  exposure = target(null); tune(); progress(1); return api;
}
