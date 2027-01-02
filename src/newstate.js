// Draws the new state: stored light, real materials, mirrors, doors that open, day and evening.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { materials } from '../data/new/materials.js';
import { lights } from '../data/new/lights.js';
import { buildSolids, pointInPoly, roomAt } from './house.js'; import { makeSurroundings } from './surroundings.js'; import { makeFire } from './fire.js';
import { makeDoors, toggle, swing, closed, makeRoom } from './doors.js';

// Film-like picture: soft highlights as in AgX, with the colour and contrast an eye would see in the room.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
  vec3 CustomToneMapping( vec3 color ) {
    vec3 c = pow( saturate( AgXToneMapping( color ) ), vec3( 1.14 ) ); float l = dot( c, vec3( .2126, .7152, .0722 ) );
    return saturate( mix( vec3( l ), c, 1.22 ) );
  }`);
// the data is either inside the page or, on the website, in a file next to it
const bytes = async (id) => { const el = document.getElementById(id); if (el.dataset.file) { const r = await fetch(el.dataset.file); if (!r.ok) throw new Error(`${el.dataset.file}: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); } const t = el.textContent.trim(); el.textContent = ''; if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t); const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const gunzip = async (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const OUTSIDE = new Set(['deck', 'pavers', 'exterior']);

export async function loadNew(renderer, H, touch, progress = () => {}) {
  const scene = new THREE.Scene(), world = new THREE.Group(), doors = [], U = { uEve: { value: 0 }, uRange: { value: new THREE.Vector2() }, uOut: { value: 1 }, uMid: { value: 0.3 }, uDayMap: { value: null }, uEveMap: { value: null } };
  scene.add(world);
  const buf = await gunzip(await bytes('d-geometry')), n0 = new DataView(buf).getInt32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), base = 4 + n0;
  U.uRange.value.fromArray(info.range); progress(0.2);

  // ---- pictures, uploaded as they arrive
  const max = renderer.capabilities.getMaxAnisotropy(), small = touch && Math.min(screen.width, screen.height) < 700;
  const picture = async (id, srgb, repeat = true) => {
    const bmp = await createImageBitmap(new Blob([await bytes(id)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const t = new THREE.Texture(bmp); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.y = -1; t.anisotropy = Math.min(max, small ? 4 : 8); } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
    t.needsUpdate = true; return t;
  };
  const wanted = new Map(); for (const m of Object.values(materials)) { if (m.map) wanted.set(m.map, true); const r = m.relief ?? (m.bump && m.map ? m.map + '_n' : null); if (r) wanted.set(r, false); }
  const day0 = picture('d-day', false, false), eve0 = picture('d-evening', false, false), view0 = picture('t-view', true);
  const tex = new Map(); let k = 0; const total = wanted.size + 3;
  await Promise.all([...wanted].map(async ([id, srgb]) => { if (document.getElementById('t-' + id)) tex.set(id, await picture('t-' + id, srgb)); progress(0.2 + (0.7 * ++k) / total); }));
  let view; [U.uDayMap.value, U.uEveMap.value, view] = await Promise.all([day0, eve0, view0]); view.repeat.y = 1; view.wrapT = THREE.ClampToEdgeWrapping; view.anisotropy = 1;

  // ---- materials
  const cache = new Map();
  const make = (key, mode, out) => {
    const id = `${key}|${mode}|${out}`; if (cache.has(id)) return cache.get(id);
    const d = materials[key], m = new THREE.MeshStandardMaterial({ color: d.color ?? '#ffffff', roughness: d.rough ?? 0.8, metalness: d.metal ?? 0, side: d.double ? THREE.DoubleSide : THREE.FrontSide, dithering: true, envMapIntensity: 1 });
    if (d.map) m.map = tex.get(d.map); const relief = d.relief ?? (d.bump && d.map ? d.map + '_n' : null); if (relief && d.bump) { m.normalMap = tex.get(relief); m.normalScale.set(d.bump, -d.bump); }
    if (d.fit) { m.map = m.map.clone(); m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; m.map.offset.y = 1; m.map.needsUpdate = true; }
    if (d.glow) { m.emissive = new THREE.Color(d.color); m.userData.glow = d.glow; }
    const far = out || OUTSIDE.has(key), sheen = d.sheen ? new THREE.Color(d.sheen) : null;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.uniforms.uShine = { value: d.shine ?? 1 }; if (sheen) s.uniforms.uSheen = { value: sheen };
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${mode === 'map' ? 'attribute vec2 lm; varying vec2 vLm;' : mode === 'corner' ? 'attribute vec3 day; attribute vec3 eve; varying vec3 vDay; varying vec3 vEve;' : ''}`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n${mode === 'map' ? 'vLm = vec2(lm.x, 1. - lm.y);' : mode === 'corner' ? 'vDay = day * day; vEve = eve * eve;' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uEve, uOut, uMid, uShine; uniform vec2 uRange;${sheen ? 'uniform vec3 uSheen;' : ''}\n${mode === 'map' ? 'uniform sampler2D uDayMap, uEveMap; varying vec2 vLm;' : mode === 'corner' ? 'varying vec3 vDay; varying vec3 vEve;' : ''}
        vec3 storedLight() { ${mode === 'map' ? 'vec3 a = texture2D(uDayMap, vLm).rgb, b = texture2D(uEveMap, vLm).rgb; a *= a; b *= b; return mix(a * a * uRange.x, b * b * uRange.y, uEve);' : mode === 'corner' ? 'return mix(vDay * uRange.x, vEve * uRange.y, uEve);' : `return mix(vec3(${key === 'slab' ? '.25' : '5.4'}), vec3(${key === 'slab' ? '.2' : '.12'}), uEve);`} }`)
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
            radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(dot(stored, vec3(.333)) / uMid, .12, 1.15) * uShine;
          #endif`)
        .replace('#include <dithering_fragment>', '#ifdef TONE_MAPPING\n#include <dithering_fragment>\n#endif')
        .replace('#include <opaque_fragment>', `${sheen ? 'outgoingLight += uSheen * pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 3.) * stored * .16;' : ''}${far ? 'outgoingLight *= uOut;' : ''}\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `${mode}|${far}|${!!sheen}|${key === 'slab'}|${d.graze ?? 0}`; m.name = key; cache.set(id, m); return m;
  };

  // ---- shapes
  const shells = new Map(), depthOnly = [THREE.FrontSide, THREE.DoubleSide].map((side) => new THREE.MeshBasicMaterial({ colorWrite: false, side, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const doorGroups = info.doors.map((d) => { const g = new THREE.Group(); g.position.set(d.hinge[0], d.z, -d.hinge[1]); g.rotation.y = d.angle; g.userData = { level: d.floor, kind: 'door' }; world.add(g); doors.push(Object.assign(makeDoors([d])[0], { g })); return g; });
  for (const c of info.chunks) {
    const g = new THREE.BufferGeometry(), at = (T, o, n) => new T(buf, base + o, n), steps = (T, o, n, st) => { const size = T.BYTES_PER_ELEMENT, s = new Uint8Array(buf, base + o, n * size), out = new T(n), b = new Uint8Array(out.buffer); if (size === 1) b.set(s); else for (let k = 0; k < size; k++) for (let i = 0, j = k * n; i < n; i++, j++) b[i * size + k] = s[j]; for (let i = st; i < n; i++) out[i] += out[i - st]; return out; };
    // the file is z-up in half millimetres, the picture is y-up
    const p = steps(Int16Array, c.pos, c.n * 3, 3), q = new Int16Array(c.n * 4), a = at(Int8Array, c.nrm, c.n * 4), b = new Int8Array(c.n * 4);
    for (let i = 0; i < c.n; i++) { q[i * 4] = p[i * 3]; q[i * 4 + 1] = p[i * 3 + 2]; q[i * 4 + 2] = -p[i * 3 + 1]; b[i * 4] = a[i * 4]; b[i * 4 + 1] = a[i * 4 + 2]; b[i * 4 + 2] = -a[i * 4 + 1]; }
    g.setAttribute('position', new THREE.BufferAttribute(q, 4)); g.setAttribute('normal', new THREE.BufferAttribute(b, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(at(Float32Array, c.uv, c.n * 2), 2));
    if (c.lm !== undefined) g.setAttribute('lm', new THREE.BufferAttribute(steps(Uint16Array, c.lm, c.n * 2, 2), 2, true));
    if (c.day !== undefined) { g.setAttribute('day', new THREE.BufferAttribute(steps(Uint8Array, c.day, c.n * 4, 4), 4, true)); g.setAttribute('eve', new THREE.BufferAttribute(steps(Uint8Array, c.eve, c.n * 4, 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(steps(c.big ? Uint32Array : Uint16Array, c.idx, c.i, 1), 1));
    const m = new THREE.Mesh(g, make(c.mat, c.mode, c.layer === 'o')); m.scale.setScalar(1 / 2000); m.userData = { level: c.level, kind: c.layer === 'c' ? 'ceiling' : '', opt: c.opt, not: c.not, names: at(Uint8Array, c.name, c.n), mat: c.mat };
    m.castShadow = !['globe', 'bulb', 'strip'].includes(c.mat); m.receiveShadow = c.mode !== 'flat'; m.matrixAutoUpdate = false; m.updateMatrix(); (c.door >= 0 ? doorGroups[c.door] : world).add(m);
    const key = [c.level, c.layer === 'c', c.door, c.opt ?? 0, c.not ?? 0, !!materials[c.mat].double].join(); if (!shells.has(key)) shells.set(key, { c, list: [] }); shells.get(key).list.push(g);
  }
  // First only the depth of everything is drawn, in a few plain pieces, so that costly surfaces hidden behind others are never painted.
  // Phones sort that out themselves. Mirrors do without.
  if (!touch) for (const { c, list } of shells.values()) {
    let n = 0, t = 0; for (const g of list) { n += g.attributes.position.count; t += g.index.count; } const P = new Int16Array(n * 4), X = new Uint32Array(t); n = t = 0;
    for (const g of list) { P.set(g.attributes.position.array, n * 4); const a = g.index.array; for (let i = 0; i < a.length; i++) X[t + i] = a[i] + n; n += g.attributes.position.count; t += a.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 4)); g.setIndex(new THREE.BufferAttribute(X, 1)); const m = new THREE.Mesh(g, depthOnly[materials[c.mat].double ? 1 : 0]);
    m.scale.setScalar(1 / 2000); m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = -10; m.layers.set(1); m.raycast = () => {}; m.userData = { level: c.level, kind: c.layer === 'c' ? 'ceiling' : '', opt: c.opt, not: c.not }; (c.door >= 0 ? doorGroups[c.door] : world).add(m);
  }
  let filler; // sunlight must not creep in where walls and ceilings meet, so shadows come from copies that overlap a little
  {
    const grow = (P, r) => P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], l = Math.hypot(...u) || 1, m = Math.hypot(...v) || 1, n = [u[1] / l, -u[0] / l], q = [v[1] / m, -v[0] / m], k = r / Math.max(0.35, 1 + n[0] * q[0] + n[1] * q[1]); return [p[0] + (n[0] + q[0]) * k, p[1] + (n[1] + q[1]) * k]; });
    const shell = (pos, wall, slab, rise, dz) => { for (const s of buildSolids(H)) { if (!['wall', 'ceiling', 'floor'].includes(s.kind)) continue; const P = grow(s.poly.filter((p, i, A) => { const q = A[(i + 1) % A.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.0045; }), s.kind === 'wall' ? wall : slab), top = s.z1 + (s.kind === 'ceiling' ? rise : 0) - dz, low = s.z0 + dz, V = (p, z) => pos.push(p[0], z, -p[1]); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; V(a, low); V(b, low); V(b, top); V(a, low); V(b, top); V(a, top); }); for (const t of THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(...q)), [])) { for (const k of t) V(P[k], top); for (const k of [t[0], t[2], t[1]]) V(P[k], low); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g; };
    const g = shell([], 0.014, 0.05, 0.02, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); m.castShadow = true; m.renderOrder = -9; m.userData = { level: 'sun', kind: 'sun' }; scene.add(m);
    // hair-thin cracks between wall pieces show this instead of the sky
    filler = new THREE.Mesh(shell([], -0.006, -0.006, 0, 0.006), new THREE.MeshBasicMaterial({ color: '#fff', shadowSide: THREE.DoubleSide })); filler.castShadow = true; filler.userData = { level: 'sun', kind: 'sun' }; scene.add(filler);
  }
  // window glass
  const gm = new THREE.MeshStandardMaterial({ color: '#dfe9ea', roughness: 0.02, transparent: true, opacity: 0.07, depthWrite: false, envMapIntensity: 1.2 });
  const frosted = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.94 }); // privacy glass: lets light in, shows nothing
  for (const g of info.glass) if (g.shape) { // the pane in the front door turns with it
    const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(g.shape.map((p) => new THREE.Vector2(...p)))), gm.clone()); m.material.side = THREE.DoubleSide; m.userData = { level: g.level, kind: '' }; doorGroups[g.door].add(m);
  } else { const xs = g.poly.map((p) => p[0]), ys = g.poly.map((p) => p[1]), a = g.poly[0], b = g.poly[1], c = g.poly[2], L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), L2 = Math.hypot(c[0] - b[0], c[1] - b[1]), [u, L] = L1 > L2 ? [[b[0] - a[0], b[1] - a[1]], L1] : [[c[0] - b[0], c[1] - b[1]], L2];
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, g.z1 - g.z0, Math.min(L1, L2)), g.frost ? frosted : gm); m.position.set(xs.reduce((s, v) => s + v / 4, 0), (g.z0 + g.z1) / 2, -ys.reduce((s, v) => s + v / 4, 0)); m.rotation.y = Math.atan2(u[1], u[0]); m.userData = { level: g.level, kind: '' }; world.add(m); }
  // mirrors
  const outline = (m, dx = 0) => { const w = m.w / 2, h = m.h / 2, r = Math.min(m.round ?? 0, w * 0.98), s = new THREE.Shape(), X = (x) => x + dx; s.moveTo(X(-w + r), -h); s.lineTo(X(w - r), -h); if (r) s.absarc(X(w - r), -h + r, r, -Math.PI / 2, 0); s.lineTo(X(w), h - r); if (r) s.absarc(X(w - r), h - r, r, 0, Math.PI / 2); s.lineTo(X(-w + r), h); if (r) s.absarc(X(-w + r), h - r, r, Math.PI / 2, Math.PI); s.lineTo(X(-w), -h + r); if (r) s.absarc(X(-w + r), -h + r, r, Math.PI, Math.PI * 1.5); return s; };
  // mirrors side by side on one wall show one and the same picture, so they are drawn together
  const panes = []; for (const m of info.mirrors) { const ax = m.face[0] === 'x' ? 0 : 1, p = panes.find(([q]) => q.face === m.face && q.opt === m.opt && q.at[ax] === m.at[ax] && q.at[2] === m.at[2] && Math.abs(q.at[1 - ax] - m.at[1 - ax]) < 2); if (p) p.push(m); else panes.push([m]); }
  const mirrors = panes.map((list) => {
    const m = list[0], turn = { 'y-': 0, 'y+': Math.PI, 'x+': Math.PI / 2, 'x-': -Math.PI / 2 }[m.face], along = (q) => (q.at[0] - m.at[0]) * Math.cos(turn) + (q.at[1] - m.at[1]) * Math.sin(turn);
    const px = small ? 512 : 1024, R = new Reflector(new THREE.ShapeGeometry(list.map((q) => outline(q, along(q))), 10), { textureWidth: px, textureHeight: px, clipBias: 0.002, color: '#c9cdcb', multisample: small ? 0 : 4 });
    R.position.set(m.at[0], m.at[2], -m.at[1]); R.rotation.y = turn; R.userData = { level: m.level, kind: 'mirror', list, opt: m.opt }; world.add(R);
    // only the part of the reflection that the mirror shows is painted
    const draw = R.onBeforeRender, T = R.getRenderTarget(), cam0 = R.getReflectionCamera, v = new THREE.Vector4(); R.geometry.computeBoundingBox(); const bb = R.geometry.boundingBox;
    R.getReflectionCamera = (c) => { const k = cam0.call(R, c); k.layers.mask = 1; return k; };
    R.onBeforeRender = (...a) => {
      const c = a[2]; let x0 = 1, x1 = -1, y0 = 1, y1 = -1, whole = false; for (const X of [bb.min.x, bb.max.x]) for (const Y of [bb.min.y, bb.max.y]) { v.set(X, Y, 0, 1).applyMatrix4(R.matrixWorld).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); if (v.w < 0.05) whole = true; x0 = Math.min(x0, -v.x / v.w); x1 = Math.max(x1, -v.x / v.w); y0 = Math.min(y0, v.y / v.w); y1 = Math.max(y1, v.y / v.w); }
      const at = (q) => Math.min(1, Math.max(-1, q)) * 0.5 + 0.5, X0 = Math.max(0, Math.floor(at(x0) * px) - 3), Y0 = Math.max(0, Math.floor(at(y0) * px) - 3); T.scissorTest = !whole; T.scissor.set(X0, Y0, Math.min(px, Math.ceil(at(x1) * px) + 3) - X0, Math.min(px, Math.ceil(at(y1) * px) + 3) - Y0); draw.apply(R, a);
    };
    return R;
  });
  const fires = (info.fires ?? []).map((f) => makeFire(f, world, touch));
  // soft halo around lamps
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 16; i++) { const v = Math.round(255 * (1 - i / 16) ** 3.2); gr.addColorStop(i / 16, `rgb(${v},${v},${v})`); } g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
  const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: '#ffb35e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 });
  for (const l of info.lights) if (/globe|pendant/.test(l.type)) { const s = new THREE.Sprite(halo); s.position.set(l.at[0], l.at[2], -l.at[1]); s.scale.setScalar(l.type === 'pendant' ? 0.55 : l.r * 6); s.userData = { level: l.at[2] > 2.6 ? 'N' : 'P', kind: 'halo' }; world.add(s); }

  // ideas that can be switched on and off, each with the shadow it throws on the surface below
  const options = (info.options ?? []).map((o) => ({ ...o })); try { const now = localStorage.getItem('house-options-2'), kept = JSON.parse(now ?? localStorage.getItem('house-options') ?? '{}'); for (const o of options) if (o.id in kept && (now || !o.idea)) o.on = !!kept[o.id]; /* the ideas start switched on since January 2027, whatever was kept before */ } catch { /* no storage: start with the planned choice */ }
  for (const g of new Set(options.map((o) => o.group).filter(Boolean))) { const all = options.filter((o) => o.group === g), one = all.find((o) => o.on) ?? all[0]; for (const o of all) o.on = o === one; }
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

  // ---- brightness and reflections follow the spot where you stand
  let evening = 0, exposure = 0, mid = 0.3, mirrorsReady = false;
  const blocks = buildSolids(H).filter((q) => q.kind === 'wall' && !(q.opening && q.z1 - q.z0 < 1.2)).map((q) => ({ ...q, x0: Math.min(...q.poly.map((p) => p[0])), x1: Math.max(...q.poly.map((p) => p[0])), y0: Math.min(...q.poly.map((p) => p[1])), y1: Math.max(...q.poly.map((p) => p[1])) }));
  const light = (id) => (info.rooms[id] ?? info.rooms.P7)[evening], target = (id) => (evening ? 1.02 : 1.28) * Math.PI / (Math.pow(light(id), 0.72) * Math.pow(light('P7'), 0.28));
  const around = makeSurroundings({ renderer, scene, world, H, U, blocks, mirrors: () => mirrors, doorsShut: (me) => closed(doors, me) });
  const tune = () => {
    const e = evening; renderer.toneMappingExposure = exposure; U.uEve.value = e; U.uOut.value = (e ? 1.1 : 1.15) / exposure * (e ? 1.6 : 1);
    frosted.color.set(e ? '#6f6557' : '#e9efee').multiplyScalar((e ? 0.5 : 0.95) / exposure); U.uMid.value = mid * 0.9; filler.material.color.set('#d1cdc5').multiplyScalar(U.uMid.value / Math.PI); for (const m of cache.values()) if (m.userData.glow) m.emissiveIntensity = m.userData.glow[e] / exposure;
    sky.color.setRGB(...(e ? [0.10, 0.12, 0.2] : [1.25, 1.25, 1.22])).multiplyScalar(1 / exposure); cap.material.color.set('#5e94cf').multiplyScalar((e ? 0.12 : 1.2) / exposure);
    sun.intensity = e ? 0 : D.power * 0.42; /* a camera would burn out at full sun; the stored light keeps the full amount */ for (const m of shades) m.material.map = m.userData.maps[e]; halo.opacity = e ? 0.34 : 0; gm.opacity = e ? 0.12 : 0.07; for (const f of fires) f.evening(e);
  };
  /** takes over the brightness of the rooms around you, each by its share; true while it changes */
  const adapt = (share) => { let a = 0, b = 0; for (const [id, w] of share) { a += w * Math.log(target(id)); b += w * Math.log(light(id)); } a = Math.exp(a); b = Math.exp(b); if (Math.abs(a / (exposure || a * 9) - 1) < 0.0005 && Math.abs(b / mid - 1) < 0.0005) return false; exposure = a; mid = b; tune(); return true; };
  // a mirror draws the whole house once more, so only those in plain sight are switched on
 
  const sees = (me, m) => { const z = me.z + 1.6, n = { 'y-': [0, -1], 'y+': [0, 1], 'x+': [1, 0], 'x-': [-1, 0] }[m.face]; if (Math.abs(m.at[2] - z) > 1.2 || (me.x - m.at[0]) * n[0] + (me.y - m.at[1]) * n[1] < 0) return false; const W = blocks.filter((q) => q.z0 < z && q.z1 > z), side = (ax, ay, bx, by, x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax), D = doors.filter((d) => d.open < 0.02 && Math.abs(d.z - me.z) < 1).map((d) => [...d.hinge, d.hinge[0] + Math.cos(d.angle) * d.L, d.hinge[1] + Math.sin(d.angle) * d.L]);
    return [-0.45, 0, 0.45].some((k) => { const tx = m.at[0] + n[0] * 0.06 + Math.abs(n[1]) * k * m.w, ty = m.at[1] + n[1] * 0.06 + Math.abs(n[0]) * k * m.w, L = Math.hypot(tx - me.x, ty - me.y), c = Math.ceil(L / 0.06); if (D.some(([a, b, p, q]) => side(a, b, p, q, me.x, me.y) * side(a, b, p, q, tx, ty) < 0 && side(me.x, me.y, tx, ty, a, b) * side(me.x, me.y, tx, ty, p, q) < 0)) return false; for (let i = 1; i < c; i++) { const x = me.x + ((tx - me.x) * i) / c, y = me.y + ((ty - me.y) * i) / c; if (W.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && pointInPoly(q.poly, x, y))) return false; } return true; }); };
  const OVERALL = new Map([['P7', 1]]), tune0 = () => { U.uEve.value = evening; sun.intensity = evening ? 0 : D.power * 0.42; };
  const api = {
    /** seen from above, the cracks need no filling */
    fromAbove(v) { filler.visible = !v; },
    scene, world, info, mirrors, doors, get evening() { return evening; }, sun,
    options,
    /** is this piece switched off? */
    off(o) { const d = o.userData ?? o, n = d.opt; return (!!n && !options[n - 1].on) || (!!d.not && options.some((q, i) => q.on && (d.not >> (i + 1)) & 1)); },
    setOption(id, on) { const it = options.find((o) => o.id === id); if (it.group && on) for (const o of options) if (o.group === it.group) o.on = false; it.on = on; try { localStorage.setItem('house-options-2', JSON.stringify(Object.fromEntries(options.map((o) => [o.id, o.on])))); } catch { /* not kept */ } },
    /** reflections are taken again after an idea came or went */
    refresh() { around.forget(); },
    /** jump to a spot: brightness and reflections of that place at once */
    enter(me) { around.settle(me, evening); adapt(around.share); },
    setEvening(v, me) { evening = v ? 1 : 0; exposure = 0; tune0(); around.settle(me, evening); adapt(around.share); },
    /** moves doors and the eye; returns true while something is still changing */
    step(dt, me, walking) {
      let busy = false; if (walking) for (const R of mirrors) { const v = mirrorsReady && !this.off(R) && R.userData.list.some((m) => sees(me, m)); if (v !== R.visible) { R.visible = v; busy = true; } }
      if (around.step(dt, walking ? me : null, evening, mirrorsReady)) busy = true; if (adapt(walking ? around.share : OVERALL)) busy = true;
      for (const d of doors) if (swing(d, dt, walking && me)) { d.g.rotation.y = d.angle + d.turn; busy = true; }
      return busy;
    },
    /** true when the fire needs a new picture */
    flames: (dt, me, camera) => fires.reduce((a, f) => f.step(dt, camera, me, () => sees(me, f.spot)) || a, false),
    /** gets all surfaces ready to draw, so that nothing stutters later */
    async ready(camera, me, redraw, progress = () => {}) {
      const pause = (ms) => new Promise((r) => setTimeout(r, ms)), wait = async (tell) => { for (let n = 0, P = renderer.info.programs; (n = P.filter((p) => p.isReady()).length) < P.length; await pause(10)) tell?.(n / P.length); }, gl = renderer.getContext();
      const into = (target, tone, f) => { const was = renderer.getRenderTarget(), t = renderer.toneMapping; renderer.setRenderTarget(target); renderer.toneMapping = tone; f(); renderer.toneMapping = t; renderer.setRenderTarget(was); };
      // A graphics card finishes a surface only when it is drawn for the first time. So each one is drawn once now, a few at a time and unseen.
      const warm = async (target, tone, after, tell) => {
        const seen = new Set(), list = [], eye = camera.clone(); scene.traverse((o) => { if (!(o.isMesh || o.isSprite) || o.isReflector || (target && o.renderOrder === -10)) return; const k = o.material.uuid + Object.keys(o.geometry.attributes); if (!seen.has(k)) { seen.add(k); list.push(o); } }); eye.layers.set(5); sun.layers.enable(5);
        for (let i = 0; i < list.length; i += 2) {
          const part = list.slice(i, i + 2), old = part.map((o) => [o.visible, o.frustumCulled, o.layers.mask]); for (const o of part) { o.visible = true; o.frustumCulled = false; o.layers.enable(5); }
          const due = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; /* a few pieces alone must not redraw the sun's shadows */ into(target, tone, () => renderer.render(scene, eye)); renderer.shadowMap.needsUpdate = due; part.forEach((o, j) => { [o.visible, o.frustumCulled, o.layers.mask] = old[j]; }); after?.();
          const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await pause(4); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost()); gl.deleteSync(f); tell?.(i / list.length);
        }
      };
      tune0(); around.prepare(camera); into(null, THREE.CustomToneMapping, () => renderer.compile(scene, camera)); await wait((p) => progress(0.4 * p)); renderer.shadowMap.needsUpdate = true; this.setEvening(false, me); await warm(null, THREE.CustomToneMapping, redraw, (p) => progress(0.5 + p / 2));
      // what the mirrors need follows in the background; they appear when it is there
      (async () => { const T = mirrors[0]?.getRenderTarget(); if (!T) { mirrorsReady = true; return; } await pause(200); T.scissorTest = false; into(T, THREE.NoToneMapping, () => renderer.compile(scene, camera)); await wait(); await warm(T, THREE.NoToneMapping); mirrorsReady = true; })();
    },
    /** the door that was tapped, if any */
    doorOf(hit) { return doors.find((d) => d.g === hit?.object.parent); }, toggle, closed: (me) => closed(doors, me), stepBack: (me, dt, move) => makeRoom(doors, me, dt, move),
    nameOf(hit) { const u = hit.object.userData; if (!u.names) return ''; const n = info.names[u.names[hit.face.a]], m = materials[u.mat]?.name; return n && m ? `${n} · ${m}` : n || m || ''; },
  };
  progress(1); return api;
}
