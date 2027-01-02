import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { states } from './states.js';
import { buildSolids, roomAt } from './house.js';
import { buildScene, mergeForRender, useFinishes } from './meshes.js';
import { makeNav, furnished, BODY } from './nav.js';
import { loadNew } from './newstate.js';

let H = states.current.house;
const $ = (q) => document.querySelector(q);
const touch = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
let dirty = true, full = Math.min(devicePixelRatio, 2), ratio = full, still = 0; // ratio: sharpness while moving
renderer.setPixelRatio(ratio);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
document.body.prepend(renderer.domElement);
const cv = renderer.domElement;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#cfe0ea');
const walkCam = new THREE.PerspectiveCamera(70, 1, 0.05, 200), topCam = new THREE.PerspectiveCamera(45, 1, 0.1, 200); for (const c of [walkCam, topCam]) c.layers.enable(1);
walkCam.rotation.order = 'YXZ';
const mid = new THREE.Vector3(3.8, 1, -4.5);
scene.add(new THREE.HemisphereLight('#ffffff', '#efe9df', 2.7));
const fill = new THREE.DirectionalLight('#ffffff', 0.55); fill.position.set(-6, 5, 3); fill.target.position.set(0, 0, 0); scene.add(fill, fill.target);
const sun = new THREE.DirectionalLight('#fff1d8', 2.6); sun.position.set(22, 13, 5); sun.target.position.copy(mid); sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// Outside ground, cut around the house so it does not run through the basement.
const g = new THREE.Shape([[-60, -60], [70, -60], [70, 70], [-60, 70]].map((p) => new THREE.Vector2(...p)));
g.holes.push(new THREE.Path([[-0.15, -0.15], [7.65, -0.15], [7.55, 7.55], [7.15, 7.55], [7.02, 12.95], [4.55, 12.95], [4.55, 9.55], [1.68, 9.55], [1.68, 7.55], [-0.2, 7.55]].map((p) => new THREE.Vector2(...p))));
const ground = new THREE.Mesh(new THREE.ShapeGeometry(g), new THREE.MeshStandardMaterial({ color: '#8d9a7c', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.2; ground.receiveShadow = true; scene.add(ground);

const state = { version: 'current', removed: new Set(states.current.removed), fixtures: true, mode: 'walk', level: 'all' };
// `drawn` is what you see; `house` keeps every wall separate and is only used to look up names.
let house, drawn, nav, me = { x: 2.6, y: 8.45, z: -0.032 }, yaw = -Math.PI / 2, pitch = 0, eye = BODY.eye, shownZ = me.z;
let rich = null, loading = null; // the new state brings its own scene, loaded the first time its tab is opened
const isNew = () => state.version === 'next';
function rebuild() {
  if (isNew()) {
    const solids = furnished(buildSolids(H, { fixtures: true }), rich.info.solids.filter((s) => !rich.off(s)));
    nav = makeNav(solids, H.barriers, rich.closed); visibility(); renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.needsUpdate = true; return;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  useFinishes(states[state.version].finishes);
  if (house) { scene.remove(drawn); for (const g of [house, drawn]) g.traverse((o) => o.geometry?.dispose()); }
  const solids = buildSolids(H, { removed: [...state.removed], fixtures: state.fixtures });
  house = buildScene(H, solids); drawn = mergeForRender(house); scene.add(drawn); nav = makeNav(solids, H.barriers); visibility(); renderer.shadowMap.needsUpdate = true;
}
function visibility() {
  rich?.fromAbove(state.mode === 'top');
  const top = state.mode === 'top', order = ['K', 'P', 'N'], pick = state.level === 'all' ? 2 : order.indexOf(state.level);
  for (const o of isNew() ? rich.world.children : [...house.children, ...drawn.children]) {
    const { level, kind } = o.userData, i = order.indexOf(level);
    if (kind === 'mirror' && top) { o.visible = false; continue; }
    if (isNew() && rich.off(o)) { o.visible = false; continue; }
    o.visible = !top || (level === 'stairs' ? true : i <= pick && !(i === pick && kind === 'ceiling'));
  }
  // strips above the walls of the open storey would hide nothing, so they can stay
  dirty = true;
  ground.visible = !(top && state.level === 'K');
}
rebuild();

const orbit = new OrbitControls(topCam, cv); orbit.enabled = false; orbit.maxPolarAngle = 1.5; orbit.enableDamping = true; orbit.addEventListener('change', () => { dirty = true; });
topCam.position.set(-6, 13, 7); orbit.target.copy(mid);
function setMode(m) {
  state.mode = m; $('#wall').textContent = ''; orbit.enabled = m === 'top'; document.body.dataset.mode = m;
  if (m === 'top') document.exitPointerLock?.();
  $('#walk').setAttribute('aria-pressed', m === 'walk'); $('#top').setAttribute('aria-pressed', m === 'top'); visibility();
}
$('#walk').onclick = () => setMode('walk'); $('#top').onclick = () => setMode('top');
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => {
  state.level = b.dataset.level; document.querySelectorAll('[data-level]').forEach((c) => c.setAttribute('aria-pressed', c === b)); visibility();
};
for (const [id, s] of Object.entries(states)) {
  const b = document.createElement('button'); b.textContent = s.label; b.disabled = !s.house; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === state.version);
  b.id = 'v-' + id; b.onclick = () => show(id);
  $('#versions').append(b);
}
// How to move, only on the first visit and only for a moment.
function hint() { try { if (localStorage.getItem('house-hint')) return; localStorage.setItem('house-hint', '1'); } catch { /* no storage: show it each time */ } if (menuOpen()) return; $('#hint').hidden = false; setTimeout(() => { $('#hint').hidden = true; }, 7000); }
// Same spot and same view in the other version, so the two are easy to compare.
async function show(id) {
  const s = states[id]; if (loading) return;
  if (s.rich && !rich) {
    const bar = (p) => { $('#load i').style.width = `${Math.round(p * 100)}%`; };
    loading = id; $('#load').hidden = false; await new Promise((r) => setTimeout(r, 30));
    try { rich = await loadNew(renderer, s.house, touch, (p) => bar(p * 0.45)); await rich.ready(walkCam, me, () => renderer.render(scene, walkCam), (p) => bar(0.45 + p * 0.55)); } catch (e) { console.error(e); $('#load span').textContent = 'The new state could not be loaded on this device.'; loading = null; return; }
    loading = null; $('#load').hidden = true; listOptions(); hint();
  }
  state.version = id; document.body.dataset.version = id; state.removed = new Set(s.removed); H = s.house; rebuild(); rooms(); $('#wall').textContent = '';
  for (const k of Object.keys(states)) $('#v-' + k).setAttribute('aria-selected', k === id);
  if (s.rich) { const [x, y] = nav.push(me.x, me.y, me.z), g = nav.ground(x, y, me.z + 0.1); me = { x, y, z: Number.isFinite(g.z) ? g.z : me.z }; rich.enter(me); }
  dirty = true;
}
// The options, sorted by the part of the house they belong to. One of several: a pull-down list. On or off: a switch.
const PART = { P1: 'Entrance hall', P8: 'Kitchen', P7: 'Living room', P5: 'Stairs and basement' }, partOf = (r) => r && (PART[r.id] ?? { N: 'Upper floor', K: 'Stairs and basement' }[r.level]);
const ORDER = ['Entrance hall', 'Living room', 'Kitchen', 'Stairs and basement', 'Upper floor'];
function listOptions() {
  const list = $('#optlist'), change = (id, on) => { rich.setOption(id, on); rebuild(); rich.refresh(); const [x, y] = nav.push(me.x, me.y, me.z); me = { ...me, x, y }; dirty = true; }, el = (tag, o = {}) => Object.assign(document.createElement(tag), o);
  list.replaceChildren();
  for (const place of new Set(rich.options.map((o) => o.place))) {
    const part = el('details', { name: 'part' }), body = el('div'), done = new Set(); part.dataset.place = place; part.append(el('summary', { textContent: place }), body); list.append(part);
    for (const o of rich.options.filter((q) => q.place === place)) {
      if (done.has(o.group)) continue;
      const row = el('label', { className: 'row' }); body.append(row); row.append(el('span', { textContent: o.label ?? o.name }));
      if (o.group) { done.add(o.group); const all = rich.options.filter((q) => q.group === o.group), pick = el('select'); for (const q of all) pick.append(new Option(q.name, q.id, false, q.on)); pick.onchange = () => { change(pick.value, true); pick.blur(); }; row.append(pick); }
      else { const c = el('input', { type: 'checkbox', checked: o.on }); c.dataset.option = o.id; c.onchange = () => change(o.id, c.checked); row.append(c); }
    }
  }
}
const sheet = matchMedia('(max-width: 600px)');
function openMenu(open) {
  if (open) { document.exitPointerLock?.(); $('#hint').hidden = true; const room = roomAt(H, me.x, me.y, me.z + 0.3), here = partOf(room); if (room) sel.value = room.id; const all = [...document.querySelectorAll('#optlist details')].sort((a, b) => (b.dataset.place === here) - (a.dataset.place === here) || ORDER.indexOf(a.dataset.place) - ORDER.indexOf(b.dataset.place)); $('#optlist').append(...all); for (const d of all) d.open = d.dataset.place === here; $('#panel').scrollTop = 0; } // where you stand comes first
  $('#panel').hidden = !open; $('#menu').setAttribute('aria-expanded', open); document.body.toggleAttribute('data-menu', open);
}
const menuOpen = () => !$('#panel').hidden;
$('#menu').onclick = () => openMenu(!menuOpen());
document.addEventListener('pointerlockchange', () => document.body.toggleAttribute('data-lock', document.pointerLockElement === cv));
for (const b of document.querySelectorAll('[data-light]')) b.onclick = () => { rich?.setEvening(b.dataset.light === 'evening', me); document.querySelectorAll('[data-light]').forEach((c) => c.setAttribute('aria-pressed', c === b)); dirty = true; };
$('#fix').onchange = () => { state.fixtures = $('#fix').checked; rebuild(); };

const spots = { P1: [2.6, 8.45], P2: [5.3, 10.1], P3: [6.5, 10.1], P4: [5.9, 11.3], P5: [4.3, 5.4], P6: [6.1, 4.6], P7: [4.4, 1.6], P8: [1.2, 5.2], P9: [1.1, 2], N1: [4.3, 5.2], N2: [6.2, 4.75], N3: [5.6, 2], N4: [1.6, 5.3], N5: [1.6, 2], K1: [4.3, 6.4], K2: [1.8, 6] };
const sel = $('#room');
function rooms() {
sel.replaceChildren();
for (const [l, n] of [['P', 'Ground floor'], ['N', 'Upper floor'], ['K', 'Basement']]) {
  const og = document.createElement('optgroup'); og.label = n;
  for (const r of H.rooms.filter((q) => q.level === l)) og.append(new Option(isNew() ? r.name : `${r.id} ${r.name}`, r.id));
  sel.append(og);
}
}
rooms();
function go(id) { const r = H.rooms.find((q) => q.id === id), [x, y] = r.spot ?? spots[id]; me = { x, y, z: r.floor }; shownZ = me.z; pitch = 0; if (isNew()) rich?.enter(me); setMode('walk'); }
sel.onchange = () => { go(sel.value); sel.blur(); if (sheet.matches) openMenu(false); };

const keys = new Set(), stick = { x: 0, y: 0 };
addEventListener('keydown', (e) => { if (e.target.matches?.('select')) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && !(e.code === 'Space' && e.target.matches?.('button,input'))) e.preventDefault(); if (e.code === 'KeyE' && !e.repeat && isNew() && rich && state.mode === 'walk') { const r = cv.getBoundingClientRect(); tapDoor({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); } if (e.code === 'Escape' && menuOpen()) openMenu(false); if (e.code === 'KeyO' && !e.repeat) openMenu(!menuOpen()); if (e.code === 'KeyM') setMode(state.mode === 'walk' ? 'top' : 'walk'); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null, moved = 0;
const look = (dx, dy, k) => { yaw -= dx * k; pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * k)); };
cv.addEventListener('pointerdown', (e) => { $('#hint').hidden = true; if (state.mode === 'walk' && drag) return; moved = 0; drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (state.mode !== 'walk') { if (drag) moved += Math.abs(e.movementX) + Math.abs(e.movementY); return; }
  if (document.pointerLockElement === cv) return look(e.movementX, e.movementY, 0.0022);
  if (drag?.id !== e.pointerId) return;
  moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); look(e.clientX - drag.x, e.clientY - drag.y, 0.005); drag.x = e.clientX; drag.y = e.clientY;
});
const ray = new THREE.Raycaster();
/** tap or click in the new state: a door opens or closes. True for a door. */
function tapDoor(e) {
  const r = cv.getBoundingClientRect(), locked = document.pointerLockElement === cv; ray.setFromCamera(new THREE.Vector2(locked ? 0 : ((e.clientX - r.left) / r.width) * 2 - 1, locked ? 0 : -((e.clientY - r.top) / r.height) * 2 + 1), state.mode === 'top' ? topCam : walkCam);
  const hit = ray.intersectObjects(rich.world.children.filter((o) => o.visible && o.userData.kind !== 'halo' && o.userData.kind !== 'shade'), true).find((h) => h.object.userData.names || h.object.isReflector || rich.doorOf(h)); // the glass in the front door counts too
  const door = state.mode === 'walk' && rich.doorOf(hit); return !!door && rich.toggle(door, me);
}
function nameAt(x, y) {
  const cam = state.mode === 'top' ? topCam : walkCam; ray.setFromCamera(new THREE.Vector2(x, y), cam);
  const vis = house.children.filter((o) => o.visible), hit = ray.intersectObjects(vis, true).find((h) => !h.object.material.name.startsWith('glass'));
  return hit?.object.parent.userData;
}
const label = (u) => { if (!u) return ''; if (u.kind === 'wall') { const w = H.walls.find((q) => q.id === u.id); return `Wall ${u.id}${w.exterior ? ' (outer wall)' : ''}`; } return ''; };
addEventListener('pointercancel', (e) => { if (drag?.id === e.pointerId) drag = null; });
addEventListener('pointerup', (e) => {
  if (drag?.id !== e.pointerId) return; // e.g. the thumb leaving the walking pad
  if (e.target === cv && moved < (e.pointerType === 'mouse' ? 5 : 12)) {
    if (menuOpen() && sheet.matches) { openMenu(false); drag = null; return; } // a tap on the house puts the sheet away
    if (isNew() && tapDoor(e)) { drag = null; return; }
    if (state.mode === 'walk' && e.pointerType === 'mouse') { if (document.pointerLockElement === cv) document.exitPointerLock(); else cv.requestPointerLock?.()?.catch?.(() => {}); }
    else if (state.mode === 'top' && !isNew()) { const r = cv.getBoundingClientRect(); $('#wall').textContent = label(nameAt(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)); }
  }
  drag = null;
});
const pad = $('#pad'), knob = $('#pad i');
const setStick = (e) => { const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${stick.x * 27}px,${stick.y * 27}px)`; };
pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); setStick(e); $('#hint').hidden = true; });
pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) setStick(e); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { stick.x = stick.y = 0; knob.style.transform = ''; });

let framed = 0;
function resize() {
  const w = document.documentElement.clientWidth, h = document.documentElement.clientHeight, a = w / h; renderer.setSize(w, h, false);
  // upright phones: widen the view so rooms do not feel like a tunnel, and stand further back in the overview
  walkCam.fov = Math.min(88, Math.max(70, 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(28)) / a))));
  const far = Math.max(1, 1.15 / a); topCam.position.sub(orbit.target).multiplyScalar(far / (framed || 1)).add(orbit.target); framed = far;
  for (const c of [walkCam, topCam]) { c.aspect = a; c.updateProjectionMatrix(); }
  dirty = true;
}
cv.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = dirty = true; });
addEventListener('resize', resize); resize();
let last = performance.now(), tick = 0, pose = [9, 9, 9, 9, 9], slow = 0, count = 0, busy = false;
function step(dt) {
  const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')) - stick.y;
  const s = keys.has('KeyD') - keys.has('KeyA') + stick.x;
  yaw += (keys.has('ArrowLeft') - keys.has('ArrowRight')) * dt * 1.8;
  const l = Math.max(1, Math.hypot(f, s)), v = (keys.has('ShiftLeft') ? 3.2 : 1.7) * dt / l;
  if (f || s) me = nav.move(me, (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v, (Math.cos(yaw) * f + Math.sin(yaw) * s) * v);
  shownZ += (me.z - shownZ) * Math.min(1, dt * 12);
  const want = Math.min(BODY.eye, nav.headroom(me.x, me.y, me.z) - 0.12); eye += (want - eye) * Math.min(1, dt * 10);
  const p = [me.x, shownZ + eye, -me.y, pitch, yaw];
  if (p.some((v, i) => Math.abs(v - pose[i]) > 1e-4)) { pose = p; dirty = true; walkCam.position.set(p[0], p[1], p[2]); walkCam.rotation.set(pitch, yaw, 0); }
}
let prev = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (state.mode === 'walk') {
    step(dt);
    if (tick++ % 12 === 0) { const r = roomAt(H, me.x, me.y, me.z + 0.3); if (r && document.activeElement !== sel) sel.value = r.id; }
  } else orbit.update();
  if (isNew() && rich.step(dt, me, state.mode === 'walk')) dirty = true;
  const back = isNew() && state.mode === 'walk' && rich.stepBack(me, dt, nav.move); if (back) { me = back; dirty = true; }
  if (dirty && isNew() && state.mode === 'walk') rich.flames(dt, me, walkCam);
  // Draw only when something moved, which spares the battery. If the device cannot keep up, the picture is a little less sharp while it moves.
  if (dirty) {
    if (busy) { slow += t - prev; if (++count === 40) { if (slow / count > 28 && ratio > 1) ratio = Math.max(1, ratio - 0.35); slow = count = 0; } }
    if (busy && renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    dirty = false; busy = true; prev = t; still = 0;
    renderer.render(isNew() ? rich.scene : scene, state.mode === 'top' ? topCam : walkCam);
  } else {
    busy = false; slow = count = 0; if (isNew() && state.mode === 'walk' && rich.flames(dt, me, walkCam)) renderer.render(rich.scene, walkCam); // the fire burns on while you stand still
    if (++still === 8 && renderer.getPixelRatio() !== full) { renderer.setPixelRatio(full); dirty = true; } } // as sharp as can be when standing still
  requestAnimationFrame(frame);
}
setMode('walk'); requestAnimationFrame(frame); show('next');
window.tour = { state, walkCam, THREE, show, renderer, redraw() { dirty = true; }, get rich() { return rich; }, get nav() { return nav; }, rebuild, go, setMode, get me() { return me; }, look: (y, p = 0) => { yaw = y; pitch = p; }, at: (x, y, z) => { me = { x, y, z }; shownZ = z; }, topCam, orbit, setLevel: (l) => document.querySelector(`[data-level=${l}]`).click(), info: renderer.info };
