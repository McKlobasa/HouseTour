// What you see through the windows: sky, street, lawn and the neighbourhood from data/new/outside.json (made by tools/outside.mjs).
import * as THREE from 'three';
import outside from '../data/new/outside.json';

/** view: the sky, sheet: all cut-out pieces, grass and pavers: ground. Coordinates are those of the plan (x east, y north, z up) */
export function makeOutside({ scene, U, view, sheet, grass, pavers }) {
  const G = outside.ground, add = (m, order) => { m.renderOrder = order; scene.add(m); return m; };
  const sky = new THREE.MeshBasicMaterial({ map: view, side: THREE.BackSide, depthWrite: false, fog: false }), dome = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 100, 48, 1, true), sky); dome.position.set(4, 23, -5); dome.frustumCulled = false; dome.userData = { level: 'sky' }; view.repeat.set(2, -1); view.offset.y = 1; scene.add(dome);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: '#4080ce', side: THREE.DoubleSide })); cap.rotation.x = Math.PI / 2; cap.position.set(4, 72.9, -5); scene.add(cap);

  // ---- ground: lawn all round with a hole for the house, street and parking in front
  const house = [[-0.33, -0.15], [7.65, -0.15], [7.55, 7.55], [7.15, 7.55], [7.02, 12.95], [4.55, 12.95], [4.55, 9.55], [1.68, 9.55], [1.68, 7.55], [-0.33, 7.55]].map((p) => new THREE.Vector2(...p));
  const gs = new THREE.Shape([[-60, -60], [70, -60], [70, 70], [-60, 70]].map((p) => new THREE.Vector2(...p))); gs.holes.push(new THREE.Path(house));
  const lawnMat = new THREE.MeshLambertMaterial({ map: grass }); grass.repeat.set(0.42, -0.42); const lawn = new THREE.Mesh(new THREE.ShapeGeometry(gs), lawnMat); lawn.rotation.x = -Math.PI / 2; lawn.position.y = G; lawn.receiveShadow = true; lawn.userData = { level: 'lawn' }; scene.add(lawn);
  lawnMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOut, uEve;').replace('#include <map_fragment>', 'vec4 g1 = texture2D(map, vMapUv), g2 = texture2D(map, vMapUv.yx * .37 + .3), g3 = texture2D(map, vMapUv * .061); diffuseColor.rgb *= mix(g1.rgb, g2.rgb, .5) * (.55 + 5. * g3.g) * .78 * vec3(.72, .82, .48);').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance = mix(vec3(4.6, 5., 5.4), vec3(.08, .1, .16), uEve);').replace('#include <opaque_fragment>', 'outgoingLight *= uOut;\n#include <opaque_fragment>'); };
  const paved = [], ground = (x0, y0, x1, y1, map, color, up) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0), uv.getY(i) * (y1 - y0)); const t = map?.clone(); if (t) { t.repeat.set(0.5, -0.5); t.needsUpdate = true; } const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t ?? null, color, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, G + up, -(y0 + y1) / 2); m.userData = { level: 'lawn', color: new THREE.Color(color) }; paved.push(m.material); m.material.userData.color = new THREE.Color(color); add(m, 0); };
  const px = new Uint8Array(128 * 128 * 4); for (let i = 0, v = 7; i < 16384; i++) { v = (v * 16807) % 2147483647; const q = 196 + (v % 60) - (v % 23 === 0 ? 50 : 0); px.set([q, q, q, 255], i * 4); } const tar = new THREE.DataTexture(px, 128, 128); tar.wrapS = tar.wrapT = THREE.RepeatWrapping; tar.colorSpace = THREE.SRGBColorSpace; tar.generateMipmaps = true; tar.minFilter = THREE.LinearMipmapLinearFilter; tar.magFilter = THREE.LinearFilter; tar.needsUpdate = true;
  ground(-9.1, -40, -4.9, 50, tar, '#9b9894', 0.012); ground(-5.05, -40, -4.9, 50, tar, '#d6d2ca', 0.03); ground(-4.9, -40, -0.33, 7.6, pavers, '#f2e2d4', 0.014); ground(-4.9, 7.6, 1.6, 20, pavers, '#f2e2d4', 0.014); ground(-22, -16, -9.1, 2.2, pavers, '#fff3e2', 0.012);
  // foot of the house, from the floor down to the ground
  const foot = [], ring = [[-0.33, 5.3], [-0.31, -0.3], [7.78, -0.3], [7.7, 7.68], [7.29, 7.68], [7.18, 13.05], [4.4, 13.05], [4.4, 9.68], [1.53, 9.68], [1.53, 7.72], [-0.36, 7.7], [-0.35, 5.95]]; // open at the basement window
  ring.slice(1).forEach(([bx, by], i) => { const [ax, ay] = ring[i]; foot.push(ax, -0.02, -ay, ax, G, -ay, bx, G, -by, ax, -0.02, -ay, bx, G, -by, bx, -0.02, -by); });
  foot.push(-0.33, G + 0.014, -5.3, -0.33, -1, -5.3, -0.35, -1, -5.95, -0.33, G + 0.014, -5.3, -0.35, -1, -5.95, -0.35, G + 0.014, -5.95); // the basement window reaches below the ground
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(foot, 3)); const fm = new THREE.MeshBasicMaterial({ color: '#b9b2a6', side: THREE.DoubleSide }); fm.userData.color = new THREE.Color('#b9b2a6'); paved.push(fm); add(new THREE.Mesh(fg, fm), 0);

  // ---- the neighbourhood: one sheet, one draw, from far to near
  const n = outside.quads.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), idx = [];
  outside.quads.forEach(([at, [u0, v0, u1, v1], tint], i) => { for (let k = 0; k < 4; k++) pos.set([at[k * 3], at[k * 3 + 2], -at[k * 3 + 1]], i * 12 + k * 3); uv.set([u0, v0, u1, v0, u1, v1, u0, v1], i * 8); col.fill(tint * tint, i * 12, i * 12 + 12); idx.push(i * 4, i * 4 + 3, i * 4 + 1, i * 4 + 1, i * 4 + 3, i * 4 + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  sheet.repeat.set(1, 1); sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
  const mat = new THREE.MeshBasicMaterial({ map: sheet, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, alphaTest: 0.01 }), town = add(new THREE.Mesh(g, mat), -5); town.frustumCulled = false;
  // windows with somebody at home, in the evening
  const lit = outside.lit.map(([x, y0, y1, z1, z0]) => [x, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(y1 - y0), z1 - z0]).map(([x, y, z, w, h]) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffb765', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })), -4); m.rotation.y = Math.PI / 2; m.position.set(x, z, -y); return m; });
  return {
    /** from above only the ground stays */
    fromAbove(v) { town.visible = !v; for (const m of lit) m.visible = !v && m.userData.on; },
    light(e, exposure) {
      const night = [0.10, 0.12, 0.2];
      sky.color.setRGB(...(e ? night : [1.25, 1.25, 1.22])).multiplyScalar(1 / exposure); cap.material.color.set('#4080ce').multiplyScalar((e ? 0.12 : 1.2) / exposure);
      mat.color.setRGB(...(e ? [0.055, 0.066, 0.11] : [1.3, 1.27, 1.2])).multiplyScalar(1 / exposure);
      for (const m of paved) { m.color.copy(m.userData.color).multiplyScalar((e ? 0.09 : 1.1) / exposure); if (e) m.color.b *= 1.4; }
      for (const m of lit) { m.userData.on = !!e; m.visible = !!e && town.visible; m.material.color.set('#ffb765').multiplyScalar(0.9 / exposure); }
    },
  };
}
